import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KNOWN_NORMAL, badPathArg, classifyDiff, distFiles, hasNoindex, matchesPattern, pageUrls, parseProbe, sitemapLocs, stripCloudflareInjection, urlOfDistFile } from '../../tools/lib/live.mjs';

test('urlOfDistFile maps build files to site addresses', () => {
  assert.equal(urlOfDistFile('index.html'), '/');
  assert.equal(urlOfDistFile('ko/index.html'), '/ko/');
  assert.equal(urlOfDistFile('zh-hant/how-it-works/index.html'), '/zh-hant/how-it-works/');
  assert.equal(urlOfDistFile('404.html'), '/404.html');
  assert.equal(urlOfDistFile('_astro/Base.abc.css'), '/_astro/Base.abc.css');
  assert.equal(urlOfDistFile('favicon.ico'), '/favicon.ico');
  // Windows 경로 구분자도 받는다.
  assert.equal(urlOfDistFile(['ja', 'about', 'index.html'].join('\\')), '/ja/about/');
});

test('distFiles lists every file sorted by address and pageUrls leaves out the 404 page and non-html files', () => {
  const dist = mkdtempSync(join(tmpdir(), 'stn-dist-'));
  try {
    mkdirSync(join(dist, 'ko'));
    mkdirSync(join(dist, '_astro'));
    for (const f of ['index.html', 'ko/index.html', '404.html', 'robots.txt', 'favicon.ico', '_astro/a.js']) writeFileSync(join(dist, f), 'x');
    const files = distFiles(dist);
    assert.deepEqual(files.map((f) => f.url), ['/', '/404.html', '/_astro/a.js', '/favicon.ico', '/ko/', '/robots.txt']);
    assert.deepEqual(pageUrls(files), ['/', '/ko/']);
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});

test('sitemapLocs reads the address list', () => {
  const xml = '<urlset><url><loc>https://a.example/</loc></url><url><loc> https://a.example/ko/ </loc></url></urlset>';
  assert.deepEqual(sitemapLocs(xml), ['https://a.example/', 'https://a.example/ko/']);
  assert.deepEqual(sitemapLocs(''), []);
});

test('hasNoindex finds only a robots meta whose content has noindex', () => {
  assert.equal(hasNoindex('<head><meta name="robots" content="noindex"><link rel="canonical" href="/"></head>'), true);
  assert.equal(hasNoindex('<meta content="noindex, nofollow" name="robots" />'), true);
  assert.equal(hasNoindex("<META NAME='robots' CONTENT='NOINDEX'>"), true);
  assert.equal(hasNoindex('<meta name="robots" content="index, follow">'), false);
  assert.equal(hasNoindex('<meta name="description" content="noindex is a word here">'), false);
  assert.equal(hasNoindex('<meta name="robotsx" content="noindex">'), false);
  assert.equal(hasNoindex('<p>noindex</p>'), false);
  assert.equal(hasNoindex(''), false);
});

test('parseProbe splits at the first bar and rejects a bad form', () => {
  assert.deepEqual(parseProbe('/ko/|한꺼번에 지우거나 섞을 수'), { path: '/ko/', text: '한꺼번에 지우거나 섞을 수' });
  assert.deepEqual(parseProbe('/|a|b'), { path: '/', text: 'a|b' });
  assert.equal(parseProbe('no-bar'), null);
  assert.equal(parseProbe('|text'), null);
  assert.equal(parseProbe('/path|'), null);
});

test('classifyDiff: known normal files need their usual status, expected addresses are matched, the rest is unexpected', () => {
  assert.equal(classifyDiff({ url: '/404.html', status: KNOWN_NORMAL['/404.html'] }, []), 'known');
  assert.equal(classifyDiff({ url: '/_headers', status: 404 }, []), 'known');
  // 같은 파일이라도 상태 번호가 다르면 알려진 정상이 아니다.
  assert.equal(classifyDiff({ url: '/404.html', status: 200 }, []), 'unexpected');
  assert.equal(classifyDiff({ url: '/ko/', status: 200 }, ['/ko/']), 'expected');
  assert.equal(classifyDiff({ url: '/ja/about/', status: 200 }, ['/ja/*']), 'expected');
  assert.equal(classifyDiff({ url: '/privacy/', status: 200 }, ['/ja/*', '/']), 'unexpected');
  assert.equal(classifyDiff({ url: '/', status: 404 }, []), 'unexpected');
  assert.equal(matchesPattern('/ja/', '/ja/*'), true);
  assert.equal(matchesPattern('/jaz/', '/ja/*'), false);
  assert.equal(matchesPattern('/', '/'), true);
});

test('stripCloudflareInjection removes only the Cloudflare script right before </body>', () => {
  // 2026-11-15 살아 있는 홈 응답에서 본 모양(값은 줄임).
  const cfScript = "<script>window.__CF$cv$params={r:'a5ad303fcd52961b',t:'MTc5',i:60};(function(){if(!document.body)return;var u='/cdn-cgi/challenge-platform/scripts/precursor/main.js?ray=a5ad303fcd52961b',s=document.createElement('script');s.src=u;document.head.appendChild(s);})();</script>";
  const built = '<html><body><p>x</p> </footer> </body> </html>';
  const live = built.replace('</body>', `${cfScript}</body>`);
  assert.deepEqual(stripCloudflareInjection(live), { html: built, stripped: true });
  // 끼워 넣기가 없으면 그대로.
  assert.deepEqual(stripCloudflareInjection(built), { html: built, stripped: false });
  // </body> 바로 앞이 아니면 빼지 않는다.
  const notAtEnd = built.replace('<p>x</p>', `${cfScript}<p>x</p>`);
  assert.equal(stripCloudflareInjection(notAtEnd).stripped, false);
  // challenge-platform을 부르지 않는 스크립트, 속성이 있는 스크립트는 빼지 않는다.
  const other = built.replace('</body>', "<script>window.__CF$cv$params={r:'1'};var u='/other.js';</script></body>");
  assert.equal(stripCloudflareInjection(other).stripped, false);
  const withAttr = built.replace('</body>', cfScript.replace('<script>', '<script type="module">') + '</body>');
  assert.equal(stripCloudflareInjection(withAttr).stripped, false);
  // 빼고 난 뒤 다른 차이가 남으면 빌드와 같지 않다(비교 도구가 계속 "다름"으로 잡는다).
  const changed = live.replace('<p>x</p>', '<p>y</p>');
  assert.notEqual(stripCloudflareInjection(changed).html, built);
});

test('badPathArg catches an address that Git Bash turned into a Windows path, and accepts normal addresses', () => {
  assert.equal(badPathArg('/'), null);
  assert.equal(badPathArg('/ko/'), null);
  assert.equal(badPathArg('/ja/*'), null);
  assert.match(badPathArg('C:/Program Files/Git/ko/'), /MSYS_NO_PATHCONV/);
  assert.match(badPathArg('ko/'), /로 시작하지 않는다/);
  assert.match(badPathArg('/C:/Program Files/Git/'), /MSYS_NO_PATHCONV/);
});
