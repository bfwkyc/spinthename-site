# Spin the Name (spinthename.net)

항목을 넣고 돌림판을 돌려 하나를 무작위로 뽑는 사이트의 코드다. 영어 페이지는 `/` 아래, 한국어는 `/ko/`, 일본어는 `/ja/`, 중국어 번체는 `/zh-hant/` 아래에 있다. 영어·한국어에는 모든 페이지가 있다. 일본어·번체에는 점심 메뉴 페이지만 없고 나머지는 다 있다(홈, 작동 방식(요약판), 가이드 목록과 가이드 글 5편, 발표 순서, 소개·문의·이용약관·개인정보 처리방침). 베트남어(`/vi/`), 태국어(`/th/`), 인도네시아어(`/id/`)는 2026-11-21에 추가했고, 홈·가이드 목록·가이드 글 5편만 있다(작동 방식·발표 순서·점심 메뉴·글 페이지 4개는 번역 초안이 없어 없다). 세 언어의 글은 번역 초안을 바탕으로 했고 원어민 감수 전이며 `reviewed: false`다. 홈 글은 초안이 없어 한국어 홈 글을 옮겨 적었다.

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
| `npm run check:updated` | 마지막 배포(git 태그 `last-deploy`) 뒤 내용이 바뀐 글은 `updated`(화면의 "마지막 수정") 날짜도 바뀌었는지 검사. 태그가 없으면 건너뜀 |
| `npm run check:hidden` | 소스·시험·도구·글·설정 파일에 보이지 않는 글자(제어 문자, 방향 조절, 폭 없는 글자, BOM, U+2028·U+2029)가 없는지 검사. 일부러 넣은 줄은 그 줄에 `hidden-ok`를 적는다. `npm run verify`와 `release-check`에 들어 있다 |
| `npm run live:compare -- [--before \| --after] [--expect=/ko/*,/]` | 배포 전후 비교: `dist\`의 모든 파일을 지금 사이트 응답과 바이트까지 비교한다. 배포 전(`--before`)에는 `--expect`로 "이번에 바뀔 주소"를 주면 예상 밖을 가려 알린다(다른 창의 배포 가능성). 배포 뒤(`--after`)에는 알려진 정상(`/404.html` 307, `/_headers` 404) 말고 다른 것이 있으면 실패한다. Git Bash에서는 주소 인자가 경로로 바뀌므로 `MSYS_NO_PATHCONV=1`을 앞에 붙이거나 PowerShell에서 실행한다 |
| `npm run live:check -- [--probe=<주소>\|<글>]... [--absent=<주소>\|<글>]...` | 배포 뒤 확인: 모든 페이지 200·canonical, 사이트맵이 검색에 내는 페이지(빌드에서 noindex가 아닌 페이지) 목록과 같음, robots·ads.txt·favicon, http·www 301, CSP·nosniff, 네이버 태그는 홈 하나, noindex는 빌드에서 noindex인 페이지에만(홈은 절대 아님), 처리방침 광고 꺼짐. `--probe`는 이번에 올린 새 문구가 있어야 하고 `--absent`는 없어야 한다. 위와 같은 Git Bash 주의 |
| `npm run measure -- <글>... [--base=<기준 글>]` | 글의 분량을 단위(바이트, 글자 수, 문장 수)와 함께 잰다. 글의 분량은 글자 수이지 파일 크기(바이트)가 아니다 |
| `npm run release-check` | 배포 전 관문: 새로 빌드한 뒤 위 검사 + 사용자가 확인하지 않은 글(`reviewed: false`)이 있으면 실패 + 글 날짜 검사(`check:updated`) + 숨은 글자 검사(`check:hidden`) |
| `node tools/import-prose.mjs "<초안 폴더>"` | 검증을 마친 초안을 사이트 글로 옮긴다(아래 "페이지 글") |
| `npm run e2e` | 화면 시험 (화면 없는 Chrome, 임시 프로필) |
| `npm run perf` | 성능 시험 (휴대폰 흉내, CPU 4배 느리게). 회전과 그 뒤 색종이(`confetti…` 값)를 따로 잰다. 시작 전 PC 사용률(1초)을 화면과 결과 파일에 남기고 30%를 넘으면 알린다(막지는 않는다) |
| `npm run verify` | 위 시험 전부 |

포트는 24321이다. Astro 기본값 4321은 이 PC에서 Windows가 예약한 범위(4316~4415)에 들어 있어 쓸 수 없다(`listen EACCES`). 다른 포트로 띄우려면 `npm run preview -- --port 원하는번호`.

`npm run preview`를 켜 둔 채로 `npm run e2e`·`perf`·`verify`를 돌려도 된다. 시험은 빈 포트에 서버를 따로 띄우고 `--ignore-lock`을 붙인다. 이 옵션이 없으면 Astro 7이 "Another astro preview server is already running"이라며 막는다.

## 페이지

페이지 목록은 `src/lib/pages.ts` 하나다. head 태그(canonical·hreflang), 언어 링크, 머리말·꼬리말 링크, `sitemap.xml`, 빌드 검사, 화면 시험이 모두 이 목록을 따른다.

검색 결과에는 홈·작동 방식·가이드(목록과 글 5편)·발표 순서·점심 메뉴를 낸다(2026-11-21: 가이드는 네 언어 모두, 작동 방식은 2026-11-14의 제외를 풀었다). 글 페이지(소개·문의·이용약관·처리방침)는 `pages.ts`의 `noIndex`로 head에 `<meta name="robots" content="noindex">`를 달고 `sitemap.xml`에서 뺀다. 사람은 그대로 들어오고 꼬리말 링크도 그대로다. `robots.txt`로는 막지 않는다(막으면 검색 로봇이 noindex를 못 읽는다). 새 글 페이지를 더하면 `noIndex`를 정해야 단위 시험이 통과한다.
네이버만 더 좁힌다(2026-11-14): `public/robots.txt`의 `User-agent: Yeti` 묶음이 네이버 로봇에게 일본어·번체 전부(`/ja/`, `/zh-hant/`)와 영어 작동 방식·발표 순서·점심 메뉴를 막아(2026-11-21부터 영어 가이드 목록과 가이드 글 5편도), 네이버에는 한국어 쪽과 영어 홈(`/`, 네이버 소유 확인 태그가 있어 열어 둔다)만 나온다. 구글·빙은 `*` 묶음이라 그대로다. 네이버 전용 noindex 메타 태그는 공식 문서에 없어 쓰지 않았다(`reports\네이버 한국어만 노출 조사.md`). `npm run check:dist`가 `tools/lib/robots.mjs`로 검색에 내는 쪽마다 구글·빙은 열림, 네이버는 한국어·영어 홈만 열림인지 계산해 막는다. 계산은 표준(RFC 9309, 가장 긴 규칙)·적힌 차례대로·묶음 합쳐 차례대로 세 방식이 모두 같은 답이어야 통과한다. 처음 배포한 파일(Yeti 묶음 첫 줄 `Allow: /`)을 네이버 검사기가 `/ja/` "수집 가능"으로 읽은 일 뒤(2026-11-14), Yeti 묶음을 맨 위에 두고 `Allow: /`를 뺐다. 그래도 `*` 묶음의 `Allow: /` 때문에 "수집 가능"으로 나와(네이버가 묶음을 합쳐 Allow를 앞세우는 것으로 본다 [추론]), 파일에서 `Allow` 줄을 모두 없애고 "모두 허용"은 빈 `Disallow:`로 쓴다. 계산 방식에 "묶음 합쳐 Allow 우선"을 더해 네 방식이 모두 같아야 통과하고, `check:dist`는 `Allow:` 줄이 있으면 막는다. `live:check`도 같은 계산으로 robots.txt를 본다. 새 언어나 새 검색 쪽을 더하면 이 묶음도 맞춰야 검사가 통과한다.

| id | 종류 | 영어 | 한국어 | 일본어 | 번체 |
|---|---|---|---|---|---|
| home | 돌림판 + 사용법·FAQ | `/` | `/ko/` | `/ja/` | `/zh-hant/` |
| how | 글 | `/how-it-works/` | `/ko/how-it-works/` | `/ja/how-it-works/`(요약판) | `/zh-hant/how-it-works/`(요약판) |
| guide | 글(가이드 목록. 꼬리말 링크) | `/guide/` | `/ko/guide/` | `/ja/guide/` | `/zh-hant/guide/` |
| guide-* | 글(가이드 글 5편: `guide-group-pairs`, `guide-presentation-order`, `guide-lunch-menu`, `guide-item-list`, `guide-history-share`. 머리말·꼬리말에 없고 가이드 목록에서만 연결, `unlisted`) | `/guide-group-pairs/` 등 | `/ko/guide-group-pairs/` 등 | `/ja/guide-group-pairs/` 등 | `/zh-hant/guide-group-pairs/` 등 |
| order | 돌림판 + 용도 설명 | `/presentation-order/` | `/ko/presentation-order/` | `/ja/presentation-order/` | `/zh-hant/presentation-order/` |
| lunch | 돌림판 + 용도 설명 | `/lunch-menu/` | `/ko/lunch-menu/` | 없음 | 없음 |
| pair | 돌림판이 아닌 도구(명단을 조로 나눔, 저장하지 않음. 꼬리말에만 링크) | 없음 | `/ko/pair-picker/` | 없음 | 없음 |
| about | 글, 검색 제외 | `/about/` | `/ko/about/` | `/ja/about/` | `/zh-hant/about/` |
| contact | 글, 검색 제외 | `/contact/` | `/ko/contact/` | `/ja/contact/` | `/zh-hant/contact/` |
| terms | 글, 검색 제외 | `/terms/` | `/ko/terms/` | `/ja/terms/` | `/zh-hant/terms/` |
| privacy | 글, 검색 제외, 광고·동의 스크립트 영구 금지(`noAds`) | `/privacy/` | `/ko/privacy/` | `/ja/privacy/` | `/zh-hant/privacy/` |

어느 페이지가 어느 언어에 있는지는 `pages.ts`의 `nav`에 그 언어 키가 있는지로 정한다(별도 목록 없음). hreflang·사이트맵·머리말 메뉴·꼬리말·글 파일 검사가 모두 이 키를 따른다. 그 언어에 없는 페이지로 가는 언어 링크는 그 언어의 홈으로 간다.

언어는 `src/lib/i18n.ts`의 `LANGS`(`en`, `ko`, `ja`, `zh-Hant`)다. 주소 앞 조각은 `localePath()`, 글 폴더 이름은 `CONTENT_DIR`(`en`, `ko`, `ja`, `zh-hant`)이다. 일본어·번체 문구에는 도박을 떠올리는 낱말을 쓰지 않는다(`tools/lib/forbidden.mjs`가 막는다).

머리말의 언어 링크는 두 벌이 HTML에 있고 CSS가 하나만 보인다(스크립트 없음): 창 폭 960px 이상은 네 언어를 나란히(`.lang-wide`), 미만은 접히는 메뉴(`.lang-narrow`). 960px은 영어 머리말이 한 줄이 되는 폭이다. 링크는 `data-lang-link`가 붙어 있어 공유받은 목록을 볼 때 `app.ts`가 `#` 부분을 붙인다.

페이지를 더하는 법: `src/lib/pages.ts`에 한 줄(`nav`에 있는 언어마다 이름)을 더하고, 그 언어마다 글 파일(`src/content/pages/<글 폴더>/<slug>.md`)을 만든 뒤 `npm run verify`. 새 언어를 더하는 법: `i18n.ts`의 `LANGS`, `LANG_NAMES`, `URL_DIR`, `CONTENT_DIR`, `OG_LOCALE`, 문구 표, `SAMPLES`와 `pages.ts`의 `nav`·`SITE_TEXT`, 홈 페이지 파일(`src/pages/<주소 조각>/index.astro`), `content.config.ts`의 글 폴더 패턴, `404.astro`를 더한다.

알아 둘 것:
- **목록 저장 이름:** 홈은 `stn.items.v1`, 용도 페이지는 `stn.items.<id>.v1`(예: `stn.items.lunch.v1`)이다. 한·영 페이지는 같은 목록을 쓴다. 소리·움직임 설정(`stn.prefs.v1`)은 사이트 전체에 하나다. id를 바꾸면 사용자의 저장 목록을 잃으므로 바꾸지 않는다.
- **광고 금지 페이지:** 처리방침과 404에는 `<html data-ads="off">`가 붙는다. 3단계에서 넣을 광고·동의 코드는 이 표시가 없는 페이지에만 넣는다(애드센스는 처리방침 주소에 동의가 필요한 스크립트를 두지 말라고 한다). 빌드 검사가 이 페이지들의 스크립트를 막는다.
- **`/ads.txt`:** 애드센스 소유 확인용 한 줄(`public/ads.txt`, 발행자 번호 `pub-1667889158233608`, 2026-11-02). 빌드 검사와 화면 시험이 이 줄 하나만 있는지 본다. 번호가 바뀌면 `public/ads.txt`, `tools/check-dist.mjs`, `tools/e2e.mjs` 세 곳을 함께 고친다.

## 페이지 글

- 글은 `src/content/`의 마크다운이다. 앞부분 값은 빌드 때 검사한다(`src/content.config.ts`).
  - `pages/{en,ko,ja,zh-hant}/<slug>.md`: `title`, `htmlTitle`(선택), `description`(70~170자), `tagline`·`sample`(돌림판 페이지만), `effective`(이용약관·처리방침만, 시행일), `reviewed`, `updated`
  - 제목 아래 날짜: 이용약관·처리방침은 "시행일: `effective` · 개정일: `updated`"(두 날짜가 같아도 둘 다 보인다, 2026-11-14), 다른 글은 "마지막 수정: `updated`". 규칙이 바뀌는 수정이면 `effective`도 그날로 바꾸고, 문장만 다듬는 수정이면 `updated`만 바꾼다(2026-11-13). `effective`만 바꾼 것은 `check:updated`가 글 변경으로 세지 않는다. 가져오기 도구는 초안에 `effective`가 없으면 사이트 글의 값을 그대로 둔다.
  - `home/{en,ko,ja,zh-hant}.md`: `reviewed`, `updated`. 본문은 홈 돌림판 아래 사용법·FAQ다.
- 마크다운 규칙: 제목은 `##`부터(페이지가 이미 h1을 갖는다). 제목을 `#`로 끝내지 않는다(마크다운이 지운다). HTML·HTML 주석·`javascript:` 링크·각주·`slug:`는 쓰지 않는다. 반영 도구, 빌드 검사, 단위 시험이 같은 규칙(`tools/lib/prose.mjs`의 `BODY_RULES`)으로 막는다.
- 사실을 담은 글이라 사실 기반 글 규칙대로 만든다. 영어·한국어 초안은 `C:\code\wheel\research_notes\2단계 페이지 글\`에, 일본어·번체 초안은 `C:\code\wheel\research_notes\다국어 글\`에 있고, 문장마다 사실 ID 표시(`[F: …]`)가 붙는다. `tools/import-prose.mjs`가 표시를 지우고 금지 문자열을 검사한 뒤 넣는다(`--langs=ja,zh-Hant`로 언어를 정하면 그 언어의 글만 옮긴다). 문제가 하나라도 있으면 아무것도 쓰지 않는다.
- `reviewed: true`는 사용자가 확인한 뒤에만 쓴다(`import-prose.mjs --reviewed`, 손으로 고친 글은 사용자의 "확인"을 받은 뒤 값을 바꾼다). 일본어·번체는 사용자가 한국어 확인표(역번역 대조표)를 보고 승인한 것이고 원어민 감수는 따로이며, 감수가 남은 글은 성과 문서에 적는다. 가져오기 도구는 글이 그대로인 페이지의 "마지막 수정" 날짜를 바꾸지 않는다. **손으로 고친 글은 `updated`도 같은 작업에서 직접 고친다**(돌림판이 있는 페이지는 화면에 날짜가 안 보여도 고친다). 안 고치면 `npm run release-check`의 `check:updated`가 막는다. 배포 전에는 `npm run release-check`를 통과해야 한다.
- 돌림판 화면 문구는 `src/lib/i18n.ts`에 4개 언어가 모두 있지만 브라우저 JS에는 실리지 않는다. `SpinApp.astro`가 그 쪽 언어의 문구만 `<script id="stn-strings" type="application/json">`으로 실어 보내고 `src/client/app.ts`가 그것을 읽는다(JS는 문구 틀과 도우미가 있는 `src/lib/text.ts`만 가져간다). 언어를 늘려도 JS 예산(42KB, 2026-11-22 사용자 승인. 전에는 40KB)이 늘지 않게 하려는 것이다. 페이지 글, 꼬리말 문장, 페이지 이름도 빌드 때만 쓰는 곳(`src/content/`, `src/lib/pages.ts`)에 둔다.

## 폴더

- `src/lib/`: 화면과 상관없는 계산(뽑기, 각도, 색, 항목, 공유 링크, 저장, 소리, 문구, 페이지 목록)과 결과 창의 색종이(`confetti.ts`, 네 모서리에서 한 번, 창 자리는 비움, 움직임 줄이기면 없음)
- `src/client/app.ts`: 화면 동작
- `src/layouts/`, `src/components/`, `src/pages/`: 화면 틀과 페이지(`[...slug].astro`가 홈 밖의 페이지를, `sitemap.xml.ts`가 사이트맵을 만든다)
- `src/content/`: 페이지 글(마크다운)
- `test/unit/`: 단위 시험, `tools/`: 빌드 검사·화면 시험·성능 시험·글 반영 도구
- `wrangler.jsonc`: Cloudflare 배포 설정 (정적 파일 + 커스텀 도메인 `spinthename.net`). 배포는 `npm run release-check`가 통과한 뒤 `npx wrangler deploy` (처음에는 `npx wrangler login`). 2026-11-01 첫 배포. **배포한 뒤에는 배포한 커밋에서 `git tag -f last-deploy HEAD`로 태그를 옮긴다**(`check:updated`가 이 태그와 비교한다. 작업 폴더가 깨끗하지 않으면 옮기지 않는다. 2026-11-08 처음 만듦, 그때 배포한 커밋 `e87d3ae`)
- `workers/www-redirect/`: `www.spinthename.net`을 `spinthename.net`으로 301 보내는 작은 Worker(본 사이트와 따로 배포: `npx wrangler deploy --config workers/www-redirect/wrangler.jsonc`). 2026-11-02 배포

Node 22.23.4 이상이 필요하다(`.nvmrc`).
