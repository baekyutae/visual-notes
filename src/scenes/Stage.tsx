import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Block, Entity, Flow, Link, P3, Plate, Shelf, Step, Tone } from "./types";
import { CX, CY, depth, fitView, p3, pathD, poly, proj, roundedPolyPath, samplePath, textWidth, trimPathEnd } from "./iso";
import { resolveRoutes } from "./route";
import { EASE, useTween } from "./tween";

const EASE_DROP = [0.3, 1.35, 0.6, 1] as const;

type Props = { step: Step; reduced: boolean };
type Box = [number, number, number, number];

/**
 * 단계 전환 연출 시각(초). 한 번의 전환을 네 박자로 나눈다.
 *   1. exit  : 이번 단계에 없는 요소가 먼저 사라진다.
 *   2. move  : 카메라와 남은 요소가 함께 새 자리로 간다.
 *   3. enter : 새 블록·선반이 뒤에서 앞으로 하나씩 내려앉는다.
 *   4. flow  : 새 선이 출발점부터 그려지고, 다 그려진 뒤 패킷이 출발한다.
 */
type Timing = {
  move: number;
  moveDur: number;
  enter: number;
  flow: number;
  /** 이미 있던 흐름의 패킷이 다시 출발하는 시각 */
  persist: number;
  delayOf: Map<string, number>;
  isNew: (key: string) => boolean;
};

const STAGGER = 0.07;
/** 격자 경로가 꺾이는 곳의 둥근 반지름(px) */
const ORTHO_RADIUS = 9;
const DRAW = 0.45;

function entityKey(e: Entity) {
  return `${e.kind}:${e.id}`;
}

function planTiming(sorted: Entity[], prevKeys: Set<string>, camMoved: boolean, reduced: boolean): Timing {
  const keys = new Set(sorted.map(entityKey));
  const first = prevKeys.size === 0;
  const isNew = (k: string) => !first && !prevKeys.has(k);
  const delayOf = new Map<string, number>();
  if (reduced || first) return { move: 0, moveDur: reduced ? 0 : 0.6, enter: 0, flow: 0, persist: 0, delayOf, isNew };

  const hasExit = [...prevKeys].some((k) => !keys.has(k));
  const move = hasExit ? 0.14 : 0;
  const moveDur = 0.6;
  const enter = camMoved ? move + 0.42 : hasExit ? 0.24 : 0.04;

  // 바닥 판 → 블록·선반(뒤에서 앞으로) 순서로 한 박자씩 늦춘다. 8개 이후는 같은 시각.
  const order = sorted.filter((e) => e.kind !== "flow" && e.kind !== "tag" && e.kind !== "link" && isNew(entityKey(e)));
  order.forEach((e, i) => delayOf.set(entityKey(e), enter + Math.min(i, 8) * STAGGER));
  const enterEnd = order.length ? enter + Math.min(order.length - 1, 8) * STAGGER + 0.3 : enter;
  for (const e of sorted) {
    if (e.kind === "link" && isNew(entityKey(e))) delayOf.set(entityKey(e), enterEnd);
  }
  const flow = enterEnd;
  for (const e of sorted) {
    if (e.kind === "flow" && isNew(entityKey(e))) delayOf.set(entityKey(e), flow);
  }
  return { move, moveDur, enter, flow, persist: camMoved ? move + 0.3 : 0, delayOf, isNew };
}

/** 새로 생긴 이름표는 주인 요소가 나타난 직후에 뜬다. */
function labelDelay(l: { key: string }, t: Timing): number {
  const [kind, ...rest] = l.key.split(":");
  const id = rest.join(":");
  const owner = { b: "block", s: "shelf", p: "plate", l: "link", f: "flow" }[kind];
  const d = owner ? t.delayOf.get(`${owner}:${id}`) : undefined;
  if (d !== undefined) return d + (owner === "flow" || owner === "link" ? DRAW * 0.6 : 0.15);
  return t.enter + 0.1;
}

/** 무대 위쪽에 겹쳐 뜨는 타일·도구 버튼의 높이(화면 px). 장면 내용은 이 띠 아래에 둔다. */
const TOP_BAND_PX = 42;
/** 위쪽 띠가 무대 높이에서 차지할 수 있는 최대 비율 */
const MAX_BAND = 0.35;
/** 위쪽 띠 아래로 두는 여유(px) */
const TOP_BAND_GAP = 6;
/** 내용 둘레에 두는 숨 쉴 여백 배율(1 = 꽉 참). 레퍼런스처럼 내용이 화면의 약 60%만 차지하게 한다. */
const MARGIN = 1.22;
/** 카메라 최소 폭(월드 단위). 요소가 적은 단계에서 블록이 지나치게 커지지 않게 막는다. */
const MIN_W = 560;
/** MIN_W를 정한 기준 무대 폭(px). 이보다 좁은 무대(폰)는 최소 폭도 같은 비율로 줄여 최대 배율을 데스크톱과 맞춘다. */
const MIN_W_STAGE = 690;
/** 좁은 무대(폰)의 여백 배율. 화면이 작아 여백을 줄이고 내용을 키운다. */
const MARGIN_NARROW = 1.08;
const NARROW_PX = 480;
/**
 * 인스턴스 간격 배율. 블록·선반의 위치만 원점 기준으로 벌리고 크기는 그대로 둬서
 * 모든 쌍의 간격을 같은 비율로 넓힌다(중첩 요소의 작은 간격은 거의 그대로). 높이(z)는 유지해 쌓인 블록이 어긋나지 않게 한다.
 * 레퍼런스(design-url-shortener) 기준 중심거리/블록폭 ≈ 1.5에 맞추려 올렸다.
 */
const SPREAD = 1.34;
/** 사용자 확대 한계: 자동 틀 대비 최소 폭(=최대 확대)과 최대 폭(=최대 축소) */
const ZOOM_IN_MAX = 5;
const ZOOM_OUT_MAX = 2;

type Coord = P3 | [number, number];
/** x·y만 k배로 벌린다. z(높이)는 유지한다. */
function spreadCoord(p: Coord, k: number): Coord {
  return p.length === 3 ? [p[0] * k, p[1] * k, p[2]] : [p[0] * k, p[1] * k];
}

/** 위치를 벌려 인스턴스 간격을 넓힌 새 엔티티 배열. 크기는 그대로, 바닥 판만 함께 커진다. */
function spreadEntities(entities: Entity[], k: number): Entity[] {
  if (k === 1) return entities;
  const s = (p: Coord) => spreadCoord(p, k);
  return entities.map((e): Entity => {
    switch (e.kind) {
      case "block":
      case "shelf":
        return { ...e, at: s(e.at) as P3 };
      case "plate":
        return { ...e, at: s(e.at) as P3, size: [e.size[0] * k, e.size[1] * k] };
      case "link":
        return { ...e, from: s(e.from) as P3, to: s(e.to) as P3, via: e.via?.map(s) as P3[] | undefined };
      case "flow":
        return { ...e, path: e.path.map(s) as P3[] };
      case "tag":
        return { ...e, at: s(e.at) as P3, anchor: e.anchor ? (s(e.anchor) as P3) : e.anchor };
      default:
        return e;
    }
  });
}

const clampZoom = (nw: number, camW: number) => Math.min(camW * ZOOM_OUT_MAX, Math.max(camW / ZOOM_IN_MAX, nw));

/**
 * 카메라 틀을 정한다.
 * - 무대 비율에 맞춰 넓히고 둘레에 여백(MARGIN)을 둔다. 단계가 바뀌어도 확대·축소만 일어난다.
 * - 위쪽 topPx만큼은 화면 px 기준으로 비워 둔다(축소 배율과 무관하게 타일·버튼을 피한다).
 * - 최소 폭(MIN_W)으로 최대 확대를 막는다.
 * - 직전 틀 안에 내용이 들어가고 너무 작아지지 않았으면 직전 틀을 그대로 쓴다.
 */
function frameCamera(content: Box, stage: { w: number; h: number }, topPx: number, prev: Box | null): Box {
  const aspect = stage.w / stage.h;
  const band = Math.min(topPx / stage.h, MAX_BAND); // 무대 높이 중 비워 둘 비율
  const [x, y, w, h] = content;
  const margin = stage.w < NARROW_PX ? MARGIN_NARROW : MARGIN;
  const minW = MIN_W * Math.min(1, stage.w / MIN_W_STAGE);
  const mw = w * margin;
  const mh = h * margin;
  let H = Math.max(mh / (1 - band), mw / aspect);
  let W = H * aspect;
  if (W < minW) {
    W = minW;
    H = W / aspect;
  }
  const reserve = H * band;
  const top = y - reserve - (H - reserve - h) / 2;
  const want: Box = [x + w / 2 - W / 2, top, W, H].map((n) => Math.round(n * 10) / 10) as Box;
  if (!prev) return want;
  const [px, py, pw, ph] = prev;
  if (Math.abs(pw / ph - aspect) > 0.01) return want;
  // content에는 이름표 둘레 여백 16px이 들어 있어 8px까지 넘쳐도 잘리지 않는다.
  const slack = 8;
  const [qx, qy, qw, qh] = content;
  const fits =
    qx >= px - slack && qy >= py + ph * band - slack && qx + qw <= px + pw + slack && qy + qh <= py + ph + slack;
  const tooLoose = want[2] < pw * 0.8;
  return fits && !tooLoose ? prev : want;
}

function sameBox(a: Box | null, b: Box) {
  return !!a && a.every((n, i) => Math.abs(n - b[i]) < 0.5);
}

/**
 * 장면 한 단계를 그린다.
 * 그리는 순서: 바닥(격자·판·선) → 블록·선반(뒤에서 앞으로) → 패킷·화살표 → 이름표.
 * 둥근 모서리 2.5D 프리즘/원통 + 그라데이션 음영 + 소프트 바닥 그림자 + 방향 화살표.
 */
export const Stage = forwardRef<SVGSVGElement, Props>(function Stage({ step, reduced }, ref) {
  const uid = useId().replace(/:/g, "");
  const focus = step.focus ? new Set(step.focus) : null;
  // 인스턴스 간격을 벌린 뒤 route: "ortho" 흐름·선을 격자 축 경로로 바꾼다.
  const entities = useMemo(() => resolveRoutes(spreadEntities(step.entities, SPREAD)), [step.entities]);
  const sorted = useMemo(() => [...entities].sort((a, b) => depth(a) - depth(b)), [entities]);
  const obstacles = useMemo(() => collectObstacles(entities), [entities]);
  const labels = useMemo(() => placeLabels(collectLabels(entities), obstacles), [entities, obstacles]);
  // frame이 있으면 그 요소와 그 이름표만으로 카메라 범위를 잡는다(나머지는 지우지 않고 화면 밖에 남긴다).
  const content = useMemo(() => {
    if (!step.frame?.length) return withLabels(fitView(entities), labels);
    const ids = new Set(step.frame);
    const inFrame = entities.filter((e) => ids.has(e.id));
    const frameLabels = labels.filter((l) => ids.has(l.key.slice(l.key.indexOf(":") + 1)));
    return withLabels(fitView(inFrame.length ? inFrame : entities), frameLabels);
  }, [entities, labels, step.frame]);

  // 무대 크기를 재서 카메라 틀을 그 비율로 맞춘다.
  const [stage, setStage] = useState({ w: 690, h: 460 });
  // 위쪽에 겹쳐 뜨는 타일·도구 버튼의 실제 높이. 타일이 두 줄로 접히면 늘어난다.
  // 레이아웃 단계에서 재므로 칠하기 전에 카메라가 맞춰진다.
  const [topPx, setTopPx] = useState(TOP_BAND_PX);
  const svgEl = useRef<SVGSVGElement | null>(null);
  // 패널이 접혀(display: none) 있으면 잴 수 없다. 다시 보일 때 shown을 올려 한 번 더 잰다.
  const [shown, setShown] = useState(0);
  const hiddenRef = useRef(false);
  useLayoutEffect(() => {
    const stageEl = svgEl.current?.parentElement;
    if (!stageEl || stageEl.getBoundingClientRect().height === 0) return;
    const top = stageEl.getBoundingClientRect().top;
    let bottom = 0;
    for (const el of stageEl.querySelectorAll(".vn-tiles, .vn-stage-tools")) {
      const r = el.getBoundingClientRect();
      if (r.height > 0) bottom = Math.max(bottom, r.bottom - top);
    }
    const next = Math.round(Math.max(TOP_BAND_PX, bottom + TOP_BAND_GAP));
    setTopPx((v) => (v === next ? v : next));
  }, [step, stage, shown]);
  const roRef = useRef<ResizeObserver | null>(null);
  const setSvg = useCallback(
    (el: SVGSVGElement | null) => {
      svgEl.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
      roRef.current?.disconnect();
      if (!el) return;
      const measure = () => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) {
          hiddenRef.current = true;
          return;
        }
        if (hiddenRef.current) {
          hiddenRef.current = false;
          setShown((n) => n + 1);
        }
        {
          const w = Math.round(r.width);
          const h = Math.round(r.height);
          setStage((s) => (s.w === w && s.h === h ? s : { w, h }));
        }
      };
      measure();
      roRef.current = new ResizeObserver(measure);
      roRef.current.observe(el);
    },
    [ref],
  );

  // 직전 단계의 요소 목록과 카메라 틀. 렌더 중에는 읽기만 하고 커밋 뒤에 갱신한다.
  const prev = useRef<{ keys: Set<string>; cam: Box | null }>({ keys: new Set(), cam: null });
  const cam = useMemo(() => frameCamera(content, stage, topPx, prev.current.cam), [content, stage, topPx]);

  // 사용자 확대·이동. userView가 있으면 자동 카메라 대신 이 틀을 쓴다(단계를 넘기거나 리셋하면 null로 돌아가 자동 복귀).
  const [userView, setUserView] = useState<Box | null>(null);
  const [panning, setPanning] = useState(false);
  useEffect(() => setUserView(null), [step]);
  const view = userView ?? cam;
  const viewRef = useRef(view);
  viewRef.current = view;
  const camRef = useRef(cam);
  camRef.current = cam;
  const zoomedRef = useRef(false);
  zoomedRef.current = !!userView;

  // 휠=확대, 드래그(마우스)=이동, 두 손가락=확대/이동. 확대 전 한 손가락 터치는 페이지 스크롤을 막지 않는다.
  useEffect(() => {
    const el = svgEl.current;
    if (!el) return;
    const pts = new Map<number, { x: number; y: number }>();
    const rectOf = () => el.getBoundingClientRect();
    const zoomTo = (nw: number, clientX: number, clientY: number) => {
      const r = rectOf();
      const V = viewRef.current;
      const w = clampZoom(nw, camRef.current[2]);
      const h = w * (V[3] / V[2]);
      const fx = (clientX - r.left) / r.width;
      const fy = (clientY - r.top) / r.height;
      const wx = V[0] + fx * V[2];
      const wy = V[1] + fy * V[3];
      setUserView([wx - fx * w, wy - fy * h, w, h]);
    };
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      zoomTo(viewRef.current[2] / Math.exp(-ev.deltaY * 0.0015), ev.clientX, ev.clientY);
    };
    // 마우스는 끌어서 이동한다. 터치는 아래 touch 이벤트에서 따로 받는다.
    const onDown = (ev: PointerEvent) => {
      if (ev.pointerType !== "mouse" || ev.button !== 0) return;
      pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      el.setPointerCapture?.(ev.pointerId);
      setPanning(true);
    };
    const onMove = (ev: PointerEvent) => {
      const last = pts.get(ev.pointerId);
      if (!last) return;
      const r = rectOf();
      const V = viewRef.current;
      pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      const dx = ((ev.clientX - last.x) / r.width) * V[2];
      const dy = ((ev.clientY - last.y) / r.height) * V[3];
      setUserView([V[0] - dx, V[1] - dy, V[2], V[3]]);
      ev.preventDefault();
    };
    const onUp = (ev: PointerEvent) => {
      pts.delete(ev.pointerId);
      if (pts.size === 0) setPanning(false);
    };
    // 터치: 두 손가락으로 확대·이동한다. 확대된 동안에는 한 손가락으로도 끌어 이동한다.
    // 확대 전 한 손가락은 그대로 페이지 스크롤에 쓴다(touch-action: pan-y).
    let pinch: { d: number; mx: number; my: number; V: Box } | null = null;
    let drag: { x: number; y: number } | null = null;
    const two = (ev: TouchEvent) => {
      const [a, b] = [ev.touches[0], ev.touches[1]];
      return {
        d: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
        mx: (a.clientX + b.clientX) / 2,
        my: (a.clientY + b.clientY) / 2,
      };
    };
    const onTouchStart = (ev: TouchEvent) => {
      // 여기서 기본 동작을 막지 않는다. 손가락 사이가 실제로 움직일 때(touchmove)만 막아야
      // 두 손가락을 댔다 하나를 뗀 손가락으로 계속 페이지를 스크롤할 수 있다.
      if (ev.touches.length === 2) {
        drag = null;
        pinch = { ...two(ev), V: viewRef.current };
        setPanning(true);
      } else if (ev.touches.length === 1 && zoomedRef.current) {
        drag = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
      }
    };
    const onTouchMove = (ev: TouchEvent) => {
      const r = rectOf();
      if (pinch && ev.touches.length === 2) {
        // 첫 손가락으로 이미 페이지 스크롤이 시작됐으면 막을 수 없다. 이때는 확대하지 않고 스크롤에 맡긴다.
        if (!ev.cancelable) {
          pinch = null;
          setPanning(false);
          return;
        }
        ev.preventDefault();
        const t = two(ev);
        const V = pinch.V;
        // 처음 두 손가락 가운데 있던 지점이 지금 가운데에 오도록 확대·이동한다.
        const w = clampZoom((V[2] * pinch.d) / t.d, camRef.current[2]);
        const h = w * (V[3] / V[2]);
        const wx = V[0] + ((pinch.mx - r.left) / r.width) * V[2];
        const wy = V[1] + ((pinch.my - r.top) / r.height) * V[3];
        const fx = (t.mx - r.left) / r.width;
        const fy = (t.my - r.top) / r.height;
        setUserView([wx - fx * w, wy - fy * h, w, h]);
      } else if (drag && ev.touches.length === 1) {
        if (!ev.cancelable) return;
        ev.preventDefault();
        const V = viewRef.current;
        const { clientX, clientY } = ev.touches[0];
        const dx = ((clientX - drag.x) / r.width) * V[2];
        const dy = ((clientY - drag.y) / r.height) * V[3];
        drag = { x: clientX, y: clientY };
        setUserView([V[0] - dx, V[1] - dy, V[2], V[3]]);
      }
    };
    const onTouchEnd = (ev: TouchEvent) => {
      if (ev.touches.length < 2 && pinch) {
        pinch = null;
        setPanning(false);
      }
      // 두 손가락 중 하나만 뗐으면 남은 손가락으로 이어서 끈다.
      drag = ev.touches.length === 1 && zoomedRef.current ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null;
    };
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    // svg 요소가 생긴 뒤 한 번만 붙인다. 최신 틀은 viewRef/camRef로 읽는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.w]);
  // frame으로 확대하면 틀 밖 요소의 이름표가 가장자리에서 잘리거나 위쪽 띠(타일·버튼) 밑에 걸린다.
  // 화면 안(위쪽 띠 아래)에 다 들어오지 않는 이름표는 그리지 않는다. 틀 안 요소의 이름표는 카메라 범위에 포함돼 늘 보인다.
  const shownLabels = useMemo(() => {
    const scale = stage.h / cam[3];
    const [cx, cy, cw, ch] = cam;
    return labels.filter((l) => {
      // 흐려진 블록·선반(초점 밖)의 이름표는 숨겨 한 화면에 읽을 이름표 수를 줄인다. 흐름·태그 이름표는 남긴다.
      if (focus && (l.kind === "node" || l.kind === "shelf")) {
        const owner = l.ownerId ?? l.key.slice(l.key.indexOf(":") + 1);
        if (!focus.has(owner)) return false;
      }
      return (
        (l.y - l.h / 2 - cy) * scale >= Math.min(topPx, stage.h * MAX_BAND) - 2 &&
        l.y + l.h / 2 <= cy + ch + 1 &&
        l.x - l.w / 2 >= cx - 1 &&
        l.x + l.w / 2 <= cx + cw + 1
      );
    });
  }, [labels, cam, stage.h, topPx, focus]);
  const camMoved = !!prev.current.cam && !sameBox(prev.current.cam, cam);
  const timing = useMemo(
    () => planTiming(sorted, prev.current.keys, camMoved, reduced),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sorted, reduced],
  );
  useEffect(() => {
    prev.current = { keys: new Set(sorted.map(entityKey)), cam };
  }, [sorted, cam]);

  const moveT = { duration: reduced ? 0 : timing.moveDur, delay: timing.move, ease: EASE };
  // 무대 크기가 바뀐 경우(첫 측정·창 크기 조절·전체 화면)에는 카메라를 즉시 맞춘다.
  // 무대 크기가 바뀐 직후(첫 측정·창 크기 조절·전체 화면)에는 카메라를 즉시 맞춘다.
  // 크기 변화 뒤 위쪽 띠 재측정으로 한 번 더 렌더되므로, 시각으로 판단해 그 렌더까지 즉시 적용한다.
  const stageSeen = useRef<{ w: number; h: number; at: number } | null>(null);
  if (!stageSeen.current || stageSeen.current.w !== stage.w || stageSeen.current.h !== stage.h) {
    stageSeen.current = { ...stage, at: performance.now() };
  }
  const resized = performance.now() - stageSeen.current.at < 400;
  const camT = resized ? { duration: 0 } : moveT;

  return (
    <>
    <motion.svg
      ref={setSvg}
      className={`vn-stage-svg ${panning ? "is-panning" : ""} ${userView ? "is-zoomed" : ""}`}
      role="img"
      aria-label={`${step.title}. ${step.body}`}
      initial={false}
      animate={{ viewBox: view.join(" ") }}
      transition={userView ? { duration: 0 } : camT}
      preserveAspectRatio="xMidYMid meet"
    >
      <StageDefs uid={uid} view={view} />
      <Grid uid={uid} />
      <AnimatePresence initial={false}>
        {sorted.map((e) => {
          const dim = !!focus && !focus.has(e.id) && e.kind !== "flow" && e.kind !== "tag";
          const hot = !!focus && focus.has(e.id);
          const key = entityKey(e);
          const fresh = timing.isNew(key);
          const delay = timing.delayOf.get(key) ?? timing.move;
          if (e.kind === "flow") {
            const start = reduced ? 0 : fresh ? delay + DRAW : timing.persist;
            return <FlowView key={key} f={e} reduced={reduced} drawDelay={fresh ? delay : null} start={start} />;
          }
          if (e.kind === "tag") return null;
          const [x, y] = e.kind === "link" ? [0, 0] : proj(e.at);
          const tr = reduced
            ? { duration: 0 }
            : fresh
              ? { opacity: { delay, duration: 0.25 }, x: { duration: 0 }, y: { delay, duration: 0.45, ease: EASE_DROP } }
              : { opacity: { delay: timing.move, duration: 0.3 }, x: moveT, y: moveT };
          return (
            <motion.g
              key={key}
              className={`${dim ? "is-dim" : ""} ${hot ? "is-hot" : ""}`}
              initial={{ opacity: 0, x, y: e.kind === "link" ? 0 : y - 16 }}
              animate={{ opacity: dim ? 0.24 : 1, x, y }}
              exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.2 } }}
              transition={tr}
            >
              {e.kind === "block" && <BlockView b={e} uid={uid} delay={timing.move} reduced={reduced} />}
              {e.kind === "shelf" && <ShelfView s={e} uid={uid} />}
              {e.kind === "link" && <LinkView l={e} drawDelay={fresh && !reduced ? delay : null} moveT={moveT} />}
              {e.kind === "plate" && <PlateView p={e} />}
            </motion.g>
          );
        })}
      </AnimatePresence>
      <g className="vn-labels">
        <AnimatePresence initial={false}>
          {shownLabels.map((l) => (
            <motion.g
              key={l.key}
              initial={{ opacity: 0, x: l.x, y: l.y }}
              animate={{ opacity: 1, x: l.x, y: l.y }}
              exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.15 } }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { opacity: { delay: labelDelay(l, timing), duration: 0.25 }, x: moveT, y: moveT }
              }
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
    {userView && (
      <button className="vn-view-reset" onClick={() => setUserView(null)} title="화면 맞춤 (자동 복귀)">
        <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5v3h3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        화면 맞춤
      </button>
    )}
    </>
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
      const mid = samplePath(e.via ?? [e.from, e.to], 0.5);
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
    let found = false;
    let labelFree: { x: number; y: number } | null = null;
    for (const [ox, oy] of cands) {
      const p = { x: base.x + ox, y: base.y + oy };
      const hitsLabel = placed.some((q) => overlap(p.x, p.y, l.w, l.h, q.x, q.y, q.w, q.h));
      if (!hitsLabel && !labelFree) labelFree = p;
      const hitsObstacle = obstacles.some((q) => {
        if (l.kind === "shelf" && q.kind === "block") return false;
        if (l.kind === "node" && q.kind === "block" && q.id === l.ownerId) return false;
        return overlap(p.x, p.y, l.w, l.h, q.x, q.y, q.w, q.h, l.kind === "shelf" ? 2 : 4);
      });
      if (!hitsLabel && !hitsObstacle) {
        best = p;
        found = true;
        break;
      }
    }
    // 블록과 이름표를 모두 피하는 자리가 없으면, 이름표끼리만이라도 겹치지 않는 가장 가까운 자리를 쓴다.
    if (!found && labelFree) best = labelFree;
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

/** 도형만으로 구한 viewBox를 이름표까지 들어가게 넓힌다. 상단 타일·도구 여백은 frameCamera가 둔다. */
function withLabels(
  [x, y, w, h]: [number, number, number, number],
  labels: Label[],
): [number, number, number, number] {
  let x0 = x, y0 = y, x1 = x + w, y1 = y + h;
  const pad = 16;
  for (const l of labels) {
    x0 = Math.min(x0, l.x - l.w / 2 - pad);
    x1 = Math.max(x1, l.x + l.w / 2 + pad);
    y0 = Math.min(y0, l.y - l.h / 2 - pad);
    y1 = Math.max(y1, l.y + l.h / 2 + pad);
  }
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

type BlockProps = { b: Block; uid: string; delay: number; reduced: boolean };
type ShapeProps = BlockProps & { size: number[] };

/** 크기 보간은 여기서 한다. 같은 id가 프리즘↔원통으로 바뀌어도 크기가 끊기지 않게. */
function BlockView(props: BlockProps) {
  const { b, delay, reduced } = props;
  const cyl = b.shape === "cylinder" || b.icon === "db";
  const size = useTween(b.size ?? (cyl ? [1.7, 1.7, 1.8] : [1.4, 1.4, 1]), delay, reduced);
  return cyl ? <CylinderView {...props} size={size} /> : <PrismView {...props} size={size} />;
}

function PrismView({ b, uid, delay, reduced, size }: ShapeProps) {
  const [w, d, h] = size;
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
    <g className={`vn-block t-${b.tone} ${b.emphasis ?? ""}`} data-id={b.id}>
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
      {b.emphasis === "down" && <DownMark w={w} d={d} h={h} />}
      {b.meter && <BlockMeter meter={b.meter} w={w} d={d} h={h} delay={delay} reduced={reduced} />}
    </g>
  );
}

/** 멈춘 장비: 윗면 가운데 X */
function DownMark({ w, d, h }: { w: number; d: number; h: number }) {
  const [x, y] = proj([w / 2, d / 2, h]);
  return (
    <g className="down-mark" transform={`translate(${x.toFixed(1)},${y.toFixed(1)})`}>
      <path d="M-7,-4.5 L7,4.5 M7,-4.5 L-7,4.5" />
    </g>
  );
}

function CylinderView({ b, uid, delay, reduced, size }: ShapeProps) {
  const [w, d, h] = size;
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
    <g className={`vn-block vn-cyl t-${b.tone} ${b.emphasis ?? ""}`} data-id={b.id}>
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
      {b.emphasis === "down" && <DownMark w={w} d={d} h={h} />}
      {b.meter && <BlockMeter meter={b.meter} w={w} d={d} h={h} delay={delay} reduced={reduced} />}
    </g>
  );
}

function BlockMeter({
  meter,
  w,
  d,
  h,
  delay,
  reduced,
}: {
  meter: NonNullable<Block["meter"]>;
  w: number;
  d: number;
  h: number;
  delay: number;
  reduced: boolean;
}) {
  const [cx] = proj([w / 2, d / 2, h]);
  const [, topY] = proj([0, 0, h]);
  const max = meter.max ?? 100;
  // 게이지 값은 숫자로 차오르거나 줄어든다.
  const [value] = useTween([meter.value], delay, reduced);
  const pct = Math.max(0, Math.min(1, value / Math.max(max, 1)));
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
    <g className="vn-shelf" data-id={s.id}>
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

/** 경로 앞쪽에 첫 점을 겹쳐 넣어 점 개수를 n개로 맞춘다(길이 0 구간은 그리기에 영향이 없다). */
function padPoints(pts: P3[], n: number): P3[] {
  if (pts.length >= n) return pts;
  return [...Array.from({ length: n - pts.length }, () => pts[0]), ...pts];
}

type MoveT = { duration: number; delay: number; ease: typeof EASE };

/** 연결선. 새로 생기면 출발점부터 그려지고, 이미 있던 선은 끝점이 카메라와 함께 옮겨 간다. */
function LinkView({ l, drawDelay, moveT }: { l: Link; drawDelay: number | null; moveT: MoveT }) {
  // 격자 경로는 꺾임 수가 단계마다 달라질 수 있다. 점 개수를 4개로 맞춰 두면 path 명령 수가 같아 d가 이어서 바뀐다.
  const d = l.via ? trimPathEnd(padPoints(l.via, 4), 0, 0, ORTHO_RADIUS) : pathD([l.from, l.to]);
  const style = l.style ?? "cable";
  // 점선 스타일은 stroke-dasharray를 CSS가 쓰므로 그리기 연출을 하지 않는다.
  const draw = drawDelay !== null && style === "cable";
  return (
    <g className={`vn-link s-${style} t-${l.tone ?? "neutral"}`}>
      {style === "virtual" && <motion.path initial={false} animate={{ d }} transition={moveT} className="glow" />}
      {/* 그리기 연출은 pathLength·dasharray를 남기므로, 스타일이 바뀌면 key로 새로 만들어 CSS 점선이 다시 먹게 한다. */}
      <motion.path
        key={style}
        className="line"
        initial={draw ? { d, pathLength: 0 } : false}
        animate={draw ? { d, pathLength: 1 } : { d }}
        transition={draw ? { pathLength: { delay: drawDelay, duration: DRAW, ease: EASE }, d: moveT } : { d: moveT }}
      />
    </g>
  );
}

// ---------------------------------------------------------------- 패킷 (선 그리기 → 화살촉 → 패킷 출발 + 도착 펄스 + 84% 실패 X)

type FlowProps = { f: Flow; reduced: boolean; drawDelay: number | null; start: number };

function FlowView({ f, reduced, drawDelay, start }: FlowProps) {
  const dur = f.dur ?? 1.8;
  const cycle = +(dur * 1.35).toFixed(2);
  const fullD = trimPathEnd(f.path, 4, f.fail ? 0 : 10, f.route === "ortho" ? ORTHO_RADIUS : 0);
  const failPt = f.fail ? samplePath(f.path, 0.84) : null;
  const endPt = samplePath(f.path, 1);
  // 화살촉은 잘린 경로 끝(목적지 10px 앞)에 진행 방향으로 놓는다.
  const rad = (endPt.angle * Math.PI) / 180;
  const tip = { x: endPt.x - Math.cos(rad) * 10, y: endPt.y - Math.sin(rad) * 10 };
  // 실패 흐름은 84% 지점에서 멈추고 그 자리에 X를 표시해 목적지 블록·슬롯을 가리지 않는다.
  const keyPoints = f.fail ? "0;0.84;0.84" : "0;1;1";
  const draw = drawDelay !== null && !f.fail;
  const lineIn = draw ? { initial: { pathLength: 0 }, animate: { pathLength: 1 }, transition: { delay: drawDelay, duration: DRAW, ease: EASE } } : {};
  const begin = `${start.toFixed(2)}s`;

  return (
    <motion.g
      className={`vn-flow t-${f.tone}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.2 } }}
      transition={{ duration: reduced ? 0 : 0.2, delay: drawDelay ?? 0 }}
    >
      <motion.path key={`t${f.fail ? 1 : 0}`} d={fullD} className="trail" {...lineIn} />
      {/* fail로 바뀌면 key로 새로 만들어 그리기 연출이 남긴 pathLength가 점선을 덮지 않게 한다. */}
      <motion.path key={`l${f.fail ? 1 : 0}`} d={fullD} className={`trail-line ${f.fail ? "is-fail" : ""}`} {...lineIn} />
      {!f.fail && (
        <motion.g
          initial={draw ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={{ delay: draw ? drawDelay + DRAW * 0.85 : 0, duration: 0.15 }}
        >
          <g transform={`translate(${tip.x.toFixed(1)},${tip.y.toFixed(1)}) rotate(${endPt.angle.toFixed(1)}) scale(1.5)`}>
            <path d="M-6.5,-3.5 L1,0 L-6.5,3.5 L-4.7,0 Z" className={`vn-arr t-${f.tone}`} />
          </g>
        </motion.g>
      )}
      {!f.fail && !reduced && (
        <circle cx={endPt.x} cy={endPt.y} r={5} className="arrival-ring" opacity={0}>
          <animate attributeName="r" values="5;5;15;16" keyTimes="0;0.72;0.96;1" dur={`${cycle}s`} begin={begin} repeatCount="indefinite" />
          <animate attributeName="opacity" values="0;0;0.75;0" keyTimes="0;0.72;0.84;1" dur={`${cycle}s`} begin={begin} repeatCount="indefinite" />
        </circle>
      )}
      {f.fail && failPt && (
        <g transform={`translate(${failPt.x.toFixed(1)},${failPt.y.toFixed(1)})`} className="fail">
          <circle r={9.5} />
          <path d="M-4,-4 L4,4 M4,-4 L-4,4" />
        </g>
      )}
      <g opacity={start > 0 ? 0 : 1}>
        {start > 0 && <set attributeName="opacity" to="1" begin={begin} />}
        <animateMotion path={fullD} dur={`${cycle}s`} begin={begin} repeatCount="indefinite" keyPoints={keyPoints} keyTimes="0;0.74;1" calcMode="linear" />
        <circle r={9.5} className="pkt-halo" />
        <circle r={5.8} className="pkt" />
      </g>
    </motion.g>
  );
}

export { p3 };
