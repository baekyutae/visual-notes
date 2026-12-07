// biblio/video-ingest — 영상 등록과 처리 파이프라인. 절마다 장면, 장면마다 단계.
// 예시 영상: 32분 강의 영상, 로컬 .mp4 파일 (예시). 근거 커밋 Biblio bdb2cde.
// 레슨 하나 = 세계 하나. 구성요소는 WORLD에 고정 id·좌표로 한 번만 정의하고 모든 단계에 넣는다.
// 절마다 카메라(frame)만 옮겨 필요한 부분을 확대한다. 좌표는 uv(u: 오른쪽, v: 앞쪽).
import type { Entity, LessonScenes, SceneDef, Slot, Step, Tone } from "../types";
import { above, ext, host, pipe, queue, store, svc, tag, topOf, uv, wire } from "../kit";

// =========================================================================== WORLD
const W = {
  browser: host("browser", uv(-10, 1), "브라우저", { labelPos: "front" }),
  core: svc("core", uv(-4, 1), "Core API"),
  pg: store("pg", uv(9, 1), "PostgreSQL", { labelPos: "front" }),
  gcs: store("gcs", uv(-10, 7), "GCS", { labelPos: "front" }),
  worker: svc("worker", uv(1, 6.5), "Pipeline Worker"),
  stt: ext("stt", uv(9, 7), "Google STT"),
  yt: ext("yt", uv(-10, 12), "YouTube"),
  emb: svc("emb", uv(5, 12), "임베딩 엔드포인트", { labelPos: "front" }),
  gem: ext("gemini", uv(10, 12), "Gemini Vision", { labelPos: "front" }),
};
/** 실제로 항상 이어져 있는 연결: 브라우저→Core API, Core API·Worker→PostgreSQL, Worker→GCS */
const PIPES: Entity[] = [
  pipe("p-bc", W.browser, W.core),
  pipe("p-cp", W.core, W.pg),
  pipe("p-wp", W.worker, W.pg),
  pipe("p-wg", W.worker, W.gcs),
];
const world = (o: { ytDim?: boolean; pgSub?: string; workerSub?: string } = {}): Entity[] => [
  W.browser,
  W.core,
  { ...W.pg, sub: o.pgSub },
  W.gcs,
  { ...W.worker, sub: o.workerSub },
  W.stt,
  { ...W.yt, emphasis: o.ytDim ? "dim" : "normal" },
  W.emb,
  W.gem,
  ...PIPES,
];

// 큐 (PGMQ). 칸 수는 고정, 칸 색만 바뀐다.
const cells = (texts: string[], tone: Tone | ((i: number) => Tone)): Slot[] =>
  texts.map((text, i) => ({ text, tone: typeof tone === "function" ? tone(i) : tone }));
const Q_PRE_AT = uv(-5, 6);
const Q_NORM_AT = uv(0, 11);
const Q_STT_AT = uv(-5, 11);
const DETAIL_A = uv(-1, -2.5); // part 선반 (3·5절), 공정 배정 (4절)
const DETAIL_B = uv(4, 3); // 청크 선반 (5·6절)
const qs = (pre = 0, norm = 0, stt: Tone[] = ["paper", "paper", "paper", "paper"]) => ({
  pre: queue("q-pre", Q_PRE_AT, cells(["msg", "msg"].map((t, i) => (i < pre ? t : "")), (i) => (i < pre ? "l4" : "paper")), { cell: 1.0, label: "PREPROCESS_REQUEST" }),
  norm: queue("q-norm", Q_NORM_AT, cells(["msg", "msg"].map((t, i) => (i < norm ? t : "")), (i) => (i < norm ? "l4" : "paper")), { cell: 1.0, label: "NORMALIZE_VIDEO" }),
  stt: queue("q-stt", Q_STT_AT, cells(["p0", "p1", "p2", "p3"].map((t, i) => (stt[i] && stt[i] !== "paper" ? t : "")), (i) => stt[i] ?? "paper"), { cell: 1.0, label: "TRANSCRIBE_PART" }),
});
type Qs = ReturnType<typeof qs>;
const withQ = (q: Qs, extra: Entity[]): Entity[] => [q.pre, q.norm, q.stt, ...extra];

/** PostgreSQL 위의 영상 상태 이름표. 모든 단계에서 같은 id를 쓴다. */
const status = (text: string, tone: Tone) => tag("st-video", above(W.pg, 0.9), `video: ${text}`, tone);

// =========================================================================== 1절 등록 두 경로
const scene1: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "path",
      label: "입력 방식",
      options: [
        { value: "local", label: "로컬 파일 (예시 영상)" },
        { value: "url", label: "외부 URL (YouTube)" },
      ],
    },
  ],
  defaults: { path: "local" },
  steps: ({ path }) => {
    const { browser, core, gcs, yt } = W;
    const isUrl = path === "url";
    const base = (pre: number, extra: Entity[]): { q: Qs; entities: Entity[] } => {
      const q = qs(pre);
      return { q, entities: [...world({ ytDim: !isUrl }), ...withQ(q, extra)] };
    };
    const reg = ((): Step => {
      const { entities } = base(0, [
        wire("f-reg", browser, core, "req", isUrl ? "POST /videos (URL)" : "POST /videos", { lane: -1 }),
        wire("f-ins", core, W.pg, "l7", "INSERT video"),
        status("PENDING", "neutral"),
      ]);
      return {
        title: "등록 요청",
        body: isUrl
          ? "브라우저가 YouTube 주소로 등록을 요청한다. Core API는 소유를 확인하고 video 행을 PENDING으로 저장한다."
          : "브라우저가 32분 강의 영상(예시)의 등록을 요청한다. Core API는 소유를 확인하고 video 행을 PENDING으로 저장한다.",
        changed: [["+", "video 행 (PENDING)"]],
        focus: ["browser", "core", "pg"],
        frame: ["browser", "core", "pg", "f-reg", "f-ins", "st-video"],
        controls: ["path"],
        entities,
        tiles: [
          { label: "video.status", value: "PENDING" },
          { label: "PREPROCESS 큐", value: "0건" },
          { label: "입력", value: isUrl ? "EXTERNAL_URL" : "LOCAL_FILE" },
        ],
      };
    })();
    if (isUrl) {
      const pub = base(1, []);
      const late = base(1, []);
      return [
        reg,
        {
          title: "바로 발행",
          body: "외부 URL이면 Core API가 행을 저장한 직후 PREPROCESS_REQUEST를 발행한다. 응답은 202다.",
          key: "외부 URL은 완료 신호가 없다. 발행이 등록과 함께 끝난다.",
          changed: [["+", "PREPROCESS_REQUEST 1건"], ["~", "응답 202"]],
          focus: ["core", "q-pre"],
          frame: ["core", "q-pre", "pg", "f-pub", "st-video"],
          controls: ["path"],
          entities: [...pub.entities, wire("f-pub", core, pub.q.pre, "l4", "발행"), status("PENDING", "neutral")],
          tiles: [
            { label: "video.status", value: "PENDING" },
            { label: "PREPROCESS 큐", value: "1건", tone: "l4" },
            { label: "응답", value: "202", tone: "res" },
          ],
        },
        {
          title: "원본은 나중",
          body: "아직 GCS에 원본이 없다. 2절에서 Pipeline Worker가 YouTube에서 내려받아 GCS에 올린다.",
          changed: [["~", "원본 확보는 Pipeline Worker 몫"]],
          focus: ["gcs", "yt"],
          frame: ["gcs", "yt", "l-yt", "gcs-empty"],
          controls: ["path"],
          entities: [
            ...late.entities,
            { kind: "link", id: "l-yt", from: topOf(yt, 0.1), to: topOf(gcs, 0.1), style: "dashed", tone: "l2", label: "2절: Worker가 다운로드", route: "ortho", between: ["yt", "gcs"] },
            tag("gcs-empty", above(gcs, 0.9), "원본 없음", "warn"),
            status("PENDING", "neutral"),
          ],
          tiles: [
            { label: "video.status", value: "PENDING" },
            { label: "PREPROCESS 큐", value: "1건", tone: "l4" },
            { label: "원본 위치", value: "아직 없음", tone: "warn" },
          ],
        },
      ];
    }
    const sign = base(0, [wire("f-url", core, browser, "res", "201 · 서명 URL", { lane: 1 }), status("PENDING", "neutral")]);
    const put = base(0, [wire("f-put", browser, gcs, "req", "PUT 원본"), status("PENDING", "neutral")]);
    const done = base(1, []);
    return [
      reg,
      {
        title: "서명 URL",
        body: "로컬 파일이면 Core API가 업로드용 서명 URL을 만들어 201로 돌려준다. URL은 30분 동안 유효하고 크기 범위는 0~500MB로 서명된다.",
        changed: [["+", "서명 URL (PUT, 30분)"], ["~", "응답 201"]],
        focus: ["core", "browser"],
        frame: ["browser", "core", "f-url"],
        controls: ["path"],
        entities: sign.entities,
        tiles: [
          { label: "video.status", value: "PENDING" },
          { label: "PREPROCESS 큐", value: "0건" },
          { label: "응답", value: "201", tone: "res" },
        ],
      },
      {
        title: "직접 업로드",
        body: "브라우저가 서명 URL로 GCS에 원본을 직접 올린다. 영상 바이트는 Core API를 거치지 않는다.",
        changed: [["+", "GCS 원본 객체"]],
        focus: ["browser", "gcs"],
        frame: ["browser", "gcs", "f-put"],
        controls: ["path"],
        entities: put.entities,
        tiles: [
          { label: "video.status", value: "PENDING" },
          { label: "PREPROCESS 큐", value: "0건" },
          { label: "원본 위치", value: "GCS", tone: "l3" },
        ],
      },
      {
        title: "완료 → 발행",
        body: "브라우저가 완료 신호를 보내면 Core API가 객체 크기를 확인하고 UPLOADED로 바꾼다. 그다음 PREPROCESS_REQUEST를 발행하고 202를 돌려준다.",
        key: "Core API는 영상을 처리하지 않는다. 행 하나를 저장하고 메시지 하나를 발행한다.",
        changed: [["~", "PENDING → UPLOADED"], ["+", "PREPROCESS_REQUEST 1건"]],
        focus: ["core", "q-pre"],
        frame: ["browser", "core", "q-pre", "pg", "f-done", "f-pub", "st-video"],
        controls: ["path"],
        entities: [
          ...done.entities,
          wire("f-done", browser, core, "req", "POST …/complete", { lane: -1 }),
          wire("f-pub", core, done.q.pre, "l4", "발행"),
          status("UPLOADED", "l7"),
        ],
        tiles: [
          { label: "video.status", value: "UPLOADED", tone: "l7" },
          { label: "PREPROCESS 큐", value: "1건", tone: "l4" },
          { label: "응답", value: "202", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 2절 파이프라인 시작
const scene2: SceneDef = {
  badge: "과정",
  steps: () => {
    const { worker: w, gcs, pg } = W;
    const mk = (pre: number, norm: number, st: string, tone: Tone, extra: (q: Qs) => Entity[]): Entity[] => {
      const q = qs(pre, norm);
      return [...world(), ...withQ(q, [...extra(q), status(st, tone)])];
    };
    return [
      {
        title: "메시지 수신",
        body: "Pipeline Worker가 PREPROCESS_REQUEST 큐에서 메시지 하나를 꺼낸다. 메시지에는 영상 id만 있다.",
        changed: [["+", "PREPROCESS_REQUEST 소비"]],
        focus: ["q-pre", "worker"],
        frame: ["q-pre", "worker", "f-read"],
        entities: mk(1, 0, "UPLOADED", "l7", (q) => [wire("f-read", q.pre, w, "l4", "video_ids")]),
        tiles: [
          { label: "video.status", value: "UPLOADED", tone: "l7" },
          { label: "PREPROCESS 큐", value: "1건", tone: "l4" },
        ],
      },
      {
        title: "원본 확인",
        body: "외부 URL이고 GCS에 원본이 없으면 Pipeline Worker가 yt-dlp로 내려받아 올린다. 예시 영상은 로컬 파일이라 이미 GCS에 있다.",
        changed: [["~", "원본 확보 (예시: 건너뜀)"]],
        focus: ["worker", "gcs"],
        frame: ["worker", "gcs", "f-src", "gcs-ok"],
        entities: mk(0, 0, "UPLOADED", "l7", () => [wire("f-src", w, gcs, "l7", "원본 있음?"), tag("gcs-ok", above(gcs, 0.9), "원본 있음", "l3")]),
        tiles: [
          { label: "video.status", value: "UPLOADED", tone: "l7" },
          { label: "PREPROCESS 큐", value: "0건" },
          { label: "다운로드", value: "건너뜀" },
        ],
      },
      {
        title: "run 생성",
        body: "start_pipeline_run이 영상 행을 잠그고 활성 run을 찾는다. 없으므로 영상을 PROCESSING으로 바꾸고 새 pipeline_run을 만든다.",
        changed: [["~", "video: PROCESSING"], ["+", "pipeline_run (정규화 READY)"]],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "f-run", "st-video"],
        entities: mk(0, 0, "PROCESSING", "l7", () => [wire("f-run", w, pg, "l7", "pipeline_run")]),
        tiles: [
          { label: "video.status", value: "PROCESSING", tone: "l7" },
          { label: "NORMALIZE 큐", value: "0건" },
          { label: "정규화 작업", value: "READY" },
        ],
      },
      {
        title: "정규화 배정",
        body: "배정기가 단계 잠금을 잡고 여유를 센 뒤 NORMALIZE_VIDEO를 발행한다. 같은 트랜잭션에서 작업을 DISPATCHED로 기록한다.",
        key: "발행과 DISPATCHED 기록은 한 DB 트랜잭션이다. PGMQ가 같은 PostgreSQL 안에 있다.",
        changed: [["+", "NORMALIZE_VIDEO 1건"], ["~", "정규화 작업: DISPATCHED"]],
        focus: ["worker", "q-norm", "pg"],
        frame: ["worker", "q-norm", "pg", "f-norm", "st-video"],
        entities: mk(0, 1, "PROCESSING", "l7", (q) => [wire("f-norm", w, q.norm, "l4", "발행")]),
        tiles: [
          { label: "NORMALIZE 큐", value: "1건", tone: "l4" },
          { label: "정규화 작업", value: "DISPATCHED", tone: "l4" },
          { label: "정규화 상한", value: "1" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절 정규화
const fmt = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
/** plan_normalization_parts와 같은 규칙 (part 900초, 겹침 5초) */
const planParts = (min: number) => {
  const dur = min * 60;
  const parts: [number, number][] = [];
  for (let i = 0; i * 900 < dur; i++) parts.push([Math.max(0, i * 900 - (i ? 5 : 0)), Math.min((i + 1) * 900, dur)]);
  return parts;
};
/** plan_frame_candidates와 같은 규칙 (첫 후보 min(길이/2, 30초), 60초 간격) */
const frameCount = (min: number) => {
  const dur = min * 60;
  let n = 0;
  for (let t = Math.min(dur / 2, 30); t < dur; t += 60) n++;
  return n;
};
const partShelf = (n: number, made: number) =>
  queue("parts", DETAIL_A, cells(Array.from({ length: n }, (_, i) => `p${i}`), (i) => (i < made ? "l3" : "paper")), { cell: 1.1, label: "audio part (FLAC)" });

const scene3: SceneDef = {
  badge: "실험",
  controls: [{ kind: "range", id: "min", label: "영상 길이", min: 10, max: 60, step: 1, unit: "분" }],
  defaults: { min: 32 },
  steps: ({ min }) => {
    const m = Number(min);
    const parts = planParts(m);
    const frames = frameCount(m);
    const { gcs, worker: w } = W;
    const last = parts[parts.length - 1];
    const sttTones = (n: number): Tone[] => [0, 1, 2, 3].map((i) => (i < n ? "l4" : "paper"));
    const mk = (made: number, stt: number, extra: (q: Qs, p: ReturnType<typeof partShelf>) => Entity[]): Entity[] => {
      const q = qs(0, 0, sttTones(stt));
      const p = partShelf(parts.length, made);
      return [...world(), ...withQ(q, [p, ...extra(q, p), status("PROCESSING", "l7")])];
    };
    return [
      {
        title: "길이 측정",
        body: "Pipeline Worker가 원본 읽기용 서명 URL을 만든다. ffprobe가 그 URL로 영상 길이를 잰다. 원본 전체를 내려받지 않는다.",
        changed: [["+", "서명 URL (8100초)"], ["+", `길이 ${m}분`]],
        focus: ["gcs", "worker"],
        frame: ["gcs", "worker", "f-probe"],
        controls: ["min"],
        entities: mk(0, 0, () => [wire("f-probe", gcs, w, "l3", "서명 URL · Range")]),
        tiles: [
          { label: "영상 길이 (예시)", value: `${m}분` },
          { label: "입력", value: "서명 URL" },
        ],
      },
      {
        title: "part 계획",
        body: `part는 15분 단위이고 둘째 part부터 5초 앞에서 시작한다. ${m}분 영상은 part ${parts.length}개다. 마지막 part는 ${fmt(last[0])}–${fmt(last[1])}이다.`,
        changed: [["+", `part ${parts.length}개 계획`]],
        focus: ["parts", "worker"],
        frame: ["parts", "worker", "plan"],
        controls: ["min"],
        entities: mk(0, 0, () => [tag("plan", above(w, 0.9), `part ${parts.length}개 · 프레임 ${frames}개`, "l7")]),
        tiles: [
          { label: "영상 길이 (예시)", value: `${m}분` },
          { label: "part 수 (예시)", value: `${parts.length}개` },
          { label: "프레임 (예시)", value: `${frames}개` },
        ],
      },
      {
        title: "part마다 배정",
        body: "ffmpeg가 part 하나를 FLAC으로 만들면 Pipeline Worker가 GCS에 올린다. 같은 트랜잭션에서 그 part의 TRANSCRIBE_PART를 바로 배정한다.",
        key: "part는 만들어지는 즉시 STT 큐로 간다. 마지막 part를 기다리지 않는다.",
        changed: [["+", "part FLAC 업로드"], ["+", "TRANSCRIBE_PART 배정"]],
        focus: ["worker", "parts", "q-stt"],
        frame: ["worker", "parts", "q-stt", "f-part", "f-stt"],
        controls: ["min"],
        entities: mk(parts.length, parts.length, (q, p) => [wire("f-part", w, p, "l3", "FLAC 업로드"), wire("f-stt", w, q.stt, "l4", "배정")]),
        tiles: [
          { label: "올린 part (예시)", value: `${parts.length}개`, tone: "l3" },
          { label: "TRANSCRIBE 큐", value: `${parts.length}개`, tone: "l4" },
        ],
      },
      {
        title: "프레임·완료",
        body: `part를 다 만든 뒤 60초 간격 프레임 후보 ${frames}개를 만들어 올린다. 그다음 정규화를 COMPLETED로 기록하고 조립을 한 번 부른다.`,
        changed: [["+", `프레임 후보 ${frames}개`], ["~", "정규화: COMPLETED"]],
        focus: ["worker", "gcs"],
        frame: ["worker", "gcs", "f-frame", "norm-done"],
        controls: ["min"],
        entities: mk(parts.length, parts.length, () => [
          wire("f-frame", w, gcs, "l3", `JPEG ${frames}개`),
          tag("norm-done", above(gcs, 0.9), "정규화 COMPLETED", "l4"),
        ]),
        tiles: [
          { label: "프레임 (예시)", value: `${frames}개`, tone: "l3" },
          { label: "정규화 작업", value: "COMPLETED", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절 병렬 STT
const scene4: SceneDef = {
  badge: "과정",
  steps: () => {
    const { worker: w, stt, gcs, pg } = W;
    const mk = (tones: Tone[], extra: (q: Qs) => Entity[]): Entity[] => {
      const q = qs(0, 0, [...tones, "paper"]);
      return [...world(), ...withQ(q, [...extra(q), status("PROCESSING", "l7")])];
    };
    return [
      {
        title: "동시 실행",
        body: "part 3개가 모두 배정되어 동시에 실행된다. 배정기는 DB의 DISPATCHED·RUNNING part 수가 상한 8을 넘지 않게 센다.",
        changed: [["~", "p0·p1·p2: RUNNING"]],
        focus: ["q-stt", "worker"],
        frame: ["q-stt", "worker", "f-take"],
        entities: mk(["l4", "l4", "l4"], (q) => [wire("f-take", q.stt, w, "l4", "part 3개")]),
        tiles: [
          { label: "TRANSCRIBE 큐", value: "3개", tone: "l4" },
          { label: "STT 실행 중", value: "3 / 8", tone: "l4" },
          { label: "상한 설정", value: "STT_PART_CONCURRENCY" },
        ],
      },
      {
        title: "STT 호출",
        body: "Pipeline Worker가 part마다 Google STT BatchRecognize를 부른다. 언어는 ko-KR이고 단어별 타임스탬프를 받는다.",
        changed: [["+", "BatchRecognize (part 1개)"]],
        focus: ["worker", "stt"],
        frame: ["worker", "stt", "f-stt"],
        entities: mk(["l4", "l4", "l4"], () => [wire("f-stt", w, stt, "l2", "FLAC → 단어·시각")]),
        tiles: [
          { label: "STT 실행 중", value: "3 / 8", tone: "l4" },
          { label: "모델 기본값", value: "chirp_2", tone: "l2" },
          { label: "언어", value: "ko-KR" },
        ],
      },
      {
        title: "결과 저장",
        body: "결과 JSON은 GCS 고정 경로에 올리고 DB에는 그 경로만 남긴다. part 1이 먼저 끝나도 그대로 COMPLETED가 된다.",
        key: "같은 run에서 메시지가 다시 오면 GCS의 결과를 다시 쓴다(reused).",
        changed: [["+", "part-001.json"], ["~", "p1: COMPLETED"]],
        focus: ["worker", "gcs", "pg"],
        frame: ["worker", "gcs", "pg", "f-json", "f-ref"],
        entities: mk(["l4", "res", "l4"], () => [wire("f-json", w, gcs, "l3", "part-001.json"), wire("f-ref", w, pg, "l7", "result_ref")]),
        tiles: [
          { label: "p1", value: "COMPLETED", tone: "res" },
          { label: "p0 · p2", value: "RUNNING", tone: "l4" },
        ],
      },
      {
        title: "공정 배정",
        body: "영상이 여럿이면 배정기는 영상 사이를 번갈아 고른다. 영상 A와 B가 part 3개씩 있고 여유가 4면 A0, B0, A1, B1 순이다(예시).",
        changed: [["+", "배정 순서 A0 → B0 → A1 → B1"]],
        focus: ["fair"],
        frame: ["fair", "worker"],
        entities: mk(["l4", "res", "l4"], () => [
          queue("fair", DETAIL_A, cells(["A0", "B0", "A1", "B1"], (i) => (i % 2 ? "l7" : "l4")), { cell: 1.1, label: "배정 순서 (예시)" }),
        ]),
        tiles: [
          { label: "규칙", value: "영상 사이 번갈아" },
          { label: "먼저", value: "오래 기다린 영상" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절 순서 기반 조립
const scene5: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "first",
      label: "먼저 끝난 part",
      options: [
        { value: "p1", label: "part 1 먼저" },
        { value: "p0", label: "part 0 먼저" },
      ],
    },
  ],
  defaults: { first: "p1" },
  steps: ({ first }) => {
    const { worker: w } = W;
    const p1First = first === "p1";
    const none: Tone = "paper";
    const done: Tone = "res";
    const used: Tone = "l3";
    const cursor = (n: number, tone: Tone) => tag("cursor", above(W.pg, 1.8), `next_part_index = ${n}`, tone);
    const mk = (parts: Tone[], chunks: [string[], Tone[]], extra: (p: ReturnType<typeof queue>, c: ReturnType<typeof queue>) => Entity[]): Entity[] => {
      const p = queue("parts", DETAIL_A, cells(["p0", "p1", "p2"], (i) => parts[i]), { cell: 1.1, label: "part STT 결과" });
      const c = queue("chunks", DETAIL_B, cells(chunks[0], (i) => chunks[1][i]), { cell: 1.1, label: "chunk_work (예시)" });
      const q = qs();
      return [...world({ pgSub: "pipeline_run", workerSub: "조립기" }), ...withQ(q, [p, c, ...extra(p, c), status("PROCESSING", "l7")])];
    };
    const noChunks: [string[], Tone[]] = [["", "", "", ""], [none, none, none, none]];
    const waiting: [string[], Tone[]] = [["c0", "c1", "", ""], ["warn", "warn", none, none]];
    return [
      {
        title: "겹침 경계",
        body: "part 0은 15:00에 끝나고 part 1은 14:55에 시작한다. 조립기는 겹침 가운데인 14:57.5를 경계로 단어를 한쪽 part에만 남긴다.",
        changed: [["+", "소유 경계 14:57.5"]],
        focus: ["parts"],
        frame: ["parts", "edge"],
        controls: ["first"],
        entities: mk([none, none, none], noChunks, () => [tag("edge", [DETAIL_A[0] + 1.1, DETAIL_A[1] + 0.55, 1.6], "경계 14:57.5", "warn")]),
        tiles: [
          { label: "part 0", value: "00:00–15:00" },
          { label: "part 1", value: "14:55–30:00" },
        ],
      },
      p1First
        ? {
            title: "앞 part 대기",
            body: "part 1이 먼저 끝났다. next_part_index가 0이라 조립기는 아무것도 하지 않고 끝낸다. 기다리지도 않는다.",
            changed: [["~", "p1: COMPLETED"], ["~", "조립: 진행 없음"]],
            focus: ["parts", "worker", "pg"],
            frame: ["parts", "worker", "pg", "f-try", "cursor"],
            controls: ["first"],
            entities: mk([none, done, none], noChunks, (p) => [wire("f-try", p, w, "warn", "p1 완료"), cursor(0, "warn")]),
            tiles: [
              { label: "next_part_index", value: "0", tone: "warn" },
              { label: "조립한 part", value: "없음" },
            ],
          }
        : {
            title: "순서대로 도착",
            body: "part 0이 먼저 끝났다. part 1 행이 이미 있으므로 조립기는 part 0을 바로 조립한다. 문장이 덜 끝난 단어는 pending_words로 남긴다.",
            changed: [["~", "p0: 조립됨"], ["+", "청크 c0"]],
            focus: ["parts", "worker", "chunks"],
            frame: ["parts", "worker", "chunks", "pg", "f-asm", "cursor"],
            controls: ["first"],
            entities: mk([used, none, none], [["c0", "", "", ""], ["warn", none, none, none]], (p) => [wire("f-asm", p, w, "l7", "p0 조립"), cursor(1, "l7")]),
            tiles: [
              { label: "next_part_index", value: "1", tone: "l7" },
              { label: "조립한 part", value: "p0" },
            ],
          },
      {
        title: "이어서 조립",
        body: p1First
          ? "part 0이 끝나면 조립기가 part 0과 1을 이어서 조립한다. 300단어를 넘을 때마다 청크를 확정하고 WAITING_FRAME으로 저장한다."
          : "part 1이 끝나면 조립기가 part 1을 이어서 조립한다. 300단어를 넘을 때마다 청크를 확정하고 WAITING_FRAME으로 저장한다.",
        changed: [["+", "청크 c0·c1 (WAITING_FRAME)"], ["~", "next_part_index = 2"]],
        focus: ["worker", "chunks", "pg"],
        frame: ["worker", "chunks", "pg", "f-chunk", "cursor"],
        controls: ["first"],
        entities: mk([used, used, none], waiting, (_p, c) => [wire("f-chunk", w, c, "l7", "청크 확정"), cursor(2, "l7")]),
        tiles: [
          { label: "next_part_index", value: "2", tone: "l7" },
          { label: "c0 · c1", value: "WAITING_FRAME", tone: "warn" },
        ],
      },
      {
        title: "마지막 flush",
        body: "part 2가 끝나고 정규화도 끝났으면 마지막 flush다. 남은 단어와 미달 청크를 모두 확정한다. 청크마다 프레임 후보를 고르고 READY로 올린다.",
        key: "청크가 READY가 되는 곳은 마지막 flush뿐이다. 보강은 그 뒤에 시작한다.",
        changed: [["+", "c2·c3"], ["~", "모든 청크: READY + 프레임"]],
        focus: ["worker", "chunks"],
        frame: ["worker", "chunks", "pg", "f-flush", "cursor"],
        entities: mk([used, used, used], [["c0", "c1", "c2", "c3"], ["l4", "l4", "l4", "l4"]], (_p, c) => [wire("f-flush", w, c, "l4", "READY + frame_ref"), cursor(3, "l4")]),
        controls: ["first"],
        tiles: [
          { label: "next_part_index", value: "3", tone: "l4" },
          { label: "청크 상태", value: "READY", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절 보강·임베딩·적재
const scene6: SceneDef = {
  badge: "과정",
  steps: () => {
    const { worker: w, gem, emb, pg } = W;
    const mk = (tones: Tone[], st: string, stTone: Tone, extra: (c: ReturnType<typeof queue>) => Entity[]): Entity[] => {
      const c = queue("chunks", DETAIL_B, cells(["c0", "c1", "c2", "c3"], (i) => tones[i]), { cell: 1.1, label: "chunk_work (예시)" });
      return [...world({ pgSub: "vector_index_entry" }), ...withQ(qs(), [c, ...extra(c), status(st, stTone)])];
    };
    return [
      {
        title: "화면 보강",
        body: "ENRICH_CHUNK가 청크의 프레임 후보 JPEG를 Gemini Vision에 보낸다. Gemini는 이미지당 한 번 불린다.",
        changed: [["+", "Gemini 호출 (청크 1개)"]],
        focus: ["worker", "gemini"],
        frame: ["worker", "gemini", "f-img"],
        entities: mk(["l4", "l4", "l4", "l4"], "PROCESSING", "l7", () => [wire("f-img", w, gem, "l2", "프레임 JPEG", { lane: -1 })]),
        tiles: [
          { label: "video.status", value: "PROCESSING", tone: "l7" },
          { label: "모델 기본값", value: "gemini-3.1-flash-lite", tone: "l2" },
          { label: "동시 실행 상한", value: "4" },
        ],
      },
      {
        title: "enriched_text",
        body: "응답 JSON에서 caption, ocr, scene_tags를 꺼낸다. 원문과 세 값을 이어 enriched_text를 만들고 chunk 행에 저장한다.",
        changed: [["+", "enriched_text"], ["~", "청크 임베딩 상태: READY"]],
        focus: ["gemini", "worker", "chunks"],
        frame: ["gemini", "worker", "chunks", "f-vis"],
        entities: mk(["res", "l4", "l4", "l4"], "PROCESSING", "l7", () => [wire("f-vis", gem, w, "res", "caption · ocr · tags", { lane: 1 })]),
        tiles: [
          { label: "video.status", value: "PROCESSING", tone: "l7" },
          { label: "합성 텍스트", value: "원문 + 3개 값", tone: "res" },
          { label: "c0 보강", value: "COMPLETED", tone: "res" },
        ],
      },
      {
        title: "배치 임베딩",
        body: "배정기가 임베딩 READY 청크를 최대 16개씩 묶는다. Pipeline Worker가 그 묶음으로 임베딩 엔드포인트 POST /embed를 부른다.",
        changed: [["+", "EMBED_BATCH (최대 16개)"]],
        focus: ["worker", "emb"],
        frame: ["worker", "emb", "f-emb"],
        entities: mk(["res", "res", "res", "res"], "PROCESSING", "l7", () => [wire("f-emb", w, emb, "l7", "POST /embed · 배치")]),
        tiles: [
          { label: "video.status", value: "PROCESSING", tone: "l7" },
          { label: "배치 크기", value: "최대 16", tone: "l4" },
          { label: "워크로드 헤더", value: "video_preprocess" },
        ],
      },
      {
        title: "적재·READY",
        body: "Pipeline Worker가 벡터를 vector_index_entry에 넣는다. 영상의 모든 part와 청크 벡터가 끝났으면 run을 COMPLETED, 영상을 READY로 바꾼다.",
        key: "READY는 배치가 아니라 영상 단위로 정해진다. 마지막 청크 벡터가 들어갈 때다.",
        changed: [["+", "벡터 4개 (예시)"], ["~", "video: READY"]],
        focus: ["worker", "pg"],
        frame: ["worker", "pg", "f-vec", "st-video"],
        entities: mk(["l3", "l3", "l3", "l3"], "READY", "res", () => [wire("f-vec", w, pg, "l3", "INSERT 벡터")]),
        tiles: [
          { label: "video.status", value: "READY", tone: "res" },
          { label: "pipeline_run", value: "COMPLETED", tone: "res" },
        ],
      },
    ];
  },
};

export const videoIngest: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5, "6": scene6 },
  fallback: scene2,
};
