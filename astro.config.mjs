// @ts-check
import { defineConfig } from 'astro/config';

// 정적 파일만 만든다(나중에 Cloudflare Workers Static Assets로 올린다).
// 주소는 "/"로 끝난다(Cloudflare의 auto trailing slash와 맞춘다).
// Astro i18n 라우팅은 쓰지 않는다. 페이지가 "/"(영어)와 "/ko/"(한국어) 둘뿐이고,
// canonical·hreflang·x-default는 src/layouts/Base.astro에서 직접 쓴다.
export default defineConfig({
  site: 'https://spinthename.net',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // 7.4.4의 기본값 "jsx"는 인라인 요소 사이 공백을 지울 수 있어 true로 둔다.
  compressHTML: true,
  devToolbar: { enabled: false },
  vite: {
    // 미리보기 포트가 이미 쓰이면 다른 포트로 옮기지 않고 실패한다(화면 시험이 다른 서버를 보지 않게).
    preview: { strictPort: true },
  },
});
