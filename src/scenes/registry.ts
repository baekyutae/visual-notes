import type { LessonScenes, SceneDef } from "./types";
import { tcpState } from "./net/tcp-state";
import { lessonScenes } from "./net/lessons";

const registry: Record<string, LessonScenes> = {
  "net/tcp-state": tcpState,
  ...Object.fromEntries(Object.entries(lessonScenes).map(([slug, s]) => [`net/${slug}`, s])),
};

export function scenesFor(track: string, slug: string): LessonScenes | undefined {
  return registry[`${track}/${slug}`];
}

export function sceneFor(track: string, slug: string, key: string): SceneDef | undefined {
  const s = scenesFor(track, slug);
  if (!s) return undefined;
  return s.sections[key] ?? s.fallback;
}

export function allScenes() {
  return registry;
}
