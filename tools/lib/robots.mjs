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

/** 로봇(agent, 예: 'Yeti')이 경로(path, 예: '/ja/')를 읽어도 되는지. 맞는 규칙이 없으면 허용. */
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
