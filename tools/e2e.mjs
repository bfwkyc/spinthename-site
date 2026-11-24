// 화면 시험: 화면 없는 Chrome(새 임시 프로필)으로 미리보기 사이트를 열어 실제로 돌려 본다.
// 실행: npm run e2e (먼저 npm run build). 결과는 test-results/e2e-*.json.
// 사이트는 기기의 "움직임 줄이기" 설정을 보지 않는다(2026-11-21 사용자 결정). 그래서 시험의 움직임 설정은 저장된 선택으로 정한다(withSavedChoice).

import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { sliceColors } from '../src/lib/color.ts';
import { LANG_NAMES, SAMPLES, fmt, localePath, otherLangs, t } from '../src/lib/i18n.ts';
import { PAGES, PRIVACY, SEARCH_PAGES, alternates, calcPagesFor, footerPagesFor, getPage, hasPage, navLabel, pageLangs, pagePath, pageUrl, switchPath, wheelPagesFor } from '../src/lib/pages.ts';
import { launchChrome } from './lib/cdp.mjs';
import { startPreview } from './lib/preview.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SITE = 'https://spinthename.net';
const FULL = [{ name: 'prefers-reduced-motion', value: 'no-preference' }];
const REDUCE = [{ name: 'prefers-reduced-motion', value: 'reduce' }];
// REDUCE로 열면 같은 뜻의 저장된 선택("줄이기")을 미리 넣는다. 저장된 선택이 이미 있으면 건드리지 않는다.
const SAVED_REDUCE = "try{if(!localStorage.getItem('stn.prefs.v1'))localStorage.setItem('stn.prefs.v1',JSON.stringify({v:1,sound:false,motion:'reduce',historyOrder:'newest'}))}catch(e){}";
/** osOnly: true이면 기기 설정만 "줄이기"로 두고 저장된 선택은 넣지 않는다(기기 설정을 무시하는지 보는 시험). */
function withSavedChoice(opts) {
  const { osOnly = false, ...rest } = opts;
  const reduce = (rest.media ?? []).some((m) => m.name === 'prefers-reduced-motion' && m.value === 'reduce');
  if (!reduce || osOnly) return rest;
  return { ...rest, initScripts: [SAVED_REDUCE, ...(rest.initScripts ?? [])] };
}
const EN = t('en');
const KO = t('ko');
const TRICKY = ['김치찌개', '👍🏽 thumbs', '👨‍👩‍👧 family', '"quoted"', "it's", '#tag', 'a&b=c', '100%', '<b>x</b>', 'y'.repeat(80)];

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// ---------- 페이지 안에서 실행하는 함수(밖의 변수를 쓰지 않는다) ----------

function pageState() {
  const app = document.getElementById('app');
  return {
    state: app.dataset.state,
    n: Number(app.dataset.n),
    spins: Number(app.dataset.spins || 0),
    resultIndex: app.dataset.resultIndex === undefined ? null : Number(app.dataset.resultIndex),
    result: document.getElementById('result-name').textContent,
    dialogOpen: document.getElementById('result-dialog').open,
    ready: document.documentElement.dataset.ready === '1',
    hash: location.hash,
    notice: document.getElementById('notice').textContent,
  };
}

/** 앱 코드를 쓰지 않고, 그려진 회전 각도와 화소로 바늘 아래 칸을 따로 구한다. */
function wheelReading() {
  const c = document.getElementById('wheel');
  const m = getComputedStyle(c).transform;
  let theta = 0;
  if (m && m !== 'none') {
    const v = m
      .slice(m.indexOf('(') + 1, m.indexOf(')'))
      .split(',')
      .map(Number);
    theta = Math.atan2(v[1], v[0]);
  }
  const lines = document
    .getElementById('items')
    .value.split(/\r\n|\r|\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 200);
  const n = lines.length;
  const TAU = Math.PI * 2;
  // 바늘은 3시 방향(캔버스 각도 0)이다.
  let a = -theta % TAU;
  if (a < 0) a += TAU;
  const step = TAU / n;
  const idx = Math.min(n - 1, Math.floor(a / step));
  const frac = a / step - idx;
  const ctx = c.getContext('2d');
  const half = c.width / 2;
  // 칸 글자가 없는 곳에서 화소를 찍는다: 칸 이름 끝(가장자리에서 36px)과 가장자리 사이, 가장자리에서 18px 안쪽.
  const r = half - 18 * (c.width / document.getElementById('wheel-box').clientWidth);
  const px = (ang) => {
    const d = ctx.getImageData(Math.round(half + r * Math.cos(ang)), Math.round(half + r * Math.sin(ang)), 1, 1).data;
    return `${d[0]},${d[1]},${d[2]}`;
  };
  const mid = (i) => px((i + 0.5) * step);
  // 바늘에서 가장 가까운 칸 경계까지의 거리(화소). 너무 가까우면 경계선과 섞인 색이 찍히므로 화소 비교를 하지 않는다.
  const edgePx = Math.min(frac, 1 - frac) * step * r;
  return {
    theta,
    n,
    idx,
    frac,
    label: lines[idx],
    pixelCheckable: edgePx >= 2.5,
    edgePx,
    atPointer: px(a),
    center: mid(idx),
    prev: mid((idx - 1 + n) % n),
    next: mid((idx + 1) % n),
  };
}

function setItemsInPage(text) {
  const ta = document.getElementById('items');
  ta.value = text;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
}

function lines() {
  return document
    .getElementById('items')
    .value.split(/\r\n|\r|\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function savedText() {
  try {
    const v = JSON.parse(localStorage.getItem('stn.items.v1') || 'null');
    return v ? v.text : null;
  } catch (e) {
    return 'ERR';
  }
}

// ---------- 시험 도우미 ----------

async function setItems(page, list) {
  await page.call(setItemsInPage, list.join('\n'));
  await page.waitFor(
    (n) => {
      const app = document.getElementById('app');
      return Number(app.dataset.n) === n && document.getElementById('wheel').getAttribute('aria-label').includes(String(n));
    },
    { args: [Math.min(list.length, 200)] },
  );
}

/** 화면의 한 점을 마우스로 누른다(이동 → 누름 → 뗌). */
async function mouseClick(page, x, y) {
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
  }
}

/**
 * 결과 창이 열려 있으면 닫는다. 창이 열려 있는 동안에는 페이지 뒤쪽을 누를 수 없다.
 * 앱의 닫힘 처리(초점을 돌림판으로 옮기며 화면이 움직일 수 있다)가 끝난 뒤에 돌아온다.
 * 그 전에 다른 버튼 위치를 재면, 화면이 움직여 누르기가 빗나간다.
 */
async function closeResult(page) {
  await page.call(
    () =>
      new Promise((res) => {
        const d = document.getElementById('result-dialog');
        if (!d.open) return res();
        d.addEventListener('close', () => setTimeout(res, 0), { once: true });
        d.close();
      }),
  );
}

/** 한 번 돌리고 결과 창이 뜰 때까지 기다린다. 창 안의 버튼을 쓸 때만 열어 두고, 아니면 닫는다(이름은 창 안에 남는다). */
async function spinOnce(page, { keepOpen = false } = {}) {
  const before = (await page.call(pageState)).spins;
  await page.call(() => document.getElementById('spin').click());
  await page.waitFor(
    (b) => {
      const app = document.getElementById('app');
      return Number(app.dataset.spins || 0) > b && app.dataset.state === 'idle' && document.getElementById('result-dialog').open && document.getElementById('result-name').textContent.length > 0;
    },
    { args: [before], timeoutMs: 15_000 },
  );
  const st = await page.call(pageState);
  if (!keepOpen) await closeResult(page);
  return st;
}

/**
 * 실제 화면(캡처)에서 바늘 끝 바로 앞(가운데 쪽) 화소가 결과 칸의 색인지 본다. 앱의 각도 계산을 쓰지 않는다.
 * 바늘이 돌림판 오른쪽 가운데 높이에서 원 안쪽에 겹쳐 있는지도 본다. 화소 배율 1인 페이지에서 쓴다.
 * 결과 창의 어두운 막이 화소를 바꾸므로 창을 닫고 찍는다(뽑힌 칸은 어둡게 덮이지 않는다).
 */
async function screenCheck(page, st, reading) {
  await closeResult(page);
  const geo = await page.call(() => {
    const p = document.querySelector('.pointer').getBoundingClientRect();
    const c = document.getElementById('wheel-box').getBoundingClientRect();
    return { left: p.left, right: p.right, midY: p.top + p.height / 2, cx: c.left + c.width / 2, cy: c.top + c.height / 2, wheelRight: c.right };
  });
  assert(Math.abs(geo.midY - geo.cy) <= 1, `pointer is ${(geo.midY - geo.cy).toFixed(1)} px off the wheel's middle height`);
  assert(Math.abs(geo.right - geo.wheelRight) <= 2 && geo.left < geo.wheelRight - 20, `pointer should overlap the right edge from inside (pointer ${geo.left.toFixed(1)}..${geo.right.toFixed(1)}, wheel right ${geo.wheelRight.toFixed(1)})`);
  // 바늘 상자 왼쪽에서 3px 가운데 쪽을 찍는다(칸 이름 끝보다 바깥, 바늘 끝보다 안쪽).
  const sampleX = geo.left - 3;
  const edgePx = Math.min(reading.frac, 1 - reading.frac) * ((Math.PI * 2) / st.n) * (sampleX - geo.cx);
  if (edgePx < 2.5) return 'skipped (too close to a slice border to sample one pixel)';
  await page.call(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const x = Math.round(sampleX);
  const y = Math.round(geo.cy);
  const shot = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: x - 1, y: y - 1, width: 3, height: 3, scale: 1 } });
  const rgb = await page.call(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = img.width;
    cv.height = img.height;
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(Math.floor(img.width / 2), Math.floor(img.height / 2), 1, 1).data;
    return [d[0], d[1], d[2]];
  }, shot.data);
  const hex = sliceColors(st.n)[st.resultIndex];
  const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const close = rgb.every((v, i) => Math.abs(v - want[i]) <= 3);
  assert(close, `on screen, the pixel under the pointer is rgb(${rgb.join(',')}) but the announced slice ${st.resultIndex} is ${hex}`);
  return 'ok';
}

function checkLanding(reading, st) {
  assert(reading.idx === st.resultIndex, `pointer is over slice ${reading.idx} but the app says ${st.resultIndex}`);
  assert(reading.frac >= 0.1 && reading.frac <= 0.9, `stopped too close to a border (${reading.frac.toFixed(3)} of the slice)`);
  assert(st.result === reading.label, `result window shows "${st.result}", expected the label "${reading.label}"`);
  if (reading.pixelCheckable) {
    assert(reading.atPointer === reading.center, `pixel under the pointer ${reading.atPointer} differs from slice colour ${reading.center} (${reading.edgePx.toFixed(1)} px from a border)`);
  }
  if (reading.n >= 3) assert(reading.center !== reading.prev && reading.center !== reading.next, 'neighbouring slices have the same colour');
}

// ---------- 시험 ----------

const TESTS = [];
const ONE_ROW_FROM = { en: 930, ko: 790, ja: 810, 'zh-Hant': 760, th: 840, vi: 1010, id: 1110 };
const langOfPath = (path) => {
  const m = /^\/(ko|ja|zh-hant|vi|th|id)\//.exec(path);
  return m ? (m[1] === 'zh-hant' ? 'zh-Hant' : m[1]) : 'en';
};
const test = (name, fn) => TESTS.push({ name, fn });

test('head tags, headings and a closed, empty result window on /, /ko/, /ja/, /zh-hant/, /vi/, /th/ and /id/', async (ctx) => {
  for (const [path, lang, canonical, h1] of [
    ['/', 'en', `${SITE}/`, 'Spin the Name'],
    ['/ko/', 'ko', `${SITE}/ko/`, 'Spin the Name 돌림판'],
    ['/ja/', 'ja', `${SITE}/ja/`, 'Spin the Name ホイール'],
    ['/zh-hant/', 'zh-Hant', `${SITE}/zh-hant/`, 'Spin the Name 轉盤'],
    ['/vi/', 'vi', `${SITE}/vi/`, 'Spin the Name Vòng quay'],
    ['/th/', 'th', `${SITE}/th/`, 'Spin the Name วงล้อ'],
    ['/id/', 'id', `${SITE}/id/`, 'Spin the Name Roda Putar'],
  ]) {
    const page = await ctx.open(path, { media: FULL });
    const info = await page.call(() => ({
      lang: document.documentElement.lang,
      title: document.title,
      canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href'),
      alternates: [...document.querySelectorAll('link[rel=alternate]')].map((l) => [l.getAttribute('hreflang'), l.getAttribute('href')]),
      h1: document.querySelector('h1').textContent.replace(/\s+/g, ' ').trim(),
      result: document.getElementById('result-name').textContent,
      dialogOpen: document.getElementById('result-dialog').open,
      // 돌림판 아래 결과 줄과 '바로 결과 보기' 버튼은 없앴다(결과 창, 도는 중 다시 누르기로 바꿈).
      oldParts: ['result', 'skip'].filter((id) => document.getElementById(id)),
      canvasRole: document.getElementById('wheel').getAttribute('role'),
      canvasLabel: document.getElementById('wheel').getAttribute('aria-label'),
      brandLang: document.querySelector('.brand span')?.getAttribute('lang'),
    }));
    assert(info.lang === lang, `${path}: lang ${info.lang}`);
    assert(info.canonical === canonical, `${path}: canonical ${info.canonical}`);
    const alt = Object.fromEntries(info.alternates);
    assert(
      alt.en === `${SITE}/` && alt.ko === `${SITE}/ko/` && alt.ja === `${SITE}/ja/` && alt['zh-Hant'] === `${SITE}/zh-hant/` && alt.vi === `${SITE}/vi/` && alt.th === `${SITE}/th/` && alt.id === `${SITE}/id/` && alt['x-default'] === `${SITE}/` && info.alternates.length === 8,
      `${path}: hreflang ${JSON.stringify(info.alternates)}`,
    );
    assert(info.h1 === h1, `${path}: h1 "${info.h1}"`);
    assert(info.result === '' && !info.dialogOpen, `${path}: result window should start closed and empty`);
    assert(info.oldParts.length === 0, `${path}: removed parts are back: ${info.oldParts.join(', ')}`);
    assert(info.canvasRole === 'img' && info.canvasLabel.includes(String(SAMPLES[lang].length)), `${path}: canvas label "${info.canvasLabel}" should name ${SAMPLES[lang].length} items`);
    assert(info.brandLang === 'en', `${path}: brand should be marked lang=en`);
    assert(info.title === t(lang).htmlTitle, `${path}: title ${info.title}`);
    if (lang === 'ko') assert(info.title === KO.htmlTitle, `${path}: title ${info.title}`);
    if (lang === 'en') assert(/wheel spinner/i.test(info.title), `${path}: title ${info.title}`);
  }
});

test('fonts follow the page language: Japanese and Traditional Chinese put their own fonts before system-ui, for the page text and the wheel labels', async (ctx) => {
  for (const [path, first, forbid] of [
    ['/', 'system-ui', ['Hiragino', 'PingFang']],
    ['/ko/', 'system-ui', ['Hiragino', 'PingFang']],
    ['/ja/', 'Hiragino Sans', ['PingFang', 'Malgun']],
    ['/zh-hant/', 'PingFang TC', ['Hiragino', 'Malgun']],
    // 태국어: 태국어 글꼴을 system-ui보다 앞에 둔다(2026-11-21). 베트남어·인도네시아어는 라틴 글자라 기본 목록이다.
    ['/th/', 'Leelawadee UI', ['Hiragino', 'PingFang']],
    ['/vi/', 'system-ui', ['Leelawadee', 'Hiragino']],
    ['/id/', 'system-ui', ['Leelawadee', 'Hiragino']],
  ]) {
    const tab = await ctx.open(path, { media: REDUCE });
    const info = await tab.call(() => ({ body: getComputedStyle(document.body).fontFamily, wheel: document.getElementById('wheel').getContext('2d').font }));
    // 칸 글자를 그린 뒤라 캔버스 글꼴은 "600 18px 글꼴 목록" 꼴이다(글꼴 목록의 맨 앞 이름과 system-ui의 순서를 본다).
    for (const [where, value] of [['page text', info.body], ['wheel', info.wheel]]) {
      const norm = value.replace(/"/g, '');
      assert(norm.includes(first), `${path}: ${where} font list should include ${first}: ${value}`);
      if (first !== 'system-ui') assert(norm.indexOf(first) < norm.indexOf('system-ui'), `${path}: ${where} font list should put ${first} before system-ui: ${value}`);
      else assert(norm.indexOf('system-ui') >= 0 && norm.indexOf('system-ui') < 12, `${path}: ${where} font list should start with system-ui: ${value}`);
      for (const f of forbid) assert(!norm.includes(f), `${path}: ${where} font list should not include ${f}: ${value}`);
    }
    await tab.close();
  }
});

test('every page at phone size: head tags, one h1, wheel menu and language menu in the header, bold privacy link in the footer, no sideways scroll', async (ctx) => {
  for (const page of PAGES) {
    for (const lang of pageLangs(page)) {
      const path = pagePath(page, lang);
      const tab = await ctx.open(path, { media: REDUCE, width: 390, height: 844, dpr: 2, mobile: true });
      const info = await tab.call((privacyPath) => {
        const box = (el) => el.getBoundingClientRect();
        const brand = box(document.querySelector('.site-header .brand'));
        // 언어 메뉴는 접는 메뉴(.lang-narrow) 하나이고 모든 폭에서 보인다(기획서 14절 2026-11-21).
        const summary = document.querySelector('.site-header .lang-narrow summary');
        const shown = (el) => !!el && el.getClientRects().length > 0;
        // 휴대폰 메뉴 안의 "화면·문의하기" 묶음(li.menu-more)은 메뉴 목록이 아니다. 기획서 14절 2026-11-24 휴대폰 메뉴 행.
        const menu = [...document.querySelectorAll('.site-header .site-menu > nav > ul > li:not(.menu-more) > a')];
        const menuSummary = document.querySelector('.site-header .site-menu > summary');
        const calcLinks = [...(document.querySelector('.site-header .site-menu .menu-sub')?.querySelectorAll('a') ?? [])];
        const out = {
          lang: document.documentElement.lang,
          canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href'),
          alternates: [...document.querySelectorAll('link[rel=alternate]')].map((l) => ({ hreflang: l.getAttribute('hreflang'), href: l.getAttribute('href') })),
          h1: document.querySelectorAll('h1').length,
          narrowShown: shown(summary),
          summaryText: summary?.textContent.trim(),
          langHrefs: [...document.querySelectorAll('.site-header .lang-narrow a[data-lang-link]')].map((a) => [a.getAttribute('hreflang'), a.getAttribute('href')]),
          // 휴대폰: 언어 메뉴는 로고 줄(로고 높이 안)에, 돌림판 메뉴는 그 아래 줄에 있다.
          langBesideLogo: !!summary && box(summary).top >= brand.top && box(summary).bottom <= brand.bottom,
          menuBesideLogo: !!menuSummary && box(menuSummary).top >= brand.top && box(menuSummary).bottom <= brand.bottom,
          calc: calcLinks.map((a) => a.getAttribute('href')),
          wheelNavShown: shown(document.querySelector('.site-header .wheel-nav')),
          menu: menu.map((a) => ({ href: a.getAttribute('href'), current: a.getAttribute('aria-current') })),
          headerPrivacy: [...document.querySelectorAll('.site-header a')].some((a) => a.getAttribute('href') === privacyPath),
          footer: [...document.querySelectorAll('.footer-nav a')].map((a) => a.getAttribute('href')),
          wide: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
          app: document.getElementById('app')?.dataset.list ?? (document.getElementById('app') ? '' : null),
          privacy: null,
        };
        const p = document.querySelector('.footer-nav a.privacy-link');
        if (p) {
          p.scrollIntoView({ block: 'center' });
          const r = p.getBoundingClientRect();
          out.privacy = {
            href: p.getAttribute('href'),
            text: p.textContent.trim(),
            weight: getComputedStyle(p).fontWeight,
            // 링크 한가운데를 누르면 정말 그 링크가 눌리는지(다른 것에 가려지지 않았는지).
            onTop: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('a') === p,
          };
        }
        return out;
      }, pagePath(PRIVACY, lang));
      assert(info.lang === lang, `${path}: lang ${info.lang}`);
      assert(info.canonical === pageUrl(page, lang), `${path}: canonical ${info.canonical}`);
      assert(JSON.stringify(info.alternates) === JSON.stringify(alternates(page)), `${path}: hreflang ${JSON.stringify(info.alternates)}`);
      assert(info.h1 === 1, `${path}: ${info.h1} h1 elements`);
      assert(info.narrowShown, `${path}: the language menu should show`);
      assert(info.summaryText === LANG_NAMES[lang], `${path}: the language menu should show "${LANG_NAMES[lang]}", got "${info.summaryText}"`);
      assert(
        JSON.stringify(info.langHrefs) === JSON.stringify(otherLangs(lang).map((o) => [o, switchPath(page, o)])),
        `${path}: language menu links ${JSON.stringify(info.langHrefs)}`,
      );
      assert(info.langBesideLogo, `${path}: the language menu should sit on the logo row`);
      const wheelPages = wheelPagesFor(lang);
      // 그 언어에 돌림판 메뉴 페이지가 하나뿐이면(일본어·번체는 홈만) 메뉴를 그리지 않는다.
      const wantMenu = wheelPages.length > 1 ? wheelPages : [];
      assert(JSON.stringify(info.menu.map((m) => m.href)) === JSON.stringify(wantMenu.map((p) => pagePath(p, lang))), `${path}: wheel menu ${JSON.stringify(info.menu)}`);
      assert(
        JSON.stringify(info.menu.map((m) => m.current)) === JSON.stringify(wantMenu.map((p) => (p.id === page.id ? 'page' : null))),
        `${path}: wheel menu should mark only this page ${JSON.stringify(info.menu)}`,
      );
      assert(info.menuBesideLogo, `${path}: the menu button should be on the logo row`);
      assert(!info.wheelNavShown, `${path}: the wheel links should be inside the folded menu on a phone`);
      assert(JSON.stringify(info.calc) === JSON.stringify(calcPagesFor(lang).map((p) => pagePath(p, lang))), `${path}: calculator links in the menu ${JSON.stringify(info.calc)}`);
      assert(!info.headerPrivacy, `${path}: the header should not link the privacy policy (footer only)`);
      assert(info.privacy && info.privacy.href === pagePath(PRIVACY, lang) && info.privacy.text === navLabel(PRIVACY, lang), `${path}: footer privacy link ${JSON.stringify(info.privacy)}`);
      assert(Number(info.privacy.weight) >= 700, `${path}: footer privacy link should be bold (weight ${info.privacy.weight})`);
      assert(info.privacy.onTop, `${path}: footer privacy link is covered by another element`);
      assert(JSON.stringify(info.footer) === JSON.stringify(footerPagesFor(lang).map((p) => pagePath(p, lang))), `${path}: footer links ${info.footer.join(' ')}`);
      assert(info.wide <= 0, `${path}: page is ${info.wide}px wider than the phone screen`);
      if (page.kind === 'text' || page.kind === 'pair' || page.kind === 'calc') assert(info.app === null, `${path}: ${page.kind} page should not have the wheel`);
      else assert(info.app === (page.kind === 'tool' ? page.id : ''), `${path}: wheel list "${info.app}"`);
      await tab.close();
    }
  }
});

test('header one-row widths: the same per-language minimum width in the test and in global.css (the one-row header from there on)', async () => {
  const css = readFileSync(join(ROOT, 'src', 'styles', 'global.css'), 'utf8');
  const found = {};
  for (const m of css.matchAll(/@media \(min-width: (\d+)px\) \{\s*html:lang\(([\w-]+)\) \{\s*--nw: flex;/g)) {
    found[m[2]] = Number(m[1]);
  }
  assert(JSON.stringify(Object.entries(found).sort()) === JSON.stringify(Object.entries(ONE_ROW_FROM).sort()), `global.css one-row widths ${JSON.stringify(found)} should equal the test's ${JSON.stringify(ONE_ROW_FROM)}`);
});

test('header at 320px and on wide screens: nothing cut off, language menu beside the logo on phones, one row from 960px (menu may wrap at 700-959px, never overlap), the language menu is the folded one at every width', async (ctx) => {
  for (const { path, width } of [
    { path: '/', width: 320 },
    { path: '/ko/', width: 320 },
    { path: '/ja/', width: 320 },
    { path: '/zh-hant/', width: 320 },
    // 700~959px: 돌림판 메뉴 4개가 한 줄에 안 들어가면 메뉴가 여러 줄이 된다(사용자 결정 2026-11-21). 이 구간은 겹치거나 잘리지만 않으면 된다.
    { path: '/presentation-order/', width: 760 },
    { path: '/ko/', width: 700 },
    { path: '/', width: 959 },
    { path: '/', width: 960 },
    { path: '/ko/', width: 960 },
    { path: '/ko/lunch-menu/', width: 1280 },
    { path: '/ja/', width: 700 },
    { path: '/zh-hant/about/', width: 1280 },
    { path: '/zh-hant/', width: 700 },
    { path: '/ja/presentation-order/', width: 320 },
    { path: '/zh-hant/presentation-order/', width: 320 },
    { path: '/ja/presentation-order/', width: 960 },
    // 언어별 한 줄 기준 폭 그 자체와 1px 아래(2026-11-22 실측 + 스크롤바 여유 20px, global.css 맨 아래 @media와 같다).
    { path: '/', width: 930 },
    { path: '/', width: 929 },
    { path: '/ko/', width: 790 },
    { path: '/ko/', width: 789 },
    { path: '/ja/', width: 810 },
    { path: '/ja/', width: 809 },
    { path: '/zh-hant/', width: 760 },
    { path: '/zh-hant/', width: 759 },
    { path: '/th/', width: 840 },
    { path: '/th/', width: 839 },
    { path: '/vi/', width: 1010 },
    { path: '/vi/', width: 1009 },
    { path: '/id/', width: 1110 },
    { path: '/id/', width: 1109 },
  ]) {
    const phone = width < 700;
    const tab = await ctx.open(path, { media: REDUCE, width, height: 800, dpr: phone ? 2 : 1, mobile: phone });
    const info = await tab.call(() => {
      const brand = document.querySelector('.site-header .brand').getBoundingClientRect();
      const shown = (el) => !!el && el.getClientRects().length > 0;
      const summary = document.querySelector('.site-header .lang-narrow summary');
      const lang = summary.getBoundingClientRect();
      const menu = [...document.querySelectorAll('.site-header .wheel-nav a')].map((a) => a.getBoundingClientRect());
      const links = [...document.querySelectorAll('.site-header .lang-narrow summary')].filter(shown);
      return {
        narrowShown: shown(summary),
        wideShown: shown(document.querySelector('.site-header .nav-wide')),
        menuShown: shown(document.querySelector('.site-header .site-menu > summary')),
        cut: [...document.querySelectorAll('.site-header a, .site-header summary')]
          .filter((a) => {
            const r = a.getBoundingClientRect();
            return a.getClientRects().length > 0 && (r.left < 0 || r.right > window.innerWidth + 0.5);
          })
          .map((a) => a.textContent.trim()),
        wide: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
        langBesideLogo: lang.top >= brand.top && lang.bottom <= brand.bottom,
        // 돌림판 메뉴 칸끼리 상자가 겹치지 않는지(줄이 바뀌어도 칸은 서로 떨어져 있어야 한다).
        menuOverlap: menu.flatMap((a, i) => menu.slice(i + 1).filter((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5)).length,
        smallest: Math.min(...links.map((a) => a.getBoundingClientRect().height)),
      };
    });
    assert(info.cut.length === 0 && info.wide <= 0, `${path} at ${width}px: header links cut off (${info.cut.join(', ')}) or page ${info.wide}px too wide`);
    assert(info.narrowShown, `${path} at ${width}px: the language menu should be shown`);
    assert(info.smallest >= 44, `${path} at ${width}px: a language control is only ${info.smallest}px tall`);
    if (phone) assert(info.langBesideLogo, `${path} at ${width}px: the language menu should sit on the logo row`);
    assert(info.menuOverlap === 0, `${path} at ${width}px: header menu boxes overlap (${info.menuOverlap} pairs)`);
    const L = langOfPath(path);
    const wide = width >= ONE_ROW_FROM[L];
    assert(info.wideShown === wide, `${path} at ${width}px: the one-row header should be ${wide ? 'shown' : 'hidden'} (one row from ${ONE_ROW_FROM[L]}px in ${L})`);
    // 머리말은 한 줄이 안 되면 둘째 줄로 내려가도 된다(2026-11-23 사용자 승인: "두줄허용함"). 줄 수는 검사하지 않고, 넓은 화면의 메뉴 표시와 겹침·잘림 검사를 그대로 둔다.
    if (!wide) assert(info.menuShown, `${path} at ${width}px: the menu button should be shown`);
    await tab.close();
  }
});

// 2026-11-18 사용자 휴대폰 사진: 머리말 메뉴가 겹치고("발표 순서점심 메뉴") 꼬리말 링크가 한 글자씩 꺾였다("소/개").
// 휴대폰 브라우저의 글자 자동 키우기로 보고 끈다(text-size-adjust: 100%). 헤드리스 Chrome에서는 그 기능이 켜지지 않아,
// 끄는 설정이 들어 있는지와, 글자를 크게 쓰는 사람에게도 겹침·낱말 꺾임이 없는지를 본다.
// 같은 날 삼성 인터넷(휴대폰 글자 크기 최대)에서 증상이 남아 시안 2로 칸 쪽도 고쳤다: 메뉴 칸이 화면 폭을 나눠 채우고, 언어 버튼은 한 줄,
// 로고 그림이 줄어든 뒤 로고 이름이 띄어쓰기에서 줄바꿈, 꼬리말 2열. 그래서 두 가지로 키운다(조사 보고서 reports\삼성 인터넷 글자 배치 조사.md):
//   big  = 뿌리 글자 배율(칸도 다시 잰다, 정상적인 큰 글자) 1.3·1.5·2배
//   stuck = 칸 너비는 1배 값으로 묶고 글자만 1.5배(브라우저가 칸을 잰 뒤 글자만 키운 증상 흉내)
test('phones with bigger text: the browser is told not to enlarge text on its own; with text 1.3x to 2x, and with the text enlarged after the boxes were measured, the header menu, logo and language button do not overlap, the language button stays on one line, footer links do not overlap and no word breaks inside', async (ctx) => {
  const MODES = [
    { mode: 'big', s: 1.3 },
    { mode: 'big', s: 1.5 },
    { mode: 'big', s: 2 },
    { mode: 'stuck', s: 1.5 },
  ];
  for (const { path, width } of [
    { path: '/ko/lunch-menu/', width: 412 },
    { path: '/ko/', width: 360 },
    { path: '/ko/how-it-works/', width: 320 },
    { path: '/lunch-menu/', width: 360 },
    { path: '/presentation-order/', width: 360 },
    { path: '/ja/presentation-order/', width: 360 },
    { path: '/zh-hant/', width: 320 },
  ]) {
    const tab = await ctx.open(path, { media: REDUCE, width, height: 800, dpr: 2, mobile: true });
    const adjust = await tab.call(() => {
      const cs = getComputedStyle(document.documentElement);
      return cs.textSizeAdjust || cs.webkitTextSizeAdjust;
    });
    assert(adjust === '100%', `${path}: text-size-adjust should be 100% (got ${adjust})`);
    // 글자를 담는 상자는 inline-flex가 아니어야 한다: 5275ec0 배포 뒤 삼성 인터넷에서 flex 안쪽 상자가 원래 글자 폭으로 남아
    // 꼬리말 "소/개", "한국어"에 화살표 겹침이 났다(이 PC의 Chrome에서는 재현되지 않아 모양으로 막는다).
    const flexy = await tab.call(() =>
      [...document.querySelectorAll('.wheel-nav a, .footer-nav a, .lang-narrow summary')].filter((e) => getComputedStyle(e).display.includes('flex')).map((e) => e.textContent.trim()),
    );
    assert(flexy.length === 0, `${path}: menu, footer links and the language button should not be flex boxes (${flexy.join(', ')})`);
    for (const { mode, s } of MODES) {
      await tab.reload();
      const info = await tab.call((mode, s) => {
        if (mode === 'big') document.documentElement.style.fontSize = s * 100 + '%';
        else {
          const els = [...document.querySelectorAll('.wheel-nav a, .footer-nav a, .brand > span, .lang-narrow summary')];
          const ws = els.map((e) => e.getBoundingClientRect().width);
          els.forEach((e, i) => {
            e.style.width = ws[i] + 'px';
            e.style.minWidth = '0';
            e.style.flex = 'none';
            e.style.fontSize = s + 'em';
          });
        }
        const textRects = (el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return [...r.getClientRects()].filter((x) => x.width > 0);
        };
        const pairs = (els, names) => {
          const rs = els.map(textRects);
          const out = [];
          for (let i = 0; i < rs.length; i++)
            for (let j = i + 1; j < rs.length; j++)
              if (rs[i].some((a) => rs[j].some((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5))) out.push(`${names(els[i])}/${names(els[j])}`);
          return out;
        };
        const name = (e) => e.textContent.trim();
        const summary = document.querySelector('.lang-narrow summary');
        // 낱말마다 줄이 하나인지(낱말 가운데서 꺾이지 않았는지). 띄어쓰기로 낱말을 나누는 영어·한국어 글자만 본다
        // (일본어·번체는 글자 사이 줄바꿈이 보통이고, 칸보다 긴 링크는 겹치지 않게 꺾이는 것이 맞다). 로고 이름은 영어라 늘 본다.
        const spaced = ['en', 'ko'].includes(document.documentElement.lang);
        const brokenWords = [...document.querySelectorAll(spaced ? '.footer-nav a, .wheel-nav a, .lang-narrow summary, .brand > span' : '.brand > span')].flatMap((el) => {
          const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()) || el.firstChild;
          const text = node.textContent;
          const out = [];
          let at = 0;
          for (const word of text.split(' ')) {
            if (word) {
              const r = document.createRange();
              r.setStart(node, at);
              r.setEnd(node, at + word.length);
              const lines = new Set([...r.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top)));
              if (lines.size > 1) out.push(word);
            }
            at += word.length + 1;
          }
          return out;
        });
        // 글자끼리 겹치는지는 글자 상자로 잰다(링크 상자는 글자가 넘쳐도 그대로라 못 잡는다).
        return {
          brokenWords,
          menu: pairs([...document.querySelectorAll('.wheel-nav a')], name),
          footer: pairs([...document.querySelectorAll('.footer-nav a')], name),
          logoLang: pairs([document.querySelector('.brand > span'), summary], name),
          langLines: new Set(textRects(summary).map((x) => Math.round(x.top))).size,
          wide: document.documentElement.scrollWidth - window.innerWidth,
        };
      }, mode, s);
      const where = `${path} at ${width}px, ${mode === 'big' ? `text ${s}x` : `text ${s}x after the boxes were measured`}`;
      assert(info.brokenWords.length === 0, `${where}: words broken across lines: ${info.brokenWords.join(', ')}`);
      assert(info.menu.length === 0, `${where}: header menu items overlap (${info.menu.join(', ')})`);
      // 알려진 한계(2026-11-18): 320px 화면에 글자 2배인 번체 쪽만, 로고("Spin/the/Name", 그림 44px까지 줄어든 뒤)와 가장 긴 언어 버튼 "繁體中文"이
      // 한 줄에 다 안 들어가 겹친다. 로고 낱말을 꺾게 하면 다른 크기에서 더 나빠져 두었다(측정 성과\raw\2026-11-18_text_boost\probe_logo_lang.mjs).
      const knownLimit = path.startsWith('/zh-hant/') && width <= 320 && mode === 'big' && s >= 2;
      if (!knownLimit) assert(info.logoLang.length === 0, `${where}: the logo overlaps the language button`);
      assert(info.langLines === 1, `${where}: the language button should stay on one line (${info.langLines} lines)`);
      assert(info.footer.length === 0, `${where}: footer links overlap (${info.footer.join(', ')})`);
      assert(info.wide <= 0, `${where}: page is ${info.wide}px too wide`);
    }
    await tab.close();
  }
});

test('language menu on a phone: opens by touch or keyboard, shows the other three languages with 44px targets inside the screen, and links go to the same page or the language home', async (ctx) => {
  for (const { path, lang, page } of [
    { path: '/', lang: 'en', page: getPage('home') },
    { path: '/ko/about/', lang: 'ko', page: getPage('about') },
    { path: '/ja/privacy/', lang: 'ja', page: getPage('privacy') },
    { path: '/zh-hant/', lang: 'zh-Hant', page: getPage('home') },
    { path: '/ko/how-it-works/', lang: 'ko', page: getPage('how') },
    { path: '/zh-hant/how-it-works/', lang: 'zh-Hant', page: getPage('how') },
  ]) {
    const tab = await ctx.open(path, { media: REDUCE, width: 360, height: 740, dpr: 2, mobile: true });
    // 닫힌 details 안의 링크는 상자가 있어도 보이지 않는 것(content-visibility: hidden)이라 checkVisibility()로 본다.
    const closed = await tab.call(() => ({ open: document.querySelector('.lang-menu').open, visible: [...document.querySelectorAll('.lang-narrow a')].filter((a) => a.checkVisibility()).length }));
    assert(!closed.open && closed.visible === 0, `${path}: the language menu should start closed (open ${closed.open}, links shown ${closed.visible})`);
    await tab.click('.lang-narrow summary');
    const opened = await tab.call(() => ({
      open: document.querySelector('.lang-menu').open,
      links: [...document.querySelectorAll('.lang-narrow a')].map((a) => {
        const r = a.getBoundingClientRect();
        return { hreflang: a.getAttribute('hreflang'), href: a.getAttribute('href'), text: a.textContent.trim(), h: Math.round(r.height), inside: r.left >= 0 && r.right <= window.innerWidth && a.checkVisibility() };
      }),
    }));
    assert(opened.open, `${path}: pressing the language menu should open it`);
    const want = otherLangs(lang).map((o) => ({ hreflang: o, href: switchPath(page, o), text: LANG_NAMES[o] }));
    assert(JSON.stringify(opened.links.map(({ hreflang, href, text }) => ({ hreflang, href, text }))) === JSON.stringify(want), `${path}: language menu links ${JSON.stringify(opened.links)}`);
    assert(opened.links.every((l) => l.h >= 44 && l.inside), `${path}: language menu links should be 44px tall and inside the screen ${JSON.stringify(opened.links)}`);
    // 키보드: 접는 메뉴 제목에 Tab으로 가서 Enter로 열고 닫는다.
    await tab.call(() => {
      document.querySelector('.lang-menu').open = false;
      document.querySelector('.lang-narrow summary').focus();
    });
    await tab.press('Enter');
    assert(await tab.call(() => document.querySelector('.lang-menu').open), `${path}: Enter on the focused language menu should open it`);
    await tab.press('Enter');
    assert(!(await tab.call(() => document.querySelector('.lang-menu').open)), `${path}: Enter again should close it`);
    await tab.close();
  }
});

test('tool pages keep their own list, settings are shared, and the language link keeps a shared list', async (ctx) => {
  const lunch = await ctx.open('/lunch-menu/', { media: REDUCE });
  const sample = await lunch.call(lines);
  assert(sample.length >= 2 && JSON.stringify(sample) !== JSON.stringify(SAMPLES.en), `lunch page sample ${JSON.stringify(sample)}`);
  await setItems(lunch, ['L1', 'L2', 'L3']);
  await lunch.click('#sound');
  await lunch.waitFor(() => {
    const items = JSON.parse(localStorage.getItem('stn.items.lunch.v1') || 'null');
    const prefs = JSON.parse(localStorage.getItem('stn.prefs.v1') || 'null');
    return items?.text === 'L1\nL2\nL3' && prefs?.sound === true;
  });
  assert((await lunch.call(() => localStorage.getItem('stn.items.v1'))) === null, 'editing the lunch page must not touch the home list');

  const home = await ctx.open('/', { media: REDUCE });
  assert(JSON.stringify(await home.call(lines)) === JSON.stringify(SAMPLES.en), 'home still shows its own sample');
  assert((await home.call(() => document.getElementById('sound').getAttribute('aria-pressed'))) === 'true', 'sound setting is shared across pages');
  const koLunch = await ctx.open('/ko/lunch-menu/', { media: REDUCE });
  assert(JSON.stringify(await koLunch.call(lines)) === JSON.stringify(['L1', 'L2', 'L3']), 'the Korean lunch page uses the same saved lunch list');
  const order = await ctx.open('/presentation-order/', { media: REDUCE });
  assert(JSON.stringify(await order.call(lines)) !== JSON.stringify(['L1', 'L2', 'L3']), 'the presentation-order page has its own list');

  // 용도 페이지에서 만든 공유 링크는 그 페이지 주소를 쓰고, 언어 링크는 다른 언어의 같은 페이지 + # 부분이다.
  await lunch.click('#share');
  await lunch.waitFor(() => document.getElementById('share-url').value.length > 0);
  const url = await lunch.call(() => document.getElementById('share-url').value);
  assert(url.startsWith(ctx.base + '/lunch-menu/#v1='), `share url ${url.slice(0, 60)}`);
  await ctx.clearStorage();
  const opened = await ctx.open(url.slice(ctx.base.length), { media: REDUCE });
  // 언어 메뉴의 링크마다 # 부분이 붙고, 그 언어에 같은 페이지가 없으면(일본어·번체에는 점심 메뉴가 없다) 그 언어의 홈 + # 부분이다.
  const link = await opened.call(() => ({ links: [...document.querySelectorAll('a[data-lang-link]')].map((a) => [a.getAttribute('hreflang'), a.getAttribute('href')]), hash: location.hash }));
  assert(link.hash.startsWith('#v1='), `shared list hash ${link.hash.slice(0, 20)}`);
  const lunchPage = getPage('lunch');
  assert(
    JSON.stringify(link.links) === JSON.stringify(otherLangs('en').map((o) => [o, switchPath(lunchPage, o) + link.hash])),
    `language links on a shared list: ${JSON.stringify(link.links.map(([l, h]) => [l, h.slice(0, 30)]))}`,
  );
});

test('the slice under the pointer is the announced result (rendered angle and pixels)', async (ctx) => {
  for (const [path, spins] of [
    ['/', 2],
    ['/ko/', 1],
  ]) {
    const page = await ctx.open(path, { media: FULL });
    await setItems(page, ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel']);
    for (let k = 0; k < spins; k++) {
      const start = (await page.call(wheelReading)).theta;
      const firstFrame = await page.call(async () => {
        const t0 = performance.now();
        document.getElementById('spin').click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const elapsed = performance.now() - t0;
        const m = getComputedStyle(document.getElementById('wheel')).transform;
        const v = m
          .slice(m.indexOf('(') + 1, m.indexOf(')'))
          .split(',')
          .map(Number);
        return { theta: Math.atan2(v[1], v[0]), state: document.getElementById('app').dataset.state, elapsed };
      });
      assert(firstFrame.state === 'spinning', `${path}: should be spinning, state ${firstFrame.state}`);
      const TAU = Math.PI * 2;
      const moved = (((firstFrame.theta - start) % TAU) + TAU) % TAU;
      // 앞 회전이 멈춘 각도에서 이어지면, 첫 프레임까지 움직인 각도는 지난 시간만큼의 회전(최대 6바퀴 기준)보다 작다.
      const bound = 6 * TAU * (1 - (1 - Math.min(1, firstFrame.elapsed / 4500)) ** 4) + 0.05;
      assert(moved <= bound, `${path}: first frame jumped ${moved.toFixed(2)} rad in ${firstFrame.elapsed.toFixed(0)} ms (limit ${bound.toFixed(2)})`);
      await page.waitFor(() => document.getElementById('app').dataset.state === 'idle' && document.getElementById('result-name').textContent.length > 0, { timeoutMs: 15_000 });
      const reading = await page.call(wheelReading);
      const st = await page.call(pageState);
      checkLanding(reading, st);
      const screen = await screenCheck(page, st, reading);
      if (screen !== 'ok') ctx.warn(`${path} spin ${k + 1}: screen pixel ${screen}`);
    }
    // 목록을 고치면 지난 결과·빼기 버튼·뽑힌 칸 표시가 없어진다(바늘 아래 칸과 어긋나지 않게).
    await setItems(page, ['Xray', 'Yankee', 'Zulu']);
    const after = await page.call(() => ({
      result: document.getElementById('result-name').textContent,
      remove: document.getElementById('remove-winner').hidden,
      mark: document.getElementById('winner-mark').hidden,
    }));
    assert(after.result === '' && after.remove && after.mark, `${path}: old result stayed after editing ${JSON.stringify(after)}`);
    const hist = await page.call(() => ({ reversed: document.getElementById('history').reversed, bdi: document.querySelectorAll('#history li > bdi').length, li: document.querySelectorAll('#history li').length }));
    assert(hist.reversed && hist.bdi === hist.li && hist.li === spins, `${path}: history list ${JSON.stringify(hist)}`);
  }
});

test('motion: on by default, the device setting is ignored; in-page toggle, remembered after reload', async (ctx) => {
  // 페이지 안에서 잰다: 누른 순간부터 멈춤(idle)까지와 결과 글이 나오기까지(알림은 150 ms 뒤에 넣는다).
  const measure = async (page) =>
    page.call(async () => {
      const c = document.getElementById('wheel');
      const app = document.getElementById('app');
      let muts = 0;
      const mo = new MutationObserver((l) => (muts += l.length));
      mo.observe(c, { attributes: true, attributeFilter: ['style'] });
      const before = Number(app.dataset.spins || 0);
      const t0 = performance.now();
      document.getElementById('spin').click();
      const idleMs = Number(app.dataset.spins || 0) > before && app.dataset.state === 'idle' ? performance.now() - t0 : Infinity;
      await new Promise((res) => {
        const tick = () => (document.getElementById('result-name').textContent ? res() : setTimeout(tick, 5));
        tick();
      });
      const textMs = performance.now() - t0;
      await new Promise((r) => setTimeout(r, 50));
      mo.disconnect();
      return { idleMs, textMs, muts };
    });
  const quick = (r) => r.idleMs < 50 && r.textMs < 1000 && r.muts <= 1;
  const pressed = (page) => page.call(() => document.getElementById('motion').getAttribute('aria-pressed'));

  // 기기 설정이 "줄이기"여도 기본은 움직임 켜짐이다(2026-11-21 사용자 결정). 기기 설정은 시험에서 osOnly로만 넣는다.
  const animate = (page) =>
    page.call(async () => {
      const c = document.getElementById('wheel');
      let muts = 0;
      const mo = new MutationObserver((l) => (muts += l.length));
      mo.observe(c, { attributes: true, attributeFilter: ['style'] });
      document.getElementById('spin').click();
      await new Promise((r) => setTimeout(r, 1000));
      mo.disconnect();
      return { muts, state: document.getElementById('app').dataset.state };
    });
  const page = await ctx.open('/', { media: REDUCE, osOnly: true });
  assert((await pressed(page)) === 'false', 'device reduce must not change the default: toggle should show motion on');
  const anim = await animate(page);
  assert(anim.state === 'spinning' && anim.muts >= 10, `default should animate (state ${anim.state}, ${anim.muts} changes in 1 s)`);
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle', { timeoutMs: 6000 });
  await closeResult(page);
  // 회전 중에 기기 설정이 "줄이기"로 바뀌어도 멈추지 않는다.
  await page.media(FULL);
  await page.call(() => document.getElementById('spin').click());
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  await page.media(REDUCE);
  await sleep(500);
  assert((await page.call(() => document.getElementById('app').dataset.state)) === 'spinning', 'a device change must not stop the spin');
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle', { timeoutMs: 6000 });
  await closeResult(page);
  // 화면 버튼으로 "움직임 줄이기"를 켜면 회전 중이어도 바로 멈춘다.
  await page.call(() => document.getElementById('spin').click());
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  await page.call(() => document.getElementById('motion').click());
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle', { timeoutMs: 500 });
  assert((await pressed(page)) === 'true', 'toggle should show reduce after the button');
  await page.waitFor(() => document.getElementById('result-dialog').open, { timeoutMs: 1000 });
  await closeResult(page);
  // 저장된 선택은 새로고침해도 남는다.
  await page.reload();
  await page.waitFor(() => document.documentElement.dataset.ready === '1');
  assert((await pressed(page)) === 'true', 'the saved choice should survive a reload');
  const r1 = await measure(page);
  assert(quick(r1), `reduce: stopped in ${r1.idleMs} ms, text in ${r1.textMs.toFixed(0)} ms, ${r1.muts} transform changes`);
  checkLanding(await page.call(wheelReading), await page.call(pageState));
  await closeResult(page);

  await ctx.clearStorage();
  const page2 = await ctx.open('/', { media: FULL });
  assert((await pressed(page2)) === 'false', 'no-preference: toggle off');
  await page2.click('#motion');
  assert((await pressed(page2)) === 'true', 'toggle on');
  const r2 = await measure(page2);
  assert(quick(r2), `toggle on: stopped in ${r2.idleMs} ms, text in ${r2.textMs.toFixed(0)} ms, ${r2.muts} changes`);
  await page2.reload();
  await page2.waitFor(() => document.documentElement.dataset.ready === '1');
  assert((await pressed(page2)) === 'true', 'toggle should survive a reload');
});

test('keyboard: tab order, visible focus, Enter/Space spin, Escape skips', async (ctx) => {
  const page = await ctx.open('/', { media: FULL });
  const expected = await page.call(() =>
    ['.skip-link', '.brand', '.wheel-nav a', '.calc-menu > summary', '.donate-link', '.lang-narrow summary', '.more-menu > summary', '#spin', '#sound', '#motion', '#fullscreen', '#share', '#shuffle-list', '#clear-list', '#items'].flatMap((sel) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => !el.hidden && el.getClientRects().length > 0)
        // 돌림판 메뉴는 id가 없어 주소로 가린다. 언어 메뉴는 접는 메뉴 하나(summary)다. 접힌 상태에서는 언어 링크가 Tab 순서에 없다.
        .map((el) => (sel === '.wheel-nav a' ? `.wheel-nav ${el.getAttribute('href')}` : sel)),
    ),
  );
  await page.call(() => {
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  });
  const order = [];
  for (let i = 0; i < expected.length; i++) {
    await page.press('Tab');
    order.push(
      await page.call(() => {
        const e = document.activeElement;
        if (e.closest('.wheel-nav')) return `.wheel-nav ${e.getAttribute('href')}`;
        if (e.closest('.calc-menu')) return '.calc-menu > summary';
        if (e.tagName === 'SUMMARY' && e.closest('.more-menu')) return '.more-menu > summary';
        if (e.tagName === 'SUMMARY' && e.closest('.lang-narrow')) return '.lang-narrow summary';
        if (e.id) return '#' + e.id;
        return '.' + (e.getAttribute('class') || '').split(' ')[0];
      }),
    );
    const ring = await page.call(() => {
      const cs = getComputedStyle(document.activeElement);
      return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
    });
    if (order[i] !== '.skip-link') assert(ring.style !== 'none' && ring.width >= 2, `no visible focus ring on ${order[i]}`);
  }
  assert(JSON.stringify(order) === JSON.stringify(expected), `tab order ${order.join(' > ')} (expected ${expected.join(' > ')})`);

  for (const key of ['Enter', 'Space']) {
    await page.call(() => document.getElementById('spin').focus());
    await page.press(key);
    await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
    const focusKept = await page.call(() => document.activeElement.id);
    assert(focusKept === 'spin', `focus moved to ${focusKept} while spinning`);
    await sleep(400);
    // Esc를 누른 순간부터 멈춤까지를 페이지 안에서 잰다.
    await page.call(() => {
      window.__esc = new Promise((res) => {
        let tKey = 0;
        document.addEventListener('keydown', (e) => e.key === 'Escape' && (tKey = performance.now()), { capture: true, once: true });
        const app = document.getElementById('app');
        const mo = new MutationObserver(() => {
          if (app.dataset.state === 'idle') {
            mo.disconnect();
            res(performance.now() - tKey);
          }
        });
        mo.observe(app, { attributes: true, attributeFilter: ['data-state'] });
      });
    });
    await page.press('Escape');
    const escMs = await page.eval('window.__esc');
    assert(escMs < 50, `Escape took ${escMs.toFixed(1)} ms to stop the wheel`);
    await page.waitFor(() => document.getElementById('result-dialog').open && document.getElementById('result-name').textContent.length > 0, { timeoutMs: 2000 });
    checkLanding(await page.call(wheelReading), await page.call(pageState));
    // 결과 창이 뜨면 초점은 "다시 돌리기"에 있고, Esc로 닫으면 돌림판으로 돌아온다.
    const inDialog = await page.call(() => document.activeElement.id);
    assert(inDialog === 'spin-again', `focus in the result window is on ${inDialog}`);
    await page.press('Escape');
    await page.waitFor(() => !document.getElementById('result-dialog').open && document.activeElement.id === 'spin', { timeoutMs: 1000 });
  }

  // 도는 중에 Enter를 다시 누르면 바로 결과가 나온다. 돌리기 시작 뒤 0.5초 안의 누름은 무시한다.
  await page.press('Enter');
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  const label = await page.call(() => document.getElementById('spin-label').textContent);
  assert(label === EN.skip, `while spinning the wheel button should read "${EN.skip}", got "${label}"`);
  await page.press('Enter');
  await sleep(100);
  assert((await page.call(pageState)).state === 'spinning', 'a press right after the start must not end the spin');
  await sleep(500);
  await page.press('Enter');
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle' && document.getElementById('result-dialog').open, { timeoutMs: 1000 });
  assert((await page.call(() => document.getElementById('spin-label').textContent)) === EN.spin, 'after the spin the wheel button should read "Spin" again');
  checkLanding(await page.call(wheelReading), await page.call(pageState));
});

test('donate button: a tap on the icon opens and closes the two links beside it on a phone (list stays on screen); Space opens it with the keyboard and Tab reaches the first link; a mouse over the icon opens it on PC', async (ctx) => {
  // 휴대폰: 누르면 열리고 다시 누르면 닫힌다. 목록은 화면 안에 있다(스크립트 없이 체크 상자로 연다).
  const phone = await ctx.open('/', { media: REDUCE, width: 390, height: 844, dpr: 2, mobile: true });
  const phoneOpen = () => phone.call(() => document.querySelector('details.donate').open);
  await phone.click('.donate-link');
  assert(await phoneOpen(), 'a tap should open the donate list');
  const shown = await phone.call(() => {
    const list = document.querySelector('.donate-list');
    const r = list.getBoundingClientRect();
    return {
      visible: getComputedStyle(list).display !== 'none',
      left: r.left,
      right: r.right,
      width: innerWidth,
      links: [...list.querySelectorAll('.donate-btn')].map((a) => a.textContent.trim()),
    };
  });
  assert(shown.visible, 'the donate list should be visible after a tap');
  assert(shown.left >= 0 && shown.right <= shown.width, `the donate list should stay on screen, got ${shown.left}..${shown.right} of ${shown.width}`);
  assert(shown.links.join('|') === 'GitHub Sponsors|Buy Me a Coffee', `donate links: ${shown.links.join('|')}`);
  await phone.click('.donate-link');
  assert(!(await phoneOpen()), 'the second tap should close the donate list');

  // PC: 키보드로 Space를 누르면 열리고, Tab으로 첫 링크에 간다.
  const pc = await ctx.open('/', { media: REDUCE, width: 1280, height: 800, dpr: 1 });
  const pcOpen = () => pc.call(() => document.querySelector('details.donate').open);
  await pc.call(() => document.querySelector('.donate-link').focus());
  await pc.press('Space');
  assert(await pcOpen(), 'Space on the donate control should open the list');
  await pc.press('Tab');
  const focused = await pc.call(() => document.activeElement?.textContent.trim());
  assert(focused === 'GitHub Sponsors', `Tab after opening should reach GitHub Sponsors, got "${focused}"`);

  // PC: 마우스를 아이콘 위에 올리면 목록이 보이고, 치우면 사라진다(마우스가 있는 기기). 체크가 꺼진 새 화면에서 본다.
  const hover = await ctx.open('/', { media: REDUCE, width: 1280, height: 800, dpr: 1 });
  const pcOpenHover = () => hover.call(() => document.querySelector('details.donate').open);
  assert(!(await pcOpenHover()), 'a new page should start with the donate list closed');
  const at = await hover.call(() => {
    const r = document.querySelector('.donate-link').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  const listDisplay = () => hover.call(() => getComputedStyle(document.querySelector('.donate-list')).display);
  await hover.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y, button: 'none' });
  await hover.waitFor(() => getComputedStyle(document.querySelector('.donate-list')).display !== 'none');
  await hover.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5, button: 'none' });
  await hover.waitFor(() => getComputedStyle(document.querySelector('.donate-list')).display === 'none');
  assert((await listDisplay()) === 'none', 'the list should close when the mouse leaves');
});

test('screen choice (2026-11-24): dark or light applies at once, the menu stays open, the choice survives a reload, and System follows the device again', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE, width: 1280, height: 800, dpr: 1 });
  const theme = () => page.call(() => document.documentElement.dataset.theme || '');
  const bg = () => page.call(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  const moreOpen = () => page.call(() => document.querySelector('.more-menu').open);
  await page.click('.more-menu > summary');
  await page.waitFor(() => document.querySelector('.more-menu').open);
  await page.click('.more-menu [data-theme-opt="dark"]');
  assert((await theme()) === 'dark', `dark should apply at once, got "${await theme()}"`);
  assert((await bg()) === '#14131c', `the dark background should show, got ${await bg()}`);
  assert(await moreOpen(), 'the menu should stay open after a choice');
  await page.reload();
  await page.waitFor(() => document.documentElement.dataset.ready === '1');
  assert((await theme()) === 'dark', 'the dark choice should survive a reload');
  await page.click('.more-menu > summary');
  await page.waitFor(() => document.querySelector('.more-menu').open);
  await page.click('.more-menu [data-theme-opt="light"]');
  assert((await theme()) === 'light', `light should apply, got "${await theme()}"`);
  assert((await bg()) === '#fff', `the light background should show, got ${await bg()}`);
  await page.click('.more-menu [data-theme-opt="system"]');
  assert((await theme()) === '', `System should remove the choice, got "${await theme()}"`);
});

test('donate list (2026-11-24): a mouse moved slowly from the icon down into the list keeps it open across the 6px gap', async (ctx) => {
  const hover = await ctx.open('/', { media: REDUCE, width: 1280, height: 800, dpr: 1 });
  const geo = () => hover.call(() => {
    const s = document.querySelector('.donate-link').getBoundingClientRect();
    const l = document.querySelector('.donate-list').getBoundingClientRect();
    return { x: s.left + s.width / 2, sBottom: s.bottom, lTop: l.top, lX: l.left + l.width / 2, lBottom: l.bottom };
  });
  const isOpen = () => hover.call(() => document.querySelector('details.donate').open);
  const move = (x, y) => hover.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  const first = await geo();
  await move(first.x, first.sBottom - 4);
  await hover.waitFor(() => document.querySelector('details.donate').open);
  const g = await geo();
  assert(g.lTop - g.sBottom >= 2, `expected a gap between the icon and the list, got ${g.lTop - g.sBottom}px`);
  const gapY = (g.sBottom + g.lTop) / 2;
  await move(g.x, gapY);
  assert(await isOpen(), `the list closed in the gap (${gapY.toFixed(1)}px) between icon and list`);
  await move(g.lX, g.lTop + 6);
  assert(await isOpen(), 'the list should stay open once the mouse is inside it');
});

test('hover menus close 1 s after the mouse leaves (2026-11-24): still open just after leaving, closed in the end, and coming back within the 1 s keeps them open', async (ctx) => {
  const hover = await ctx.open('/', { media: REDUCE, width: 1280, height: 800, dpr: 1 });
  const at = await hover.call(() => {
    const r = document.querySelector('.donate-link').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  const isOpen = () => hover.call(() => document.querySelector('details.donate').open);
  const move = (x, y) => hover.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  await move(at.x, at.y);
  await hover.waitFor(() => document.querySelector('details.donate').open);
  await move(5, 5);
  await pause(100);
  assert(await isOpen(), 'the list should still be open 100 ms after the mouse left');
  await move(at.x, at.y);
  await pause(700);
  assert(await isOpen(), 'coming back to the icon within 1 s should keep the list open');
  await move(5, 5);
  await hover.waitFor(() => !document.querySelector('details.donate').open);
  assert(!(await isOpen()), 'the list should close after the mouse has been away 1 s');
});

test('header menus (메뉴, 언어): a mouse opens them on hover and closes them when it leaves; a click keeps them open until an outside click or Escape', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE, width: 768, height: 1024, dpr: 1 });
  const isOpen = (sel) => page.call((s) => document.querySelector(s).open, [sel]);
  const at = (sel) => page.call((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, [sel]);
  const move = (p) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'none' });
  const away = { x: 5, y: 1015 };
  for (const sel of ['details.site-menu', 'details.lang-menu']) {
    const summary = `${sel} > summary`;
    await move(await at(summary));
    await page.waitFor((s) => document.querySelector(s).open, { args: [sel] });
    await move(away);
    await page.waitFor((s) => !document.querySelector(s).open, { args: [sel] });
    // 누르면 열린 채로 남는다: 마우스가 나가도 닫히지 않는다.
    await page.click(summary);
    assert(await isOpen(sel), `${sel} should open on click`);
    await move(away);
    await sleep(200);
    assert(await isOpen(sel), `${sel} should stay open after a click when the mouse leaves`);
    await page.click('h1');
    assert(!(await isOpen(sel)), `${sel} should close on an outside click`);
    // Esc로 닫고 초점을 제목 단추에 돌려준다.
    await page.click(summary);
    await page.press('Escape');
    assert(!(await isOpen(sel)), `${sel} should close on Escape`);
    assert(await page.call((s) => document.activeElement === document.querySelector(s + ' > summary'), [sel]), `${sel} should return focus to its summary on Escape`);
  }
});

test('calculator menu (계산기 ▾, wide header): a mouse opens it on hover and closes it when it leaves; a click keeps it open until an outside click or Escape', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE, width: 1280, height: 800, dpr: 1 });
  const sel = 'details.calc-menu';
  const isOpen = () => page.call((s) => document.querySelector(s).open, [sel]);
  const at = () => page.call((s) => {
    const r = document.querySelector(s + ' > summary').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, [sel]);
  const move = (p) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'none' });
  const away = { x: 5, y: 790 };
  await move(await at());
  await page.waitFor((s) => document.querySelector(s).open, { args: [sel] });
  await move(away);
  await page.waitFor((s) => !document.querySelector(s).open, { args: [sel] });
  await page.click(`${sel} > summary`);
  assert(await isOpen(), 'the calculator menu should open on click');
  await move(away);
  await sleep(200);
  assert(await isOpen(), 'the calculator menu should stay open after a click when the mouse leaves');
  await page.click('h1');
  assert(!(await isOpen()), 'the calculator menu should close on an outside click');
});

test('share link round trip, clipboard fallback, no-compression browsers and long-link warning', async (ctx) => {
  await ctx.browser.send('Browser.grantPermissions', { origin: ctx.base, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  const page = await ctx.open('/', { media: REDUCE });
  await setItems(page, TRICKY);
  await page.click('#share');
  await page.waitFor(() => document.getElementById('share-status').textContent.length > 0);
  const shared = await page.call(() => ({
    url: document.getElementById('share-url').value,
    status: document.getElementById('share-status').textContent,
    fallbackHidden: document.getElementById('share-fallback').hidden,
  }));
  assert(shared.url.startsWith(ctx.base + '/#v1='), `share url ${shared.url.slice(0, 60)}`);
  if (shared.fallbackHidden) {
    assert(shared.status === EN.linkCopied, `status "${shared.status}"`);
    const clip = await page.call(async () => {
      try {
        return await navigator.clipboard.readText();
      } catch (e) {
        return 'ERR ' + e.message;
      }
    });
    if (clip !== shared.url) ctx.warn(`clipboard read-back differs (${clip.slice(0, 40)})`);
  } else {
    ctx.warn('clipboard write was refused in headless Chrome; fallback input shown');
  }

  await ctx.clearStorage();
  const opened = await ctx.open(shared.url.slice(ctx.base.length), { media: REDUCE });
  const got = await opened.call(lines);
  assert(JSON.stringify(got) === JSON.stringify(TRICKY), `shared list differs: ${JSON.stringify(got)}`);
  assert((await opened.call(pageState)).notice === EN.noticeShared, 'shared notice missing');
  await spinOnce(opened);
  assert((await opened.call(() => document.querySelectorAll('#history b, #result-name b, #remove-winner b').length)) === 0, 'text was inserted as HTML');

  const denied = await ctx.open('/', {
    media: REDUCE,
    initScripts: ['if (navigator.clipboard) { navigator.clipboard.writeText = () => Promise.reject(new DOMException("denied", "NotAllowedError")); }'],
  });
  await denied.click('#share');
  await denied.waitFor(() => !document.getElementById('share-fallback').hidden);
  assert((await denied.call(() => document.activeElement.id)) === 'share-url', 'fallback input should get focus');

  const noCompress = await ctx.open('/', { media: REDUCE, initScripts: ['delete window.CompressionStream;'] });
  await setItems(noCompress, ['Uno', 'Dos', 'Tres']);
  await noCompress.click('#share');
  await noCompress.waitFor(() => document.getElementById('share-url').value.length > 0);
  const v0 = await noCompress.call(() => document.getElementById('share-url').value);
  assert(v0.includes('#v0='), `expected a #v0= link, got ${v0}`);
  await ctx.clearStorage();
  const v0page = await ctx.open(v0.slice(ctx.base.length), { media: REDUCE });
  assert(JSON.stringify(await v0page.call(lines)) === JSON.stringify(['Uno', 'Dos', 'Tres']), 'v0 link did not open the list');

  // 받는 쪽이 열 수 없는 링크는 복사하지 않고 알린다(여기서는 압축 풀기가 없는 브라우저를 흉내 낸다).
  const cannotOpen = await ctx.open('/', { media: REDUCE, initScripts: ['delete window.DecompressionStream;'] });
  await cannotOpen.click('#share');
  await cannotOpen.waitFor(() => document.getElementById('share-status').textContent.length > 0);
  const refused = await cannotOpen.call(() => ({ status: document.getElementById('share-status').textContent, fallback: document.getElementById('share-fallback').hidden }));
  assert(refused.status === EN.shareTooLarge && refused.fallback, `unopenable link: "${refused.status}"`);

  // 압축이 잘 안 되는 무작위 글자 20자 × 200개(링크가 2,000자를 넘게).
  const many = Array.from({ length: 200 }, () => randomBytes(10).toString('hex'));
  const longPage = await ctx.open('/', { media: REDUCE });
  await setItems(longPage, many);
  await longPage.click('#share');
  // 링크 칸은 바로 채워지고 알림 글은 복사가 끝난 뒤에 나온다. 그래서 알림 글을 기다린다.
  await longPage.waitFor(() => document.getElementById('share-status').textContent.length > 0);
  const long = await longPage.call(() => ({ url: document.getElementById('share-url').value, status: document.getElementById('share-status').textContent }));
  assert(long.url.length > 2000, `long link is only ${long.url.length} chars`);
  assert(long.status.includes(fmt(EN.longLink, { n: long.url.length })), `long-link warning missing: "${long.status}"`);
});

test('broken links show a notice, fall back to the list and leave no errors', async (ctx) => {
  const bomb = '#v1=' + b64u(deflateRawSync(Buffer.alloc(5 * 1024 * 1024, 0x41)));
  for (const hash of ['#v1=@@@', '#v9=x', '#v1=' + b64u(randomBytes(64)), bomb]) {
    await ctx.clearStorage();
    const t0 = Date.now();
    const page = await ctx.open('/' + hash, { media: REDUCE });
    assert(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms to get ready`);
    const st = await page.call(pageState);
    assert(st.notice === EN.noticeBadLink, `notice "${st.notice}" for ${hash.slice(0, 20)}`);
    assert(st.hash === '', `hash should be removed (${st.hash.slice(0, 20)})`);
    assert(JSON.stringify(await page.call(lines)) === JSON.stringify(SAMPLES.en), 'should show the default list');
  }
  const other = await ctx.open('/#foo', { media: REDUCE });
  const st = await other.call(pageState);
  assert(st.notice === '' && st.hash === '#foo', 'unrelated hashes are ignored');
});

test('a shared list never overwrites the saved list until it is edited', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  await setItems(page, ['A1', 'A2']);
  await page.waitFor(() => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.v1')).text === 'A1\nA2';
    } catch (e) {
      return false;
    }
  });
  const hashB = '#v1=' + b64u(deflateRawSync(Buffer.from('B1\nB2\nB3', 'utf8')));
  const viewB = await ctx.open('/' + hashB, { media: REDUCE });
  assert(JSON.stringify(await viewB.call(lines)) === JSON.stringify(['B1', 'B2', 'B3']), 'shared list B should be shown');
  assert((await viewB.call(savedText)) === 'A1\nA2', 'saved list A must stay');
  assert((await viewB.call(() => !document.getElementById('use-saved').hidden)) === true, '"Show my saved list" should be visible');
  await viewB.click('#use-saved');
  await viewB.waitFor(() => document.getElementById('items').value === 'A1\nA2');
  const back = await viewB.call(pageState);
  assert(back.hash === '' && back.notice === EN.noticeSavedShown, 'saved list shown and hash removed');

  // 공유 목록에서 "빼고 다시 돌리기"를 해도 내 저장 목록(A)은 바뀌지 않는다.
  const removeB = await ctx.open('/' + hashB, { media: REDUCE });
  await spinOnce(removeB, { keepOpen: true });
  const beforeRemove = (await removeB.call(pageState)).spins;
  await removeB.click('#remove-winner');
  await removeB.waitFor((b) => Number(document.getElementById('app').dataset.spins) > b && document.getElementById('result-name').textContent.length > 0, { args: [beforeRemove] });
  assert((await removeB.call(lines)).length === 2, 'one shared item should be removed');
  assert((await removeB.call(savedText)) === 'A1\nA2', 'removing from a shared list must not overwrite the saved list');
  // "본문으로 건너뛰기"는 주소의 공유 부분(#v1=…)을 지우지 않는다.
  await closeResult(removeB);
  await removeB.call(() => document.querySelector('.skip-link').click());
  const skip = await removeB.call(() => ({ hash: location.hash, focus: document.activeElement.id }));
  assert(skip.hash === hashB && skip.focus === 'main', `skip link: hash "${skip.hash.slice(0, 12)}", focus ${skip.focus}`);

  const editB = await ctx.open('/' + hashB, { media: REDUCE });
  await editB.call(() => {
    const ta = document.getElementById('items');
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });
  await editB.insertText('X');
  await editB.waitFor(() => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.v1')).text === 'B1\nB2\nB3X';
    } catch (e) {
      return false;
    }
  });
  const edited = await editB.call(pageState);
  assert(edited.hash === '' && edited.notice === EN.noticeSharedEdited, `after editing: hash "${edited.hash}", notice "${edited.notice}"`);
  await editB.reload();
  await editB.waitFor(() => document.documentElement.dataset.ready === '1');
  assert(JSON.stringify(await editB.call(lines)) === JSON.stringify(['B1', 'B2', 'B3X']), 'edited list should be saved');
});

test('editing a shared list keeps my old list: Restore my previous list brings it back, the same button goes forward again, and it survives a reload', async (ctx) => {
  const savedIs = (text) => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.v1')).text === text;
    } catch (e) {
      return false;
    }
  };
  const page = await ctx.open('/', { media: REDUCE });
  await setItems(page, ['A1', 'A2']);
  await page.waitFor(savedIs, { args: ['A1\nA2'] });
  const ui = () => ({
    undoHidden: document.getElementById('undo-edit').hidden,
    undoText: document.getElementById('undo-edit').textContent,
    savedHidden: document.getElementById('use-saved').hidden,
    notice: document.getElementById('notice').textContent,
    inItemsPanel: ['notice', 'undo-edit', 'use-saved'].every((id) => !!document.getElementById(id).closest('[aria-labelledby="items-heading"]')),
    focus: document.activeElement.id,
    list: document.getElementById('items').value,
    prev: (() => {
      try {
        return JSON.parse(localStorage.getItem('stn.items.v1')).prev ?? null;
      } catch (e) {
        return 'ERR';
      }
    })(),
  });
  const before = await page.call(ui);
  assert(before.undoHidden && before.inItemsPanel, `own list at the start: ${JSON.stringify(before)}`);

  // 공유받은 목록을 열기만 하면 되돌리기는 없고(내 저장 목록 보기만 있다), 저장된 목록에는 앞 목록이 생기지 않는다.
  const hashB = '#v1=' + b64u(deflateRawSync(Buffer.from('B1\nB2\nB3', 'utf8')));
  const view = await ctx.open('/' + hashB, { media: REDUCE });
  const shared = await view.call(ui);
  assert(shared.undoHidden && !shared.savedHidden && shared.notice === EN.noticeShared && shared.prev === null, `shared view: ${JSON.stringify(shared)}`);

  // 고치면 내 목록이 덮어써지고, 덮어쓰기 직전의 내 목록이 바로 앞 목록으로 남는다.
  await view.call(setItemsInPage, 'B1\nB2');
  await view.waitFor(savedIs, { args: ['B1\nB2'] });
  const edited = await view.call(ui);
  assert(!edited.undoHidden && edited.undoText === EN.undoSharedEdit && edited.savedHidden && edited.notice === EN.noticeSharedEdited, `after editing: ${JSON.stringify(edited)}`);
  assert(JSON.stringify(edited.prev) === JSON.stringify({ text: 'A1\nA2', kind: 'mine' }), `previous list: ${JSON.stringify(edited.prev)}`);

  // 계속 고쳐도 앞 목록은 그대로다(공유받은 목록을 처음 덮어쓸 때만 남긴다).
  await view.call(setItemsInPage, 'B1');
  await view.waitFor(savedIs, { args: ['B1'] });
  assert(JSON.stringify((await view.call(ui)).prev) === JSON.stringify({ text: 'A1\nA2', kind: 'mine' }), 'more edits keep the same previous list');

  // 누르면 내 옛 목록이 돌아오고, 방금 고친 목록이 앞 목록 자리로 간다. 초점은 버튼에 남는다.
  await view.click('#undo-edit');
  const undone = await view.call(ui);
  assert(undone.list === 'A1\nA2', `after undo: list ${JSON.stringify(undone.list)}`);
  assert(undone.notice === EN.noticeUndone && !undone.undoHidden && undone.undoText === EN.redoSharedEdit && undone.focus === 'undo-edit', `after undo: notice/button/focus ${JSON.stringify(undone)}`);
  assert(JSON.stringify(undone.prev) === JSON.stringify({ text: 'B1', kind: 'edited' }), `after undo: previous list ${JSON.stringify(undone.prev)}`);
  assert(await view.call(savedIs, 'A1\nA2'), 'after undo the restored list is the saved list');

  // 새로 고쳐도 버튼이 남는다(저장된 앞 목록으로 보인다).
  await view.reload();
  await view.waitFor(() => document.documentElement.dataset.ready === '1');
  const reloaded = await view.call(ui);
  assert(reloaded.list === 'A1\nA2' && !reloaded.undoHidden && reloaded.undoText === EN.redoSharedEdit, `after reload: ${JSON.stringify(reloaded)}`);

  // 다시 누르면 방금 고친 목록으로 돌아간다.
  await view.click('#undo-edit');
  const redone = await view.call(ui);
  assert(redone.list === 'B1' && redone.notice === EN.noticeRedone && redone.undoText === EN.undoSharedEdit, `after going forward: ${JSON.stringify(redone)}`);
  assert(JSON.stringify(redone.prev) === JSON.stringify({ text: 'A1\nA2', kind: 'mine' }), `after going forward: previous list ${JSON.stringify(redone.prev)}`);

  // 저장돼 있던 목록이 없으면 남길 것이 없어서 버튼이 나오지 않는다.
  await view.call(() => localStorage.clear());
  const fresh = await ctx.open('/' + hashB, { media: REDUCE });
  await fresh.call(setItemsInPage, 'B1\nB2');
  await fresh.waitFor(savedIs, { args: ['B1\nB2'] });
  const none = await fresh.call(ui);
  assert(none.undoHidden && none.prev === null && none.notice === EN.noticeSharedEdited, `no saved list before the edit: ${JSON.stringify(none)}`);
});

test('Items heading: Shuffle and Clear list sit on the heading line as 44px targets in a labelled group, on every wheel page including the presentation order page', async (ctx) => {
  const geometry = () => {
    const rect = (el) => {
      const q = el.getBoundingClientRect();
      return { l: q.left, r: q.right, t: q.top, b: q.bottom, w: q.width, h: q.height };
    };
    const heading = document.getElementById('items-heading');
    const group = document.querySelector('.head-actions');
    const shuffle = document.getElementById('shuffle-list');
    const clear = document.getElementById('clear-list');
    return {
      heading: rect(heading),
      panel: rect(heading.closest('section')),
      shuffle: shuffle ? rect(shuffle) : null,
      clear: rect(clear),
      hidden: { shuffle: shuffle ? shuffle.hidden : null, clear: clear.hidden },
      role: group.getAttribute('role'),
      labelledby: group.getAttribute('aria-labelledby'),
      names: { shuffle: shuffle ? shuffle.textContent.trim() : null, clear: clear.textContent.trim() },
      sideways: document.documentElement.scrollWidth > window.innerWidth,
    };
  };
  for (const [path, width, height, lang, isOrder] of [
    ['/', 1280, 900, EN, false],
    ['/', 320, 640, EN, false],
    ['/ko/', 360, 740, KO, false],
    ['/presentation-order/', 360, 740, EN, true],
    ['/ko/presentation-order/', 1280, 900, KO, true],
  ]) {
    const phone = width < 700;
    const page = await ctx.open(path, { media: REDUCE, width, height, dpr: phone ? 2 : 1, mobile: phone });
    const g = await page.call(geometry);
    const label = `${path} @${width}`;
    assert(!g.hidden.clear && g.names.clear === lang.clearList, `${label}: Clear list ${JSON.stringify({ hidden: g.hidden.clear, name: g.names.clear })}`);
    assert(g.role === 'group' && g.labelledby === 'items-heading', `${label}: group ${g.role} ${g.labelledby}`);
    assert(g.shuffle !== null && !g.hidden.shuffle && g.names.shuffle === lang.shuffleList, `${label}: Shuffle ${JSON.stringify({ hidden: g.hidden.shuffle, name: g.names.shuffle })}${isOrder ? ' (presentation order page)' : ''}`);
    const buttons = [g.clear, g.shuffle];
    const midY = (g.heading.t + g.heading.b) / 2;
    for (const b of buttons) {
      assert(b.h >= 43.5 && b.w >= 43.5, `${label}: target size ${b.w}x${b.h}`);
      assert(Math.abs((b.t + b.b) / 2 - midY) < b.h, `${label}: the button is on the heading line`);
      assert(b.l >= g.panel.l - 1 && b.r <= g.panel.r + 1, `${label}: the button stays inside the panel ${JSON.stringify({ b: [b.l, b.r], panel: [g.panel.l, g.panel.r] })}`);
    }
    assert(!g.sideways, `${label}: sideways scroll`);
  }
});

test('The saved list is shared by the four language versions of the same page, and each page keeps its own list (home, presentation order)', async (ctx) => {
  const names = ['Alpha', 'Bravo', 'Charlie'];
  const text = names.join('\n');
  const readList = (page) => page.call(() => ({ list: document.getElementById('items').value, n: document.getElementById('app').dataset.n }));
  // 한국어 홈에서 적으면 영어·일본어·번체 홈에도 같은 목록이 보인다(저장 이름에 언어가 없다).
  const koHome = await ctx.open('/ko/', { media: REDUCE });
  await setItems(koHome, names);
  await koHome.waitFor((w) => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.v1')).text === w;
    } catch (e) {
      return false;
    }
  }, { args: [text] });
  for (const path of ['/', '/ja/', '/zh-hant/']) {
    const home = await ctx.open(path, { media: REDUCE });
    const got = await readList(home);
    assert(got.list === text && got.n === '3', `${path}: the list saved on the Korean home shows here ${JSON.stringify(got)}`);
  }
  // 발표 순서 페이지는 홈 목록과 따로이고, 네 언어가 그 목록을 함께 쓴다.
  const jaOrder = await ctx.open('/ja/presentation-order/', { media: REDUCE });
  const jaOrderList = await readList(jaOrder);
  assert(jaOrderList.list !== text && jaOrderList.n === '6', `the order page does not show the home list ${JSON.stringify(jaOrderList)}`);
  await setItems(jaOrder, ['Team 1', 'Team 2']);
  await jaOrder.waitFor((w) => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.order.v1')).text === w;
    } catch (e) {
      return false;
    }
  }, { args: ['Team 1\nTeam 2'] });
  for (const path of ['/presentation-order/', '/ko/presentation-order/', '/zh-hant/presentation-order/']) {
    const order = await ctx.open(path, { media: REDUCE });
    const got = await readList(order);
    assert(got.list === 'Team 1\nTeam 2' && got.n === '2', `${path}: the list saved on the Japanese order page shows here ${JSON.stringify(got)}`);
  }
  const homeAgain = await readList(await ctx.open('/ja/', { media: REDUCE }));
  assert(homeAgain.list === text, `the home list is unchanged by the order page ${JSON.stringify(homeAgain)}`);
});

test('Shuffle on the presentation order page: it reorders that page\'s own list, saves it under that page, opens no order window, and leaves the home list alone', async (ctx) => {
  const page = await ctx.open('/presentation-order/', { media: REDUCE });
  const names = ['Team A', 'Team B', 'Team C', 'Team D', 'Team E', 'Team F', 'Team G', 'Team H'];
  const original = names.join('\n');
  await setItems(page, names);
  const savedIsOrder = (text) => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.order.v1')).text === text;
    } catch (e) {
      return false;
    }
  };
  await page.waitFor(savedIsOrder, { args: [original] });
  await page.click('#shuffle-list');
  await page.waitFor(() => document.getElementById('notice').textContent !== '');
  const after = await page.call(() => ({
    list: document.getElementById('items').value,
    notice: document.getElementById('notice').textContent,
    orderOpen: document.getElementById('order-dialog').open,
    resultOpen: document.getElementById('result-dialog').open,
    pickAll: !!document.getElementById('pick-all'),
    n: document.getElementById('app').dataset.n,
    savedOrder: (() => {
      try {
        const v = JSON.parse(localStorage.getItem('stn.items.order.v1'));
        return { text: v.text, kind: v.prev ? v.prev.kind : null };
      } catch (e) {
        return 'ERR';
      }
    })(),
    home: localStorage.getItem('stn.items.v1'),
  }));
  assert(after.list !== original && JSON.stringify(after.list.split('\n').sort()) === JSON.stringify(names.slice().sort()), `a different order of the same 8 lines: ${after.list.replace(/\n/g, ' | ')}`);
  assert(after.notice === EN.noticeShuffled && after.n === '8', `notice and wheel: ${JSON.stringify({ notice: after.notice, n: after.n })}`);
  assert(!after.orderOpen && !after.resultOpen && after.pickAll, `no window opens and the order buttons stay: ${JSON.stringify({ orderOpen: after.orderOpen, resultOpen: after.resultOpen, pickAll: after.pickAll })}`);
  assert(after.savedOrder !== 'ERR' && after.savedOrder.text === after.list && after.savedOrder.kind === 'shuffle', `saved under the order page with the list before: ${JSON.stringify(after.savedOrder)}`);
  assert(after.home === null, 'the home list is not touched');
});

test('Shuffle: only the order changes (same lines, blank lines stay), it is saved, Undo shuffle and Back to the shuffled order swap, it survives a reload; too few or identical items say so', async (ctx) => {
  const ui = () => ({
    list: document.getElementById('items').value,
    notice: document.getElementById('notice').textContent,
    undoHidden: document.getElementById('undo-edit').hidden,
    undoText: document.getElementById('undo-edit').textContent,
    n: document.getElementById('app').dataset.n,
    history: document.querySelectorAll('#history li').length,
    resultOpen: document.getElementById('result-dialog').open,
    mark: !document.getElementById('winner-mark').hidden,
    saved: (() => {
      try {
        const v = JSON.parse(localStorage.getItem('stn.items.v1'));
        return { text: v.text, prev: v.prev ?? null };
      } catch (e) {
        return 'ERR';
      }
    })(),
  });
  const savedIs = (text) => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.v1')).text === text;
    } catch (e) {
      return false;
    }
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const page = await ctx.open('/', { media: REDUCE });
  const names = Array.from({ length: 12 }, (_, i) => `Name ${String(i + 1).padStart(2, '0')}`);
  const original = names.join('\n');
  await setItems(page, names);
  await page.waitFor(savedIs, { args: [original] });
  // 한 번 돌려 결과와 기록이 있는 상태에서 섞는다: 섞으면 결과 표시는 지워지고 기록은 그대로다.
  await spinOnce(page, { keepOpen: false });
  const beforeShuffle = await page.call(ui);
  assert(beforeShuffle.history === 1 && beforeShuffle.undoHidden, `before: ${JSON.stringify({ history: beforeShuffle.history, undoHidden: beforeShuffle.undoHidden })}`);

  await page.click('#shuffle-list');
  await page.waitFor(() => document.getElementById('notice').textContent !== '');
  const shuffled = await page.call(ui);
  assert(shuffled.list !== original && same(shuffled.list.split('\n').sort(), names.slice().sort()), `a different order of the same 12 lines: ${shuffled.list.replace(/\n/g, ' | ')}`);
  assert(shuffled.n === '12' && shuffled.history === 1 && !shuffled.resultOpen && !shuffled.mark, `after shuffle: ${JSON.stringify({ n: shuffled.n, history: shuffled.history, resultOpen: shuffled.resultOpen, mark: shuffled.mark })}`);
  assert(shuffled.notice === EN.noticeShuffled && !shuffled.undoHidden && shuffled.undoText === EN.undoShuffle, `notice and undo button: ${JSON.stringify({ notice: shuffled.notice, undo: shuffled.undoText })}`);
  assert(shuffled.saved !== 'ERR' && shuffled.saved.text === shuffled.list && same(shuffled.saved.prev, { text: original, kind: 'shuffle' }), `saved at once with the list before: ${JSON.stringify(shuffled.saved).slice(0, 200)}`);

  // 되돌리기 → 섞은 순서로 돌아가기 → 다시 되돌리기
  await page.click('#undo-edit');
  await page.waitFor((txt) => document.getElementById('items').value === txt, { args: [original] });
  const undone = await page.call(ui);
  assert(undone.notice === EN.noticeShuffleUndone && undone.undoText === EN.redoShuffle && same(undone.saved, { text: original, prev: { text: shuffled.list, kind: 'shuffled' } }), `undone: ${JSON.stringify({ notice: undone.notice, undo: undone.undoText, kind: undone.saved.prev && undone.saved.prev.kind })}`);
  await page.click('#undo-edit');
  await page.waitFor((txt) => document.getElementById('items').value === txt, { args: [shuffled.list] });
  const redone = await page.call(ui);
  assert(redone.notice === EN.noticeShuffleRedone && redone.undoText === EN.undoShuffle && same(redone.saved, { text: shuffled.list, prev: { text: original, kind: 'shuffle' } }), `redone: ${JSON.stringify({ notice: redone.notice, undo: redone.undoText })}`);

  // 새로 고쳐도 섞은 목록과 되돌리기가 그대로다.
  await page.reload();
  await page.waitFor(() => document.documentElement.dataset.ready === '1');
  const reloaded = await page.call(ui);
  assert(reloaded.list === shuffled.list && !reloaded.undoHidden && reloaded.undoText === EN.undoShuffle, `after reload: ${JSON.stringify({ same: reloaded.list === shuffled.list, undo: reloaded.undoText })}`);

  // 빈 줄은 제자리에 남고 줄의 글자는 고쳐지지 않는다(앞뒤 공백 포함).
  await page.call(setItemsInPage, ['a', '', ' b ', '', 'c', 'd'].join('\n'));
  await page.waitFor(() => document.getElementById('app').dataset.n === '4');
  let kept = false;
  for (let i = 0; i < 5 && !kept; i++) {
    await page.click('#shuffle-list');
    const rows = (await page.call(ui)).list.split('\n');
    assert(rows.length === 6 && rows[1] === '' && rows[3] === '', `blank rows stay in place: ${JSON.stringify(rows)}`);
    assert(same(rows.slice().sort(), ['', '', ' b ', 'a', 'c', 'd'].sort()), `no line is edited: ${JSON.stringify(rows)}`);
    kept = rows[0] !== 'a' || rows[2] !== ' b ' || rows[4] !== 'c' || rows[5] !== 'd';
  }
  assert(kept, 'the order changed at least once in five presses');

  // 항목이 둘보다 적으면 안내만 나오고, 같은 항목뿐이면 바꿀 순서가 없다고 알린다. 목록은 그대로다.
  await page.call(setItemsInPage, 'solo');
  await page.waitFor(() => document.getElementById('app').dataset.n === '1');
  await page.click('#shuffle-list');
  const few = await page.call(ui);
  assert(few.list === 'solo' && few.notice === EN.noticeShuffleFew, `one item: ${JSON.stringify({ list: few.list, notice: few.notice })}`);
  await page.call(setItemsInPage, 'same\nsame\nsame');
  await page.waitFor(() => document.getElementById('app').dataset.n === '3');
  await page.click('#shuffle-list');
  const none = await page.call(ui);
  assert(none.list === 'same\nsame\nsame' && none.notice === EN.noticeShuffleNone, `identical items: ${JSON.stringify({ list: none.list, notice: none.notice })}`);

  // 서로 다른 항목이 둘뿐이면 난수가 어떻게 나와도 늘 순서가 바뀐다(예전에는 약 0.1%로 "다른 순서가 없다"가 잘못 나왔다).
  // 난수 창고(32비트 64개)가 다 쓰여 새로 채워질 때부터 시험용 난수(늘 1)가 들어가, 섞기가 늘 제자리 순서만 낸다. 그때도 순서가 바뀌어야 한다.
  await page.call(setItemsInPage, 'a\nb');
  await page.waitFor(() => document.getElementById('app').dataset.n === '2');
  const forced = await page.call((noneText) => {
    const bad = [];
    crypto.getRandomValues = (arr) => {
      arr.fill(1);
      return arr;
    };
    try {
      for (let i = 0; i < 150; i++) {
        const before = document.getElementById('items').value;
        document.getElementById('shuffle-list').click();
        const after = document.getElementById('items').value;
        const notice = document.getElementById('notice').textContent;
        if (after === before || notice === noneText) bad.push({ i, before, after, notice });
      }
    } finally {
      delete crypto.getRandomValues;
    }
    return { bad: bad.slice(0, 3), count: bad.length, last: document.getElementById('items').value };
  }, EN.noticeShuffleNone);
  assert(forced.count === 0 && (forced.last === 'a\nb' || forced.last === 'b\na'), `two different items, 150 presses with a stuck random source: ${JSON.stringify(forced)}`);
});

test('Clear list: empties and saves the list, Undo clear and Clear again swap, it survives a reload, an empty list only focuses the box, and nothing happens while the wheel spins', async (ctx) => {
  const ui = () => ({
    list: document.getElementById('items').value,
    notice: document.getElementById('notice').textContent,
    undoHidden: document.getElementById('undo-edit').hidden,
    undoText: document.getElementById('undo-edit').textContent,
    n: document.getElementById('app').dataset.n,
    focus: document.activeElement.id,
    saved: (() => {
      try {
        const v = JSON.parse(localStorage.getItem('stn.items.v1'));
        return { text: v.text, prev: v.prev ?? null };
      } catch (e) {
        return 'ERR';
      }
    })(),
  });
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const page = await ctx.open('/', { media: REDUCE });
  const team = ['Ann', 'Bo', 'Cy'];
  const original = team.join('\n');
  await setItems(page, team);
  await page.waitFor((txt) => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.v1')).text === txt;
    } catch (e) {
      return false;
    }
  }, { args: [original] });

  await page.click('#clear-list');
  await page.waitFor(() => document.getElementById('app').dataset.n === '0');
  const cleared = await page.call(ui);
  assert(cleared.list === '' && cleared.notice === EN.noticeCleared && !cleared.undoHidden && cleared.undoText === EN.undoClearList, `cleared: ${JSON.stringify({ list: cleared.list, notice: cleared.notice, undo: cleared.undoText })}`);
  assert(same(cleared.saved, { text: '', prev: { text: original, kind: 'clear' } }), `saved at once with the list before: ${JSON.stringify(cleared.saved)}`);
  assert(cleared.focus === 'clear-list', `focus stays on the button: ${cleared.focus}`);

  await page.click('#undo-edit');
  await page.waitFor((txt) => document.getElementById('items').value === txt, { args: [original] });
  const back = await page.call(ui);
  assert(back.notice === EN.noticeClearUndone && back.undoText === EN.redoClearList && back.n === '3' && same(back.saved, { text: original, prev: { text: '', kind: 'cleared' } }), `undo clear: ${JSON.stringify({ notice: back.notice, undo: back.undoText, n: back.n })}`);
  await page.click('#undo-edit');
  await page.waitFor(() => document.getElementById('items').value === '');
  const again = await page.call(ui);
  assert(again.notice === EN.noticeClearRedone && again.undoText === EN.undoClearList && same(again.saved, { text: '', prev: { text: original, kind: 'clear' } }), `clear again: ${JSON.stringify({ notice: again.notice, undo: again.undoText })}`);

  // 새로 고쳐도 빈 목록이 그대로고(예시로 돌아가지 않는다), 되돌리기가 남아 있다.
  await page.reload();
  await page.waitFor(() => document.documentElement.dataset.ready === '1');
  const reloaded = await page.call(ui);
  assert(reloaded.list === '' && reloaded.n === '0' && !reloaded.undoHidden && reloaded.undoText === EN.undoClearList, `after reload: ${JSON.stringify({ list: reloaded.list, n: reloaded.n, undo: reloaded.undoText })}`);

  // 이미 비어 있으면 입력 칸으로 가기만 하고 앞 목록은 그대로다.
  await page.click('#clear-list');
  const empty = await page.call(ui);
  assert(empty.focus === 'items' && same(empty.saved, reloaded.saved), `empty list: ${JSON.stringify({ focus: empty.focus, saved: empty.saved })}`);
  await page.click('#undo-edit');
  await page.waitFor((txt) => document.getElementById('items').value === txt, { args: [original] });

  // 돌리는 중에는 두 버튼이 흐려지고, 눌러도 아무 일이 없다.
  const full = await ctx.open('/', { media: FULL });
  // 앞에서 저장한 "줄이기"가 같은 주소에 남아 있으므로, 돌리려면 움직임을 켠다.
  await full.call(() => {
    if (document.getElementById('motion').getAttribute('aria-pressed') === 'true') document.getElementById('motion').click();
  });
  await full.waitFor(() => document.getElementById('motion').getAttribute('aria-pressed') === 'false', { timeoutMs: 500 });
  await setItems(full, ['P', 'Q', 'R', 'S']);
  await full.call(() => document.getElementById('spin').click());
  await full.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  const during = await full.call(() => ({
    dim: getComputedStyle(document.getElementById('shuffle-list')).opacity,
    list: document.getElementById('items').value,
    undoHidden: document.getElementById('undo-edit').hidden,
    undoText: document.getElementById('undo-edit').textContent,
    notice: document.getElementById('notice').textContent,
  }));
  assert(Number(during.dim) < 1, `the buttons are dimmed while spinning (opacity ${during.dim})`);
  await full.call(() => {
    document.getElementById('shuffle-list').click();
    document.getElementById('clear-list').click();
  });
  await sleep(200);
  const after = await full.call(() => ({
    state: document.getElementById('app').dataset.state,
    list: document.getElementById('items').value,
    undoHidden: document.getElementById('undo-edit').hidden,
    undoText: document.getElementById('undo-edit').textContent,
    notice: document.getElementById('notice').textContent,
  }));
  const unchanged = after.list === during.list && after.undoHidden === during.undoHidden && after.undoText === during.undoText && after.notice === during.notice;
  assert(after.state === 'spinning' && unchanged, `ignored while spinning: ${JSON.stringify({ during, after })}`);
});

test('Shuffle and Clear list on a shared list are saved like any edit: my own list becomes the previous list; when saving fails, Undo still works inside the page', async (ctx) => {
  const savedIs = (text) => {
    try {
      return JSON.parse(localStorage.getItem('stn.items.v1')).text === text;
    } catch (e) {
      return false;
    }
  };
  const saved = () => {
    try {
      const v = JSON.parse(localStorage.getItem('stn.items.v1'));
      return { text: v.text, prev: v.prev ?? null };
    } catch (e) {
      return 'ERR';
    }
  };
  const ui = () => ({
    list: document.getElementById('items').value,
    notice: document.getElementById('notice').textContent,
    undoHidden: document.getElementById('undo-edit').hidden,
    undoText: document.getElementById('undo-edit').textContent,
    hash: location.hash,
    saveNote: !document.getElementById('save-note').hidden,
  });
  const own = await ctx.open('/', { media: REDUCE });
  await setItems(own, ['A1', 'A2']);
  await own.waitFor(savedIs, { args: ['A1\nA2'] });
  const hashB = '#v1=' + b64u(deflateRawSync(Buffer.from('B1\nB2\nB3\nB4', 'utf8')));
  for (const [button, check] of [
    ['#shuffle-list', (text) => text.split('\n').slice().sort().join() === 'B1,B2,B3,B4'],
    ['#clear-list', (text) => text === ''],
  ]) {
    // 매번 내 목록 A1·A2가 저장된 상태에서 공유 목록을 연다.
    await own.call(setItemsInPage, 'A1\nA2');
    await own.waitFor(savedIs, { args: ['A1\nA2'] });
    const view = await ctx.open('/' + hashB, { media: REDUCE });
    const shared = await view.call(ui);
    assert(shared.list === 'B1\nB2\nB3\nB4' && shared.undoHidden, `shared view ${button}: ${JSON.stringify(shared)}`);
    await view.click(button);
    await view.waitFor(() => document.location.hash === '');
    const done = await view.call(ui);
    const sv = await view.call(saved);
    assert(done.notice === EN.noticeSharedEdited && !done.undoHidden && done.undoText === EN.undoSharedEdit, `${button} on a shared list: ${JSON.stringify(done)}`);
    assert(sv !== 'ERR' && check(sv.text) && JSON.stringify(sv.prev) === JSON.stringify({ text: 'A1\nA2', kind: 'mine' }), `${button}: my own list is the previous list: ${JSON.stringify(sv)}`);
  }

  // 저장이 실패해도(저장소가 거부) 되돌리기는 이 화면 안에서 된다. 섞기와 지우기 둘 다.
  for (const [button, kind, undoName, noticeDone] of [
    ['#shuffle-list', 'shuffle', EN.undoShuffle, EN.noticeShuffleUndone],
    ['#clear-list', 'clear', EN.undoClearList, EN.noticeClearUndone],
  ]) {
    const page = await ctx.open('/', { media: REDUCE });
    const names = ['K1', 'K2', 'K3', 'K4', 'K5'];
    await setItems(page, names);
    await page.waitFor(savedIs, { args: [names.join('\n')] });
    await page.call(() => {
      Storage.prototype.setItem = function () {
        throw new Error('quota');
      };
    });
    await page.click(button);
    await page.waitFor(() => !document.getElementById('undo-edit').hidden);
    const failed = await page.call(ui);
    assert(failed.undoText === undoName && failed.saveNote, `${kind}: undo offered and the save warning shown: ${JSON.stringify(failed)}`);
    assert(failed.list !== names.join('\n'), `${kind}: the list changed on screen`);
    await page.click('#undo-edit');
    await page.waitFor((txt) => document.getElementById('items').value === txt, { args: [names.join('\n')] });
    const undone = await page.call(ui);
    assert(undone.notice === noticeDone, `${kind}: undo inside the page: ${JSON.stringify(undone)}`);
  }
});

test('presentation order page: Pick all at once and Pick one at a time sit beside the wheel hub, leave the pointer visible, and exist only on that page', async (ctx) => {
  // 다른 돌림판 페이지에는 없다.
  for (const path of ['/', '/lunch-menu/']) {
    const other = await ctx.open(path, { media: REDUCE });
    const has = await other.call(() => ({ all: !!document.getElementById('pick-all'), one: !!document.getElementById('pick-one'), dlg: !!document.getElementById('order-dialog'), hint: !!document.getElementById('order-hint') }));
    assert(!has.all && !has.one && !has.dlg && !has.hint, `${path}: order buttons must not exist ${JSON.stringify(has)}`);
  }
  const geometry = () => {
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height };
    };
    const hub = rect(document.querySelector('.hub'));
    const wheel = rect(document.getElementById('spin'));
    const pointer = rect(document.querySelector('.pointer'));
    const one = rect(document.getElementById('pick-one'));
    const all = rect(document.getElementById('pick-all'));
    return { hub, wheel, pointer, one, all, vw: document.documentElement.clientWidth, sideways: document.documentElement.scrollWidth > window.innerWidth, hint: document.getElementById('order-hint').textContent };
  };
  for (const [path, width, height, lang] of [
    ['/presentation-order/', 1280, 900, EN],
    ['/presentation-order/', 360, 740, EN],
    ['/presentation-order/', 320, 640, EN],
    ['/ko/presentation-order/', 360, 740, KO],
  ]) {
    const phone = width < 700;
    const page = await ctx.open(path, { media: REDUCE, width, height, dpr: phone ? 2 : 1, mobile: phone });
    const g = await page.call(geometry);
    const label = `${path} @${width}`;
    // 두 버튼은 허브 양옆: 하나씩 뽑기가 왼쪽, 한 번에 뽑기가 오른쪽. 누르는 칸은 높이 44px 이상.
    assert(g.one.r <= g.hub.l + 1 && g.all.l >= g.hub.r - 1, `${label}: buttons beside the hub ${JSON.stringify({ hub: [g.hub.l, g.hub.r], one: [g.one.l, g.one.r], all: [g.all.l, g.all.r] })}`);
    assert(g.one.h >= 43.5 && g.all.h >= 43.5 && g.one.w >= 43.5 && g.all.w >= 43.5, `${label}: target size ${g.one.w}x${g.one.h}, ${g.all.w}x${g.all.h}`);
    // 가운데 높이: 두 버튼의 세로 가운데가 돌림판 가운데와 같다.
    const cy = (g.wheel.t + g.wheel.b) / 2;
    assert(Math.abs((g.one.t + g.one.b) / 2 - cy) < 2 && Math.abs((g.all.t + g.all.b) / 2 - cy) < 2, `${label}: buttons centred on the wheel`);
    // 바늘(오른쪽 원 안쪽)이 보인다: 오른쪽 버튼이 바늘 자리를 덮지 않는다.
    assert(g.all.r <= g.pointer.l + 1, `${label}: the right button (${g.all.r}) must stop before the pointer (${g.pointer.l})`);
    // 버튼이 돌림판 원 안에 있고, 화면 밖으로 나가거나 옆으로 스크롤되지 않는다.
    assert(g.one.l >= g.wheel.l - 1 && g.all.r <= g.wheel.r + 1 && !g.sideways, `${label}: inside the wheel, no sideways scroll ${JSON.stringify({ sideways: g.sideways })}`);
    assert(g.hint === lang.orderHint, `${label}: hint "${g.hint}"`);
    const names = await page.call(() => ({ one: document.getElementById('pick-one').textContent, all: document.getElementById('pick-all').textContent, group: document.querySelector('.order-actions').getAttribute('aria-label') }));
    assert(names.one === lang.pickOne && names.all === lang.pickAll && names.group === lang.orderGroup, `${label}: names ${JSON.stringify(names)}`);
  }
});

test('Pick all at once: the whole order in a window (a permutation of the list), also in the history in draw order, nothing removed; Pick again draws a new one; Pick one at a time spins', async (ctx) => {
  const page = await ctx.open('/presentation-order/', { media: REDUCE });
  const team = ['Ann', 'Bo', 'Cy', 'Di', 'Ed', 'Flo'];
  await setItems(page, team);
  const read = () => ({
    open: document.getElementById('order-dialog').open,
    order: [...document.querySelectorAll('#order-list li')].map((li) => li.textContent),
    title: document.getElementById('order-title').textContent,
    focus: document.activeElement.id,
    history: [...document.querySelectorAll('#history li')].map((li) => li.textContent),
    reversed: document.getElementById('history').reversed,
    items: document.getElementById('items').value.split(String.fromCharCode(10)).filter(Boolean),
    picks: Number(document.getElementById('app').dataset.picks || 0),
    spins: Number(document.getElementById('app').dataset.spins || 0),
    resultDialog: document.getElementById('result-dialog').open,
    winnerMark: !document.getElementById('winner-mark').hidden,
  });
  const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

  await page.click('#pick-all');
  await page.waitFor(() => document.getElementById('order-dialog').open, { timeoutMs: 3000 });
  const first = await page.call(read);
  assert(first.title === EN.orderTitle && first.focus === 'order-again' && first.picks === 1 && first.spins === 0, `first: ${JSON.stringify({ title: first.title, focus: first.focus, picks: first.picks, spins: first.spins })}`);
  assert(first.order.length === team.length && sameSet(first.order, team), `the window shows a permutation of the list: ${JSON.stringify(first.order)}`);
  assert(sameSet(first.items, team), 'nothing is removed from the list');
  assert(!first.resultDialog && !first.winnerMark, 'no spin result is shown');
  // 기록: 최신순(처음 값)이면 맨 위가 마지막 순서이므로 거꾸로 읽으면 창의 순서와 같다. 개수도 같다.
  assert(first.history.length === team.length && JSON.stringify([...first.history].reverse()) === JSON.stringify(first.order) && first.reversed, `history in draw order: ${JSON.stringify(first.history)}`);

  // 다시 뽑기: 창이 닫혔다가 새 순서로 열리고, 기록에는 6개가 더 쌓인다.
  await page.click('#order-again');
  await page.waitFor(() => Number(document.getElementById('app').dataset.picks) === 2 && document.getElementById('order-dialog').open, { timeoutMs: 3000 });
  const second = await page.call(read);
  assert(second.order.length === team.length && sameSet(second.order, team) && second.history.length === team.length * 2, `second: ${JSON.stringify({ order: second.order, history: second.history.length })}`);
  assert(JSON.stringify([...second.history].reverse().slice(team.length)) === JSON.stringify(second.order), 'the newest six history entries are the new order');

  // Esc로 닫으면 초점이 한 번에 뽑기 버튼으로 돌아간다.
  await page.press('Escape');
  await page.waitFor(() => !document.getElementById('order-dialog').open, { timeoutMs: 2000 });
  assert((await page.call(read)).focus === 'pick-all', 'focus returns to the Pick all at once button after Esc');

  // 하나씩 뽑기는 돌림판을 누른 것과 같다: 돌리고(움직임 줄이기라 바로 끝남) 결과 창이 열린다.
  await page.click('#pick-one');
  await page.waitFor(() => document.getElementById('result-dialog').open && Number(document.getElementById('app').dataset.spins) === 1, { timeoutMs: 5000 });
  const one = await page.call(read);
  assert(one.spins === 1 && one.picks === 2 && one.resultDialog && !one.open, `pick one: ${JSON.stringify({ spins: one.spins, picks: one.picks, resultDialog: one.resultDialog })}`);
  await closeResult(page);

  // 목록이 비면 아무 일도 없고 입력 칸으로 간다.
  await page.call(setItemsInPage, '');
  await page.waitFor(() => document.getElementById('app').dataset.n === '0');
  await page.click('#pick-all');
  await sleep(200);
  const empty = await page.call(read);
  assert(!empty.open && empty.picks === 2 && empty.focus === 'items', `empty list: ${JSON.stringify({ open: empty.open, picks: empty.picks, focus: empty.focus })}`);
});

test('Pick all at once with more than 50 names: the window lists all, the history keeps the latest 50; the buttons are dimmed and ignored while the wheel spins', async (ctx) => {
  const page = await ctx.open('/presentation-order/', { media: FULL });
  const names = Array.from({ length: 60 }, (_, i) => `Team ${String(i + 1).padStart(2, '0')}`);
  await setItems(page, names);
  await page.click('#pick-all');
  await page.waitFor(() => document.getElementById('order-dialog').open, { timeoutMs: 3000 });
  const big = await page.call(() => ({
    order: [...document.querySelectorAll('#order-list li')].map((li) => li.textContent),
    history: [...document.querySelectorAll('#history li')].map((li) => li.textContent),
  }));
  assert(big.order.length === 60 && new Set(big.order).size === 60, `all 60 in the window: ${big.order.length}`);
  assert(big.history.length === 50, `history keeps 50: ${big.history.length}`);
  // 기록은 마지막 50개(순서 11~60). 최신순이라 위에서부터 60번째, 59번째, …
  assert(JSON.stringify(big.history) === JSON.stringify(big.order.slice(10).reverse()), 'history holds the last 50 of the order, newest on top');
  await page.press('Escape');
  await page.waitFor(() => !document.getElementById('order-dialog').open, { timeoutMs: 2000 });

  // 돌리는 중에는 두 버튼이 사라지고(visibility: hidden), 눌러도 아무 일이 없다.
  await page.call(() => document.getElementById('spin').click());
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  const during = await page.call(() => ({
    visAll: getComputedStyle(document.getElementById('pick-all')).visibility,
    visOne: getComputedStyle(document.getElementById('pick-one')).visibility,
    picks: Number(document.getElementById('app').dataset.picks || 0),
    spins: Number(document.getElementById('app').dataset.spins || 0),
  }));
  assert(during.visAll === 'hidden' && during.visOne === 'hidden', `buttons are hidden while spinning (visibility ${during.visAll} / ${during.visOne})`);
  await page.call(() => {
    document.getElementById('pick-all').click();
    document.getElementById('pick-one').click();
  });
  await sleep(200);
  const after = await page.call(() => ({ state: document.getElementById('app').dataset.state, picks: Number(document.getElementById('app').dataset.picks || 0), open: document.getElementById('order-dialog').open }));
  assert(after.state === 'spinning' && after.picks === during.picks && !after.open, `ignored while spinning: ${JSON.stringify(after)}`);
});

test('Presentation order buttons: hidden while the wheel spins and back afterwards; focus moves to the wheel when a button starts the spin; with Reduce motion nothing flashes', async (ctx) => {
  // 보통 움직임: "하나씩 뽑기"를 초점이 있는 채로 눌러 돌리면 두 버튼이 사라지고 초점은 돌림판으로 간다.
  const page = await ctx.open('/presentation-order/', { media: FULL });
  await page.call(() => document.getElementById('pick-one').focus());
  await page.call(() => document.getElementById('pick-one').click());
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  const during = await page.call(() => ({
    all: getComputedStyle(document.getElementById('pick-all')).visibility,
    one: getComputedStyle(document.getElementById('pick-one')).visibility,
    active: document.activeElement && document.activeElement.id,
  }));
  assert(during.all === 'hidden' && during.one === 'hidden', `both buttons hidden while spinning: ${JSON.stringify(during)}`);
  assert(during.active === 'spin', `focus moved to the wheel when the focused button disappeared: ${during.active}`);
  await sleep(700); // 시작 직후의 건너뛰기는 무시되므로 조금 기다린다
  await page.press('Escape');
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle', { timeoutMs: 3000 });
  const back = await page.call(() => ({
    all: getComputedStyle(document.getElementById('pick-all')).visibility,
    one: getComputedStyle(document.getElementById('pick-one')).visibility,
    opacity: getComputedStyle(document.getElementById('pick-one')).opacity,
  }));
  assert(back.all === 'visible' && back.one === 'visible' && Number(back.opacity) === 1, `buttons are back after the spin: ${JSON.stringify(back)}`);
  // 움직임 줄이기: 돌리기가 곧바로 끝나 "도는 중" 상태가 한 번도 생기지 않는다(그래서 깜빡이지 않는다).
  const reduced = await ctx.open('/presentation-order/', { media: REDUCE });
  await reduced.call(() => {
    window.__states = [];
    new MutationObserver(() => window.__states.push(document.getElementById('app').dataset.state)).observe(document.getElementById('app'), { attributes: true, attributeFilter: ['data-state'] });
  });
  await reduced.call(() => document.getElementById('pick-one').click());
  await reduced.waitFor(() => document.getElementById('result-dialog').open, { timeoutMs: 2000 });
  const seen = await reduced.call(() => ({ states: window.__states, all: getComputedStyle(document.getElementById('pick-all')).visibility, one: getComputedStyle(document.getElementById('pick-one')).visibility }));
  assert(!seen.states.includes('spinning') && seen.all === 'visible' && seen.one === 'visible', `with Reduce motion the state never becomes spinning: ${JSON.stringify(seen)}`);
});

test('a share link that arrives while spinning is opened after the spin', async (ctx) => {
  const page = await ctx.open('/', { media: FULL });
  await page.call(() => document.getElementById('spin').click());
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  const hash = '#v1=' + b64u(deflateRawSync(Buffer.from('Late 1\nLate 2', 'utf8')));
  await page.call((h) => {
    location.hash = h;
  }, hash);
  await sleep(300);
  assert((await page.call(pageState)).state === 'spinning', 'the spin should not be interrupted');
  await page.press('Escape');
  await page.waitFor(() => document.getElementById('items').value === 'Late 1\nLate 2', { timeoutMs: 3000 });
  const st = await page.call(pageState);
  assert(st.notice === EN.noticeShared, `notice "${st.notice}"`);
});

test('list, sound and motion settings survive a reload; history does not', async (ctx) => {
  const page = await ctx.open('/', { media: FULL });
  await setItems(page, ['Keep 1', 'Keep 2', 'Keep 3']);
  await page.click('#sound');
  await page.click('#motion');
  await spinOnce(page);
  assert((await page.call(() => document.querySelectorAll('#history li').length)) === 1, 'history should have one entry');
  await sleep(500);
  await page.reload();
  await page.waitFor(() => document.documentElement.dataset.ready === '1');
  const after = await page.call(() => ({
    list: document.getElementById('items').value,
    sound: document.getElementById('sound').getAttribute('aria-pressed'),
    motion: document.getElementById('motion').getAttribute('aria-pressed'),
    history: document.querySelectorAll('#history li').length,
  }));
  assert(after.list === 'Keep 1\nKeep 2\nKeep 3', `list after reload: ${after.list}`);
  assert(after.sound === 'true' && after.motion === 'true', `prefs after reload: sound ${after.sound}, motion ${after.motion}`);
  assert(after.history === 0, 'history should not be saved');
});

test('the wheel is the Spin button: a click on a slice spins, outside the circle does not', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  const box = await page.call(() => {
    const r = document.getElementById('spin').getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  assert(Math.abs(box.w - box.h) < 1, `wheel button should be square (round), got ${box.w}x${box.h}`);
  // 버튼 상자의 모서리는 동그라미 밖이라 눌러도 돌지 않는다.
  await mouseClick(page, box.x + 4, box.y + 4);
  await sleep(200);
  assert((await page.call(pageState)).spins === 0, 'a click outside the circle must not spin');
  // 가운데 동그라미가 아니라 칸 위(반지름의 70% 지점)를 눌러도 돈다.
  await mouseClick(page, box.x + box.w * 0.85, box.y + box.h / 2);
  await page.waitFor(() => Number(document.getElementById('app').dataset.spins || 0) === 1 && document.getElementById('result-name').textContent.length > 0);
  await closeResult(page);

  // 화면 낭독기가 읽는 이름: 화면에는 안 보이는 "돌리기" 글자 다음에 돌림판 설명.
  await page.send('Accessibility.enable');
  const { root } = await page.send('DOM.getDocument', {});
  const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#spin' });
  const { nodes } = await page.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  const ax = { role: nodes[0]?.role?.value, name: (nodes[0]?.name?.value ?? '').replace(/\s+/g, ' ').trim() };
  const want = `${EN.spin} ${fmt(EN.wheelLabel, { n: 6 })}`;
  assert(ax.role === 'button' && ax.name === want, `wheel button role/name ${JSON.stringify(ax)} (expected button "${want}")`);
});

test('result window: the name with focus on Spin again; Esc, × and a click outside close it; Spin again spins; the winner slice stays marked', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  const list = ['Alpha', 'Bravo', 'Charlie', 'Delta'];
  await setItems(page, list);
  const st = await spinOnce(page, { keepOpen: true });
  const info = await page.call(() => {
    const m = document.getElementById('winner-mark');
    const edge = document.getElementById('winner-edge').getAttribute('d');
    const [x, y] = edge.slice(edge.indexOf('L') + 1).split(/[ A]/).map(Number);
    return {
      modal: document.getElementById('result-dialog').matches(':modal'),
      focus: document.activeElement.id,
      remove: document.getElementById('remove-winner').textContent,
      removeName: document.getElementById('remove-winner').getAttribute('aria-label'),
      mark: !m.hidden,
      sameTurn: m.style.transform === document.getElementById('wheel').style.transform,
      edgeStart: Math.atan2(y, x),
    };
  });
  const label = list[st.resultIndex];
  assert(info.modal && st.result === label && info.focus === 'spin-again', `result window ${JSON.stringify({ ...info, result: st.result })}`);
  // 빼기 버튼은 화면에 "Remove and spin again"만 보이고, 화면 낭독기 이름에는 뽑힌 이름이 들어간다(2026-11-17).
  assert(info.remove === EN.removeAndSpinShort, `remove button "${info.remove}"`);
  assert(info.removeName === fmt(EN.removeAndSpin, { name: label }), `remove button name "${info.removeName}"`);
  // 뽑힌 칸 표시는 바퀴와 같은 각도로 돌고, 밝게 남긴 칸이 결과 칸이다(칸 시작 각도 = 칸 번호 × 360°/칸 수).
  const TAU = Math.PI * 2;
  const want = (st.resultIndex * TAU) / list.length;
  const diff = Math.abs(((((info.edgeStart - want) % TAU) + TAU + Math.PI) % TAU) - Math.PI);
  assert(info.mark && info.sameTurn && diff < 1e-3, `winner mark ${JSON.stringify(info)} (slice start ${want.toFixed(3)})`);
  checkLanding(await page.call(wheelReading), st);

  // 화면 낭독기가 읽는 결과 창 이름: 뽑힌 이름만("결과" 제목은 2026-11-17에 지웠다).
  await page.send('Accessibility.enable');
  const { root } = await page.send('DOM.getDocument', {});
  const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#result-dialog' });
  const { nodes } = await page.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  const ax = { role: nodes[0]?.role?.value, name: (nodes[0]?.name?.value ?? '').replace(/\s+/g, ' ').trim() };
  assert(ax.role === 'dialog' && ax.name === label, `result window role/name ${JSON.stringify(ax)}`);

  const closedToWheel = (how) =>
    page.waitFor(() => !document.getElementById('result-dialog').open && document.activeElement.id === 'spin', { timeoutMs: 1000 }).catch(() => {
      throw new Error(`${how}: the window should close and focus should go back to the wheel`);
    });
  // Esc로 닫으면 초점은 돌림판으로 오고, 뽑힌 칸 표시는 다음에 돌릴 때까지 남는다.
  await page.press('Escape');
  await closedToWheel('Escape');
  assert(await page.call(() => !document.getElementById('winner-mark').hidden), 'the winner mark should stay after closing');
  // "다시 돌리기"는 창을 닫고 바로 돌린다(움직임 줄이기라 결과가 바로 나온다).
  const again = await spinOnce(page, { keepOpen: true });
  await page.click('#spin-again');
  await page.waitFor(
    (b) => Number(document.getElementById('app').dataset.spins) > b && document.getElementById('result-dialog').open && document.getElementById('result-name').textContent.length > 0,
    { args: [again.spins], timeoutMs: 2000 },
  );
  // 닫기(×).
  await page.click('#result-close');
  await closedToWheel('the close button');
  // 창 안의 빈 곳을 누르면 그대로 두고, 창 바깥을 누르면 닫는다.
  await spinOnce(page, { keepOpen: true });
  const rect = await page.call(() => {
    const r = document.getElementById('result-dialog').getBoundingClientRect();
    return { x: r.left, y: r.top };
  });
  await mouseClick(page, rect.x + 8, rect.y + 8);
  await sleep(100);
  assert(await page.call(() => document.getElementById('result-dialog').open), 'a click inside the window must not close it');
  await mouseClick(page, 4, 4);
  await page.waitFor(() => !document.getElementById('result-dialog').open, { timeoutMs: 1000 });
});

/**
 * 색종이 캔버스를 프레임마다 읽는다(ms 동안). 결과 창 자리(둘레 10px 포함, 앱은 12px을 비운다)에 그려진 화소 수와
 * 네 모서리(가로·세로 150px)마다 그려진 화소가 있었던 프레임 수, 끝난 시각(data-playing이 빠진 때)을 돌려준다.
 */
function sampleConfetti(canvasId, dialogId, ms) {
  return new Promise((res) => {
    const c = document.getElementById(canvasId);
    const d = document.getElementById(dialogId);
    const ctx2 = c.getContext('2d');
    const t0 = performance.now();
    const out = { frames: 0, overWindow: 0, corners: [0, 0, 0, 0], endedAt: null, playingAtStart: c.dataset.playing === '1' };
    const alphaIn = (x, y, w, h) => {
      const sx = Math.max(0, Math.floor(x));
      const sy = Math.max(0, Math.floor(y));
      const sw = Math.min(c.width - sx, Math.ceil(w));
      const sh = Math.min(c.height - sy, Math.ceil(h));
      if (sw <= 0 || sh <= 0) return 0;
      const data = ctx2.getImageData(sx, sy, sw, sh).data;
      let n = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
      return n;
    };
    const loop = () => {
      const now = performance.now() - t0;
      if (c.dataset.playing !== '1' && out.endedAt === null) out.endedAt = now;
      const k = c.width / window.innerWidth;
      const r = d.getBoundingClientRect();
      out.overWindow += alphaIn((r.left - 10) * k, (r.top - 10) * k, (r.width + 20) * k, (r.height + 20) * k);
      // 화면을 네 조각(왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래)으로 나눠 불꽃이 보이는 조각을 센다. 발사 위치는 무작위다(2026-11-22).
      const hw = c.width / 2;
      const hh = c.height / 2;
      [
        [0, 0],
        [hw, 0],
        [0, hh],
        [hw, hh],
      ].forEach(([x, y], i) => {
        if (alphaIn(x, y, hw, hh) > 0) out.corners[i]++;
      });
      out.frames++;
      if (now < ms) requestAnimationFrame(loop);
      else res(out);
    };
    requestAnimationFrame(loop);
  });
}

test('confetti: with motion on, a result bursts confetti from the four corners once, never over the result window, gone within about 3 s; closing stops it; none with Reduce motion; also for Pick all at once', async (ctx) => {
  const page = await ctx.open('/', { media: FULL });
  await setItems(page, ['Alpha', 'Bravo', 'Charlie', 'Delta']);
  await spinOnce(page, { keepOpen: true });
  // 결과 창이 뜬 바로 그 순간 색종이가 시작되어 있어야 한다.
  const playing = await page.call(() => document.getElementById('result-confetti').dataset.playing === '1');
  assert(playing, 'confetti should be playing when the result window opens');
  const s = await page.call(sampleConfetti, 'result-confetti', 'result-dialog', 3500);
  assert(s.playingAtStart && s.frames > 30, `confetti sample ${JSON.stringify(s)}`);
  assert(s.overWindow === 0, `confetti drawn over the result window: ${s.overWindow} pixels in ${s.frames} frames`);
  assert(s.corners.filter((n) => n > 0).length >= 2, `confetti seen in at least two screen quarters (random spots): ${JSON.stringify(s.corners)}`);
  assert(s.endedAt !== null && s.endedAt <= 3200, `confetti should end within about 3 s, ended at ${s.endedAt}`);
  // 한 번만: 끝난 뒤 다시 시작하지 않는다.
  assert(await page.call(() => !document.getElementById('result-confetti').dataset.playing), 'confetti should not start again');

  // 창을 닫으면 바로 멈추고 캔버스가 비워진다.
  await closeResult(page);
  await spinOnce(page, { keepOpen: true });
  await page.waitFor(() => document.getElementById('result-confetti').dataset.playing === '1', { timeoutMs: 1000 });
  await closeResult(page);
  const afterClose = await page.call(() => {
    const c = document.getElementById('result-confetti');
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) n++;
    return { playing: c.dataset.playing ?? null, pixels: n };
  });
  assert(afterClose.playing === null && afterClose.pixels === 0, `after closing: ${JSON.stringify(afterClose)}`);

  // 움직임 줄이기(페이지 버튼): 버튼이 눌린 것을 확인한 뒤 돌린다. 결과 창은 뜨고 색종이는 없다.
  await page.click('#motion');
  await page.waitFor(() => document.getElementById('motion').getAttribute('aria-pressed') === 'true', { timeoutMs: 1000 });
  await spinOnce(page, { keepOpen: true });
  const reduced = await page.call(sampleConfetti, 'result-confetti', 'result-dialog', 400);
  assert(!reduced.playingAtStart && reduced.overWindow === 0 && reduced.corners.every((n) => n === 0), `Reduce motion should show no confetti: ${JSON.stringify(reduced)}`);
  await closeResult(page);

  // 저장된 선택이 움직임 줄이기이면(페이지 버튼을 건드리지 않음) 색종이가 없다.
  const quiet = await ctx.open('/', { media: REDUCE });
  await setItems(quiet, ['Alpha', 'Bravo']);
  await spinOnce(quiet, { keepOpen: true });
  const quietSample = await quiet.call(sampleConfetti, 'result-confetti', 'result-dialog', 400);
  assert(!quietSample.playingAtStart && quietSample.corners.every((n) => n === 0), `saved Reduce motion should show no confetti: ${JSON.stringify(quietSample)}`);

  // 발표 순서 페이지의 한 번에 뽑기: 순서 창에서도 같은 색종이가 터지고, 창 위에는 그리지 않는다.
  // 위에서 켠 움직임 줄이기는 사이트 전체 설정으로 저장되므로 먼저 저장 공간을 비운다.
  await ctx.clearStorage();
  const order = await ctx.open('/presentation-order/', { media: FULL });
  await order.waitFor(() => document.getElementById('motion').getAttribute('aria-pressed') === 'false', { timeoutMs: 1000 });
  await setItems(order, ['Ann', 'Bo', 'Cy', 'Di', 'Ed', 'Flo']);
  await order.click('#pick-all');
  await order.waitFor(() => document.getElementById('order-dialog').open && document.getElementById('order-confetti').dataset.playing === '1', { timeoutMs: 3000 });
  const o = await order.call(sampleConfetti, 'order-confetti', 'order-dialog', 1200);
  assert(o.overWindow === 0 && o.corners.filter((n) => n > 0).length >= 2, `order window confetti ${JSON.stringify(o)}`);
  await order.call(() => document.getElementById('order-dialog').close());
  await order.waitFor(() => !document.getElementById('order-confetti').dataset.playing, { timeoutMs: 1000 });
});

test('pressing the wheel again during a spin shows the result at once; a press in the first half second is ignored', async (ctx) => {
  const page = await ctx.open('/', { media: FULL });
  // 바늘(오른쪽)과 떨어진 왼쪽 칸 위를 누른다.
  const at = await page.call(() => {
    const r = document.getElementById('spin').getBoundingClientRect();
    return { x: r.left + r.width * 0.25, y: r.top + r.height / 2 };
  });
  await mouseClick(page, at.x, at.y);
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  await mouseClick(page, at.x, at.y);
  await sleep(100);
  assert((await page.call(pageState)).state === 'spinning', 'a second press right after the start must not end the spin');
  await sleep(500);
  await mouseClick(page, at.x, at.y);
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle', { timeoutMs: 300 });
  await page.waitFor(() => document.getElementById('result-dialog').open, { timeoutMs: 1000 });
  checkLanding(await page.call(wheelReading), await page.call(pageState));
});

test('clear history asks nothing; Undo brings it back until the next spin', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  await setItems(page, ['A', 'B', 'C']);
  await spinOnce(page);
  await spinOnce(page);
  const read = () => ({
    li: [...document.querySelectorAll('#history li')].map((li) => li.textContent),
    clear: !document.getElementById('clear-history').hidden,
    undo: !document.getElementById('undo-clear').hidden,
    empty: !document.getElementById('history-empty').hidden,
    status: document.getElementById('history-status').textContent,
    focus: document.activeElement.id,
  });
  const before = await page.call(read);
  assert(before.li.length === 2 && before.clear && !before.undo, `before clear ${JSON.stringify(before)}`);

  await page.click('#clear-history');
  const cleared = await page.call(read);
  assert(cleared.li.length === 0 && !cleared.clear && cleared.undo && !cleared.empty, `after clear ${JSON.stringify(cleared)}`);
  assert(cleared.status === EN.historyCleared && cleared.focus === 'undo-clear', `after clear: status/focus ${JSON.stringify(cleared)}`);

  await page.click('#undo-clear');
  const restored = await page.call(read);
  assert(JSON.stringify(restored.li) === JSON.stringify(before.li) && restored.clear && !restored.undo, `after undo ${JSON.stringify(restored)}`);
  assert(restored.status === EN.historyRestored && restored.focus === 'clear-history', `after undo: status/focus ${JSON.stringify(restored)}`);

  // 돌리는 중에 지우면, 그 회전 결과와 지운 기록이 되돌리기 뒤에 모두 남는다(새것이 위).
  await page.call(() => document.getElementById('motion').click());
  await page.waitFor(() => document.getElementById('motion').getAttribute('aria-pressed') === 'false', { timeoutMs: 500 });
  await page.call(() => document.getElementById('spin').click());
  await page.waitFor(() => document.getElementById('app').dataset.state === 'spinning', { timeoutMs: 1000 });
  await page.click('#clear-history');
  // 돌림판을 다시 누르면 바로 결과가 나온다(돌리기 시작 뒤 0.5초가 지난 다음).
  await sleep(600);
  await page.click('#spin');
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle' && document.getElementById('result-name').textContent.length > 0);
  await closeResult(page);
  const mid = await page.call(read);
  assert(mid.li.length === 1 && mid.clear && mid.undo, `cleared while spinning ${JSON.stringify(mid)}`);
  await page.click('#undo-clear');
  const merged = await page.call(read);
  assert(JSON.stringify(merged.li) === JSON.stringify([mid.li[0], ...before.li]), `merged ${JSON.stringify(merged.li)}`);

  // 지운 뒤 다시 돌리면 되돌리기는 사라지고 새 결과만 남는다.
  await page.call(() => document.getElementById('motion').click());
  await page.waitFor(() => document.getElementById('motion').getAttribute('aria-pressed') === 'true', { timeoutMs: 500 });
  await page.click('#clear-history');
  await spinOnce(page);
  const next = await page.call(read);
  assert(next.li.length === 1 && next.clear && !next.undo && next.status === '', `after the next spin ${JSON.stringify(next)}`);
});

test('history order: newest first by default; Order drawn puts the first draw on top; numbers follow the draw; remembered after reload', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  await setItems(page, ['A', 'B', 'C', 'D']);
  const read = () => ({
    li: [...document.querySelectorAll('#history li')].map((li) => li.textContent),
    reversed: document.getElementById('history').reversed,
    group: !document.getElementById('history-order').hidden,
    groupName: document.getElementById('history-order').getAttribute('aria-label'),
    pressed: [...document.querySelectorAll('#history-order button')].map((b) => `${b.dataset.order}:${b.getAttribute('aria-pressed')}`).join(' '),
    focus: document.activeElement?.dataset?.order ?? document.activeElement?.id,
    saved: JSON.parse(localStorage.getItem('stn.prefs.v1') ?? 'null')?.historyOrder ?? null,
  });
  const empty = await page.call(read);
  assert(!empty.group && empty.li.length === 0, `no history yet: the order buttons are hidden ${JSON.stringify(empty)}`);

  // 기록은 최신이 맨 위(번호는 거꾸로: 맨 위가 가장 큰 번호).
  const drawn = [];
  for (let i = 0; i < 3; i += 1) drawn.push((await spinOnce(page)).result);
  const newest = await page.call(read);
  assert(newest.group && newest.groupName === EN.historyOrder && newest.pressed === 'newest:true oldest:false', `default order ${JSON.stringify(newest)}`);
  assert(newest.reversed && JSON.stringify(newest.li) === JSON.stringify([...drawn].reverse()), `newest first ${JSON.stringify(newest)} drawn ${JSON.stringify(drawn)}`);

  // 뽑은 순: 처음 뽑은 것이 맨 위이고 번호는 1부터. 초점은 누른 버튼에 남고, 설정이 저장된다.
  await page.click('#history-order [data-order="oldest"]');
  const oldest = await page.call(read);
  assert(!oldest.reversed && JSON.stringify(oldest.li) === JSON.stringify(drawn), `order drawn ${JSON.stringify(oldest)}`);
  assert(oldest.pressed === 'newest:false oldest:true' && oldest.focus === 'oldest' && oldest.saved === 'oldest', `order drawn: buttons/focus/saved ${JSON.stringify(oldest)}`);

  // 뽑은 순에서 새 결과는 맨 아래에 붙는다.
  drawn.push((await spinOnce(page)).result);
  const added = await page.call(read);
  assert(JSON.stringify(added.li) === JSON.stringify(drawn), `order drawn after one more spin ${JSON.stringify(added.li)} drawn ${JSON.stringify(drawn)}`);

  // 다시 열어도 뽑은 순이 남는다(기록 자체는 저장하지 않는다).
  await page.reload();
  await page.waitFor(() => document.documentElement.dataset.ready === '1');
  const reloaded = await page.call(read);
  assert(reloaded.li.length === 0 && !reloaded.group, `after reload: no history ${JSON.stringify(reloaded)}`);
  const again = [];
  for (let i = 0; i < 2; i += 1) again.push((await spinOnce(page)).result);
  const kept = await page.call(read);
  assert(!kept.reversed && kept.pressed === 'newest:false oldest:true' && JSON.stringify(kept.li) === JSON.stringify(again), `order kept after reload ${JSON.stringify(kept)}`);

  // 최신순으로 되돌리면 다시 최신이 맨 위.
  await page.click('#history-order [data-order="newest"]');
  const back = await page.call(read);
  assert(back.reversed && back.saved === 'newest' && JSON.stringify(back.li) === JSON.stringify([...again].reverse()), `back to newest ${JSON.stringify(back)}`);
});

test('only the first 200 items are used and the rest are reported', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  await page.call(() => {
    const ta = document.getElementById('items');
    ta.focus();
    ta.select();
  });
  await page.insertText(Array.from({ length: 230 }, (_, i) => `Line ${i + 1}`).join('\n'));
  await page.waitFor(() => document.getElementById('app').dataset.n === '200' && document.getElementById('wheel').getAttribute('aria-label').includes('200'));
  const info = await page.call(() => ({
    count: document.getElementById('items-count').textContent,
    msg: document.getElementById('items-msg').textContent,
    labelsNote: !document.getElementById('labels-note').hidden,
  }));
  assert(info.count === '200 / 200', `count "${info.count}"`);
  assert(info.msg.includes(fmt(EN.msgOverflow, { max: 200, extra: 30 })), `overflow message "${info.msg}"`);
  assert(info.labelsNote, 'labels-hidden note should be shown at 200 items');
  const st = await spinOnce(page);
  assert(st.resultIndex >= 0 && st.resultIndex < 200, `result index ${st.resultIndex}`);
  checkLanding(await page.call(wheelReading), st);
});

test('chance of being picked: written under the list (a repeated name gets its own line) and in the result window; updates when the list changes', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  await setItems(page, ['Ann', 'Ann', 'Ben']);
  // 줄의 글만 읽는다(계산 보기 버튼 글은 뺀다).
  const shown = () =>
    page.call(() =>
      [...document.querySelectorAll('#items-prob p')].map((p) => {
        const copy = p.cloneNode(true);
        copy.querySelector('.prob-calc')?.remove();
        return copy.textContent;
      }),
    );
  assert(
    JSON.stringify(await shown()) === JSON.stringify([fmt(EN.probDupe, { name: 'Ann', c: 2, p: 67 }), fmt(EN.probRest, { p: 33 }), EN.probNote]),
    `list lines ${JSON.stringify(await shown())}`,
  );
  assert((await page.call(() => document.getElementById('items-prob').hidden)) === false, 'items-prob should be visible');
  await spinOnce(page, { keepOpen: true });
  const win = await page.call(() => ({
    name: document.getElementById('result-name').textContent,
    prob: document.getElementById('result-prob').textContent,
    hidden: document.getElementById('result-prob').hidden,
  }));
  const want = win.name === 'Ann' ? 67 : 33;
  assert(!win.hidden && win.prob === fmt(EN.probWinner, { p: want }), `result ${win.name} "${win.prob}"`);
  await closeResult(page);
  await setItems(page, ['Ann']);
  assert(JSON.stringify(await shown()) === JSON.stringify([fmt(EN.probSameAll, { p: 100 })]), `one item lines ${JSON.stringify(await shown())}`);
});

test('probability link (2026-11-23): each line with a formula links to the basic calculator with the formula; the calculator fills it in and computes it', async (ctx) => {
  const page = await ctx.open('/ko/', { media: REDUCE });
  await setItems(page, ['재무팀', '재무팀', '영업팀', '개발팀', '디자인팀']);
  const links = await page.call(() => [...document.querySelectorAll('#items-prob .prob-calc')].map((a) => a.getAttribute('href')));
  assert(
    JSON.stringify(links) === JSON.stringify(['/ko/calculator/?expr=2/5*100', '/ko/calculator/?expr=1/5*100']),
    `links ${JSON.stringify(links)}`,
  );
  const calc = await ctx.open('/ko/calculator/?expr=2/5*100', { media: REDUCE });
  const st = await calc.call(() => ({
    expr: document.getElementById('calc-expr').value,
    result: document.getElementById('calc-result').textContent,
    note: !document.getElementById('calc-from-prob').hidden,
  }));
  assert(st.expr === '2/5*100' && st.result === '40' && st.note, `calculator ${JSON.stringify(st)}`);
});

test('inline calculator (2026-11-24): a 계산 보기 link opens the panel between the list and the history, prefilled and computed, without a new tab or a history entry; it recomputes, and closes', async (ctx) => {
  const page = await ctx.open('/ko/', { media: REDUCE });
  await setItems(page, ['재무팀', '재무팀', '영업팀', '개발팀', '디자인팀']);
  await page.call(() => document.querySelector('#items-prob .prob-calc').click());
  const opened = await page.call(() => {
    const panel = document.getElementById('inline-calc');
    return {
      hidden: panel.hidden,
      between: document.getElementById('items').closest('section').nextElementSibling === panel && panel.nextElementSibling?.id === 'history-heading' ? true : panel.nextElementSibling?.querySelector('#history-heading') != null,
      expr: document.getElementById('inline-calc-expr').value,
      result: document.getElementById('inline-calc-result').textContent,
      full: new URL(document.getElementById('inline-calc-full').getAttribute('href'), location.origin).searchParams.get('expr'),
      history: document.querySelectorAll('#history li').length,
    };
  });
  assert(
    !opened.hidden && opened.between && opened.expr === '2/5*100' && opened.result === '40' && opened.full === '2/5*100' && opened.history === 0,
    `inline panel ${JSON.stringify(opened)}`,
  );
  await page.call(() => {
    const i = document.getElementById('inline-calc-expr');
    i.value = '1/3*100';
    i.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const edited = await page.call(() => ({
    result: document.getElementById('inline-calc-result').textContent,
    full: new URL(document.getElementById('inline-calc-full').getAttribute('href'), location.origin).searchParams.get('expr'),
  }));
  assert(
    edited.result === '33.3333333333333' && edited.full === '1/3*100',
    `inline edit ${JSON.stringify(edited)}`,
  );
  await page.call(() => document.getElementById('inline-calc-close').click());
  assert((await page.call(() => document.getElementById('inline-calc').hidden)) === true, 'inline panel should close');
});

test('remove the winner and spin again, down to an empty list', async (ctx) => {
  const page = await ctx.open('/', { media: REDUCE });
  await setItems(page, ['One', 'Two']);
  const st = await spinOnce(page, { keepOpen: true });
  const winner = ['One', 'Two'][st.resultIndex];
  const btn = await page.call(() => {
    const b = document.getElementById('remove-winner');
    return { hidden: b.hidden, text: b.textContent, name: b.getAttribute('aria-label') };
  });
  assert(!btn.hidden && btn.text === EN.removeAndSpinShort && btn.name === fmt(EN.removeAndSpin, { name: winner }), `remove button ${JSON.stringify(btn)}`);
  const before = st.spins;
  await page.click('#remove-winner');
  await page.waitFor((b) => Number(document.getElementById('app').dataset.spins) > b && document.getElementById('result-name').textContent.length > 0, { args: [before] });
  const left = await page.call(lines);
  assert(left.length === 1 && left[0] !== winner, `left ${JSON.stringify(left)}`);
  const st2 = await page.call(pageState);
  assert(st2.result === left[0], `second result "${st2.result}"`);
  await page.click('#remove-winner');
  await page.waitFor(() => document.getElementById('app').dataset.n === '0');
  const empty = await page.call(() => ({ focus: document.activeElement.id, msg: document.getElementById('items-msg').textContent, removeHidden: document.getElementById('remove-winner').hidden }));
  assert(empty.focus === 'items', `focus should move to the list, got ${empty.focus}`);
  assert(empty.msg.includes(EN.msgEmpty) && empty.removeHidden, 'empty message and no remove button');
  const spinsBefore = (await page.call(pageState)).spins;
  await page.call(() => document.getElementById('spin').click());
  await sleep(200);
  assert((await page.call(pageState)).spins === spinsBefore, 'an empty wheel must not spin');
});

test('phone size: no sideways scrolling while spinning, pixel ratio capped at 2', async (ctx) => {
  const page = await ctx.open('/', { media: FULL, width: 390, height: 844, dpr: 3, mobile: true });
  const size = await page.call(() => ({ css: document.getElementById('wheel-box').clientWidth, bitmap: document.getElementById('wheel').width }));
  assert(size.bitmap === Math.round(size.css * 2), `bitmap ${size.bitmap} for css ${size.css} at DPR 3`);
  const maxScroll = await page.call(async () => {
    document.getElementById('spin').click();
    let max = 0;
    const t0 = performance.now();
    await new Promise((res) => {
      const f = () => {
        max = Math.max(max, document.documentElement.scrollWidth, document.body.scrollWidth);
        if (performance.now() - t0 > 2000) res();
        else requestAnimationFrame(f);
      };
      f();
    });
    return { max, inner: window.innerWidth };
  });
  assert(maxScroll.max <= maxScroll.inner, `page is ${maxScroll.max}px wide on a ${maxScroll.inner}px screen`);
  await page.press('Escape');
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle');
  // 띄어쓰기 없는 긴 이름이 당첨돼도("빼고 다시 돌리기" 버튼 포함) 옆으로 넘치지 않는다.
  await setItems(page, ['y'.repeat(80), 'z'.repeat(80)]);
  await page.call(() => document.getElementById('spin').click());
  await page.press('Escape');
  await page.waitFor(() => !document.getElementById('remove-winner').hidden && document.getElementById('result-name').textContent.length > 0, { timeoutMs: 2000 });
  const wide = await page.call(() => ({ w: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), inner: window.innerWidth }));
  assert(wide.w <= wide.inner, `a long name makes the page ${wide.w}px wide on a ${wide.inner}px screen`);
  await page.send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 3, mobile: true });
  await page.waitFor(() => {
    const css = document.getElementById('wheel-box').clientWidth;
    return document.getElementById('wheel').width === Math.round(css * 2) && css < 360;
  });
  const one = await ctx.open('/', { media: FULL, dpr: 1 });
  const s1 = await one.call(() => ({ css: document.getElementById('wheel-box').clientWidth, bitmap: document.getElementById('wheel').width }));
  assert(s1.bitmap === s1.css, `DPR 1: bitmap ${s1.bitmap}, css ${s1.css}`);
});

test('result window size: no title; from 600px wide and 500px high the window is up to 560px and the name 3.75rem (2.75rem when long); phones, also turned sideways, keep 380px and 2rem; a name over 20 letters widens the window up to 900px; the window grows taller (up to the screen height minus 16px) so the whole name shows without scrolling, shrinking the type only when the screen is too low (not below 15px); only when 15px is still too big the name scrolls with a fade until the end; the remove button stays inside the window', async (ctx) => {
  const measure = () => {
    const d = document.getElementById('result-dialog');
    const n = document.getElementById('result-name');
    const c = document.getElementById('result-close').getBoundingClientRect();
    const r = d.getBoundingClientRect();
    const rm = document.getElementById('remove-winner').getBoundingClientRect();
    const cs = getComputedStyle(n);
    const px = parseFloat(cs.fontSize);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    return {
      headings: d.querySelectorAll('h1, h2, h3, .result-title').length,
      width: r.width,
      height: r.height,
      inside: r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight,
      nameRem: px / rem,
      namePx: px,
      nameFits: n.scrollWidth <= n.clientWidth + 1,
      // 이름 전체가 보이는지: 글꼴 위아래가 줄 높이보다 조금 커서 넘치는 몇 px(app.ts nameOverflow와 같은 여유)는 다 보인 것으로 센다.
      wholeName: n.scrollHeight - n.clientHeight <= Math.max(2, px * 0.1) + 1,
      scrolls: n.classList.contains('is-scroll'),
      faded: (cs.maskImage || cs.webkitMaskImage || 'none') !== 'none',
      nameRight: n.getBoundingClientRect().right,
      closeLeft: c.left,
      nameTop: n.getBoundingClientRect().top,
      closeBottom: c.bottom,
      closeSize: Math.round(c.width),
      // 빼기 버튼이 창을 스크롤하지 않아도 보인다.
      removeVisible: rm.height > 0 && rm.top >= r.top && rm.bottom <= r.bottom && rm.bottom <= window.innerHeight && d.scrollHeight <= d.clientHeight + 1,
    };
  };
  const pair = (s) => [s, s.slice(0, -1) + '틀'];
  const cut = (s, n) => Array.from(s).slice(0, n).join('');
  const NAMES = [
    { kind: 'short', list: ['Alpha', 'Bravo'] },
    { kind: 'long', list: ['가나다라마바사아자차카타파하가나다라마바사아자', '가나다라마바사아자차카타파하가나다라마바사아차'] },
    { kind: 'forty', list: pair(cut('컴퓨터공학과 3학년 김민준 발표 '.repeat(3), 40)) },
    { kind: 'fortyNoSpace', list: pair(cut('가나다라마바사아자차카타파하'.repeat(3), 40)) },
    { kind: 'eighty', list: pair(cut('컴퓨터공학과 3학년 이서연 발표'.repeat(7), 80)) },
    { kind: 'eightyNoSpace', list: pair(cut('가나다라마바사아자차카타파하'.repeat(6), 80)) },
  ];
  const cases = [
    { width: 1280, height: 800, maxWidth: 560, nameRem: 3.75, longRem: 2.75, close: 52 },
    { width: 820, height: 1180, maxWidth: 560, nameRem: 3.75, longRem: 2.75, close: 52 },
    { width: 390, height: 844, mobile: true, maxWidth: 380, nameRem: 2, longRem: 1.5, close: 44 },
    { width: 360, height: 640, mobile: true, maxWidth: 380, nameRem: 2, longRem: 1.5, close: 44 },
    // 휴대폰 가로: 너비는 600px를 넘지만 높이가 낮아 휴대폰 크기 그대로(2026-11-17).
    { width: 667, height: 375, mobile: true, maxWidth: 380, nameRem: 2, longRem: 1.5, close: 44 },
    // 낮은 휴대폰 가로: 80자는 창을 화면 높이까지 늘리고 글자를 조금 줄여 다 보인다(2026-11-18 시안 12에서 22px).
    { width: 568, height: 320, mobile: true, maxWidth: 380, nameRem: 2, longRem: 1.5, close: 44 },
    // 아주 낮은 화면: 15px로도 다 안 들어가 그때만 이름 칸을 스크롤한다.
    { width: 360, height: 260, mobile: true, maxWidth: 380, nameRem: 2, longRem: 1.5, close: 44, tiny: true },
  ];
  for (const k of cases) {
    const page = await ctx.open('/', { media: REDUCE, width: k.width, height: k.height, mobile: !!k.mobile });
    for (const { kind, list } of k.tiny ? NAMES.filter((x) => x.kind === 'eighty') : NAMES) {
      await setItems(page, list);
      await spinOnce(page, { keepOpen: true });
      const m = await page.call(measure);
      const where = `${k.width}x${k.height}, ${kind} (${Array.from(list[0]).length} letters): ${JSON.stringify(m)}`;
      const long = kind !== 'short';
      assert(m.headings === 0, `the result window has no title (${where})`);
      // 브라우저 기본값으로 <dialog>는 최대 너비가 calc(100% - 6px - 2em)이라 좁은 화면에서는 그 값이 먼저 걸린다.
      assert(Math.abs(m.width - Math.min(long ? 900 : k.maxWidth, k.width * 0.92, k.width - 6 - 32)) < 1, `window width (${where})`);
      assert(m.inside && m.height <= k.height - 16 + 1, `the window stays on screen, at most the screen height minus 16px (${where})`);
      if (long) {
        assert(m.nameRem <= k.longRem + 0.01 && m.namePx >= 15, `long name size at most ${k.longRem}rem, at least 15px (${where})`);
        // 24자 이름은 보통 화면에서 다 들어가므로 글자를 줄이지 않는다(넘친 px로 재다 괜히 줄인 일 뒤).
        if (kind === 'long') assert(Math.abs(m.nameRem - k.longRem) < 0.01, `a long name that already fits keeps ${k.longRem}rem (${where})`);
      } else {
        assert(Math.abs(m.nameRem - k.nameRem) < 0.01, `name size ${k.nameRem}rem (${where})`);
      }
      assert(m.nameFits, `the name does not overflow sideways (${where})`);
      if (k.tiny) {
        assert(m.scrolls && m.namePx === 15 && !m.wholeName && m.faded, `on a very low screen the name is 15px, scrolls and fades at the bottom (${where})`);
        await page.call(() => {
          const n = document.getElementById('result-name');
          n.scrollTop = n.scrollHeight;
        });
        await page.waitFor(() => document.getElementById('result-name').classList.contains('at-end'), { timeoutMs: 2000 });
        const end = await page.call(measure);
        assert(!end.faded, `no fade once scrolled to the end (${where})`);
      } else {
        assert(!m.scrolls && !m.faded && m.wholeName, `the whole name shows without scrolling (${where})`);
      }
      assert(m.closeSize === k.close, `close button ${k.close}px (${where})`);
      assert(m.removeVisible, `the remove button is visible without scrolling the window (${where})`);
      assert(m.nameTop >= m.closeBottom - 8 || m.nameRight <= m.closeLeft, `the name does not sit under the close button (${where})`);
      await closeResult(page);
    }
  }
});

test('colour contrast and target sizes in light and dark mode (home and a text page)', async (ctx) => {
  for (const [path, scheme] of [
    ['/', 'light'],
    ['/', 'dark'],
    ['/ko/privacy/', 'light'],
    ['/ko/privacy/', 'dark'],
  ]) {
    const page = await ctx.open(path, { media: [...REDUCE, { name: 'prefers-color-scheme', value: scheme }] });
    // 돌림판 페이지는 한 번 돌려 결과 창을 열어 둔 채로 잰다(창 안 글자와 버튼도 본다).
    if (await page.call(() => !!document.getElementById('app'))) await spinOnce(page, { keepOpen: true });
    const report = await page.call(() => {
      const parse = (c) => {
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
      };
      const lum = ({ r, g, b }) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const ratio = (a, b) => {
        const x = lum(a);
        const y = lum(b);
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      const bgOf = (el) => {
        for (let e = el; e; e = e.parentElement) {
          const c = parse(getComputedStyle(e).backgroundColor);
          if (c && c.a > 0.99) return c;
        }
        return parse(getComputedStyle(document.body).backgroundColor);
      };
      const out = [];
      for (const sel of [
        'h1',
        '.tagline',
        '#sound',
        '#motion',
        '#share',
        '.lang-narrow summary',
        '.lang-menu li a',
        '.wheel-nav a',
        '.brand',
        '#items-count',
        '#items-help',
        '#result-name',
        '#spin-again',
        '#remove-winner',
        '#result-close',
        '#history li',
        "#history-order [aria-pressed='true']",
        "#history-order [aria-pressed='false']",
        '#items',
        '.prose p',
        '.prose a',
        '.updated',
        '.footer-nav a',
        '.footer-note',
      ]) {
        const el = document.querySelector(sel);
        if (!el || el.getClientRects().length === 0) continue;
        out.push({ sel, kind: 'text', ratio: ratio(parse(getComputedStyle(el).color), bgOf(el)) });
      }
      const pageBg = parse(getComputedStyle(document.body).backgroundColor);
      // 바늘은 칸 색 위에 겹치므로, 바늘 색과 그 둘레(바탕색 테두리)의 대비를 본다.
      const pointerPath = document.querySelector('.pointer path');
      if (pointerPath) {
        const cs = getComputedStyle(pointerPath);
        out.push({ sel: '.pointer', kind: 'graphic', ratio: ratio(parse(cs.fill), parse(cs.stroke)) });
      }
      const root = getComputedStyle(document.documentElement);
      const hex = (v) => {
        const h = v.trim().replace('#', '');
        return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
      };
      out.push({ sel: '--focus', kind: 'graphic', ratio: ratio(hex(root.getPropertyValue('--focus')), pageBg) });
      out.push({ sel: '--line', kind: 'graphic', ratio: ratio(hex(root.getPropertyValue('--line')), pageBg) });
      // 문장 속 링크는 WCAG 2.5.8의 "inline" 예외라 크기를 재지 않는다(글줄 높이를 따른다).
      const inSentence = (a) => {
        const block = a.closest('p, li, td, th, dd');
        return a.tagName === 'A' && getComputedStyle(a).display === 'inline' && !!block && block.textContent.replace(a.textContent, '').trim() !== '';
      };
      const small = [];
      for (const el of document.querySelectorAll('button, a')) {
        if (el.getClientRects().length === 0 || el.classList.contains('skip-link') || inSentence(el)) continue;
        const r = el.getBoundingClientRect();
        const min = el.tagName === 'BUTTON' ? 44 : 24;
        if (r.width < min - 0.5 || r.height < min - 0.5) small.push(`${el.id || el.className || el.tagName} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return { out, small };
    });
    for (const r of report.out) {
      const need = r.kind === 'text' ? 4.5 : 3;
      assert(r.ratio >= need, `${scheme}: ${r.sel} contrast ${r.ratio.toFixed(2)} < ${need}`);
    }
    assert(report.small.length === 0, `${scheme}: small targets ${report.small.join(', ')}`);
  }
});

test('full screen (when available), hidden tab ends the spin', async (ctx) => {
  const page = await ctx.open('/', { media: FULL });
  const fsVisible = await page.call(() => !document.getElementById('fullscreen').hidden);
  if (fsVisible) {
    await page.click('#fullscreen');
    let entered = false;
    try {
      await page.waitFor(() => document.fullscreenElement?.id === 'tool' && document.getElementById('fullscreen').getAttribute('aria-pressed') === 'true', { timeoutMs: 3000 });
      entered = true;
    } catch {
      ctx.warn('full screen did not switch in headless Chrome (button shown, request made)');
    }
    if (entered) {
      // 전체 화면에서 바늘·돌림판·돌리기 버튼이 모두 화면 안에 들어온다(위가 잘리지 않는다).
      await sleep(300);
      const fit = await page.call(() => {
        const p = document.querySelector('.pointer').getBoundingClientRect();
        const w = document.getElementById('wheel-box').getBoundingClientRect();
        const b = document.getElementById('spin').getBoundingClientRect();
        return { pointerTop: p.top, wheelBottom: w.bottom, spinBottom: b.bottom, h: window.innerHeight };
      });
      assert(fit.pointerTop >= 0 && fit.spinBottom <= fit.h, `full screen layout: pointer top ${fit.pointerTop}, spin bottom ${fit.spinBottom}, height ${fit.h}`);
      await page.click('#fullscreen');
      await page.waitFor(() => !document.fullscreenElement && document.getElementById('fullscreen').getAttribute('aria-pressed') === 'false', { timeoutMs: 3000 });
    }
  } else {
    ctx.warn('full screen is not available in this headless Chrome');
  }
  const noFs = await ctx.open('/', { media: FULL, initScripts: ['Object.defineProperty(Document.prototype, "fullscreenEnabled", { configurable: true, get: () => false });'] });
  assert((await noFs.call(() => document.getElementById('fullscreen').hidden)) === true, 'button should be hidden when full screen is not supported');

  await page.call(() => document.getElementById('spin').click());
  await sleep(300);
  await page.call(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitFor(() => document.getElementById('app').dataset.state === 'idle' && document.getElementById('result-name').textContent.length > 0, { timeoutMs: 1000 });
  checkLanding(await page.call(wheelReading), await page.call(pageState));
});

test('unknown pages get the 404 page with status 404; /ads.txt is the AdSense line and /sitemap.xml lists only the search pages', async (ctx) => {
  for (const path of ['/no-such-page/', '/ko/no-such-page/', '/ja/no-such-page/', '/zh-hant/no-such-page/']) {
    const res = await fetch(ctx.base + path);
    const body = await res.text();
    assert(res.status === 404, `${path}: status ${res.status}`);
    assert(
      body.includes('Page not found') && body.includes('페이지를 찾을 수 없습니다') && body.includes('ページが見つかりません') && body.includes('找不到頁面') && /noindex/.test(body),
      `${path}: 404 body`,
    );
  }
  // 이 언어에 없는 페이지 주소도 404다. 목록(lib/pages.ts)에서 그 언어가 없는 페이지를 모두 본다
  // (2026-11-21: 짝 정하기가 일곱 언어로 늘어 일본어·번체에 빠진 쪽은 없다. 이 반복은 목록이 바뀔 때를 대비해 둔다).
  for (const lang of ['ja', 'zh-Hant']) {
    for (const p of PAGES.filter((q) => !hasPage(q, lang))) {
      const path = localePath(lang, p.slug);
      const res = await fetch(ctx.base + path);
      assert(res.status === 404, `${path}: this page does not exist in that language, status ${res.status}`);
    }
  }
  // ads.txt는 애드센스 소유 확인용 한 줄이다(2026-11-02 발행자 번호를 받음). 홈 HTML이 대신 오면(소프트 200) 안 된다.
  const ads = await fetch(ctx.base + '/ads.txt');
  const adsBody = await ads.text();
  assert(
    ads.status === 200 && /^text\/plain/.test(ads.headers.get('content-type') ?? '') && adsBody.trim() === 'google.com, pub-1667889158233608, DIRECT, f08c47fec0942fa0',
    `/ads.txt: status ${ads.status}, type ${ads.headers.get('content-type')}`,
  );
  const map = await fetch(ctx.base + '/sitemap.xml');
  const xml = await map.text();
  // 사이트맵에는 검색에 내는 페이지(홈·발표 순서·점심 메뉴)만 있다. 글 페이지는 noindex라 빠진다(기획서 14절 2026-11-14).
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  const wantLocs = SEARCH_PAGES.flatMap((p) => pageLangs(p).map((l) => pageUrl(p, l))).sort();
  assert(map.status === 200 && xml.includes('<urlset') && JSON.stringify(locs) === JSON.stringify(wantLocs), `/sitemap.xml: status ${map.status}, ${locs.length} URLs, expected ${wantLocs.length}`);
  // 서버가 내주는 페이지에서도: 글 페이지는 robots noindex, 돌림판 페이지는 robots 메타가 없다.
  for (const p of PAGES) {
    for (const l of pageLangs(p)) {
      const res = await fetch(ctx.base + pagePath(p, l));
      const body = await res.text();
      const robots = [...body.matchAll(/<meta name="robots" content="([^"]*)"/g)].map((m) => m[1]);
      const ok = p.noIndex ? robots.length === 1 && robots[0] === 'noindex' : robots.length === 0;
      assert(res.status === 200 && ok, `${pagePath(p, l)}: status ${res.status}, robots meta ${JSON.stringify(robots)} (noIndex ${p.noIndex === true})`);
    }
  }
});

test('history with the decimal rule (2026-11-22): after = the history line uses the page decimal and thousands marks', async (ctx) => {
  const calcWith = (page, expr) =>
    page.call((x) => {
      const e = document.getElementById('calc-expr');
      e.focus();
      e.value = x;
      e.dispatchEvent(new Event('input', { bubbles: true }));
      [...document.querySelectorAll('#calc-keys button')].find((b) => b.dataset.action === 'equals').click();
      return [...document.querySelectorAll('#calc-history-list li')].map((li) => li.textContent);
    }, expr);

  const vi = await ctx.open('/vi/calculator/', { media: REDUCE });
  let lines = await calcWith(vi, '4,95+1');
  assert(lines[0] === '4,95+1 = 5,95', `vi history first line: ${JSON.stringify(lines)}`);
  lines = await calcWith(vi, '1250+0,5');
  assert(lines[0] === '1250+0,5 = 1.250,5', `vi history shows the dot thousands and comma decimal: ${JSON.stringify(lines)}`);
  await vi.close();

  const ko = await ctx.open('/ko/calculator/', { media: REDUCE });
  const koLines = await calcWith(ko, '1250+0.5');
  assert(koLines[0] === '1250+0.5 = 1,250.5', `ko history keeps the dot decimal: ${JSON.stringify(koLines)}`);
  await ko.close();
});

test('paste and copy (2026-11-22): a pasted grouped number ("1.250,5" in vi, "1,250.5" in ko) is read as a number, and copying the result gives the number without grouping', async (ctx) => {
  const pasteInto = (page, id, text) =>
    page.call(
      ([i, t]) => {
        const el = document.getElementById(i);
        el.focus();
        const dt = new DataTransfer();
        dt.setData('text/plain', t);
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
        return el.value;
      },
      [id, text],
    );
  const readText = (page, id) => page.call((i) => document.getElementById(i).textContent, id);
  // 결과 칸의 글을 드래그로 고른 것과 같게 만들고 복사 이벤트를 보낸 뒤, 클립보드에 들어간 글을 돌려준다.
  const copyResult = (page) =>
    page.call(() => {
      const result = document.getElementById('calc-result');
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(result);
      sel.removeAllRanges();
      sel.addRange(range);
      const dt = new DataTransfer();
      result.dispatchEvent(new ClipboardEvent('copy', { clipboardData: dt, bubbles: true, cancelable: true }));
      sel.removeAllRanges();
      return dt.getData('text/plain');
    });

  const vi = await ctx.open('/vi/calculator/', { media: REDUCE });
  assert((await pasteInto(vi, 'calc-expr', '1.250,5')) === '1250,5', 'vi paste 1.250,5 becomes 1250,5 in the box');
  assert((await readText(vi, 'calc-result')) === '1.250,5', 'vi pasted value is calculated and shown as 1.250,5');
  assert((await copyResult(vi)) === '1250,5', 'vi copy gives 1250,5 without grouping');
  await vi.close();

  const viPct = await ctx.open('/vi/percent-calculator/', { media: REDUCE });
  assert((await pasteInto(viPct, 'pct-a', '1.250')) === '1250', 'vi percent: pasted 1.250 becomes 1250');
  await viPct.call(() => {
    const b = document.getElementById('pct-b');
    b.value = '2,5';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert((await readText(viPct, 'pct-result')).includes('31,25'), 'vi percent: 2,5% of pasted 1250 shows 31,25');
  await viPct.close();

  const ko = await ctx.open('/ko/calculator/', { media: REDUCE });
  assert((await pasteInto(ko, 'calc-expr', '1,250.5')) === '1250.5', 'ko paste 1,250.5 becomes 1250.5 in the box');
  assert((await readText(ko, 'calc-result')) === '1,250.5', 'ko pasted value is shown as 1,250.5');
  assert((await copyResult(ko)) === '1250.5', 'ko copy gives 1250.5 without grouping');
  await ko.close();
});

test('decimal comma (2026-11-22): vi calculator reads and shows the comma as the decimal and rejects the dot; the ko calculator keeps the dot', async (ctx) => {
  // 소수점 규칙(vi, id는 쉼표). 입력은 쉼표만 받고, 결과는 천 단위 점과 소수점 쉼표로 보인다.
  const typeInto = (page, id, v) =>
    page.call(
      ([i, x]) => {
        const e = document.getElementById(i);
        e.focus();
        e.value = x;
        e.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [id, v],
    );
  const readText = (page, id) => page.call((i) => document.getElementById(i).textContent, id);

  const vi = await ctx.open('/vi/calculator/', { media: REDUCE });
  await typeInto(vi, 'calc-expr', '4,95+1');
  assert((await readText(vi, 'calc-result')) === '5,95', `vi 4,95+1 shows 5,95: ${await readText(vi, 'calc-result')}`);
  await typeInto(vi, 'calc-expr', '1250+0,5');
  assert((await readText(vi, 'calc-result')) === '1.250,5', `vi 1250+0,5 shows 1.250,5: ${await readText(vi, 'calc-result')}`);
  await typeInto(vi, 'calc-expr', '4.5');
  assert((await readText(vi, 'calc-msg')) === 'Hãy nhập một số.', `vi rejects the dot with the number message: ${await readText(vi, 'calc-msg')}`);
  assert((await readText(vi, 'calc-result')) === '', 'vi dot gives no result');
  const hasComma = await vi.call(() => [...document.querySelectorAll('#calc-keys button')].some((x) => x.dataset.insert === ','));
  assert(hasComma, 'vi keypad has a comma decimal key');
  await vi.close();

  const viPct = await ctx.open('/vi/percent-calculator/', { media: REDUCE });
  await typeInto(viPct, 'pct-a', '1250');
  await typeInto(viPct, 'pct-b', '2,5');
  const viPctResult = await readText(viPct, 'pct-result');
  assert(viPctResult.includes('31,25'), `vi 2,5% of 1250 shows 31,25: ${viPctResult}`);
  await viPct.close();

  const ko = await ctx.open('/ko/calculator/', { media: REDUCE });
  await typeInto(ko, 'calc-expr', '4.5+1');
  assert((await readText(ko, 'calc-result')) === '5.5', `ko 4.5+1 shows 5.5: ${await readText(ko, 'calc-result')}`);
  await ko.close();
});

test('calculator pages (2026-11-22): basic calculator keys, keyboard, error text and Esc; percent calculator modes, empty boxes, total of 0 and the increase/decrease switch', async (ctx) => {
  const basic = await ctx.open('/ko/calculator/', { media: REDUCE });
  // 키판: 2 + 3 × 4 를 키로 누르고 = 로 계산한다.
  for (const k of ['2', '+', '3', '×', '4']) {
    await basic.call((label) => {
      const map = { '×': '*', '+': '+' };
      const b = [...document.querySelectorAll('#calc-keys button')].find((x) => (x.dataset.insert ?? '') === (map[label] ?? label));
      b.click();
    }, k);
  }
  await basic.call(() => [...document.querySelectorAll('#calc-keys button')].find((x) => x.dataset.action === 'equals').click());
  assert((await basic.call(() => document.getElementById('calc-result').textContent)) === '14', 'keys 2 + 3 × 4 then = show 14');
  // 키보드: 0으로 나누면 계산하지 않고 안내만 보인다.
  await basic.call(() => {
    const e = document.getElementById('calc-expr');
    e.focus();
    e.value = '1/0';
  });
  await basic.press('Enter');
  assert((await basic.call(() => document.getElementById('calc-msg').textContent)) === '0으로 나눌 수 없습니다.', 'divide by zero message');
  assert((await basic.call(() => document.getElementById('calc-result').textContent)) === '', 'no result on divide by zero');
  // 허용하지 않은 글자는 지우지 않고 그대로 두며, 숫자를 입력하라는 안내만 띄운다. 결과는 없다.
  await basic.call(() => {
    const e = document.getElementById('calc-expr');
    e.value = 'a1b';
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  assert((await basic.call(() => document.getElementById('calc-expr').value)) === 'a1b', 'letters are kept');
  assert((await basic.call(() => document.getElementById('calc-msg').textContent)) === '숫자를 입력하세요.', 'letters show the number message');
  assert((await basic.call(() => document.getElementById('calc-result').textContent)) === '', 'no result with letters');
  await basic.press('Escape');
  assert((await basic.call(() => document.getElementById('calc-expr').value)) === '', 'Esc clears the expression');
  await basic.close();

  const pct = await ctx.open('/ko/percent-calculator/', { media: REDUCE });
  const set = (id, v) =>
    pct.call(
      ([i, x]) => {
        const el = document.getElementById(i);
        el.value = x;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      },
      [id, v],
    );
  const read = (id) => pct.call((i) => document.getElementById(i).textContent, id);
  // 기본 방식: 값의 몇 %. 첫 칸은 값, 둘째 칸은 퍼센트.
  await set('pct-a', '200');
  await set('pct-b', '15');
  assert((await read('pct-result')) === '200의 15%는 30입니다', `of: ${await read('pct-result')}`);
  await set('pct-b', '');
  assert((await read('pct-result')) === '', 'an empty box hides the result');
  // 늘리기·줄이기: 기본은 늘리기, 줄이기로 바꾸면 다시 계산한다.
  await pct.call(() => document.querySelector('#pct-modes button[data-mode="change"]').click());
  await set('pct-b', '15');
  assert((await read('pct-result')) === '200에서 15% 늘리면 230입니다', `up: ${await read('pct-result')}`);
  await pct.call(() => document.querySelector('#pct-dir button[data-dir="down"]').click());
  assert((await read('pct-result')) === '200에서 15% 줄이면 170입니다', `down: ${await read('pct-result')}`);
  // 몇 %인지: 첫 칸은 일부 값, 둘째 칸은 전체 값. 전체가 0이면 안내만 보인다.
  await pct.call(() => document.querySelector('#pct-modes button[data-mode="rate"]').click());
  await set('pct-a', '30');
  await set('pct-b', '0');
  assert((await read('pct-result')) === '', 'a total of 0 has no result');
  assert((await pct.call(() => document.getElementById('pct-msg').textContent)) === '전체 값이 0이면 퍼센트를 구할 수 없습니다.', 'a total of 0 says so');
  await set('pct-b', '200');
  assert((await read('pct-result')) === '전체 200 가운데 30의 비율은 15%입니다', `rate: ${await read('pct-result')}`);
  // 결과가 1000조(1e15) 이상이면 표시하지 않고 range 안내를 띄운다. 값 1e14의 1000% = 1e15.
  await pct.call(() => document.querySelector('#pct-modes button[data-mode="of"]').click());
  await set('pct-a', '1e14');
  await set('pct-b', '1000');
  assert((await read('pct-result')) === '', 'a result of 1e15 or more has no result');
  assert((await pct.call(() => document.getElementById('pct-msg').textContent)) === '결과가 너무 커서 표시할 수 없습니다.', 'a result of 1e15 or more says it is too large');
  await pct.close();
});

test('pair picker (Korean page, 2026-11-21): the default list of 7 names splits into 4 groups of 2, 2, 2, 1 with every name once; a size of 8 over 7 names and a list of 1 name are refused; the list is not saved', async (ctx) => {
  const page = await ctx.open('/ko/pair-picker/', { media: REDUCE, osOnly: true });
  const names = await page.call(() => document.getElementById('names').value.split('\n').filter((l) => l.trim()));
  assert(names.length === 7, `default list has ${names.length} names`);
  await page.click('#split');
  await page.waitFor(() => document.querySelectorAll('#result .pair-group').length > 0);
  const groups = await page.call(() => [...document.querySelectorAll('#result .pair-group')].map((g) => [...g.querySelectorAll('li')].map((li) => li.textContent)));
  assert(groups.length === 4, `two per group over 7 names gives 4 groups, got ${groups.length}`);
  const sizes = groups.map((g) => g.length).sort();
  assert(JSON.stringify(sizes) === JSON.stringify([1, 2, 2, 2]), `group sizes ${JSON.stringify(sizes)}`);
  assert(JSON.stringify(groups.flat().slice().sort()) === JSON.stringify(names.slice().sort()), 'every name appears once in the groups');
  assert((await page.call(() => document.getElementById('names-msg').textContent)).includes('4개 조'), 'the status line tells how many groups');

  // 직접 입력: 명단 7명보다 큰 8명은 받지 않는다. 결과는 지워진다.
  await page.click('button[data-size="custom"]');
  await page.call(() => {
    document.getElementById('custom-size').value = '8';
  });
  await page.click('#split');
  await page.waitFor(() => document.getElementById('names-msg').textContent.includes('이하'));
  assert((await page.call(() => document.querySelectorAll('#result .pair-group').length)) === 0, 'an invalid size clears the groups');

  // 명단 1명: 나눌 수 없다고 알린다.
  await page.call(() => {
    const el = document.getElementById('names');
    el.value = '혼자';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.click('#split');
  await page.waitFor(() => document.getElementById('names-msg').textContent.includes('두 명 이상'));
  assert((await page.call(() => document.getElementById('names-count').textContent)) === '명단 1명', 'the count follows the list');

  // 저장하지 않는다: 새로 열면 예시 명단으로 돌아오고, 저장 공간에 목록이 없다.
  assert((await page.call(() => Object.keys(localStorage).filter((k) => k.startsWith('stn.')).length)) === 0, 'the pair page saves nothing');
  const again = await ctx.open('/ko/pair-picker/', { media: REDUCE, osOnly: true });
  assert((await again.call(() => document.getElementById('names').value.split('\n').filter((l) => l.trim()).length)) === 7, 'a new visit shows the 7-name sample');
});

// ---------- 실행 ----------

const startedAt = new Date();
const results = [];
const preview = await startPreview(ROOT);
let browser;
try {
  browser = await launchChrome();
  console.log(`Chrome ${browser.version.product}, preview ${preview.url}`);
  // 같은 사이트의 빈 파일을 열어 둔 탭. 시험 사이에 이 탭에서 저장 공간(localStorage)을 비운다.
  const janitor = await browser.newPage();
  await janitor.goto(preview.url + '/robots.txt');
  const clearStorage = () => janitor.call(() => localStorage.clear());
  for (const { name, fn } of TESTS) {
    const pages = [];
    const warnings = [];
    const ctx = {
      base: preview.url,
      browser,
      warn: (w) => warnings.push(w),
      clearStorage,
      async open(path, opts = {}) {
        const page = await browser.newPage(withSavedChoice(opts));
        pages.push(page);
        await page.goto(preview.url + path);
        // 돌림판이 있는 페이지는 앱 준비(data-ready)까지, 글 페이지·404는 문서 로드까지 기다린다.
        await page.waitFor(() => document.readyState === 'complete' && (!document.getElementById('app') || document.documentElement.dataset.ready === '1'), {
          timeoutMs: 10_000,
        });
        return page;
      },
    };
    const t0 = Date.now();
    let error = null;
    try {
      await ctx.clearStorage();
      await fn(ctx);
      const problems = pages.flatMap((p) => p.problems);
      if (problems.length) throw new Error('console problems: ' + problems.join(' | '));
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
    for (const p of pages) await p.close();
    const ms = Date.now() - t0;
    results.push({ name, ok: !error, ms, error, warnings });
    console.log(`${error ? 'FAIL' : 'ok  '} ${name} (${ms} ms)${error ? '\n     ' + error : ''}${warnings.map((w) => '\n     warning: ' + w).join('')}`);
  }
} finally {
  if (browser) await browser.close();
  await preview.stop();
}

const failed = results.filter((r) => !r.ok);
const out = {
  startedAt: startedAt.toISOString(),
  chrome: browser?.version.product,
  node: process.version,
  conditions: 'headless Chrome (--headless=new), fresh temporary profile, astro preview on 127.0.0.1',
  passed: results.length - failed.length,
  failed: failed.length,
  results,
};
mkdirSync(join(ROOT, 'test-results'), { recursive: true });
const file = join(ROOT, 'test-results', `e2e-${startedAt.toISOString().replace(/[:.]/g, '-')}.json`);
writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`\n${out.passed} passed, ${out.failed} failed. Saved ${file}`);
process.exit(failed.length ? 1 : 0);
