import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT_DIR, LANGS, LANG_NAMES, OG_LOCALE, SAMPLES, SITE_URL, STRINGS, absoluteUrl, countText, fmt, localePath, otherLangs, t } from '../../src/lib/i18n.ts';
import { FORBIDDEN } from '../../tools/lib/forbidden.mjs';

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
const KANA = /[぀-ゟ゠-ヿ]/;

test('every language has the same keys and the same placeholders as English, and nothing is empty', () => {
  const enKeys = Object.keys(STRINGS.en).sort();
  assert.deepEqual(LANGS, ['en', 'ko', 'ja', 'zh-Hant', 'vi', 'th', 'id']);
  for (const lang of LANGS) {
    assert.deepEqual(Object.keys(STRINGS[lang]).sort(), enKeys, lang);
    for (const k of enKeys) {
      // titleWord는 영어만 비어 있다(영어 제목은 "Spin the Name"뿐).
      if (!(k === 'titleWord' && lang === 'en')) assert.ok(STRINGS[lang][k].trim().length > 0, `${lang}.${k}`);
      assert.deepEqual(placeholders(STRINGS[lang][k]), placeholders(STRINGS.en[k]), `placeholders of ${lang}.${k}`);
    }
  }
});

test('approved titles and keywords', () => {
  assert.equal(t('ko').htmlTitle, 'Spin the Name 돌림판 – 이름·메뉴 랜덤 뽑기');
  assert.match(t('en').htmlTitle, /wheel spinner/i);
  assert.match(t('en').metaDescription, /spin the wheel/i);
  assert.match(t('en').metaDescription, /wheel spinner/i);
  for (const lang of LANGS) {
    const d = t(lang).metaDescription;
    assert.ok(d.length >= 70 && d.length <= 170, `${lang} description length ${d.length}`);
    assert.ok(t(lang).htmlTitle.includes('Spin the Name'), `${lang} title keeps the site name`);
  }
});

test('title words: English has none, the others call the wheel by their own word (never the gambling word)', () => {
  assert.equal(t('en').titleWord, '');
  assert.equal(t('ko').titleWord, '돌림판');
  assert.equal(t('ja').titleWord, 'ホイール');
  assert.equal(t('zh-Hant').titleWord, '轉盤');
  assert.match(t('ja').htmlTitle, /ホイール/);
  assert.match(t('zh-Hant').htmlTitle, /轉盤/);
});

test('forbidden words: none of the build-check patterns appear in any string or sample, in any language', () => {
  const all = JSON.stringify(STRINGS) + JSON.stringify(SAMPLES) + JSON.stringify(LANG_NAMES);
  for (const re of FORBIDDEN) assert.doesNotMatch(all, re, String(re));
  assert.ok(!/wheelofnames|wheel of names/i.test(all));
});

test('scripts do not leak across languages: Japanese and Chinese have no Hangul, Chinese has no kana, Japanese has kana', () => {
  for (const lang of ['ja', 'zh-Hant']) {
    for (const [k, v] of Object.entries(STRINGS[lang])) assert.doesNotMatch(v, HANGUL, `${lang}.${k} has Hangul`);
    for (const v of SAMPLES[lang]) assert.doesNotMatch(v, HANGUL, `${lang} sample ${v}`);
  }
  for (const [k, v] of Object.entries(STRINGS['zh-Hant'])) assert.doesNotMatch(v, KANA, `zh-Hant.${k} has kana`);
  assert.match(JSON.stringify(STRINGS.ja), KANA);
  assert.match(JSON.stringify(STRINGS.ko), HANGUL);
});

test('URLs per language', () => {
  assert.equal(localePath('en'), '/');
  assert.equal(localePath('ko'), '/ko/');
  assert.equal(localePath('ja'), '/ja/');
  assert.equal(localePath('zh-Hant'), '/zh-hant/');
  assert.equal(localePath('vi'), '/vi/');
  assert.equal(localePath('th'), '/th/');
  assert.equal(localePath('id'), '/id/');
  assert.equal(absoluteUrl('vi', 'guide'), `${SITE_URL}/vi/guide/`);
  assert.equal(absoluteUrl('en'), `${SITE_URL}/`);
  assert.equal(absoluteUrl('ko'), `${SITE_URL}/ko/`);
  assert.equal(absoluteUrl('ja'), `${SITE_URL}/ja/`);
  assert.equal(absoluteUrl('zh-Hant'), `${SITE_URL}/zh-hant/`);
  assert.equal(localePath('en', 'about'), '/about/');
  assert.equal(localePath('ko', 'about'), '/ko/about/');
  assert.equal(localePath('ja', 'about'), '/ja/about/');
  assert.equal(localePath('zh-Hant', 'privacy'), '/zh-hant/privacy/');
  assert.equal(localePath('ko', ''), '/ko/');
  assert.equal(absoluteUrl('en', 'privacy'), `${SITE_URL}/privacy/`);
  assert.equal(absoluteUrl('ko', 'lunch-menu'), `${SITE_URL}/ko/lunch-menu/`);
  assert.equal(SITE_URL, 'https://spinthename.net');
});

test('other languages: all but the current one, in list order', () => {
  assert.deepEqual(otherLangs('en'), ['ko', 'ja', 'zh-Hant', 'vi', 'th', 'id']);
  assert.deepEqual(otherLangs('ko'), ['en', 'ja', 'zh-Hant', 'vi', 'th', 'id']);
  assert.deepEqual(otherLangs('ja'), ['en', 'ko', 'zh-Hant', 'vi', 'th', 'id']);
  assert.deepEqual(otherLangs('zh-Hant'), ['en', 'ko', 'ja', 'vi', 'th', 'id']);
  assert.deepEqual(otherLangs('vi'), ['en', 'ko', 'ja', 'zh-Hant', 'th', 'id']);
});

test('language names, content folders and og:locale per language', () => {
  assert.deepEqual(LANG_NAMES, { en: 'English', ko: '한국어', ja: '日本語', 'zh-Hant': '繁體中文', vi: 'Tiếng Việt', th: 'ไทย', id: 'Bahasa Indonesia' });
  assert.deepEqual(CONTENT_DIR, { en: 'en', ko: 'ko', ja: 'ja', 'zh-Hant': 'zh-hant', vi: 'vi', th: 'th', id: 'id' });
  assert.deepEqual(OG_LOCALE, { en: 'en_US', ko: 'ko_KR', ja: 'ja_JP', 'zh-Hant': 'zh_TW', vi: 'vi_VN', th: 'th_TH', id: 'id_ID' });
  assert.equal(new Set(Object.values(OG_LOCALE)).size, 7);
});

test('fmt fills placeholders and leaves unknown ones', () => {
  assert.equal(fmt('{n} / {max}', { n: 3, max: 200 }), '3 / 200');
  assert.equal(fmt('Result: {name}', { name: 'A{b}' }), 'Result: A{b}');
  assert.equal(fmt('{x}', {}), '{x}');
});

test('English singular forms', () => {
  const en = t('en');
  assert.equal(fmt(countText(1, en.wheelLabel, en.wheelLabelOne), { n: 1 }), 'Wheel with 1 item');
  assert.equal(fmt(countText(2, en.wheelLabel, en.wheelLabelOne), { n: 2 }), 'Wheel with 2 items');
  assert.match(fmt(countText(1, en.msgOverflow, en.msgOverflowOne), { max: 200, extra: 1 }), /1 more is left out/);
  assert.doesNotMatch(JSON.stringify(STRINGS.en), /Accessible/, 'no accessibility claim in the title before screen-reader testing');
});

test('Korean, Japanese, Chinese, Vietnamese, Thai and Indonesian have no separate singular forms', () => {
  for (const lang of ['ko', 'ja', 'zh-Hant', 'vi', 'th', 'id']) {
    assert.equal(STRINGS[lang].wheelLabel, STRINGS[lang].wheelLabelOne, `${lang} wheelLabel`);
    assert.equal(STRINGS[lang].msgOverflow, STRINGS[lang].msgOverflowOne, `${lang} msgOverflow`);
  }
});

test('home samples: at least five different names per language (Korean, Japanese, Chinese five, English six)', () => {
  for (const lang of LANGS) {
    assert.ok(SAMPLES[lang].length >= 5, `${lang}: ${SAMPLES[lang].length} names`);
    assert.equal(new Set(SAMPLES[lang]).size, SAMPLES[lang].length, `${lang}: names must differ`);
  }
  assert.equal(SAMPLES.ja[0], 'さくら', 'the first Japanese name is the one the page text uses as its example (decision sheet USR-HOME-2)');
  assert.equal(SAMPLES['zh-Hant'][0], '怡君', 'the first Chinese name is the one the page text uses as its example (decision sheet USR-HOME-2)');
});

test('page prose stays out of the strings the browser downloads', () => {
  for (const lang of LANGS) {
    for (const k of ['aboutHeading', 'aboutRandom', 'aboutPrivacy']) assert.ok(!(k in STRINGS[lang]), `${lang}.${k}`);
  }
});
