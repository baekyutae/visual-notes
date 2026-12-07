// biblio/overview 장면 — Biblio 한눈에 보기. 절마다 장면, 장면마다 단계.
// 한 레슨 = 한 세계: WORLD 구성요소는 모든 절·단계에 같은 id·좌표로 들어가고, 확대는 frame으로 한다.
// tone 의미: l7 서비스 프로세스, l3 저장소, l4 큐·메시지, l2 외부 API (CONTENT_GUIDE.md 6절 biblio 열).
import type { Block, Entity, LessonScenes, SceneDef, Tone } from "../types";
import { above, box, callout, ext, host, pipe, plate, queue, queueTop, slots, store, svc, tag, uv, wire } from "../kit";

// =========================================================================== WORLD
const W = {
  browser: host("browser", uv(-12, 6.5), "브라우저"),
  front: svc("front", uv(-8, 6.5), "Frontend"),
  core: svc("core", uv(-3, 0), "Core API"),
  search: svc("search", uv(-3, 6.5), "Search Service"),
  pgmq: queue("pgmq", uv(2, 0.8), slots(3, "l4"), { label: "PGMQ" }),
  worker: svc("worker", uv(7, 0), "Pipeline Worker"),
  loop: svc("loop", uv(7, 6.5), "Feedback Loop"),
  pg: store("pg", uv(-1, 12.5), "PostgreSQL", { labelPos: "front" }),
  emb: svc("emb", uv(3, 12.5), "임베딩 엔드포인트", { labelPos: "front" }),
  gemini: ext("gemini", uv(8, 12.5), "Gemini · STT", { labelPos: "front" }),
};

const base: Entity[] = [
  ...Object.values(W),
  pipe("pp-bf", W.browser, W.front),
  pipe("pp-fc", W.front, W.core),
  pipe("pp-fs", W.front, W.search),
  pipe("pp-cq", W.core, W.pgmq),
  pipe("pp-qw", W.pgmq, W.worker),
  pipe("pp-sp", W.search, W.pg),
  pipe("pp-se", W.search, W.emb),
];

// =========================================================================== 1절 두 갈래
const scene1: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "업로드 접수",
      body: "업로드 요청은 접수만 하고 바로 끝난다. Core API가 영상 행을 저장하고 PREPROCESS_REQUEST 메시지를 PGMQ에 넣는다. 그 뒤 202로 접수 응답을 돌려준다.",
      changed: [["+", "영상 등록 요청"], ["+", "PREPROCESS_REQUEST 메시지"]],
      focus: ["browser", "front", "core", "pgmq"],
      frame: ["browser", "front", "core", "pgmq", "reg", "enq", "t-202"],
      entities: [
        ...base,
        wire("reg", W.browser, W.front, "req", "영상 등록"),
        wire("reg2", W.front, W.core, "req"),
        wire("enq", W.core, W.pgmq, "l4", "PREPROCESS_REQUEST"),
        tag("t-202", above(W.core, 0.9), "202 접수", "res"),
      ],
      tiles: [
        { label: "업로드 경로", value: "비동기", tone: "l4" },
        { label: "응답", value: "201 또는 202" },
        { label: "영상 상태", value: "PENDING", tone: "l3" },
      ],
    },
    {
      title: "비동기 처리",
      body: "Pipeline Worker가 큐에서 메시지를 꺼내 영상을 처리한다. 전사, 청크, 벡터를 만들어 PostgreSQL에 저장한다. 처리가 끝나면 영상이 READY가 된다.",
      changed: [["~", "PGMQ → Pipeline Worker"], ["+", "청크 · 벡터 저장"]],
      focus: ["pgmq", "worker", "pg"],
      frame: ["pgmq", "worker", "pg", "deq", "save"],
      entities: [
        ...base,
        wire("deq", W.pgmq, W.worker, "l4"),
        wire("save", W.worker, W.pg, "l4", "청크 · 벡터"),
      ],
      tiles: [
        { label: "업로드 경로", value: "비동기", tone: "l4" },
        { label: "영상 상태", value: "READY", tone: "l3" },
      ],
    },
    {
      title: "검색 (동기)",
      body: "검색 요청은 한 요청 안에서 답까지 만든다. Search Service가 PostgreSQL에서 청크를 찾는다. Gemini가 그 청크로 답을 쓰고 Search Service가 응답한다.",
      key: "업로드는 접수만 하고 끝난다. 검색은 요청 안에서 답까지 만든다.",
      changed: [["+", "질의 → 답변"]],
      focus: ["browser", "front", "search", "pg", "gemini"],
      frame: ["browser", "front", "search", "pg", "gemini", "ask", "read", "llm"],
      entities: [
        ...base,
        wire("ask", W.browser, W.front, "req", "질의"),
        wire("ask2", W.front, W.search, "req"),
        wire("read", W.pg, W.search, "res", "청크"),
        wire("llm", W.search, W.gemini, "l2", "답 작성"),
      ],
      tiles: [
        { label: "검색 경로", value: "동기", tone: "req" },
        { label: "응답", value: "답변 + 근거 청크", tone: "res" },
        { label: "영상 상태", value: "READY", tone: "l3" },
      ],
    },
  ],
};

// =========================================================================== 2절 컴포넌트 지도
const scene2: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "진입점",
      body: "Frontend가 유일한 공개 진입점이다. 화면을 그리고 /api/v1/** 요청을 백엔드로 넘긴다.",
      changed: [["+", "Frontend (진입점)"]],
      focus: ["front"],
      frame: ["front", "lg-front"],
      entities: [...base, tag("lg-front", above(W.front, 1.0), "진입점 · 프록시", "l7")],
      tiles: [{ label: "공개 진입점", value: "1개", tone: "l7" }],
    },
    {
      title: "API 둘",
      body: "사용자 요청은 API 두 개가 처리한다. 검색은 Search Service가, 나머지는 Core API가 맡는다.",
      changed: [["+", "Core API"], ["+", "Search Service"]],
      focus: ["front", "core", "search"],
      frame: ["front", "core", "search", "p-core", "p-search"],
      entities: [
        ...base,
        wire("p-core", W.front, W.core, "req", "나머지"),
        wire("p-search", W.front, W.search, "req", "search"),
      ],
      tiles: [
        { label: "공개 진입점", value: "1개", tone: "l7" },
        { label: "API", value: "2개", tone: "l7" },
      ],
    },
    {
      title: "워커",
      body: "HTTP 요청을 받지 않는 워커가 무거운 일을 한다. Pipeline Worker는 영상을 처리한다. Feedback Loop Pipeline은 모델을 학습하고 배포한다.",
      changed: [["+", "Pipeline Worker"], ["+", "Feedback Loop Pipeline (역할 6개)"]],
      focus: ["worker", "loop"],
      frame: ["worker", "loop"],
      entities: base,
      tiles: [
        { label: "워커", value: "2개", tone: "l4" },
        { label: "Pipeline Worker 소비 큐", value: "7개", tone: "l4" },
        { label: "Feedback Loop APP_ROLE", value: "6개", tone: "l4" },
      ],
    },
    {
      title: "모델 서빙",
      body: "임베딩 엔드포인트가 BGE-M3로 벡터를 만든다. 검색과 영상 처리가 모두 이 엔드포인트를 부른다.",
      key: "진입점 1, API 2, 워커 2, 모델 서빙 1, 수집 1. 여기에 공유 인증 패키지가 붙는다.",
      changed: [["+", "임베딩 엔드포인트"]],
      focus: ["emb", "search", "worker"],
      frame: ["emb", "search", "worker", "e-search", "e-worker"],
      entities: [
        ...base,
        wire("e-search", W.search, W.emb, "req", "search"),
        wire("e-worker", W.worker, W.emb, "req", "영상 처리"),
      ],
      tiles: [
        { label: "모델 서빙", value: "1개", tone: "l7" },
        { label: "모델", value: "BGE-M3 (CPU)", tone: "l7" },
        { label: "워크로드", value: "search 우선" },
      ],
    },
  ],
};

// =========================================================================== 3절 저장소 세 겹
// 논리 보기: Metadata DB·Vector Store는 PostgreSQL 옆 세부 블록, Message Broker는 월드의 PGMQ다.
// 물리 보기: PostgreSQL VM 한 대 위에 세 겹을 쌓아 보여 준다 (같은 id가 제자리에서 이어진다).
const meta3 = store("meta", uv(-11, 12.5), "Metadata DB");
const vec3 = store("vec", uv(-7, 12.5), "Vector Store");
const gcs3 = store("gcs", uv(12, 6.5), "GCS 버킷 3개", { labelPos: "front" });

const vmPlate = plate("vm", [-1.6, 8.4], [3.2, 3.2], "neutral", "PostgreSQL VM 1대");
const layer = (id: string, z: number, tone: Tone): Block =>
  box(id, [-1.2, 8.8, z], [2.4, 2.4, 0.55], tone, undefined, { footprint: false });
const layerNote = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [1.2, 10.0, z + 0.3], [3.0, 8.2, z + 0.3], text, tone);
const physical: Entity[] = [
  vmPlate,
  layer("meta", 0, "l3"),
  layer("vec", 1.1, "l3"),
  layer("mq", 2.2, "l4"),
  layerNote("n-mq", 2.2, "Message Broker · pgmq", "l4"),
  layerNote("n-vec", 1.1, "Vector Store · pgvector", "l3"),
  layerNote("n-meta", 0, "Metadata DB · 테이블", "l3"),
];
const logical: Entity[] = [
  meta3,
  vec3,
  pipe("pp-meta", W.pg, meta3),
  pipe("pp-vec", W.pg, vec3),
  tag("t-mb", queueTop(W.pgmq, 0.9), "Message Broker", "l4"),
];
const physIds = ["vm", "meta", "vec", "mq", "n-mq", "n-vec", "n-meta"];

const scene3: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "view",
      label: "보기",
      options: [
        { value: "logical", label: "논리 구조" },
        { value: "physical", label: "물리 배치" },
      ],
    },
  ],
  defaults: { view: "logical" },
  steps: ({ view }) => {
    const phys = view === "physical";
    const dbs = phys ? physical : logical;
    const viewTile = { label: "보기", value: phys ? "물리: 서버 1대" : "논리: 저장소 3개", tone: (phys ? "warn" : "l3") as Tone };
    return [
      {
        title: "세 역할",
        body: phys
          ? "물리적으로는 PostgreSQL 16 서버 한 대다. 테이블, pgvector, pgmq가 같은 인스턴스 안에 있다."
          : "논리적으로는 저장소가 세 개다. Metadata DB, Vector Store, Message Broker가 각각 다른 일을 맡는다.",
        changed: [["+", phys ? "PostgreSQL VM 한 대" : "저장소 3개"]],
        controls: ["view"],
        focus: phys ? ["meta", "vec", "mq"] : ["pg", "meta", "vec", "pgmq"],
        frame: phys ? physIds : ["pg", "meta", "vec", "pgmq", "t-mb"],
        entities: [...base, ...dbs],
        tiles: [viewTile, { label: "SOT", value: "Metadata DB", tone: "l3" }],
      },
      {
        title: "GCS",
        body: "큰 파일은 GCS에 둔다. Terraform이 영상, 피드백 로그, ML 산출물 버킷 3개를 만든다.",
        changed: [["+", "GCS 버킷 3개"]],
        controls: ["view"],
        focus: ["gcs"],
        frame: ["gcs"],
        entities: [...base, ...dbs, gcs3],
        tiles: [viewTile, { label: "GCS 버킷", value: "3개", tone: "l3" }],
      },
      {
        title: "파생 사본",
        body: "벡터는 Metadata DB에서 파생된 사본이다. 그래서 Search Service는 벡터 검색 결과를 Metadata DB로 다시 확인한다.",
        key: "PostgreSQL 하나가 세 역할을 맡는다. 기준(SOT)은 Metadata DB다.",
        changed: [["~", "Vector Store = 파생 사본"]],
        controls: ["view"],
        focus: phys ? ["meta", "vec"] : ["meta", "vec", "search"],
        frame: phys ? physIds : ["meta", "vec", "search", "derive", "verify"],
        entities: [
          ...base, ...dbs, gcs3,
          ...(phys
            ? []
            : [
                wire("derive", vec3, meta3, "l3", "파생"),
                wire("verify", W.search, meta3, "res", "다시 확인"),
              ]),
        ],
        tiles: [viewTile, { label: "Vector Store", value: "파생 사본", tone: "warn" }],
      },
    ];
  },
};

// =========================================================================== 4절 통신 방식
const scene4: SceneDef = {
  badge: "비교",
  steps: () => [
    {
      title: "HTTP · 분기",
      body: "바로 답이 필요한 요청은 HTTP로 간다. Frontend는 첫 경로 조각이 search면 Search Service로 보낸다. 나머지는 Core API로 보낸다.",
      changed: [["+", "프록시 분기 2갈래"]],
      focus: ["front", "core", "search"],
      frame: ["front", "core", "search", "h-core", "h-search"],
      entities: [
        ...base,
        wire("h-core", W.front, W.core, "req", "/api/v1/videos"),
        wire("h-search", W.front, W.search, "req", "/api/v1/search"),
      ],
      tiles: [
        { label: "방식", value: "동기 HTTP", tone: "req" },
        { label: "프록시 분기", value: "2갈래" },
      ],
    },
    {
      title: "PGMQ",
      body: "오래 걸리는 일은 PGMQ 큐로 넘긴다. Core API가 메시지를 넣고 Pipeline Worker가 꺼낸다. 메시지에는 영상 식별자와 trace_id만 담는다.",
      changed: [["+", "Core API → PGMQ → Pipeline Worker"]],
      focus: ["core", "pgmq", "worker"],
      frame: ["core", "pgmq", "worker", "m-in", "m-out"],
      entities: [
        ...base,
        wire("m-in", W.core, W.pgmq, "l4", "PREPROCESS_REQUEST"),
        wire("m-out", W.pgmq, W.worker, "l4"),
      ],
      tiles: [
        { label: "방식", value: "비동기 큐", tone: "l4" },
        { label: "메시지", value: "식별자 + trace_id" },
      ],
    },
    {
      title: "내부 재로드",
      body: "모델이 바뀌면 Feedback Loop Pipeline이 내부 경로를 부른다. 임베딩 엔드포인트는 모델을 다시 읽는다. Search Service는 검색 대상을 다시 읽는다.",
      changed: [["+", "Feedback Loop Pipeline"], ["+", "reload 호출 2개"]],
      focus: ["loop", "emb", "search"],
      frame: ["loop", "emb", "search", "r-emb", "r-search"],
      entities: [
        ...base,
        wire("r-emb", W.loop, W.emb, "warn", "reload-models"),
        wire("r-search", W.loop, W.search, "warn", "reload-serving-targets"),
      ],
      tiles: [
        { label: "방식", value: "내부 HTTP (/internal)", tone: "warn" },
        { label: "reload 호출", value: "2개", tone: "warn" },
      ],
    },
    {
      title: "외부 API",
      body: "외부 AI는 Google API를 직접 부른다. Pipeline Worker는 Speech-to-Text와 Gemini Vision을 쓴다. Search Service는 Gemini로 답변을 만든다.",
      key: "바로 답해야 하면 HTTP, 오래 걸리면 PGMQ, 모델이 바뀌면 내부 재로드를 쓴다.",
      changed: [["+", "Google STT · Gemini"]],
      focus: ["worker", "gemini", "search"],
      frame: ["worker", "gemini", "search", "x-worker", "x-search"],
      entities: [
        ...base,
        wire("x-worker", W.worker, W.gemini, "l2", "STT · Vision"),
        wire("x-search", W.search, W.gemini, "l2", "LLM"),
      ],
      tiles: [
        { label: "방식", value: "외부 API", tone: "l2" },
        { label: "외부 API 호출 경로", value: "2개", tone: "l2" },
      ],
    },
  ],
};

// =========================================================================== 5절 원칙과 배치
const vpcPlate = plate("vpc", [3.7, 3.3], [4, 4], "l3", "VPC");

const scene5: SceneDef = {
  badge: "정리",
  steps: () => [
    {
      title: "공개 진입점",
      body: "인터넷에서 부를 수 있는 서비스는 Frontend 하나다. Terraform은 frontend에만 allUsers 호출 권한을 준다. 사용자 요청 경로에서는 Frontend 서비스 계정이 Core API와 Search Service를 부른다.",
      changed: [["+", "브라우저 → Frontend"]],
      focus: ["browser", "front"],
      frame: ["browser", "front", "pub"],
      entities: [...base, vpcPlate, wire("pub", W.browser, W.front, "req", "HTTPS")],
      tiles: [
        { label: "공개 진입점", value: "1개", tone: "req" },
        { label: "공개 invoker", value: "frontend만", tone: "req" },
      ],
    },
    {
      title: "VPC 안 VM",
      body: "데이터와 모델 서빙은 VPC 안 VM 3대에 있다. PostgreSQL VM은 Cloud Run·임베딩 서브넷의 연결을 받는다. 임베딩 VM은 Cloud Run 서브넷의 연결을 받는다.",
      changed: [["+", "Cloud Run → VPC 내부 주소"]],
      focus: ["core", "search", "pg", "emb"],
      frame: ["core", "search", "pg", "emb", "vpc", "in", "in-emb", "t-pg", "t-emb"],
      entities: [
        ...base,
        vpcPlate,
        wire("in", W.core, W.pg, "l3", "5432"),
        wire("in-emb", W.search, W.emb, "l3"),
        tag("t-pg", above(W.pg, 0.9), "VM 1대", "l3"),
        tag("t-emb", above(W.emb, 0.9), "VM 2대", "l3"),
      ],
      tiles: [
        { label: "공개 진입점", value: "1개", tone: "req" },
        { label: "VPC 안 VM", value: "3대", tone: "l3" },
        { label: "VM 구성", value: "PostgreSQL 1 · 임베딩 2", tone: "l3" },
      ],
    },
    {
      title: "SOT 원칙",
      body: "어떤 모델로 서빙할지는 model_release 한 줄이 정한다. Search Service는 이 행에서 active와 previous 대상을 읽는다.",
      key: "Metadata DB가 기준이고, 공개 진입점은 Frontend 하나다.",
      changed: [["+", "model_release (singleton_key = 1)"]],
      focus: ["pg", "search"],
      frame: ["pg", "search", "rel"],
      entities: [...base, vpcPlate, wire("rel", W.pg, W.search, "res", "model_release")],
      tiles: [
        { label: "SOT", value: "Metadata DB", tone: "l3" },
        { label: "서빙 모델", value: "model_release 1행", tone: "l7" },
      ],
    },
  ],
};

export const overview: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5 },
  fallback: scene1,
};
