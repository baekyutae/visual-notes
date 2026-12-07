// biblio/auth 장면 — 인증과 권한. 절마다 장면, 장면마다 단계.
// tone 의미: l7 서비스 프로세스, l3 저장소, l4 큐·메시지, l2 외부 API (CONTENT_GUIDE.md 6절 biblio 열).
// 레슨 하나 = 세계 하나. 구성요소는 WORLD에 한 번만 정의하고 모든 절·단계에 넣는다. 절마다 frame으로 확대한다.
import type { Block, Entity, LessonScenes, SceneDef, Shelf, Step, Tone } from "../types";
import { above, ext, host, pipe, queue, store, svc, tag, uv, wire } from "../kit";

const W = {
  browser: host("browser", uv(-11, 0), "브라우저", { labelPos: "front" }),
  front: svc("front", uv(-5, 0), "Frontend"),
  core: svc("core", uv(1, 0), "Core API"),
  search: svc("search", uv(7, 0), "Search Service"),
  meta: ext("meta", uv(-5, 7), "메타데이터 서버", { labelPos: "front" }),
  pg: store("pg", uv(1, 7), "PostgreSQL", { labelPos: "front" }),
  loop: svc("loop", uv(7, 7), "Feedback Loop", { labelPos: "front" }),
  worker: svc("worker", uv(11, 7), "rollback-worker", { labelPos: "front" }),
};

/** 모든 절·단계가 공유하는 세계. core만 상태(emphasis)를 바꿀 수 있다. */
const world = (core: Block = W.core): Entity[] => [
  W.browser, W.front, core, W.search, W.meta, W.pg, W.loop, W.worker,
  pipe("p-bf", W.browser, W.front),
  pipe("p-fc", W.front, W.core),
  pipe("p-cp", W.core, W.pg),
  pipe("p-sp", W.search, W.pg),
];

// =========================================================================== 1절 로그인과 토큰 발급
const jar = (jwt: boolean): Shelf =>
  queue("jar", uv(-11.5, 4.5), [
    { tone: jwt ? "l7" : "paper", text: jwt ? "JWT" : undefined },
    { tone: jwt ? "warn" : "paper", text: jwt ? "CSRF" : undefined },
  ], { label: "쿠키" });

const scene1: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "로그인 요청",
      body: "브라우저가 이메일과 비밀번호를 Core API에 보낸다. 경로는 POST /auth/login이다.",
      changed: [["+", "로그인 요청"]],
      focus: ["browser", "core"],
      frame: ["browser", "core", "login", "jar"],
      entities: [...world(), jar(false), wire("login", W.browser, W.core, "req", "email · password")],
      tiles: [
        { label: "경로", value: "POST /auth/login", tone: "req" },
        { label: "쿠키", value: "0개" },
      ],
    },
    {
      title: "argon2id",
      body: "Core API가 사용자 행을 읽고 argon2id 해시를 검증한다. 사용자가 없어도 더미 해시로 검증해 응답 시간을 맞춘다.",
      changed: [["+", "사용자 조회"], ["+", "argon2id 검증"]],
      focus: ["core", "pg"],
      frame: ["core", "pg", "lookup", "hash"],
      entities: [...world(), jar(false), wire("lookup", W.pg, W.core, "res", "password_hash"), tag("hash", above(W.core, 0.9), "argon2id 검증", "l7")],
      tiles: [
        { label: "해시", value: "argon2id", tone: "l7" },
        { label: "없는 사용자", value: "더미 해시로 검증" },
        { label: "쿠키", value: "0개" },
      ],
    },
    {
      title: "토큰 발급",
      body: "검증이 통과하면 Core API가 JWT를 만들고 쿠키 두 개를 심는다. 인증 쿠키는 HttpOnly다. CSRF 쿠키는 스크립트가 읽을 수 있다.",
      key: "JWT는 응답 본문이 아니라 HttpOnly 쿠키로 간다.",
      changed: [["+", "인증 쿠키 (JWT)"], ["+", "CSRF 쿠키"]],
      focus: ["browser", "jar", "core"],
      frame: ["browser", "core", "jar", "cookie"],
      entities: [...world(), jar(true), wire("cookie", W.core, W.browser, "res", "Set-Cookie ×2")],
      tiles: [
        { label: "쿠키", value: "2개", tone: "l7" },
        { label: "JWT claim", value: "requester_user_id · role · exp", tone: "l7" },
        { label: "만료 기본값", value: "7일", tone: "warn" },
      ],
    },
  ],
};

// =========================================================================== 2절 요청 인증 순서
type Mode = "bearer" | "cookie" | "csrf";

const scene2: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "요청",
      options: [
        { value: "bearer", label: "Bearer 헤더" },
        { value: "cookie", label: "쿠키 + CSRF" },
        { value: "csrf", label: "CSRF 불일치" },
      ],
    },
  ],
  defaults: { mode: "cookie" },
  steps: ({ mode }) => {
    const m = String(mode) as Mode;
    const bearer = m === "bearer";
    const bad = m === "csrf";
    const jarOf = (): Shelf =>
      queue("jar", uv(-11.5, 4.5), [
        { tone: bearer ? "paper" : "l7", text: bearer ? undefined : "JWT" },
        { tone: bearer ? "paper" : bad ? "bad" : "warn", text: bearer ? undefined : "CSRF" },
      ], { label: bearer ? "쿠키 (안 씀)" : "쿠키" });
    const reqLabel = bearer ? "Authorization: Bearer" : bad ? "쿠키 + 다른 X-CSRF-Token" : "쿠키 + X-CSRF-Token";
    const modeTile = { label: "요청", value: bearer ? "Bearer 헤더" : bad ? "CSRF 불일치" : "쿠키 + CSRF", tone: (bad ? "bad" : "req") as Tone };
    const reqFlow = wire("req", W.browser, W.core, bad ? "warn" : "req", reqLabel, { lane: -1 });
    const steps: Step[] = [
      {
        title: "요청 도착",
        body: bearer
          ? "요청이 Authorization: Bearer 헤더를 달고 온다. 상태를 바꾸는 POST 요청이다."
          : bad
            ? "요청이 쿠키를 달고 오지만 X-CSRF-Token 헤더 값이 쿠키 값과 다르다. 상태를 바꾸는 POST 요청이다."
            : "요청이 인증 쿠키와 X-CSRF-Token 헤더를 달고 온다. 상태를 바꾸는 POST 요청이다.",
        changed: [["+", "POST 요청"]],
        controls: ["mode"],
        focus: ["browser", "core"],
        frame: ["browser", "core", "jar", "req"],
        entities: [...world(), jarOf(), reqFlow],
        tiles: [modeTile, { label: "거절 요청", value: "0건" }],
      },
      {
        title: "토큰 고르기",
        body: bearer
          ? "Bearer 헤더가 있으면 그 토큰을 쓴다. 쿠키는 읽지 않는다."
          : "Bearer 헤더가 없으면 인증 쿠키에서 JWT를 꺼낸다. 쿠키로 인증하면 CSRF 확인이 따라온다.",
        changed: [["~", bearer ? "토큰 출처: Bearer 헤더" : "토큰 출처: 인증 쿠키"]],
        controls: ["mode"],
        focus: ["core"],
        frame: ["core", "pick", "jar"],
        entities: [...world(), jarOf(), tag("pick", above(W.core, 0.9), bearer ? "Bearer 토큰 사용" : "쿠키의 JWT 사용", "l7")],
        tiles: [modeTile, { label: "토큰 출처", value: bearer ? "Bearer 헤더" : "인증 쿠키", tone: "l7" }],
      },
      {
        title: "CSRF 확인",
        body: bearer
          ? "Bearer로 인증하면 CSRF를 확인하지 않는다. 쿠키 값과 X-CSRF-Token 헤더는 보지 않는다."
          : bad
            ? "CSRF 쿠키 값과 X-CSRF-Token 헤더 값이 다르다. biblio-auth가 CsrfValidationFailed를 올린다."
            : "CSRF 쿠키 값과 X-CSRF-Token 헤더 값을 compare_digest로 비교한다. 두 값이 같아 통과한다.",
        changed: [["~", bearer ? "CSRF 확인 건너뜀" : bad ? "CSRF 불일치" : "CSRF 일치"]],
        controls: ["mode"],
        focus: bearer ? ["core"] : ["core", "jar"],
        frame: ["core", "csrf", "jar"],
        entities: [...world(), jarOf(), tag("csrf", above(W.core, 0.9), bearer ? "CSRF 확인 안 함" : bad ? "CSRF 불일치" : "CSRF 일치", bearer ? "neutral" : bad ? "bad" : "res")],
        tiles: [modeTile, { label: "CSRF", value: bearer ? "건너뜀" : bad ? "불일치" : "일치", tone: bearer ? "neutral" : bad ? "bad" : "res" }],
      },
      {
        title: "결과",
        body: bad
          ? "Core API가 403으로 거절한다. JWT 검증까지 가지 않는다."
          : "JWT를 HS256으로 검증하고 requester_user_id를 꺼낸다. 요청이 라우터로 넘어간다.",
        key: "Bearer가 먼저다. 쿠키로 인증할 때만 CSRF를 확인한다.",
        changed: [["+", bad ? "403 거절" : "인증 통과"]],
        controls: ["mode"],
        focus: ["core", "browser"],
        frame: ["browser", "core", "jar", "req", "res"],
        entities: [...world(bad ? { ...W.core, emphasis: "alert" } : W.core), jarOf(), reqFlow, bad
          ? wire("res", W.core, W.browser, "bad", "403", { lane: 1, fail: true })
          : wire("res", W.core, W.browser, "res", "인증 통과", { lane: 1 })],
        tiles: [
          modeTile,
          { label: "응답 상태", value: bad ? "403" : "통과", tone: bad ? "bad" : "res" },
          { label: "거절 요청", value: bad ? "1건" : "0건", tone: bad ? "bad" : undefined },
        ],
      },
    ];
    return steps;
  },
};

// =========================================================================== 3절 프록시와 서비스 간 인증
const scene3: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "브라우저 요청",
      body: "브라우저는 Frontend에만 요청한다. 쿠키와 X-CSRF-Token 헤더가 함께 간다.",
      changed: [["+", "브라우저 → Frontend"]],
      focus: ["browser", "front"],
      frame: ["browser", "front", "b"],
      entities: [...world(), wire("b", W.browser, W.front, "req", "쿠키 · X-CSRF-Token")],
      tiles: [
        { label: "공개 진입점", value: "Frontend", tone: "req" },
        { label: "ID 토큰", value: "없음" },
      ],
    },
    {
      title: "ID 토큰",
      body: "Frontend가 메타데이터 서버에서 Google ID 토큰을 받는다. audience는 대상 서비스의 origin이다. 만료 60초 전까지 캐시한다.",
      changed: [["+", "Google ID 토큰"]],
      focus: ["front", "meta"],
      frame: ["front", "meta", "tok"],
      entities: [...world(), wire("tok", W.meta, W.front, "res", "ID 토큰")],
      tiles: [
        { label: "ID 토큰", value: "받음", tone: "l2" },
        { label: "audience", value: "대상 origin", tone: "l2" },
        { label: "캐시", value: "만료 60초 전까지" },
      ],
    },
    {
      title: "두 헤더",
      body: "Frontend가 원본 헤더를 그대로 넘기고 X-Serverless-Authorization만 더한다. 사용자 쿠키와 Authorization 헤더는 손대지 않는다.",
      key: "플랫폼 인증은 X-Serverless-Authorization, 사용자 인증은 원래 헤더에 둔다.",
      changed: [["+", "X-Serverless-Authorization: Bearer <ID 토큰>"]],
      focus: ["front", "core"],
      frame: ["front", "core", "p"],
      entities: [...world(), wire("p", W.front, W.core, "req", "원본 헤더 + ID 토큰")],
      tiles: [
        { label: "ID 토큰", value: "X-Serverless-Authorization", tone: "l7" },
        { label: "사용자 인증", value: "원래 헤더 유지", tone: "req" },
      ],
    },
    {
      title: "내부 경로",
      body: "내부 재로드 경로는 /api/v1 밖에 있어 프록시가 닿지 않는다. Feedback Loop Pipeline이 ID 토큰을 Authorization 헤더에 담아 직접 부른다.",
      changed: [["+", "Feedback Loop → Search Service /internal"]],
      focus: ["loop", "search"],
      frame: ["loop", "search", "i"],
      entities: [...world(), wire("i", W.loop, W.search, "warn", "/internal")],
      tiles: [
        { label: "ID 토큰", value: "Authorization 헤더", tone: "l2" },
        { label: "사용자 인증", value: "없음 (/internal)", tone: "warn" },
        { label: "호출 제한", value: "Cloud Run invoker", tone: "l7" },
      ],
    },
  ],
};

// =========================================================================== 4절 소유권 검증
const sql4 = (lit: boolean): Shelf =>
  queue("sql", uv(10, -3.5), [
    { tone: lit ? "l3" : "paper", text: "FTS" },
    { tone: lit ? "l3" : "paper", text: "ANN" },
    { tone: lit ? "l3" : "paper", text: "게이트" },
  ], { label: "범위 조건 SQL", cell: 1.1 });

const scene4: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "프로젝트",
      body: "Core API는 project.user_id를 요청자와 비교한다. 다르면 프로젝트가 없는 것처럼 404를 준다.",
      changed: [["+", "project.user_id 비교"]],
      focus: ["core", "pg"],
      frame: ["core", "pg", "pj", "r404"],
      entities: [...world(), sql4(false), wire("pj", W.core, W.pg, "req", "project.user_id"), tag("r404", above(W.core, 0.9), "다르면 404", "bad")],
      tiles: [{ label: "응답 상태", value: "404 Not Found", tone: "bad" }],
    },
    {
      title: "영상",
      body: "영상 하나를 다룰 때는 video.user_id를 비교한다. 다르면 403을 준다.",
      changed: [["~", "비교 대상 → video.user_id"]],
      focus: ["core", "pg"],
      frame: ["core", "pg", "vd", "r403"],
      entities: [...world(), sql4(false), wire("vd", W.core, W.pg, "req", "video.user_id"), tag("r403", above(W.core, 0.9), "다르면 403", "bad")],
      tiles: [{ label: "응답 상태", value: "403 Forbidden", tone: "bad" }],
    },
    {
      title: "검색 범위",
      body: "Search Service는 SQL 세 곳에 범위 조건을 넣는다. 키워드 검색, 벡터 검색, 최종 게이트 모두 user_id와 project_id로 거른다.",
      key: "Core API는 행을 읽고 비교한다. Search Service는 SQL 조건으로 거른다.",
      changed: [["+", "FTS · ANN · 게이트 SQL"]],
      focus: ["search", "sql", "pg"],
      frame: ["search", "sql", "pg", "sc"],
      entities: [...world(), sql4(true), wire("sc", W.search, W.pg, "req", "user_id · project_id")],
      tiles: [
        { label: "범위 조건 SQL", value: "3곳", tone: "l3" },
        { label: "서빙 조건", value: "SERVABLE · ACTIVE · READY", tone: "l3" },
      ],
    },
  ],
};

// =========================================================================== 5절 운영자 권한
const admin5 = host("admin", uv(-11, 7), "운영자", { labelPos: "front" });
const rq = (on: boolean): Shelf =>
  queue("rq", uv(3, -5), [{ tone: on ? "l4" : "paper", text: on ? "RB" : undefined }, { tone: "paper" }, { tone: "paper" }], { label: "rollback 큐" });

const scene5: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "role 확인",
      body: "운영자 경로는 require_admin_user를 거친다. JWT의 role이 ADMIN이 아니면 403이다.",
      changed: [["+", "role 확인"]],
      focus: ["admin", "core"],
      frame: ["admin", "core", "a", "role"],
      entities: [...world(), admin5, rq(false), wire("a", admin5, W.core, "req", "/admin/model-release/rollback"), tag("role", above(W.core, 0.9), "role = ADMIN?", "warn")],
      tiles: [
        { label: "role", value: "USER · ADMIN", tone: "l7" },
        { label: "응답 상태", value: "403 (ADMIN 아님)", tone: "bad" },
      ],
    },
    {
      title: "롤백 발행",
      body: "Core API는 릴리스가 STABLE인지와 이전 정상 스냅샷이 있는지 확인한다. 그 뒤 ROLLBACK_REQUEST를 feedback.rollback.high 큐에 넣고 202로 응답한다.",
      changed: [["+", "ROLLBACK_REQUEST"]],
      focus: ["core", "rq"],
      frame: ["core", "rq", "pub", "acc"],
      entities: [...world(), admin5, rq(true), wire("pub", W.core, rq(true), "l4", "ROLLBACK_REQUEST"), tag("acc", above(W.core, 0.9), "202", "res")],
      tiles: [
        { label: "전제", value: "STABLE + 이전 스냅샷", tone: "l3" },
        { label: "응답 상태", value: "202 Accepted", tone: "res" },
      ],
    },
    {
      title: "retrigger",
      body: "학습 재실행 경로 POST /admin/ml-pipeline-runs/retrigger는 자리만 있다. ADMIN이 불러도 501을 받는다.",
      key: "운영자 기능은 role = ADMIN일 때만 열린다. 실제로 동작하는 운영 경로는 롤백 하나다.",
      changed: [["+", "retrigger → 501"]],
      focus: ["admin", "core"],
      frame: ["admin", "core", "rt"],
      entities: [...world(), admin5, rq(false), wire("rt", admin5, W.core, "bad", "retrigger → 501", { fail: true })],
      tiles: [{ label: "응답 상태", value: "501 Not Implemented", tone: "bad" }],
    },
  ],
};

export const auth: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5 },
  fallback: scene1,
};
