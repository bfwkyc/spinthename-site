// 폭죽: 결과가 나오면 화면 안 무작위 위치 열다섯 곳에서 불꽃을 터뜨린다(0초·0.6초·1.2초에 다섯 곳씩, 2초 남짓이면 모두 사라진다).
// 발사 위치는 결과 창 밖, 화면 가장자리 8% 밖에서만 고른다(2026-11-22 사용자 결정 "무작위 방식할게").
// 빛줄기·그림자·흐림·filter 없이 점만 그린다(돌림판 위 성능 규칙, CLAUDE.md). 라이브러리 없이 캔버스로 그린다.
// (2026-11-21 사용자 결정 "네 모서리에서 입자가 떨어짐은 유지하되 색종이가 아닌 폭죽"과 "모서리마다 불꽃이 세 번 터지고, 빛줄기 없이 짧게 사라짐")
// 캔버스는 결과 창(<dialog>) 안에 둔다. 창은 브라우저 맨 위 층에 떠서, 페이지에 둔 캔버스는 창 뒤로 가려진다.
// 결과 창 자리(둘레 CLEAR_MARGIN 포함)에는 그리지 않는다. 이름과 버튼을 가리지 않게 하려는 것이다(2026-11-13 사용자 결정).
// 움직임 줄이기에서는 부르는 쪽(app.ts)이 아예 부르지 않는다.

import { PALETTE } from './color.ts';

/** 결과 창 둘레에서 그리지 않는 여백(CSS 화소). */
export const CLEAR_MARGIN = 12;
/** 큰 화면(화소 배율 3 휴대폰)에서 캔버스가 너무 커지지 않게 배율을 2로 묶는다. */
const MAX_DPR = 2;
/** 모서리마다 터뜨리는 시점(프레임, 60fps 기준 0초·0.6초·1.2초). */
export const BURST_TIMES: readonly number[] = [0, 36, 72];
/** 불꽃 점 하나의 수명(프레임, 60fps 기준 0.8초). 마지막 터짐(1.2초) 뒤 0.8초면 모두 사라진다(2초). */
const LIFE = 48;
const GRAVITY = 0.07;
const DRAG = 0.955;
/** 한 번 터질 때 점 수. */
const PER_BURST = 26;
const SPEED_MIN = 3.5;
const SPEED_MAX = 6.5;
/** 범위 배율의 기준(짧은 쪽 CSS 화소)과 최대 배율. */
const PHONE_SHORT_SIDE = 400;
const MAX_SPREAD = 2;
/** 점 크기 배율의 최소값: 휴대폰도 1.5배(2026-11-22 사용자 결정 "모바일 점크기도 1.5배"). PC·태블릿은 범위 배율(최대 2배)을 따른다. */
const DOT_MIN_SCALE = 1.5;

/** 한 번(시각)에 터뜨릴 곳의 수. 모든 기기에서 같다(2026-11-22 사용자 결정 "모바일도 5개로"). */
export const SPOTS_PER_TIME = 5;
/** 발사 위치를 고르지 않는 가장자리 폭(화면 너비·높이에 대한 비율). */
export const EDGE = 0.08;

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  /** 시작까지 남은 프레임. 0 이하이면 움직이기 시작한다. */
  wait: number;
  /** 움직이기 시작한 뒤 지난 프레임. */
  life: number;
}

/**
 * 0 이상 1 미만의 수를 내는 함수. 사이트는 자바스크립트 기본 난수 함수를 쓰지 않으므로(뽑기 공정성 규칙, random.test.mjs) 브라우저 암호 난수를 쓴다.
 * 점 하나에 여러 번 쓰여 한 번에 수백 개가 필요하므로, 하나씩 부르지 않고 묶음으로 받아 둔다.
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

/** 결과 창 자리(둘레 여백 포함)를 뺀 화면 안에서 발사 위치를 고른다. 자리 수는 count보다 적을 수 있다(60번 안에 못 찾으면 건너뜀). */
export function pickSpots(
  rand: () => number,
  width: number,
  height: number,
  box: { left: number; top: number; width: number; height: number },
  count: number,
): [number, number][] {
  const out: [number, number][] = [];
  const mx = width * EDGE;
  const my = height * EDGE;
  for (let n = 0; n < count; n++) {
    for (let tries = 0; tries < 60; tries++) {
      const x = mx + rand() * (width - 2 * mx);
      const y = my + rand() * (height - 2 * my);
      const inBox =
        x >= box.left - CLEAR_MARGIN &&
        x <= box.left + box.width + CLEAR_MARGIN &&
        y >= box.top - CLEAR_MARGIN &&
        y <= box.top + box.height + CLEAR_MARGIN;
      if (!inBox) {
        out.push([x, y]);
        break;
      }
    }
  }
  return out;
}

/**
 * 화면 크기에 따른 불꽃 범위 배율. 짧은 쪽이 400px 이하(휴대폰)는 1, 그보다 크면 늘어나고 최대 2배다.
 * 태블릿과 PC에서는 불꽃이 더 멀리 퍼진다(2026-11-22 사용자 결정 "PC/탭은 폭죽의 범위가 넓어도 되겠어").
 */
export function spreadScale(width: number, height: number): number {
  return Math.min(MAX_SPREAD, Math.max(1, Math.min(width, height) / PHONE_SHORT_SIDE));
}

/** 한 곳에서 한 번 터뜨릴 불꽃 점을 만든다. x, y는 픽셀 좌표, wait는 시작까지 프레임 수. scale은 범위 배율이고, 점 크기와 범위에 같이 쓴다(PC·태블릿만 커진다). */
export function spawnBurst(x: number, y: number, wait: number, rand: () => number = bulkRandom(), scale = 1): Spark[] {
  const out: Spark[] = [];
  const turn = rand() * Math.PI * 2;
  for (let i = 0; i < PER_BURST; i++) {
    const ang = turn + (i / PER_BURST) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const v = (SPEED_MIN + rand() * (SPEED_MAX - SPEED_MIN)) * scale;
    out.push({
      x,
      y,
      vx: Math.cos(ang) * v,
      vy: Math.sin(ang) * v,
      r: (1.8 + rand() * 1.2) * Math.max(DOT_MIN_SCALE, scale),
      color: PALETTE[Math.floor(rand() * PALETTE.length) % PALETTE.length] ?? '#2B6CB0',
      wait,
      life: 0,
    });
  }
  return out;
}

/** k장(초당 60장 기준)만큼 움직이고, 수명이 다한 점을 뺀다. */
export function step(sparks: Spark[], k: number): Spark[] {
  const drag = Math.pow(DRAG, k);
  const out: Spark[] = [];
  for (const p of sparks) {
    if (p.wait > 0) {
      p.wait -= k;
      out.push(p);
      continue;
    }
    p.life += k;
    if (p.life >= LIFE) continue;
    p.vx *= drag;
    p.vy = p.vy * drag + GRAVITY * k;
    p.x += p.vx * k;
    p.y += p.vy * k;
    out.push(p);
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
  let sparks: Spark[] = [];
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
    sparks = step(sparks, k);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (sparks.length === 0) {
      stop();
      return;
    }
    const h = window.innerHeight;
    const r = box.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(r.left - CLEAR_MARGIN, r.top - CLEAR_MARGIN, r.width + CLEAR_MARGIN * 2, r.height + CLEAR_MARGIN * 2);
    ctx.clip('evenodd');
    for (const p of sparks) {
      if (p.wait > 0) continue;
      ctx.globalAlpha = Math.max(0, 1 - p.life / LIFE);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    raf = requestAnimationFrame(frame);
  }

  function stop(): void {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    sparks = [];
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
    const scale = spreadScale(w, h);
    const r = box.getBoundingClientRect();
    const spots = pickSpots(rand, w, h, r, SPOTS_PER_TIME * BURST_TIMES.length);
    spots.forEach(([x, y], i) => {
      const t = BURST_TIMES[Math.floor(i / SPOTS_PER_TIME)] ?? 0;
      sparks.push(...spawnBurst(x, y, t, rand, scale));
    });
    canvas.dataset.playing = '1';
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => {
    if (raf) fit();
  });

  return { play, stop };
}
