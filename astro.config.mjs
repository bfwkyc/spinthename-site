// @ts-check
import { defineConfig } from 'astro/config';

// 정적 파일만 만든다(나중에 Cloudflare Workers Static Assets로 올린다).
// 주소는 "/"로 끝난다(Cloudflare의 auto trailing slash와 맞춘다).
// Astro i18n 라우팅은 쓰지 않는다. 페이지마다 영어("/about/")와 한국어("/ko/about/")가 짝으로 있고,
// 목록은 src/lib/pages.ts 하나다. canonical·hreflang·x-default는 src/layouts/Base.astro에서 그 목록으로 쓴다.
export default defineConfig({
  site: 'https://spinthename.net',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // 같은 주소를 두 파일이 만들면 경고가 아니라 빌드 실패로 한다(기본값은 경고만).
  prerenderConflictBehavior: 'error',
  // 페이지 글(src/content/)에는 코드 블록이 없다. 색칠 도구(Shiki)를 불러오지 않는다.
  markdown: { syntaxHighlight: false },
  // 7.4.4의 기본값 "jsx"는 인라인 요소 사이 공백을 지울 수 있어 true로 둔다.
  compressHTML: true,
  devToolbar: { enabled: false },
  // 기본 포트 4321은 이 PC에서 Windows가 예약한 범위(4316~4415)에 들어 있어 쓸 수 없다(EACCES, 2026-10-31).
  // Windows 동적 포트 범위(1024~15000) 밖의 24321을 쓴다. 이 범위 밖은 재부팅 때 예약이 바뀌지 않는다.
  server: { port: 24321 },
  vite: {
    // 미리보기 포트가 이미 쓰이면 다른 포트로 옮기지 않고 실패한다(화면 시험이 다른 서버를 보지 않게).
    preview: { strictPort: true },
  },
});
