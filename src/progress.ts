import { useSyncExternalStore } from "react";

// 진도는 이 브라우저에만 저장된다(localStorage). 저장이 막혀 있어도 사이트는 동작한다.
type Progress = Record<string, { seen: string[]; done?: boolean; last?: string }>;
const KEY = "vn-progress";
let state: Progress = read();
const listeners = new Set<() => void>();

function read(): Progress {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

function write() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* 저장 불가: 무시 */
  }
  listeners.forEach((l) => l());
}

export function markSeen(id: string, key: string, total: string[]) {
  const cur = state[id] ?? { seen: [] };
  const seen = cur.seen.includes(key) ? cur.seen : [...cur.seen, key];
  const done = cur.done || key === total[total.length - 1] || total.every((k) => seen.includes(k));
  if (seen === cur.seen && done === cur.done && cur.last === key) return;
  state = { ...state, [id]: { seen, done, last: key } };
  write();
}

export function resetProgress() {
  state = {};
  write();
}

export function useProgress(): Progress {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export function ratio(p: Progress, id: string, total: number) {
  const e = p[id];
  if (!e) return 0;
  if (e.done) return 1;
  return Math.min(1, e.seen.length / Math.max(total, 1));
}
