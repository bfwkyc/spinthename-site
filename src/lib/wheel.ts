// 돌림판 그림(캔버스). 항목이나 크기가 바뀔 때만 한 번 그린다. 회전은 그리지 않고 CSS transform으로 한다.

import { sliceColors, textOn } from './color.ts';
import { TAU } from './geometry.ts';
import { bitmapSize, borderPx, fitLabel, fontStackFor, labelFontPx, labelSpan, shrinkLabelPx } from './wheel-layout.ts';

export interface RenderInfo {
  n: number;
  cssSize: number;
  bitmap: number;
  /** 칸 글자를 그렸는지(항목이 많으면 숨긴다). */
  labels: boolean;
  ms: number;
}

/** 비어 있을 때의 회색(밝은 화면 4.4:1, 어두운 화면 4.2:1). */
const EMPTY_FILL = '#77768a';
const BORDER = '#ffffff';

type Segmenter = { segment(input: string): Iterable<{ segment: string }> };

function makeSegmenter(): Segmenter | null {
  try {
    return new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  } catch {
    return null;
  }
}

const SEGMENTER = makeSegmenter();

export function drawWheel(canvas: HTMLCanvasElement, items: readonly string[], cssSize: number, dpr: number): RenderInfo | null {
  const t0 = performance.now();
  const ctx = canvas.getContext('2d');
  if (!ctx || !(cssSize > 0)) return null;

  const px = bitmapSize(cssSize, dpr);
  canvas.width = px;
  canvas.height = px;
  const k = px / cssSize;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, cssSize, cssSize);

  const c = cssSize / 2;
  const r = c - 1;
  const n = items.length;
  let labels = false;

  if (n === 0) {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, TAU);
    ctx.fillStyle = EMPTY_FILL;
    ctx.fill();
  } else {
    const colors = sliceColors(n);
    const step = TAU / n;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      if (n === 1) {
        ctx.arc(c, c, r, 0, TAU);
      } else {
        ctx.moveTo(c, c);
        ctx.arc(c, c, r, i * step, (i + 1) * step);
        ctx.closePath();
      }
      ctx.fillStyle = colors[i]!;
      ctx.fill();
    }

    // 칸 경계를 흰 선으로 그어 색 차이에만 기대지 않게 한다.
    if (n > 1) {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        ctx.moveTo(c, c);
        ctx.lineTo(c + r * Math.cos(i * step), c + r * Math.sin(i * step));
      }
      ctx.strokeStyle = BORDER;
      ctx.lineWidth = borderPx(n);
      ctx.stroke();
    }

    const font = labelFontPx(n, r);
    if (font !== null) {
      labels = true;
      // 글꼴 목록은 화면 언어를 따른다(일본어·번체는 그 언어의 글꼴이 앞).
      const stack = fontStackFor(canvas.ownerDocument.documentElement.lang);
      const base = `600 ${font}px ${stack}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      const { inner, outer } = labelSpan(n, r, font);
      const room = outer - inner;
      const measure = (s: string) => ctx.measureText(s).width;
      for (let i = 0; i < n; i++) {
        // 칸보다 긴 이름은 먼저 글자를 줄이고(shrinkLabelPx), 그래도 안 들어가면 끝을 "…"로 자른다.
        ctx.font = base;
        const px = shrinkLabelPx(font, measure(items[i]!), room);
        if (px !== font) ctx.font = `600 ${px}px ${stack}`;
        const label = fitLabel(items[i]!, room, measure, SEGMENTER);
        if (!label) continue;
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate(n === 1 ? 0 : (i + 0.5) * step);
        ctx.fillStyle = textOn(colors[i]!);
        ctx.fillText(label, outer, 0);
        ctx.restore();
      }
    }
  }

  ctx.beginPath();
  ctx.arc(c, c, r - 1, 0, TAU);
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 2;
  ctx.stroke();

  const ms = performance.now() - t0;
  try {
    performance.measure('stn:render', { start: t0, end: t0 + ms });
  } catch {
    // 측정 기능이 없어도 그림은 그대로다.
  }
  return { n, cssSize, bitmap: px, labels, ms };
}
