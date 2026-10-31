// 돌림판 그림의 크기 계산(화면과 상관없는 순수 함수).

/** 화소 배율 상한. 배율 3인 휴대폰에서도 2로 그려 메모리와 그리는 시간을 줄인다. */
export const DPR_CAP = 2;
/** 캔버스 한 변의 최대 화소 수. */
export const MAX_BITMAP = 2048;
/** 칸 글자가 이보다 작아지면 글자를 숨긴다. */
export const MIN_LABEL_PX = 10;
export const MAX_LABEL_PX = 18;
export const FONT_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

/** 화면 크기(css px)와 화소 배율로 캔버스 화소 수를 정한다. */
export function bitmapSize(cssSize: number, dpr: number): number {
  const ratio = Math.min(DPR_CAP, Math.max(1, Number.isFinite(dpr) ? dpr : 1));
  return Math.max(1, Math.min(MAX_BITMAP, Math.round(cssSize * ratio)));
}

/**
 * 칸 글자 크기(css px). 반지름의 3/4 지점에서 칸 폭(현의 길이)의 80%를 넘지 않게 한다.
 * MIN_LABEL_PX보다 작으면 null(글자를 숨긴다).
 */
export function labelFontPx(n: number, radius: number): number | null {
  if (n <= 0) return null;
  if (n <= 2) return MAX_LABEL_PX;
  const chord = 2 * 0.75 * radius * Math.sin(Math.PI / n);
  const px = Math.min(MAX_LABEL_PX, Math.floor(chord * 0.8));
  return px >= MIN_LABEL_PX ? px : null;
}

/** 칸 이름 끝을 가장자리에서 띄우는 길이(css px). 오른쪽 안쪽 바늘(길이 32px)에 가리지 않게 한다. */
export const LABEL_RIM_GAP = 36;

/**
 * 칸 이름을 놓는 구간(가운데에서의 거리, css px). 이름은 outer에 끝을 맞춰 그린다.
 * 시작은 반지름의 20%다. 칸이 많아 그곳의 칸 폭이 글자 높이보다 좁으면 넓어지는 지점부터(반지름의 30%까지).
 */
export function labelSpan(n: number, radius: number, fontPx: number): { inner: number; outer: number } {
  const fits = n <= 2 ? 0 : (fontPx * 1.2) / (2 * Math.sin(Math.PI / n));
  return { inner: Math.min(radius * 0.3, Math.max(radius * 0.2, fits)), outer: radius - LABEL_RIM_GAP };
}

/** 칸 경계선 굵기(css px). 칸이 많을수록 가늘게. */
export function borderPx(n: number): number {
  if (n <= 24) return 2;
  if (n <= 80) return 1;
  return 0.75;
}

type Segmenter = { segment(input: string): Iterable<{ segment: string }> };

/**
 * 폭 maxWidth에 들어가게 글자를 자르고 끝에 "…"를 붙인다. 글자를 눌러 줄이지 않는다.
 * 한 글자도 들어가지 않으면 빈 문자열.
 */
export function fitLabel(text: string, maxWidth: number, measure: (s: string) => number, seg?: Segmenter | null): string {
  if (measure(text) <= maxWidth) return text;
  const parts = seg ? Array.from(seg.segment(text), (x) => x.segment) : Array.from(text);
  let lo = 0;
  let hi = parts.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(parts.slice(0, mid).join('') + '…') <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo === 0 ? '' : parts.slice(0, lo).join('') + '…';
}
