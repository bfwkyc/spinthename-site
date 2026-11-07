import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALLOW_MARK, codeLabel, findHiddenChars, hiddenKind } from '../../tools/lib/hidden-chars.mjs';

// 이 파일에도 보이지 않는 글자를 진짜로 쓰지 않는다: 모두 코드 번호로 만든다.
const ch = (cp) => String.fromCodePoint(cp);

test('plain text, Korean, tabs, line breaks and emoji sequences are not hidden characters', () => {
  const family = ch(0x1f468) + ch(0x200d) + ch(0x1f469) + ch(0x200d) + ch(0x1f467);
  const heart = ch(0x2764) + ch(0xfe0f);
  const text = ['plain ascii', '한글과 日本語と中文', 'tab\there', family + ' ' + heart, ''].join('\n');
  assert.deepEqual(findHiddenChars(text), []);
  assert.deepEqual(findHiddenChars('a\r\nb\rc\n'), []);
  assert.equal(hiddenKind(0x200d), null);
  assert.equal(hiddenKind(0xfe0f), null);
});

test('every kind of hidden character is found, with its code', () => {
  const planted = [0x0, 0x8, 0xb, 0xc, 0xe, 0x1f, 0x7f, 0x85, 0x9f, 0xad, 0x200b, 0x200c, 0x200e, 0x200f, 0x2028, 0x2029, 0x202a, 0x202e, 0x2060, 0x2064, 0x2066, 0x2069, 0xfeff];
  for (const cp of planted) {
    const hits = findHiddenChars('x' + ch(cp) + 'y');
    assert.equal(hits.length, 1, codeLabel(cp));
    assert.equal(hits[0].code, codeLabel(cp));
    assert.equal(hits[0].line, 1);
    assert.equal(hits[0].column, 2);
    assert.ok(hits[0].kind.length > 0);
  }
  assert.equal(codeLabel(0x200b), 'U+200B');
  assert.equal(codeLabel(0x7f), 'U+007F');
});

test('line and column numbers: U+2028 is a character to catch, not a line break; CRLF is one break', () => {
  assert.deepEqual(findHiddenChars('ab\ncd' + ch(0x200b)), [{ line: 2, column: 3, code: 'U+200B', kind: '폭 없는 글자' }]);
  assert.deepEqual(findHiddenChars('a' + ch(0x2028) + 'b').map((h) => [h.line, h.column]), [[1, 2]]);
  assert.deepEqual(findHiddenChars('a\r\nb\r\nc' + ch(0x7f)).map((h) => [h.line, h.column]), [[3, 2]]);
  // 이모지처럼 두 단위로 된 글자도 한 글자로 센다.
  assert.deepEqual(findHiddenChars(ch(0x1f600) + ch(0x200b)).map((h) => h.column), [2]);
});

test('a line that carries the allow mark is skipped, the next line is not', () => {
  const text = ['ok ' + ch(0xfeff) + ' ' + ALLOW_MARK, 'bad ' + ch(0xfeff)].join('\n');
  assert.deepEqual(findHiddenChars(text).map((h) => [h.line, h.code]), [[2, 'U+FEFF']]);
});

test('the command fails on a hidden character in a folder and passes on a clean one (the check really catches it)', () => {
  const script = fileURLToPath(new URL('../../tools/check-hidden.mjs', import.meta.url));
  const root = mkdtempSync(join(tmpdir(), 'stn-hidden-'));
  try {
    mkdirSync(join(root, 'src'));
    writeFileSync(join(root, 'src', 'clean.txt'), 'nothing hidden here\n');
    const clean = spawnSync(process.execPath, [script, `--root=${root}`], { encoding: 'utf8' });
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(clean.stdout, /check:hidden passed \(1 files\)/);

    writeFileSync(join(root, 'src', 'dirty.txt'), 'line one\nzero' + ch(0x200b) + 'width\n');
    const dirty = spawnSync(process.execPath, [script, `--root=${root}`], { encoding: 'utf8' });
    assert.equal(dirty.status, 1);
    assert.match(dirty.stderr, /src\/dirty\.txt:2:5 U\+200B/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
