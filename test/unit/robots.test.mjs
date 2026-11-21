import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { allowedEverywhere, isAllowed, isAllowedAllowWins, isAllowedFirstMatch, parseRobots } from '../../tools/lib/robots.mjs';

const SITE = readFileSync(new URL('../../public/robots.txt', import.meta.url), 'utf8');

test('parseRobots groups consecutive user-agent lines and ignores comments', () => {
  const groups = parseRobots('# hi\nUser-agent: A\nUser-agent: B\nDisallow: /x # note\n\nUser-agent: *\nAllow: /\n');
  assert.deepEqual(groups, [
    { agents: ['a', 'b'], rules: [{ allow: false, path: '/x' }] },
    { agents: ['*'], rules: [{ allow: true, path: '/' }] },
  ]);
});

test('a robot with its own group uses only that group; others fall back to *', () => {
  const t = 'User-agent: *\nDisallow: /a/\n\nUser-agent: Yeti\nDisallow: /b/\n';
  assert.equal(isAllowed(t, 'Yeti', '/a/'), true);
  assert.equal(isAllowed(t, 'yeti', '/b/'), false);
  assert.equal(isAllowed(t, 'Googlebot', '/a/'), false);
  assert.equal(isAllowed(t, 'Googlebot', '/b/'), true);
});

test('the longest rule wins, Allow wins a tie, and * / $ work', () => {
  assert.equal(isAllowed('User-agent: *\nAllow: /\nDisallow: /ja/\n', 'x', '/ja/about/'), false);
  assert.equal(isAllowed('User-agent: *\nDisallow: /ja/\nAllow: /ja/ok/\n', 'x', '/ja/ok/'), true);
  assert.equal(isAllowed('User-agent: *\nDisallow: /p\nAllow: /p\n', 'x', '/p'), true);
  assert.equal(isAllowed('User-agent: *\nDisallow: /$\n', 'x', '/'), false);
  assert.equal(isAllowed('User-agent: *\nDisallow: /$\n', 'x', '/ko/'), true);
  assert.equal(isAllowed('User-agent: *\nDisallow: /*.pdf$\n', 'x', '/a/b.pdf'), false);
  assert.equal(isAllowed('User-agent: *\nDisallow:\n', 'x', '/'), true);
});

test('first-match readers stop at the first rule that fits, in the order written', () => {
  const t = 'User-agent: *\nAllow: /\n\nUser-agent: Yeti\nAllow: /\nDisallow: /ja/\n';
  assert.equal(isAllowed(t, 'Yeti', '/ja/'), false); // standard: the longer Disallow wins
  assert.equal(isAllowedFirstMatch(t, 'Yeti', '/ja/'), true); // in order: "Allow: /" comes first
  assert.equal(isAllowedFirstMatch(t, 'Yeti', '/ja/', { merge: true }), true); // merged: the * group's "Allow: /" comes first
  assert.equal(allowedEverywhere(t, 'Yeti', '/ja/'), null); // the readings disagree (the 2026-11-14 02:26 file)
});

test('allow-wins readers merge the * group and let any matching Allow win (the 2026-11-14 02:36 file)', () => {
  const t = 'User-agent: Yeti\nDisallow: /ja/\n\nUser-agent: *\nAllow: /\n';
  assert.equal(isAllowed(t, 'Yeti', '/ja/'), false);
  assert.equal(isAllowedFirstMatch(t, 'Yeti', '/ja/', { merge: true }), false);
  assert.equal(isAllowedAllowWins(t, 'Yeti', '/ja/'), true); // what the Naver tester reported
  assert.equal(allowedEverywhere(t, 'Yeti', '/ja/'), null);
  const fixed = 'User-agent: Yeti\nDisallow: /ja/\n\nUser-agent: *\nDisallow:\n';
  assert.equal(isAllowedAllowWins(fixed, 'Yeti', '/ja/'), false);
  assert.equal(isAllowedAllowWins(fixed, 'Yeti', '/ko/'), true);
  assert.equal(isAllowedAllowWins(fixed, 'Googlebot', '/ja/'), true);
});

test('site robots.txt has no Allow line', () => {
  assert.doesNotMatch(SITE, /^Allow:/im);
});

test('site robots.txt: in every reading Naver reads only the Korean pages and the English home; Google and Bing read everything', () => {
  for (const p of ['/', '/ko/', '/ko/presentation-order/', '/ko/lunch-menu/', '/ko/how-it-works/', '/ko/guide/', '/ko/guide-item-list/', '/ko/pair-picker/']) assert.equal(allowedEverywhere(SITE, 'Yeti', p), true, p);
  // 한국어 소개·문의·이용약관·처리방침도 네이버에는 막는다(2026-11-21 사용자 "권장대로함": 네이버는 noindex를 따른다는 공식 문장이 없다).
  // 짝 정하기는 영어판(/pair-picker/)과 나머지 언어판(/ja/ 등 묶음으로 막힘)을 막는다(2026-11-21).
  for (const p of ['/ko/about/', '/ko/contact/', '/ko/terms/', '/ko/privacy/', '/ja/', '/zh-hant/', '/presentation-order/', '/ja/presentation-order/', '/zh-hant/presentation-order/', '/lunch-menu/', '/ja/privacy/', '/how-it-works/', '/ja/how-it-works/', '/vi/', '/th/', '/id/', '/pair-picker/', '/ja/pair-picker/', '/zh-hant/pair-picker/', '/vi/pair-picker/', '/th/pair-picker/', '/id/pair-picker/'])
    assert.equal(allowedEverywhere(SITE, 'Yeti', p), false, p);
  // 영어 가이드 목록과 가이드 글 5편(2026-11-21), 일본어·번체 가이드도 네이버에는 막는다.
  for (const p of ['/guide/', '/guide-group-pairs/', '/guide-presentation-order/', '/guide-lunch-menu/', '/guide-item-list/', '/guide-history-share/', '/ja/guide/', '/zh-hant/guide-item-list/', '/vi/guide/', '/th/guide-item-list/', '/id/guide-history-share/'])
    assert.equal(allowedEverywhere(SITE, 'Yeti', p), false, p);
  for (const p of ['/', '/ja/', '/zh-hant/presentation-order/', '/lunch-menu/', '/how-it-works/', '/ko/guide/', '/guide/', '/guide-item-list/', '/ja/guide-item-list/', '/vi/', '/th/guide/', '/id/guide-lunch-menu/', '/pair-picker/', '/ja/pair-picker/']) {
    assert.equal(allowedEverywhere(SITE, 'Googlebot', p), true, p);
    assert.equal(allowedEverywhere(SITE, 'bingbot', p), true, p);
  }
  assert.match(SITE, /^Sitemap: https:\/\/spinthename\.net\/sitemap\.xml$/m);
});
