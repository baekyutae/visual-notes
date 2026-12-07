import { useEffect, useMemo, useRef, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { sceneFor, scenesFor } from "../scenes/registry";
import { Stage } from "../scenes/Stage";
import { EASE } from "../scenes/tween";
import type { Control, Params, Tone } from "../scenes/types";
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

const TONE_NAME: Partial<Record<Tone, string>> = {
  req: "보내는 요청", res: "응답", bad: "오류 · 공격", warn: "주의 · 재전송",
  l2: "L2", l3: "L3", l4: "L4", l7: "애플리케이션", neutral: "신호",
};

/** 정지 상태에서 패킷 시계를 멈춰 둘 시각(초). Stage의 가장 늦은 패킷 출발 시각보다 뒤여야 한다. */
const PAUSED_AT = 2.4;

export function ScenePanel({ track, slug, sections, active, onJump, onStep }: Props) {
  const lessonScenes = scenesFor(track, slug);
  const def = sceneFor(track, slug, active.key);
  const isFallback = Boolean(lessonScenes && !lessonScenes.sections[active.key]);
  const [params, setParams] = useState<Record<string, Params>>({});
  const [stepIdx, setStepIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const enterAtEnd = useRef(false);
  const reduced = useReducedMotion() ?? false;
  const svgRef = useRef<SVGSVGElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  const paramKey = isFallback ? "__fallback__" : active.key;
  const p = useMemo(() => ({ ...(def?.defaults ?? {}), ...(params[paramKey] ?? {}) }), [def, params, paramKey]);
  const steps = useMemo(() => def?.steps(p) ?? [], [def, p]);
  const idx = Math.min(stepIdx, Math.max(steps.length - 1, 0));
  const step = steps[idx];

  // 장면 정의(def)가 바뀔 때만 첫 단계(이전 절로 돌아온 경우에는 마지막 단계)로 초기화
  useEffect(() => {
    setStepIdx(enterAtEnd.current ? Number.MAX_SAFE_INTEGER : 0);
    enterAtEnd.current = false;
  }, [def]);

  // 단계가 바뀌면 패킷 시계를 0으로 되돌린다.
  // 새 흐름의 패킷은 선이 다 그려진 뒤(최대 약 2초) 출발하므로, 정지 상태에서는 그 뒤 시점에 멈춰 패킷이 보이게 한다.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.setCurrentTime(paused && !reduced ? PAUSED_AT : 0);
    if (paused || reduced) svg.pauseAnimations();
    else svg.unpauseAnimations();
  }, [step, paused, reduced]);

  const go = (delta: number) => {
    const next = idx + delta;
    if (next >= 0 && next < steps.length) {
      setStepIdx(next);
      return;
    }
    const s = sections.findIndex((x) => x.key === active.key);
    if (delta < 0 && s > 0) enterAtEnd.current = true;
    onStep(delta);
  };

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

  // 키보드: ←/→ 단계(끝에서는 다음 절), R 다시 재생, Space 일시정지, F 전체 화면
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (t.closest("input, textarea, select, [contenteditable], .vn-search, .lab, .vn-gutter")) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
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
    setParams((all) => ({ ...all, [paramKey]: { ...(all[paramKey] ?? {}), [id]: value } }));

  const secIdx = sections.findIndex((s) => s.key === active.key);
  const controls = (def?.controls ?? []).filter((c) => step?.controls?.includes(c.id));
  const legend = step
    ? [...new Set(step.entities.filter((e) => e.kind === "flow").map((e) => (e.kind === "flow" ? e.tone : "neutral")))].filter((t) => TONE_NAME[t])
    : [];
  const nextTitle = steps[idx + 1]?.title ?? sections[secIdx + 1]?.title;

  return (
    <aside className="vn-scene" aria-label="장면" ref={panelRef}>
      <div className="vn-scene-card">
        <div className="vn-scene-head">
          {def && <span className={`vn-badge b-${badgeClass(def.badge)}`}>{def.badge}</span>}
          <span className="vn-scene-title">
            <b>{active.num}</b> {active.title}
          </span>
          {isFallback && <span className="vn-scene-rep">대표 장면</span>}
          <span className="vn-sec-nav">
            <button className="vn-mini" onClick={() => onJump(sections[secIdx - 1]?.key)} disabled={secIdx <= 0} aria-label="이전 절">‹</button>
            <span>절 {secIdx + 1}/{sections.length}</span>
            <button className="vn-mini" onClick={() => onJump(sections[secIdx + 1]?.key)} disabled={secIdx >= sections.length - 1} aria-label="다음 절">›</button>
          </span>
        </div>

        <div className="vn-stage">
          {step ? <Stage ref={svgRef} step={step} reduced={reduced} /> : <div className="vn-stage-empty">이 절의 장면은 아직 없다.</div>}
          {step?.tiles && step.tiles.length > 0 && (
            <div className="vn-tiles">
              {step.tiles.map((t) => (
                <TileView key={t.label} label={t.label} value={t.value} tone={t.tone} reduced={reduced} />
              ))}
            </div>
          )}
          <div className="vn-stage-tools">
            <button className="vn-tool" onClick={replay} title="다시 재생 (R)">
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5v3h3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
              다시
            </button>
            <button className="vn-tool" onClick={() => setPaused((v) => !v)} title="일시정지 (Space)">
              {paused ? "재생" : "정지"}
            </button>
            <button className="vn-tool vn-fs" onClick={fullscreen} title="전체 화면 (F)" aria-label="전체 화면">
              <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          {legend.length > 0 && (
            <div className="vn-legend">
              {legend.map((t) => (
                <span key={t}>
                  <i className={`t-${t}`} />
                  {TONE_NAME[t]}
                </span>
              ))}
            </div>
          )}
        </div>

        {steps.length > 1 && (
          <ol className="vn-steplist" aria-label="이 절의 단계">
            {steps.map((s, i) => (
              <li key={i} className={i === idx ? "on" : i < idx ? "past" : ""}>
                <button onClick={() => setStepIdx(i)} aria-current={i === idx ? "step" : undefined}>
                  <span className="n">{i + 1}</span>
                  <span className="t">{s.title}</span>
                </button>
              </li>
            ))}
          </ol>
        )}

        {step && (
          <div className="vn-stepcard" aria-live="polite">
            <div className="vn-step-top">
              <span className="vn-step-no">
                단계 {idx + 1} / {steps.length}
              </span>
            </div>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
            {step.key && (
              <div className="vn-key">
                <span>핵심</span>
                {step.key}
              </div>
            )}
            {step.changed && step.changed.length > 0 && (
              <div className="vn-changed">
                <span className="lbl">바뀐 것</span>
                <ul>
                  {step.changed.map(([op, text], i) => (
                    <li key={i}>
                      <i className={op === "+" ? "add" : op === "-" ? "del" : "mod"}>{op === "-" ? "−" : op}</i>
                      {text}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {controls.length > 0 && (
          <div className="vn-controls-bar">
            {controls.map((c) => (
              <ControlView key={c.id} c={c} value={p[c.id]} onChange={(v) => setParam(c.id, v)} />
            ))}
          </div>
        )}

        <div className="vn-stepnav">
          <button className="vn-btn" onClick={() => go(-1)} disabled={idx === 0 && secIdx === 0}>
            ← 이전
          </button>
          <button className="vn-btn primary" onClick={() => go(1)} disabled={idx >= steps.length - 1 && secIdx >= sections.length - 1}>
            {idx < steps.length - 1 ? `다음: ${nextTitle}` : nextTitle ? `다음 절: ${nextTitle}` : "끝"} →
          </button>
          <span className="vn-hint">
            <kbd>←</kbd> <kbd>→</kbd> 단계 · <kbd>R</kbd> 다시 · <kbd>Space</kbd> 정지
          </span>
        </div>
      </div>
    </aside>
  );
}

/**
 * 수량 값이면 숫자와 단위로 나눈다. "1,200 ms" → 1200, " ms". "12개" → 12, "개".
 * 시각(00:00), 주소(10.0.0.5, 01-00-5e), 목록(4, 5)처럼 숫자 뒤에 구분 기호가 바로 오거나 0으로 시작하는 값은 수량이 아니다.
 */
function parseQty(v: string): { n: number; rest: string; digits: number; comma: boolean } | null {
  const m = v.match(/^(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(.*)$/);
  if (!m) return null;
  const [, raw, rest] = m;
  if (/^-?0\d/.test(raw)) return null;
  if (/^\s*[\d.,:\-–/]/.test(rest)) return null;
  const digits = raw.includes(".") ? raw.split(".")[1].length : 0;
  return { n: parseFloat(raw.replace(/,/g, "")), rest, digits, comma: raw.includes(",") };
}

function formatQty(n: number, q: { rest: string; digits: number; comma: boolean }): string {
  const fixed = n.toFixed(q.digits);
  return (q.comma ? Number(fixed).toLocaleString("en-US", { minimumFractionDigits: q.digits }) : fixed) + q.rest;
}

/**
 * 결과 지표 타일. 값은 원문 그대로 보여 준다.
 * 같은 이름(label)의 타일 값이 바뀌면 잠깐 강조하고, 이전 값과 새 값이 단위가 같은 수량이면 숫자를 이어서 바꾼다.
 * 바뀌는 동안에도 폭이 흔들리지 않게 이전 값과 새 값이 들어갈 자리를 함께 잡아 둔다.
 */
function TileView({ label, value, tone, reduced }: { label: string; value: string; tone?: Tone; reduced: boolean }) {
  const prev = useRef(value);
  const [shown, setShown] = useState(value);
  const [from, setFrom] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    const before = prev.current;
    prev.current = value;
    if (before === value || reduced) {
      setShown(value);
      setFrom(null);
      setFlash(false);
      return;
    }
    setFlash(true);
    const timer = setTimeout(() => setFlash(false), 1100);
    const p = parseQty(before);
    const q = parseQty(value);
    let ctl: { stop: () => void } | null = null;
    if (p && q && p.rest === q.rest && p.digits === q.digits) {
      setFrom(before);
      setShown(before);
      ctl = animate(p.n, q.n, {
        duration: 0.65,
        delay: 0.35,
        ease: EASE,
        onUpdate: (n) => setShown(formatQty(n, q)),
        onComplete: () => {
          setShown(value);
          setFrom(null);
        },
      });
    } else {
      setShown(value);
      setFrom(null);
    }
    // 정리할 때(값이 또 바뀌거나 사라질 때) 강조와 보간을 함께 끝낸다.
    return () => {
      clearTimeout(timer);
      ctl?.stop();
      setFlash(false);
      setShown(value);
      setFrom(null);
    };
  }, [value, reduced]);
  return (
    <div className={`vn-tile t-${tone ?? "paper"}${flash ? " is-changed" : ""}`}>
      <span>{label}</span>
      <b className="vn-tile-v">
        <i aria-hidden="true">{value}</i>
        {from && <i aria-hidden="true">{from}</i>}
        <em>{shown}</em>
      </b>
    </div>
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
