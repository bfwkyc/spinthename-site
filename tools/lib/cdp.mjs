// 화면 없는 Chrome을 새 임시 프로필로 띄워 CDP(Chrome DevTools Protocol)로 조작한다. 외부 패키지 없음.
// 사용자 프로필은 절대 쓰지 않는다. 버전을 알려고 Chrome을 따로 실행하지 않는다(Browser.getVersion을 쓴다).
// 오류가 나도 Chrome이 남지 않게 close()와 종료 처리기에서 정리한다.

import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const DEFAULT_CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const alive = new Set();
const profiles = new Set();

function removeProfileSync(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    profiles.delete(dir);
  } catch {
    // Chrome이 아직 파일을 잡고 있으면 지우지 못할 수 있다.
  }
}

function killTree(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  try {
    execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // 이미 끝났다.
    }
  }
}

process.once('exit', () => {
  for (const c of alive) killTree(c);
  for (const dir of [...profiles]) removeProfileSync(dir);
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.once(sig, () => {
    for (const c of alive) killTree(c);
    for (const dir of [...profiles]) removeProfileSync(dir);
    process.exit(130);
  });
}

function waitExit(child, ms) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

const KEYS = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
  Tab: { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 },
};

export async function launchChrome({ chromePath = process.env.CHROME_PATH || DEFAULT_CHROME, extraArgs = [] } = {}) {
  if (!existsSync(chromePath)) throw new Error(`Chrome not found at ${chromePath} (set CHROME_PATH)`);
  const profile = mkdtempSync(join(tmpdir(), 'stn-chrome-'));
  profiles.add(profile);
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--mute-audio',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--window-size=1280,800',
    ...extraArgs,
    'about:blank',
  ];
  const child = spawn(chromePath, args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  alive.add(child);
  child.once('exit', () => alive.delete(child));

  let closed = false;
  async function cleanup() {
    killTree(child);
    await waitExit(child, 3000);
    for (let i = 0; i < 10; i++) {
      try {
        rmSync(profile, { recursive: true, force: true });
        profiles.delete(profile);
        break;
      } catch {
        await sleep(300);
      }
    }
  }

  let wsUrl;
  try {
    wsUrl = await new Promise((resolve, reject) => {
      let buf = '';
      const timer = setTimeout(() => reject(new Error('Chrome did not print a DevTools URL within 20 s')), 20_000);
      child.stderr.on('data', (d) => {
        buf += d;
        const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      child.once('error', (e) => {
        clearTimeout(timer);
        reject(e);
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Chrome exited early (code ${code})`));
      });
    });
  } catch (err) {
    await cleanup();
    throw err;
  }

  let ws;
  try {
    ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('DevTools WebSocket did not open within 10 s')), 10_000);
      ws.addEventListener(
        'open',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
      ws.addEventListener(
        'error',
        () => {
          clearTimeout(timer);
          reject(new Error('DevTools WebSocket error'));
        },
        { once: true },
      );
    });
  } catch (err) {
    await cleanup();
    throw err;
  }

  let nextId = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
    if (msg.id !== undefined) {
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(new Error(`${p.method}: ${JSON.stringify(msg.error)}`));
      else p.resolve(msg.result);
      return;
    }
    for (const l of listeners) l(msg);
  });

  function send(method, params = {}, sessionId, timeoutMs = 15_000) {
    if (closed) return Promise.reject(new Error(`browser closed (${method})`));
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP timeout after ${timeoutMs} ms: ${method}`));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timer, method });
      const msg = { id, method, params };
      if (sessionId) msg.sessionId = sessionId;
      ws.send(JSON.stringify(msg));
    });
  }

  function onEvent(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function waitEvent(method, sessionId, predicate = () => true, timeoutMs = 15_000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        off();
        reject(new Error(`timeout waiting for ${method}`));
      }, timeoutMs);
      const off = onEvent((msg) => {
        if (msg.method !== method || (sessionId && msg.sessionId !== sessionId)) return;
        if (!predicate(msg.params)) return;
        clearTimeout(timer);
        off();
        resolve(msg.params);
      });
    });
  }

  async function close() {
    if (closed) return;
    try {
      await send('Browser.close', {}, undefined, 3000);
    } catch {
      // 이미 닫혔거나 응답이 없다. 아래에서 프로세스를 정리한다.
    }
    closed = true;
    try {
      ws.close();
    } catch {
      // 무시
    }
    await waitExit(child, 3000);
    await cleanup();
  }

  let version;
  try {
    version = await send('Browser.getVersion');
  } catch (err) {
    closed = true;
    try {
      ws.close();
    } catch {
      // 무시
    }
    await cleanup();
    throw err;
  }

  async function newPage({ width = 1280, height = 800, dpr = 1, mobile = false, media = [], cpu = 1, initScripts = [] } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const S = (m, p, t) => send(m, p, sessionId, t);
    const problems = [];
    const off = onEvent((msg) => {
      if (msg.sessionId !== sessionId) return;
      const p = msg.params;
      if (msg.method === 'Runtime.exceptionThrown') {
        problems.push('exception: ' + (p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text));
      } else if (msg.method === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) {
        problems.push(`console.${p.type}: ` + p.args.map((a) => a.value ?? a.description).join(' '));
      } else if (msg.method === 'Log.entryAdded' && p.entry.level === 'error') {
        problems.push(`log: ${p.entry.text} ${p.entry.url ?? ''}`.trim());
      }
    });
    await S('Page.enable');
    await S('Runtime.enable');
    await S('Log.enable');
    await S('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
    await S('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (cpu !== 1) await S('Emulation.setCPUThrottlingRate', { rate: cpu });
    await S('Emulation.setEmulatedMedia', { features: media });
    for (const source of initScripts) await S('Page.addScriptToEvaluateOnNewDocument', { source });

    const page = {
      sessionId,
      targetId,
      problems,
      send: S,
      async goto(url, { timeoutMs = 20_000 } = {}) {
        const loaded = waitEvent('Page.loadEventFired', sessionId, () => true, timeoutMs);
        const r = await S('Page.navigate', { url });
        if (r.errorText) throw new Error(`navigate ${url}: ${r.errorText}`);
        await loaded;
      },
      async reload({ timeoutMs = 20_000 } = {}) {
        const loaded = waitEvent('Page.loadEventFired', sessionId, () => true, timeoutMs);
        await S('Page.reload', {});
        await loaded;
      },
      async eval(expression, { timeoutMs = 20_000 } = {}) {
        const r = await S('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, timeoutMs);
        if (r.exceptionDetails) {
          const d = r.exceptionDetails;
          throw new Error('page error: ' + (d.exception?.description ?? d.text));
        }
        return r.result.value;
      },
      /** 페이지 안에서 함수를 실행한다. 함수 본문은 소스 그대로 보낸다(역슬래시가 바뀌지 않는다). */
      call(fn, ...args) {
        return page.eval(`(${fn.toString()})(...${JSON.stringify(args)})`);
      },
      /** 페이지 안에서 조건이 참이 될 때까지 기다린다. 참이 된 값을 돌려준다. */
      async waitFor(fn, { args = [], timeoutMs = 10_000 } = {}) {
        const src = `new Promise((resolve, reject) => {
          const check = (${fn.toString()});
          const args = ${JSON.stringify(args)};
          const t0 = performance.now();
          (function tick() {
            let v;
            try { v = check(...args); } catch (e) { v = false; }
            if (v) return resolve(v);
            if (performance.now() - t0 > ${timeoutMs}) return reject(new Error('waitFor timed out: ' + ${JSON.stringify(fn.toString().slice(0, 120))}));
            setTimeout(tick, 20);
          })();
        })`;
        return page.eval(src, { timeoutMs: timeoutMs + 5000 });
      },
      media(features) {
        return S('Emulation.setEmulatedMedia', { features });
      },
      async press(name) {
        const k = KEYS[name];
        if (!k) throw new Error(`unknown key ${name}`);
        await S('Input.dispatchKeyEvent', { type: 'keyDown', ...k });
        await S('Input.dispatchKeyEvent', { type: 'keyUp', key: k.key, code: k.code, windowsVirtualKeyCode: k.windowsVirtualKeyCode });
      },
      /** 진짜 마우스 클릭(사용자 동작으로 인정된다). */
      async click(selector) {
        const box = await page.call((sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          el.scrollIntoView({ block: 'center', inline: 'center' });
          const r = el.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
        }, selector);
        if (!box || box.w === 0 || box.h === 0) throw new Error(`cannot click ${selector}: not visible`);
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
          await S('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
        }
      },
      insertText(text) {
        return S('Input.insertText', { text });
      },
      async close() {
        off();
        try {
          await send('Target.closeTarget', { targetId });
        } catch {
          // 이미 닫혔다.
        }
      },
    };
    return page;
  }

  return { version, send, onEvent, waitEvent, newPage, close };
}
