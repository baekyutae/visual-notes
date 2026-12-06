import type { LessonScenes, SceneDef } from "./types";
import { tcpState } from "./net/tcp-state";
import { tcpUdp } from "./net/tcp-udp";
import { tcpAbnormal } from "./net/tcp-abnormal";
import { connectionIllusion } from "./net/connection-illusion";
import { tcpFailure } from "./net/tcp-failure";
import { tcpIo } from "./net/tcp-io";
import { lessonScenes } from "./net/lessons";

const registry: Record<string, LessonScenes> = {
  ...Object.fromEntries(Object.entries(lessonScenes).map(([slug, s]) => [`net/${slug}`, s])),
  "net/tcp-state": tcpState,
  "net/tcp-udp": tcpUdp,
  "net/tcp-abnormal": tcpAbnormal,
  "net/connection-illusion": connectionIllusion,
  "net/tcp-failure": tcpFailure,
  "net/tcp-io": tcpIo,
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
