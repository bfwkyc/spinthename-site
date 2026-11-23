// 돌림판 항목마다 뽑힐 확률을 글로 적는 도우미. 순수 함수만 둔다(브라우저 코드와 단위 시험이 같이 쓴다).
// 확률은 돌림판에 올라가는 항목 기준이다. 항목 수를 n, 같은 이름이 있는 줄 수를 c라 하면 확률은 c/n이고,
// 퍼센트는 Math.round로 정수로 만든다. 문구는 lib/text.ts의 Strings 키이고, 실제 글은 app.ts가 fmt로 채운다.

/** 확률 줄의 문구 키(text.ts Strings). */
export type ProbKey = 'probSameAll' | 'probDupe' | 'probRest' | 'probNote';

export interface ProbLine {
  key: ProbKey;
  /** 문구의 {자리}에 넣을 값. name은 항목 이름(글자 그대로 넣는다), c는 줄 수, p는 퍼센트. */
  vars: Record<string, string | number>;
  /** 계산 보기 버튼이 여는 계산식(예: 2/5*100). 반올림하지 않은 값이다. 반올림 안내 줄에는 없다. */
  formula?: string;
}

/** 줄 수 c, 전체 n일 때 정수 퍼센트. */
export function percent(count: number, n: number): number {
  return Math.round((100 * count) / n);
}

/**
 * 목록(돌림판 항목 배열)에 적을 확률 줄들.
 * - 항목이 없으면 줄이 없다.
 * - 같은 이름이 없으면 "모든 항목: 각 p%로 같음" 한 줄.
 * - 같은 이름이 있으면 그 이름마다 한 줄씩, 한 번씩만 있는 항목이 있으면 "그 밖의 항목" 한 줄을 더한다.
 * - 줄이 두 개 이상 나오면 반올림 안내 줄을 마지막에 더한다.
 */
export function probabilityLines(items: readonly string[]): ProbLine[] {
  const n = items.length;
  if (n === 0) return [];
  const counts = new Map<string, number>();
  for (const name of items) counts.set(name, (counts.get(name) ?? 0) + 1);
  const dupes = [...counts].filter(([, c]) => c > 1);
  if (dupes.length === 0) return [{ key: 'probSameAll', vars: { p: percent(1, n) }, formula: `1/${n}*100` }];
  const lines: ProbLine[] = dupes.map(([name, c]) => ({ key: 'probDupe', vars: { name, c, p: percent(c, n) }, formula: `${c}/${n}*100` }));
  const dupeTotal = dupes.reduce((sum, [, c]) => sum + c, 0);
  if (n - dupeTotal > 0) lines.push({ key: 'probRest', vars: { p: percent(1, n) }, formula: `1/${n}*100` });
  if (lines.length >= 2) lines.push({ key: 'probNote', vars: {} });
  return lines;
}

/** 뽑힌 항목(이름 label)의 정수 퍼센트. 목록에 없으면 null. */
export function winnerPercent(items: readonly string[], label: string): number | null {
  const n = items.length;
  if (n === 0) return null;
  const c = items.filter((name) => name === label).length;
  if (c === 0) return null;
  return percent(c, n);
}
