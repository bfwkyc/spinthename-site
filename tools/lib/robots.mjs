// robots.txt를 읽어 로봇 하나가 주소 하나에 들어갈 수 있는지 계산하는 순수 함수(빌드 검사·단위 시험용).
// 규칙은 RFC 9309 기준이다: 로봇 이름이 맞는 묶음이 있으면 그 묶음만 쓰고, 없으면 "*" 묶음을 쓴다.
// 묶음 안에서는 가장 긴(구체적인) 규칙이 이기고, 길이가 같으면 Allow가 이긴다. "*"(아무 글자)와 "$"(끝)도 읽는다.
// 네이버(Yeti)는 robots.txt 표준(RFC 9309)을 따른다고 밝혔다(research_notes\네이버 한국어만 노출 조사, 2026-11-14).

/** robots.txt 글 → [{ agents: ['yeti'], rules: [{ allow: true, path: '/' }] }] (로봇 이름은 소문자). */
export function parseRobots(text) {
  const groups = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === 'user-agent') {
      if (!lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === 'allow' || key === 'disallow') current.rules.push({ allow: key === 'allow', path: value });
  }
  return groups;
}

/** 규칙 경로(* 와 $ 포함)가 주소 경로와 맞는지. */
function ruleMatches(rulePath, path) {
  if (rulePath === '') return false;
  const anchored = rulePath.endsWith('$');
  const body = anchored ? rulePath.slice(0, -1) : rulePath;
  const re = new RegExp('^' + body.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (anchored ? '$' : ''));
  return re.test(path);
}

/**
 * 표준과 다르게 읽는 로봇을 흉내 낸다: 규칙을 적힌 차례대로 보고 처음 맞는 규칙을 따른다.
 * merge가 true면 자기 이름 묶음과 "*" 묶음을 파일 차례대로 함께 본다(묶음을 합쳐 읽는 로봇).
 * 2026-11-14 네이버 검사기가 `Allow: /` 뒤의 `Disallow: /ja/`를 따르지 않은 일 뒤에 더했다(성과 45절).
 */
export function isAllowedFirstMatch(text, agent, path, { merge = false } = {}) {
  const groups = parseRobots(text);
  const name = agent.toLowerCase();
  const own = groups.filter((g) => g.agents.includes(name));
  const use = merge ? groups.filter((g) => g.agents.includes(name) || g.agents.includes('*')) : own.length ? own : groups.filter((g) => g.agents.includes('*'));
  for (const g of use) for (const r of g.rules) if (ruleMatches(r.path, path)) return r.allow;
  return true;
}

/**
 * 또 다른 읽기: 자기 이름 묶음과 "*" 묶음을 합치고, 맞는 Allow가 하나라도 있으면 허용(없고 Disallow가 맞으면 막음).
 * 2026-11-14 02:36 파일(Yeti 묶음 맨 위, `*` 묶음에 `Allow: /`)도 네이버 검사기가 `/ja/` "수집 가능"으로 읽은 뒤 더했다(성과 45절).
 */
export function isAllowedAllowWins(text, agent, path) {
  const name = agent.toLowerCase();
  const rules = parseRobots(text)
    .filter((g) => g.agents.includes(name) || g.agents.includes('*'))
    .flatMap((g) => g.rules)
    .filter((r) => ruleMatches(r.path, path));
  if (rules.some((r) => r.allow)) return true;
  return !rules.some((r) => !r.allow);
}

/** 네 가지 읽는 방식(표준, 차례대로, 묶음 합쳐 차례대로, 묶음 합쳐 Allow 우선)이 모두 같은 답을 내면 그 답, 다르면 null. */
export function allowedEverywhere(text, agent, path) {
  const answers = [
    isAllowed(text, agent, path),
    isAllowedFirstMatch(text, agent, path),
    isAllowedFirstMatch(text, agent, path, { merge: true }),
    isAllowedAllowWins(text, agent, path),
  ];
  return answers.every((a) => a === answers[0]) ? answers[0] : null;
}

/** 로봇(agent, 예: 'Yeti')이 경로(path, 예: '/ja/')를 읽어도 되는지(RFC 9309 방식). 맞는 규칙이 없으면 허용. */
export function isAllowed(text, agent, path) {
  const groups = parseRobots(text);
  const name = agent.toLowerCase();
  const own = groups.filter((g) => g.agents.includes(name));
  const use = own.length ? own : groups.filter((g) => g.agents.includes('*'));
  let best = null;
  for (const g of use) {
    for (const r of g.rules) {
      if (!ruleMatches(r.path, path)) continue;
      if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow && !best.allow)) best = r;
    }
  }
  return best ? best.allow : true;
}
