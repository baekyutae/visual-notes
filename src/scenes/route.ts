// 격자 축 경로 (route: "ortho").
//
// 월드 x·y축은 화면의 격자선 방향과 같다. 그래서 월드 좌표에서 x 또는 y로만 움직이는 경로는
// 화면에서 격자를 따라 꺾이는 선이 된다. 두 요소 사이의 후보 경로(ㄱ자 2개, ㄹ자 여럿)를 만들고
// 다른 블록·선반의 바닥 영역을 지나지 않는 것 중 꺾임이 적고 짧은 것을 고른다.
import type { Block, Entity, Flow, Link, P3, Shelf } from "./types";
import { p3 } from "./iso";

type Rect = { x0: number; y0: number; x1: number; y1: number; id: string };
type Pt = [number, number];

const LANE = 0.45; // lane 1칸의 옆 간격
const PAD = 0.18; // 블록 바닥에서 선이 시작·끝나는 거리
const AVOID = 0.3; // 다른 요소를 피할 때 두는 여유

function footprint(e: Block | Shelf): Rect {
  const [x, y] = p3(e.at);
  if (e.kind === "block") {
    const [w, d] = e.size ?? [1.4, 1.4, 1];
    return { x0: x, y0: y, x1: x + w, y1: y + d, id: e.id };
  }
  const c = e.cell ?? 0.8;
  const len = e.slots.length * c;
  return e.dir === "y" ? { x0: x, y0: y, x1: x + c, y1: y + len, id: e.id } : { x0: x, y0: y, x1: x + len, y1: y + c, id: e.id };
}

const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m, id: r.id });
const center = (r: Rect): Pt => [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];

/** 축 방향 선분이 사각형 내부를 지나는가 */
function hits(a: Pt, b: Pt, r: Rect): boolean {
  const x0 = Math.min(a[0], b[0]);
  const x1 = Math.max(a[0], b[0]);
  const y0 = Math.min(a[1], b[1]);
  const y1 = Math.max(a[1], b[1]);
  return x1 > r.x0 && x0 < r.x1 && y1 > r.y0 && y0 < r.y1;
}

/** 점 p에서 q 방향(축 방향)으로 나가며 사각형 r의 경계를 만나는 점 */
function exitPoint(p: Pt, q: Pt, r: Rect): Pt {
  if (Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1])) return [q[0] > p[0] ? r.x1 : r.x0, p[1]];
  return [p[0], q[1] > p[1] ? r.y1 : r.y0];
}

function dedupe(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (!last || Math.abs(last[0] - p[0]) > 1e-6 || Math.abs(last[1] - p[1]) > 1e-6) out.push(p);
  }
  // 한 직선 위의 가운데 점 제거
  return out.filter((p, i) => {
    if (i === 0 || i === out.length - 1) return true;
    const a = out[i - 1];
    const b = out[i + 1];
    return !((Math.abs(a[0] - p[0]) < 1e-6 && Math.abs(p[0] - b[0]) < 1e-6) || (Math.abs(a[1] - p[1]) < 1e-6 && Math.abs(p[1] - b[1]) < 1e-6));
  });
}

function candidates(ca: Pt, cb: Pt): Pt[][] {
  const out: Pt[][] = [];
  if (Math.abs(ca[0] - cb[0]) < 1e-6 || Math.abs(ca[1] - cb[1]) < 1e-6) out.push([ca, cb]);
  out.push([ca, [cb[0], ca[1]], cb]); // x 먼저
  out.push([ca, [ca[0], cb[1]], cb]); // y 먼저
  const mx = (ca[0] + cb[0]) / 2;
  const my = (ca[1] + cb[1]) / 2;
  for (const k of [0, -1, 1, -2, 2, -3, 3]) {
    out.push([ca, [mx + k, ca[1]], [mx + k, cb[1]], cb]);
    out.push([ca, [ca[0], my + k], [cb[0], my + k], cb]);
  }
  return out;
}

/** 시작·끝을 각 블록 바닥 경계로 옮긴다. 가운데 점에서 출발하는 선분이 블록 안에서 꺾이면 쓸 수 없다. */
function clip(pts: Pt[], ra: Rect, rb: Rect): Pt[] | null {
  const a = grow(ra, PAD);
  const b = grow(rb, PAD);
  const out = pts.map((p) => [p[0], p[1]] as Pt);
  // 첫 꺾임점이 출발 블록 안에 있으면 버린다
  const inside = (p: Pt, r: Rect) => p[0] > r.x0 && p[0] < r.x1 && p[1] > r.y0 && p[1] < r.y1;
  if (out.length > 2 && inside(out[1], a)) return null;
  if (out.length > 2 && inside(out[out.length - 2], b)) return null;
  out[0] = exitPoint(out[0], out[1], a);
  const n = out.length;
  out[n - 1] = exitPoint(out[n - 1], out[n - 2], b);
  // 출발·도착 구간이 너무 짧으면 화살표가 블록에 붙는다
  const segLen = (p: Pt, q: Pt) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  if (segLen(out[0], out[1]) < 0.25 || segLen(out[n - 2], out[n - 1]) < 0.25) return null;
  return out;
}

function score(pts: Pt[], obstacles: Rect[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    for (const r of obstacles) if (hits(pts[i - 1], pts[i], r)) s += 1000;
    s += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]);
  }
  s += (pts.length - 2) * 3;
  // 화면에서 보이는 면은 +x·+y 쪽이다. 블록 뒤쪽 면으로 들어가거나 나가면 선 끝이 가려진다.
  const n = pts.length;
  const din = [pts[n - 1][0] - pts[n - 2][0], pts[n - 1][1] - pts[n - 2][1]];
  if (din[0] > 1e-6 || din[1] > 1e-6) s += 4;
  const dout = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]];
  if (dout[0] < -1e-6 || dout[1] < -1e-6) s += 2;
  return s;
}

/** 선 하나의 격자 축 경로. 찾지 못하면 null (원래 경로를 쓴다). */
function route(a: Block | Shelf, b: Block | Shelf, all: (Block | Shelf)[], lane: number): P3[] | null {
  const ra = footprint(a);
  const rb = footprint(b);
  const obstacles = all.filter((e) => e.id !== a.id && e.id !== b.id).map((e) => grow(footprint(e), AVOID));
  const ca = center(ra);
  const cb = center(rb);
  // lane: 진행 방향에 수직으로 비켜 놓는다. 주 방향이 x면 y로, y면 x로.
  const off = lane * LANE;
  const horiz = Math.abs(cb[0] - ca[0]) >= Math.abs(cb[1] - ca[1]);
  const sa: Pt = horiz ? [ca[0], ca[1] + off] : [ca[0] + off, ca[1]];
  const sb: Pt = horiz ? [cb[0], cb[1] + off] : [cb[0] + off, cb[1]];
  let best: Pt[] | null = null;
  let bestScore = Infinity;
  for (const c of candidates(sa, sb)) {
    const clipped = clip(dedupe(c), ra, rb);
    if (!clipped) continue;
    const sc = score(clipped, obstacles);
    if (sc < bestScore) {
      bestScore = sc;
      best = clipped;
    }
  }
  if (!best) return null;
  const z = Math.max(p3(a.at)[2], p3(b.at)[2]) + 0.3;
  return best.map(([x, y]) => [x, y, z] as P3);
}

/**
 * route: "ortho"인 흐름·선의 경로를 채운다. 원래 배열을 바꾸지 않고 새 배열을 돌려준다.
 * between의 요소를 찾지 못하면 장면에 적힌 path·from/to를 그대로 쓴다.
 */
export function resolveRoutes(entities: Entity[]): Entity[] {
  if (!entities.some((e) => (e.kind === "flow" || e.kind === "link") && e.route === "ortho")) return entities;
  const solids = entities.filter((e): e is Block | Shelf => e.kind === "block" || e.kind === "shelf");
  const byId = new Map(solids.map((e) => [e.id, e]));
  return entities.map((e) => {
    if ((e.kind !== "flow" && e.kind !== "link") || e.route !== "ortho" || !e.between) return e;
    const a = byId.get(e.between[0]);
    const b = byId.get(e.between[1]);
    if (!a || !b) return e;
    const pts = route(a, b, solids, e.lane ?? 0);
    if (!pts) return e;
    if (e.kind === "flow") return { ...e, path: pts } as Flow;
    return { ...e, from: pts[0], to: pts[pts.length - 1], via: pts } as Link;
  });
}
