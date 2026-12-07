import type { P2, P3, Entity } from "./types";

// 등각(아이소메트릭) 투영. 격자 한 칸 = U px.
const U = 28;
export const CX = U * 0.866;
export const CY = U * 0.5;
export const CZ = U * 0.92;

export function p3(p: P2 | P3): P3 {
  return p.length === 3 ? p : [p[0], p[1], 0];
}

export function proj(p: P2 | P3): [number, number] {
  const [x, y, z] = p3(p);
  return [(x - y) * CX, (x + y) * CY - z * CZ];
}

export function poly(points: (P2 | P3)[]): string {
  return points.map((p) => proj(p).map((n) => n.toFixed(1)).join(",")).join(" ");
}

export function pathD(points: (P2 | P3)[]): string {
  return points
    .map((p, i) => {
      const [x, y] = proj(p);
      return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/** 2D 꼭짓점 배열을 둥근 모서리 SVG path로 변환한다. */
export function roundedPolyPath(pts: [number, number][], radius = 6): string {
  const n = pts.length;
  if (n < 3) return "";
  const segs: string[] = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);
    const r = Math.min(radius, l1 * 0.36, l2 * 0.36);
    const p1x = curr[0] + (l1 ? (v1x / l1) * r : 0);
    const p1y = curr[1] + (l1 ? (v1y / l1) * r : 0);
    const p2x = curr[0] + (l2 ? (v2x / l2) * r : 0);
    const p2y = curr[1] + (l2 ? (v2y / l2) * r : 0);
    segs.push(`${i === 0 ? "M" : "L"}${p1x.toFixed(1)},${p1y.toFixed(1)} Q${curr[0].toFixed(1)},${curr[1].toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}`);
  }
  return segs.join(" ") + " Z";
}

/** 경로의 t(0~1) 지점의 화면 좌표와 진행 방향(도)을 구한다. */
export function samplePath(path: (P2 | P3)[], t: number): { x: number; y: number; angle: number } {
  const pts = path.map(proj);
  if (pts.length < 2) return { x: pts[0]?.[0] ?? 0, y: pts[0]?.[1] ?? 0, angle: 0 };
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(d);
    total += d;
  }
  const target = Math.max(0, Math.min(1, t)) * total;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = segs[i - 1];
    if (acc + len >= target || i === pts.length - 1) {
      const k = len ? Math.max(0, Math.min(1, (target - acc) / len)) : 0;
      const dx = pts[i][0] - pts[i - 1][0];
      const dy = pts[i][1] - pts[i - 1][1];
      return {
        x: pts[i - 1][0] + dx * k,
        y: pts[i - 1][1] + dy * k,
        angle: (Math.atan2(dy, dx) * 180) / Math.PI,
      };
    }
    acc += len;
  }
  return { x: pts[0][0], y: pts[0][1], angle: 0 };
}

/** 경로 끝부분을 margin px만큼 짧게 잘라 화살표가 블록을 찌르지 않게 만든다. radius > 0이면 꺾이는 곳을 둥글게 만든다. */
export function trimPathEnd(path: (P2 | P3)[], trimStart = 0, trimEnd = 0, radius = 0): string {
  const pts = path.map(proj);
  if (pts.length < 2) return pathD(path);
  const out = pts.map((p) => [p[0], p[1]] as [number, number]);
  if (trimStart > 0) {
    const dx = out[1][0] - out[0][0];
    const dy = out[1][1] - out[0][1];
    const len = Math.hypot(dx, dy);
    if (len > trimStart * 1.4) {
      out[0] = [out[0][0] + (dx / len) * trimStart, out[0][1] + (dy / len) * trimStart];
    }
  }
  if (trimEnd > 0) {
    const n = out.length;
    const dx = out[n - 1][0] - out[n - 2][0];
    const dy = out[n - 1][1] - out[n - 2][1];
    const len = Math.hypot(dx, dy);
    if (len > trimEnd * 1.4) {
      out[n - 1] = [out[n - 1][0] - (dx / len) * trimEnd, out[n - 1][1] - (dy / len) * trimEnd];
    }
  }
  if (radius > 0 && out.length > 2) return roundedOpenPath(out, radius);
  return out.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
}

/** 열린 꺾은선의 꼭짓점을 둥글게 만든 SVG path */
export function roundedOpenPath(pts: [number, number][], radius: number): string {
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(cx - px, cy - py);
    const l2 = Math.hypot(nx - cx, ny - cy);
    const r = Math.min(radius, l1 * 0.45, l2 * 0.45);
    const ax = cx + ((px - cx) / (l1 || 1)) * r;
    const ay = cy + ((py - cy) / (l1 || 1)) * r;
    const bx = cx + ((nx - cx) / (l2 || 1)) * r;
    const by = cy + ((ny - cy) / (l2 || 1)) * r;
    d += ` L${f(ax)},${f(ay)} Q${f(cx)},${f(cy)} ${f(bx)},${f(by)}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L${f(last[0])},${f(last[1])}`;
}

/** 글자 폭 근사치(px). 한글은 넓게 잡는다. */
export function textWidth(text: string, size = 12): number {
  let w = 0;
  for (const ch of text) w += ch.charCodeAt(0) > 0x1100 ? size * 1.02 : size * 0.62;
  return w;
}

/** 그림 전체가 들어가는 viewBox를 구한다. */
export function fitView(entities: Entity[]): [number, number, number, number] {
  const pts: [number, number][] = [];
  const add = (p: P2 | P3) => pts.push(proj(p));
  for (const e of entities) {
    switch (e.kind) {
      case "block": {
        const [x, y, z] = p3(e.at);
        const [w, d, h] = e.size ?? [1.4, 1.4, 1];
        add([x, y, z]);
        add([x + w, y, z]);
        add([x, y + d, z]);
        add([x + w, y + d, z]);
        add([x, y, z + h + 1.3]);
        break;
      }
      case "shelf": {
        const [x, y, z] = p3(e.at);
        const c = e.cell ?? 0.8;
        const len = e.slots.length * c;
        add([x, y, z + 0.8]);
        add(e.dir === "y" ? [x + c, y + len, z] : [x + len, y + c, z]);
        add(e.dir === "y" ? [x, y + len, z] : [x + len, y, z]);
        break;
      }
      case "plate": {
        const [x, y, z] = p3(e.at);
        add([x, y, z]);
        add([x + e.size[0], y + e.size[1], z]);
        add([x + e.size[0], y, z]);
        add([x, y + e.size[1], z]);
        break;
      }
      case "link":
        (e.via ?? [e.from, e.to]).forEach(add);
        break;
      case "flow":
        e.path.forEach(add);
        break;
      case "tag":
        add(e.at);
        if (e.anchor) add(e.anchor);
        break;
    }
  }
  if (!pts.length) return [-200, -150, 400, 300];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const padX = 44;
  const padY = 44;
  let minX = Math.min(...xs) - padX;
  let maxX = Math.max(...xs) + padX;
  let minY = Math.min(...ys) - padY;
  let maxY = Math.max(...ys) + padY;
  // 너무 좁거나 납작하지 않게
  const w = Math.max(maxX - minX, 400);
  const h = Math.max(maxY - minY, 270);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  minX = cx - w / 2;
  minY = cy - h / 2;
  return [round(minX), round(minY), round(w), round(h)];
}

function round(n: number) {
  return Math.round(n);
}

export function depth(e: Entity): number {
  switch (e.kind) {
    case "plate":
      return -1000 + (p3(e.at)[2] ?? 0);
    case "link":
      return -500;
    case "block": {
      const [x, y, z] = p3(e.at);
      const [w, d] = e.size ?? [1.4, 1.4, 1];
      return x + w / 2 + y + d / 2 + z * 0.5;
    }
    case "shelf": {
      const [x, y, z] = p3(e.at);
      const c = e.cell ?? 0.8;
      const len = e.slots.length * c;
      const cx = e.dir === "y" ? x + c / 2 : x + len / 2;
      const cy = e.dir === "y" ? y + len / 2 : y + c / 2;
      return cx + cy + z * 0.5;
    }
    case "flow":
      // 격자 경로 흐름은 바닥에 깔리므로 블록보다 먼저 그려 블록 뒤를 지날 때 가려지게 한다.
      return e.route === "ortho" ? -400 : 900;
    case "tag":
      return 1000;
  }
}
