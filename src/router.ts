import { useEffect, useState } from "react";

export type Route =
  | { name: "home" }
  | { name: "lesson"; track: string; slug: string; section?: string };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  if (parts.length >= 2) return { name: "lesson", track: parts[0], slug: parts[1], section: parts[2] };
  return { name: "home" };
}

export function lessonHref(track: string, slug: string, section?: string) {
  return `#/${track}/${slug}${section ? `/${section}` : ""}`;
}

/** 주소만 바꾸고 hashchange는 일으키지 않는다(스크롤 중 절 표시용). */
export function replaceSection(track: string, slug: string, section: string) {
  const href = lessonHref(track, slug, section);
  if (location.hash !== href) history.replaceState(null, "", href);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
