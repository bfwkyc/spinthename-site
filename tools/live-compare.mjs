// 배포 전후 비교: dist(방금 만든 빌드)의 모든 파일을 지금 사이트(spinthename.net)의 응답과 바이트까지 비교한다.
// 실행: node tools/live-compare.mjs [--before | --after] [--dist=dist] [--origin=https://spinthename.net] [--expect=/ko/*,/]
//   --before (기본): 배포 전. 다른 파일 목록을 보여 준다. --expect로 "이번에 바뀔 주소"를 주면 그 밖의 것을 "예상 밖"으로 가려 알린다.
//   --after: 배포 뒤. 알려진 정상(404.html, _headers) 말고 다른 파일이 하나라도 있으면 실패한다.
// 예상 밖이 나오면 다른 창이 먼저 배포했거나 올리지 않은 변경이 있을 수 있다. 멈추고 사용자에게 알린다(.claude/rules/deploy-rules.md).
// 먼저 npm run build(또는 npm run release-check)로 dist를 만든다. 요청마다 주소 뒤에 숫자를 붙이고 캐시를 쓰지 않는다.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KNOWN_NORMAL, badPathArg, classifyDiff, distFiles, stripCloudflareInjection } from './lib/live.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = resolve(ROOT, arg('dist') ?? 'dist');
const ORIGIN = (arg('origin') ?? 'https://spinthename.net').replace(/\/$/, '');
const AFTER = process.argv.includes('--after');
const EXPECT = (arg('expect') ?? '').split(',').map((s) => s.trim()).filter(Boolean);

for (const p of EXPECT) {
  const bad = badPathArg(p);
  if (bad !== null) {
    console.error(`live-compare: ${bad}`);
    process.exit(2);
  }
}

const files = distFiles(DIST);
const stamp = Date.now();
const rows = [];
for (const { url, file } of files) {
  const local = readFileSync(file);
  let status = 0;
  let same = false;
  let cf = false;
  try {
    const res = await fetch(`${ORIGIN}${url}?cmp=${stamp}`, { redirect: 'manual', headers: { 'cache-control': 'no-cache' } });
    status = res.status;
    if (status === 200) {
      const live = Buffer.from(await res.arrayBuffer());
      same = Buffer.compare(live, local) === 0;
      // HTML은 Cloudflare가 끼워 넣은 스크립트 한 덩어리만 뺐을 때 빌드와 바이트까지 같으면 "같음"으로 센다(따로 개수를 보인다).
      if (!same && file.endsWith('.html')) {
        const s = stripCloudflareInjection(live.toString('utf8'));
        if (s.stripped && Buffer.compare(Buffer.from(s.html, 'utf8'), local) === 0) same = cf = true;
      }
    }
  } catch {
    status = -1;
  }
  rows.push({ url, status, same, cf });
}

const diff = rows.filter((r) => !r.same);
const labelled = diff.map((r) => ({ ...r, label: classifyDiff(r, EXPECT) }));
const count = (label) => labelled.filter((r) => r.label === label).length;
const cfCount = rows.filter((r) => r.cf).length;
console.log(`파일 ${rows.length}개: 같음 ${rows.length - diff.length}(그중 Cloudflare 끼워 넣기만 뺀 HTML ${cfCount}), 다름 ${diff.length} (알려진 정상 ${count('known')}, 예상 ${count('expected')}, 예상 밖 ${count('unexpected')})`);
const NAMES = { known: '알려진 정상', expected: '예상', unexpected: '예상 밖' };
for (const r of labelled) console.log(`다름 ${r.status} ${r.url}  [${NAMES[r.label]}]`);
console.log(`알려진 정상: ${Object.entries(KNOWN_NORMAL).map(([u, s]) => `${u}(${s})`).join(', ')}`);

const unexpected = count('unexpected');
if (AFTER) {
  const others = count('expected') + unexpected;
  if (others > 0) {
    console.error(`live-compare --after failed: ${others} file(s) differ from the build after the deploy`);
    process.exit(1);
  }
  console.log('live-compare --after passed: the live site equals the build (except the known normal files)');
} else if (EXPECT.length > 0 && unexpected > 0) {
  console.error(`live-compare --before: ${unexpected} unexpected difference(s). Another session may have deployed, or there is an unpublished change. Stop and tell the user.`);
  process.exit(1);
} else if (EXPECT.length === 0) {
  console.log('(--expect 로 이번에 바뀔 주소를 주면 "예상 밖"을 가려 준다)');
}
