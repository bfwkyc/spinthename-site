# Spin the Name (spinthename.net)

항목을 넣고 돌림판을 돌려 하나를 무작위로 뽑는 사이트의 코드다. 영어 페이지는 `/` 아래, 한국어 페이지는 `/ko/` 아래에 짝으로 있다.

기획·결정은 이 저장소 밖에 있다: `C:\code\wheel\기획\`(기획서), `C:\code\wheel\성과\`(구현 결과), `C:\code\wheel\패키지_변경기록.md`(패키지 설치 기록).

## 명령

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 고치면서 보는 개발 서버 (http://localhost:24321/) |
| `npm run build` | `dist\`에 정적 파일 만들기 |
| `npm run preview` | 만든 `dist\`를 띄워 보기 (먼저 build, http://localhost:24321/) |
| `npm test` | 단위 시험 (Node 내장 `node --test`) |
| `npm run check` | 타입 검사 (`astro check`) |
| `npm run check:dist` | 빌드 결과 검사 (페이지마다 head 태그·머리말·꼬리말, 링크, 사이트맵, 금지 문자열, 크기) |
| `npm run release-check` | 배포 전 관문: 새로 빌드한 뒤 위 검사 + 사용자가 확인하지 않은 글(`reviewed: false`)이 있으면 실패 |
| `node tools/import-prose.mjs "<초안 폴더>"` | 검증을 마친 초안을 사이트 글로 옮긴다(아래 "페이지 글") |
| `npm run e2e` | 화면 시험 (화면 없는 Chrome, 임시 프로필) |
| `npm run perf` | 성능 시험 (휴대폰 흉내, CPU 4배 느리게) |
| `npm run verify` | 위 시험 전부 |

포트는 24321이다. Astro 기본값 4321은 이 PC에서 Windows가 예약한 범위(4316~4415)에 들어 있어 쓸 수 없다(`listen EACCES`). 다른 포트로 띄우려면 `npm run preview -- --port 원하는번호`.

`npm run preview`를 켜 둔 채로 `npm run e2e`·`perf`·`verify`를 돌려도 된다. 시험은 빈 포트에 서버를 따로 띄우고 `--ignore-lock`을 붙인다. 이 옵션이 없으면 Astro 7이 "Another astro preview server is already running"이라며 막는다.

## 페이지

페이지 목록은 `src/lib/pages.ts` 하나다. head 태그(canonical·hreflang), 언어 링크, 머리말·꼬리말 링크, `sitemap.xml`, 빌드 검사, 화면 시험이 모두 이 목록을 따른다.

| id | 종류 | 영어 | 한국어 |
|---|---|---|---|
| home | 돌림판 + 사용법·FAQ | `/` | `/ko/` |
| how | 글 | `/how-it-works/` | `/ko/how-it-works/` |
| order | 돌림판 + 용도 설명 | `/presentation-order/` | `/ko/presentation-order/` |
| lunch | 돌림판 + 용도 설명 | `/lunch-menu/` | `/ko/lunch-menu/` |
| about | 글 | `/about/` | `/ko/about/` |
| contact | 글 | `/contact/` | `/ko/contact/` |
| terms | 글 | `/terms/` | `/ko/terms/` |
| privacy | 글, 광고·동의 스크립트 영구 금지(`noAds`) | `/privacy/` | `/ko/privacy/` |

페이지를 더하는 법: `src/lib/pages.ts`에 한 줄을 더하고, 글 파일 두 개(`src/content/pages/en/<slug>.md`, `src/content/pages/ko/<slug>.md`)를 만든 뒤 `npm run verify`.

알아 둘 것:
- **목록 저장 이름:** 홈은 `stn.items.v1`, 용도 페이지는 `stn.items.<id>.v1`(예: `stn.items.lunch.v1`)이다. 한·영 페이지는 같은 목록을 쓴다. 소리·움직임 설정(`stn.prefs.v1`)은 사이트 전체에 하나다. id를 바꾸면 사용자의 저장 목록을 잃으므로 바꾸지 않는다.
- **광고 금지 페이지:** 처리방침과 404에는 `<html data-ads="off">`가 붙는다. 3단계에서 넣을 광고·동의 코드는 이 표시가 없는 페이지에만 넣는다(애드센스는 처리방침 주소에 동의가 필요한 스크립트를 두지 말라고 한다). 빌드 검사가 이 페이지들의 스크립트를 막는다.
- **`/ads.txt`:** 애드센스 소유 확인용 한 줄(`public/ads.txt`, 발행자 번호 `pub-1667889158233608`, 2026-11-02). 빌드 검사와 화면 시험이 이 줄 하나만 있는지 본다. 번호가 바뀌면 `public/ads.txt`, `tools/check-dist.mjs`, `tools/e2e.mjs` 세 곳을 함께 고친다.

## 페이지 글

- 글은 `src/content/`의 마크다운이다. 앞부분 값은 빌드 때 검사한다(`src/content.config.ts`).
  - `pages/{en,ko}/<slug>.md`: `title`, `htmlTitle`(선택), `description`(70~170자), `tagline`·`sample`(돌림판 페이지만), `reviewed`, `updated`
  - `home/{en,ko}.md`: `reviewed`, `updated`. 본문은 홈 돌림판 아래 사용법·FAQ다.
- 마크다운 규칙: 제목은 `##`부터(페이지가 이미 h1을 갖는다). 제목을 `#`로 끝내지 않는다(마크다운이 지운다). HTML·HTML 주석·`javascript:` 링크·각주·`slug:`는 쓰지 않는다. 반영 도구, 빌드 검사, 단위 시험이 같은 규칙(`tools/lib/prose.mjs`의 `BODY_RULES`)으로 막는다.
- 사실을 담은 글이라 사실 기반 글 규칙대로 만든다. 초안은 `C:\code\wheel\research_notes\2단계 페이지 글\`에 있고, 문장마다 사실 ID 표시(`[F: …]`)가 붙는다. `tools/import-prose.mjs`가 표시를 지우고 금지 문자열을 검사한 뒤 넣는다. 문제가 하나라도 있으면 아무것도 쓰지 않는다.
- `reviewed: true`는 사용자가 표본을 확인한 뒤에만 쓴다(`import-prose.mjs --reviewed`). 글이 그대로인 페이지는 "마지막 수정" 날짜가 바뀌지 않는다. 배포 전에는 `npm run release-check`를 통과해야 한다.
- 브라우저 JS에 실리는 문구는 `src/lib/i18n.ts`(돌림판 화면 문구)뿐이다. 페이지 글, 꼬리말 문장, 페이지 이름은 빌드 때만 쓰는 곳(`src/content/`, `src/lib/pages.ts`)에 둔다.

## 폴더

- `src/lib/`: 화면과 상관없는 계산(뽑기, 각도, 색, 항목, 공유 링크, 저장, 소리, 문구, 페이지 목록)
- `src/client/app.ts`: 화면 동작
- `src/layouts/`, `src/components/`, `src/pages/`: 화면 틀과 페이지(`[...slug].astro`가 홈 밖의 페이지를, `sitemap.xml.ts`가 사이트맵을 만든다)
- `src/content/`: 페이지 글(마크다운)
- `test/unit/`: 단위 시험, `tools/`: 빌드 검사·화면 시험·성능 시험·글 반영 도구
- `wrangler.jsonc`: Cloudflare 배포 설정 (정적 파일 + 커스텀 도메인 `spinthename.net`). 배포는 `npm run release-check`가 통과한 뒤 `npx wrangler deploy` (처음에는 `npx wrangler login`). 2026-11-01 첫 배포
- `workers/www-redirect/`: `www.spinthename.net`을 `spinthename.net`으로 301 보내는 작은 Worker(본 사이트와 따로 배포: `npx wrangler deploy --config workers/www-redirect/wrangler.jsonc`). 2026-11-02 배포

Node 22.23.4 이상이 필요하다(`.nvmrc`).
