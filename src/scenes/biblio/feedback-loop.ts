// biblio/feedback-loop — 피드백에서 모델 배포·롤백까지. 절마다 장면, 장면마다 단계.
// 근거: Biblio bdb2cde services/core-api(feedback·admin), services/feedback-ingestion-pipeline,
// services/feedback-loop-pipeline. 지표 수치·버전 이름·건수는 설명용 예시다.
import type { Entity, LessonScenes, SceneDef, Shelf, Step, Tone } from "../types";
import { above, host, pipe, queue, store, svc, tag, uv, wire } from "../kit";

// ---- 세계: 이 레슨의 구성요소는 여기서 한 번만 정의하고 모든 절·단계에 함께 둔다 ----
const W = {
  user: host("user", uv(-10, 8), "브라우저", { labelPos: "front" }),
  core: svc("core", uv(-5, 5), "Core API"),
  pg: store("pg", uv(0, 5), "PostgreSQL"),
  fip: svc("fip", uv(-4, -1), "Feedback Ingestion Pipeline"),
  gcs: store("gcs", uv(2, -1), "GCS"),
  sched: svc("sched", uv(-3, 11.5), "scheduler", { labelPos: "front" }),
  worker: svc("worker", uv(6, 5), "feedback-loop-pipeline"),
  emb: svc("emb", uv(11, -1), "임베딩 엔드포인트"),
  search: svc("search", uv(11, 9), "Search Service", { labelPos: "front" }),
};
/** 절마다 바뀌는 라벨만 덮어쓴 세계 전체 (id·좌표는 그대로) */
const world = (labels: Partial<Record<keyof typeof W, string>> = {}): Entity[] => [
  ...(Object.keys(W) as (keyof typeof W)[]).map((k) => (labels[k] ? { ...W[k], label: labels[k] } : W[k])),
  // 구성도의 고정 배선: 강의 본문에 나오는 실제 연결만
  pipe("p-core-pg", W.core, W.pg),
  pipe("p-fip-gcs", W.fip, W.gcs),
  pipe("p-wk-pg", W.worker, W.pg),
  pipe("p-wk-gcs", W.worker, W.gcs),
];
/** 큐 칸 3개짜리 PGMQ 큐. 칸 하나는 0.8이다. 절 전용 요소라 단계마다 더했다 뺀다. */
const Q_AT = uv(3, 10);
const pgmq = (label: string, filled: number): Shelf =>
  queue(
    "q",
    Q_AT,
    Array.from({ length: 3 }, (_, i) => ({ tone: (i < filled ? "l4" : "paper") as Tone, text: i < filled ? "M" : undefined })),
    { label },
  );

// =========================================================================== 1절 피드백 수집
const scene1: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "event",
      label: "이벤트 형식",
      options: [
        { value: "ok", label: "정상" },
        { value: "bad", label: "필수 필드 누락" },
      ],
    },
  ],
  defaults: { event: "ok" },
  steps: ({ event }) => {
    const base = world();
    const ok = event === "ok";
    return [
      {
        title: "좋아요",
        body: "사용자가 검색 응답에 좋아요를 누른다. 브라우저가 그 응답의 req_id와 평가값을 Core API로 보낸다.",
        changed: [["+", "POST /feedbacks"]],
        focus: ["user", "core"],
        frame: ["user", "core", "fb"],
        entities: [...base, wire("fb", W.user, W.core, "req", "req_id · LIKE")],
        tiles: [
          { label: "평가값", value: "LIKE 또는 DISLIKE" },
          { label: "성공 응답", value: "201", tone: "res" },
        ],
      },
      {
        title: "스냅샷 확인",
        body: "Core API가 req_id로 검색 응답 스냅샷을 찾는다. 스냅샷이 없거나 다른 사용자 것이거나 만료됐으면 거절한다.",
        changed: [["+", "스냅샷 조회"]],
        focus: ["core", "pg"],
        frame: ["core", "pg", "snap"],
        entities: [...base, wire("snap", W.core, W.pg, "req", "search_response_snapshot")],
        tiles: [
          { label: "없음 · 만료", value: "404", tone: "bad" },
          { label: "다른 사용자", value: "403", tone: "bad" },
        ],
      },
      {
        title: "이벤트 전달",
        body: "Core API가 스냅샷 내용으로 이벤트를 만들어 HTTP로 보낸다. event_id는 사용자·req_id·평가값에서 나오므로 같은 입력은 같은 값이다.",
        changed: [["+", "event_id = uuid5(…)"], ["+", "HTTP 전달"]],
        focus: ["core", "fip"],
        frame: ["core", "fip", "send", "eid"],
        entities: [...base, wire("send", W.core, W.fip, "req", "피드백 이벤트"), tag("eid", above(W.core, 1.0), "event_id = uuid5", "l7")],
        tiles: [
          { label: "시도", value: "3회 · 2초 제한 (기본값)" },
          { label: "끝내 실패", value: "500", tone: "bad" },
        ],
      },
      {
        title: "GCS 적재",
        body: ok
          ? "필수 필드가 모두 있고 schema_version이 1이다. Vector가 이벤트를 raw_logs 경로에 적재한다."
          : "필수 필드가 빠졌다. Vector가 이벤트를 error_logs 경로로 보낸다. 데이터셋 생성은 이 경로를 읽지 않는다.",
        key: "Feedback Ingestion Pipeline은 코드 없이 Vector 설정만으로 이벤트를 GCS에 나눠 담는다.",
        changed: [["+", ok ? "feedback/raw_logs/…" : "feedback/error_logs/…"]],
        controls: ["event"],
        focus: ["fip", "gcs"],
        frame: ["fip", "gcs", "sink"],
        entities: [...base, wire("sink", W.fip, W.gcs, ok ? "res" : "bad", ok ? "raw_logs" : "error_logs")],
        tiles: [
          { label: "경로", value: ok ? "feedback/raw_logs/" : "feedback/error_logs/", tone: ok ? "res" : "bad" },
          { label: "묶음", value: "100건 또는 10초 (기본값)" },
        ],
      },
    ];
  },
};

// =========================================================================== 2절 데이터셋 생성
const scene2: SceneDef = {
  badge: "과정",
  steps: () => {
    const base = (filled: number): Entity[] => [...world({ worker: "dataset-worker" }), pgmq("feedback.dataset", filled)];
    return [
      {
        title: "03:00 요청",
        body: "scheduler가 매일 03:00 KST에 데이터셋 생성 요청을 feedback.dataset 큐에 넣는다. dataset-worker가 이 큐를 읽는다.",
        changed: [["+", "DATASET_GENERATION_REQUEST"]],
        focus: ["sched", "q"],
        frame: ["sched", "q", "worker", "enq"],
        entities: [...base(1), wire("enq", W.sched, pgmq("feedback.dataset", 1), "l4", "데이터셋 요청")],
        tiles: [
          { label: "일정", value: "매일 03:00 KST (기본값)" },
          { label: "기간", value: "30일 (매니페스트에 기록)" },
        ],
      },
      {
        title: "로그 읽기",
        body: "dataset-worker가 raw_logs 접두 경로 아래 로그를 모두 내려받는다. 같은 event_id는 가장 늦은 한 건만 남긴다.",
        changed: [["+", "원본 이벤트"], ["-", "중복 event_id"]],
        focus: ["worker", "gcs"],
        frame: ["worker", "gcs", "read"],
        entities: [...base(0), wire("read", W.gcs, W.worker, "res", "raw_logs 전체")],
        tiles: [
          { label: "입력 (예시)", value: "이벤트 120건" },
          { label: "중복 제거 뒤 (예시)", value: "100건" },
        ],
      },
      {
        title: "그룹 만들기",
        body: "좋아요(LIKE) 이벤트마다 검색 단위 그룹을 만든다. 청크 본문은 지금 DB의 chunk.text에서 다시 읽는다.",
        changed: [["+", "positives · negatives"]],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "text", "grp"],
        entities: [...base(0), wire("text", W.pg, W.worker, "res", "chunk.text"), tag("grp", above(W.worker, 1.0), "LIKE만 그룹", "l7")],
        tiles: [
          { label: "positive", value: "인용된 청크 (0.8)", tone: "res" },
          { label: "negative", value: "노출·미인용 (0.4) · 무작위 (0.2)", tone: "warn" },
        ],
      },
      {
        title: "산출물 저장",
        body: "dataset-worker가 train.jsonl과 manifest.json을 버전 경로에 올린다. 매니페스트에는 학습에 써도 되는지(eligible)가 적힌다.",
        key: "그룹 10개 이상, negative 20개 이상인 데이터셋만 학습에 쓴다.",
        changed: [["+", "dataset-{UTC 시각}/"]],
        focus: ["worker", "gcs"],
        frame: ["worker", "gcs", "write"],
        entities: [...base(0), wire("write", W.worker, W.gcs, "req", "train.jsonl · manifest.json")],
        tiles: [
          { label: "그룹 (예시)", value: "14개 ≥ 10", tone: "res" },
          { label: "negative (예시)", value: "31개 ≥ 20", tone: "res" },
          { label: "eligible", value: "true", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절 학습과 평가
type Metrics = { recall: number; mrr: number; ndcg: number };
const BASELINE: Metrics = { recall: 0.6, mrr: 0.5, ndcg: 0.55 };
const CANDIDATE: Record<string, Metrics | null> = {
  pass: { recall: 0.62, mrr: 0.52, ndcg: 0.57 },
  fail: { recall: 0.62, mrr: 0.48, ndcg: 0.56 },
  error: null,
};
const scene3: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "eval",
      label: "후보 평가 결과 (예시)",
      options: [
        { value: "pass", label: "지표 모두 기준 이상" },
        { value: "fail", label: "지표 하나가 기준 미만" },
        { value: "error", label: "평가 실행 오류" },
      ],
    },
  ],
  defaults: { eval: "pass" },
  steps: ({ eval: ev }) => {
    const base = (filled: number): Entity[] => [...world({ worker: "train-release-worker" }), pgmq("feedback.training", filled)];
    const cand = CANDIDATE[String(ev)] ?? null;
    const cell = (k: keyof Metrics) => {
      const b = BASELINE[k].toFixed(2);
      if (!cand) return { value: `${b} · —`, tone: "neutral" as Tone };
      return { value: `${b} · ${cand[k].toFixed(2)}`, tone: (cand[k] >= BASELINE[k] ? "res" : "bad") as Tone };
    };
    const outcome =
      ev === "pass"
        ? { status: "READY_FOR_RELEASE", tone: "res" as Tone, body: "세 지표가 모두 기준 모델 이상이라 PASS다. run이 READY_FOR_RELEASE가 되고 바로 후보 배포를 시도한다." }
        : ev === "fail"
          ? { status: "FAILED · FAIL", tone: "bad" as Tone, body: "MRR@5가 기준보다 낮아 FAIL이다. run은 FAILED(FAIL)로 끝나고 지금 서빙 중인 모델은 그대로다." }
          : { status: "FAILED · ERROR", tone: "bad" as Tone, body: "평가 실행 중 예외가 났다. run은 FAILED(ERROR)로 끝나고 지금 서빙 중인 모델은 그대로다." };
    const steps: Step[] = [
      {
        title: "월 04:00 요청",
        body: "scheduler가 매주 월요일 04:00 KST에 학습 요청을 feedback.training 큐에 넣는다. train-release-worker가 이 큐를 읽는다.",
        changed: [["+", "TRAINING_REQUEST"]],
        focus: ["sched", "q"],
        frame: ["sched", "q", "worker", "enq"],
        entities: [...base(1), wire("enq", W.sched, pgmq("feedback.training", 1), "l4", "학습 요청")],
        tiles: [
          { label: "일정", value: "매주 월 04:00 KST (기본값)" },
          { label: "서빙 중인 모델", value: "그대로 유지" },
        ],
      },
      {
        title: "실행 슬롯",
        body: "train-release-worker가 eligible인 최신 데이터셋을 고르고 실행 슬롯을 잡는다. 실행 중인 run이 없으므로 새 run이 RUNNING이 된다.",
        changed: [["+", "ml_pipeline_run: RUNNING"]],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "slot"],
        entities: [...base(0), wire("slot", W.worker, W.pg, "req", "run 만들기")],
        tiles: [
          { label: "run 상태", value: "RUNNING", tone: "res" },
          { label: "슬롯", value: "RUNNING 1 · PENDING 1" },
          { label: "새 요청이 또 오면", value: "기존 PENDING → SUPERSEDED", tone: "warn" },
        ],
      },
      {
        title: "학습",
        body: "학습 단계는 active 모델 파일을 후보 버전 경로로 복제한다. 그리고 데이터셋에서 단어 가중치 파일만 새로 만든다.",
        changed: [["+", "후보 모델 경로 (복제본)"], ["+", "scoring_artifact.json"]],
        focus: ["worker", "gcs"],
        frame: ["worker", "gcs", "train"],
        entities: [...base(0), wire("train", W.worker, W.gcs, "req", "복제 · 단어 가중치")],
        tiles: [
          { label: "run 상태", value: "RUNNING", tone: "res" },
          { label: "학습 방식", value: "local-weighted-token-v1" },
          { label: "BGE-M3 미세조정", value: "하지 않음", tone: "warn" },
        ],
      },
      {
        title: "평가",
        body: outcome.body,
        key: "후보의 recall@5·MRR@5·nDCG@5가 모두 기준 이상일 때만 배포로 넘어간다.",
        changed: [["~", `run: ${outcome.status}`]],
        controls: ["eval"],
        focus: ["worker"],
        frame: ["worker", "pg", "st"],
        entities: [...base(0), tag("st", above(W.worker, 1.0), outcome.status, outcome.tone)],
        tiles: [
          { label: "run 상태", value: outcome.status, tone: outcome.tone },
          { label: "recall@5 기준·후보", ...cell("recall") },
          { label: "MRR@5 기준·후보", ...cell("mrr") },
          { label: "nDCG@5 기준·후보", ...cell("ndcg") },
          { label: "서빙 중인 모델", value: ev === "pass" ? "배포 시도" : "그대로 유지", tone: ev === "pass" ? "res" : "neutral" },
        ],
      },
    ];
    return steps;
  },
};

// =========================================================================== 4절 후보 배포
const scene4: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "reload",
      label: "재로드 뒤 후보 모델",
      options: [
        { value: "ok", label: "준비됨" },
        { value: "ng", label: "5번째도 준비 안 됨" },
      ],
    },
  ],
  defaults: { reload: "ok" },
  steps: ({ reload }) => {
    const base = world({ worker: "train-release-worker" });
    const ok = reload === "ok";
    const head: Step[] = [
      {
        title: "후보 열기",
        body: "train-release-worker가 model_release를 STABLE에서 CANDIDATE_REINDEXING으로 바꾼다. 후보 모델 버전과 후보 인덱스 이름도 적는다.",
        changed: [["~", "release_status: CANDIDATE_REINDEXING"]],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "open"],
        entities: [...base, wire("open", W.worker, W.pg, "req", "후보 릴리스 열기")],
        tiles: [
          { label: "release_status", value: "CANDIDATE_REINDEXING", tone: "warn" },
          { label: "후보 인덱스", value: "candidate-index-{버전}" },
          { label: "열 수 있는 상태", value: "STABLE일 때만" },
        ],
      },
      {
        title: "모델 재로드",
        body: ok
          ? "임베딩 엔드포인트가 model_release를 다시 읽어 후보 모델까지 올린다. 준비 목록에 후보 버전이 있으니 다음 단계로 간다."
          : "후보 버전이 준비 목록에 없다. 실패가 5번째라 run이 DEPLOYMENT_BLOCKED가 되고 배포를 멈춘다.",
        changed: ok ? [["+", "후보 모델 로드"]] : [["~", "run: DEPLOYMENT_BLOCKED"]],
        controls: ["reload"],
        focus: ["worker", "emb"],
        frame: ["worker", "emb", "reload"],
        entities: [
          ...base,
          ok
            ? wire("reload", W.worker, W.emb, "req", "POST /internal/reload-models")
            : wire("reload", W.worker, W.emb, "bad", "후보 준비 안 됨", { fail: true }),
        ],
        tiles: [
          { label: "실패 횟수", value: ok ? "0" : "5 / 5", tone: ok ? "neutral" : "bad" },
          { label: "run 상태", value: ok ? "READY_FOR_RELEASE" : "DEPLOYMENT_BLOCKED", tone: ok ? "neutral" : "bad" },
          { label: "release_status", value: "CANDIDATE_REINDEXING", tone: "warn" },
        ],
      },
    ];
    if (!ok) {
      // 실패 경로: 전환하지 않는다. 릴리스를 STABLE로 되돌리는 코드는 찾지 못했다(본문 추정 상자와 같은 내용).
      return [
        ...head,
        {
          title: "멈춤",
          body: "배포가 여기서 멈춘다. 전환과 검색 대상 재로드는 일어나지 않는다. (추정) 릴리스를 STABLE로 되돌리는 코드가 없어 CANDIDATE_REINDEXING에 남는다.",
          key: "검색은 기존 active·previous로 계속된다. 다음 후보와 롤백 요청은 STABLE이 아니라서 막힌다(추정).",
          changed: [["~", "run: DEPLOYMENT_BLOCKED"], ["-", "전환 · 검색 대상 재로드 없음"]],
          controls: ["reload"],
          focus: ["pg", "search"],
          frame: ["pg", "search", "st", "ss"],
          entities: [
            ...base,
            tag("st", above(W.pg, 1.0), "CANDIDATE_REINDEXING (추정)", "warn"),
            tag("ss", above(W.search, 1.0), "active · previous 그대로", "neutral"),
          ],
          tiles: [
            { label: "run 상태", value: "DEPLOYMENT_BLOCKED", tone: "bad" },
            { label: "release_status", value: "CANDIDATE_REINDEXING (추정)", tone: "warn" },
            { label: "검색 대상", value: "변경 없음" },
          ],
        },
      ];
    }
    return [
      ...head,
      {
        title: "전환",
        body: "후보가 모든 엔드포인트에서 준비됐고 옛 세대 영상이 없으면 전환한다. 후보가 active가 되고 기존 active는 previous로 내려간다.",
        changed: [["~", "active ← 후보"], ["~", "previous ← 기존 active"], ["+", "스냅샷 ACTIVE · PREVIOUS_STABLE"]],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "cut", "act", "prev"],
        entities: [
          ...base,
          wire("cut", W.worker, W.pg, "req", "cutover"),
          tag("act", above(W.pg, 1.0), "active: 후보 모델", "res"),
          tag("prev", above(W.pg, 1.9), "previous: 기존 모델", "neutral"),
        ],
        tiles: [
          { label: "release_status", value: "STABLE", tone: "res" },
          { label: "검색 대상", value: "active + previous" },
        ],
      },
      {
        title: "검색 대상 교체",
        body: "train-release-worker가 Search Service에 검색 대상을 다시 읽게 한다. run은 DEPLOY_COMPLETED가 된다.",
        key: "후보 열기 → 모델 재로드 → 전환 → 검색 대상 재로드 순서다.",
        changed: [["+", "POST /internal/reload-serving-targets"], ["~", "run: DEPLOY_COMPLETED"]],
        controls: ["reload"],
        focus: ["worker", "search"],
        frame: ["worker", "search", "serve", "pg", "act", "prev"],
        entities: [
          ...base,
          wire("serve", W.worker, W.search, "req", "reload-serving-targets"),
          tag("act", above(W.pg, 1.0), "active: 후보 모델", "res"),
          tag("prev", above(W.pg, 1.9), "previous: 기존 모델", "neutral"),
        ],
        tiles: [
          { label: "run 상태", value: "DEPLOY_COMPLETED", tone: "res" },
          { label: "release_status", value: "STABLE", tone: "res" },
          { label: "검색 대상", value: "active + previous" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절 롤백
const scene5: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "match",
      label: "요청의 예상 값과 현재 릴리스",
      options: [
        { value: "same", label: "같음" },
        { value: "stale", label: "다름 (그 사이 전환됨)" },
      ],
    },
  ],
  defaults: { match: "same" },
  steps: ({ match }) => {
    const base = (filled: number): Entity[] => [
      ...world({ user: "운영자 (ADMIN)", worker: "rollback-worker" }),
      pgmq("feedback.rollback.high", filled),
    ];
    const same = match === "same";
    const head: Step[] = [
      {
        title: "롤백 요청",
        body: "운영자가 롤백을 요청하면 Core API가 릴리스를 확인하고 ROLLBACK_REQUEST를 큐에 넣는다. 응답은 202다.",
        changed: [["+", "ROLLBACK_REQUEST"]],
        focus: ["user", "core", "q"],
        frame: ["user", "core", "q", "req", "enq"],
        entities: [
          ...base(1),
          wire("req", W.user, W.core, "req", "POST /admin/model-release/rollback"),
          wire("enq", W.core, pgmq("feedback.rollback.high", 1), "l4", "예상 버전 · 예상 전환 시각"),
        ],
        tiles: [
          { label: "release_status", value: "STABLE", tone: "res" },
          { label: "Core API 조건", value: "STABLE · 이전 스냅샷 있음" },
          { label: "조건 불충족", value: "409", tone: "bad" },
        ],
      },
      {
        title: "예상 값 비교",
        body: same
          ? "rollback-worker가 요청의 예상 active 버전·전환 시각을 현재 릴리스와 비교한다. 둘이 같으므로 롤백을 시작한다."
          : "그 사이 다른 전환이 일어나 값이 다르다. rollback-worker는 stale_request로 보고 아무것도 바꾸지 않는다.",
        changed: same ? [["+", "롤백 시작"]] : [["+", "stale_request (변경 없음)"]],
        controls: ["match"],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "cmp", "st"],
        entities: [
          ...base(0),
          wire("cmp", W.worker, W.pg, same ? "req" : "warn", "model_release 비교"),
          tag("st", above(W.worker, 1.0), same ? "일치" : "stale_request", same ? "l7" : "warn"),
        ],
        tiles: [
          { label: "release_status", value: "STABLE", tone: "res" },
          { label: "결과", value: same ? "롤백 진행" : "변경 없음", tone: same ? "neutral" : "warn" },
        ],
      },
    ];
    if (!same) {
      return [
        ...head,
        {
          title: "변경 없음",
          body: "rollback-worker는 프로젝트와 릴리스를 그대로 둔다. 처리기가 예외 없이 끝나므로 메시지는 확인 처리(archive)되고 다시 배달되지 않는다.",
          key: "예상 값이 다르면 오래된 요청으로 보고 아무것도 바꾸지 않는다.",
          changed: [["-", "프로젝트 제외 · 롤백 준비 · 복원 없음"], ["~", "메시지: archive"]],
          controls: ["match"],
          focus: ["worker", "q"],
          frame: ["worker", "q", "pg", "st", "pgst"],
          entities: [
            ...base(0),
            tag("st", above(W.worker, 1.0), "stale_request", "warn"),
            tag("pgst", above(W.pg, 1.0), "STABLE 그대로", "neutral"),
          ],
          tiles: [
            { label: "release_status", value: "STABLE (변경 없음)" },
            { label: "프로젝트 상태", value: "그대로" },
            { label: "큐 메시지", value: "확인 처리됨" },
          ],
        },
      ];
    }
    return [
      ...head,
      {
        title: "롤백 준비",
        body: "문제 모델로 임베딩한 청크가 있는 프로젝트를 ROLLBACK_EXCLUDED로 바꾼다. 그다음 릴리스를 ROLLBACK_PREPARING으로 바꾼다.",
        changed: [["~", "프로젝트: ROLLBACK_EXCLUDED"], ["~", "release_status: ROLLBACK_PREPARING"]],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "prep"],
        entities: [...base(0), wire("prep", W.worker, W.pg, "warn", "검색 제외 · 준비 상태")],
        tiles: [
          { label: "release_status", value: "ROLLBACK_PREPARING", tone: "warn" },
          { label: "제외된 프로젝트", value: "검색 0건 · 업로드 409", tone: "warn" },
          { label: "새 영상 적재 대상 조회", value: "막힘", tone: "warn" },
        ],
      },
      {
        title: "복원",
        body: "복원 대상 모델이 준비됐고 대상 인덱스에 벡터가 있으면 릴리스를 되돌린다. 그리고 Search Service에 검색 대상을 다시 읽게 한다.",
        key: "롤백은 벡터를 다시 만들지 않는다. active가 가리키는 모델·인덱스를 이전 스냅샷으로 바꾼다.",
        changed: [["~", "active ← PREVIOUS_STABLE 스냅샷"], ["-", "previous 비움"], ["~", "release_status: STABLE"]],
        controls: ["match"],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "restore", "act"],
        entities: [
          ...base(0),
          wire("restore", W.worker, W.pg, "res", "STABLE로 복원"),
          tag("act", above(W.pg, 1.0), "active: 이전 스냅샷 모델", "res"),
        ],
        tiles: [
          { label: "release_status", value: "STABLE", tone: "res" },
          { label: "모델 미준비", value: "blocked_not_ready", tone: "warn" },
          { label: "인덱스 확인 실패", value: "blocked_index_restore", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절 복구 재임베딩
const scene6: SceneDef = {
  badge: "과정",
  steps: () => {
    const base = (filled: number): Entity[] => [...world({ worker: "reembedding-worker" }), pgmq("feedback.reembedding", filled)];
    return [
      {
        title: "복구 대상",
        body: "scheduler가 틱마다 릴리스가 STABLE이고 제외된 프로젝트가 있는지 본다. 있으면 active 인덱스에 벡터가 빠진 READY 영상을 찾는다.",
        changed: [["+", "복구할 영상 목록"]],
        focus: ["sched", "pg"],
        frame: ["sched", "pg", "scan"],
        entities: [...base(0), wire("scan", W.sched, W.pg, "req", "빠진 벡터 찾기")],
        tiles: [
          { label: "release_status", value: "STABLE", tone: "res" },
          { label: "틱 간격", value: "60초 (기본값)" },
          { label: "대상 (예시)", value: "영상 2개" },
        ],
      },
      {
        title: "요청 넣기",
        body: "scheduler가 영상마다 재임베딩 요청을 feedback.reembedding 큐에 넣는다. 요청에는 영상 id와 active 모델·인덱스가 들어 있다.",
        changed: [["+", "REEMBEDDING_REQUEST × 2"]],
        focus: ["sched", "q"],
        frame: ["sched", "q", "worker", "enq"],
        entities: [...base(2), wire("enq", W.sched, pgmq("feedback.reembedding", 2), "l4", "영상마다 요청")],
        tiles: [
          { label: "대상 (예시)", value: "영상 2개" },
          { label: "메시지 내용", value: "video_id · 모델 · 인덱스" },
        ],
      },
      {
        title: "재임베딩",
        body: "reembedding-worker가 영상의 청크를 8개씩 임베딩한다. 받은 벡터를 active 인덱스에 upsert한다.",
        changed: [["+", "active 인덱스 벡터"]],
        focus: ["worker", "emb"],
        frame: ["worker", "emb", "pg", "emb-req", "up"],
        entities: [
          ...base(1),
          wire("emb-req", W.worker, W.emb, "req", "청크 8개씩"),
          wire("up", W.worker, W.pg, "res", "upsert"),
        ],
        tiles: [
          { label: "묶음 크기", value: "8 (기본값)" },
          { label: "본문", value: "enriched_text, 없으면 text" },
        ],
      },
      {
        title: "프로젝트 복귀",
        body: "그 뒤 틱마다 scheduler가 프로젝트의 READY 영상 청크가 모두 active 인덱스에 있는지 본다. 모두 있으면 프로젝트를 SERVABLE로 되돌린다.",
        key: "롤백 완료와 재임베딩은 따로 돈다. 복구가 끝난 프로젝트부터 다시 검색된다.",
        changed: [["~", "프로젝트: SERVABLE"]],
        focus: ["sched", "pg"],
        frame: ["sched", "pg", "back"],
        entities: [...base(0), wire("back", W.sched, W.pg, "res", "SERVABLE")],
        tiles: [{ label: "프로젝트", value: "ROLLBACK_EXCLUDED → SERVABLE", tone: "res" }],
      },
    ];
  },
};

export const feedbackLoop: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5, "6": scene6 },
  fallback: scene1,
};
