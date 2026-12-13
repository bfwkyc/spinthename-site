import { test } from 'node:test';
import assert from 'node:assert/strict';
import { articleSchema, isGuideArticle, webPageSchema } from '../../src/lib/schema.ts';

const input = {
  url: 'https://spinthename.net/guide-lunch-menu/',
  lang: 'en',
  name: 'How to choose a lunch menu with the wheel',
  description: 'Explains how to prepare the menu list.',
  dateModified: '2026-11-23',
};

test('Article schema uses dateModified in YYYY-MM-DD and has no invented datePublished', () => {
  const a = articleSchema(input);
  assert.equal(a['@type'], 'Article');
  assert.equal(a.dateModified, '2026-11-23');
  assert.equal(a.headline, input.name);
  assert.equal(a.inLanguage, 'en');
  assert.equal(a.mainEntityOfPage, input.url);
  assert.equal('datePublished' in a, false);
  assert.equal(a.author.url, 'https://spinthename.net/');
  assert.equal(a.image, 'https://spinthename.net/guide-share.png');
});

test('WebPage schema carries only the date, not the Article type', () => {
  const w = webPageSchema({ ...input, url: 'https://spinthename.net/lunch-menu/', name: 'Lunch menu' });
  assert.equal(w['@type'], 'WebPage');
  assert.equal(w.dateModified, '2026-11-23');
  assert.equal('headline' in w, false);
});

test('an empty description is left out', () => {
  assert.equal('description' in articleSchema({ ...input, description: undefined }), false);
});

test('only guide articles (guide-*) get Article; the guide index does not', () => {
  assert.equal(isGuideArticle('guide-lunch-menu'), true);
  assert.equal(isGuideArticle('guide'), false);
  assert.equal(isGuideArticle('lunch'), false);
});
