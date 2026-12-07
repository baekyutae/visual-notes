// biblio/pipeline-recovery — 파이프라인 재시도와 복구. 절마다 장면, 장면마다 단계.
// 근거 커밋 Biblio bdb2cde. 메시지 id, 오류 코드 같은 구체 값은 (예시)다.
// 한 레슨 = 한 세계. 구성요소는 WORLD에 고정 id·좌표로 한 번만 정의하고 모든 절·단계에 함께 넣는다.
import type { Block, Entity, LessonScenes, SceneDef, Shelf, Slot, Step, Tone } from "../types";
import { above, box, cellTop, ext, flow, go, host, pipe, queue, store, svc, tag, topOf, uv, wire } from "../kit";

const cells = (texts: string[], tone: (i: number) => Tone): Slot[] => texts.map((text, i) => ({ text, tone: tone(i) }));

// =========================================================================== WORLD
const W = {
  browser: host("browser", uv(-12, 6), "브라우저", { labelPos: "front" }),
  core: svc("core", uv(-8, 0), "Core API"),
  worker: svc("worker", uv(0, 2), "Pipeline Worker"),
  pg: store("pg", uv(5, 7), "PostgreSQL", { labelPos: "front" }),
  stt: ext("stt", uv(8, -3), "Google STT"),
  gcs: store("gcs", uv(11, 3), "GCS"),
};
const Q_AT = uv(-4, 7);
/** PGMQ 큐. 같은 id "q"에서 칸과 이름만 절마다 바꾼다. */
const Q = (slots: Slot[], label: string, cell = 1.2): Shelf => queue("q", Q_AT, slots, { cell, label });

type Over = Partial<Record<keyof typeof W, Partial<Block>>>;
/** 세계 전체. 모든 단계가 이것을 먼저 펼친다. over로 같은 id의 상태(emphasis 등)만 바꾼다. */
const world = (q: Shelf, over: Over = {}): Entity[] => {
  const b = (Object.keys(W) as (keyof typeof W)[]).map((k) => ({ ...W[k], ...over[k] }) as Block);
  const g = (k: keyof typeof W) => b.find((x) => x.id === W[k].id)!;
  return [
    ...b,
    q,
    pipe("p-br-core", g("browser"), g("core")),
    pipe("p-core-pg", g("core"), g("pg")),
    pipe("p-w-q", g("worker"), q),
    pipe("p-w-pg", g("worker"), g("pg")),
    pipe("p-w-stt", g("worker"), g("stt")),
    pipe("p-w-gcs", g("worker"), g("gcs")),
  ];
};
const B = (k: keyof typeof W, over: Partial<Block> = {}): Block => ({ ...W[k], ...over }) as Block;

// =========================================================================== 1절 작업 행 상태
const ST = (id: string, u: number, label: string, tone: Tone) => box(id, uv(u, 11.5), [1.6, 1.6, 0.6], tone, label);
const states = {
  cancel: ST("st-cancel", -9, "CANCELLED", "neutral"),
  ready: ST("st-ready", -5, "READY", "paper"),
  disp: ST("st-disp", -1, "DISPATCHED", "l4"),
  run: ST("st-run", 3, "RUNNING", "l7"),
  done: ST("st-done", 7, "COMPLETED", "res"),
  fail: ST("st-fail", 11, "FAILED", "bad"),
};
const s1Q = (filled: boolean) => Q(cells(["#101"], () => (filled ? "l4" : "paper")), "단계 큐");
const S1_STATES = Object.values(states);

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "작업 생성",
      body: "앞 단계가 다음 단계의 작업 행을 READY로 만든다. 예를 들어 정규화는 part를 올릴 때마다 part 행을 READY로 저장한다.",
      changed: [["+", "작업 행 (READY)"]],
      focus: ["st-ready", "pg"],
      frame: ["st-ready", "pg"],
      entities: [...world(s1Q(false)), ...S1_STATES],
      tiles: [
        { label: "행 상태", value: "READY" },
        { label: "큐의 메시지", value: "0건" },
      ],
    },
    {
      title: "배정",
      body: "배정기가 여유를 센 뒤 메시지를 발행하고 행을 DISPATCHED로 바꾼다. 발행한 메시지 id를 행에 적는다.",
      changed: [["~", "READY → DISPATCHED"], ["+", "message_id = 101 (예시)"]],
      focus: ["st-ready", "st-disp", "q"],
      frame: ["st-ready", "st-disp", "q", "f-disp", "f-pub"],
      entities: [
        ...world(s1Q(true)), ...S1_STATES,
        wire("f-disp", states.ready, states.disp, "l4", "배정기"),
        wire("f-pub", states.disp, s1Q(true), "l4", "발행"),
      ],
      tiles: [
        { label: "행 상태", value: "DISPATCHED", tone: "l4" },
        { label: "큐의 메시지", value: "1건", tone: "l4" },
        { label: "message_id", value: "101 (예시)" },
      ],
    },
    {
      title: "실행 시작",
      body: "워커가 메시지를 꺼내면 메시지 판정기가 행을 잠그고 검사한다. 통과하면 행을 RUNNING으로 바꾸고 처리기를 부른다.",
      changed: [["~", "DISPATCHED → RUNNING"]],
      focus: ["st-disp", "st-run", "worker"],
      frame: ["st-disp", "st-run", "worker", "f-run"],
      entities: [...world(s1Q(true)), ...S1_STATES, wire("f-run", states.disp, states.run, "l7", "판정기")],
      tiles: [
        { label: "행 상태", value: "RUNNING", tone: "l7" },
        { label: "큐의 메시지", value: "1건", tone: "l4" },
      ],
    },
    {
      title: "끝 상태",
      body: "처리기가 성공하면 COMPLETED, 실패를 기록하면 FAILED가 된다. 영상이 삭제 중이면 대기 중인 행이 CANCELLED가 된다.",
      key: "큐 메시지는 신호일 뿐이다. 실행해도 되는지는 행의 상태와 메시지 id가 정한다.",
      changed: [["+", "COMPLETED · FAILED · CANCELLED"]],
      focus: ["st-done", "st-fail", "st-cancel", "st-run"],
      frame: ["st-cancel", "st-run", "st-done", "st-fail", "f-done", "f-fail", "l-cancel"],
      entities: [
        ...world(s1Q(false)), ...S1_STATES,
        wire("f-done", states.run, states.done, "res", "완료"),
        wire("f-fail", states.run, states.fail, "bad", "실패 기록", { lane: 1 }),
        { kind: "link", id: "l-cancel", from: topOf(states.disp, 0.1), to: topOf(states.cancel, 0.1), style: "dashed", tone: "neutral", label: "삭제 중", route: "ortho", between: ["st-disp", "st-cancel"] },
      ],
      tiles: [
        { label: "성공", value: "COMPLETED", tone: "res" },
        { label: "실패", value: "FAILED", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 2절 재배달과 상한
const s2Q = (tone: Tone, text: string, label = "TRANSCRIBE_PART") => Q(cells([text], () => tone), label, 1.3);

const scene2: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "read", label: "배달 횟수 read_ct", min: 1, max: 3, step: 1 },
    {
      kind: "toggle",
      id: "kind",
      label: "예외 종류",
      options: [
        { value: "retry", label: "재시도 가능 (예: TIMEOUT)" },
        { value: "fatal", label: "재시도 불가 (예: INVALID_REQUEST)" },
      ],
    },
  ],
  defaults: { read: 1, kind: "retry" },
  steps: ({ read, kind }) => {
    const n = Number(read);
    const retryable = kind === "retry";
    const again = retryable && n < 3;
    const ctrl = ["read", "kind"];
    const down = { stt: { emphasis: "down" as const } };
    const steps: Step[] = [
      {
        title: "꺼내기",
        body: `Pipeline Worker가 part 메시지를 꺼낸다. 이번이 ${n}번째 배달이라 read_ct는 ${n}이다. PGMQ는 4200초 동안 이 메시지를 숨긴다.`,
        changed: [["~", `read_ct = ${n}`]],
        focus: ["q", "worker"],
        frame: ["q", "worker", "f-read"],
        controls: ctrl,
        entities: [...world(s2Q("l4", "msg")), wire("f-read", s2Q("l4", "msg"), W.worker, "l4", `read_ct = ${n}`)],
        tiles: [
          { label: "read_ct", value: `${n}` },
          { label: "가시성 타임아웃", value: "4200초" },
        ],
      },
      {
        title: "호출 실패",
        body: retryable
          ? "Google STT 호출이 재시도 가능한 오류로 끝난다. 어댑터 안의 재시도도 모두 실패했다."
          : "Google STT 호출이 재시도 불가 오류로 끝난다. 어댑터 오류의 retryable 값이 거짓이다.",
        changed: [["+", retryable ? "재시도 가능 예외" : "재시도 불가 예외"]],
        focus: ["worker", "stt"],
        frame: ["worker", "stt", "f-call"],
        controls: ctrl,
        entities: [...world(s2Q("l4", "msg"), down), wire("f-call", W.worker, B("stt"), "bad", retryable ? "TIMEOUT (예시)" : "INVALID_REQUEST (예시)", { fail: true })],
        tiles: [
          { label: "예외", value: retryable ? "재시도 가능" : "재시도 불가", tone: retryable ? "warn" : "bad" },
          { label: "read_ct", value: `${n}` },
        ],
      },
      again
        ? {
            title: "재배달",
            body: `재시도 가능하고 read_ct(${n})가 3 미만이다. 처리기가 예외를 다시 던져 메시지를 확인 처리하지 않는다. 4200초 뒤 PGMQ가 같은 메시지를 다시 배달한다.`,
            key: "확인 처리하지 않음이 곧 재시도다.",
            changed: [["~", "확인 처리 안 함"], ["+", `다음 배달 read_ct = ${n + 1}`]],
            focus: ["worker", "q", "pg"],
            frame: ["worker", "q", "pg", "f-back", "st-part"],
            controls: ctrl,
            entities: [...world(s2Q("warn", "msg"), down), wire("f-back", W.worker, s2Q("warn", "msg"), "warn", "4200초 뒤 재배달"), tag("st-part", above(W.pg, 0.9), "part: RUNNING", "l7")],
            tiles: [
              { label: "결과", value: "재배달", tone: "warn" },
              { label: "read_ct", value: `${n}` },
              { label: "다음 read_ct", value: `${n + 1}` },
            ],
          }
        : {
            title: "FAILED 기록",
            body: retryable
              ? "read_ct가 3에 이르렀다. 처리기가 part, run, 영상을 FAILED로 기록하고 failed_stage를 TRANSCRIBE_PART로 적는다. 워커는 메시지를 확인 처리한다."
              : "재시도 불가 오류라 read_ct와 관계없이 끝낸다. 처리기가 part, run, 영상을 FAILED로 기록한다. 워커는 메시지를 확인 처리한다.",
            key: "FAILED를 기록한 메시지는 확인 처리되어 큐에서 사라진다. 별도 실패 큐는 없다.",
            changed: [["~", "part · run · video: FAILED"], ["~", "메시지 확인 처리"]],
            focus: ["worker", "pg"],
            frame: ["worker", "pg", "f-fail", "st-part"],
            controls: ctrl,
            entities: [...world(s2Q("paper", ""), down), wire("f-fail", W.worker, W.pg, "bad", "FAILED 기록"), tag("st-part", above(W.pg, 0.9), "video: FAILED", "bad")],
            tiles: [
              { label: "결과", value: "FAILED", tone: "bad" },
              { label: "read_ct", value: `${n}` },
              { label: "failed_stage", value: "TRANSCRIBE_PART" },
            ],
          },
    ];
    return steps;
  },
};

// =========================================================================== 3절 복구 스캔과 판정기
const s3Q = (old: Tone, neu: Tone) => Q(cells(["#101", "#202"], (i) => (i ? neu : old)), "TRANSCRIBE_PART");
const s3Row = (text: string, tone: Tone) => tag("row", above(W.pg, 0.9), text, tone);

const scene3: SceneDef = {
  badge: "문제",
  steps: () => [
    {
      title: "멈춘 배정",
      body: "part 1 행이 DISPATCHED인 채 4200초가 지났다(예시). 메시지 #101은 실행되지 못했다. 행만 보면 실행 중인지 버려진 것인지 알 수 없다.",
      changed: [["~", "p1: DISPATCHED (4200초 경과)"]],
      focus: ["pg", "row"],
      frame: ["pg", "row"],
      entities: [...world(s3Q("paper", "paper")), s3Row("p1: DISPATCHED · msg 101", "warn")],
      tiles: [
        { label: "p1 상태", value: "DISPATCHED", tone: "warn" },
        { label: "경과", value: "4200초 이상" },
      ],
    },
    {
      title: "복구 스캔",
      body: "복구 스캔이 30초마다 돈다. 가시성 타임아웃보다 오래된 DISPATCHED 행을 READY로 되돌리고 메시지 id를 지운다.",
      changed: [["~", "p1: DISPATCHED → READY"], ["-", "message_id 101"]],
      focus: ["worker", "pg", "row"],
      frame: ["worker", "pg", "f-scan", "row"],
      entities: [...world(s3Q("paper", "paper")), wire("f-scan", W.worker, W.pg, "warn", "30초 복구 스캔"), s3Row("p1: READY · msg 없음", "paper")],
      tiles: [
        { label: "p1 상태", value: "READY" },
        { label: "스캔 간격", value: "30초" },
      ],
    },
    {
      title: "재배정",
      body: "복구 스캔이 이어서 배정기를 부른다. 배정기가 새 메시지 #202를 발행하고 행을 다시 DISPATCHED로 바꾼다.",
      changed: [["+", "메시지 #202 (예시)"], ["~", "p1: DISPATCHED · msg 202"]],
      focus: ["worker", "q", "pg", "row"],
      frame: ["worker", "q", "pg", "f-pub", "row"],
      entities: [
        ...world(s3Q("paper", "l4")),
        flow("f-pub", go(topOf(W.worker, 0.15), cellTop(s3Q("paper", "l4"), 1)), "l4", "발행 #202"),
        s3Row("p1: DISPATCHED · msg 202", "l4"),
      ],
      tiles: [
        { label: "p1 상태", value: "DISPATCHED", tone: "l4" },
        { label: "message_id", value: "202 (예시)" },
      ],
    },
    {
      title: "옛 메시지",
      body: "PGMQ가 옛 메시지 #101을 다시 배달한다. 판정기는 행의 메시지 id(202)와 다르므로 stale_message_id로 보고 실행 없이 확인 처리한다.",
      key: "멈춘 DISPATCHED는 복구 스캔이, 멈춘 RUNNING은 PGMQ 재배달이 되살린다.",
      changed: [["-", "#101 확인 처리 (실행 안 함)"]],
      focus: ["worker", "q", "pg", "judge", "row"],
      frame: ["worker", "q", "pg", "f-old", "judge", "row"],
      entities: [
        ...world(s3Q("bad", "l4")),
        flow("f-old", go(cellTop(s3Q("bad", "l4"), 0), topOf(W.worker, 0.15)), "bad", "#101", { fail: true }),
        tag("judge", above(W.worker, 0.9), "stale_message_id", "bad"),
        s3Row("p1: DISPATCHED · msg 202", "l4"),
      ],
      tiles: [
        { label: "#101", value: "버림", tone: "bad" },
        { label: "#202", value: "실행 대기", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 4절 실패 기록과 사용자 재시도
const s4Q = (filled: boolean) => Q(cells(["msg"], () => (filled ? "l4" : "paper")), "PREPROCESS_REQUEST", 1.1);
const s4Video = (text: string, tone: Tone) => tag("video", above(W.pg, 0.9), text, tone);

const scene4: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "실패 기록",
      body: "STT 실패가 확정되면 처리기가 part, run, 영상을 한 트랜잭션에서 FAILED로 바꾼다. 영상에는 failed_stage와 failure_code가 남는다.",
      changed: [["~", "video: FAILED"], ["~", "run #1: FAILED · 비활성"]],
      focus: ["worker", "pg", "video"],
      frame: ["worker", "pg", "f-fail", "video"],
      entities: [...world(s4Q(false), { stt: { emphasis: "down" } }), wire("f-fail", W.worker, W.pg, "bad", "FAILED 기록"), s4Video("video: FAILED", "bad")],
      tiles: [
        { label: "video.status", value: "FAILED", tone: "bad" },
        { label: "failed_stage", value: "TRANSCRIBE_PART", tone: "bad" },
        { label: "failure_code", value: "TIMEOUT (예시)" },
      ],
    },
    {
      title: "재시도 요청",
      body: "사용자가 재시도를 누른다. Core API는 영상이 FAILED인지 확인하고 PENDING으로 바꾼다. 실패 필드 3개도 지운다.",
      changed: [["~", "FAILED → PENDING"], ["-", "failed_stage · failure_code · failure_trace_id"]],
      focus: ["browser", "core", "pg", "video"],
      frame: ["browser", "core", "pg", "f-retry", "f-pend", "video"],
      entities: [
        ...world(s4Q(false)),
        wire("f-retry", W.browser, W.core, "req", "POST …/retry"),
        wire("f-pend", W.core, W.pg, "l7", "PENDING"),
        s4Video("video: PENDING", "neutral"),
      ],
      tiles: [
        { label: "video.status", value: "PENDING" },
        { label: "허용 조건", value: "FAILED일 때만" },
      ],
    },
    {
      title: "다시 발행",
      body: "Core API가 PREPROCESS_REQUEST를 발행하고 202를 돌려준다. 발행이 실패하면 이전 실패 정보로 되돌린다.",
      changed: [["+", "PREPROCESS_REQUEST"], ["~", "응답 202"]],
      focus: ["core", "q", "browser", "video"],
      frame: ["browser", "core", "q", "f-pub", "f-202", "video"],
      entities: [
        ...world(s4Q(true)),
        wire("f-pub", W.core, s4Q(true), "l4", "발행"),
        wire("f-202", W.core, W.browser, "res", "202", { lane: 1 }),
        s4Video("video: PENDING", "neutral"),
      ],
      tiles: [
        { label: "video.status", value: "PENDING" },
        { label: "응답", value: "202", tone: "res" },
        { label: "기존 산출물", value: "지우지 않음" },
      ],
    },
    {
      title: "새 run",
      body: "Pipeline Worker는 활성 run이 없음을 확인하고 새 pipeline_run #2를 만든다. 경로에 새 run id가 들어가므로 STT부터 다시 한다.",
      key: "사용자 재시도는 새 run이다. 다시 쓰는 것은 GCS의 외부 URL 원본뿐이다.",
      changed: [["+", "run #2 (예시)"], ["~", "video: PROCESSING"]],
      focus: ["worker", "pg", "q", "video"],
      frame: ["worker", "q", "pg", "f-take", "f-run", "video"],
      entities: [
        ...world(s4Q(false)),
        wire("f-take", s4Q(true), W.worker, "l4", "꺼냄"),
        wire("f-run", W.worker, W.pg, "l7", "새 run"),
        s4Video("video: PROCESSING", "l7"),
      ],
      tiles: [
        { label: "video.status", value: "PROCESSING", tone: "l7" },
        { label: "활성 run", value: "#2 (예시)", tone: "l7" },
        { label: "run #1", value: "FAILED · 비활성" },
      ],
    },
  ],
};

// =========================================================================== 5절 삭제와 연쇄 정리
const s5Q = (tone: Tone) => Q(cells(["msg"], () => tone), "DELETE_REQUEST", 1.1);
const s5Video = (text: string, tone: Tone) => tag("video", above(W.pg, 0.9), text, tone);

const scene5: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "running",
      label: "RUNNING 작업",
      options: [
        { value: "none", label: "없음" },
        { value: "some", label: "있음 (STT 실행 중)" },
      ],
    },
  ],
  defaults: { running: "none" },
  steps: ({ running }) => {
    const busy = running === "some";
    const ctrl = ["running"];
    const first: Step[] = [
      {
        title: "표시·발행",
        body: "Core API가 영상을 DELETING으로 바꾸고 DELETE_REQUEST를 발행한다. 응답은 202다. 이때부터 판정기와 배정기가 이 영상의 작업을 거른다.",
        changed: [["~", "video: DELETING"], ["+", "DELETE_REQUEST"]],
        focus: ["core", "q", "pg", "video"],
        frame: ["core", "q", "pg", "f-mark", "f-pub", "video"],
        controls: ctrl,
        entities: [
          ...world(s5Q("l4")),
          wire("f-mark", W.core, W.pg, "l7", "DELETING"),
          wire("f-pub", W.core, s5Q("l4"), "l4", "발행"),
          s5Video("video: DELETING", "warn"),
        ],
        tiles: [
          { label: "video.status", value: "DELETING", tone: "warn" },
          { label: "응답", value: "202", tone: "res" },
        ],
      },
      {
        title: "대기 작업 취소",
        body: "삭제 처리기가 메시지를 꺼낸다. 이 영상의 READY·DISPATCHED 작업을 CANCELLED로 바꾼다.",
        changed: [["~", "READY · DISPATCHED → CANCELLED"]],
        focus: ["q", "worker", "pg", "video"],
        frame: ["q", "worker", "pg", "f-take", "f-cancel", "video"],
        controls: ctrl,
        entities: [
          ...world(s5Q("l4")),
          wire("f-take", s5Q("l4"), W.worker, "l4", "꺼냄"),
          wire("f-cancel", W.worker, W.pg, "l7", "CANCELLED"),
          s5Video("video: DELETING", "warn"),
        ],
        tiles: [
          { label: "video.status", value: "DELETING", tone: "warn" },
          { label: "대기 작업", value: "CANCELLED" },
          { label: "RUNNING 작업", value: busy ? "1개 (예시)" : "없음", tone: busy ? "warn" : undefined },
        ],
      },
    ];
    if (busy) {
      return [
        ...first,
        {
          title: "삭제 미룸",
          body: "RUNNING 작업이 남아 있어 삭제 처리기가 DeletionDeferred를 던진다. 메시지를 확인 처리하지 않으므로 300초 뒤 다시 배달된다.",
          changed: [["~", "확인 처리 안 함"], ["+", "300초 뒤 재배달"]],
          focus: ["worker", "q", "wait"],
          frame: ["worker", "q", "f-defer", "wait"],
          controls: ctrl,
          entities: [
            ...world(s5Q("warn")),
            wire("f-defer", W.worker, s5Q("warn"), "warn", "DeletionDeferred"),
            tag("wait", above(W.worker, 0.9), "STT 실행 중", "l7"),
            s5Video("video: DELETING", "warn"),
          ],
          tiles: [
            { label: "결과", value: "미룸", tone: "warn" },
            { label: "RUNNING 작업", value: "1개 (예시)", tone: "warn" },
            { label: "다시 시도", value: "300초 뒤" },
          ],
        },
        {
          title: "끝나면 진행",
          body: "실행 중이던 STT는 완료 처리 때 DELETING을 보고 결과 JSON과 오디오 part를 지운다. 다음 배달에서 RUNNING이 없으면 삭제가 진행된다.",
          key: "삭제는 실행 중인 작업을 강제로 끊지 않는다. 끝날 때까지 메시지를 미룬다.",
          changed: [["-", "RUNNING 작업"], ["~", "다음 배달에서 삭제 진행"]],
          focus: ["q", "worker"],
          frame: ["q", "worker", "f-again"],
          controls: ctrl,
          entities: [
            ...world(s5Q("l4")),
            wire("f-again", s5Q("l4"), W.worker, "l4", "재배달"),
            s5Video("video: DELETING", "warn"),
          ],
          tiles: [
            { label: "결과", value: "재배달", tone: "l4" },
            { label: "RUNNING 작업", value: "0" },
            { label: "다음", value: "GCS → DB 삭제" },
          ],
        },
      ];
    }
    return [
      ...first,
      {
        title: "GCS 먼저",
        body: "삭제 처리기가 지울 경로를 모은다. 원본, 자산, artifacts/{video_id}/pipeline-runs/ 아래 모든 객체다. 그 객체들을 GCS에서 먼저 지운다.",
        changed: [["-", "GCS 원본 · part · 프레임 · 결과 JSON"]],
        focus: ["worker", "gcs"],
        frame: ["worker", "gcs", "f-gcs"],
        controls: ctrl,
        entities: [...world(s5Q("l4")), wire("f-gcs", W.worker, W.gcs, "l3", "객체 삭제"), s5Video("video: DELETING", "warn")],
        tiles: [
          { label: "지운 곳", value: "GCS", tone: "l3" },
          { label: "이전 run 산출물", value: "함께 삭제" },
        ],
      },
      {
        title: "DB 나중",
        body: "그다음 벡터·청크·대본·자산 행을 지우고 마지막으로 영상 행을 지운다. 메시지를 확인 처리하면 삭제가 끝난다.",
        key: "삭제 순서는 표시 → 대기 작업 취소 → 실행 중 작업 대기 → GCS → DB다.",
        changed: [["-", "vector_index_entry · chunk · transcript_segment · asset"], ["-", "video 행"]],
        focus: ["worker", "pg", "video"],
        frame: ["worker", "pg", "f-db", "video"],
        controls: ctrl,
        entities: [...world(s5Q("paper")), wire("f-db", W.worker, W.pg, "l3", "행 삭제"), s5Video("video: 삭제됨", "neutral")],
        tiles: [
          { label: "video 행", value: "삭제됨" },
          { label: "메시지", value: "확인 처리" },
        ],
      },
    ];
  },
};

export const pipelineRecovery: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5 },
  fallback: scene2,
};
