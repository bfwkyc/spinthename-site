# Spin the Name (spinthename.net)

항목을 넣고 돌림판을 돌려 하나를 무작위로 뽑는 사이트의 코드다. 영어 화면은 `/`, 한국어 화면은 `/ko/`.

기획·결정은 이 저장소 밖에 있다: `C:\code\wheel\기획\`(기획서), `C:\code\wheel\성과\`(구현 결과), `C:\code\wheel\패키지_변경기록.md`(패키지 설치 기록).

## 명령

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 고치면서 보는 개발 서버 (http://localhost:24321/) |
| `npm run build` | `dist\`에 정적 파일 만들기 |
| `npm run preview` | 만든 `dist\`를 띄워 보기 (먼저 build, http://localhost:24321/) |
| `npm test` | 단위 시험 (Node 내장 `node --test`) |
| `npm run check` | 타입 검사 (`astro check`) |
| `npm run check:dist` | 빌드 결과 검사 (head 태그, 파일, 금지 문자열, 크기) |
| `npm run e2e` | 화면 시험 (화면 없는 Chrome, 임시 프로필) |
| `npm run perf` | 성능 시험 (휴대폰 흉내, CPU 4배 느리게) |
| `npm run verify` | 위 시험 전부 |

포트는 24321이다. Astro 기본값 4321은 이 PC에서 Windows가 예약한 범위(4316~4415)에 들어 있어 쓸 수 없다(`listen EACCES`). 다른 포트로 띄우려면 `npm run preview -- --port 원하는번호`.

`npm run preview`를 켜 둔 채로 `npm run e2e`·`perf`·`verify`를 돌려도 된다. 시험은 빈 포트에 서버를 따로 띄우고 `--ignore-lock`을 붙인다. 이 옵션이 없으면 Astro 7이 "Another astro preview server is already running"이라며 막는다.

## 폴더

- `src/lib/`: 화면과 상관없는 계산(뽑기, 각도, 색, 항목, 공유 링크, 저장, 소리, 문구)
- `src/client/app.ts`: 화면 동작
- `src/layouts/`, `src/components/`, `src/pages/`: 화면 틀과 페이지
- `test/unit/`: 단위 시험, `tools/`: 빌드 검사·화면 시험·성능 시험
- `wrangler.jsonc`: 배포 준비용 설정 (wrangler는 아직 설치하지 않음)

Node 22.23.4 이상이 필요하다(`.nvmrc`).
