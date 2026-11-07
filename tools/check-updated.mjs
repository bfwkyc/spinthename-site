// 배포 전 검사: 마지막 배포(git 태그 last-deploy) 뒤에 내용이 바뀐 글(src/content)은 updated 날짜도 바뀌었는지 본다.
// 실행: node tools/check-updated.mjs [--today=YYYY-MM-DD]   (npm run check:updated, npm run release-check에 들어 있다)
// 태그가 없으면 건너뛴다. 배포한 뒤에는 태그를 옮긴다: git tag -f last-deploy HEAD (배포한 커밋에서)

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { updatedProblem } from './lib/updated-check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TAG = 'last-deploy';

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 });
  } catch {
    return null;
  }
}

function contentFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...contentFiles(p));
    else if (name.endsWith('.md')) out.push(p);
  }
  return out.sort();
}

const todayFlag = process.argv.find((a) => a.startsWith('--today='));
const d = new Date();
const today = todayFlag ? todayFlag.slice('--today='.length) : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

if (git(['rev-parse', '--verify', '--quiet', `refs/tags/${TAG}`]) === null) {
  console.log(`check:updated skipped: no git tag "${TAG}" (after a deploy run: git tag -f ${TAG} HEAD)`);
  process.exit(0);
}

const problems = [];
let checked = 0;
for (const file of contentFiles(join(ROOT, 'src', 'content'))) {
  const rel = relative(ROOT, file).split(sep).join('/');
  const oldText = git(['show', `${TAG}:${rel}`]);
  const problem = updatedProblem({ newText: readFileSync(file, 'utf8'), oldText, today });
  checked += 1;
  if (problem) problems.push(`${rel}: ${problem}`);
}

if (problems.length) {
  console.error(`check:updated failed (${problems.length} of ${checked} text files, compared with tag ${TAG}):`);
  for (const p of problems) console.error(' - ' + p);
  console.error('Fix: set "updated:" in the front matter of each listed file to the date you changed it.');
  process.exit(1);
}
console.log(`check:updated passed (${checked} text files compared with tag ${TAG})`);
