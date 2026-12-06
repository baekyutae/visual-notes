import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useId, useMemo } from "react";
import type { Block, Entity, Flow, Link, P3, Plate, Shelf, Step, Tone } from "./types";
import { CX, CY, depth, fitView, p3, pathD, poly, proj, roundedPolyPath, samplePath, textWidth, trimPathEnd } from "./iso";

const spring = { type: "spring", stiffness: 150, damping: 24, mass: 0.9 } as const;
const TONES: Tone[] = ["l2", "l3", "l4", "l7", "req", "res", "bad", "warn", "neutral", "paper"];

type Props = { step: Step; reduced: boolean };

/**
 * 장면 한 단계를 그린다.
 * 그리는 순서: 바닥(격자·판·선) → 블록·선반(뒤에서 앞으로) → 패킷·화살표 → 이름표.
 * 둥근 모서리 2.5D 프리즘/원통 + 그라데이션 음영 + 소프트 바닥 그림자 + 방향 화살표.
 */
export const Stage = forwardRef<SVGSVGElement, Props>(function Stage({ step, reduced }, ref) {
  const uid = useId().replace(/:/g, "");
  const focus = step.focus ? new Set(step.focus) : null;
  const sorted = useMemo(() => [...step.entities].sort((a, b) => depth(a) - depth(b)), [step.entities]);
  const obstacles = useMemo(() => collectObstacles(step.entities), [step.entities]);
  const labels = useMemo(() => placeLabels(collectLabels(step.entities), obstacles), [step.entities, obstacles]);
  const hasTiles = Boolean(step.tiles && step.tiles.length > 0);
  const view = useMemo(() => withLabels(fitView(step.entities), labels, hasTiles), [step.entities, labels, hasTiles]);
  const t = reduced ? { duration: 0 } : spring;

  return (
    <motion.svg
      ref={ref}
      className="vn-stage-svg"
      role="img"
      aria-label={`${step.title}. ${step.body}`}
      initial={false}
      animate={{ viewBox: view.join(" ") }}
      transition={reduced ? { duration: 0 } : { duration: 0.55, ease: [0.4, 0, 0.2, 1] }}
      preserveAspectRatio="xMidYMid meet"
    >
      <StageDefs uid={uid} view={view} />
      <Grid uid={uid} />
      <AnimatePresence initial={false}>
        {sorted.map((e) => {
          const dim = !!focus && !focus.has(e.id) && e.kind !== "flow" && e.kind !== "tag";
          const hot = !!focus && focus.has(e.id);
          if (e.kind === "flow") return <FlowView key={`flow:${e.id}`} f={e} uid={uid} reduced={reduced} />;
          if (e.kind === "tag") return null;
          const [x, y] = e.kind === "link" ? [0, 0] : proj(e.at);
          return (
            <motion.g
              key={`${e.kind}:${e.id}`}
              className={`${dim ? "is-dim" : ""} ${hot ? "is-hot" : ""}`}
              initial={{ opacity: 0, x, y: y - 10 }}
              animate={{ opacity: dim ? 0.36 : 1, x, y }}
              exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.2 } }}
              transition={t}
            >
              {e.kind === "block" && <BlockView b={e} uid={uid} />}
              {e.kind === "shelf" && <ShelfView s={e} uid={uid} />}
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
              {l.leader && (
                <>
                  <path
                    className="leader"
                    d={l.align === "left" ? `M${l.ax - l.x},${l.ay - l.y} L${-l.w / 2 - 2},0` : `M${l.ax - l.x},${l.ay - l.y} L0,0`}
                  />
                  {l.align === "left" && <circle cx={l.ax - l.x} cy={l.ay - l.y} r={2.5} className="leader-dot" />}
                </>
              )}
              <Pill text={l.text} sub={l.sub} tone={l.tone} kind={l.kind} w={l.w} h={l.h} />
            </motion.g>
          ))}
        </AnimatePresence>
      </g>
    </motion.svg>
  );
});

function StageDefs({ uid, view }: { uid: string; view: [number, number, number, number] }) {
  const [vx, vy, vw, vh] = view;
  return (
    <defs>
      {/* 부드러운 바닥 그림자 블러 */}
      <filter id={`${uid}-blur`} x="-35%" y="-35%" width="170%" height="170%">
        <feGaussianBlur stdDeviation="3.4" />
      </filter>

      {/* 가장자리로 갈수록 부드럽게 사라지는 격자 마스크 */}
      <radialGradient id={`${uid}-grid-grad`} cx="50%" cy="50%" r="55%">
        <stop offset="52%" stopColor="#fff" stopOpacity="1" />
        <stop offset="100%" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <mask id={`${uid}-grid-mask`}>
        <rect x={vx - 40} y={vy - 40} width={vw + 80} height={vh + 80} fill={`url(#${uid}-grid-grad)`} />
      </mask>

      {/* 라이트/다크 모드 모두에서 정확한 2.5D 명암을 유지하는 중립 오버레이 그라데이션 */}
      <linearGradient id={`${uid}-top`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.02" />
      </linearGradient>
      <linearGradient id={`${uid}-right`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#000000" stopOpacity="0.07" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
      </linearGradient>
      <linearGradient id={`${uid}-left`} x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#000000" stopOpacity="0.17" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.3" />
      </linearGradient>
      <linearGradient id={`${uid}-cyl`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#000000" stopOpacity="0.26" />
        <stop offset="30%" stopColor="#ffffff" stopOpacity="0.14" />
        <stop offset="65%" stopColor="#000000" stopOpacity="0.06" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
      </linearGradient>

      {/* 톤별 패킷 방향 화살표 마커 */}
      {TONES.map((tone) => (
        <marker
          key={tone}
          id={`${uid}-arr-${tone}`}
          viewBox="0 0 10 10"
          refX="7.5"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path d="M1,1.5 L8.5,5 L1,8.5 L2.8,5 Z" className={`vn-arr t-${tone}`} />
        </marker>
      ))}
    </defs>
  );
}

function Grid({ uid }: { uid: string }) {
  const lines = [];
  for (let i = -10; i <= 20; i++) {
    lines.push(<path key={`a${i}`} d={pathD([[i, -10], [i, 20]])} />);
    lines.push(<path key={`b${i}`} d={pathD([[-10, i], [20, i]])} />);
  }
  return (
    <g className="vn-grid" mask={`url(#${uid}-grid-mask)`}>
      {lines}
    </g>
  );
}

// ---------------------------------------------------------------- 이름표 배치

type Label = {
  key: string;
  ownerId?: string;
  kind: "node" | "tag" | "edge" | "shelf";
  text: string;
  sub?: string;
  tone?: Tone;
  ax: number; // 기준점 (지시선 끝)
  ay: number;
  x: number; // 이름표 가운데
  y: number;
  w: number;
  h: number;
  prio: number;
  leader?: boolean;
  align?: "center" | "left";
};

const FS = { node: 12.5, tag: 12, edge: 11, shelf: 11 };

function makeLabel(
  key: string,
  kind: Label["kind"],
  text: string,
  ax: number,
  ay: number,
  dy: number,
  prio: number,
  tone?: Tone,
  sub?: string,
  ownerId?: string,
  align: "center" | "left" = "center",
): Label {
  const fs = FS[kind];
  const padX = kind === "shelf" ? 8 : 18;
  const w = Math.max(textWidth(text, fs), sub ? textWidth(sub, 10) : 0) + padX;
  const h = kind === "shelf" ? 11 : sub ? 34 : fs + 12;
  const x = align === "left" ? ax + w / 2 : ax;
  return { key, ownerId, kind, text, sub, tone, ax, ay, x, y: ay + dy, w, h, prio, align };
}

function collectLabels(entities: Entity[]): Label[] {
  const out: Label[] = [];
  for (const e of entities) {
    if (e.kind === "block" && e.label) {
      const [w, d, h] = e.size ?? [1.4, 1.4, 1];
      const [bx, by] = proj(e.at);
      const lh = e.sub ? 34 : FS.node + 12;
      if (e.labelPos === "front") {
        // 블록 앞쪽 가장 낮은 꼭짓점 [w, d, 0] 아래에 겹치지 않게 배치
        const [cx] = proj([w / 2, d / 2, 0]);
        const [, bottomY] = proj([w, d, 0]);
        out.push(makeLabel(`b:${e.id}`, "node", e.label, bx + cx, by + bottomY, lh / 2 + 10, 2, undefined, e.sub, e.id));
      } else {
        // 블록 윗면 가장 높은 꼭짓점 [0, 0, h] 위에 겹치지 않게 배치
        const [cx] = proj([w / 2, d / 2, h]);
        const [, topY] = proj([0, 0, h]);
        out.push(makeLabel(`b:${e.id}`, "node", e.label, bx + cx, by + topY, -(lh / 2 + 10), 2, undefined, e.sub, e.id));
      }
    } else if (e.kind === "tag") {
      const [x, y] = proj(e.at);
      const [ax, ay] = e.anchor ? proj(e.anchor) : [x, y];
      const align = e.align ?? (e.anchor ? "left" : "center");
      const l = makeLabel(`t:${e.id}`, "tag", e.text, x, y, 0, 1, e.tone ?? "paper", undefined, undefined, align);
      if (e.anchor) {
        l.ax = ax;
        l.ay = ay;
        l.leader = true;
      }
      out.push(l);
    } else if (e.kind === "flow" && e.label) {
      const mid = samplePath(e.path, e.fail ? 0.44 : 0.5);
      out.push(makeLabel(`f:${e.id}`, "edge", e.label, mid.x, mid.y, -18, 3, e.tone));
    } else if (e.kind === "link" && e.label) {
      const mid = samplePath([e.from, e.to], 0.5);
      out.push(makeLabel(`l:${e.id}`, "edge", e.label, mid.x, mid.y, -16, 3, e.tone));
    } else if (e.kind === "shelf" && e.label) {
      const [x, y] = proj(e.at);
      const c = e.cell ?? 0.8;
      if (e.dir === "y") {
        const [ox, oy] = proj([c + 0.35, 0.3, 0.2]);
        const l = makeLabel(`s:${e.id}`, "shelf", e.label, x + ox, y + oy, 0, 4, undefined, undefined, e.id);
        l.x += l.w / 2;
        out.push(l);
      } else {
        const [ox, oy] = proj([-0.25, c / 2, 0.2]);
        const l = makeLabel(`s:${e.id}`, "shelf", e.label, x + ox, y + oy, 0, 4, undefined, undefined, e.id);
        l.x -= l.w / 2 + 6;
        out.push(l);
      }
    } else if (e.kind === "plate" && e.label) {
      const [x, y] = proj(e.at);
      const [ox, oy] = proj([0.25, e.size[1] - 0.15, 0]);
      const l = makeLabel(`p:${e.id}`, "shelf", e.label, x + ox, y + oy, 10, 5);
      l.x += l.w / 2;
      out.push(l);
    }
  }
  return out;
}

type Obstacle = { id?: string; kind: "block" | "shelf" | "fail"; x: number; y: number; w: number; h: number };

/** 블록·선반·실패 X 마커의 화면 점유 영역을 모아 이름표가 가리지 않게 보호한다. */
function collectObstacles(entities: Entity[]): Obstacle[] {
  const out: Obstacle[] = [];
  for (const e of entities) {
    if (e.kind === "block") {
      const [x, y, z] = p3(e.at);
      const [w, d, h] = e.size ?? [1.4, 1.4, 1];
      const pts = [
        [x, y, z],
        [x + w, y, z],
        [x, y + d, z],
        [x + w, y + d, z],
        [x, y, z + h],
        [x + w, y, z + h],
        [x, y + d, z + h],
        [x + w, y + d, z + h],
      ].map((p) => proj(p as P3));
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      const y0 = Math.min(...ys);
      const y1 = Math.max(...ys);
      out.push({ id: e.id, kind: "block", x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
    } else if (e.kind === "shelf") {
      const [x, y, z] = p3(e.at);
      const c = e.cell ?? 0.8;
      const len = e.slots.length * c;
      const sw = e.dir === "y" ? c : len;
      const sd = e.dir === "y" ? len : c;
      const sh = 0.36;
      const pts = [
        [x, y, z],
        [x + sw, y, z],
        [x, y + sd, z],
        [x + sw, y + sd, z],
        [x, y, z + sh],
        [x + sw, y + sd, z + sh],
      ].map((p) => proj(p as P3));
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs);
      const x1 = Math.max(...xs);
      const y0 = Math.min(...ys);
      const y1 = Math.max(...ys);
      out.push({ id: e.id, kind: "shelf", x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
    } else if (e.kind === "flow" && e.fail) {
      const pt = samplePath(e.path, 0.84);
      out.push({ kind: "fail", x: pt.x, y: pt.y, w: 24, h: 24 });
    }
  }
  return out;
}

/** 우선순위 순으로 놓고, 이미 놓인 이름표나 도형과 겹치면 가까운 빈자리로 옮긴다. */
function placeLabels(labels: Label[], obstacles: Obstacle[]): Label[] {
  const placed: Label[] = [];
  const order = [...labels].sort((a, b) => a.prio - b.prio);
  for (const l of order) {
    // 앵커가 있는 좌측 정렬 콜아웃(해부도 범례)은 세로 위치만 미세 조정해 정렬을 지킨다.
    if (l.align === "left" && l.leader) {
      let y = l.y;
      for (let step = 0; step < 6; step++) {
        const hit = placed.some((q) => overlap(l.x, y, l.w, l.h, q.x, q.y, q.w, q.h));
        if (!hit) break;
        y += step % 2 === 0 ? (l.h + 5) * Math.ceil((step + 1) / 2) : -(l.h + 5) * Math.ceil((step + 1) / 2);
      }
      placed.push({ ...l, x: round(l.x), y: round(y) });
      continue;
    }

    const base = { x: l.x, y: l.y };
    const cands: [number, number][] = [[0, 0]];
    if (l.kind === "shelf") {
      // 선반 라벨은 선반 왼쪽/바깥 방향으로만 이동해 셀 위를 침범하지 않게 한다.
      for (let r = 1; r <= 4; r++) {
        cands.push([-14 * r, 0], [-14 * r, -10 * r], [-14 * r, 10 * r], [0, -16 * r], [0, 16 * r]);
      }
    } else {
      for (let r = 1; r <= 5; r++) {
        const dy = (l.h * 0.75 + 6) * r;
        const dx = (l.w * 0.42 + 10) * r;
        cands.push([0, -dy], [0, dy], [dx, 0], [-dx, 0], [dx, -dy], [-dx, -dy], [dx, dy], [-dx, dy]);
      }
    }

    let best = base;
    for (const [ox, oy] of cands) {
      const p = { x: base.x + ox, y: base.y + oy };
      const hitsLabel = placed.some((q) => overlap(p.x, p.y, l.w, l.h, q.x, q.y, q.w, q.h));
      const hitsObstacle = obstacles.some((q) => {
        if (l.kind === "shelf" && q.kind === "block") return false;
        if (l.kind === "node" && q.kind === "block" && q.id === l.ownerId) return false;
        return overlap(p.x, p.y, l.w, l.h, q.x, q.y, q.w, q.h, l.kind === "shelf" ? 2 : 4);
      });
      if (!hitsLabel && !hitsObstacle) {
        best = p;
        break;
      }
    }
    const moved = Math.hypot(best.x - base.x, best.y - base.y);
    placed.push({
      ...l,
      x: round(best.x),
      y: round(best.y),
      leader: l.leader || (moved > 10 && l.kind !== "shelf" && l.kind !== "node"),
    });
  }
  return placed;
}

/** 도형만으로 구한 viewBox를 이름표와 상단 타일 여백까지 들어가게 넓힌다. */
function withLabels(
  [x, y, w, h]: [number, number, number, number],
  labels: Label[],
  hasTiles: boolean,
): [number, number, number, number] {
  let x0 = x, y0 = y, x1 = x + w, y1 = y + h;
  const pad = 16;
  for (const l of labels) {
    x0 = Math.min(x0, l.x - l.w / 2 - pad);
    x1 = Math.max(x1, l.x + l.w / 2 + pad);
    y0 = Math.min(y0, l.y - l.h / 2 - pad);
    y1 = Math.max(y1, l.y + l.h / 2 + pad);
  }
  if (hasTiles) y0 -= 34;
  return [Math.round(x0), Math.round(y0), Math.round(x1 - x0), Math.round(y1 - y0)];
}

function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number, pad = 3) {
  return Math.abs(ax - bx) * 2 < aw + bw + pad * 2 && Math.abs(ay - by) * 2 < ah + bh + pad * 2;
}

function round(n: number) {
  return Math.round(n * 10) / 10;
}

function Pill({ text, sub, tone, kind, w, h }: { text: string; sub?: string; tone?: Tone; kind: Label["kind"]; w: number; h: number }) {
  const fs = FS[kind];
  return (
    <g className={`vn-pill-l k-${kind} t-${tone ?? "paper"}`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={kind === "node" ? 8 : 6} />
      <text x={0} y={sub ? -3.5 : fs * 0.35} textAnchor="middle" style={{ fontSize: fs }}>
        {text}
      </text>
      {sub && (
        <text x={0} y={11.5} textAnchor="middle" className="sub">
          {sub}
        </text>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- 블록 (둥근 프리즘 & 원통)

function BlockView({ b, uid }: { b: Block; uid: string }) {
  if (b.shape === "cylinder" || b.icon === "db") return <CylinderView b={b} uid={uid} />;
  const [w, d, h] = b.size ?? [1.4, 1.4, 1];
  const T0 = proj([0, 0, h]);
  const T1 = proj([w, 0, h]);
  const T2 = proj([w, d, h]);
  const T3 = proj([0, d, h]);
  const B0 = proj([0, 0, 0]);
  const B1 = proj([w, 0, 0]);
  const B2 = proj([w, d, 0]);
  const B3 = proj([0, d, 0]);

  const r = Math.min(7.5, Math.min(w, d) * 4.5, h * 10 + 2.8);
  const outline = roundedPolyPath([T0, T1, B1, B2, B3, T3], r);
  const topD = roundedPolyPath([T0, T1, T2, T3], r * 0.85);
  const leftPoly = `${T3[0]},${T3[1]} ${T2[0]},${T2[1]} ${B2[0]},${B2[1]} ${B3[0]},${B3[1]}`;
  const rightPoly = `${T2[0]},${T2[1]} ${T1[0]},${T1[1]} ${B1[0]},${B1[1]} ${B2[0]},${B2[1]}`;
  const topPoly = `${T0[0]},${T0[1]} ${T1[0]},${T1[1]} ${T2[0]},${T2[1]} ${T3[0]},${T3[1]}`;

  const m = 0.42;
  const foot = roundedPolyPath(
    [proj([-m, -m, 0]), proj([w + m, -m, 0]), proj([w + m, d + m, 0]), proj([-m, d + m, 0])],
    10,
  );
  const shadow = roundedPolyPath([B0, B1, B2, B3], Math.min(8, r + 1));
  const clipId = `${uid}-cp-${b.id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;

  return (
    <g className={`vn-block t-${b.tone} ${b.emphasis ?? ""}`}>
      {b.footprint !== false && <path className="foot" d={foot} />}
      <g transform="translate(0, 5)" filter={`url(#${uid}-blur)`}>
        <path className="shadow" d={shadow} />
      </g>
      <clipPath id={clipId}>
        <path d={outline} />
      </clipPath>
      <path className="f-base" d={outline} />
      <g clipPath={`url(#${clipId})`}>
        <polygon points={leftPoly} fill={`url(#${uid}-left)`} />
        <polygon points={rightPoly} fill={`url(#${uid}-right)`} />
        <polygon points={topPoly} fill={`url(#${uid}-top)`} />
        <path
          className="bevel-hi"
          d={`M${T3[0].toFixed(1)},${(T3[1] - 0.8).toFixed(1)} L${T2[0].toFixed(1)},${(T2[1] - 0.8).toFixed(1)} L${T1[0].toFixed(1)},${(T1[1] - 0.8).toFixed(1)}`}
        />
        <path
          className="crease"
          d={`M${T3[0].toFixed(1)},${T3[1].toFixed(1)} L${T2[0].toFixed(1)},${T2[1].toFixed(1)} L${T1[0].toFixed(1)},${T1[1].toFixed(1)} M${T2[0].toFixed(1)},${T2[1].toFixed(1)} L${B2[0].toFixed(1)},${B2[1].toFixed(1)}`}
        />
      </g>
      <path className="outline" d={outline} />
      <Icon kind={b.icon} w={w} d={d} h={h} />
      {b.emphasis === "alert" && <path className="alert-ring" d={topD} />}
      {b.meter && <BlockMeter meter={b.meter} w={w} d={d} h={h} />}
    </g>
  );
}

function CylinderView({ b, uid }: { b: Block; uid: string }) {
  const [w, d, h] = b.size ?? [1.7, 1.7, 1.8];
  const [tx, ty] = proj([w / 2, d / 2, h]);
  const [bx, by] = proj([w / 2, d / 2, 0]);
  const rx = ((w + d) / 2) * CX * 0.48;
  const ry = ((w + d) / 2) * CY * 0.48;
  const bodyD = `M${(tx - rx).toFixed(1)},${ty.toFixed(1)} L${(bx - rx).toFixed(1)},${by.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 0,0 ${(bx + rx).toFixed(1)},${by.toFixed(1)} L${(tx + rx).toFixed(1)},${ty.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 0,1 ${(tx - rx).toFixed(1)},${ty.toFixed(1)} Z`;
  const m = 0.42;
  const foot = roundedPolyPath(
    [proj([-m, -m, 0]), proj([w + m, -m, 0]), proj([w + m, d + m, 0]), proj([-m, d + m, 0])],
    10,
  );
  const ring1Y = ty + (by - ty) * 0.36;
  const ring2Y = ty + (by - ty) * 0.68;

  return (
    <g className={`vn-block vn-cyl t-${b.tone} ${b.emphasis ?? ""}`}>
      {b.footprint !== false && <path className="foot" d={foot} />}
      <g transform="translate(0, 5)" filter={`url(#${uid}-blur)`}>
        <ellipse className="shadow" cx={bx} cy={by} rx={rx * 1.04} ry={ry * 1.08} />
      </g>
      <path className="f-base" d={bodyD} />
      <path d={bodyD} fill={`url(#${uid}-cyl)`} />
      <path
        className="crease"
        d={`M${(tx - rx + 1).toFixed(1)},${ring1Y.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 0,0 ${(tx + rx - 1).toFixed(1)},${ring1Y.toFixed(1)} M${(tx - rx + 1).toFixed(1)},${ring2Y.toFixed(1)} A${rx.toFixed(1)},${ry.toFixed(1)} 0 0,0 ${(tx + rx - 1).toFixed(1)},${ring2Y.toFixed(1)}`}
      />
      <ellipse className="f-base" cx={tx} cy={ty} rx={rx} ry={ry} />
      <ellipse cx={tx} cy={ty} rx={rx} ry={ry} fill={`url(#${uid}-top)`} />
      <ellipse className="crease-top" cx={tx} cy={ty} rx={rx} ry={ry} />
      <path className="outline" d={bodyD} />
      {b.emphasis === "alert" && <ellipse className="alert-ring" cx={tx} cy={ty} rx={rx + 3} ry={ry + 2} />}
      {b.meter && <BlockMeter meter={b.meter} w={w} d={d} h={h} />}
    </g>
  );
}

function BlockMeter({ meter, w, d, h }: { meter: NonNullable<Block["meter"]>; w: number; d: number; h: number }) {
  const [cx] = proj([w / 2, d / 2, h]);
  const [, topY] = proj([0, 0, h]);
  const max = meter.max ?? 100;
  const pct = Math.max(0, Math.min(1, meter.value / Math.max(max, 1)));
  const mw = 92;
  const mh = 20;
  const barW = 40;
  const x = cx - mw / 2;
  const y = topY - mh - 10;
  const label = meter.label ?? `${Math.round(pct * 100)}%`;
  return (
    <g className={`vn-meter-pill t-${meter.tone ?? (pct >= 0.9 ? "bad" : pct >= 0.6 ? "warn" : "l4")}`} transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}>
      <rect width={mw} height={mh} rx={10} className="m-bg" />
      <rect x={7} y={7} width={barW} height={6} rx={3} className="m-track" />
      <rect x={7} y={7} width={Math.max(4, barW * pct)} height={6} rx={3} className="m-fill" />
      <text x={mw - 6} y={13.5} textAnchor="end" className="m-txt">
        {label}
      </text>
    </g>
  );
}

function Icon({ kind, w, d, h }: { kind?: Block["icon"]; w: number; d: number; h: number }) {
  if (!kind) return null;
  switch (kind) {
    case "server":
    case "db": {
      const rows = Math.max(2, Math.min(4, Math.round(h / 0.52)));
      return (
        <g className="icon">
          {Array.from({ length: rows }, (_, i) => {
            const z = (h * (i + 0.65)) / (rows + 0.3);
            const [x, y] = proj([w, d * 0.8, z]);
            return (
              <g key={i}>
                <path d={pathD([[w, d * 0.16, z], [w, d * 0.62, z]])} />
                <circle cx={x} cy={y} r={2.3} className="led" />
              </g>
            );
          })}
        </g>
      );
    }
    case "switch": {
      const [tx, ty] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          {Array.from({ length: 5 }, (_, i) => {
            const [x, y] = proj([w, d * (0.14 + i * 0.175), h * 0.45]);
            return <rect key={i} x={x - 2.3} y={y - 2.3} width={4.6} height={4.6} rx={1} />;
          })}
          <path d={`M${tx - 10},${ty - 2.5} L${tx + 6},${ty - 2.5} M${tx + 3},${ty - 5} L${tx + 6},${ty - 2.5} L${tx + 3},${ty}`} />
          <path d={`M${tx + 10},${ty + 2.5} L${tx - 6},${ty + 2.5} M${tx - 3},${ty} L${tx - 6},${ty + 2.5} L${tx - 3},${ty + 5}`} />
        </g>
      );
    }
    case "router": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <ellipse cx={x} cy={y} rx={CX * w * 0.33} ry={CY * d * 0.33} />
          <path d={`M${x - 9},${y} L${x + 9},${y} M${x},${y - 5.5} L${x},${y + 5.5}`} />
          <path d={`M${x + 6.5},${y - 2.2} L${x + 9.5},${y} L${x + 6.5},${y + 2.2} M${x - 6.5},${y - 2.2} L${x - 9.5},${y} L${x - 6.5},${y + 2.2}`} />
        </g>
      );
    }
    case "host": {
      const pts = [proj([w, d * 0.18, h * 0.22]), proj([w, d * 0.82, h * 0.22]), proj([w, d * 0.82, h * 0.82]), proj([w, d * 0.18, h * 0.82])];
      const [tx, ty] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <polygon className="screen" points={pts.map((p) => p.join(",")).join(" ")} />
          <path d={`M${tx - 6},${ty - 1} L${tx + 6},${ty - 1} M${tx - 4},${ty + 2.5} L${tx + 4},${ty + 2.5}`} opacity="0.55" />
        </g>
      );
    }
    case "process": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <circle cx={x} cy={y - 2} r={3.6} />
          <path d={`M${x - 6.5},${y + 6.5} Q${x},${y} ${x + 6.5},${y + 6.5}`} />
        </g>
      );
    }
    case "socket": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <ellipse cx={x} cy={y} rx={CX * w * 0.32} ry={CY * d * 0.32} />
          <ellipse cx={x} cy={y} rx={CX * w * 0.17} ry={CY * d * 0.17} className="hole" />
        </g>
      );
    }
    case "nic": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <rect x={x - 5} y={y - 3.5} width={10} height={7} rx={1.5} className="screen" />
          <path d={`M${x - 9},${y} L${x - 5.5},${y} M${x + 5.5},${y} L${x + 9},${y} M${x},${y - 6.5} L${x},${y - 4} M${x},${y + 4} L${x},${y + 6.5}`} />
        </g>
      );
    }
    case "lb": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <path d={`M${x - 9},${y} L${x},${y} L${x + 8},${y - 4.5} M${x},${y} L${x + 8},${y + 4.5}`} />
          <circle cx={x - 9} cy={y} r={1.8} className="hole" />
          <circle cx={x + 8} cy={y - 4.5} r={1.8} className="hole" />
          <circle cx={x + 8} cy={y + 4.5} r={1.8} className="hole" />
        </g>
      );
    }
    case "firewall": {
      return (
        <g className="icon">
          {[1, 2, 3].map((i) => {
            const z = (h * i) / 4;
            return <path key={i} d={pathD([[w * 0.14, d, z], [w * 0.86, d, z]])} />;
          })}
          <path d={pathD([[w * 0.48, d, h * 0.25], [w * 0.48, d, h * 0.5]])} />
          <path d={pathD([[w * 0.3, d, h * 0.5], [w * 0.3, d, h * 0.75]])} />
          <path d={pathD([[w * 0.7, d, h * 0.5], [w * 0.7, d, h * 0.75]])} />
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
          <path d={`M${x - 7.5},${y - 4.5} L${x + 7.5},${y + 4.5} M${x + 7.5},${y - 4.5} L${x - 7.5},${y + 4.5}`} />
        </g>
      );
    }
  }
}

// ---------------------------------------------------------------- 선반(소켓 표, 포트, 버퍼)

function ShelfView({ s, uid }: { s: Shelf; uid: string }) {
  const c = s.cell ?? 0.8;
  const h = 0.34;
  const dirY = s.dir === "y";
  const sw = dirY ? c : s.slots.length * c;
  const sd = dirY ? s.slots.length * c : c;
  const shadow = roundedPolyPath([proj([0, 0, 0]), proj([sw, 0, 0]), proj([sw, sd, 0]), proj([0, sd, 0])], 5);

  return (
    <g className="vn-shelf">
      <g transform="translate(0, 4)" filter={`url(#${uid}-blur)`}>
        <path className="shadow" d={shadow} />
      </g>
      {s.slots.map((slot, i) => {
        const ox = dirY ? 0 : i * c;
        const oy = dirY ? i * c : 0;
        const top = poly([[ox, oy, h], [ox + c, oy, h], [ox + c, oy + c, h], [ox, oy + c, h]]);
        const left = poly([[ox, oy + c, 0], [ox + c, oy + c, 0], [ox + c, oy + c, h], [ox, oy + c, h]]);
        const right = poly([[ox + c, oy, 0], [ox + c, oy + c, 0], [ox + c, oy + c, h], [ox + c, oy, h]]);
        const [tx, ty] = proj([ox + c / 2, oy + c / 2, h]);
        return (
          <g key={i} className={`vn-slot t-${slot.tone}`}>
            <polygon className="f-base" points={left} />
            <polygon className="shade" points={left} fill={`url(#${uid}-left)`} />
            <polygon className="f-base" points={right} />
            <polygon className="shade" points={right} fill={`url(#${uid}-right)`} />
            <polygon className="f-base" points={top} />
            <polygon className="shade" points={top} fill={`url(#${uid}-top)`} />
            {slot.text && (
              <text x={tx} y={ty + 3.6} className="slot-text" textAnchor="middle" style={{ fontSize: Math.min(10.5, 6.8 + c * 3.8) }}>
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
  const dPath = roundedPolyPath([proj([0, 0, 0]), proj([w, 0, 0]), proj([w, d, 0]), proj([0, d, 0])], 12);
  return (
    <g className={`vn-plate t-${p.tone ?? "neutral"}`}>
      <path d={dPath} />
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

// ---------------------------------------------------------------- 패킷 (화살표 + 도착 펄스 + 84% 실패 X)

function FlowView({ f, uid, reduced }: { f: Flow; uid: string; reduced: boolean }) {
  const dur = f.dur ?? 1.8;
  const cycle = +(dur * 1.35).toFixed(2);
  const fullD = trimPathEnd(f.path, 4, f.fail ? 0 : 10);
  const failPt = f.fail ? samplePath(f.path, 0.84) : null;
  const endPt = samplePath(f.path, 1);
  // 실패 흐름은 84% 지점에서 멈추고 그 자리에 X를 표시해 목적지 블록·슬롯을 가리지 않는다.
  const keyPoints = f.fail ? "0;0.84;0.84" : "0;1;1";

  return (
    <motion.g
      className={`vn-flow t-${f.tone}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <path d={fullD} className="trail" />
      <path
        d={fullD}
        className={`trail-line ${f.fail ? "is-fail" : ""}`}
        markerEnd={f.fail ? undefined : `url(#${uid}-arr-${f.tone})`}
      />
      {!f.fail && !reduced && (
        <circle cx={endPt.x} cy={endPt.y} r={5} className="arrival-ring">
          <animate attributeName="r" values="5;5;15;16" keyTimes="0;0.72;0.96;1" dur={`${cycle}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;0;0.75;0" keyTimes="0;0.72;0.84;1" dur={`${cycle}s`} repeatCount="indefinite" />
        </circle>
      )}
      {f.fail && failPt && (
        <g transform={`translate(${failPt.x.toFixed(1)},${failPt.y.toFixed(1)})`} className="fail">
          <circle r={9.5} />
          <path d="M-4,-4 L4,4 M4,-4 L-4,4" />
        </g>
      )}
      <g>
        <animateMotion path={fullD} dur={`${cycle}s`} repeatCount="indefinite" keyPoints={keyPoints} keyTimes="0;0.74;1" calcMode="linear" />
        <circle r={9.5} className="pkt-halo" />
        <circle r={5.8} className="pkt" />
      </g>
    </motion.g>
  );
}

export { p3 };
