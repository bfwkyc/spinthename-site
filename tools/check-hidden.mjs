// 검사: 소스·시험·도구·글·설정 파일에 보이지 않는 글자(제어 문자, 방향 조절, 폭 없는 글자, BOM 등)가 없는지 본다.
// 실행: node tools/check-hidden.mjs [--root=<폴더>]   (npm run check:hidden, npm run verify, npm run release-check에 들어 있다)
// 일부러 넣은 줄은 그 줄에 `hidden-ok`를 적는다. 규칙과 까닭은 tools/lib/hidden-chars.mjs 맨 위.
// --root는 시험용이다: 그 폴더 안의 src, test, tools, public, workers와 설정 파일을 같은 방식으로 본다.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findHiddenChars } from './lib/hidden-chars.mjs';

const rootFlag = process.argv.find((a) => a.startsWith('--root='));
const ROOT = rootFlag ? resolve(rootFlag.slice('--root='.length)) : fileURLToPath(new URL('..', import.meta.url));
const DIRS = ['src', 'test', 'tools', 'public', 'workers'];
const FILES = ['README.md', 'package.json', 'astro.config.mjs', 'tsconfig.json', 'wrangler.jsonc'];
const EXTENSIONS = new Set(['.ts', '.mjs', '.js', '.astro', '.css', '.md', '.json', '.jsonc', '.txt', '.html', '.svg', '.xml']);
const SKIP = new Set(['node_modules', 'dist', '.astro', 'test-results', '.git']);

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (EXTENSIONS.has(extname(name))) out.push(p);
  }
  return out;
}

const files = [];
for (const d of DIRS) {
  const p = join(ROOT, d);
  if (existsSync(p)) files.push(...walk(p));
}
for (const f of FILES) {
  const p = join(ROOT, f);
  if (existsSync(p)) files.push(p);
}

const problems = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const hit of findHiddenChars(text)) {
    problems.push(`${relative(ROOT, file).split(sep).join('/')}:${hit.line}:${hit.column} ${hit.code} ${hit.kind}`);
  }
}

if (problems.length > 0) {
  console.error(`check:hidden failed: ${problems.length} hidden character(s)`);
  for (const p of problems.slice(0, 60)) console.error(`  ${p}`);
  if (problems.length > 60) console.error(`  ... and ${problems.length - 60} more`);
  console.error('Fix: remove them, write the escape with String.fromCodePoint(...) or \\u{...}, or put "hidden-ok" on a line that must keep one.');
  process.exit(1);
}
console.log(`check:hidden passed (${files.length} files)`);
