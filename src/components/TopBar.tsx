import { useEffect, useState } from "react";
import { Logo } from "./Logo";
import type { findLesson } from "../content";

type Found = ReturnType<typeof findLesson>;

export function TopBar({
  onSearch,
  onMenu,
  navCollapsed,
  found,
}: {
  onSearch: () => void;
  onMenu: () => void;
  navCollapsed: boolean;
  found: Found;
}) {
  return (
    <header className="vn-top">
      <button
        className="vn-icon-btn vn-menu-btn"
        onClick={onMenu}
        aria-label={navCollapsed ? "목차 펼치기" : "목차 접기·열기"}
        title="목차 접기·펼치기"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 4h14M2 9h14M2 14h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
      <a className="vn-brand" href="#/">
        <Logo />
        <span>Visual Notes</span>
      </a>
      {found && (
        <nav className="vn-crumb" aria-label="현재 위치">
          <a href="#/">{found.track.title}</a>
          <span aria-hidden="true">/</span>
          <span>{found.lesson.title}</span>
        </nav>
      )}
      <div className="vn-top-actions">
        <button className="vn-search-btn" onClick={onSearch}>
          <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <span className="lbl">검색</span>
          <kbd>Ctrl K</kbd>
        </button>
        <ThemeToggle />
      </div>
    </header>
  );
}

function ThemeToggle() {
  const [theme, setTheme] = useState<string | null>(() => document.documentElement.getAttribute("data-theme"));
  useEffect(() => {
    if (theme) document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  const isDark = theme ? theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  const toggle = () => {
    const next = isDark ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("vn-theme", next);
    } catch {
      /* 무시 */
    }
  };
  return (
    <button className="vn-icon-btn" onClick={toggle} aria-label={isDark ? "밝은 화면으로" : "어두운 화면으로"} title="테마 바꾸기">
      {isDark ? (
        <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="3.6" fill="currentColor" /><g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.7 3.7l1.4 1.4M12.9 12.9l1.4 1.4M3.7 14.3l1.4-1.4M12.9 5.1l1.4-1.4" /></g></svg>
      ) : (
        <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true"><path d="M14.5 11.2A6.5 6.5 0 0 1 6.8 3.5a6.5 6.5 0 1 0 7.7 7.7z" fill="currentColor" /></svg>
      )}
    </button>
  );
}
