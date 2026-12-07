// biblio/video-ingest — 영상 등록과 처리 파이프라인. 절마다 장면, 장면마다 단계.
// 예시 영상: 32분 강의 영상, 로컬 .mp4 파일 (예시). 근거 커밋 Biblio bdb2cde.
// 좌표는 화면 기준 (u: 오른쪽, v: 앞쪽)으로 잡고 P()로 월드 좌표로 바꾼다.
import type { Block, Entity, LessonScenes, P2, P3, SceneDef, Slot, Step, Tone } from "../types";
import { above, flow, host, queue, store, svc, ext, tag, topOf } from "../kit";

/** 화면 기준 좌표 (u: 오른쪽, v: 앞쪽) → 월드 좌표 */
const P = (u: number, v: number): P2 => [(u + v) / 2, (v - u) / 2];
/** 두 블록 윗면 사이를 살짝 띄운 경로 */
const arc = (a: Block, b: Block, lift = 0.9): P3[] => {
  const s = topOf(a, 0.15);
  const e = topOf(b, 0.15);
  return [s, [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2, Math.max(s[2], e[2]) + lift], e];
};
/** 두 점 사이를 가운데에서 들어 올린 경로 */
const go = (s0: P3, e: P3, lift = 0.9): P3[] => [s0, [(s0[0] + e[0]) / 2, (s0[1] + e[1]) / 2, Math.max(s0[2], e[2]) + lift], e];
/** 선반 칸 하나의 윗면 가운데 */
const cellTop = (at: P2, i: number, cell: number): P3 => [at[0] + cell * i + cell / 2, at[1] + cell / 2, 0.45];
const cells = (texts: string[], tone: Tone | ((i: number) => Tone)): Slot[] =>
  texts.map((text, i) => ({ text, tone: typeof tone === "function" ? tone(i) : tone }));

// =========================================================================== 1절 등록 두 경로
const s1 = {
  br: host("browser", P(-6, 3), "브라우저", { labelPos: "front" }),
  core: svc("core", P(0, 3), "Core API"),
  pg: store("pg", P(6, 3), "PostgreSQL", { labelPos: "front" }),
  gcs: store("gcs", P(-3, -3), "GCS"),
  yt: ext("yt", P(-9.5, -2.5), "YouTube"),
};
const S1_Q_AT = P(4, 8.5);
const s1Queue = (filled: boolean) =>
  queue("q-pre", S1_Q_AT, cells(["msg", "", ""], (i) => (filled && i === 0 ? "l4" : "paper")), { cell: 1.0, label: "PREPROCESS_REQUEST" });
const s1Status = (text: string, tone: Tone) => tag("st-video", above(s1.pg, 0.9), `video: ${text}`, tone);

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
    const { br, core, pg, gcs, yt } = s1;
    const isUrl = path === "url";
    const base = (filled: boolean, extra: Entity[]): Entity[] => [br, core, pg, gcs, s1Queue(filled), ...(isUrl ? [yt] : []), ...extra];
    const reg: Step = {
      title: "등록 요청",
      body: isUrl
        ? "브라우저가 YouTube 주소로 등록을 요청한다. Core API는 소유를 확인하고 video 행을 PENDING으로 저장한다."
        : "브라우저가 32분 강의 영상(예시)의 등록을 요청한다. Core API는 소유를 확인하고 video 행을 PENDING으로 저장한다.",
      changed: [["+", "video 행 (PENDING)"]],
      focus: ["browser", "core", "pg"],
      controls: ["path"],
      entities: base(false, [
        flow("f-reg", arc(br, core), "req", isUrl ? "POST /videos (URL)" : "POST /videos"),
        flow("f-ins", arc(core, pg, 0.6), "l7", "INSERT video"),
        s1Status("PENDING", "neutral"),
      ]),
      tiles: [
        { label: "video.status", value: "PENDING" },
        { label: "입력", value: isUrl ? "EXTERNAL_URL" : "LOCAL_FILE" },
      ],
    };
    if (isUrl) {
      return [
        reg,
        {
          title: "바로 발행",
          body: "외부 URL이면 Core API가 행을 저장한 직후 PREPROCESS_REQUEST를 발행한다. 응답은 202다.",
          key: "외부 URL은 완료 신호가 없다. 발행이 등록과 함께 끝난다.",
          changed: [["+", "PREPROCESS_REQUEST 1건"], ["~", "응답 202"]],
          focus: ["core", "q-pre"],
          controls: ["path"],
          entities: base(true, [
            flow("f-pub", go(topOf(core, 0.15), cellTop(S1_Q_AT, 0, 1.0)), "l4", "발행"),
            s1Status("PENDING", "neutral"),
          ]),
          tiles: [
            { label: "video.status", value: "PENDING" },
            { label: "응답", value: "202", tone: "res" },
          ],
        },
        {
          title: "원본은 나중에",
          body: "아직 GCS에 원본이 없다. 2절에서 Pipeline Worker가 YouTube에서 내려받아 GCS에 올린다.",
          changed: [["~", "원본 확보는 Pipeline Worker 몫"]],
          focus: ["gcs", "yt"],
          controls: ["path"],
          entities: base(true, [
            { kind: "link", id: "l-yt", from: topOf(yt, 0.1), to: topOf(gcs, 0.1), style: "dashed", tone: "l2", label: "2절: Worker가 다운로드" },
            tag("gcs-empty", above(gcs, 0.9), "원본 없음", "warn"),
            s1Status("PENDING", "neutral"),
          ]),
          tiles: [
            { label: "video.status", value: "PENDING" },
            { label: "원본 위치", value: "아직 없음", tone: "warn" },
          ],
        },
      ];
    }
    return [
      reg,
      {
        title: "서명 URL",
        body: "로컬 파일이면 Core API가 업로드용 서명 URL을 만들어 201로 돌려준다. URL은 30분 동안 유효하고 크기 범위는 0~500MB로 서명된다.",
        changed: [["+", "서명 URL (PUT, 30분)"], ["~", "응답 201"]],
        focus: ["core", "browser"],
        controls: ["path"],
        entities: base(false, [flow("f-url", arc(core, br), "res", "201 · 서명 URL"), s1Status("PENDING", "neutral")]),
        tiles: [
          { label: "video.status", value: "PENDING" },
          { label: "응답", value: "201", tone: "res" },
        ],
      },
      {
        title: "직접 업로드",
        body: "브라우저가 서명 URL로 GCS에 원본을 직접 올린다. 영상 바이트는 Core API를 거치지 않는다.",
        changed: [["+", "GCS 원본 객체"]],
        focus: ["browser", "gcs"],
        controls: ["path"],
        entities: base(false, [flow("f-put", arc(br, gcs), "req", "PUT 원본"), s1Status("PENDING", "neutral")]),
        tiles: [
          { label: "video.status", value: "PENDING" },
          { label: "원본 위치", value: "GCS", tone: "l3" },
        ],
      },
      {
        title: "완료 → 발행",
        body: "브라우저가 완료 신호를 보내면 Core API가 객체 크기를 확인하고 UPLOADED로 바꾼다. 그다음 PREPROCESS_REQUEST를 발행하고 202를 돌려준다.",
        key: "Core API는 영상을 처리하지 않는다. 행 하나를 저장하고 메시지 하나를 발행한다.",
        changed: [["~", "PENDING → UPLOADED"], ["+", "PREPROCESS_REQUEST 1건"]],
        focus: ["core", "q-pre"],
        controls: ["path"],
        entities: base(true, [
          flow("f-done", arc(br, core), "req", "POST …/complete"),
          flow("f-pub", go(topOf(core, 0.15), cellTop(S1_Q_AT, 0, 1.0)), "l4", "발행"),
          s1Status("UPLOADED", "l7"),
        ]),
        tiles: [
          { label: "video.status", value: "UPLOADED", tone: "l7" },
          { label: "응답", value: "202", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 2절 파이프라인 시작
const s2 = {
  w: svc("worker", P(0, 3), "Pipeline Worker"),
  gcs: store("gcs", P(-5, 7.5), "GCS", { labelPos: "front" }),
  pg: store("pg", P(6, 3), "PostgreSQL", { labelPos: "front" }),
};
const S2_PRE_AT = P(-8, 0);
const S2_NORM_AT = P(5, -3);
const s2Pre = (n: number) => queue("q-pre", S2_PRE_AT, cells(["msg"], n ? "l4" : "paper"), { cell: 1.0, label: "PREPROCESS_REQUEST" });
const s2Norm = (n: number) => queue("q-norm", S2_NORM_AT, cells(["msg"], n ? "l4" : "paper"), { cell: 1.0, label: "NORMALIZE_VIDEO" });
const s2Run = (text: string, tone: Tone) => tag("st-run", above(s2.pg, 0.9), text, tone);

const scene2: SceneDef = {
  badge: "과정",
  steps: () => {
    const { w, gcs, pg } = s2;
    const base = (pre: number, norm: number, extra: Entity[]): Entity[] => [w, gcs, pg, s2Pre(pre), s2Norm(norm), ...extra];
    return [
      {
        title: "메시지 수신",
        body: "Pipeline Worker가 PREPROCESS_REQUEST 큐에서 메시지 하나를 꺼낸다. 메시지에는 영상 id만 있다.",
        changed: [["+", "PREPROCESS_REQUEST 소비"]],
        focus: ["q-pre", "worker"],
        entities: base(1, 0, [flow("f-read", go(cellTop(S2_PRE_AT, 0, 1.0), topOf(w, 0.15)), "l4", "video_ids")]),
        tiles: [{ label: "소비 루프", value: "PREPROCESS 1개" }],
      },
      {
        title: "원본 확인",
        body: "외부 URL이고 GCS에 원본이 없으면 Pipeline Worker가 yt-dlp로 내려받아 올린다. 예시 영상은 로컬 파일이라 이미 GCS에 있다.",
        changed: [["~", "원본 확보 (예시: 건너뜀)"]],
        focus: ["worker", "gcs"],
        entities: base(0, 0, [flow("f-src", arc(w, gcs), "l7", "원본 있음?"), tag("gcs-ok", above(gcs, 0.9), "원본 있음", "l3")]),
        tiles: [
          { label: "입력", value: "LOCAL_FILE" },
          { label: "다운로드", value: "건너뜀" },
        ],
      },
      {
        title: "run 생성",
        body: "start_pipeline_run이 영상 행을 잠그고 활성 run을 찾는다. 없으므로 영상을 PROCESSING으로 바꾸고 새 pipeline_run을 만든다.",
        changed: [["~", "video: PROCESSING"], ["+", "pipeline_run (정규화 READY)"]],
        focus: ["worker", "pg"],
        entities: base(0, 0, [flow("f-run", arc(w, pg), "l7", "pipeline_run"), s2Run("video: PROCESSING", "l7")]),
        tiles: [
          { label: "video.status", value: "PROCESSING", tone: "l7" },
          { label: "정규화 작업", value: "READY" },
        ],
      },
      {
        title: "정규화 배정",
        body: "배정기가 단계 잠금을 잡고 여유를 센 뒤 NORMALIZE_VIDEO를 발행한다. 같은 트랜잭션에서 작업을 DISPATCHED로 기록한다.",
        key: "발행과 DISPATCHED 기록은 한 DB 트랜잭션이다. PGMQ가 같은 PostgreSQL 안에 있다.",
        changed: [["+", "NORMALIZE_VIDEO 1건"], ["~", "정규화 작업: DISPATCHED"]],
        focus: ["worker", "q-norm", "pg"],
        entities: base(0, 1, [
          flow("f-norm", go(topOf(w, 0.15), cellTop(S2_NORM_AT, 0, 1.0)), "l4", "발행"),
          s2Run("normalization: DISPATCHED", "l4"),
        ]),
        tiles: [
          { label: "정규화 작업", value: "DISPATCHED", tone: "l4" },
          { label: "정규화 상한", value: "1" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절 정규화
const s3 = {
  gcs: store("gcs", P(-6, 3), "GCS 원본", { labelPos: "front" }),
  w: svc("worker", P(0, 3), "Pipeline Worker"),
};
const S3_PART_AT = P(1.5, 8.5);
const S3_STT_AT = P(5, -3);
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
const s3Parts = (n: number, made: number) =>
  queue("parts", S3_PART_AT, cells(Array.from({ length: n }, (_, i) => `p${i}`), (i) => (i < made ? "l3" : "paper")), { cell: 1.1, label: "audio part (FLAC)" });
const s3Stt = (made: number) =>
  queue("q-stt", S3_STT_AT, cells(["p0", "p1", "p2"], (i) => (i < made ? "l4" : "paper")), { cell: 1.0, label: "TRANSCRIBE_PART" });

const scene3: SceneDef = {
  badge: "실험",
  controls: [{ kind: "range", id: "min", label: "영상 길이", min: 10, max: 60, step: 1, unit: "분" }],
  defaults: { min: 32 },
  steps: ({ min }) => {
    const m = Number(min);
    const parts = planParts(m);
    const frames = frameCount(m);
    const { gcs, w } = s3;
    const last = parts[parts.length - 1];
    const sttN = Math.min(parts.length, 3);
    const base = (made: number, stt: number, extra: Entity[]): Entity[] => [gcs, w, s3Parts(parts.length, made), s3Stt(stt), ...extra];
    return [
      {
        title: "길이 측정",
        body: "Pipeline Worker가 원본 읽기용 서명 URL을 만든다. ffprobe가 그 URL로 영상 길이를 잰다. 원본 전체를 내려받지 않는다.",
        changed: [["+", "서명 URL (8100초)"], ["+", `길이 ${m}분`]],
        focus: ["gcs", "worker"],
        controls: ["min"],
        entities: base(0, 0, [flow("f-probe", arc(gcs, w), "l3", "서명 URL · Range")]),
        tiles: [
          { label: "영상 길이", value: `${m}분` },
          { label: "입력", value: "서명 URL" },
        ],
      },
      {
        title: "part 계획",
        body: `part는 15분 단위이고 둘째 part부터 5초 앞에서 시작한다. ${m}분 영상은 part ${parts.length}개다. 마지막 part는 ${fmt(last[0])}–${fmt(last[1])}이다.`,
        changed: [["+", `part ${parts.length}개 계획`]],
        focus: ["parts", "worker"],
        controls: ["min"],
        entities: base(0, 0, [tag("plan", above(w, 0.9), `part ${parts.length}개 · 프레임 ${frames}개`, "l7")]),
        tiles: [
          { label: "part 수", value: `${parts.length}` },
          { label: "마지막 part", value: `${fmt(last[0])}–${fmt(last[1])}` },
          { label: "프레임 후보", value: `${frames}개` },
        ],
      },
      {
        title: "part마다 배정",
        body: "ffmpeg가 part 하나를 FLAC으로 만들면 Pipeline Worker가 GCS에 올린다. 같은 트랜잭션에서 그 part의 TRANSCRIBE_PART를 바로 배정한다.",
        key: "part는 만들어지는 즉시 STT 큐로 간다. 마지막 part를 기다리지 않는다.",
        changed: [["+", "part FLAC 업로드"], ["+", "TRANSCRIBE_PART 배정"]],
        focus: ["worker", "parts", "q-stt"],
        controls: ["min"],
        entities: base(parts.length, sttN, [
          flow("f-part", go(topOf(w, 0.15), cellTop(S3_PART_AT, 0, 1.1)), "l3", "FLAC 업로드"),
          flow("f-stt", go(topOf(w, 0.15), cellTop(S3_STT_AT, 0, 1.0)), "l4", "배정"),
        ]),
        tiles: [
          { label: "올린 part", value: `${parts.length}개`, tone: "l3" },
          { label: "STT 배정", value: "part마다 즉시", tone: "l4" },
        ],
      },
      {
        title: "프레임·완료",
        body: `part를 다 만든 뒤 60초 간격 프레임 후보 ${frames}개를 만들어 올린다. 그다음 정규화를 COMPLETED로 기록하고 조립을 한 번 부른다.`,
        changed: [["+", `프레임 후보 ${frames}개`], ["~", "정규화: COMPLETED"]],
        focus: ["worker", "gcs"],
        controls: ["min"],
        entities: base(parts.length, sttN, [
          flow("f-frame", arc(w, gcs), "l3", `JPEG ${frames}개`),
          tag("norm-done", above(gcs, 0.9), "정규화 COMPLETED", "l4"),
        ]),
        tiles: [
          { label: "프레임 후보", value: `${frames}개`, tone: "l3" },
          { label: "정규화", value: "COMPLETED", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절 병렬 STT
const s4 = {
  w: svc("worker", P(0, 3), "Pipeline Worker"),
  stt: ext("stt", P(5.5, -3), "Google STT"),
  gcs: store("gcs", P(6.5, 4), "GCS", { labelPos: "front" }),
  pg: store("pg", P(-5, 8), "PostgreSQL", { labelPos: "front" }),
};
const S4_Q_AT = P(-8.5, 0);
const S4_FAIR_AT = P(1, 8.5);
const s4Q = (tones: Tone[]) => queue("q-stt", S4_Q_AT, cells(["p0", "p1", "p2"], (i) => tones[i]), { cell: 1.0, label: "TRANSCRIBE_PART" });

const scene4: SceneDef = {
  badge: "과정",
  steps: () => {
    const { w, stt, gcs, pg } = s4;
    const base = (tones: Tone[], extra: Entity[]): Entity[] => [w, stt, gcs, pg, s4Q(tones), ...extra];
    return [
      {
        title: "동시 실행",
        body: "part 3개가 모두 배정되어 동시에 실행된다. 배정기는 DB의 DISPATCHED·RUNNING part 수가 상한 8을 넘지 않게 센다.",
        changed: [["~", "p0·p1·p2: RUNNING"]],
        focus: ["q-stt", "worker"],
        entities: base(["l4", "l4", "l4"], [flow("f-take", go(cellTop(S4_Q_AT, 1, 1.0), topOf(w, 0.15)), "l4", "part 3개")]),
        tiles: [
          { label: "실행 중", value: "3 / 8", tone: "l4" },
          { label: "상한 설정", value: "STT_PART_CONCURRENCY" },
        ],
      },
      {
        title: "STT 호출",
        body: "Pipeline Worker가 part마다 Google STT BatchRecognize를 부른다. 언어는 ko-KR이고 단어별 타임스탬프를 받는다.",
        changed: [["+", "BatchRecognize (part 1개)"]],
        focus: ["worker", "stt"],
        entities: base(["l4", "l4", "l4"], [flow("f-stt", arc(w, stt), "l2", "FLAC → 단어·시각")]),
        tiles: [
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
        entities: base(["l4", "res", "l4"], [
          flow("f-json", arc(w, gcs), "l3", "part-001.json"),
          flow("f-ref", arc(w, pg), "l7", "result_ref"),
        ]),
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
        entities: base(["l4", "res", "l4"], [
          queue("fair", S4_FAIR_AT, cells(["A0", "B0", "A1", "B1"], (i) => (i % 2 ? "l7" : "l4")), { cell: 1.1, label: "배정 순서 (예시)" }),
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
const s5 = {
  w: svc("worker", P(0, 3), "조립기 (Worker)"),
  pg: store("pg", P(6.5, 3), "pipeline_run", { labelPos: "front" }),
};
const S5_PART_AT = P(-9, 0);
const S5_CHUNK_AT = P(0, 8.5);
const s5Parts = (tones: Tone[]) => queue("parts", S5_PART_AT, cells(["p0", "p1", "p2"], (i) => tones[i]), { cell: 1.1, label: "part STT 결과" });
const s5Chunks = (texts: string[], tones: Tone[]) => queue("chunks", S5_CHUNK_AT, cells(texts, (i) => tones[i]), { cell: 1.1, label: "chunk_work (예시)" });
const s5Cursor = (n: number, tone: Tone) => tag("cursor", above(s5.pg, 0.9), `next_part_index = ${n}`, tone);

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
    const { w, pg } = s5;
    const p1First = first === "p1";
    const none: Tone = "paper";
    const done: Tone = "res";
    const used: Tone = "l3";
    const base = (parts: Tone[], chunks: [string[], Tone[]], extra: Entity[]): Entity[] => [w, pg, s5Parts(parts), s5Chunks(chunks[0], chunks[1]), ...extra];
    const noChunks: [string[], Tone[]] = [["", "", "", ""], [none, none, none, none]];
    const waiting: [string[], Tone[]] = [["c0", "c1", "", ""], ["warn", "warn", none, none]];
    return [
      {
        title: "겹침 경계",
        body: "part 0은 15:00에 끝나고 part 1은 14:55에 시작한다. 조립기는 겹침 가운데인 14:57.5를 경계로 단어를 한쪽 part에만 남긴다.",
        changed: [["+", "소유 경계 14:57.5"]],
        focus: ["parts"],
        controls: ["first"],
        entities: base([none, none, none], noChunks, [tag("edge", [S5_PART_AT[0] + 1.1, S5_PART_AT[1] + 0.55, 1.6], "경계 14:57.5", "warn")]),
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
            controls: ["first"],
            entities: base([none, done, none], noChunks, [
              flow("f-try", go(cellTop(S5_PART_AT, 1, 1.1), topOf(w, 0.15)), "warn", "p1 완료"),
              s5Cursor(0, "warn"),
            ]),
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
            controls: ["first"],
            entities: base([used, none, none], [["c0", "", "", ""], ["warn", none, none, none]], [
              flow("f-asm", go(cellTop(S5_PART_AT, 0, 1.1), topOf(w, 0.15)), "l7", "p0 조립"),
              s5Cursor(1, "l7"),
            ]),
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
        controls: ["first"],
        entities: base([used, used, none], waiting, [
          flow("f-chunk", go(topOf(w, 0.15), cellTop(S5_CHUNK_AT, 1, 1.1)), "l7", "청크 확정"),
          s5Cursor(2, "l7"),
        ]),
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
        entities: base([used, used, used], [["c0", "c1", "c2", "c3"], ["l4", "l4", "l4", "l4"]], [
          flow("f-flush", go(topOf(w, 0.15), cellTop(S5_CHUNK_AT, 2, 1.1)), "l4", "READY + frame_ref"),
          s5Cursor(3, "l4"),
        ]),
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
const s6 = {
  w: svc("worker", P(0, 3), "Pipeline Worker"),
  gem: ext("gemini", P(-4.5, -4), "Gemini Vision"),
  emb: svc("emb", P(6, -1.5), "임베딩 엔드포인트"),
  pg: store("pg", P(2.5, 9), "vector_index_entry", { labelPos: "front" }),
};
const S6_CHUNK_AT = P(-10, 2.5);
const s6Chunks = (tones: Tone[]) => queue("chunks", S6_CHUNK_AT, cells(["c0", "c1", "c2", "c3"], (i) => tones[i]), { cell: 1.1, label: "chunk_work (예시)" });

const scene6: SceneDef = {
  badge: "과정",
  steps: () => {
    const { w, gem, emb, pg } = s6;
    const base = (tones: Tone[], extra: Entity[]): Entity[] => [w, gem, emb, pg, s6Chunks(tones), ...extra];
    return [
      {
        title: "화면 보강",
        body: "ENRICH_CHUNK가 청크의 프레임 후보 JPEG를 Gemini Vision에 보낸다. Gemini는 이미지당 한 번 불린다.",
        changed: [["+", "Gemini 호출 (청크 1개)"]],
        focus: ["worker", "gemini"],
        entities: base(["l4", "l4", "l4", "l4"], [flow("f-img", arc(w, gem), "l2", "프레임 JPEG")]),
        tiles: [
          { label: "모델 기본값", value: "gemini-3.1-flash-lite", tone: "l2" },
          { label: "동시 실행 상한", value: "4" },
        ],
      },
      {
        title: "enriched_text",
        body: "응답 JSON에서 caption, ocr, scene_tags를 꺼낸다. 원문과 세 값을 이어 enriched_text를 만들고 chunk 행에 저장한다.",
        changed: [["+", "enriched_text"], ["~", "청크 임베딩 상태: READY"]],
        focus: ["gemini", "worker", "chunks"],
        entities: base(["res", "l4", "l4", "l4"], [flow("f-vis", arc(gem, w), "res", "caption · ocr · tags")]),
        tiles: [
          { label: "합성 텍스트", value: "원문 + 3개 값", tone: "res" },
          { label: "c0 보강", value: "COMPLETED", tone: "res" },
        ],
      },
      {
        title: "배치 임베딩",
        body: "배정기가 임베딩 READY 청크를 최대 16개씩 묶는다. Pipeline Worker가 그 묶음으로 임베딩 엔드포인트 POST /embed를 부른다.",
        changed: [["+", "EMBED_BATCH (최대 16개)"]],
        focus: ["worker", "emb"],
        entities: base(["res", "res", "res", "res"], [flow("f-emb", arc(w, emb), "l7", "POST /embed · 배치")]),
        tiles: [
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
        entities: base(["l3", "l3", "l3", "l3"], [
          flow("f-vec", arc(w, pg), "l3", "INSERT 벡터"),
          tag("ready", above(pg, 0.9), "video: READY", "res"),
        ]),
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
