import type { Lesson, SearchEntry, Track } from "./types";

const trackModules = import.meta.glob<{ default: Track }>("../content/*/track.json", { eager: true });

export const tracks: Track[] = Object.values(trackModules)
  .map((m) => m.default)
  .sort((a, b) => {
    const oa = a.order ?? (a.track === "net" ? 1 : 99);
    const ob = b.order ?? (b.track === "net" ? 1 : 99);
    return oa !== ob ? oa - ob : a.track.localeCompare(b.track);
  });

const lessonLoaders = import.meta.glob<{ default: Lesson }>("../content/*/lessons/*.json");

export function findTrack(id: string) {
  return tracks.find((t) => t.track === id);
}

export function findLesson(track: string, slug: string) {
  const t = findTrack(track);
  const i = t?.lessons.findIndex((l) => l.slug === slug) ?? -1;
  if (!t || i < 0) return undefined;
  return { track: t, index: i, lesson: t.lessons[i], prev: t.lessons[i - 1], next: t.lessons[i + 1] };
}

const cache = new Map<string, Lesson>();
export async function loadLesson(track: string, slug: string): Promise<Lesson> {
  const id = `${track}/${slug}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const loader = lessonLoaders[`../content/${track}/lessons/${slug}.json`];
  if (!loader) throw new Error(`레슨을 찾지 못했다: ${id}`);
  const mod = await loader();
  cache.set(id, mod.default);
  return mod.default;
}

const searchLoaders = import.meta.glob<{ default: SearchEntry[] }>("../content/*/search.json");
export async function loadSearch(): Promise<(SearchEntry & { track: string })[]> {
  const out: (SearchEntry & { track: string })[] = [];
  for (const [path, load] of Object.entries(searchLoaders)) {
    const track = path.split("/")[2];
    const mod = await load();
    for (const e of mod.default) out.push({ ...e, track });
  }
  return out;
}

export function readingMinutes(chars: number) {
  // 한글 기술 문서는 분당 약 500자로 잡는다(추정치).
  return Math.max(1, Math.round(chars / 500));
}
