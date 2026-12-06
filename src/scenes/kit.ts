// 장면을 짧게 쓰기 위한 부품 함수. 부품 모양과 크기를 여기서 통일한다.
import type { Block, Flow, Link, P2, P3, Shelf, Slot, Tag, Tone, Plate } from "./types";

type Opt = Partial<Omit<Block, "kind" | "id" | "at">>;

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

export const slots = (n: number, tone: Tone, text?: (i: number) => string | undefined): Slot[] =>
  Array.from({ length: n }, (_, i) => ({ tone, text: text?.(i) }));
