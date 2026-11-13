// 성능 시험: 항목 200개 돌림판을 휴대폰 흉내(390×844, 화소 배율 3, CPU 4배 느리게)에서 돌려 잰다.
// 실행: npm run perf (먼저 npm run build). 3번 재서 가장 나쁜 값으로 판정한다. 결과는 test-results/perf-*.json.
// 헤드리스 Chrome은 화면 주사율 제한 없이 그릴 수 있어(2026-10-31 측정: 프레임 간격 p95 약 3 ms),
// "회전 중 바쁜 비율"은 프레임 한 장당 작업 시간을 재서 초당 60장 기준으로 바꿔 판정한다(busy60Pct).
// 원래 비율(rawBusyPct)도 함께 남긴다. 실제 휴대폰은 따로 확인해야 한다.

import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome } from './lib/cdp.mjs';
import { startPreview } from './lib/preview.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FULL = [{ name: 'prefers-reduced-motion', value: 'no-preference' }];
const REPEATS = 3;
// 잴 페이지: 기본은 홈. --path=/presentation-order/ 처럼 주면 그 페이지(발표 순서에는 돌림판 위에 겹친 두 버튼이 있다).
const PAGE_PATH = process.argv.find((a) => a.startsWith('--path='))?.slice('--path='.length) ?? '/';

const GATES = {
  renderMs: 100,
  labelledRenderMs: 100,
  firstFrameMs: 100,
  busy60Pct: 20,
  p95IntervalMs: 40,
  maxIntervalMs: 100,
  // 처음 기준은 0개였다. 2026-10-31 측정에서 50~54 ms(CPU 4배 느리게, 실제로는 약 13 ms) 긴 작업이
  // 가끔 1개 생겼는데, 항목 수와 관계없고 우리 스크립트 실행 시간은 회전 전체에서 약 16 ms였다.
  // 가만히 있을 때와 항목 6개로 3번 돌릴 때는 0개였다. 브라우저 내부 작업이나 이 PC의 AdGuard가
  // 끼워 넣는 스크립트로 보여(추론), "1개 이하, 각각 80 ms 이하"로 바꿨다.
  // 2026-10-31: 기록(trace)으로 보니 그 긴 작업은 첫 마우스 입력 뒤 Chrome의 페이지 내용 읽기였다. 측정 전에 한 번 눌러 두어
  // 이제는 보통 0개다. 기준은 안전 여유로 그대로 둔다.
  longTasks: 1,
  longestTaskMs: 80,
  wallMsMin: 4200,
  wallMsMax: 4800,
  typingMs: 400,
};

const items200 = Array.from({ length: 200 }, (_, i) => (i % 2 ? `항목 ${i + 1}` : `Item ${i + 1}`));
const items60 = Array.from({ length: 60 }, (_, i) => (i % 2 ? `점심 ${i + 1}` : `Lunch ${i + 1}`));

function percentile(values, p) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
}

async function setAndRender(page, list) {
  return page.call(async (text) => {
    const done = new Promise((res) => document.addEventListener('stn:render', (e) => res(e.detail), { once: true }));
    const ta = document.getElementById('items');
    ta.value = text;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    return done;
  }, list.join('\n'));
}

async function measureRun(browser, base, { width, height, dpr, mobile, cpu }) {
  const page = await browser.newPage({ width, height, dpr, mobile, cpu, media: FULL });
  try {
    await page.goto(base + PAGE_PATH);
    await page.waitFor(() => document.documentElement.dataset.ready === '1', { timeoutMs: 20_000 });
    await page.send('Performance.enable', {});

    const labelled = await setAndRender(page, items60);
    const render = await setAndRender(page, items200);

    await page.call(() => {
      const ta = document.getElementById('items');
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      window.__typing = new Promise((res) => {
        let tIn = null;
        ta.addEventListener('input', () => (tIn = performance.now()), { once: true });
        document.addEventListener('stn:render', () => res(performance.now() - tIn), { once: true });
      });
    });
    await page.insertText('X');
    const typingMs = await page.eval('window.__typing');
    await page.call(() => document.getElementById('items').blur());

    // 첫 실제 마우스 입력 직후 Chrome이 AI 기능용으로 페이지 내용을 한 번 읽어 간다(AIPageContentAgent::ContentBuilder::Build).
    // CPU 4배 흉내에서 50~150 ms 긴 작업이 되어 회전 측정에 섞였다. 2026-10-31 Chrome 기록(trace)으로 확인했고 우리 코드가 아니다.
    // 측정 전에 제목을 한 번 눌러 먼저 끝내 둔다(이렇게 하면 회전 6번 모두 긴 작업 0개였다).
    // 그 전에 입력('X')의 저장(0.3초 뒤)이 끝나기를 기다린다. 저장 시간은 회전 측정에 넣지 않는다(입력 반응은 typingMs가 잰다).
    // 저장 이름은 페이지의 목록 이름을 따른다(홈은 stn.items.v1, 발표 순서는 stn.items.order.v1).
    await page.waitFor(() => {
      const list = document.getElementById('app').dataset.list;
      const key = !list || list === 'home' ? 'stn.items.v1' : `stn.items.${list}.v1`;
      return (JSON.parse(localStorage.getItem(key) || 'null')?.text ?? '').endsWith('X');
    }, { timeoutMs: 5000 });
    await page.click('h1');
    await new Promise((r) => setTimeout(r, 1500));
    // click()이 제목을 화면 가운데로 옮기므로, 돌림판이 보이는 맨 위에서 재도록 위치를 정해 둔다.
    await page.call(() => window.scrollTo(0, 0));

    const metric = (m, name) => (m.metrics.find((x) => x.name === name) || {}).value || 0;
    const before = await page.send('Performance.getMetrics', {});
    const spin = await page.call(async () => {
      const intervals = [];
      const longs = [];
      let last = null;
      let first = null;
      let running = true;
      let t0 = 0;
      const po = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) longs.push({ at: e.startTime - t0, ms: e.duration });
      });
      try {
        po.observe({ type: 'longtask' });
      } catch (e) {
        // longtask를 지원하지 않으면 비워 둔다.
      }
      const canvas = document.getElementById('wheel');
      const mo = new MutationObserver(() => {
        if (first === null) first = performance.now();
      });
      mo.observe(canvas, { attributes: true, attributeFilter: ['style'] });
      const loop = (ts) => {
        if (last !== null) intervals.push(ts - last);
        last = ts;
        if (running) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      const ended = new Promise((res) => document.addEventListener('stn:spin-end', (e) => res(e.detail), { once: true }));
      t0 = performance.now();
      document.getElementById('spin').click();
      const detail = await ended;
      const end = performance.now();
      running = false;
      mo.disconnect();
      // 끝난 뒤에 도착하는 긴 작업 기록을 받으려고 잠깐 기다린다.
      await new Promise((r) => setTimeout(r, 100));
      po.disconnect();
      return {
        firstFrameMs: first === null ? null : first - t0,
        wallMs: end - t0 - 150,
        intervals,
        longs,
        maxScroll: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        result: detail.index,
      };
    });
    const after = await page.send('Performance.getMetrics', {});

    // 색종이: 결과 창이 뜨면 네 모서리에서 터진다(움직임 켜짐). 위 회전 측정의 끝(결과 뒤 0.1초)에 시작 부분이 조금 들어간다.
    // 여기서는 그 뒤로 색종이가 끝날 때까지(data-playing이 빠질 때까지, 최대 4초) 프레임 간격·긴 작업·바쁜 비율을 따로 잰다.
    const cBefore = await page.send('Performance.getMetrics', {});
    const confetti = await page.call(async () => {
      const c = document.getElementById('result-confetti');
      const playing = c?.dataset.playing === '1';
      const intervals = [];
      const longs = [];
      const t0 = performance.now();
      const po = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) longs.push({ at: e.startTime - t0, ms: e.duration });
      });
      try {
        po.observe({ type: 'longtask' });
      } catch (e) {
        // longtask를 지원하지 않으면 비워 둔다.
      }
      await new Promise((res) => {
        let last = null;
        const loop = (ts) => {
          if (last !== null) intervals.push(ts - last);
          last = ts;
          if (c?.dataset.playing === '1' && performance.now() - t0 < 4000) requestAnimationFrame(loop);
          else res();
        };
        requestAnimationFrame(loop);
      });
      const ms = performance.now() - t0;
      await new Promise((r) => setTimeout(r, 100));
      po.disconnect();
      return { playing, ended: c?.dataset.playing !== '1', ms, intervals, longs };
    });
    const cAfter = await page.send('Performance.getMetrics', {});
    const cTaskSec = metric(cAfter, 'TaskDuration') - metric(cBefore, 'TaskDuration');
    const cPerFrameMs = confetti.intervals.length ? (cTaskSec * 1000) / confetti.intervals.length : Number.POSITIVE_INFINITY;

    const taskSec = metric(after, 'TaskDuration') - metric(before, 'TaskDuration');
    const wallSec = metric(after, 'Timestamp') - metric(before, 'Timestamp');
    const perFrameMs = spin.intervals.length ? (taskSec * 1000) / spin.intervals.length : Number.POSITIVE_INFINITY;
    return {
      labelledRenderMs: labelled.ms,
      labelledShown: labelled.labels,
      renderMs: render.ms,
      bitmap: render.bitmap,
      cssSize: render.cssSize,
      typingMs,
      firstFrameMs: spin.firstFrameMs,
      wallMs: spin.wallMs,
      rawBusyPct: (taskSec / wallSec) * 100,
      frames: spin.intervals.length,
      fps: spin.intervals.length / (spin.wallMs / 1000),
      perFrameMs,
      busy60Pct: (perFrameMs / (1000 / 60)) * 100,
      p95IntervalMs: percentile(spin.intervals, 95),
      maxIntervalMs: Math.max(0, ...spin.intervals),
      longTasks: spin.longs.filter((l) => l.ms > 50).length,
      longestTaskMs: Math.max(0, ...spin.longs.map((l) => l.ms)),
      longTaskTimes: spin.longs,
      maxScroll: spin.maxScroll,
      innerWidth: spin.innerWidth,
      confettiPlayed: confetti.playing,
      confettiEnded: confetti.ended,
      confettiMs: confetti.ms,
      confettiFrames: confetti.intervals.length,
      confettiBusy60Pct: (cPerFrameMs / (1000 / 60)) * 100,
      confettiP95IntervalMs: percentile(confetti.intervals, 95),
      confettiMaxIntervalMs: Math.max(0, ...confetti.intervals),
      confettiLongTasks: confetti.longs.filter((l) => l.ms > 50).length,
      confettiLongestTaskMs: Math.max(0, ...confetti.longs.map((l) => l.ms)),
      problems: page.problems,
    };
  } finally {
    await page.close();
  }
}

// 시험 직전 PC 사용률: 1초 동안 모든 코어의 사용 시간 변화로 잰다. 결과에 함께 남기고, 기준(30%)을 넘으면 알린다(시험을 막지는 않는다).
// 성능 시험이 PC 상태 때문에 흔들려(같은 코드에서 7.8%~21.8%) 값만 봐서는 코드 탓인지 PC 탓인지 가릴 수 없던 일 뒤에 더했다(2026-11-08, 규칙: 범용 동시 작업·시험 규칙 4절).
const CPU_WARN_PCT = 30;
async function sampleCpuLoadPct(ms = 1000) {
  const snap = () => cpus().reduce((acc, c) => ({ idle: acc.idle + c.times.idle, total: acc.total + c.times.user + c.times.nice + c.times.sys + c.times.idle + c.times.irq }), { idle: 0, total: 0 });
  const a = snap();
  await new Promise((r) => setTimeout(r, ms));
  const b = snap();
  const total = b.total - a.total;
  return total > 0 ? (1 - (b.idle - a.idle) / total) * 100 : 0;
}
const cpuLoadBeforePct = await sampleCpuLoadPct();
console.log(`CPU load before the test: ${cpuLoadBeforePct.toFixed(0)}% (${cpuLoadBeforePct > CPU_WARN_PCT ? `ABOVE ${CPU_WARN_PCT}%: let the PC settle and run again, and write this value in the result` : `at most ${CPU_WARN_PCT}%`})`);

const startedAt = new Date();
const preview = await startPreview(ROOT);
let browser;
const report = { startedAt: startedAt.toISOString(), node: process.version, cpu: cpus()[0]?.model ?? 'unknown', cpuLoadBeforePct: Math.round(cpuLoadBeforePct * 10) / 10, gates: GATES, runs: [], baseline: null };
const failures = [];
try {
  browser = await launchChrome();
  report.chrome = browser.version.product;
  const phone = { width: 390, height: 844, dpr: 3, mobile: true, cpu: 4 };
  report.conditions = { ...phone, path: PAGE_PATH, items: 200, motion: 'full', sound: 'off', headless: true, repeats: REPEATS };
  for (let i = 0; i < REPEATS; i++) report.runs.push(await measureRun(browser, preview.url, phone));
  report.baseline = await measureRun(browser, preview.url, { width: 1280, height: 800, dpr: 1, mobile: false, cpu: 1 });
} finally {
  if (browser) await browser.close();
  await preview.stop();
}

const worst = (key, pick = Math.max) => pick(...report.runs.map((r) => r[key] ?? Number.POSITIVE_INFINITY));
const summary = {
  renderMs: worst('renderMs'),
  labelledRenderMs: worst('labelledRenderMs'),
  typingMs: worst('typingMs'),
  firstFrameMs: worst('firstFrameMs'),
  busy60Pct: worst('busy60Pct'),
  rawBusyPct: worst('rawBusyPct'),
  fps: worst('fps'),
  perFrameMs: worst('perFrameMs'),
  p95IntervalMs: worst('p95IntervalMs'),
  maxIntervalMs: worst('maxIntervalMs'),
  longTasks: worst('longTasks'),
  longestTaskMs: worst('longestTaskMs'),
  wallMsMin: worst('wallMs', Math.min),
  wallMsMax: worst('wallMs'),
  confettiMs: worst('confettiMs'),
  confettiBusy60Pct: worst('confettiBusy60Pct'),
  confettiP95IntervalMs: worst('confettiP95IntervalMs'),
  confettiMaxIntervalMs: worst('confettiMaxIntervalMs'),
  confettiLongTasks: worst('confettiLongTasks'),
  confettiLongestTaskMs: worst('confettiLongestTaskMs'),
};
report.worst = summary;

const gate = (cond, msg) => {
  if (!cond) failures.push(msg);
};
gate(summary.renderMs <= GATES.renderMs, `render ${summary.renderMs.toFixed(1)} ms > ${GATES.renderMs}`);
gate(summary.labelledRenderMs <= GATES.labelledRenderMs, `labelled render ${summary.labelledRenderMs.toFixed(1)} ms > ${GATES.labelledRenderMs}`);
gate(summary.typingMs <= GATES.typingMs, `typing to redraw ${summary.typingMs.toFixed(0)} ms > ${GATES.typingMs}`);
gate(summary.firstFrameMs <= GATES.firstFrameMs, `click to first frame ${summary.firstFrameMs.toFixed(1)} ms > ${GATES.firstFrameMs}`);
gate(summary.busy60Pct <= GATES.busy60Pct, `main thread busy (60 fps equivalent) ${summary.busy60Pct.toFixed(1)}% > ${GATES.busy60Pct}%`);
gate(summary.p95IntervalMs <= GATES.p95IntervalMs, `p95 frame interval ${summary.p95IntervalMs.toFixed(1)} ms > ${GATES.p95IntervalMs}`);
gate(summary.maxIntervalMs <= GATES.maxIntervalMs, `max frame interval ${summary.maxIntervalMs.toFixed(1)} ms > ${GATES.maxIntervalMs}`);
gate(summary.longTasks <= GATES.longTasks, `${summary.longTasks} long tasks over 50 ms in one spin (allowed ${GATES.longTasks})`);
gate(summary.longestTaskMs <= GATES.longestTaskMs, `longest task ${summary.longestTaskMs.toFixed(0)} ms > ${GATES.longestTaskMs}`);
gate(summary.wallMsMin >= GATES.wallMsMin && summary.wallMsMax <= GATES.wallMsMax, `spin took ${summary.wallMsMin.toFixed(0)}..${summary.wallMsMax.toFixed(0)} ms`);
// 색종이(결과 뒤, 2026-11-13 추가): 회전과 같은 기준을 쓴다. 3초 안에 끝나야 한다(시작은 회전 측정 끝에서 0.1초 지난 뒤라 잰 시간은 그보다 짧다).
gate(summary.confettiBusy60Pct <= GATES.busy60Pct, `confetti: main thread busy (60 fps equivalent) ${summary.confettiBusy60Pct.toFixed(1)}% > ${GATES.busy60Pct}%`);
gate(summary.confettiP95IntervalMs <= GATES.p95IntervalMs, `confetti: p95 frame interval ${summary.confettiP95IntervalMs.toFixed(1)} ms > ${GATES.p95IntervalMs}`);
gate(summary.confettiMaxIntervalMs <= GATES.maxIntervalMs, `confetti: max frame interval ${summary.confettiMaxIntervalMs.toFixed(1)} ms > ${GATES.maxIntervalMs}`);
gate(summary.confettiLongTasks <= GATES.longTasks, `confetti: ${summary.confettiLongTasks} long tasks over 50 ms (allowed ${GATES.longTasks})`);
gate(summary.confettiLongestTaskMs <= GATES.longestTaskMs, `confetti: longest task ${summary.confettiLongestTaskMs.toFixed(0)} ms > ${GATES.longestTaskMs}`);
gate(summary.confettiMs <= 3000, `confetti still running after ${summary.confettiMs.toFixed(0)} ms`);
for (const r of report.runs) {
  gate(r.confettiPlayed && r.confettiEnded, `confetti did not play and end after the spin (played ${r.confettiPlayed}, ended ${r.confettiEnded})`);
  gate(r.maxScroll <= r.innerWidth, `page scrolled sideways (${r.maxScroll} > ${r.innerWidth})`);
  gate(r.problems.length === 0, `console problems: ${r.problems.join(' | ')}`);
  gate(r.bitmap === Math.round(r.cssSize * 2), `bitmap ${r.bitmap} for css ${r.cssSize}`);
}
report.passed = failures.length === 0;
report.failures = failures;

mkdirSync(join(ROOT, 'test-results'), { recursive: true });
const file = join(ROOT, 'test-results', `perf-${startedAt.toISOString().replace(/[:.]/g, '-')}.json`);
writeFileSync(file, JSON.stringify(report, null, 2));

const f1 = (v) => (typeof v === 'number' ? v.toFixed(1) : String(v));
console.log(`Chrome ${report.chrome}, Node ${report.node}, ${report.cpu}`);
console.log(`phone emulation 390x844 DPR 3, CPU x4, 200 items, worst of ${REPEATS}:`);
for (const [k, v] of Object.entries(summary)) console.log(`  ${k}: ${f1(v)}`);
console.log(`desktop baseline: render ${f1(report.baseline.renderMs)} ms, busy60 ${f1(report.baseline.busy60Pct)}%, ${f1(report.baseline.fps)} fps`);
for (const [i, r] of report.runs.entries()) {
  if (r.longTaskTimes.length) console.log(`  run ${i + 1} long tasks: ${r.longTaskTimes.map((l) => `${l.ms.toFixed(0)} ms at +${l.at.toFixed(0)} ms`).join(', ')}`);
}
console.log(`Saved ${file}`);
if (failures.length) {
  console.error('perf failed:\n - ' + failures.join('\n - '));
  process.exit(1);
}
console.log('perf passed');
