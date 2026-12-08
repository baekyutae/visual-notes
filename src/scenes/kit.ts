// 장면을 짧게 쓰기 위한 부품 함수. 부품 모양과 크기를 여기서 통일한다.
import type { Block, Flow, Link, P2, P3, Shelf, Slot, Tag, Tone, Plate } from "./types";

/** 블록 부품의 선택 항목 (크기·색·이름표·강조 등) */
export type Opt = Partial<Omit<Block, "kind" | "id" | "at">>;

/** 같은 배역의 상태만 바꾼 블록 (id·좌표는 그대로) */
export const mod = (b: Block, o: Opt): Block => ({ ...b, ...o });

export const host = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.8, 1.8, 1.2], tone: "paper", icon: "host", label, ...o,
});

export const server = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.8, 1.8, 2.2], tone: "l3", icon: "server", label, ...o,
});

export const db = (id: string, at: P2 | P3, label = "DB", o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.8, 1.8, 1.7], tone: "l7", shape: "cylinder", icon: "db", label, ...o,
});

export const sw = (id: string, at: P2 | P3, label = "스위치", o: Opt = {}): Block => ({
  kind: "block", id, at, size: [2.2, 1.3, 0.6], tone: "l2", icon: "switch", label, ...o,
});

export const router = (id: string, at: P2 | P3, label = "라우터", o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.6, 1.6, 0.8], tone: "l3", icon: "router", label, ...o,
});

export const cloud = (id: string, at: P2 | P3, label = "인터넷", o: Opt = {}): Block => ({
  kind: "block", id, at, size: [2.4, 2.4, 0.5], tone: "neutral", icon: "cloud", label, ...o,
});

export const box = (id: string, at: P2 | P3, size: P3, tone: Tone, label?: string, o: Opt = {}): Block => ({
  kind: "block", id, at, size, tone, label, ...o,
});

export const proc = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.1, 1.1, 0.8], tone: "l7", icon: "process", label, footprint: false, ...o,
});

export const sock = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.0, 1.0, 0.5], tone: "l4", icon: "socket", label, footprint: false, ...o,
});

export const attacker = (id: string, at: P2 | P3, label = "공격자", o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.6, 1.6, 1.2], tone: "bad", icon: "attacker", label, ...o,
});

// Biblio 트랙 부품. tone 의미는 CONTENT_GUIDE.md 6절의 biblio 열을 따른다.

/** 서비스 프로세스 (Core API, Search Service, 워커) */
export const svc = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.8, 1.8, 2.0], tone: "l7", icon: "server", label, ...o,
});

/** 저장소 (PostgreSQL, GCS) */
export const store = (id: string, at: P2 | P3, label = "PostgreSQL", o: Opt = {}): Block => ({
  kind: "block", id, at, size: [1.8, 1.8, 1.7], tone: "l3", shape: "cylinder", icon: "db", label, ...o,
});

/** PGMQ 큐. 칸 색은 slots의 tone으로 준다(큐·메시지는 l4). */
export const queue = (id: string, at: P2 | P3, slots: Slot[], o: Partial<Shelf> = {}): Shelf => ({
  kind: "shelf", id, at, slots, ...o,
});

/** 외부 API (Google STT, Gemini, YouTube) */
export const ext = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block => ({
  kind: "block", id, at, size: [2.2, 2.2, 0.5], tone: "l2", icon: "cloud", label, ...o,
});

export const cable = (id: string, from: P2 | P3, to: P2 | P3, o: Partial<Link> = {}): Link => ({
  kind: "link", id, from, to, style: "cable", ...o,
});

export const flow = (id: string, path: (P2 | P3)[], tone: Tone, label?: string, o: Partial<Flow> = {}): Flow => ({
  kind: "flow", id, path, tone, label, ...o,
});

export const tag = (id: string, at: P2 | P3, text: string, tone: Tone = "paper", o: Partial<Tag> = {}): Tag => ({
  kind: "tag", id, at, text, tone, ...o,
});

export const callout = (id: string, anchor: P2 | P3, at: P2 | P3, text: string, tone: Tone = "paper"): Tag => ({
  kind: "tag", id, at, anchor, align: "left", text, tone, size: "sm",
});

export const shelf = (id: string, at: P2 | P3, slots: Slot[], o: Partial<Shelf> = {}): Shelf => ({
  kind: "shelf", id, at, slots, ...o,
});

export const plate = (id: string, at: P2 | P3, size: P2, tone: Tone = "neutral", label?: string): Plate => ({
  kind: "plate", id, at, size, tone, label,
});

/** 블록 윗면 가운데 좌표 (패킷 경로의 출발·도착점) */
export function topOf(b: Block, lift = 0.2): P3 {
  const [x, y, z = 0] = b.at as P3;
  const [w, d, h] = b.size ?? [1.4, 1.4, 1];
  return [x + w / 2, y + d / 2, z + h + lift];
}

/** 블록 바닥 가운데 좌표 (케이블 연결점) */
export function baseOf(b: Block): P3 {
  const [x, y, z = 0] = b.at as P3;
  const [w, d] = b.size ?? [1.4, 1.4, 1];
  return [x + w / 2, y + d / 2, z];
}

/** 블록 몸통 높이 k 지점의 가운데 */
export function midOf(b: Block, k = 0.5): P3 {
  const [x, y, z = 0] = b.at as P3;
  const [w, d, h] = b.size ?? [1.4, 1.4, 1];
  return [x + w / 2, y + d / 2, z + h * k];
}

/** 블록 옆(위쪽 공중)에 상태 이름표를 둘 자리 */
export function above(b: Block, dz = 1.1): P3 {
  const [x, y, z] = topOf(b, 0);
  return [x, y, z + dz];
}

// ---- 배치·경로 도우미 (biblio 트랙에서 시작, 모든 트랙에서 쓸 수 있다) ----

/** 화면 축 좌표 → 월드 좌표. u는 화면 가로(오른쪽 +), v는 화면 깊이(아래 +). 같은 v는 같은 화면 행이다. */
export const uv = (u: number, v: number): P2 => [(u + v) / 2, (v - u) / 2];

/** 선반 윗면 가운데 (흐름의 출발·도착점) */
export function queueTop(s: Shelf, lift = 0.15): P3 {
  const [x, y, z = 0] = s.at as P3;
  const c = s.cell ?? 0.8;
  const n = s.slots.length;
  return s.dir === "y" ? [x + c / 2, y + (n * c) / 2, z + 0.34 + lift] : [x + (n * c) / 2, y + c / 2, z + 0.34 + lift];
}

/** 선반 칸 i의 윗면 가운데 */
export function cellTop(s: Shelf, i: number, lift = 0.1): P3 {
  const [x, y, z = 0] = s.at as P3;
  const c = s.cell ?? 0.8;
  return s.dir === "y" ? [x + c / 2, y + c * i + c / 2, z + 0.34 + lift] : [x + c * i + c / 2, y + c / 2, z + 0.34 + lift];
}

/** 두 점 사이를 가운데에서 lift만큼 들어 올린 경로 */
export const go = (s: P3, e: P3, lift = 0.9): P3[] => [s, [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, Math.max(s[2], e[2]) + lift], e];

/** 흐름·선의 끝점: 블록은 윗면 가운데, 선반은 윗면 가운데 (격자 경로를 못 찾을 때도 이 값을 쓴다) */
function anchorOf(e: Block | Shelf): P3 {
  return e.kind === "block" ? topOf(e, 0.15) : queueTop(e);
}

/** 두 블록(또는 선반) 윗면을 잇는 경로. 손으로 경유점을 적다 다른 노드를 가로지르는 일을 줄인다. */
export const arc = (a: Block | Shelf, b: Block | Shelf, lift = 0.9): P3[] => go(anchorOf(a), anchorOf(b), lift);


/**
 * 두 요소를 격자 축을 따라 잇는 흐름. 렌더러가 다른 블록을 피해 한두 번 꺾이는 바닥 경로를 고르고,
 * 블록 뒤를 지나면 블록에 가려진다. 요청·응답처럼 같은 두 요소를 오가면 lane(±1)으로 비켜 놓는다.
 */
export const wire = (id: string, a: Block | Shelf, b: Block | Shelf, tone: Tone, label?: string, o: Partial<Flow> = {}): Flow => ({
  kind: "flow", id, path: [anchorOf(a), anchorOf(b)], tone, label, route: "ortho", between: [a.id, b.id], ...o,
});

/** 두 요소를 격자 축 경로로 잇는 고정 연결선(패킷 없음). 구성도의 배선에 쓴다. */
export const pipe = (id: string, a: Block | Shelf, b: Block | Shelf, o: Partial<Link> = {}): Link => ({
  kind: "link", id, from: anchorOf(a), to: anchorOf(b), style: "cable", route: "ortho", between: [a.id, b.id], ...o,
});

export const slots = (n: number, tone: Tone, text?: (i: number) => string | undefined): Slot[] =>
  Array.from({ length: n }, (_, i) => ({ tone, text: text?.(i) }));
