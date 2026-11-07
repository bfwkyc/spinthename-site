// 글의 분량을 단위(바이트, 글자 수, 문장 수)와 함께 잰다.
// 실행: npm run measure -- <파일>... [--base=<기준 글>]
//   예: npm run measure -- src/content/pages/ja/how-it-works.md --base=src/content/pages/ko/how-it-works.md
// 글자 수는 문자 단위이고 사실 ID 표시 [F: …]는 세지 않는다. 파일 크기(바이트)와 섞어 말하지 않는다.

import { existsSync, readFileSync } from 'node:fs';
import { describe, measure, ratio } from './lib/measure.mjs';

const args = process.argv.slice(2);
const baseFlag = args.find((a) => a.startsWith('--base='));
const files = args.filter((a) => !a.startsWith('--'));
if (files.length === 0) {
  console.error('usage: npm run measure -- <file>... [--base=<reference file>]');
  process.exit(2);
}
const missing = [...files, ...(baseFlag ? [baseFlag.slice('--base='.length)] : [])].filter((f) => !existsSync(f));
if (missing.length) {
  console.error(`file not found: ${missing.join(', ')}`);
  process.exit(2);
}
const base = baseFlag ? measure(readFileSync(baseFlag.slice('--base='.length), 'utf8')) : null;
if (base) console.log(describe(`${baseFlag.slice('--base='.length)} (기준)`, base) + '\n');
for (const f of files) {
  const m = measure(readFileSync(f, 'utf8'));
  console.log(describe(f, m));
  if (base) console.log(ratio(m, base));
  console.log('');
}
