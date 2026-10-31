// 사이트맵. 페이지 목록(lib/pages.ts)에서 만든다. 빌드하면 dist/sitemap.xml이 된다
// (확장자가 있는 주소라 trailingSlash 'always'와 상관없이 끝에 "/"가 붙지 않는다).
import type { APIRoute } from 'astro';
import { sitemapXml } from '../lib/pages.ts';

export const GET: APIRoute = () => new Response(sitemapXml(), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
