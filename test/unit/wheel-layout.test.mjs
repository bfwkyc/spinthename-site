import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DPR_CAP, LABEL_RIM_GAP, MAX_BITMAP, MAX_LABEL_PX, MIN_LABEL_PX, bitmapSize, borderPx, fitLabel, labelFontPx, labelSpan } from '../../src/lib/wheel-layout.ts';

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
