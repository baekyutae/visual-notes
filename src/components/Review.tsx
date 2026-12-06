import { useState } from "react";
import type { Lesson } from "../types";

export function Review({ lesson }: { lesson: Lesson }) {
  const [open, setOpen] = useState<boolean | null>(null);
  if (!lesson.review.length) return null;
  const multi = (lesson.lectures?.length ?? 0) > 1;
  return (
    <section id="sec-review" className="vn-review">
      <header className="vn-sec-head">
        <div className="row">
          <span className="vn-badge b-recap">정리</span>
        </div>
        <h2>복습 질문</h2>
        <p className="vn-summary">먼저 말로 답해 본 뒤 펼쳐서 확인한다.</p>
        <button className="vn-btn" onClick={() => setOpen((v) => !v)}>
          {open ? "답 모두 접기" : "답 모두 펼치기"}
        </button>
      </header>
      <ol className="vn-qs">
        {lesson.review.map((r, i) => (
          <li key={i}>
            <details open={open ?? undefined} key={String(open)}>
              <summary>
                {multi && r.lecture !== undefined && <span className="lec">{r.lecture}강</span>}
                <span dangerouslySetInnerHTML={{ __html: r.q }} />
              </summary>
              <div className="note a" dangerouslySetInnerHTML={{ __html: r.a }} />
            </details>
          </li>
        ))}
      </ol>
    </section>
  );
}
