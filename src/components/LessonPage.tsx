import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { findLesson } from "../content";
import { loadLesson, readingMinutes } from "../content";
import { lessonHref, replaceSection, type Route } from "../router";
import { markSeen } from "../progress";
import { sceneFor, scenesFor } from "../scenes/registry";
import type { Lesson, Section } from "../types";
import { ScenePanel } from "./ScenePanel";
import { Review } from "./Review";
import { badgeClass } from "./badge";
import { SplitGutter, useSplit } from "./SplitGutter";

type Found = NonNullable<ReturnType<typeof findLesson>>;

export function LessonPage({ route, found }: { route: Extract<Route, { name: "lesson" }>; found: Found }) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadLesson(route.track, route.slug).then(
      (l) => alive && setLesson(l),
      (e) => alive && setError(String(e)),
    );
    return () => {
      alive = false;
    };
  }, [route.track, route.slug]);

  if (error) return <div className="vn-empty"><p>{error}</p></div>;
  if (!lesson) return <div className="vn-loading" aria-busy="true">불러오는 중…</div>;
  return <LessonView lesson={lesson} route={route} found={found} />;
}

function LessonView({ lesson, route, found }: { lesson: Lesson; route: Extract<Route, { name: "lesson" }>; found: Found }) {
  const keys = useMemo(() => lesson.sections.map((s) => s.key), [lesson]);
  const [active, setActive] = useState<string>(() =>
    route.section && keys.includes(route.section) ? route.section : keys[0],
  );
  const docRef = useRef<HTMLDivElement>(null);
  const lessonRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useSplit();
  const [focus, setFocus] = useState(() => {
    try {
      return localStorage.getItem("vn-scene-focus") === "on";
    } catch {
      return false;
    }
  });
  const toggleFocus = useCallback(() => {
    setFocus((v) => {
      const next = !v;
      try {
        localStorage.setItem("vn-scene-focus", next ? "on" : "off");
      } catch {
        /* 무시 */
      }
      return next;
    });
  }, []);
  const lockUntil = useRef(0);
  const id = `${lesson.track}/${lesson.slug}`;
  const scenes = scenesFor(lesson.track, lesson.slug);

  const scrollTo = useCallback((key: string, smooth = true) => {
    const el = document.getElementById(`sec-${key}`);
    if (!el) return;
    lockUntil.current = Date.now() + (smooth ? 900 : 100);
    setActive(key);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: smooth && !reduce ? "smooth" : "auto", block: "start" });
  }, []);

  // 주소로 들어오면 그 절로 이동
  useEffect(() => {
    if (route.section === "review") {
      document.getElementById("sec-review")?.scrollIntoView();
    } else if (route.section && keys.includes(route.section)) {
      scrollTo(route.section, false);
    } else {
      window.scrollTo(0, 0);
    }
    // 레슨이 바뀔 때만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson]);

  // 같은 레슨 안의 링크(#/net/tcp-state/9)를 누른 경우
  useEffect(() => {
    if (route.section && keys.includes(route.section) && route.section !== active) scrollTo(route.section);
    if (route.section === "review") document.getElementById("sec-review")?.scrollIntoView({ behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.section]);

  // 읽는 절 감지: 화면 위쪽 35% 선을 지난 마지막 절
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        if (Date.now() < lockUntil.current) return;
        // 장면 전체 화면 중에는 본문이 보이지 않는다. 폰을 가로로 돌리면 본문이 다시 흘러 엉뚱한 절이 잡히므로 감지를 멈춘다.
        if (document.fullscreenElement) return;
        // 작은 화면에서는 위에 고정된 장면 패널 바로 아래가 읽는 줄이다(접으면 머리줄만 남는다).
        const scene = window.innerWidth <= 960 ? document.querySelector(".vn-scene") : null;
        const line = scene ? scene.getBoundingClientRect().bottom + window.innerHeight * 0.08 : window.innerHeight * 0.35;
        let cur = keys[0];
        for (const k of keys) {
          const el = document.getElementById(`sec-${k}`);
          if (el && el.getBoundingClientRect().top < line) cur = k;
        }
        setActive(cur);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [keys]);

  // 작은 화면에서 전체 화면을 나오면 패널이 보이던 절로 본문을 맞춘다.
  // 들어갈 때 화면 폭으로 작은 화면인지 정한다(나올 때는 아직 가로라 폭이 넓을 수 있다).
  // 나온 뒤 세로로 돌아오며 본문이 다시 흐르므로, 크기 변화가 멎은 뒤에 맞춘다.
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    let small = false;
    let t = 0;
    let onResize: (() => void) | null = null;
    const stop = () => {
      window.clearTimeout(t);
      if (onResize) window.removeEventListener("resize", onResize);
      onResize = null;
    };
    const onFs = () => {
      if (document.fullscreenElement) {
        small = window.innerWidth <= 960;
        return;
      }
      if (!small) return;
      stop();
      const key = activeRef.current;
      lockUntil.current = Date.now() + 5000;
      const done = () => {
        stop();
        scrollTo(key, false);
        lockUntil.current = Date.now() + 600;
      };
      onResize = () => {
        window.clearTimeout(t);
        t = window.setTimeout(done, 250);
      };
      window.addEventListener("resize", onResize);
      // 회전이 없으면(방향 고정을 못 한 브라우저) 크기 변화 없이 곧 맞춘다.
      t = window.setTimeout(done, 1200);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      stop();
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, [scrollTo]);

  useEffect(() => {
    markSeen(id, active, keys);
    replaceSection(lesson.track, lesson.slug, active);
  }, [active, id, keys, lesson.track, lesson.slug]);

  // 15~17강의 실습 스크립트 실행
  useEffect(() => {
    // 개발 모드(StrictMode)에서 effect가 두 번 돌아도 같은 DOM에 두 번 붙이지 않는다.
    const doc = docRef.current;
    if (!doc || doc.dataset.labs === lesson.slug) return;
    doc.dataset.labs = lesson.slug;
    for (const code of lesson.scripts ?? []) {
      try {
        new Function(code)();
      } catch (e) {
        console.error("실습 스크립트 오류", e);
      }
    }
  }, [lesson]);

  const go = useCallback(
    (delta: number) => {
      const i = keys.indexOf(active);
      const next = keys[Math.min(keys.length - 1, Math.max(0, i + delta))];
      if (next && next !== active) scrollTo(next);
    },
    [active, keys, scrollTo],
  );

  const activeSection = lesson.sections.find((s) => s.key === active) ?? lesson.sections[0];

  // 집중 보기는 왼쪽 목차까지 접어야 하므로 루트에 클래스를 둔다(App의 사이드바가 형제라서).
  useEffect(() => {
    document.documentElement.classList.toggle("scene-focus", focus);
    return () => document.documentElement.classList.remove("scene-focus");
  }, [focus]);

  return (
    <div className={`vn-lesson ${focus ? "scene-focus" : ""}`} ref={lessonRef} style={{ "--split": split } as CSSProperties}>
      {lesson.css && <style>{lesson.css}</style>}
      <div className="vn-doc" ref={docRef}>
        <header className="vn-lesson-head">
          <div className="vn-kicker">
            {lesson.lectures?.length
              ? `${found.track.course ?? found.track.title} · ${lesson.lectures.map((n) => `${n}강`).join(" + ")}`
              : (lesson.kicker ?? found.track.course ?? found.track.title)}
          </div>
          <h1>{lesson.title}</h1>
          <p className="vn-lede">{lesson.lede}</p>
          <dl className="vn-meta">
            <div>
              <dt>원본</dt>
              <dd>
                {lesson.lectures?.length
                  ? `강의 노트 ${lesson.lectures.map((n) => `${n}강`).join(", ")}`
                  : (lesson.source.label ?? lesson.source.course ?? lesson.source.kind)}
              </dd>
            </div>
            <div><dt>분량</dt><dd>{lesson.chars.toLocaleString()}자 · 약 {readingMinutes(lesson.chars)}분</dd></div>
            <div><dt>구성</dt><dd>절 {lesson.sections.length}개 · 복습 질문 {lesson.review.length}개</dd></div>
            <div><dt>장면</dt><dd>{scenes?.complete ? "절마다 따로" : "레슨 대표 장면 1개"}</dd></div>
          </dl>
          <Overview lesson={lesson} />
        </header>

        {lesson.sections.map((s) => (
          <SectionView key={s.key} section={s} track={lesson.track} slug={lesson.slug} active={s.key === active} />
        ))}

        <Review lesson={lesson} />

        <footer className="vn-lesson-foot">
          <p className="vn-source">
            {lesson.lectures?.length
              ? `출처: ${found.track.course ?? found.track.title} ${lesson.lectures.map((n) => `${n}강`).join(", ")} 강의를 듣고 정리한 노트. "보충"과 "확인 필요" 상자는 강의 밖에서 확인해 덧붙인 내용이다.`
              : `출처: ${lesson.source.label ?? lesson.source.course ?? lesson.source.kind}.`}{" "}
            개념 ID: <code>{lesson.conceptIds.join(", ")}</code>
          </p>
          <nav className="vn-pager">
            {found.prev ? (
              <a href={lessonHref(lesson.track, found.prev.slug)} className="prev">
                <small>이전 레슨</small>
                {found.prev.title}
              </a>
            ) : <span />}
            {found.next ? (
              <a href={lessonHref(lesson.track, found.next.slug)} className="next">
                <small>다음 레슨</small>
                {found.next.title}
              </a>
            ) : <span />}
          </nav>
        </footer>
      </div>
      <SplitGutter container={lessonRef} split={split} onChange={setSplit} />
      <ScenePanel
        track={lesson.track}
        slug={lesson.slug}
        sections={lesson.sections}
        active={activeSection}
        onJump={scrollTo}
        onStep={go}
        focus={focus}
        onToggleFocus={toggleFocus}
      />
    </div>
  );
}

function Overview({ lesson }: { lesson: Lesson }) {
  return (
    <details className="vn-overview" open>
      <summary>한눈에 보기</summary>
      <div className="vn-table">
        <table>
          <thead>
            <tr><th>절</th><th>주제</th><th>핵심 한 줄</th></tr>
          </thead>
          <tbody>
            {lesson.sections.map((s) => (
              <tr key={s.key}>
                <td className="n">{s.num}</td>
                <td><a href={lessonHref(lesson.track, lesson.slug, s.key)}>{s.title}</a></td>
                <td>{s.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const SectionView = memo(function SectionView({
  section,
  track,
  slug,
  active,
}: {
  section: Section;
  track: string;
  slug: string;
  active: boolean;
}) {
  const badge = sceneFor(track, slug, section.key)?.badge ?? (section.kind === "qa" ? "문답" : "개념");
  return (
    <section id={`sec-${section.key}`} className={`vn-section ${active ? "active" : ""}`} aria-labelledby={`h-${section.key}`}>
      <header className="vn-sec-head">
        <div className="row">
          <span className={`vn-badge b-${badgeClass(section.kind === "qa" ? "문답" : badge)}`}>{section.kind === "qa" ? "문답" : badge}</span>
        </div>
        <h2 id={`h-${section.key}`}>
          <a href={lessonHref(track, slug, section.key)} className="num">{section.num}</a>
          {section.title}
        </h2>
        {section.summary && <p className="vn-summary">{section.summary}</p>}
      </header>
      <NoteHtml html={section.html} />
    </section>
  );
});

const NoteHtml = memo(function NoteHtml({ html }: { html: string }) {
  return <div className="note" dangerouslySetInnerHTML={{ __html: html }} />;
});
