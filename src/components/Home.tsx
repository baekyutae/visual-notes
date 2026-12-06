import { readingMinutes, tracks } from "../content";
import { lessonHref } from "../router";
import { ratio, useProgress } from "../progress";
import { scenesFor } from "../scenes/registry";
import { Logo } from "./Logo";

export function Home() {
  const progress = useProgress();
  return (
    <div className="vn-home">
      <section className="vn-hero">
        <Logo size={44} />
        <div>
          <h1>Visual Notes</h1>
          <p>
            공부한 개념을 2.5D 장면과 기술 문서 수준의 설명으로 함께 정리한다. 글을 읽어 내려가면 오른쪽 그림이 지금
            읽는 절의 장면으로 바뀐다.
          </p>
          <p className="vn-keys">
            <kbd>←</kbd> <kbd>→</kbd> 단계 이동 · <kbd>R</kbd> 다시 재생 · <kbd>Space</kbd> 일시정지 · <kbd>Ctrl K</kbd> 검색
          </p>
        </div>
      </section>
      {tracks.map((t) => (
        <section key={t.track} className="vn-track">
          <header>
            <h2>{t.title}</h2>
            <span className="vn-sub">
              {t.subtitle ?? (t.course ? `${t.course} 강의 노트` : t.track)} · 레슨 {t.lessons.length}개
            </span>
          </header>
          {t.chapters.map((ch) => (
            <div key={ch.id} className="vn-chapter">
              <h3>{ch.title}</h3>
              <div className="vn-cards">
                {t.lessons
                  .filter((l) => l.chapter === ch.id)
                  .map((l) => {
                    const r = ratio(progress, `${t.track}/${l.slug}`, l.sections.length);
                    const full = scenesFor(t.track, l.slug)?.complete;
                    return (
                      <a key={l.slug} className={`vn-card ${l.layer ?? "neutral"}`} href={lessonHref(t.track, l.slug)}>
                        <div className="top">
                          <span className="lec">
                            {l.lectures?.length ? l.lectures.map((n) => `${n}강`).join(" · ") : (l.label ?? t.title)}
                          </span>
                          {full && <span className="vn-pill">절마다 장면</span>}
                        </div>
                        <h4>{l.title}</h4>
                        <p>{l.lede}</p>
                        <div className="foot">
                          <span>
                            절 {l.sections.length} · 약 {readingMinutes(l.chars)}분
                          </span>
                          <span className="vn-meter">
                            <i style={{ width: `${r * 100}%` }} />
                          </span>
                        </div>
                      </a>
                    );
                  })}
              </div>
            </div>
          ))}
        </section>
      ))}
      <footer className="vn-foot">
        강의 노트는 직접 정리한 것이고, 강의 화면과 판서 캡처는 싣지 않는다. 그림과 장면은 모두 새로 그렸다.
      </footer>
    </div>
  );
}
