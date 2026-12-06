import { useCallback, useEffect, useState, type RefObject } from "react";

// 문서 열과 장면 열의 가로 비율. 문서 열이 차지하는 몫(0~1)을 이 브라우저에 저장한다.
const KEY = "vn-split";
export const SPLIT_DEFAULT = 0.5;
const MIN = 0.3;
const MAX = 0.72;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

export function useSplit(): [number, (v: number) => void] {
  const [split, setSplit] = useState(() => {
    try {
      const v = Number(localStorage.getItem(KEY));
      return v ? clamp(v) : SPLIT_DEFAULT;
    } catch {
      return SPLIT_DEFAULT;
    }
  });
  const set = useCallback((v: number) => {
    const c = Math.round(clamp(v) * 1000) / 1000;
    setSplit(c);
    try {
      localStorage.setItem(KEY, String(c));
    } catch {
      /* 저장 불가: 이번 방문에만 적용 */
    }
  }, []);
  return [split, set];
}

/** 끌어서(또는 ←/→ 키로) 비율을 바꾸는 손잡이. 두 번 누르면 기본값으로 돌아간다. */
export function SplitGutter({ container, split, onChange }: { container: RefObject<HTMLElement | null>; split: number; onChange: (v: number) => void }) {
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const el = container.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      onChange((e.clientX - r.left) / r.width);
    };
    const up = () => setDrag(false);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    document.body.classList.add("vn-resizing");
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.classList.remove("vn-resizing");
    };
  }, [drag, container, onChange]);

  return (
    <div
      className={`vn-gutter ${drag ? "on" : ""}`}
      role="separator"
      aria-orientation="vertical"
      aria-label="문서와 장면의 너비 조절"
      aria-valuemin={MIN * 100}
      aria-valuemax={MAX * 100}
      aria-valuenow={Math.round(split * 100)}
      tabIndex={0}
      title="끌어서 너비 조절 · 두 번 누르면 기본값"
      onPointerDown={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDoubleClick={() => onChange(SPLIT_DEFAULT)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          e.stopPropagation();
          onChange(split - 0.03);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          e.stopPropagation();
          onChange(split + 0.03);
        }
      }}
    >
      <span className="grip" aria-hidden="true" />
    </div>
  );
}
