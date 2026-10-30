// 칸 색과 글자색. 대비는 WCAG 2.2의 상대 휘도 공식으로 계산한다.

/** 칸 색 10가지(이 사이트용으로 새로 고른 색). 칸마다 검정·흰 글자 가운데 대비가 큰 쪽을 쓴다. */
export const PALETTE: readonly string[] = [
  '#C2412D',
  '#2B6CB0',
  '#E8A33D',
  '#7A4FB3',
  '#3C8D5A',
  '#D45D8C',
  '#2A9D8F',
  '#8A6A4F',
  '#5BA4CF',
  '#A7C957',
];

export const BLACK = '#000000';
export const WHITE = '#ffffff';

/** "#rgb" 또는 "#rrggbb"를 [r, g, b](0..255)로 바꾼다. 다른 형식은 오류. */
export function parseHex(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`not a hex colour: ${hex}`);
  let h = m[1]!;
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const n = Number.parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** 상대 휘도(0 = 검정, 1 = 흰색). */
export function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** 대비율(1..21). */
export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** 배경색 위에 쓸 글자색: 검정과 흰색 가운데 대비가 큰 쪽. */
export function textOn(bg: string): string {
  return contrast(bg, BLACK) >= contrast(bg, WHITE) ? BLACK : WHITE;
}

/**
 * 칸 i의 색 번호. 이웃 칸은 늘 다르고, 마지막 칸이 첫 칸과 같은 색이 되면 다른 색으로 바꾼다.
 * (예: 색 10가지에 칸 11개면 0..9, 0이 되어 마지막과 첫 칸이 붙는다.)
 */
export function sliceColorIndex(i: number, n: number, paletteSize: number = PALETTE.length): number {
  if (paletteSize < 3) throw new RangeError('palette needs at least 3 colours');
  const base = i % paletteSize;
  if (n > 1 && i === n - 1 && base === 0) {
    const prev = (n - 2) % paletteSize;
    for (let k = 1; k < paletteSize; k++) if (k !== prev) return k;
  }
  return base;
}

/** 칸 n개의 색. */
export function sliceColors(n: number): string[] {
  return Array.from({ length: n }, (_, i) => PALETTE[sliceColorIndex(i, n)]!);
}
