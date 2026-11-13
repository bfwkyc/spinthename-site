// 색종이: 결과가 나오면 화면 네 모서리에서 한 번만 터뜨린다(라이브러리 없이 캔버스로 그린다).
// 캔버스는 결과 창(<dialog>) 안에 둔다. 창은 브라우저 맨 위 층에 떠서, 페이지에 둔 캔버스는 창 뒤로 가려진다.
// 결과 창 자리(둘레 CLEAR_MARGIN 포함)에는 그리지 않는다. 이름과 버튼을 가리지 않게 하려는 것이다(2026-11-13 사용자 결정).
// 움직임 줄이기에서는 부르는 쪽(app.ts)이 아예 부르지 않는다.

import { PALETTE } from './color.ts';

/** 결과 창 둘레에서 그리지 않는 여백(CSS 화소). */
export const CLEAR_MARGIN = 12;
/** 조각의 수명(초당 60장 기준 장 수). 조각마다 0.8~1.2배라 2~3초(120~180장) 안에 모두 사라진다. 대부분은 그 전에 화면 아래로 나간다. */
const LIFE = 150;
const GRAVITY = 0.28;
const DRAG = 0.965;
/** 큰 화면(화소 배율 3 휴대폰)에서 캔버스가 너무 커지지 않게 배율을 2로 묶는다. */
const MAX_DPR = 2;

export interface Burst {
  /** 화면 너비·높이에 대한 비율(0~1). */
  x: number;
  y: number;
  /** 가운데 방향(도). 0 = 오른쪽, 90 = 위. */
  angle: number;
  /** 퍼지는 폭(도). */
  spread: number;
  speed: number;
  count: number;
}

export interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  round: boolean;
  rot: number;
  vr: number;
  tilt: number;
  vt: number;
  life: number;
  max: number;
}

/** 네 모서리에서 동시에: 위 모서리는 안쪽 아래로, 아래 모서리는 안쪽 위로. */
export const CORNER_BURSTS: readonly Burst[] = [
  { x: 0, y: 0, angle: -40, spread: 50, speed: 17, count: 55 },
  { x: 1, y: 0, angle: -140, spread: 50, speed: 17, count: 55 },
  { x: 0, y: 1, angle: 55, spread: 40, speed: 22, count: 65 },
  { x: 1, y: 1, angle: 125, spread: 40, speed: 22, count: 65 },
];

/**
 * 0 이상 1 미만의 수를 내는 함수. 사이트는 자바스크립트 기본 난수 함수를 쓰지 않으므로(뽑기 공정성 규칙, random.test.mjs) 브라우저 암호 난수를 쓴다.
 * 조각 하나에 11번 쓰여 한 번에 수천 개가 필요하므로, 하나씩 부르지 않고 묶음으로 받아 둔다(한 번에 최대 16384개, 65536바이트).
 */
export function bulkRandom(size = 4096): () => number {
  const buf = new Uint32Array(size);
  let i = size;
  return () => {
    if (i >= size) {
      crypto.getRandomValues(buf);
      i = 0;
    }
    return (buf[i++] ?? 0) / 4294967296;
  };
}

/** 한 번 터뜨릴 조각을 만든다. rand는 시험에서 바꿔 끼운다. */
export function spawn(b: Burst, width: number, height: number, rand: () => number = bulkRandom()): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < b.count; i++) {
    const ang = ((b.angle + (rand() - 0.5) * b.spread) * Math.PI) / 180;
    const v = b.speed * (0.55 + rand() * 0.6);
    out.push({
      x: b.x * width,
      y: b.y * height,
      vx: Math.cos(ang) * v,
      vy: -Math.sin(ang) * v,
      w: 6 + rand() * 6,
      h: 4 + rand() * 5,
      color: PALETTE[Math.floor(rand() * PALETTE.length) % PALETTE.length] ?? '#2B6CB0',
      round: rand() < 0.3,
      rot: rand() * Math.PI * 2,
      vr: (rand() - 0.5) * 0.3,
      tilt: rand() * Math.PI * 2,
      vt: 0.08 + rand() * 0.12,
      life: 0,
      max: LIFE * (0.8 + rand() * 0.4),
    });
  }
  return out;
}

/** k장(초당 60장 기준)만큼 움직이고, 수명이 다했거나 화면 아래로 나간 조각을 뺀다. */
export function step(pieces: Piece[], k: number, height: number): Piece[] {
  const drag = Math.pow(DRAG, k);
  const out: Piece[] = [];
  for (const p of pieces) {
    p.life += k;
    p.vx *= drag;
    p.vy = p.vy * drag + GRAVITY * k;
    p.x += p.vx * k + Math.sin(p.tilt) * 0.6;
    p.y += p.vy * k;
    p.rot += p.vr * k;
    p.tilt += p.vt * k;
    if (p.life < p.max && p.y < height + 40) out.push(p);
  }
  return out;
}

export interface Confetti {
  play(): void;
  stop(): void;
}

/**
 * canvas는 결과 창 안의 화면 전체 캔버스(CSS `position: fixed; inset: 0`), box는 그리지 않을 자리(결과 창).
 * 도는 동안 canvas에 data-playing="1"을 단다(화면 시험이 본다).
 */
export function createConfetti(canvas: HTMLCanvasElement, box: HTMLElement): Confetti {
  const ctx = canvas.getContext('2d');
  let pieces: Piece[] = [];
  let raf = 0;
  let last = 0;
  let dpr = 1;
  const rand = bulkRandom();

  function fit(): void {
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }

  function frame(now: number): void {
    if (!ctx) return;
    const k = Math.min((now - last) / (1000 / 60), 3);
    last = now;
    const w = window.innerWidth;
    const h = window.innerHeight;
    pieces = step(pieces, k, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (pieces.length === 0) {
      stop();
      return;
    }
    const r = box.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(r.left - CLEAR_MARGIN, r.top - CLEAR_MARGIN, r.width + CLEAR_MARGIN * 2, r.height + CLEAR_MARGIN * 2);
    ctx.clip('evenodd');
    for (const p of pieces) {
      ctx.globalAlpha = Math.max(0, Math.min(1, (p.max - p.life) / 20));
      ctx.fillStyle = p.color;
      // 회전한 뒤 세로로 눌러 뒤집히는 모양을 낸다(rotate → scale(1, cos tilt)를 한 행렬로).
      const c = Math.cos(p.rot);
      const s = Math.sin(p.rot);
      const t = Math.cos(p.tilt);
      ctx.setTransform(dpr * c, dpr * s, -dpr * s * t, dpr * c * t, dpr * p.x, dpr * p.y);
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
    }
    ctx.restore();
    raf = requestAnimationFrame(frame);
  }

  function stop(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    pieces = [];
    delete canvas.dataset.playing;
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function play(): void {
    if (!ctx) return;
    stop();
    fit();
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const b of CORNER_BURSTS) pieces.push(...spawn(b, w, h, rand));
    canvas.dataset.playing = '1';
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => {
    if (raf) fit();
  });

  return { play, stop };
}
