// 배포 전후 비교·확인 도구(tools/live-compare.mjs, tools/live-check.mjs)가 같이 쓰는 순수 함수와 상수.
// 2026-11-08 배포 때마다 비교·확인 스크립트를 증거 폴더에서 복사해 쓰고, 글 문구 확인이 그 회차 전용이라 다음 배포에 낡던 일 뒤에 `tools\`로 올렸다.

import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * 빌드(dist)와 살아 있는 사이트가 늘 다르게 나오는 파일. 이전 배포 전부에서 같았다(성과 문서 20절, 26·27절).
 * - /404.html: 사이트는 이 주소를 307로 응답한다(없는 주소는 404 페이지를 404로 내준다).
 * - /_headers: 응답 머리 설정 파일이라 파일로 내주지 않는다(404).
 * 상태 번호까지 같아야 "알려진 정상"이다. 번호가 다르면 예상 밖으로 센다.
 */
export const KNOWN_NORMAL = {
  '/404.html': 307,
  '/_headers': 404,
};

/**
 * Cloudflare가 HTML 응답의 `</body>` 바로 앞에 끼워 넣는 스크립트 한 덩어리를 뺀다.
 * 2026-11-15 Cloudflare Precursor(방문자 행동으로 봇을 가리는 기능)를 Monitor로 켠 뒤 모든 HTML 쪽에 붙고,
 * 요청마다 ray 값이 달라 바이트 비교가 늘 "다름"이 됐다(성과 문서 46절).
 * 정확히 이 모양일 때만 뺀다: 속성 없는 인라인 <script>, 내용이 `window.__CF$cv$params={`로 시작하고
 * `/cdn-cgi/challenge-platform/`을 부르며, 바로 뒤가 `</body>`. 그 밖의 차이는 그대로 남겨 비교에서 잡히게 한다.
 * @returns {{ html: string, stripped: boolean }}
 */
export function stripCloudflareInjection(html) {
  const s = String(html);
  const out = s.replace(/<script>window\.__CF\$cv\$params=\{[^<]*?\/cdn-cgi\/challenge-platform\/[^<]*<\/script>(?=<\/body>)/, '');
  return { html: out, stripped: out !== s };
}

/** dist 안 파일의 상대 경로(예: "ko/how-it-works/index.html") → 사이트 주소(예: "/ko/how-it-works/"). */
export function urlOfDistFile(rel) {
  const r = rel.split(sep).join('/');
  if (r === 'index.html') return '/';
  if (r.endsWith('/index.html')) return '/' + r.slice(0, -'index.html'.length);
  return '/' + r;
}

/** dist 폴더 안 모든 파일의 [{ url, file }] (주소 순). */
export function distFiles(dist) {
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push({ url: urlOfDistFile(relative(dist, p)), file: p });
    }
  };
  walk(dist);
  return out.sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0));
}

/** 페이지(html)의 주소 목록. 404 페이지는 뺀다. */
export function pageUrls(files) {
  return files.filter((f) => f.file.endsWith('.html') && f.url !== '/404.html').map((f) => f.url);
}

/** 페이지 HTML에 검색 제외 표시(<meta name="robots" content="…noindex…">)가 있는지. */
export function hasNoindex(html) {
  return [...String(html).matchAll(/<meta\b[^>]*>/gi)].some((m) => /\bname\s*=\s*["']?robots["'\s>]/i.test(m[0]) && /\bcontent\s*=\s*["'][^"']*\bnoindex\b/i.test(m[0]));
}

/** sitemap.xml 글에서 <loc> 값 목록. */
export function sitemapLocs(xml) {
  return [...String(xml).matchAll(/<loc>\s*([^<]*?)\s*<\/loc>/g)].map((m) => m[1] ?? '');
}

/** "주소|글" 꼴 인자를 { path, text }로. 첫 `|`에서 나눈다. 형식이 틀리면 null. */
export function parseProbe(arg) {
  const i = String(arg).indexOf('|');
  if (i <= 0 || i === arg.length - 1) return null;
  return { path: arg.slice(0, i), text: arg.slice(i + 1) };
}

/**
 * 주소 인자는 `/`로 시작해야 한다. 아니면 이유 글, 맞으면 null.
 * Git Bash는 `/ko/`처럼 `/`로 시작하는 인자를 `C:/Program Files/Git/ko/`로 바꿔 넘긴다. 그러면 비교가 조용히 틀어져 "통과"로 나올 수 있어서 막는다
 * (2026-11-08 이 도구를 시험하다 바로 일어남). 해결: 명령 앞에 MSYS_NO_PATHCONV=1을 붙이거나 PowerShell에서 실행한다.
 */
export function badPathArg(path) {
  if (path.startsWith('/') && !/^\/[A-Za-z]:\//.test(path)) return null;
  return `주소 인자 "${path}"가 /로 시작하지 않는다. Git Bash가 경로로 바꾼 것일 수 있다: 명령 앞에 MSYS_NO_PATHCONV=1을 붙이거나 PowerShell에서 실행한다`;
}

/** 주소가 패턴과 맞는지. 패턴 끝의 `*`는 그 앞부분으로 시작하는 모든 주소. */
export function matchesPattern(url, pattern) {
  if (pattern.endsWith('*')) return url.startsWith(pattern.slice(0, -1));
  return url === pattern;
}

/** 다른 파일 하나를 알려진 정상 / 예상 / 예상 밖으로 가른다. */
export function classifyDiff({ url, status }, expectPatterns) {
  if (Object.hasOwn(KNOWN_NORMAL, url) && KNOWN_NORMAL[url] === status) return 'known';
  if (expectPatterns.some((p) => matchesPattern(url, p))) return 'expected';
  return 'unexpected';
}
