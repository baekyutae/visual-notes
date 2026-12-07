// biblio/feedback-loop — 피드백에서 모델 배포·롤백까지. 절마다 장면, 장면마다 단계.
// 근거: Biblio bdb2cde services/core-api(feedback·admin), services/feedback-ingestion-pipeline,
// services/feedback-loop-pipeline. 지표 수치·버전 이름·건수는 설명용 예시다.
import type { Entity, LessonScenes, P3, SceneDef, Shelf, Step, Tone } from "../types";
import { above, flow, host, queue, store, svc, tag, topOf } from "../kit";

// ---- 공통 부품 ----
const pg = (at: [number, number], o = {}) => store("pg", at, "PostgreSQL", o);
const gcs = (at: [number, number], o = {}) => store("gcs", at, "GCS", o);
/** 큐 칸 3개짜리 PGMQ 큐. 칸 하나는 0.8이다. */
const pgmq = (id: string, at: P3, label: string, filled: number): Shelf =>
  queue(
    id,
    at,
    Array.from({ length: 3 }, (_, i) => ({ tone: (i < filled ? "l4" : "paper") as Tone, text: i < filled ? "M" : undefined })),
    { label },
  );
/** 큐 윗면 가운데 (흐름의 출발·도착점) */
const qTop = (at: P3): P3 => [at[0] + 1.2, at[1] + 0.4, 0.5];

// =========================================================================== 1절 피드백 수집
const S1 = {
  user: host("user", [-2.6, 6.4], "브라우저", { labelPos: "front" }),
  core: svc("core", [0.4, 3.4], "Core API"),
  pg: pg([-2.4, 0.4]),
  fip: svc("fip", [3.6, 0.2], "Feedback Ingestion Pipeline"),
  gcs: gcs([5.0, 4.4], { labelPos: "front" }),
};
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
    const base: Entity[] = [S1.user, S1.core, S1.pg, S1.fip, S1.gcs];
    const uTop = topOf(S1.user, 0.15);
    const cTop = topOf(S1.core, 0.15);
    const pTop = topOf(S1.pg, 0.15);
    const fTop = topOf(S1.fip, 0.15);
    const gTop = topOf(S1.gcs, 0.15);
    const ok = event === "ok";
    return [
      {
        title: "좋아요",
        body: "사용자가 검색 응답에 좋아요를 누른다. 브라우저가 그 응답의 req_id와 평가값을 Core API로 보낸다.",
        changed: [["+", "POST /feedbacks"]],
        focus: ["user", "core"],
        entities: [...base, flow("fb", [uTop, cTop], "req", "req_id · LIKE")],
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
        entities: [...base, flow("snap", [cTop, [-0.6, 1.6, 3.0], pTop], "req", "search_response_snapshot")],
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
        entities: [...base, flow("send", [cTop, [2.6, 1.4, 3.2], fTop], "req", "피드백 이벤트"), tag("eid", above(S1.core, 1.0), "event_id = uuid5", "l7")],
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
        entities: [...base, flow("sink", [fTop, [5.2, 2.2, 2.8], gTop], ok ? "res" : "bad", ok ? "raw_logs" : "error_logs")],
        tiles: [
          { label: "경로", value: ok ? "feedback/raw_logs/" : "feedback/error_logs/", tone: ok ? "res" : "bad" },
          { label: "묶음", value: "100건 또는 10초 (기본값)" },
        ],
      },
    ];
  },
};

// =========================================================================== 2절 데이터셋 생성
const Q2_AT: P3 = [-0.6, 6.0, 0];
const S2 = {
  sched: svc("sched", [-3.0, 3.6], "scheduler"),
  worker: svc("worker", [1.4, 1.6], "dataset-worker"),
  gcs: gcs([4.8, -1.6]),
  pg: pg([4.8, 4.2], { labelPos: "front" }),
};
const scene2: SceneDef = {
  badge: "과정",
  steps: () => {
    const sTop = topOf(S2.sched, 0.15);
    const wTop = topOf(S2.worker, 0.15);
    const gTop = topOf(S2.gcs, 0.15);
    const pTop = topOf(S2.pg, 0.15);
    const base = (filled: number): Entity[] => [S2.sched, S2.worker, S2.gcs, S2.pg, pgmq("q", Q2_AT, "feedback.dataset", filled)];
    return [
      {
        title: "03:00 요청",
        body: "scheduler가 매일 03:00 KST에 데이터셋 생성 요청을 feedback.dataset 큐에 넣는다. dataset-worker가 이 큐를 읽는다.",
        changed: [["+", "DATASET_GENERATION_REQUEST"]],
        focus: ["sched", "q"],
        entities: [...base(1), flow("enq", [sTop, qTop(Q2_AT)], "l4", "데이터셋 요청")],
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
        entities: [...base(0), flow("read", [gTop, [3.4, 0.0, 3.0], wTop], "res", "raw_logs 전체")],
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
        entities: [...base(0), flow("text", [pTop, [3.6, 3.0, 2.8], wTop], "res", "chunk.text"), tag("grp", above(S2.worker, 1.0), "LIKE만 그룹", "l7")],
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
        entities: [...base(0), flow("write", [wTop, [3.4, 0.0, 3.0], gTop], "req", "train.jsonl · manifest.json")],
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
const Q3_AT: P3 = [-0.6, 6.0, 0];
const S3 = {
  sched: svc("sched", [-3.0, 3.6], "scheduler"),
  worker: svc("worker", [1.4, 1.6], "train-release-worker"),
  gcs: gcs([4.8, -1.6]),
  pg: pg([4.8, 4.2], { labelPos: "front" }),
};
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
    const sTop = topOf(S3.sched, 0.15);
    const wTop = topOf(S3.worker, 0.15);
    const gTop = topOf(S3.gcs, 0.15);
    const pTop = topOf(S3.pg, 0.15);
    const base = (filled: number): Entity[] => [S3.sched, S3.worker, S3.gcs, S3.pg, pgmq("q", Q3_AT, "feedback.training", filled)];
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
        entities: [...base(1), flow("enq", [sTop, qTop(Q3_AT)], "l4", "학습 요청")],
        tiles: [{ label: "일정", value: "매주 월 04:00 KST (기본값)" }],
      },
      {
        title: "실행 슬롯",
        body: "train-release-worker가 eligible인 최신 데이터셋을 고르고 실행 슬롯을 잡는다. 실행 중인 run이 없으므로 새 run이 RUNNING이 된다.",
        changed: [["+", "ml_pipeline_run: RUNNING"]],
        focus: ["worker", "pg"],
        entities: [...base(0), flow("slot", [wTop, [3.6, 3.0, 2.8], pTop], "req", "run 만들기")],
        tiles: [
          { label: "슬롯", value: "RUNNING 1 · PENDING 1" },
          { label: "새 요청이 또 오면", value: "기존 PENDING → SUPERSEDED", tone: "warn" },
        ],
      },
      {
        title: "학습",
        body: "학습 단계는 active 모델 파일을 후보 버전 경로로 복제한다. 그리고 데이터셋에서 단어 가중치 파일만 새로 만든다.",
        changed: [["+", "후보 모델 경로 (복제본)"], ["+", "scoring_artifact.json"]],
        focus: ["worker", "gcs"],
        entities: [...base(0), flow("train", [wTop, [3.4, 0.0, 3.0], gTop], "req", "복제 · 단어 가중치")],
        tiles: [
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
        entities: [...base(0), tag("st", above(S3.worker, 1.0), outcome.status, outcome.tone)],
        tiles: [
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
const S4 = {
  worker: svc("worker", [-2.8, 4.6], "train-release-worker", { labelPos: "front" }),
  pg: pg([-1.4, 0.0]),
  emb: svc("emb", [3.8, -0.8], "임베딩 엔드포인트"),
  ss: svc("search", [4.4, 4.4], "Search Service", { labelPos: "front" }),
};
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
    const wTop = topOf(S4.worker, 0.15);
    const pTop = topOf(S4.pg, 0.15);
    const eTop = topOf(S4.emb, 0.15);
    const sTop = topOf(S4.ss, 0.15);
    const base: Entity[] = [S4.worker, S4.pg, S4.emb, S4.ss];
    const ok = reload === "ok";
    const head: Step[] = [
      {
        title: "후보 열기",
        body: "train-release-worker가 model_release를 STABLE에서 CANDIDATE_REINDEXING으로 바꾼다. 후보 모델 버전과 후보 인덱스 이름도 적는다.",
        changed: [["~", "release_status: CANDIDATE_REINDEXING"]],
        focus: ["worker", "pg"],
        entities: [...base, flow("open", [wTop, [-1.4, 2.6, 3.0], pTop], "req", "후보 릴리스 열기")],
        tiles: [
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
        entities: [
          ...base,
          ok
            ? flow("reload", [wTop, [0.8, 1.6, 3.4], eTop], "req", "POST /internal/reload-models")
            : flow("reload", [wTop, [0.8, 1.6, 3.4], eTop], "bad", "후보 준비 안 됨", { fail: true }),
        ],
        tiles: [
          { label: "실패 횟수", value: ok ? "0" : "5 / 5", tone: ok ? "neutral" : "bad" },
          { label: "run 상태", value: ok ? "READY_FOR_RELEASE" : "DEPLOYMENT_BLOCKED", tone: ok ? "neutral" : "bad" },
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
          entities: [
            ...base,
            tag("st", above(S4.pg, 1.0), "CANDIDATE_REINDEXING (추정)", "warn"),
            tag("ss", above(S4.ss, 1.0), "active · previous 그대로", "neutral"),
          ],
          tiles: [
            { label: "run 상태", value: "DEPLOYMENT_BLOCKED", tone: "bad" },
            { label: "release_status (추정)", value: "CANDIDATE_REINDEXING", tone: "warn" },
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
        entities: [...base, flow("cut", [wTop, [-1.4, 2.6, 3.0], pTop], "req", "cutover")],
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
        entities: [...base, flow("serve", [wTop, [0.8, 5.0, 3.0], sTop], "req", "reload-serving-targets")],
        tiles: [{ label: "run 상태", value: "DEPLOY_COMPLETED", tone: "res" }],
      },
    ];
  },
};

// =========================================================================== 5절 롤백
const Q5_AT: P3 = [2.6, 4.6, 0];
const S5 = {
  admin: host("admin", [-3.0, 6.6], "운영자 (ADMIN)", { labelPos: "front" }),
  core: svc("core", [-1.6, 2.6], "Core API"),
  worker: svc("worker", [3.8, -0.8], "rollback-worker"),
  pg: pg([5.0, 3.6], { labelPos: "front" }),
};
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
    const aTop = topOf(S5.admin, 0.15);
    const cTop = topOf(S5.core, 0.15);
    const wTop = topOf(S5.worker, 0.15);
    const pTop = topOf(S5.pg, 0.15);
    const base = (filled: number): Entity[] => [S5.admin, S5.core, S5.worker, S5.pg, pgmq("q", Q5_AT, "feedback.rollback.high", filled)];
    const same = match === "same";
    const head: Step[] = [
      {
        title: "롤백 요청",
        body: "운영자가 롤백을 요청하면 Core API가 릴리스를 확인하고 ROLLBACK_REQUEST를 큐에 넣는다. 응답은 202다.",
        changed: [["+", "ROLLBACK_REQUEST"]],
        focus: ["admin", "core", "q"],
        entities: [
          ...base(1),
          flow("req", [aTop, cTop], "req", "POST /admin/model-release/rollback"),
          flow("enq", [cTop, [1.8, 3.8, 1.8], qTop(Q5_AT)], "l4", "예상 버전 · 예상 전환 시각"),
        ],
        tiles: [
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
        entities: [
          ...base(0),
          flow("cmp", [wTop, [4.8, 1.6, 3.2], pTop], same ? "req" : "warn", "model_release 비교"),
          tag("st", above(S5.worker, 1.0), same ? "일치" : "stale_request", same ? "l7" : "warn"),
        ],
        tiles: [{ label: "결과", value: same ? "롤백 진행" : "변경 없음", tone: same ? "neutral" : "warn" }],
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
          entities: [
            ...base(0),
            tag("st", above(S5.worker, 1.0), "stale_request", "warn"),
            tag("pgst", above(S5.pg, 1.0), "STABLE 그대로", "neutral"),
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
        entities: [...base(0), flow("prep", [wTop, [4.8, 1.6, 3.2], pTop], "warn", "검색 제외 · 준비 상태")],
        tiles: [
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
        entities: [...base(0), flow("restore", [wTop, [4.8, 1.6, 3.2], pTop], "res", "STABLE로 복원")],
        tiles: [
          { label: "모델 미준비", value: "blocked_not_ready", tone: "warn" },
          { label: "인덱스 확인 실패", value: "blocked_index_restore", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절 복구 재임베딩
const Q6_AT: P3 = [-0.6, 6.0, 0];
const S6 = {
  sched: svc("sched", [-3.0, 3.6], "scheduler"),
  pg: pg([-0.8, -0.6]),
  worker: svc("worker", [2.6, 2.8], "reembedding-worker"),
  emb: svc("emb", [5.6, -0.6], "임베딩 엔드포인트"),
};
const scene6: SceneDef = {
  badge: "과정",
  steps: () => {
    const sTop = topOf(S6.sched, 0.15);
    const pTop = topOf(S6.pg, 0.15);
    const wTop = topOf(S6.worker, 0.15);
    const eTop = topOf(S6.emb, 0.15);
    const base = (filled: number): Entity[] => [S6.sched, S6.pg, S6.worker, S6.emb, pgmq("q", Q6_AT, "feedback.reembedding", filled)];
    return [
      {
        title: "복구 대상",
        body: "scheduler가 틱마다 릴리스가 STABLE이고 제외된 프로젝트가 있는지 본다. 있으면 active 인덱스에 벡터가 빠진 READY 영상을 찾는다.",
        changed: [["+", "복구할 영상 목록"]],
        focus: ["sched", "pg"],
        entities: [...base(0), flow("scan", [sTop, [-1.4, 1.4, 3.0], pTop], "req", "빠진 벡터 찾기")],
        tiles: [
          { label: "틱 간격", value: "60초 (기본값)" },
          { label: "대상 (예시)", value: "영상 2개" },
        ],
      },
      {
        title: "요청 넣기",
        body: "scheduler가 영상마다 재임베딩 요청을 feedback.reembedding 큐에 넣는다. 요청에는 영상 id와 active 모델·인덱스가 들어 있다.",
        changed: [["+", "REEMBEDDING_REQUEST × 2"]],
        focus: ["sched", "q"],
        entities: [...base(2), flow("enq", [sTop, qTop(Q6_AT)], "l4", "영상마다 요청")],
        tiles: [{ label: "메시지 내용", value: "video_id · 모델 · 인덱스" }],
      },
      {
        title: "재임베딩",
        body: "reembedding-worker가 영상의 청크를 8개씩 임베딩한다. 받은 벡터를 active 인덱스에 upsert한다.",
        changed: [["+", "active 인덱스 벡터"]],
        focus: ["worker", "emb"],
        entities: [
          ...base(1),
          flow("emb", [wTop, eTop], "req", "청크 8개씩"),
          flow("up", [wTop, [1.0, 1.0, 3.0], pTop], "res", "upsert"),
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
        entities: [...base(0), flow("back", [sTop, [-1.4, 1.4, 3.0], pTop], "res", "SERVABLE")],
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
