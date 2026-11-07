import assert from 'node:assert/strict';
import test from 'node:test';
import { measure, ratio } from '../../tools/lib/measure.mjs';

const page = (body) => `---\ntitle: "제목입니다"\ndescription: "설명입니다"\nreviewed: true\nupdated: 2026-11-08\n---\n\n${body}\n`;

test('characters are counted as characters, not bytes (Hangul is 3 bytes in UTF-8)', () => {
  const text = page('가나다라마.');
  const m = measure(text);
  assert.equal(m.charsBody, Array.from('\n가나다라마.\n').length);
  // 한글 한 글자는 UTF-8 3바이트이고 글자는 1개이므로 (바이트 − 글자 수) = 한글 수 × 2. 이 글의 한글은 제목 5 + 설명 5 + 본문 5 = 15자다.
  assert.equal(m.bytes - m.charsAll, 15 * 2);
  assert.equal(m.titleChars, 5);
  assert.equal(m.descriptionChars, 5);
});

test('fact marks [F: ...] are not counted, and astral characters count once', () => {
  const plain = measure(page('가나다. 😀'));
  const marked = measure(page('가나다. [F: CODE-1, CODE-2] 😀 [F: -]'));
  assert.equal(marked.charsBody, plain.charsBody);
  assert.equal(measure(page('😀😀')).charsBodyNoSpace, 2);
});

test('headings are counted apart and sentences are approximated per line', () => {
  const m = measure(page('## 제목\n\n첫째입니다. 둘째입니다. 셋째입니다.\n\n- 목록 하나\n- 목록 둘.\n\n日本語の文です。もう一つの文です。'));
  assert.equal(m.headings, 1);
  assert.equal(m.sentences, 3 + 1 + 1 + 2);
});

test('ratio uses the same unit on both sides and survives a zero base', () => {
  const a = measure(page('가나다라마바사아자차.'));
  const b = measure(page('가나다라마.'));
  assert.match(ratio(b, a), /본문 글자 수 \d+\.\d%/);
  assert.match(ratio(b, measure('')), /n\/a/);
});
