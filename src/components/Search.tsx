import { useEffect, useMemo, useRef, useState } from "react";
import Fuse from "fuse.js";
import { loadSearch } from "../content";
import { lessonHref } from "../router";
import type { SearchEntry } from "../types";

type Entry = SearchEntry & { track: string };

export function Search({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadSearch().then(setEntries);
    input.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const fuse = useMemo(
    () =>
      entries &&
      new Fuse(entries, {
        keys: [
          { name: "title", weight: 3 },
          { name: "lesson", weight: 2 },
          { name: "summary", weight: 2 },
          { name: "text", weight: 1 },
        ],
        ignoreLocation: true,
        threshold: 0.32,
        minMatchCharLength: 2,
      }),
    [entries],
  );

  const results = useMemo(() => (fuse && q.trim() ? fuse.search(q.trim(), { limit: 30 }).map((r) => r.item) : []), [fuse, q]);
  useEffect(() => setSel(0), [q]);

  const go = (e: Entry) => {
    location.hash = lessonHref(e.track, e.slug, e.key);
    onClose();
  };

  return (
    <div className="vn-search-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="vn-search" role="dialog" aria-modal="true" aria-label="검색">
        <div className="vn-search-in">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <input
            ref={input}
            value={q}
            placeholder="개념, 용어, 절 제목 (예: TIME_WAIT, ARP, MSS)"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSel((s) => Math.min(s + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSel((s) => Math.max(s - 1, 0));
              } else if (e.key === "Enter" && results[sel]) go(results[sel]);
            }}
            aria-label="검색어"
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="vn-results">
          {!entries && <li className="muted">색인을 불러오는 중…</li>}
          {entries && q.trim() && !results.length && <li className="muted">찾은 절이 없다.</li>}
          {results.map((r, i) => (
            <li key={`${r.slug}/${r.key}`}>
              <button className={i === sel ? "on" : ""} onMouseEnter={() => setSel(i)} onClick={() => go(r)}>
                <span className="where">
                  {r.lesson} · {r.num}
                </span>
                <b>{r.title}</b>
                <span className="sum">{r.summary || snippet(r.text, q)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function snippet(text: string, q: string) {
  const i = text.toLowerCase().indexOf(q.trim().toLowerCase());
  if (i < 0) return text.slice(0, 90);
  return (i > 30 ? "…" : "") + text.slice(Math.max(0, i - 30), i + 70);
}
