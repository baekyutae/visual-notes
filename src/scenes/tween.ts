import { animate } from "motion/react";
import { useEffect, useRef, useState } from "react";

export const EASE = [0.4, 0, 0.2, 1] as const;

/**
 * 숫자 배열을 목표값까지 부드럽게 옮긴다(크기·게이지 보간용).
 * 같은 id의 블록이 단계 사이에서 커지거나 게이지가 오를 때 끊기지 않게 한다.
 */
export function useTween(target: number[], delay: number, reduced: boolean): number[] {
  const [cur, setCur] = useState(target);
  const curRef = useRef(target);
  const sig = target.join(",");
  useEffect(() => {
    const from = curRef.current;
    const to = target;
    if (reduced || from.length !== to.length || from.every((v, i) => v === to[i])) {
      curRef.current = to;
      setCur(to);
      return;
    }
    const ctl = animate(0, 1, {
      duration: 0.65,
      delay,
      ease: EASE,
      onUpdate: (k) => {
        const v = from.map((f, i) => f + (to[i] - f) * k);
        curRef.current = v;
        setCur(v);
      },
    });
    return () => ctl.stop();
    // 목표값(sig)이 바뀔 때만 다시 시작한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, reduced]);
  return cur;
}

