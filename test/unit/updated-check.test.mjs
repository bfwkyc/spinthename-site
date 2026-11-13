import assert from 'node:assert/strict';
import test from 'node:test';
import { updatedOf, updatedProblem, withoutStamps } from '../../tools/lib/updated-check.mjs';

const page = (updated, body, reviewed = 'true') => `---\ntitle: "T"\ndescription: "D"\nreviewed: ${reviewed}\nupdated: ${updated}\n---\n\n${body}\n`;

test('updatedOf reads the date or returns null', () => {
  assert.equal(updatedOf(page('2026-11-08', 'x')), '2026-11-08');
  assert.equal(updatedOf('---\ntitle: "T"\n---\n\nx\n'), null);
  assert.equal(updatedOf('---\nupdated: tomorrow\n---\n\nx\n'), null);
  assert.equal(updatedOf('no front matter'), null);
});

test('withoutStamps ignores reviewed and updated lines and line-ending style', () => {
  assert.equal(withoutStamps(page('2026-11-07', 'x', 'false')), withoutStamps(page('2026-11-08', 'x', 'true')));
  assert.equal(withoutStamps(page('2026-11-07', 'x').replace(/\n/g, '\r\n')), withoutStamps(page('2026-11-07', 'x')));
  assert.notEqual(withoutStamps(page('2026-11-07', 'x')), withoutStamps(page('2026-11-07', 'y')));
});

test('adding or changing only the effective date is not a text change (it is a date stamp)', () => {
  const withEffective = page('2026-11-07', 'x').replace('reviewed:', 'effective: 2026-11-07\nreviewed:');
  assert.equal(updatedProblem({ newText: withEffective, oldText: page('2026-11-07', 'x'), today: '2026-11-13' }), null);
  assert.match(updatedProblem({ newText: withEffective.replace('\nx\n', '\nx y\n'), oldText: page('2026-11-07', 'x'), today: '2026-11-13' }) ?? '', /updated/);
});

test('unchanged text needs no new date (also when only reviewed flips)', () => {
  assert.equal(updatedProblem({ newText: page('2026-11-01', 'x', 'true'), oldText: page('2026-11-01', 'x', 'false'), today: '2026-11-08' }), null);
});

test('changed text with the old date is a problem on a later day (the 2026-11-08 privacy page case)', () => {
  const problem = updatedProblem({ newText: page('2026-11-07', 'x y'), oldText: page('2026-11-07', 'x'), today: '2026-11-08' });
  assert.match(problem ?? '', /updated\(2026-11-07\)/);
});

test('changed text passes when the date moved forward, or when it was changed on the day of the last deploy', () => {
  assert.equal(updatedProblem({ newText: page('2026-11-08', 'x y'), oldText: page('2026-11-07', 'x'), today: '2026-11-08' }), null);
  assert.equal(updatedProblem({ newText: page('2026-11-08', 'x y'), oldText: page('2026-11-08', 'x'), today: '2026-11-08' }), null);
});

test('changed text with an earlier date than the deploy is a problem', () => {
  assert.ok(updatedProblem({ newText: page('2026-11-06', 'x y'), oldText: page('2026-11-07', 'x'), today: '2026-11-08' }));
});

test('a new file only needs a valid date; a missing date is always a problem', () => {
  assert.equal(updatedProblem({ newText: page('2026-11-08', 'x'), oldText: null, today: '2026-11-08' }), null);
  assert.match(updatedProblem({ newText: '---\ntitle: "T"\n---\n\nx\n', oldText: null, today: '2026-11-08' }) ?? '', /updated/);
});
