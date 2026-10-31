import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, SITE_URL } from '../../src/lib/i18n.ts';
import { FOOTER_PAGES, PAGES, PRIVACY, SITE_TEXT, WHEEL_PAGES, alternates, getPage, pagePath, pageUrl, sitemapXml } from '../../src/lib/pages.ts';
import { FACT_MARK, FORBIDDEN } from '../../tools/lib/forbidden.mjs';
import { BODY_RULES, frontProblems } from '../../tools/lib/prose.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CONTENT = join(ROOT, 'src', 'content');

test('page list: unique ids and slugs, exactly one home, safe slugs', () => {
  const ids = PAGES.map((p) => p.id);
  const slugs = PAGES.map((p) => p.slug);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  assert.equal(new Set(slugs).size, slugs.length, 'slugs are unique');
  const homes = PAGES.filter((p) => p.kind === 'home');
  assert.equal(homes.length, 1);
  assert.equal(homes[0].slug, '');
  for (const p of PAGES) {
    assert.match(p.id, /^[a-z][a-z0-9-]*$/, `id ${p.id}`);
    if (p.kind !== 'home') assert.match(p.slug, /^[a-z][a-z0-9-]*$/, `slug ${p.slug}`);
    assert.notEqual(p.slug, 'ko', 'a slug must not shadow the Korean home');
    for (const lang of LANGS) assert.ok(p.nav[lang].trim().length > 0, `${p.id} nav.${lang}`);
  }
  assert.throws(() => getPage('nope'), /unknown page/);
});

test('paths and URLs per language', () => {
  const about = getPage('about');
  assert.equal(pagePath(getPage('home'), 'en'), '/');
  assert.equal(pagePath(getPage('home'), 'ko'), '/ko/');
  assert.equal(pagePath(about, 'en'), '/about/');
  assert.equal(pagePath(about, 'ko'), '/ko/about/');
  assert.equal(pageUrl(about, 'ko'), `${SITE_URL}/ko/about/`);
  for (const p of PAGES) {
    for (const lang of LANGS) {
      const path = pagePath(p, lang);
      assert.ok(path.startsWith('/') && path.endsWith('/'), path);
      assert.equal(path.startsWith('/ko/'), lang === 'ko', path);
    }
  }
});

test('hreflang: en, ko and x-default pointing at English', () => {
  for (const p of PAGES) {
    assert.deepEqual(alternates(p), [
      { hreflang: 'en', href: pageUrl(p, 'en') },
      { hreflang: 'ko', href: pageUrl(p, 'ko') },
      { hreflang: 'x-default', href: pageUrl(p, 'en') },
    ]);
  }
});

test('privacy page: never carries ads, exact Korean name from the PIPC guideline', () => {
  assert.equal(PRIVACY.id, 'privacy');
  assert.equal(PRIVACY.noAds, true);
  assert.equal(PRIVACY.nav.ko, '개인정보 처리방침');
  assert.deepEqual(
    PAGES.filter((p) => p.noAds).map((p) => p.id),
    ['privacy'],
  );
});

test('header wheel menu: home and the use-case pages; footer: the text pages with the privacy policy; each page once', () => {
  assert.deepEqual(
    WHEEL_PAGES.map((p) => p.id),
    PAGES.filter((p) => p.kind !== 'text').map((p) => p.id),
  );
  assert.deepEqual(
    FOOTER_PAGES.map((p) => p.id),
    PAGES.filter((p) => p.kind === 'text').map((p) => p.id),
  );
  assert.ok(FOOTER_PAGES.includes(PRIVACY), 'the privacy policy link stays in the footer');
  assert.equal(WHEEL_PAGES.length + FOOTER_PAGES.length, PAGES.length);
});

test('site text: same keys in both languages, nothing empty, no forbidden words', () => {
  assert.deepEqual(Object.keys(SITE_TEXT.ko).sort(), Object.keys(SITE_TEXT.en).sort());
  for (const lang of LANGS) {
    for (const [k, v] of Object.entries(SITE_TEXT[lang])) {
      assert.ok(v.trim().length > 0, `${lang}.${k}`);
      for (const re of FORBIDDEN) assert.doesNotMatch(v, re, `${lang}.${k}`);
    }
  }
});

test('sitemap: one URL per page and language, each with three alternates', () => {
  const xml = sitemapXml();
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));
  const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>((?:<xhtml:link [^>]+\/>)+)<\/url>/g)];
  assert.equal(urls.length, PAGES.length * LANGS.length);
  for (const p of PAGES) {
    for (const lang of LANGS) {
      const u = urls.find((m) => m[1] === pageUrl(p, lang));
      assert.ok(u, pageUrl(p, lang));
      assert.equal([...u[2].matchAll(/<xhtml:link /g)].length, 3);
    }
  }
});

/** 글 파일의 앞부분 값 블록과 본문. */
function splitFront(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  return m ? { front: m[1], body: m[2] } : { front: '', body: text };
}

test('page text files: one per page and language, no extras, clean Markdown', () => {
  const expected = new Set();
  for (const p of PAGES) {
    for (const lang of LANGS) expected.add(p.kind === 'home' ? `home/${lang}.md` : `pages/${lang}/${p.slug}.md`);
  }
  const found = new Set([
    ...readdirSync(join(CONTENT, 'home')).map((n) => `home/${n}`),
    ...LANGS.flatMap((lang) => readdirSync(join(CONTENT, 'pages', lang)).map((n) => `pages/${lang}/${n}`)),
  ]);
  assert.deepEqual([...found].sort(), [...expected].sort());

  for (const rel of expected) {
    const text = readFileSync(join(CONTENT, rel), 'utf8');
    const { front, body } = splitFront(text);
    assert.ok(front, `${rel}: front matter`);
    assert.match(front, /^reviewed: (true|false)$/m, `${rel}: reviewed`);
    assert.match(front, /^updated: \d{4}-\d{2}-\d{2}$/m, `${rel}: updated`);
    assert.doesNotMatch(front, /^slug:/m, `${rel}: no slug key`);
    for (const re of FORBIDDEN) assert.doesNotMatch(text, re, `${rel}: forbidden ${re}`);
    assert.doesNotMatch(text, FACT_MARK, `${rel}: fact-ID marker`);
    for (const [re, name] of BODY_RULES) assert.doesNotMatch(body, re, `${rel}: ${name}`);
    const kind = rel.startsWith('home/') ? 'home' : PAGES.find((p) => rel.endsWith(`/${p.slug}.md`))?.kind;
    assert.deepEqual(frontProblems(text, kind), [], `${rel}: front matter`);
  }

  for (const p of PAGES.filter((page) => page.kind === 'tool')) {
    for (const lang of LANGS) {
      const { front } = splitFront(readFileSync(join(CONTENT, 'pages', lang, `${p.slug}.md`), 'utf8'));
      assert.match(front, /^tagline: /m, `${lang}/${p.slug}: tool page needs a tagline`);
      assert.match(front, /^sample:\s*$/m, `${lang}/${p.slug}: tool page needs a sample list`);
    }
  }
});
