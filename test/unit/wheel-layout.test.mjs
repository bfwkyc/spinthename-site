import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DPR_CAP, FONT_STACK, FONT_STACK_JA, FONT_STACK_TH, FONT_STACK_ZH_HANT, LABEL_RIM_GAP, LABEL_SHRINK_MIN, MAX_BITMAP, MAX_LABEL_PX, MIN_LABEL_PX, bitmapSize, borderPx, fitLabel, fontStackFor, labelFontPx, labelSpan, shrinkLabelPx } from '../../src/lib/wheel-layout.ts';

test('shrinkLabelPx: a name that fits keeps its size; a longer one shrinks to fit, but not below 65% (rounded up) or 10px', () => {
  assert.equal(LABEL_SHRINK_MIN, 0.65);
  // 들어가면 그대로.
  assert.equal(shrinkLabelPx(18, 40, 48), 18);
  assert.equal(shrinkLabelPx(18, 48, 48), 18);
  // 휴대폰 가로의 "이유림": 18px로 54px, 자리 48px → 16px.
  assert.equal(shrinkLabelPx(18, 54, 48), 16);
  // 아주 긴 이름은 18 × 0.65 = 11.7 → 12px에서 멈춘다(나머지는 fitLabel이 "…"로 자른다).
  assert.equal(shrinkLabelPx(18, 300, 48), 12);
  // 작은 기준 글자는 10px 아래로 줄이지 않는다.
  assert.equal(shrinkLabelPx(12, 300, 48), 10);
  assert.equal(shrinkLabelPx(10, 300, 48), 10);
  // 자리가 없거나 값이 이상하면 기준 크기 그대로.
  assert.equal(shrinkLabelPx(18, 54, 0), 18);
  assert.equal(shrinkLabelPx(18, Number.NaN, 48), 18);
});

test('labelSpan: names start at 20% of the radius (up to 30% where slices are narrow) and end clear of the right-hand pointer', () => {
  assert.equal(LABEL_RIM_GAP, 36);
  // 칸 6개: 반지름 20% 지점에서도 칸 폭이 글자 높이보다 넓다.
  assert.deepEqual(labelSpan(6, 160, 18), { inner: 32, outer: 124 });
  // 칸 12개: 칸 폭이 글자 높이(18 × 1.2)가 되는 지점부터 시작한다.
  const twelve = labelSpan(12, 160, 18);
  assert.ok(Math.abs(twelve.inner - (18 * 1.2) / (2 * Math.sin(Math.PI / 12))) < 1e-9, `inner ${twelve.inner}`);
  // 칸이 아주 많으면 예전처럼 반지름 30%에서 시작한다.
  assert.equal(labelSpan(40, 160, 12).inner, 48);
  // 칸 1~2개는 폭 제한이 없다.
  assert.equal(labelSpan(2, 160, 18).inner, 32);
});

test('bitmap size: device pixel ratio capped at 2 and at most 2048 px', () => {
  assert.equal(DPR_CAP, 2);
  assert.equal(bitmapSize(360, 3), 720);
  assert.equal(bitmapSize(360, 2), 720);
  assert.equal(bitmapSize(360, 1), 360);
  assert.equal(bitmapSize(360, 0.5), 360);
  assert.equal(bitmapSize(360, Number.NaN), 360);
  assert.equal(bitmapSize(1500, 2), MAX_BITMAP);
  assert.equal(bitmapSize(0, 2), 1);
});

test('label font: big for few items, hidden when too small', () => {
  assert.equal(labelFontPx(1, 180), MAX_LABEL_PX);
  assert.equal(labelFontPx(2, 180), MAX_LABEL_PX);
  assert.equal(labelFontPx(6, 180), MAX_LABEL_PX);
  assert.equal(labelFontPx(200, 180), null);
  assert.equal(labelFontPx(0, 180), null);
  const at90 = labelFontPx(90, 260);
  assert.ok(at90 !== null && at90 >= MIN_LABEL_PX);
  // 360px 바퀴(반지름 180)는 64개까지 글자를 보이고, 그보다 많으면 어느 지점에서 숨긴다.
  assert.ok(labelFontPx(64, 180) >= MIN_LABEL_PX);
  assert.equal(labelFontPx(80, 180), null);
  let prev = Infinity;
  for (let n = 3; n <= 200; n++) {
    const px = labelFontPx(n, 180) ?? 0;
    assert.ok(px <= prev, 'never grows with more items');
    prev = px;
  }
});

test('border width shrinks with more slices', () => {
  assert.equal(borderPx(8), 2);
  assert.equal(borderPx(50), 1);
  assert.equal(borderPx(200), 0.75);
});

test('fitLabel truncates with an ellipsis and never splits an emoji cluster', () => {
  const measure = (s) => [...s].length * 10; // 글자 하나 = 10px로 가정
  assert.equal(fitLabel('Pizza', 100, measure), 'Pizza');
  assert.equal(fitLabel('abcdefghij', 50, measure), 'abcd…');
  assert.equal(fitLabel('abc', 5, measure), '');
  const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const family = '👨‍👩‍👧';
  const graphemeMeasure = (s) => Array.from(seg.segment(s)).length * 10;
  const out = fitLabel(family.repeat(5), 30, graphemeMeasure, seg);
  assert.equal(out, family + family + '…');
});

test('wheel text fonts follow the page language: Japanese and Traditional Chinese put their own fonts before system-ui', () => {
  assert.equal(fontStackFor('en'), FONT_STACK);
  assert.equal(fontStackFor('ko'), FONT_STACK);
  assert.equal(fontStackFor(''), FONT_STACK, 'unknown language keeps the default list');
  assert.equal(fontStackFor('ja'), FONT_STACK_JA);
  assert.equal(fontStackFor('ja-JP'), FONT_STACK_JA);
  assert.equal(fontStackFor('zh-Hant'), FONT_STACK_ZH_HANT);
  assert.equal(fontStackFor('zh-Hant-TW'), FONT_STACK_ZH_HANT);
  assert.equal(fontStackFor('zh-hant'), FONT_STACK_ZH_HANT, 'language tags are case-insensitive');
  assert.equal(fontStackFor('th'), FONT_STACK_TH);
  assert.equal(fontStackFor('th-TH'), FONT_STACK_TH);
  assert.equal(fontStackFor('vi'), FONT_STACK, 'Vietnamese and Indonesian are Latin script: the default list');
  assert.equal(fontStackFor('id'), FONT_STACK);
  // 목록 맨 앞이 system-ui면 한국어 PC에서 lang을 바꿔도 한자 모양이 그대로다(조사 노트 6 [측정]). 영어·한국어 목록은 그대로 system-ui가 앞이다.
  assert.match(FONT_STACK, /^system-ui,/);
  assert.match(FONT_STACK_JA, /^"Hiragino Sans",/);
  assert.match(FONT_STACK_ZH_HANT, /^"PingFang TC",/);
  assert.match(FONT_STACK_TH, /^"Leelawadee UI",/);
  for (const stack of [FONT_STACK_JA, FONT_STACK_ZH_HANT, FONT_STACK_TH]) {
    assert.ok(stack.indexOf('system-ui') > 0, `${stack}: system-ui comes after the language fonts`);
    assert.match(stack, /sans-serif$/);
    assert.doesNotMatch(stack, /Malgun Gothic|Noto Sans KR/, 'no Korean font in the Japanese or Chinese lists');
  }
  assert.match(FONT_STACK_JA, /Yu Gothic.*Meiryo.*Noto Sans JP/);
  assert.match(FONT_STACK_ZH_HANT, /Microsoft JhengHei.*Noto Sans TC/);
});

test('the page CSS has the same Japanese and Traditional Chinese font lists as the wheel (html:lang(ja), html:lang(zh-Hant))', () => {
  const css = readFileSync(join(fileURLToPath(new URL('../..', import.meta.url)), 'src', 'styles', 'global.css'), 'utf8');
  const normalize = (s) => s.replace(/'/g, '"').replace(/\s+/g, ' ').trim();
  for (const [selector, stack] of [
    ['html:lang(ja)', FONT_STACK_JA],
    ['html:lang(zh-Hant)', FONT_STACK_ZH_HANT],
    ['html:lang(th)', FONT_STACK_TH],
  ]) {
    const open = css.indexOf(`${selector} {`);
    const m = open < 0 ? null : /--font:\s*([^;]+);/.exec(css.slice(open, open + 600));
    assert.ok(m, `${selector} --font is missing in global.css`);
    assert.equal(normalize(m[1]), normalize(stack), `${selector} --font should equal the wheel font list`);
  }
});
