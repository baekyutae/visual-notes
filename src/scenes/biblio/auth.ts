// biblio/auth 장면 — 인증과 권한. 절마다 장면, 장면마다 단계.
// tone 의미: l7 서비스 프로세스, l3 저장소, l4 큐·메시지, l2 외부 API (CONTENT_GUIDE.md 6절 biblio 열).
import type { Entity, LessonScenes, SceneDef, Shelf, Step, Tone } from "../types";
import { above, arc, ext, flow, host, queue, store, svc, tag, uv } from "../kit";

// =========================================================================== 1절 로그인과 토큰 발급
const browser1 = host("browser", uv(-9, 0), "브라우저", { labelPos: "front" });
const core1 = svc("core", uv(-2, 0), "Core API");
const pg1 = store("pg", uv(5, 0), "PostgreSQL", { labelPos: "front" });
const jar = (jwt: boolean): Shelf =>
  queue("jar", uv(-9.5, 7), [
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
      entities: [browser1, core1, pg1, jar(false), flow("login", arc(browser1, core1), "req", "email · password")],
      tiles: [{ label: "경로", value: "POST /auth/login", tone: "req" }],
    },
    {
      title: "argon2id",
      body: "Core API가 사용자 행을 읽고 argon2id 해시를 검증한다. 사용자가 없어도 더미 해시로 검증해 응답 시간을 맞춘다.",
      changed: [["+", "사용자 조회"], ["+", "argon2id 검증"]],
      focus: ["core", "pg"],
      entities: [browser1, core1, pg1, jar(false), flow("lookup", arc(pg1, core1), "res", "password_hash"), tag("hash", above(core1, 0.9), "argon2id 검증", "l7")],
      tiles: [
        { label: "해시", value: "argon2id", tone: "l7" },
        { label: "없는 사용자", value: "더미 해시로 검증" },
      ],
    },
    {
      title: "토큰 발급",
      body: "검증이 통과하면 Core API가 JWT를 만들고 쿠키 두 개를 심는다. 인증 쿠키는 HttpOnly다. CSRF 쿠키는 스크립트가 읽을 수 있다.",
      key: "JWT는 응답 본문이 아니라 HttpOnly 쿠키로 간다.",
      changed: [["+", "인증 쿠키 (JWT)"], ["+", "CSRF 쿠키"]],
      focus: ["browser", "jar"],
      entities: [browser1, core1, pg1, jar(true), flow("cookie", arc(core1, browser1), "res", "Set-Cookie ×2")],
      tiles: [
        { label: "JWT claim", value: "requester_user_id · role · exp", tone: "l7" },
        { label: "만료 기본값", value: "7일", tone: "warn" },
      ],
    },
  ],
};

// =========================================================================== 2절 요청 인증 순서
const browser2 = host("browser", uv(-8, 0), "브라우저", { labelPos: "front" });
const core2 = svc("core", uv(0, 0), "Core API");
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
      queue("jar", uv(-8.5, 7), [
        { tone: bearer ? "paper" : "l7", text: bearer ? undefined : "JWT" },
        { tone: bearer ? "paper" : bad ? "bad" : "warn", text: bearer ? undefined : "CSRF" },
      ], { label: bearer ? "쿠키 (안 씀)" : "쿠키" });
    const base: Entity[] = [browser2, core2, jarOf()];
    const reqLabel = bearer ? "Authorization: Bearer" : bad ? "쿠키 + 다른 X-CSRF-Token" : "쿠키 + X-CSRF-Token";
    const modeTile = { label: "요청", value: bearer ? "Bearer 헤더" : bad ? "CSRF 불일치" : "쿠키 + CSRF", tone: (bad ? "bad" : "req") as Tone };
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
        entities: [...base, flow("req", arc(browser2, core2), bad ? "warn" : "req", reqLabel)],
        tiles: [modeTile],
      },
      {
        title: "토큰 고르기",
        body: bearer
          ? "Bearer 헤더가 있으면 그 토큰을 쓴다. 쿠키는 읽지 않는다."
          : "Bearer 헤더가 없으면 인증 쿠키에서 JWT를 꺼낸다. 쿠키로 인증하면 CSRF 확인이 따라온다.",
        changed: [["~", bearer ? "토큰 출처: Bearer 헤더" : "토큰 출처: 인증 쿠키"]],
        controls: ["mode"],
        focus: ["core"],
        entities: [...base, tag("pick", above(core2, 0.9), bearer ? "Bearer 토큰 사용" : "쿠키의 JWT 사용", "l7")],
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
        entities: [...base, tag("csrf", above(core2, 0.9), bearer ? "CSRF 확인 안 함" : bad ? "CSRF 불일치" : "CSRF 일치", bearer ? "neutral" : bad ? "bad" : "res")],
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
        entities: [...base, bad
          ? flow("res", arc(core2, browser2), "bad", "403", { fail: true })
          : flow("res", arc(core2, browser2), "res", "인증 통과")],
        tiles: [modeTile, { label: "결과", value: bad ? "403" : "통과", tone: bad ? "bad" : "res" }],
      },
    ];
    return steps;
  },
};

// =========================================================================== 3절 프록시와 서비스 간 인증
const browser3 = host("browser", uv(-11, 0), "브라우저", { labelPos: "front" });
const front3 = svc("front", uv(-4.5, 0), "Frontend");
const meta3 = ext("meta", uv(-4.5, 10), "메타데이터 서버", { labelPos: "front" });
const core3 = svc("core", uv(2, 0), "Core API");
const loop3 = svc("loop", uv(2, 10), "Feedback Loop", { labelPos: "front" });
const search3 = svc("search", uv(8.5, 0), "Search Service");
const base3: Entity[] = [browser3, front3, meta3, core3, search3];

const scene3: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "브라우저 요청",
      body: "브라우저는 Frontend에만 요청한다. 쿠키와 X-CSRF-Token 헤더가 함께 간다.",
      changed: [["+", "브라우저 → Frontend"]],
      focus: ["browser", "front"],
      entities: [...base3, flow("b", arc(browser3, front3), "req", "쿠키 · X-CSRF-Token")],
      tiles: [{ label: "공개 진입점", value: "Frontend", tone: "req" }],
    },
    {
      title: "ID 토큰",
      body: "Frontend가 메타데이터 서버에서 Google ID 토큰을 받는다. audience는 대상 서비스의 origin이다. 만료 60초 전까지 캐시한다.",
      changed: [["+", "Google ID 토큰"]],
      focus: ["front", "meta"],
      entities: [...base3, flow("tok", arc(meta3, front3), "res", "ID 토큰")],
      tiles: [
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
      entities: [...base3, flow("p", arc(front3, core3), "req", "원본 헤더 + ID 토큰")],
      tiles: [
        { label: "서비스 인증", value: "새 헤더", tone: "l7" },
        { label: "사용자 인증", value: "원래 헤더 유지", tone: "req" },
      ],
    },
    {
      title: "내부 경로",
      body: "내부 재로드 경로는 /api/v1 밖에 있어 프록시가 닿지 않는다. Feedback Loop Pipeline이 ID 토큰을 Authorization 헤더에 담아 직접 부른다.",
      changed: [["+", "Feedback Loop → Search Service /internal"]],
      focus: ["loop", "search"],
      entities: [...base3, loop3, flow("i", arc(loop3, search3, 1.0), "warn", "/internal")],
      tiles: [
        { label: "사용자 인증", value: "없음 (/internal)", tone: "warn" },
        { label: "호출 제한", value: "Cloud Run invoker", tone: "l7" },
      ],
    },
  ],
};

// =========================================================================== 4절 소유권 검증
const core4 = svc("core", uv(-6, 0), "Core API");
const search4 = svc("search", uv(-6, 10), "Search Service", { labelPos: "front" });
const pg4 = store("pg", uv(1, 5), "PostgreSQL", { labelPos: "front" });
const sql4 = (lit: boolean): Shelf =>
  queue("sql", uv(8, 4.5), [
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
      entities: [core4, search4, pg4, sql4(false), flow("pj", arc(core4, pg4), "req", "project.user_id"), tag("r404", above(core4, 0.9), "다르면 404", "bad")],
      tiles: [{ label: "남의 프로젝트", value: "404 Not Found", tone: "bad" }],
    },
    {
      title: "영상",
      body: "영상 하나를 다룰 때는 video.user_id를 비교한다. 다르면 403을 준다.",
      changed: [["~", "비교 대상 → video.user_id"]],
      focus: ["core", "pg"],
      entities: [core4, search4, pg4, sql4(false), flow("vd", arc(core4, pg4), "req", "video.user_id"), tag("r403", above(core4, 0.9), "다르면 403", "bad")],
      tiles: [{ label: "남의 영상", value: "403 Forbidden", tone: "bad" }],
    },
    {
      title: "검색 범위",
      body: "Search Service는 SQL 세 곳에 범위 조건을 넣는다. 키워드 검색, 벡터 검색, 최종 게이트 모두 user_id와 project_id로 거른다.",
      key: "Core API는 행을 읽고 비교한다. Search Service는 SQL 조건으로 거른다.",
      changed: [["+", "FTS · ANN · 게이트 SQL"]],
      focus: ["search", "sql", "pg"],
      entities: [core4, search4, pg4, sql4(true), flow("sc", arc(search4, pg4), "req", "user_id · project_id")],
      tiles: [
        { label: "범위 조건", value: "SQL 3곳", tone: "l3" },
        { label: "서빙 조건", value: "SERVABLE · ACTIVE · READY", tone: "l3" },
      ],
    },
  ],
};

// =========================================================================== 5절 운영자 권한
const admin5 = host("admin", uv(-10, 0), "운영자", { labelPos: "front" });
const core5 = svc("core", uv(-3.5, 0), "Core API");
const q5 = queue("rq", uv(3.5, 0.8), [{ tone: "paper" }, { tone: "paper" }, { tone: "paper" }], { label: "rollback 큐" });
const q5on = queue("rq", uv(3.5, 0.8), [{ tone: "l4", text: "RB" }, { tone: "paper" }, { tone: "paper" }], { label: "rollback 큐" });
const worker5 = svc("worker", uv(10, 0), "rollback-worker");

const scene5: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "role 확인",
      body: "운영자 경로는 require_admin_user를 거친다. JWT의 role이 ADMIN이 아니면 403이다.",
      changed: [["+", "role 확인"]],
      focus: ["admin", "core"],
      entities: [admin5, core5, q5, worker5, flow("a", arc(admin5, core5), "req", "/admin/model-release/rollback"), tag("role", above(core5, 0.9), "role = ADMIN?", "warn")],
      tiles: [
        { label: "role", value: "USER · ADMIN", tone: "l7" },
        { label: "ADMIN 아님", value: "403", tone: "bad" },
      ],
    },
    {
      title: "롤백 발행",
      body: "Core API는 릴리스가 STABLE인지와 이전 정상 스냅샷이 있는지 확인한다. 그 뒤 ROLLBACK_REQUEST를 feedback.rollback.high 큐에 넣고 202로 응답한다.",
      changed: [["+", "ROLLBACK_REQUEST"]],
      focus: ["core", "rq"],
      entities: [admin5, core5, q5on, worker5, flow("pub", arc(core5, q5on, 0.6), "l4", "ROLLBACK_REQUEST"), tag("acc", above(core5, 0.9), "202", "res")],
      tiles: [
        { label: "전제", value: "STABLE + 이전 스냅샷", tone: "l3" },
        { label: "응답", value: "202 Accepted", tone: "res" },
      ],
    },
    {
      title: "retrigger",
      body: "학습 재실행 경로 POST /admin/ml-pipeline-runs/retrigger는 자리만 있다. ADMIN이 불러도 501을 받는다.",
      key: "운영자 기능은 role = ADMIN일 때만 열린다. 실제로 동작하는 운영 경로는 롤백 하나다.",
      changed: [["+", "retrigger → 501"]],
      focus: ["admin", "core"],
      entities: [admin5, core5, q5, worker5, flow("rt", arc(admin5, core5), "bad", "retrigger → 501", { fail: true })],
      tiles: [{ label: "retrigger", value: "501 Not Implemented", tone: "bad" }],
    },
  ],
};

export const auth: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5 },
  fallback: scene1,
};
