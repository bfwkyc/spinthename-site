import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, SAMPLES, SITE_URL, STRINGS, absoluteUrl, countText, fmt, localePath, otherLang, t } from '../../src/lib/i18n.ts';

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('en and ko have the same keys and the same placeholders, and nothing is empty', () => {
  const enKeys = Object.keys(STRINGS.en).sort();
  assert.deepEqual(Object.keys(STRINGS.ko).sort(), enKeys);
  for (const k of enKeys) {
    assert.ok(STRINGS.en[k].trim().length > 0, `en.${k}`);
    assert.ok(STRINGS.ko[k].trim().length > 0, `ko.${k}`);
    assert.deepEqual(placeholders(STRINGS.ko[k]), placeholders(STRINGS.en[k]), `placeholders of ${k}`);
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
  }
});

test('forbidden words: no 룰렛 in Korean, no reference site name anywhere', () => {
  const all = JSON.stringify(STRINGS) + JSON.stringify(SAMPLES);
  assert.ok(!JSON.stringify(STRINGS.ko).includes('룰렛'));
  assert.ok(!/wheelofnames|wheel of names/i.test(all));
});

test('URLs per language', () => {
  assert.equal(localePath('en'), '/');
  assert.equal(localePath('ko'), '/ko/');
  assert.equal(absoluteUrl('en'), `${SITE_URL}/`);
  assert.equal(absoluteUrl('ko'), `${SITE_URL}/ko/`);
  assert.equal(localePath('en', 'about'), '/about/');
  assert.equal(localePath('ko', 'about'), '/ko/about/');
  assert.equal(localePath('ko', ''), '/ko/');
  assert.equal(absoluteUrl('en', 'privacy'), `${SITE_URL}/privacy/`);
  assert.equal(absoluteUrl('ko', 'lunch-menu'), `${SITE_URL}/ko/lunch-menu/`);
  assert.equal(otherLang('en'), 'ko');
  assert.equal(otherLang('ko'), 'en');
  assert.equal(SITE_URL, 'https://spinthename.net');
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

test('home samples: at least five different names per language (the Korean home has five, the English home six)', () => {
  for (const lang of LANGS) {
    assert.ok(SAMPLES[lang].length >= 5, `${lang}: ${SAMPLES[lang].length} names`);
    assert.equal(new Set(SAMPLES[lang]).size, SAMPLES[lang].length, `${lang}: names must differ`);
  }
});

test('page prose stays out of the strings the browser downloads', () => {
  for (const lang of LANGS) {
    for (const k of ['aboutHeading', 'aboutRandom', 'aboutPrivacy']) assert.ok(!(k in STRINGS[lang]), `${lang}.${k}`);
  }
});
