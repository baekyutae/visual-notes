import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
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
  focus: boolean;
  onToggleFocus: () => void;
};

/** 방향 고정은 일부 브라우저(안드로이드 Chrome 등)에만 있어 DOM 타입에서 빠져 있다. */
type LandscapeLock = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

const TONE_NAME: Partial<Record<Tone, string>> = {
  req: "보내는 요청", res: "응답", bad: "오류 · 공격", warn: "주의 · 재전송",
  l2: "L2", l3: "L3", l4: "L4", l7: "애플리케이션", neutral: "신호",
};

/** 정지 상태에서 패킷 시계를 멈춰 둘 시각(초). Stage의 가장 늦은 패킷 출발 시각보다 뒤여야 한다. */
const PAUSED_AT = 2.4;

export function ScenePanel({ track, slug, sections, active, onJump, onStep, focus, onToggleFocus }: Props) {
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
  const bodyRef = useRef<HTMLDivElement>(null);
  const [stageH, setStageH] = useStageSplit();
  const [folded, setFolded] = useSceneFold();
  // 작은 화면의 절 이동 여백(scroll-padding)이 패널 실제 높이를 쓰도록 html에 넘긴다.
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty("--scene-h", `${Math.round(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--scene-h");
    };
  }, []);
  // 패널은 위에 붙은(sticky) 요소라 접고 펼친 만큼 본문과 읽는 줄이 함께 움직인다. 그래서 스크롤 위치를 그대로 두면
  // 패널 바로 아래 글이 제자리에 남는다. 높이가 바뀔 때 브라우저의 자동 스크롤 고정이 위치를 옮기므로 같은 순간에 되돌린다.
  const toggleFold = (next: boolean) => {
    const y = window.scrollY;
    const keep = () => {
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
    };
    flushSync(() => setFolded(next));
    keep();
  };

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

  // 폰에서는 전체 화면과 함께 가로로 돌려 장면을 가장 크게 본다. 방향 고정을 못 하는 브라우저는 전체 화면만 쓴다.
  const fullscreen = () => {
    const el = panelRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      return;
    }
    const small = window.matchMedia("(max-width: 960px)").matches;
    el.requestFullscreen?.()
      .then(() => {
        if (small) return (screen.orientation as LandscapeLock).lock?.("landscape");
      })
      .catch(() => {});
  };
  // 전체 화면을 빠져나오면 방향 고정을 푼다(뒤로 가기·Esc로 나간 경우 포함).
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) screen.orientation?.unlock?.();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const canFullscreen = typeof document !== "undefined" && document.fullscreenEnabled;

  // 작은 화면의 단계 설명은 제목과 두 줄만 보이고 펼쳐 읽는다. 한 번 펼치면 단계를 넘겨도 펼친 채 둔다.
  const [infoOpen, setInfoOpen] = useState(false);
  const bodyTextRef = useRef<HTMLParagraphElement>(null);
  const [clipped, setClipped] = useState(false);
  const measureClip = useRef(() => {});
  measureClip.current = () => {
    const el = bodyTextRef.current;
    if (!el || infoOpen) return;
    // 두 줄을 넘거나, 접힌 동안 숨는 핵심·바뀐 것이 있으면 펼치기 버튼을 둔다.
    const more = el.scrollHeight > el.clientHeight + 1 || !!step?.key || !!step?.changed?.length;
    setClipped((v) => (v === more ? v : more));
  };
  useLayoutEffect(() => measureClip.current());
  // 다시 그리지 않고도 줄바꿈이 바뀌는 경우(화면 회전·전체 화면 해제·글꼴 로드)에도 다시 잰다.
  const hasStep = !!step;
  useEffect(() => {
    const el = bodyTextRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => measureClip.current());
    ro.observe(el);
    document.fonts?.ready.then(() => measureClip.current());
    return () => ro.disconnect();
  }, [hasStep]);

  // 단계 점이 한 줄을 넘쳐 가로로 스크롤되면 현재 단계 점을 보이는 곳으로 옮긴다(페이지는 움직이지 않는다).
  const stepListRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const ol = stepListRef.current;
    const li = ol?.children[idx] as HTMLElement | undefined;
    if (!ol || !li) return;
    const o = ol.getBoundingClientRect();
    const r = li.getBoundingClientRect();
    if (r.left < o.left) ol.scrollLeft -= o.left - r.left + 8;
    else if (r.right > o.right) ol.scrollLeft += r.right - o.right + 8;
  }, [idx, active.key]);

  // 키보드: ←/→ 단계(끝에서는 다음 절), R 다시 재생, Space 일시정지, F 전체 화면
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (t.closest("input, textarea, select, [contenteditable], .vn-search, .lab, .vn-gutter")) return;
      // 접힌 패널(작은 화면)에서는 단계가 보이지 않으므로 화살표는 절을 옮기고, 장면 전용 키는 무시한다.
      if (folded && !document.fullscreenElement && window.matchMedia("(max-width: 960px)").matches) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          onStep(e.key === "ArrowRight" ? 1 : -1);
        }
        return;
      }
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
    <aside className={`vn-scene ${folded ? "folded" : ""}`} aria-label="장면" ref={panelRef}>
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
          <button
            className="vn-mini vn-fold-btn"
            onClick={() => toggleFold(!folded)}
            aria-expanded={!folded}
            title={folded ? "장면 펼치기" : "장면 접기 (본문 넓게 읽기)"}
            aria-label={folded ? "장면 펼치기" : "장면 접기"}
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path d={folded ? "M4 6l4 4 4-4" : "M4 10l4-4 4 4"} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            className={`vn-mini vn-focus-btn ${focus ? "on" : ""}`}
            onClick={onToggleFocus}
            aria-pressed={focus}
            title="장면 집중 보기 (본문 접기)"
            aria-label="장면 집중 보기"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              {focus ? (
                <path d="M6 2v3.5H2.5M14 6H10.5V2M10 14v-3.5H14M2 10h3.5V14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
          </button>
        </div>

        <div className="vn-scene-body" ref={bodyRef} style={{ "--stage-h": `${Math.round(stageH * 1000) / 10}%` } as CSSProperties}>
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
            {canFullscreen && (
              <button className="vn-tool vn-fs" onClick={fullscreen} title="전체 화면 (F)" aria-label="전체 화면">
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            )}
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

        <StageGutter bodyRef={bodyRef} value={stageH} onChange={setStageH} />

        <div className="vn-scene-info">
        {steps.length > 1 && (
          <ol className="vn-steplist" aria-label="이 절의 단계" ref={stepListRef}>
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
          <div className={`vn-stepcard ${infoOpen ? "open" : ""}`} aria-live="polite">
            <div className="vn-step-top">
              <span className="vn-step-no">
                단계 {idx + 1} / {steps.length}
              </span>
            </div>
            <h3>
              {step.title}
              {(clipped || infoOpen) && (
                <button className="vn-more" onClick={() => setInfoOpen((v) => !v)} aria-expanded={infoOpen}>
                  {infoOpen ? "접기" : "더 보기"}
                </button>
              )}
            </h3>
            <p ref={bodyTextRef}>{step.body}</p>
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
            <span className="vn-next-long">
              {idx < steps.length - 1 ? `다음: ${nextTitle}` : nextTitle ? `다음 절: ${nextTitle}` : "끝"} →
            </span>
            <span className="vn-next-short">{idx < steps.length - 1 ? "다음" : nextTitle ? "다음 절" : "끝"} →</span>
          </button>
          <span className="vn-hint">
            <kbd>←</kbd> <kbd>→</kbd> 단계 · <kbd>R</kbd> 다시 · <kbd>Space</kbd> 정지 · 휠 확대 · 끌어 이동
          </span>
        </div>
        </div>{/* vn-scene-info */}
        </div>{/* vn-scene-body */}
      </div>
    </aside>
  );
}

const FOLD_KEY = "vn-scene-fold";

/** 작은 화면에서 장면 패널을 머리줄만 남기고 접는다. 이 브라우저에 저장한다. */
function useSceneFold(): [boolean, (v: boolean) => void] {
  const [folded, setFolded] = useState(() => {
    try {
      return localStorage.getItem(FOLD_KEY) === "on";
    } catch {
      return false;
    }
  });
  const set = useCallback((v: boolean) => {
    setFolded(v);
    try {
      localStorage.setItem(FOLD_KEY, v ? "on" : "off");
    } catch {
      /* 무시 */
    }
  }, []);
  return [folded, set];
}

const STAGE_KEY = "vn-stage-h";
const STAGE_MIN = 0.34;
const STAGE_MAX = 0.78;
const STAGE_DEFAULT = 0.56;
const clampStage = (v: number) => Math.min(STAGE_MAX, Math.max(STAGE_MIN, v));

/** 무대 높이 몫(0~1)을 이 브라우저에 저장한다. */
function useStageSplit(): [number, (v: number) => void] {
  const [h, setH] = useState(() => {
    try {
      const v = Number(localStorage.getItem(STAGE_KEY));
      return v ? clampStage(v) : STAGE_DEFAULT;
    } catch {
      return STAGE_DEFAULT;
    }
  });
  const set = useCallback((v: number) => {
    const c = Math.round(clampStage(v) * 1000) / 1000;
    setH(c);
    try {
      localStorage.setItem(STAGE_KEY, String(c));
    } catch {
      /* 무시 */
    }
  }, []);
  return [h, set];
}

/** 무대와 설명 사이의 가로 손잡이. 평소 보기(세로 배치)에서 무대 높이를 끌어서 바꾼다. */
function StageGutter({ bodyRef, value, onChange }: { bodyRef: RefObject<HTMLDivElement | null>; value: number; onChange: (v: number) => void }) {
  const [active, setActive] = useState(false);
  const cleanup = useRef<(() => void) | null>(null);
  // 드래그 도중 언마운트되면 커서 클래스와 리스너가 남는다. 정리 함수를 보관해 언마운트 때 되돌린다.
  useEffect(() => () => cleanup.current?.(), []);
  const onDown = (e: ReactPointerEvent) => {
    const body = bodyRef.current;
    if (!body) return;
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setActive(true);
    document.body.classList.add("vn-resizing-v");
    const move = (ev: PointerEvent) => {
      const r = body.getBoundingClientRect();
      if (r.height <= 0) return;
      onChange((ev.clientY - r.top) / r.height);
    };
    const up = () => {
      setActive(false);
      document.body.classList.remove("vn-resizing-v");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      cleanup.current = null;
    };
    cleanup.current = up;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const byKey = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowUp") onChange(value - 0.03);
    else if (e.key === "ArrowDown") onChange(value + 0.03);
    else return;
    e.preventDefault();
  };
  return (
    <div
      className={`vn-stage-gutter ${active ? "on" : ""}`}
      role="separator"
      aria-orientation="horizontal"
      aria-label="무대 높이 조절"
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={Math.round(STAGE_MIN * 100)}
      aria-valuemax={Math.round(STAGE_MAX * 100)}
      tabIndex={0}
      onPointerDown={onDown}
      onKeyDown={byKey}
    >
      <span className="grip" />
    </div>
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
