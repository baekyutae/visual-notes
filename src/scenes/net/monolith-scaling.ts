// 23강 모놀리식 확장 질문 답변 — 절마다 장면, 장면마다 단계.
// 1·2절은 P에 고정한 세계(사용자 · 웹 서버(부하 분산) · WAS 1 · WAS 2 · 세션 저장소)를 쓴다.
// 3절과 질의응답은 서버 한 대 구성을 쓰는 절 전용 배치다.
// tone: l7 웹·WAS, l4 세션·연결, l3 하드웨어, req 요청, res 응답, bad 실패, warn 주의.
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, box, db, host, pipe, plate, proc, server, tag, uv, wire, type Opt } from "../kit";

// =========================================================================== WORLD
const P = {
  user: uv(-9, 0),
  web: uv(-3, 0),
  was1: uv(3, -3),
  was2: uv(3, 3),
};

const user = (o: Opt = {}): Block => host("user", P.user, "사용자", { labelPos: "front", sub: "Cookie: SID=abc", ...o });
const web = (o: Opt = {}): Block => box("web", P.web, [1.8, 1.8, 1.4], "l7", "웹 서버", { icon: "lb", ...o });
const was1 = (o: Opt = {}): Block => server("was1", P.was1, "WAS 1", { tone: "l7", sub: "세션 {abc}", ...o });
const was2 = (o: Opt = {}): Block => server("was2", P.was2, "WAS 2", { tone: "l7", sub: "복제", labelPos: "front", ...o });
const base = (o: { was2?: Opt } = {}): Entity[] => [user(), web(), was1(), was2(o.was2), pipe("p0", user(), web()), pipe("p1", web(), was1()), pipe("p2", web(), was2(o.was2))];

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// =========================================================================== 1절 세션 공유
const scene1: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "share",
      label: "세션 공유",
      options: [
        { value: "off", label: "공유 안 함" },
        { value: "on", label: "WAS끼리 복제" },
      ],
    },
  ],
  defaults: { share: "off" },
  steps: (p) => {
    const on = p.share === "on";
    const w2: Opt = { sub: on ? "세션 {abc} (복제)" : "세션 {?}" };
    return [
      {
        title: "WAS 복제",
        body: "모놀리식은 WAS 하나를 그대로 여러 대로 복제해 늘린다(스케일 아웃). 첫 요청은 WAS 1이 받아 로그인 세션을 만든다.",
        changed: [["+", "WAS 2대"]],
        focus: ["was1", "a"],
        controls: ["share"],
        entities: [...base({ was2: w2 }), wire("a", web(), was1(), "req", "로그인")],
        tiles: [t("WAS 수", "2대"), t("두 번째 요청", "—")],
      },
      {
        title: on ? "복제된 세션" : "누구세요?",
        body: on
          ? "톰캣 클러스터링처럼 WAS끼리 세션을 복제하면 WAS 2도 세션 abc를 안다. 로그인이 유지된다."
          : "부하 분산으로 다음 요청이 WAS 2로 가면 WAS 2에는 세션 abc가 없다. 다시 로그인해야 한다.",
        key: "모놀리식 확장의 핵심 문제는 세션 객체를 어떻게 공유하느냐다.",
        changed: [["~", on ? "세션 복제" : "세션 없음"]],
        focus: ["was2", "b"],
        controls: ["share"],
        entities: on
          ? [...base({ was2: w2 }), wire("s", was1(), was2(w2), "l4", "세션 복제"), wire("b", web(), was2(w2), "req", "다음 요청")]
          : [...base({ was2: { ...w2, emphasis: "alert" } }), wire("b", web(), was2(w2), "bad", "다음 요청 → 재로그인", { fail: true })],
        tiles: [t("WAS 수", "2대"), t("두 번째 요청", on ? "로그인 유지" : "재로그인", on ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 2절 웹 서버 여러 대와 웹 소켓
const scene2: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "알림 방식",
      options: [
        { value: "ws", label: "웹 소켓 (연결 유지)" },
        { value: "poll", label: "30초 폴링" },
      ],
    },
  ],
  defaults: { mode: "ws" },
  steps: (p) => {
    const ws = p.mode !== "poll";
    const w = web({ labelPos: "front", meter: { value: ws ? 95 : 25, max: 100, label: ws ? "소켓 1만 개" : "열린 소켓 적음", tone: ws ? "bad" : "l4" }, emphasis: ws ? "alert" : "normal" });
    const web2 = box("web2", uv(-7, -5), [1.8, 1.8, 1.4], "l7", "웹 서버 2", { icon: "lb", labelPos: "front" });
    const ents: Entity[] = [user(), w, was1(), was2(), pipe("p0", user(), w), pipe("p1", w, was1()), pipe("p2", w, was2())];
    return [
      {
        title: ws ? "연결을 계속 붙잡음" : "필요할 때만 연결",
        body: ws
          ? "웹 소켓은 채팅·알림을 위해 연결을 유지한다. 동시 접속자가 1만 명이면 소켓 1만 개가 열린다."
          : "폴링은 약 30초마다 한 번 붙어서 묻고 끊는다. 사용자가 적을 때는 연결을 유지할 필요가 없다.",
        changed: [["~", ws ? "소켓 = 동시 접속자 수" : "주기적 짧은 연결"]],
        focus: ["web", "a"],
        controls: ["mode"],
        entities: [...ents, wire("a", user(), w, "l4", ws ? "연결 유지" : "30초마다 요청")],
        tiles: [t("동시 접속", "1만 명"), t("열린 소켓", ws ? "1만 개" : "적음", ws ? "bad" : "res")],
      },
      ws
        ? {
            title: "웹 서버를 나눔",
            body: "노드 하나가 소켓을 너무 많이 열면 과부하로 통신이 흔들린다. 그래서 웹 서버를 여러 대 두어 연결 수를 나눈다.",
            key: "WAS 여러 대는 부하 분산, 웹 서버 여러 대는 웹 소켓 연결 수 분산이 큰 이유다.",
            changed: [["+", "웹 서버 2"]],
            focus: ["web", "web2"],
            controls: ["mode"],
            entities: [
              ...ents.map((e) => (e === w ? web({ labelPos: "front", meter: { value: 50, max: 100, label: "소켓 5천 개", tone: "l4" } }) : e)),
              { ...web2, meter: { value: 50, max: 100, label: "소켓 5천 개", tone: "l4" } },
              pipe("p3", user(), web2),
              pipe("p4", web2, was1()),
              pipe("p5", web2, was2()),
            ],
            tiles: [t("동시 접속", "1만 명"), t("열린 소켓", "대당 5천 개 (예시)", "res")],
          }
        : {
            title: "한 대로 충분",
            body: "폴링이면 붙잡아 두는 연결이 적어 웹 서버 한 대로도 버틴다. 널널한 개발자 사이트가 사용자가 적을 때 이 방식을 쓴다.",
            key: "WAS 여러 대는 부하 분산, 웹 서버 여러 대는 웹 소켓 연결 수 분산이 큰 이유다.",
            changed: [["~", "웹 서버 1대 유지"]],
            focus: ["web"],
            controls: ["mode"],
            entities: ents,
            tiles: [t("동시 접속", "1만 명"), t("열린 소켓", "적음", "res")],
          },
    ];
  },
};

// =========================================================================== 3절 서버 한 대 구성
const scene3: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "alloc",
      label: "자원 배분",
      options: [
        { value: "fixed", label: "고정" },
        { value: "flex", label: "가변" },
      ],
    },
  ],
  defaults: { alloc: "flex" },
  steps: (p) => {
    const flex = p.alloc === "flex";
    const hw = plate("hw", uv(0, 0), [5, 5], "l3", "서버 1대 (CPU · RAM · SSD)");
    const f = (o: Opt = {}) => proc("fe", uv(-2.5, 0), "웹 (F)", o);
    const b = (o: Opt = {}) => proc("be", uv(0, 0), "WAS (B)", o);
    const d = (o: Opt = {}) => db("db", uv(2.5, 0), "DB", o);
    const hw2 = box("hw2", uv(7, 0), [1.8, 1.8, 1.4], "l3", "서버 2대째", { icon: "server", sub: "온프레미스", labelPos: "front" });
    return [
      {
        title: "컨테이너로 나눔",
        body: flex
          ? "웹·WAS·DB가 각자 컨테이너로 돈다. 가변 배분이면 DB가 바쁠 때 DB가 CPU·RAM을 더 쓴다."
          : "웹·WAS·DB가 각자 컨테이너로 돈다. 고정 배분이면 DB가 바빠도 정해진 몫만 쓴다.",
        changed: [["~", flex ? "가변 배분" : "고정 배분"]],
        focus: ["db"],
        controls: ["alloc"],
        entities: [
          hw,
          f({ meter: { value: flex ? 15 : 33, max: 100, label: flex ? "15% (예시)" : "33%", tone: "l7" } }),
          b({ meter: { value: flex ? 25 : 33, max: 100, label: flex ? "25% (예시)" : "33%", tone: "l7" } }),
          d({ meter: { value: flex ? 60 : 33, max: 100, label: flex ? "60% (예시)" : "33% · 부족", tone: flex ? "l4" : "bad" } }),
        ],
        tiles: [t("자원 배분", flex ? "가변" : "고정"), t("DB 몫 (예시)", flex ? "60%" : "33%", flex ? "res" : "bad")],
      },
      {
        title: "그래도 부족하면",
        body: "한 대에 다 올렸다면 다중화 의미가 작다. 더 좋은 장비로 바꾸는 스케일 업이 사실상 유일하고, 하드웨어를 한 대 더 두어 DB만 옮기는 방법도 있다(장비 사이 NIC는 10Gbps급).",
        key: "한 대 구성의 대책은 스케일 업 또는 DB 분리다.",
        changed: [["+", "DB 인스턴스 이동"]],
        focus: ["hw2", "m"],
        entities: [hw, f(), b(), d({ emphasis: "dim" }), hw2, wire("m", d(), hw2, "l3", "DB 이동 · 10Gbps"), tag("t-up", above(b(), 1.6), "또는 스케일 업", "warn")],
        tiles: [t("자원 배분", flex ? "가변" : "고정"), t("대책", "스케일 업 · DB 분리")],
      },
    ];
  },
};

// =========================================================================== 질의응답 정리
const sceneQa: SceneDef = {
  badge: "정리",
  steps: () => [
    {
      title: "세 질문",
      body: "영상 전체가 질의응답이다. 모놀리식 확장은 세션 공유, 웹 서버 여러 대는 웹 소켓 연결 수, 한 대 구성은 스케일 업이 핵심이다.",
      changed: [["+", "세션 · 연결 수 · 스케일 업"]],
      focus: ["web", "was1", "was2"],
      entities: [...base(), tag("t-s", above(was1(), 1.0), "세션 공유", "l4"), tag("t-w", above(web(), 1.0), "연결 수 분산", "l4")],
      tiles: [t("질문 수", "3개"), t("WAS 수", "2대")],
    },
  ],
};

export const monolithScaling: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, qa: sceneQa },
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "모놀리식 확장",
        body: "웹 서버 뒤에 복제한 WAS 두 대를 둔 구성이다.",
        entities: base(),
        tiles: [t("WAS 수", "2대")],
      },
    ],
  },
};
