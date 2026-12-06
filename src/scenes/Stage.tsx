import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useMemo } from "react";
import type { Block, Entity, Flow, Link, P2, P3, Plate, Shelf, Step, Tone } from "./types";
import { CX, CY, depth, fitView, p3, pathD, poly, proj, textWidth } from "./iso";

const spring = { type: "spring", stiffness: 150, damping: 24, mass: 0.9 } as const;

type Props = { step: Step; reduced: boolean };

/**
 * 장면 한 단계를 그린다.
 * 그리는 순서: 바닥(발판·판·선) → 블록·선반(뒤에서 앞으로) → 패킷 → 이름표.
 * 이름표는 맨 위 층에 따로 모아 겹치지 않게 자리를 고른다. 도형이 글자를 덮지 않는다.
 */
export const Stage = forwardRef<SVGSVGElement, Props>(function Stage({ step, reduced }, ref) {
  const focus = step.focus ? new Set(step.focus) : null;
  const sorted = useMemo(() => [...step.entities].sort((a, b) => depth(a) - depth(b)), [step.entities]);
  const labels = useMemo(() => placeLabels(collectLabels(step.entities), blockRects(step.entities)), [step.entities]);
  const view = useMemo(() => withLabels(fitView(step.entities), labels), [step.entities, labels]);
  const t = reduced ? { duration: 0 } : spring;
  return (
    <motion.svg
      ref={ref}
      className="vn-stage-svg"
      role="img"
      aria-label={`${step.title}. ${step.body}`}
      initial={false}
      animate={{ viewBox: view.join(" ") }}
      transition={reduced ? { duration: 0 } : { duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
      preserveAspectRatio="xMidYMid meet"
    >
      <Grid />
      <AnimatePresence initial={false}>
        {sorted.map((e) => {
          const dim = !!focus && !focus.has(e.id) && e.kind !== "flow" && e.kind !== "tag";
          const hot = !!focus && focus.has(e.id);
          if (e.kind === "flow") return <FlowView key={`flow:${e.id}`} f={e} />;
          if (e.kind === "tag") return null;
          const [x, y] = e.kind === "link" ? [0, 0] : proj(e.at);
          return (
            <motion.g
              key={`${e.kind}:${e.id}`}
              className={`${dim ? "is-dim" : ""} ${hot ? "is-hot" : ""}`}
              initial={{ opacity: 0, x, y: y - 10 }}
              animate={{ opacity: dim ? 0.38 : 1, x, y }}
              exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.2 } }}
              transition={t}
            >
              {e.kind === "block" && <BlockView b={e} />}
              {e.kind === "shelf" && <ShelfView s={e} />}
              {e.kind === "link" && <LinkView l={e} />}
              {e.kind === "plate" && <PlateView p={e} />}
            </motion.g>
          );
        })}
      </AnimatePresence>
      <g className="vn-labels">
        <AnimatePresence initial={false}>
          {labels.map((l) => (
            <motion.g
              key={l.key}
              initial={{ opacity: 0, x: l.x, y: l.y }}
              animate={{ opacity: 1, x: l.x, y: l.y }}
              exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.15 } }}
              transition={t}
            >
              {l.leader && <path className="leader" d={`M${l.ax - l.x},${l.ay - l.y} L0,0`} />}
              <Pill text={l.text} sub={l.sub} tone={l.tone} kind={l.kind} w={l.w} h={l.h} />
            </motion.g>
          ))}
        </AnimatePresence>
      </g>
    </motion.svg>
  );
});

function Grid() {
  const lines = [];
  for (let i = -8; i <= 18; i++) {
    lines.push(<path key={`a${i}`} d={pathD([[i, -8], [i, 18]])} />);
    lines.push(<path key={`b${i}`} d={pathD([[-8, i], [18, i]])} />);
  }
  return <g className="vn-grid">{lines}</g>;
}

// ---------------------------------------------------------------- 이름표 배치

type Label = {
  key: string;
  kind: "node" | "tag" | "edge" | "shelf";
  text: string;
  sub?: string;
  tone?: Tone;
  ax: number; // 기준점
  ay: number;
  x: number; // 이름표 가운데
  y: number;
  w: number;
  h: number;
  prio: number;
  leader?: boolean;
};

const FS = { node: 13, tag: 12.5, edge: 11.5, shelf: 11 };

function makeLabel(key: string, kind: Label["kind"], text: string, ax: number, ay: number, dy: number, prio: number, tone?: Tone, sub?: string): Label {
  const fs = FS[kind];
  const w = Math.max(textWidth(text, fs), sub ? textWidth(sub, 10.5) : 0) + 18;
  const h = sub ? 36 : fs + 13;
  return { key, kind, text, sub, tone, ax, ay, x: ax, y: ay + dy, w, h, prio };
}

function collectLabels(entities: Entity[]): Label[] {
  const out: Label[] = [];
  for (const e of entities) {
    if (e.kind === "block" && e.label) {
      const [w, d, h] = e.size ?? [1.4, 1.4, 1];
      const [bx, by] = proj(e.at);
      if (e.labelPos === "front") {
        const [fx, fy] = proj([w / 2, d, 0]);
        out.push(makeLabel(`b:${e.id}`, "node", e.label, bx + fx, by + fy, 20, 2, undefined, e.sub));
      } else {
        const [tx, ty] = proj([w / 2, d / 2, h]);
        out.push(makeLabel(`b:${e.id}`, "node", e.label, bx + tx, by + ty, -22, 2, undefined, e.sub));
      }
    } else if (e.kind === "tag") {
      const [x, y] = proj(e.at);
      out.push(makeLabel(`t:${e.id}`, "tag", e.text, x, y, 0, 1, e.tone ?? "paper"));
    } else if (e.kind === "flow" && e.label) {
      const [x, y] = midpoint(e.path);
      out.push(makeLabel(`f:${e.id}`, "edge", e.label, x, y, -16, 3, e.tone));
    } else if (e.kind === "link" && e.label) {
      const [x, y] = midpoint([e.from, e.to]);
      out.push(makeLabel(`l:${e.id}`, "edge", e.label, x, y, -16, 3, e.tone));
    } else if (e.kind === "shelf" && e.label) {
      const [x, y] = proj(e.at);
      const c = e.cell ?? 0.8;
      const [ox, oy] = e.dir === "y" ? proj([c / 2, 0, 0]) : proj([0, c / 2, 0]);
      out.push(makeLabel(`s:${e.id}`, "shelf", e.label, x + ox, y + oy, 0, 4));
      const last = out[out.length - 1];
      last.x -= last.w / 2 + 10;
    } else if (e.kind === "plate" && e.label) {
      const [x, y] = proj(e.at);
      const [ox, oy] = proj([0.2, e.size[1] - 0.2, 0]);
      const l = makeLabel(`p:${e.id}`, "shelf", e.label, x + ox, y + oy, 0, 5);
      l.x += l.w / 2;
      l.y += 4;
      out.push(l);
    }
  }
  return out;
}

type Rect = { x: number; y: number; w: number; h: number };

/** 블록 몸통의 화면 영역(윗면 가운데 아래쪽). 패킷·상태 이름표가 블록을 가리지 않게 피할 영역이다. */
function blockRects(entities: Entity[]): Rect[] {
  const out: Rect[] = [];
  for (const e of entities) {
    if (e.kind !== "block") continue;
    const [x, y, z] = p3(e.at);
    const [w, d, h] = e.size ?? [1.4, 1.4, 1];
    const pts = [[x, y, z], [x + w, y, z], [x, y + d, z], [x + w, y + d, z]].map((p) => proj(p as P3));
    const top = proj([x + w / 2, y + d / 2, z + h]);
    const xs = pts.map((p) => p[0]);
    const y1 = Math.max(...pts.map((p) => p[1]));
    const x0 = Math.min(...xs);
    const x1 = Math.max(...xs);
    out.push({ x: (x0 + x1) / 2, y: (top[1] + y1) / 2, w: x1 - x0, h: y1 - top[1] });
  }
  return out;
}

/** 우선순위 순으로 하나씩 놓고, 이미 놓인 것과 겹치면 가까운 빈자리로 옮긴다. */
function placeLabels(labels: Label[], blocks: Rect[]): Label[] {
  const placed: Label[] = [];
  const order = [...labels].sort((a, b) => a.prio - b.prio);
  for (const l of order) {
    const base = { x: l.x, y: l.y };
    const cands: [number, number][] = [[0, 0]];
    for (let r = 1; r <= 4; r++) {
      const dy = (l.h + 4) * r;
      const dx = (l.w / 2 + 8) * r;
      cands.push([0, -dy], [0, dy], [dx, 0], [-dx, 0], [dx, -dy], [-dx, -dy], [dx, dy], [-dx, dy]);
    }
    let best = base;
    for (const [ox, oy] of cands) {
      const p = { x: base.x + ox, y: base.y + oy };
      const hitsLabel = placed.some((q) => overlap(p.x, p.y, l.w, l.h, q.x, q.y, q.w, q.h));
      const hitsBlock = (l.kind === "edge" || l.kind === "tag") && blocks.some((q) => overlap(p.x, p.y, l.w, l.h, q.x, q.y, q.w, q.h));
      if (!hitsLabel && !hitsBlock) {
        best = p;
        break;
      }
    }
    const moved = Math.hypot(best.x - base.x, best.y - base.y);
    placed.push({ ...l, x: round(best.x), y: round(best.y), leader: moved > 6 && l.kind !== "shelf" });
  }
  return placed;
}

/** 도형만으로 구한 viewBox를 이름표까지 들어가게 넓힌다. */
function withLabels([x, y, w, h]: [number, number, number, number], labels: Label[]): [number, number, number, number] {
  let x0 = x, y0 = y, x1 = x + w, y1 = y + h;
  const pad = 14;
  for (const l of labels) {
    x0 = Math.min(x0, l.x - l.w / 2 - pad);
    x1 = Math.max(x1, l.x + l.w / 2 + pad);
    y0 = Math.min(y0, l.y - l.h / 2 - pad);
    y1 = Math.max(y1, l.y + l.h / 2 + pad);
  }
  return [Math.round(x0), Math.round(y0), Math.round(x1 - x0), Math.round(y1 - y0)];
}

function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
  const pad = 3;
  return Math.abs(ax - bx) * 2 < aw + bw + pad * 2 && Math.abs(ay - by) * 2 < ah + bh + pad * 2;
}

function midpoint(path: (P2 | P3)[]): [number, number] {
  const pts = path.map(proj);
  let total = 0;
  const seg: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    total += d;
  }
  let half = total / 2;
  for (let i = 1; i < pts.length; i++) {
    if (half <= seg[i - 1]) {
      const k = seg[i - 1] ? half / seg[i - 1] : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
    }
    half -= seg[i - 1];
  }
  return pts[0];
}

function round(n: number) {
  return Math.round(n * 10) / 10;
}

function Pill({ text, sub, tone, kind, w, h }: { text: string; sub?: string; tone?: Tone; kind: Label["kind"]; w: number; h: number }) {
  const fs = FS[kind];
  return (
    <g className={`vn-pill-l k-${kind} t-${tone ?? "paper"}`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={kind === "node" ? h / 2 : 6} />
      <text x={0} y={sub ? -4 : fs * 0.36} textAnchor="middle" style={{ fontSize: fs }}>
        {text}
      </text>
      {sub && (
        <text x={0} y={12} textAnchor="middle" className="sub">
          {sub}
        </text>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- 블록

function BlockView({ b }: { b: Block }) {
  const [w, d, h] = b.size ?? [1.4, 1.4, 1];
  const top = poly([[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]]);
  const left = poly([[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]]);
  const right = poly([[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]]);
  const m = 0.45;
  const foot = poly([[-m, -m, 0], [w + m, -m, 0], [w + m, d + m, 0], [-m, d + m, 0]]);
  const shadow = poly([[0.2, 0.2, 0], [w + 0.2, 0.2, 0], [w + 0.2, d + 0.2, 0], [0.2, d + 0.2, 0]]);
  return (
    <g className={`vn-block t-${b.tone} ${b.emphasis ?? ""}`}>
      {b.footprint !== false && <polygon className="foot" points={foot} />}
      <polygon className="shadow" points={shadow} />
      <polygon className="f-left" points={left} />
      <polygon className="f-right" points={right} />
      <polygon className="f-top" points={top} />
      <Icon kind={b.icon} w={w} d={d} h={h} />
      {b.emphasis === "alert" && <polygon className="alert-ring" points={top} />}
    </g>
  );
}

function Icon({ kind, w, d, h }: { kind?: Block["icon"]; w: number; d: number; h: number }) {
  if (!kind) return null;
  switch (kind) {
    case "server":
    case "db": {
      const rows = Math.max(2, Math.min(4, Math.round(h / 0.55)));
      return (
        <g className="icon">
          {Array.from({ length: rows }, (_, i) => {
            const z = (h * (i + 0.6)) / (rows + 0.2);
            const [x, y] = proj([w, d * 0.8, z]);
            return (
              <g key={i}>
                <path d={pathD([[w, d * 0.15, z], [w, d * 0.62, z]])} />
                <circle cx={x} cy={y} r={2.2} className="led" />
              </g>
            );
          })}
        </g>
      );
    }
    case "switch":
      return (
        <g className="icon">
          {Array.from({ length: 5 }, (_, i) => {
            const [x, y] = proj([w, d * (0.15 + i * 0.17), h * 0.45]);
            return <rect key={i} x={x - 2.6} y={y - 2.6} width={5.2} height={5.2} rx={1} />;
          })}
        </g>
      );
    case "router": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <ellipse cx={x} cy={y} rx={CX * w * 0.32} ry={CY * d * 0.32} />
          <path d={`M${x - 10},${y} L${x + 10},${y} M${x},${y - 5.5} L${x},${y + 5.5}`} />
        </g>
      );
    }
    case "host": {
      const pts = [proj([w, d * 0.2, h * 0.22]), proj([w, d * 0.8, h * 0.22]), proj([w, d * 0.8, h * 0.82]), proj([w, d * 0.2, h * 0.82])];
      return (
        <g className="icon">
          <polygon className="screen" points={pts.map((p) => p.join(",")).join(" ")} />
        </g>
      );
    }
    case "process": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <circle cx={x} cy={y - 1.5} r={3.6} />
          <path d={`M${x - 6},${y + 6.5} Q${x},${y} ${x + 6},${y + 6.5}`} />
        </g>
      );
    }
    case "socket": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <ellipse cx={x} cy={y} rx={CX * w * 0.24} ry={CY * d * 0.24} className="hole" />
        </g>
      );
    }
    case "lb":
    case "firewall": {
      return (
        <g className="icon">
          {[1, 2, 3].map((i) => {
            const z = (h * i) / 4;
            return <path key={i} d={pathD([[w * 0.12, d, z], [w * 0.88, d, z]])} />;
          })}
        </g>
      );
    }
    case "cloud": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <path d={`M${x - 13},${y + 4} a6,6 0 0 1 4,-10 a9,9 0 0 1 17,1 a5.5,5.5 0 0 1 3,9 z`} />
        </g>
      );
    }
    case "attacker": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <path d={`M${x - 8},${y - 4.5} L${x + 8},${y + 4.5} M${x + 8},${y - 4.5} L${x - 8},${y + 4.5}`} />
        </g>
      );
    }
    case "nic":
      return null;
  }
}

// ---------------------------------------------------------------- 선반(소켓 표, 포트, 버퍼)

function ShelfView({ s }: { s: Shelf }) {
  const c = s.cell ?? 0.8;
  const h = 0.32;
  const dirY = s.dir === "y";
  return (
    <g className="vn-shelf">
      {s.slots.map((slot, i) => {
        const ox = dirY ? 0 : i * c;
        const oy = dirY ? i * c : 0;
        const top = poly([[ox, oy, h], [ox + c, oy, h], [ox + c, oy + c, h], [ox, oy + c, h]]);
        const left = poly([[ox, oy + c, 0], [ox + c, oy + c, 0], [ox + c, oy + c, h], [ox, oy + c, h]]);
        const right = poly([[ox + c, oy, 0], [ox + c, oy + c, 0], [ox + c, oy + c, h], [ox + c, oy, h]]);
        const [tx, ty] = proj([ox + c / 2, oy + c / 2, h]);
        return (
          <g key={i} className={`vn-slot t-${slot.tone}`}>
            <polygon className="f-left" points={left} />
            <polygon className="f-right" points={right} />
            <polygon className="f-top" points={top} />
            {slot.text && (
              <text x={tx} y={ty + 3.8} className="slot-text" textAnchor="middle" style={{ fontSize: Math.min(11, 7 + c * 4) }}>
                {slot.text}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

// ---------------------------------------------------------------- 바닥 판

function PlateView({ p }: { p: Plate }) {
  const [w, d] = p.size;
  return (
    <g className={`vn-plate t-${p.tone ?? "neutral"}`}>
      <polygon points={poly([[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0]])} />
    </g>
  );
}

// ---------------------------------------------------------------- 선

function LinkView({ l }: { l: Link }) {
  const d = pathD([l.from, l.to]);
  const style = l.style ?? "cable";
  return (
    <g className={`vn-link s-${style} t-${l.tone ?? "neutral"}`}>
      {style === "virtual" && <path d={d} className="glow" />}
      <path d={d} className="line" />
    </g>
  );
}

// ---------------------------------------------------------------- 패킷

function FlowView({ f }: { f: Flow }) {
  const dur = f.dur ?? 1.8;
  const d = pathD(f.path);
  const end = proj(f.path[f.path.length - 1]);
  // 실패하는 흐름은 끝의 90% 지점에서 멈추고 X를 보인다.
  const keyPoints = f.fail ? "0;0.88;0.88" : "0;1;1";
  return (
    <motion.g
      className={`vn-flow t-${f.tone}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <path d={d} className="trail" />
      <path d={d} className="trail-dash" />
      {f.fail && (
        <g transform={`translate(${end[0]},${end[1]})`} className="fail">
          <circle r={10} />
          <path d="M-4.5,-4.5 L4.5,4.5 M4.5,-4.5 L-4.5,4.5" />
        </g>
      )}
      <g>
        <animateMotion path={d} dur={`${dur * 1.35}s`} repeatCount="indefinite" keyPoints={keyPoints} keyTimes="0;0.74;1" calcMode="linear" />
        <circle r={6.5} className="pkt" />
      </g>
    </motion.g>
  );
}

export { p3 };
