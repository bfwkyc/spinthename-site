// 페이지 글(마크다운) 모음. 앞부분 값은 빌드 때 검사한다(틀리면 빌드가 실패한다).
// pages: 홈을 뺀 페이지 글 src/content/pages/{en,ko,ja,zh-hant,vi,th,id}/<slug>.md (주소 조각과 같은 이름. 페이지가 있는 언어는 src/lib/pages.ts. 점심 메뉴는 영어·한국어만)
// home: 홈 돌림판 아래의 사용법·FAQ src/content/home/{en,ko,ja,zh-hant,vi,th,id}.md
// 글은 research_notes의 검증된 초안을 tools/import-prose.mjs로 옮겨 넣는다.
// reviewed는 사용자가 표본을 확인한 뒤에만 true로 바꾼다(npm run release-check가 배포 전 관문).
// 한도를 바꾸면 tools/lib/prose.mjs frontProblems도 같이 바꾼다(반영 도구가 쓰기 전에 같은 한도로 검사한다).

import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const common = {
  reviewed: z.boolean(),
  updated: z.coerce.date(),
};

const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '{en,ko,ja,zh-hant,vi,th,id}/*.md' }),
  schema: z.strictObject({
    title: z.string().min(1).max(80),
    htmlTitle: z.string().min(1).max(80).optional(),
    description: z.string().min(70).max(170),
    tagline: z.string().min(1).max(200).optional(),
    sample: z.array(z.string().min(1).max(80)).min(2).max(30).optional(),
    // 시행일: 이용약관·처리방침에만 둔다(시험 test/unit/pages.test.mjs). 있으면 제목 아래에 "시행일 · 개정일"로 보인다(개정일은 updated).
    effective: z.coerce.date().optional(),
    ...common,
  }),
});

const home = defineCollection({
  loader: glob({ base: './src/content/home', pattern: '{en,ko,ja,zh-hant,vi,th,id}.md' }),
  schema: z.strictObject({ ...common }),
});

export const collections = { pages, home };
