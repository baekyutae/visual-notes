import { tracks } from "../content";
import { lessonHref, type Route } from "../router";
import { ratio, useProgress } from "../progress";
import { scenesFor } from "../scenes/registry";

export function Sidebar({ route, open, onClose }: { route: Route; open: boolean; onClose: () => void }) {
  const progress = useProgress();
  return (
    <>
      <div className={`vn-scrim ${open ? "show" : ""}`} onClick={onClose} aria-hidden="true" />
      <aside className={`vn-side ${open ? "open" : ""}`} aria-label="목차">
        {tracks.map((t) => (
          <div key={t.track} className="vn-side-track">
            <div className="vn-side-title">
              <span>{t.title}</span>
              <small>{t.course}</small>
            </div>
            {t.chapters.map((ch) => (
              <div key={ch.id} className="vn-side-chapter">
                <div className="vn-side-ch">{ch.title}</div>
                <ol>
                  {t.lessons
                    .filter((l) => l.chapter === ch.id)
                    .map((l) => {
                      const id = `${t.track}/${l.slug}`;
                      const current = route.name === "lesson" && route.track === t.track && route.slug === l.slug;
                      const r = ratio(progress, id, l.sections.length);
                      return (
                        <li key={l.slug} className={current ? "current" : ""}>
                          <a href={lessonHref(t.track, l.slug)} aria-current={current ? "page" : undefined}>
                            <span className={`dot ${l.layer}`} aria-hidden="true" />
                            <span className="ttl">{l.title}</span>
                            {scenesFor(t.track, l.slug)?.complete && <span className="vn-pill">장면</span>}
                          </a>
                          <span className="vn-meter" aria-label={`진도 ${Math.round(r * 100)}%`}>
                            <i style={{ width: `${r * 100}%` }} />
                          </span>
                        </li>
                      );
                    })}
                </ol>
              </div>
            ))}
          </div>
        ))}
        <div className="vn-side-later">
          <div className="vn-side-ch">이후 트랙</div>
          <ul>
            <li>CS 전반</li>
            <li>기술 스택</li>
            <li>Biblio 시스템 구조</li>
            <li>면접 질문</li>
          </ul>
        </div>
      </aside>
    </>
  );
}
