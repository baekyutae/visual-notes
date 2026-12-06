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
        const len = e.slots.length * (e.cell ?? 0.7);
        add([x, y, z + 1]);
        add(e.dir === "y" ? [x + (e.cell ?? 0.7), y + len, z] : [x + len, y + (e.cell ?? 0.7), z]);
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
        add(e.from);
        add(e.to);
        break;
      case "flow":
        e.path.forEach(add);
        break;
      case "tag":
        add(e.at);
        break;
    }
  }
  if (!pts.length) return [-200, -150, 400, 300];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const padX = 40;
  const padY = 40;
  let minX = Math.min(...xs) - padX;
  let maxX = Math.max(...xs) + padX;
  let minY = Math.min(...ys) - padY;
  let maxY = Math.max(...ys) + padY;
  // 너무 좁거나 납작하지 않게
  const w = Math.max(maxX - minX, 380);
  const h = Math.max(maxY - minY, 260);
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
      return x + y + z * 0.5;
    }
    case "flow":
      return 900;
    case "tag":
      return 1000;
  }
}
