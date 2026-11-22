// 계산 기록 순수 함수. DOM, 저장소(localStorage 등), 언어 문구에 의존하지 않는다. 기록은 화면 메모리에만 둔다.
// 목록은 새 것이 앞(첫 줄)이다. 최대 HISTORY_MAX개를 넘으면 가장 오래된 것부터 버린다.

export const HISTORY_MAX = 50;

export interface HistoryEntry {
  /** 계산한 식(앞뒤 공백을 뺀 글). */
  expr: string;
  /** 화면에 보인 결과 글(천 단위 쉼표 포함). */
  result: string;
}

/** 새 것이 앞에 오는 기록 목록. 바꾸지 않고 새 배열을 돌려준다. */
export type HistoryList = readonly HistoryEntry[];

/**
 * 기록 한 줄을 앞에 더한다.
 * - 식이나 결과가 비어 있으면 더하지 않는다(빈 식, 오류 결과는 호출하는 쪽에서도 걸러진다).
 * - 바로 앞 기록과 식·결과가 같으면 더하지 않는다(연속 중복 방지).
 * - 더한 뒤 HISTORY_MAX개를 넘으면 가장 오래된 것을 버린다.
 */
export function addHistoryEntry(list: HistoryList, entry: HistoryEntry): HistoryList {
  const expr = entry.expr.trim();
  const result = entry.result.trim();
  if (expr === '' || result === '') return list;
  const newest = list[0];
  if (newest !== undefined && newest.expr === expr && newest.result === result) return list;
  return [{ expr, result }, ...list].slice(0, HISTORY_MAX);
}

/** 기록 전부 지운다. */
export function clearHistory(): HistoryList {
  return [];
}

/** 화면에 보일 한 줄: "식 = 결과". */
export function formatHistoryLine(entry: HistoryEntry): string {
  return `${entry.expr} = ${entry.result}`;
}
