// 작성 중인 장면 자리. 장면 작성 후 덮어쓴다.
import type { LessonScenes } from "../types";
import { host } from "../kit";

export const webMonolith: LessonScenes = {
  sections: {},
  fallback: {
    badge: "개념",
    steps: () => [{ title: "준비 중", body: "이 레슨의 장면은 작성 중이다. 본문을 먼저 읽는다.", entities: [host("pc", [0, 0], "PC")] }],
  },
};
