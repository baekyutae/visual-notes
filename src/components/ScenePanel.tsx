import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { sceneFor } from "../scenes/registry";
import { Stage } from "../scenes/Stage";
import type { Control, Params } from "../scenes/types";
import type { Section } from "../types";
import { badgeClass } from "./badge";

type Props = {
  track: string;
  slug: string;
  sections: Section[];
  active: Section;
  onJump: (key: string) => void;
  onStep: (delta: number) => void;
};

export function ScenePanel({ track, slug, sections, active, onJump, onStep }: Props) {
  const def = sceneFor(track, slug, active.key);
  const [params, setParams] = useState<Record<string, Params>>({});
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion() ?? false;
  const svgRef = useRef<SVGSVGElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const p = useMemo(() => ({ ...(def?.defaults ?? {}), ...(params[active.key] ?? {}) }), [def, params, active.key]);
  const frame = useMemo(() => def?.build(p), [def, p]);

  // 장면이나 조작 값이 바뀌면 패킷 시계를 0으로 되돌려 순서를 맞춘다.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.setCurrentTime(0);
    if (paused || reduced) svg.pauseAnimations();
    else svg.unpauseAnimations();
  }, [frame, paused, reduced]);

  const replay = () => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.setCurrentTime(0);
    setPaused(false);
    svg.unpauseAnimations();
  };

  const fullscreen = () => {
    const el = panelRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
  };

  // 키보드: ←/→ 절 이동, R 다시 재생, Space 일시정지, F 전체 화면
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (t.closest("input, textarea, select, [contenteditable], .vn-search, .lab")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        onStep(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onStep(-1);
      } else if (e.key === "r" || e.key === "R") {
        replay();
      } else if (e.key === " " && !t.closest("button, a, summary")) {
        e.preventDefault();
        setPaused((v) => !v);
      } else if (e.key === "f" || e.key === "F") {
        fullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const setParam = (id: string, value: string | number) =>
    setParams((all) => ({ ...all, [active.key]: { ...(all[active.key] ?? {}), [id]: value } }));

  const idx = sections.findIndex((s) => s.key === active.key);

  return (
    <aside className="vn-scene" aria-label="장면" ref={panelRef}>
      <div className="vn-scene-card">
        <div className="vn-scene-head">
          {def && <span className={`vn-badge b-${badgeClass(def.badge)}`}>{def.badge}</span>}
          <span className="vn-scene-title">
            <b>{active.num}</b> {active.title}
          </span>
        </div>
        <div className="vn-stage">
          {frame ? (
            <Stage ref={svgRef} frame={frame} reduced={reduced} />
          ) : (
            <div className="vn-stage-empty">이 레슨의 장면은 아직 없다.</div>
          )}
        </div>
        {frame && (
          <p className="vn-caption" aria-live="polite">
            {frame.caption}
          </p>
        )}
        {frame?.tiles && frame.tiles.length > 0 && (
          <div className="vn-tiles">
            {frame.tiles.map((t) => (
              <div key={t.label} className={`vn-tile t-${t.tone ?? "paper"}`}>
                <span>{t.label}</span>
                <b>{t.value}</b>
              </div>
            ))}
          </div>
        )}
        {def?.controls && (
          <div className="vn-controls">
            {def.controls.map((c) => (
              <ControlView key={c.id} c={c} value={p[c.id]} onChange={(v) => setParam(c.id, v)} />
            ))}
          </div>
        )}
        <div className="vn-stepbar">
          <button className="vn-icon-btn" onClick={() => onStep(-1)} disabled={idx <= 0} aria-label="이전 절" title="이전 절 (←)">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <ol className="vn-steps" aria-label="절">
            {sections.map((s, i) => (
              <li key={s.key}>
                <button
                  className={`${s.key === active.key ? "on" : ""} ${i < idx ? "past" : ""}`}
                  onClick={() => onJump(s.key)}
                  aria-label={`${s.num} ${s.title}`}
                  aria-current={s.key === active.key ? "step" : undefined}
                  title={`${s.num} ${s.title}`}
                />
              </li>
            ))}
          </ol>
          <button className="vn-icon-btn" onClick={() => onStep(1)} disabled={idx >= sections.length - 1} aria-label="다음 절" title="다음 절 (→)">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <span className="vn-step-count">
            {idx + 1}/{sections.length}
          </span>
          <span className="vn-gap" />
          <button className="vn-icon-btn" onClick={() => setPaused((v) => !v)} aria-label={paused ? "재생" : "일시정지"} title="일시정지 (Space)">
            {paused ? (
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor" /></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor" /></svg>
            )}
          </button>
          <button className="vn-icon-btn" onClick={replay} aria-label="다시 재생" title="다시 재생 (R)">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5v3h3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button className="vn-icon-btn vn-fs" onClick={fullscreen} aria-label="전체 화면" title="전체 화면 (F)">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>
    </aside>
  );
}

function ControlView({ c, value, onChange }: { c: Control; value: string | number | undefined; onChange: (v: string | number) => void }) {
  if (c.kind === "toggle") {
    return (
      <div className="vn-control">
        <span className="lbl">{c.label}</span>
        <div className="vn-seg" role="radiogroup" aria-label={c.label}>
          {c.options.map((o) => (
            <button key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <label className="vn-control">
      <span className="lbl">
        {c.label} <b>{value}{c.unit ?? ""}</b>
      </span>
      <input type="range" min={c.min} max={c.max} step={c.step ?? 1} value={Number(value ?? c.min)} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
