import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontProblems, normalizeText, proseProblems, setFrontValue, splitFront, stripFactMarks } from '../../tools/lib/prose.mjs';

test('fact-ID markers are removed, other brackets and links stay', () => {
  const draft = [
    '---',
    'title: "How it works [F: -]"',
    'description: "The result is chosen first. [F: CODE-RAND-1, CODE-RAND-2]"',
    '---',
    '',
    '## How the pick works',
    '',
    'The result is chosen before the wheel moves. [F: CODE-RAND-1] Every line has the same chance. [F: CODE-FAIR-1,CODE-FAIR-2]',
    '',
    '- Lists stay as they are [see this](https://example.org/a_[b]) [F: -]',
    '',
    '| Item | Value |',
    '|---|---|',
    '| Limit | 200 [F: CODE-LIM-1] |',
    '',
  ].join('\n');
  const out = stripFactMarks(draft);
  assert.ok(!out.includes('[F:'), out);
  assert.ok(out.includes('title: "How it works"'));
  assert.ok(out.includes('description: "The result is chosen first."'));
  assert.ok(out.includes('The result is chosen before the wheel moves. Every line has the same chance.'));
  assert.ok(out.includes('[see this](https://example.org/a_[b])'));
  assert.ok(out.includes('| Limit | 200 |'));
});

test('front matter values are replaced or added', () => {
  const text = '---\ntitle: "A"\nreviewed: true\n---\n\nBody\n';
  const a = setFrontValue(text, 'reviewed', 'false');
  assert.equal(splitFront(a).front, 'title: "A"\nreviewed: false');
  const b = setFrontValue(a, 'updated', '2026-11-01');
  assert.equal(splitFront(b).front, 'title: "A"\nreviewed: false\nupdated: 2026-11-01');
  assert.equal(splitFront(b).body.trim(), 'Body');
  assert.throws(() => setFrontValue('no front matter', 'reviewed', 'true'), /no front matter/);
});

test('problems: markers, forbidden words, HTML, footnotes, h1 headings, slug key', () => {
  assert.deepEqual(proseProblems('---\ntitle: "A"\n---\n\n## Fine\n\nText with a [link](/about/).\n'), []);
  const bad = '---\nslug: x\n---\n\n# Title\n\nSee <b>this</b>[^1] and 룰렛. [F: X-1]\n';
  const found = proseProblems(bad).join(' | ');
  for (const want of ['fact-ID marker', 'forbidden text', 'raw HTML', 'footnote', '"#" heading', 'slug:']) assert.ok(found.includes(want), `${want} in ${found}`);
  assert.ok(proseProblems('no front matter').includes('no front matter'));
});

test('problems the code review found: comments, javascript: links, headings that end with #', () => {
  const head = '---\nreviewed: false\nupdated: 2026-10-31\n---\n\n';
  assert.ok(proseProblems(head + 'Text <!-- draft note --> here.\n').includes('HTML comment or declaration'));
  assert.ok(proseProblems(head + 'See [this](javascript:alert(1)).\n').includes('javascript: link'));
  assert.ok(proseProblems(head + '### The part after #\n').some((p) => p.includes('ends with "#"')));
  assert.deepEqual(proseProblems(head + '### The part after the # sign\n\nText.\n'), []);
});

test('BOM and CRLF are normalised before anything else', () => {
  assert.equal(normalizeText('\u{FEFF}---\r\ntitle: "A"\r\n---\r\nBody\r\n'), '---\ntitle: "A"\n---\nBody\n');
});

test('front matter limits are checked before writing (same limits as content.config.ts)', () => {
  const ok = '---\ntitle: "Lunch menu picker"\ndescription: "' + 'x'.repeat(90) + '"\ntagline: "Spin."\nsample:\n  - "A"\n  - "B"\nreviewed: false\nupdated: 2026-10-31\n---\n\nBody\n';
  assert.deepEqual(frontProblems(ok, 'tool'), []);
  assert.deepEqual(frontProblems(ok, 'text'), []);
  const short = ok.replace('x'.repeat(90), 'too short');
  assert.ok(frontProblems(short, 'text').some((p) => p.includes('description')));
  const noSample = ok.replace(/sample:\n  - "A"\n  - "B"\n/, '');
  assert.ok(frontProblems(noSample, 'tool').some((p) => p.includes('sample')));
  assert.deepEqual(frontProblems('---\nreviewed: true\nupdated: 2026-11-01\n---\n', 'home'), []);
  assert.ok(frontProblems('---\nreviewed: maybe\n---\n', 'home').length === 2);
  const legal = ok.replace('reviewed:', 'effective: 2026-10-31\nreviewed:');
  assert.deepEqual(frontProblems(legal, 'text'), []);
  assert.ok(frontProblems(legal.replace('effective: 2026-10-31', 'effective: soon'), 'text').some((p) => p.includes('effective')));
  assert.ok(frontProblems(legal.replace('effective: 2026-10-31', 'effective: 2026-11-30'), 'text').some((p) => p.includes('before effective')));
});
