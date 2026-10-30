import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLACK, PALETTE, WHITE, contrast, luminance, parseHex, sliceColorIndex, sliceColors, textOn } from '../../src/lib/color.ts';

test('WCAG formula: known values', () => {
  assert.equal(contrast(BLACK, WHITE), 21);
  assert.equal(contrast('#123456', '#123456'), 1);
  assert.equal(luminance(WHITE), 1);
  assert.equal(luminance(BLACK), 0);
  assert.ok(Math.abs(luminance('#808080') - 0.21586) < 1e-4);
  // 0.04045 경계: 10/255(=0.0392)는 직선 구간, 11/255(=0.0431)는 거듭제곱 구간.
  assert.ok(Math.abs(luminance('#0a0a0a') - (10 / 255) / 12.92) < 1e-12);
  assert.ok(Math.abs(luminance('#0b0b0b') - ((11 / 255 + 0.055) / 1.055) ** 2.4) < 1e-12);
});

test('parseHex accepts #rgb and #rrggbb only', () => {
  assert.deepEqual(parseHex('#abc'), [0xaa, 0xbb, 0xcc]);
  assert.deepEqual(parseHex('#AABBCC'), [0xaa, 0xbb, 0xcc]);
  for (const bad of ['abc', '#abcd', '#gggggg', 'rgb(0,0,0)', '', '#12345']) assert.throws(() => parseHex(bad));
});

test('research colours that fail with black text get white text', () => {
  assert.ok(contrast('#4363d8', BLACK) < 4.5);
  assert.ok(contrast('#911eb4', BLACK) < 4.5);
  assert.equal(textOn('#4363d8'), WHITE);
  assert.equal(textOn('#911eb4'), WHITE);
});

test('every palette colour reaches 4.5:1 with its label colour', () => {
  for (const c of PALETTE) {
    const r = contrast(c, textOn(c));
    assert.ok(r >= 4.5, `${c} -> ${textOn(c)} = ${r.toFixed(2)}`);
  }
  assert.equal(new Set(PALETTE.map((c) => c.toLowerCase())).size, PALETTE.length, 'no duplicates');
});

test('neighbouring slices never share a colour, including last and first (n = 1..200)', () => {
  for (let n = 1; n <= 200; n++) {
    const idx = Array.from({ length: n }, (_, i) => sliceColorIndex(i, n));
    for (let i = 1; i < n; i++) assert.notEqual(idx[i], idx[i - 1], `n=${n} i=${i}`);
    if (n > 2) assert.notEqual(idx[n - 1], idx[0], `n=${n} wrap`);
    assert.equal(sliceColors(n).length, n);
  }
  // 색 10가지에 칸 11개: 마지막 칸(번호 10)은 0이 아니라 다른 색.
  assert.notEqual(sliceColorIndex(10, 11), 0);
  assert.notEqual(sliceColorIndex(10, 11), 9);
});
