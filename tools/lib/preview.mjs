// astro preview를 빈 포트에 띄운다. 셸 없이 node로 직접 실행하고, 끝나면 반드시 끈다.
// 응답에 우리 사이트 표시(data-app="spinthename")가 있는지 확인해 다른 서버를 시험하지 않게 한다.
// --ignore-lock: Astro 7은 미리보기 서버를 하나만 켜도록 .astro/preview.json을 쓰고 읽는다. 이 옵션이 없으면
// 사용자가 켜 둔 npm run preview 때문에 시험이 막힌다. 시험 서버는 그 파일을 읽지도 쓰지도 않는다.

import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';

const MARKER = 'data-app="spinthename"';

export function freePort() {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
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

export async function startPreview(root) {
  const port = await freePort();
  const pkg = JSON.parse(readFileSync(join(root, 'node_modules', 'astro', 'package.json'), 'utf8'));
  const bin = join(root, 'node_modules', 'astro', pkg.bin.astro);
  const child = spawn(process.execPath, [bin, 'preview', '--ignore-lock', '--host', '127.0.0.1', '--port', String(port)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let output = '';
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));
  const onExit = () => killTree(child);
  process.once('exit', onExit);

  const url = `http://127.0.0.1:${port}`;
  const stop = async () => {
    process.removeListener('exit', onExit);
    killTree(child);
    await new Promise((r) => setTimeout(r, 200));
  };

  const t0 = Date.now();
  for (;;) {
    if (child.exitCode !== null) {
      throw new Error(`astro preview exited (code ${child.exitCode}):\n${output}`);
    }
    try {
      const res = await fetch(url + '/');
      const body = await res.text();
      if (res.status === 200 && body.includes(MARKER)) break;
      if (res.status === 200) {
        await stop();
        throw new Error(`port ${port} answered without our site marker; refusing to test another server`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('port ')) throw err;
      // 아직 준비 중이다.
    }
    if (Date.now() - t0 > 30_000) {
      await stop();
      throw new Error(`astro preview did not start within 30 s:\n${output}`);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return { url, port, stop, output: () => output };
}
