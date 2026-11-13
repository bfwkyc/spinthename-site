// 검증을 마친 초안 폴더를 사이트 글(src/content)로 옮긴다. 사실 기반 글 규칙의 "반영 도구"다.
// 초안 폴더 구조: <초안>/<언어 폴더>/home.md, <초안>/<언어 폴더>/<slug>.md (언어 폴더는 en, ko, ja, zh-hant. slug와 어느 언어에 어느 페이지가 있는지는 src/lib/pages.ts)
// --langs=ja,zh-Hant처럼 언어를 정하면 그 언어의 글만 옮기고 다른 언어의 글은 건드리지 않는다.
// 옮길 때: 사실 ID 표시를 지우고, reviewed와 updated를 정하고, 금지 문자열·HTML·각주·앞부분 값 한도를 검사한다.
// 하나라도 문제가 있으면 아무 파일도 쓰지 않는다. 쓸 때는 임시 파일에 다 쓴 뒤 이름을 바꾼다.
// 글(앞부분 값 reviewed·updated 빼고)이 그대로인 파일은 updated(화면의 "마지막 수정")를 바꾸지 않는다.
//
// 실행: node tools/import-prose.mjs "<초안 폴더>" [--date=YYYY-MM-DD] [--reviewed] [--dry-run] [--langs=ja,zh-Hant]
//   --reviewed: 사용자가 표본을 확인한 뒤에만 쓴다(reviewed: true). 없으면 reviewed: false.
//   --date: 바뀐 파일의 updated 날짜. 없으면 오늘.

import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT_DIR, LANGS } from '../src/lib/i18n.ts';
import { PAGES, pageLangs } from '../src/lib/pages.ts';
import { normalizeText, proseProblems, setFrontValue, splitFront, stripFactMarks } from './lib/prose.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const USAGE = 'usage: node tools/import-prose.mjs "<draft folder>" [--date=YYYY-MM-DD] [--reviewed] [--dry-run] [--langs=ja,zh-Hant]';
const args = process.argv.slice(2);
const positional = args.filter((a) => !a.startsWith('--'));
const flags = args.filter((a) => a.startsWith('--'));
const langsFlag = flags.find((f) => f.startsWith('--langs='));
const onlyLangs = langsFlag ? langsFlag.slice('--langs='.length).split(',') : null;
const unknown = flags.filter((f) => f !== '--reviewed' && f !== '--dry-run' && !/^--date=\d{4}-\d{2}-\d{2}$/.test(f) && !f.startsWith('--langs='));
if (onlyLangs && (onlyLangs.length === 0 || onlyLangs.some((l) => !LANGS.includes(l)))) {
  console.error(`--langs must list languages from ${LANGS.join(', ')}`);
  console.error(USAGE);
  process.exit(2);
}
if (unknown.length || positional.length !== 1 || !existsSync(positional[0])) {
  if (unknown.length) console.error(`unknown or malformed option(s): ${unknown.join(' ')}`);
  console.error(USAGE);
  process.exit(2);
}
const draftDir = positional[0];
const reviewed = flags.includes('--reviewed');
const dryRun = flags.includes('--dry-run');
const today = new Date();
const date =
  flags.find((f) => f.startsWith('--date='))?.slice('--date='.length) ??
  `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

/** reviewed·updated·effective 줄을 뺀 글(내용이 바뀌었는지 비교할 때 쓴다). effective는 tools/lib/updated-check.mjs와 같이 날짜 표시로 본다. */
const withoutStamps = (text) => text.replace(/^(reviewed|updated|effective):.*\n/gm, '');

const plan = [];
const problems = [];
for (const page of PAGES) {
  for (const lang of pageLangs(page)) {
    if (onlyLangs && !onlyLangs.includes(lang)) continue;
    const dir = CONTENT_DIR[lang];
    const name = page.kind === 'home' ? 'home' : page.slug;
    const from = join(draftDir, dir, `${name}.md`);
    const to = page.kind === 'home' ? join(ROOT, 'src', 'content', 'home', `${dir}.md`) : join(ROOT, 'src', 'content', 'pages', dir, `${page.slug}.md`);
    if (!existsSync(from)) {
      problems.push(`${dir}/${name}.md: missing in the draft folder`);
      continue;
    }
    try {
      let text = stripFactMarks(normalizeText(readFileSync(from, 'utf8')));
      if (splitFront(text).front === null) {
        problems.push(`${dir}/${name}.md: no front matter`);
        continue;
      }
      text = setFrontValue(text, 'reviewed', reviewed ? 'true' : 'false');
      const before = existsSync(to) ? normalizeText(readFileSync(to, 'utf8')) : null;
      // 초안에 시행일(effective)이 없으면 사이트 글의 시행일을 그대로 둔다(이용약관·처리방침. 초안에는 시행일을 넣지 않는다, USR-EFF-1).
      const oldEffective = before === null ? undefined : /^effective: (\d{4}-\d{2}-\d{2})$/m.exec(splitFront(before).front ?? '')?.[1];
      if (oldEffective && !/^effective:/m.test(splitFront(text).front ?? '')) text = setFrontValue(text, 'effective', oldEffective);
      const keepDate = before !== null && withoutStamps(before) === withoutStamps(setFrontValue(text, 'updated', date));
      const oldDate = before === null ? undefined : /^updated: (\d{4}-\d{2}-\d{2})$/m.exec(splitFront(before).front ?? '')?.[1];
      text = setFrontValue(text, 'updated', keepDate && oldDate ? oldDate : date);
      for (const p of proseProblems(text, page.kind)) problems.push(`${dir}/${name}.md: ${p}`);
      plan.push({ to, text, before });
    } catch (err) {
      problems.push(`${dir}/${name}.md: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

if (problems.length) {
  console.error(`import refused (${problems.length} problem(s)); nothing was written:`);
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}

const writes = plan.filter((p) => p.before !== p.text);
for (const { to, text, before } of plan) {
  const state = before === null ? 'new' : before === text ? 'same' : 'changed';
  console.log(`${dryRun ? '(dry run) ' : ''}${state.padEnd(7)} ${to.slice(ROOT.length)}`);
}
if (!dryRun && writes.length) {
  // 모두 임시 파일로 먼저 쓰고(여기서 실패하면 원본은 그대로), 그다음 이름을 바꾼다.
  try {
    for (const w of writes) writeFileSync(`${w.to}.tmp`, w.text);
  } catch (err) {
    for (const w of writes) rmSync(`${w.to}.tmp`, { force: true });
    throw err;
  }
  for (const w of writes) renameSync(`${w.to}.tmp`, w.to);
}
console.log(`${plan.length} file(s), ${writes.length} to write, reviewed: ${reviewed}, updated for changed files: ${date}${dryRun ? ' (dry run, nothing written)' : ''}`);
