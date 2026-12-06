import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useMemo } from "react";
import type { Block, Entity, Flow, Frame, Link, Plate, Shelf, Tag, Tone, Window } from "./types";
import { CX, CY, CZ, depth, fitView, p3, pathD, poly, proj, textWidth } from "./iso";

const spring = { type: "spring", stiffness: 160, damping: 24, mass: 0.9 } as const;

type Props = { frame: Frame; reduced: boolean };

export const Stage = forwardRef<SVGSVGElement, Props>(function Stage({ frame, reduced }, ref) {
  const view = frame.view ?? fitView(frame.entities);
  const sorted = useMemo(
    () => [...frame.entities].sort((a, b) => depth(a) - depth(b)),
    [frame.entities],
  );
  return (
    <motion.svg
      ref={ref}
      className="vn-stage-svg"
      role="img"
      aria-label={frame.caption}
      initial={false}
      animate={{ viewBox: view.join(" ") }}
      transition={reduced ? { duration: 0 } : { duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
      preserveAspectRatio="xMidYMid meet"
    >
      <Grid />
      <AnimatePresence initial={false}>
        {sorted.map((e) => (
          <EntityView key={`${e.kind}:${e.id}`} e={e} reduced={reduced} />
        ))}
      </AnimatePresence>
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

function EntityView({ e, reduced }: { e: Entity; reduced: boolean }) {
  const t = reduced ? { duration: 0 } : spring;
  if (e.kind === "flow") return <FlowView f={e} />;
  if (e.kind === "tag" && e.timeline) return <TimelineTag tag={e} />;
  const [x, y] = anchor(e);
  return (
    <motion.g
      initial={{ opacity: 0, x, y: y - 10 }}
      animate={{ opacity: 1, x, y }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.25 } }}
      transition={t}
    >
      {e.kind === "block" && <BlockView b={e} />}
      {e.kind === "shelf" && <ShelfView s={e} />}
      {e.kind === "link" && <LinkView l={e} />}
      {e.kind === "tag" && <TagView text={e.text ?? ""} tone={e.tone} size={e.size} />}
      {e.kind === "plate" && <PlateView p={e} />}
    </motion.g>
  );
}

/** 요소를 옮길 때 기준점. 링크는 이미 절대 좌표로 그리므로 0. */
function anchor(e: Entity): [number, number] {
  if (e.kind === "link") return [0, 0];
  if (e.kind === "flow") return [0, 0];
  return proj(e.at);
}

// ---------------------------------------------------------------- 블록

function BlockView({ b }: { b: Block }) {
  const [w, d, h] = b.size ?? [1.4, 1.4, 1];
  const top = poly([[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]]);
  const left = poly([[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]]);
  const right = poly([[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]]);
  const shadow = poly([[0.25, 0.25, 0], [w + 0.25, 0.25, 0], [w + 0.25, d + 0.25, 0], [0.25, d + 0.25, 0]]);
  const [lx, ly] = b.labelPos === "front" ? proj([w / 2, d, h * 0.15]) : proj([w / 2, d / 2, h]);
  const cls = `vn-block t-${b.tone} ${b.emphasis ?? ""}`;
  return (
    <g className={cls}>
      <polygon className="shadow" points={shadow} />
      <polygon className="f-left" points={left} />
      <polygon className="f-right" points={right} />
      <polygon className="f-top" points={top} />
      <Icon kind={b.icon} w={w} d={d} h={h} />
      {b.emphasis === "alert" && (
        <polygon className="alert-ring" points={top} />
      )}
      {b.label && (
        <g transform={`translate(${lx},${ly - (b.labelPos === "front" ? -16 : 16)})`}>
          <TagView text={b.label} sub={b.sub} tone={b.tone} plain />
        </g>
      )}
    </g>
  );
}

function Icon({ kind, w, d, h }: { kind?: Block["icon"]; w: number; d: number; h: number }) {
  if (!kind) return null;
  switch (kind) {
    case "server":
    case "db": {
      const rows = Math.max(2, Math.round(h / 0.5));
      return (
        <g className="icon">
          {Array.from({ length: rows }, (_, i) => {
            const z = (h * (i + 0.6)) / (rows + 0.2);
            return <path key={i} d={pathD([[w, d * 0.18, z], [w, d * 0.62, z]])} />;
          })}
          {Array.from({ length: rows }, (_, i) => {
            const z = (h * (i + 0.6)) / (rows + 0.2);
            const [x, y] = proj([w, d * 0.8, z]);
            return <circle key={`c${i}`} cx={x} cy={y} r={1.8} className="led" />;
          })}
        </g>
      );
    }
    case "switch":
      return (
        <g className="icon">
          {Array.from({ length: 5 }, (_, i) => {
            const [x, y] = proj([w, d * (0.15 + i * 0.17), h * 0.45]);
            return <rect key={i} x={x - 2.4} y={y - 2.4} width={4.8} height={4.8} rx={1} />;
          })}
        </g>
      );
    case "router": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <ellipse cx={x} cy={y} rx={CX * w * 0.32} ry={CY * d * 0.32} />
          <path d={`M${x - 9},${y} L${x + 9},${y} M${x},${y - 5} L${x},${y + 5}`} />
        </g>
      );
    }
    case "host": {
      const a = proj([w, d * 0.2, h * 0.25]);
      const b = proj([w, d * 0.8, h * 0.25]);
      const c = proj([w, d * 0.8, h * 0.8]);
      const e = proj([w, d * 0.2, h * 0.8]);
      return (
        <g className="icon">
          <polygon className="screen" points={[a, b, c, e].map((p) => p.join(",")).join(" ")} />
        </g>
      );
    }
    case "process": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <circle cx={x} cy={y - 1} r={3.2} />
          <path d={`M${x - 5},${y + 6} Q${x},${y} ${x + 5},${y + 6}`} />
        </g>
      );
    }
    case "socket": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <ellipse cx={x} cy={y} rx={CX * w * 0.22} ry={CY * d * 0.22} className="hole" />
        </g>
      );
    }
    case "lb":
    case "firewall": {
      const rows = 3;
      return (
        <g className="icon">
          {Array.from({ length: rows }, (_, i) => {
            const z = (h * (i + 1)) / (rows + 1);
            return <path key={i} d={pathD([[w * 0.1, d, z], [w * 0.9, d, z]])} />;
          })}
        </g>
      );
    }
    case "cloud": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <path d={`M${x - 12},${y + 3} a6,6 0 0 1 4,-9 a8,8 0 0 1 15,1 a5,5 0 0 1 3,8 z`} />
        </g>
      );
    }
    case "attacker": {
      const [x, y] = proj([w / 2, d / 2, h]);
      return (
        <g className="icon">
          <path d={`M${x - 7},${y - 4} L${x + 7},${y + 4} M${x + 7},${y - 4} L${x - 7},${y + 4}`} />
        </g>
      );
    }
    case "nic":
      return null;
  }
}

// ---------------------------------------------------------------- 선반(소켓 표, 큐, 버퍼)

function ShelfView({ s }: { s: Shelf }) {
  const c = s.cell ?? 0.7;
  const h = 0.32;
  const dirY = s.dir === "y";
  const cells = s.slots.map((slot, i) => {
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
          <text x={tx} y={ty + 3.5} className="slot-text" textAnchor="middle">
            {slot.text}
          </text>
        )}
      </g>
    );
  });
  // 뒤쪽 칸부터 그린다
  const ordered = dirY ? cells : cells;
  const [lx, ly] = dirY ? proj([0, 0, h]) : proj([0, 0, h]);
  return (
    <g className="vn-shelf">
      {ordered}
      {s.label && (
        <text x={lx - 8} y={ly - 6} className="shelf-label" textAnchor="end">
          {s.label}
        </text>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- 바닥 판

function PlateView({ p }: { p: Plate }) {
  const [w, d] = p.size;
  const pts = poly([[0, 0, 0], [w, 0, 0], [w, d, 0], [0, d, 0]]);
  const [lx, ly] = proj([0.15, d - 0.1, 0]);
  return (
    <g className={`vn-plate t-${p.tone ?? "neutral"}`}>
      <polygon points={pts} />
      {p.label && (
        <text x={lx + 6} y={ly - 8} className="plate-label">
          {p.label}
        </text>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- 선

function LinkView({ l }: { l: Link }) {
  const d = pathD([l.from, l.to]);
  const style = l.style ?? "cable";
  const [a, b] = [proj(l.from), proj(l.to)];
  const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return (
    <g className={`vn-link s-${style} t-${l.tone ?? "neutral"}`}>
      {style === "virtual" && <path d={d} className="glow" />}
      <path d={d} className="line" />
      {l.label && (
        <g transform={`translate(${mid[0]},${mid[1] - 12})`}>
          <TagView text={l.label} tone={l.tone} size="sm" />
        </g>
      )}
    </g>
  );
}

// ---------------------------------------------------------------- 이름표

function TagView({
  text,
  sub,
  tone,
  size = "md",
  plain,
}: {
  text: string;
  sub?: string;
  tone?: Tone;
  size?: "sm" | "md";
  plain?: boolean;
}) {
  const fs = size === "sm" ? 10.5 : 12;
  const w = Math.max(textWidth(text, fs), sub ? textWidth(sub, 10) : 0) + 14;
  const h = sub ? 32 : fs + 10;
  return (
    <g className={`vn-tag t-${tone ?? "paper"} ${plain ? "plain" : ""} sz-${size}`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5} />
      <text x={0} y={sub ? -3 : fs * 0.36} textAnchor="middle" style={{ fontSize: fs }}>
        {text}
      </text>
      {sub && (
        <text x={0} y={11} textAnchor="middle" className="sub">
          {sub}
        </text>
      )}
    </g>
  );
}

function TimelineTag({ tag }: { tag: Tag }) {
  const [x, y] = proj(tag.at);
  const cycle = tag.cycle ?? 3;
  return (
    <g transform={`translate(${x},${y})`}>
      {tag.timeline!.map((item, i) => (
        <g key={i} opacity={0}>
          <Blink window={item.at} cycle={cycle} />
          <TagView text={item.text} tone={item.tone ?? tag.tone} size={tag.size} />
        </g>
      ))}
    </g>
  );
}

/** 주기 안의 [시작, 끝] 동안만 보이게 하는 SMIL 애니메이션. */
function Blink({ window: [a, b], cycle }: { window: Window; cycle: number }) {
  const values: string[] = [];
  const times: string[] = [];
  if (a > 0) {
    values.push("0");
    times.push("0");
  }
  values.push("1");
  times.push(String(a));
  if (b < 1) {
    values.push("0");
    times.push(String(b));
  }
  if (values.length === 1) return <set attributeName="opacity" to="1" />;
  return (
    <animate
      attributeName="opacity"
      values={values.join(";")}
      keyTimes={times.join(";")}
      calcMode="discrete"
      dur={`${cycle}s`}
      repeatCount="indefinite"
    />
  );
}

// ---------------------------------------------------------------- 패킷 흐름

function FlowView({ f }: { f: Flow }) {
  const cycle = f.cycle ?? 3;
  const [a, b] = f.window ?? [0, 1];
  const d = pathD(f.path);
  const keyPoints: string[] = [];
  const keyTimes: string[] = [];
  const push = (p: number, t: number) => {
    if (keyTimes.length && Number(keyTimes[keyTimes.length - 1]) >= t) return;
    keyPoints.push(String(p));
    keyTimes.push(String(t));
  };
  push(0, 0);
  push(0, a);
  push(1, b);
  push(1, 1);
  if (keyTimes[keyTimes.length - 1] !== "1") {
    keyPoints.push("1");
    keyTimes.push("1");
  }
  const end = proj(f.path[f.path.length - 1]);
  const label = f.label ?? "";
  const lw = textWidth(label, 10) + 10;
  return (
    <motion.g
      className={`vn-flow t-${f.tone}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <path d={d} className="trail" />
      {f.fail && (
        <g transform={`translate(${end[0]},${end[1]})`} className="fail">
          <circle r={9} />
          <path d="M-4,-4 L4,4 M4,-4 L-4,4" />
        </g>
      )}
      <g opacity={a === 0 && b === 1 ? 1 : 0}>
        {!(a === 0 && b === 1) && <Blink window={[a, b]} cycle={cycle} />}
        <animateMotion
          path={d}
          dur={`${cycle}s`}
          repeatCount="indefinite"
          keyPoints={keyPoints.join(";")}
          keyTimes={keyTimes.join(";")}
          calcMode="linear"
        />
        {f.shape === "dot" ? (
          <circle r={4.5} className="pkt" />
        ) : (
          <g>
            <rect x={-8} y={-11} width={16} height={11} rx={2} className="pkt" />
            <path d="M-8,-11 L0,-5 L8,-11" className="pkt-flap" />
          </g>
        )}
        {label && (
          <g transform="translate(0,-20)">
            <rect x={-lw / 2} y={-8} width={lw} height={15} rx={4} className="pkt-label-bg" />
            <text y={3} textAnchor="middle" className="pkt-label">
              {label}
            </text>
          </g>
        )}
      </g>
    </motion.g>
  );
}

// 재사용 상수 (장면 파일에서 높이 계산에 씀)
export const ISO = { CX, CY, CZ, p3 };
