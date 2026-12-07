// biblio/pipeline-recovery — 파이프라인 재시도와 복구. 절마다 장면, 장면마다 단계.
// 근거 커밋 Biblio bdb2cde. 메시지 id, 오류 코드 같은 구체 값은 (예시)다.
// 좌표는 화면 기준 (u: 오른쪽, v: 앞쪽)으로 잡고 P()로 월드 좌표로 바꾼다.
import type { Block, Entity, LessonScenes, P2, P3, SceneDef, Slot, Step, Tone } from "../types";
import { above, box, ext, flow, host, queue, store, svc, tag, topOf } from "../kit";

const P = (u: number, v: number): P2 => [(u + v) / 2, (v - u) / 2];
/** 두 점 사이를 가운데에서 들어 올린 경로 */
const go = (a: P3, b: P3, lift = 0.9): P3[] => [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(a[2], b[2]) + lift], b];
const arc = (a: Block, b: Block, lift = 0.9): P3[] => go(topOf(a, 0.15), topOf(b, 0.15), lift);
const cellTop = (at: P2, i: number, cell: number): P3 => [at[0] + cell * i + cell / 2, at[1] + cell / 2, 0.45];
const cells = (texts: string[], tone: (i: number) => Tone): Slot[] => texts.map((text, i) => ({ text, tone: tone(i) }));

// =========================================================================== 1절 작업 행 상태
const ST = (id: string, u: number, v: number, label: string, tone: Tone) => box(id, P(u, v), [1.6, 1.6, 0.6], tone, label);
const states = {
  ready: ST("st-ready", -7.5, 3, "READY", "paper"),
  disp: ST("st-disp", -2.5, 3, "DISPATCHED", "l4"),
  run: ST("st-run", 2.5, 3, "RUNNING", "l7"),
  done: ST("st-done", 7.5, 3, "COMPLETED", "res"),
  fail: ST("st-fail", 5, 8.5, "FAILED", "bad"),
  cancel: ST("st-cancel", -5, 8.5, "CANCELLED", "neutral"),
};
const S1_Q_AT = P(-3, -3);
const s1Queue = (filled: boolean) => queue("q-msg", S1_Q_AT, cells(["#101"], () => (filled ? "l4" : "paper")), { cell: 1.2, label: "단계 큐" });
const dimAll = (keep: string[]): Entity[] =>
  Object.values(states).map((b) => (keep.includes(b.id) ? b : { ...b, emphasis: "dim" as const }));

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "작업 생성",
      body: "앞 단계가 다음 단계의 작업 행을 READY로 만든다. 예를 들어 정규화는 part를 올릴 때마다 part 행을 READY로 저장한다.",
      changed: [["+", "작업 행 (READY)"]],
      focus: ["st-ready"],
      entities: [...dimAll(["st-ready"]), s1Queue(false)],
      tiles: [{ label: "행 상태", value: "READY" }],
    },
    {
      title: "배정",
      body: "배정기가 여유를 센 뒤 메시지를 발행하고 행을 DISPATCHED로 바꾼다. 발행한 메시지 id를 행에 적는다.",
      changed: [["~", "READY → DISPATCHED"], ["+", "message_id = 101 (예시)"]],
      focus: ["st-ready", "st-disp", "q-msg"],
      entities: [
        ...dimAll(["st-ready", "st-disp"]), s1Queue(true),
        flow("f-disp", arc(states.ready, states.disp), "l4", "배정기"),
        flow("f-pub", go(topOf(states.disp, 0.15), cellTop(S1_Q_AT, 0, 1.2)), "l4", "발행"),
      ],
      tiles: [
        { label: "행 상태", value: "DISPATCHED", tone: "l4" },
        { label: "message_id", value: "101 (예시)" },
      ],
    },
    {
      title: "실행 시작",
      body: "워커가 메시지를 꺼내면 메시지 판정기가 행을 잠그고 검사한다. 통과하면 행을 RUNNING으로 바꾸고 처리기를 부른다.",
      changed: [["~", "DISPATCHED → RUNNING"]],
      focus: ["st-disp", "st-run"],
      entities: [...dimAll(["st-disp", "st-run"]), s1Queue(true), flow("f-run", arc(states.disp, states.run), "l7", "판정기")],
      tiles: [{ label: "행 상태", value: "RUNNING", tone: "l7" }],
    },
    {
      title: "끝 상태",
      body: "처리기가 성공하면 COMPLETED, 실패를 기록하면 FAILED가 된다. 영상이 삭제 중이면 대기 중인 행이 CANCELLED가 된다.",
      key: "큐 메시지는 신호일 뿐이다. 실행해도 되는지는 행의 상태와 메시지 id가 정한다.",
      changed: [["+", "COMPLETED · FAILED · CANCELLED"]],
      focus: ["st-done", "st-fail", "st-cancel"],
      entities: [
        ...dimAll(["st-run", "st-done", "st-fail", "st-cancel"]), s1Queue(false),
        flow("f-done", arc(states.run, states.done), "res", "완료"),
        flow("f-fail", arc(states.run, states.fail), "bad", "실패 기록"),
        { kind: "link", id: "l-cancel", from: topOf(states.disp, 0.1), to: topOf(states.cancel, 0.1), style: "dashed", tone: "neutral", label: "삭제 중" },
      ],
      tiles: [
        { label: "성공", value: "COMPLETED", tone: "res" },
        { label: "실패", value: "FAILED", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 2절 재배달과 상한
const s2 = {
  w: svc("worker", P(0, 3), "Pipeline Worker"),
  stt: ext("stt", P(6, -2.5), "Google STT"),
  pg: store("pg", P(6, 6), "PostgreSQL", { labelPos: "front" }),
};
const S2_Q_AT = P(-8, 1);
const s2Queue = (tone: Tone, text: string) => queue("q-stt", S2_Q_AT, cells([text], () => tone), { cell: 1.3, label: "TRANSCRIBE_PART" });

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
    const { w, stt, pg } = s2;
    const qTop = cellTop(S2_Q_AT, 0, 1.3);
    const ctrl = ["read", "kind"];
    const steps: Step[] = [
      {
        title: "꺼내기",
        body: `Pipeline Worker가 part 메시지를 꺼낸다. 이번이 ${n}번째 배달이라 read_ct는 ${n}이다. PGMQ는 4200초 동안 이 메시지를 숨긴다.`,
        changed: [["~", `read_ct = ${n}`]],
        focus: ["q-stt", "worker"],
        controls: ctrl,
        entities: [w, stt, pg, s2Queue("l4", "msg"), flow("f-read", go(qTop, topOf(w, 0.15)), "l4", `read_ct = ${n}`)],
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
        controls: ctrl,
        entities: [w, stt, pg, s2Queue("l4", "msg"), flow("f-call", arc(w, stt), "bad", retryable ? "TIMEOUT (예시)" : "INVALID_REQUEST (예시)", { fail: true })],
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
            focus: ["worker", "q-stt"],
            controls: ctrl,
            entities: [w, stt, pg, s2Queue("warn", "msg"), flow("f-back", go(topOf(w, 0.15), qTop), "warn", "4200초 뒤 재배달"), tag("st-part", above(pg, 0.9), "part: RUNNING", "l7")],
            tiles: [
              { label: "결과", value: "재배달", tone: "warn" },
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
            controls: ctrl,
            entities: [w, stt, pg, s2Queue("paper", ""), flow("f-fail", arc(w, pg), "bad", "FAILED 기록"), tag("st-part", above(pg, 0.9), "video: FAILED", "bad")],
            tiles: [
              { label: "결과", value: "FAILED", tone: "bad" },
              { label: "failed_stage", value: "TRANSCRIBE_PART" },
            ],
          },
    ];
    return steps;
  },
};

// =========================================================================== 3절 복구 스캔과 판정기
const s3 = {
  w: svc("worker", P(0, 3), "Pipeline Worker"),
  pg: store("pg", P(6.5, 3), "작업 행", { labelPos: "front" }),
};
const S3_Q_AT = P(-8.5, 1);
const s3Queue = (old: Tone, neu: Tone) => queue("q-stt", S3_Q_AT, cells(["#101", "#202"], (i) => (i ? neu : old)), { cell: 1.2, label: "TRANSCRIBE_PART" });
const s3Row = (text: string, tone: Tone) => tag("row", above(s3.pg, 0.9), text, tone);

const scene3: SceneDef = {
  badge: "문제",
  steps: () => {
    const { w, pg } = s3;
    return [
      {
        title: "멈춘 배정",
        body: "part 1 행이 DISPATCHED인 채 4200초가 지났다(예시). 메시지 #101은 실행되지 못했다. 행만 보면 실행 중인지 버려진 것인지 알 수 없다.",
        changed: [["~", "p1: DISPATCHED (4200초 경과)"]],
        focus: ["pg"],
        entities: [{ ...w, emphasis: "dim" }, pg, s3Queue("paper", "paper"), s3Row("p1: DISPATCHED · msg 101", "warn")],
        tiles: [
          { label: "p1 상태", value: "DISPATCHED", tone: "warn" },
          { label: "경과", value: "4200초 이상" },
        ],
      },
      {
        title: "복구 스캔",
        body: "복구 스캔이 30초마다 돈다. 가시성 타임아웃보다 오래된 DISPATCHED 행을 READY로 되돌리고 메시지 id를 지운다.",
        changed: [["~", "p1: DISPATCHED → READY"], ["-", "message_id 101"]],
        focus: ["worker", "pg"],
        entities: [w, pg, s3Queue("paper", "paper"), flow("f-scan", arc(w, pg), "warn", "30초 복구 스캔"), s3Row("p1: READY · msg 없음", "paper")],
        tiles: [
          { label: "p1 상태", value: "READY" },
          { label: "스캔 간격", value: "30초" },
        ],
      },
      {
        title: "재배정",
        body: "복구 스캔이 이어서 배정기를 부른다. 배정기가 새 메시지 #202를 발행하고 행을 다시 DISPATCHED로 바꾼다.",
        changed: [["+", "메시지 #202 (예시)"], ["~", "p1: DISPATCHED · msg 202"]],
        focus: ["worker", "q-stt", "pg"],
        entities: [w, pg, s3Queue("paper", "l4"), flow("f-pub", go(topOf(w, 0.15), cellTop(S3_Q_AT, 1, 1.2)), "l4", "발행 #202"), s3Row("p1: DISPATCHED · msg 202", "l4")],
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
        focus: ["worker", "q-stt"],
        entities: [
          w, pg, s3Queue("bad", "l4"),
          flow("f-old", go(cellTop(S3_Q_AT, 0, 1.2), topOf(w, 0.15)), "bad", "#101", { fail: true }),
          tag("judge", above(w, 0.9), "stale_message_id", "bad"),
          s3Row("p1: DISPATCHED · msg 202", "l4"),
        ],
        tiles: [
          { label: "#101", value: "버림", tone: "bad" },
          { label: "#202", value: "실행 대기", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절 실패 기록과 사용자 재시도
const s4 = {
  br: host("browser", P(-8, 4), "브라우저", { labelPos: "front" }),
  core: svc("core", P(-3, 0.5), "Core API"),
  w: svc("worker", P(4.5, 0.5), "Pipeline Worker"),
  pg: store("pg", P(1, 7), "PostgreSQL", { labelPos: "front" }),
};
const S4_Q_AT = P(0.5, -4.5);
const s4Queue = (filled: boolean) => queue("q-pre", S4_Q_AT, cells(["msg"], () => (filled ? "l4" : "paper")), { cell: 1.1, label: "PREPROCESS_REQUEST" });
const s4Video = (text: string, tone: Tone) => tag("video", above(s4.pg, 0.9), text, tone);

const scene4: SceneDef = {
  badge: "과정",
  steps: () => {
    const { br, core, w, pg } = s4;
    const qTop = cellTop(S4_Q_AT, 0, 1.1);
    return [
      {
        title: "실패 기록",
        body: "STT 실패가 확정되면 처리기가 part, run, 영상을 한 트랜잭션에서 FAILED로 바꾼다. 영상에는 failed_stage와 failure_code가 남는다.",
        changed: [["~", "video: FAILED"], ["~", "run #1: FAILED · 비활성"]],
        focus: ["worker", "pg"],
        entities: [br, core, w, pg, s4Queue(false), flow("f-fail", arc(w, pg), "bad", "FAILED 기록"), s4Video("video: FAILED", "bad")],
        tiles: [
          { label: "failed_stage", value: "TRANSCRIBE_PART", tone: "bad" },
          { label: "failure_code", value: "TIMEOUT (예시)" },
        ],
      },
      {
        title: "재시도 요청",
        body: "사용자가 재시도를 누른다. Core API는 영상이 FAILED인지 확인하고 PENDING으로 바꾼다. 실패 필드 3개도 지운다.",
        changed: [["~", "FAILED → PENDING"], ["-", "failed_stage · failure_code · failure_trace_id"]],
        focus: ["browser", "core", "pg"],
        entities: [br, core, w, pg, s4Queue(false), flow("f-retry", arc(br, core), "req", "POST …/retry"), flow("f-pend", arc(core, pg), "l7", "PENDING"), s4Video("video: PENDING", "neutral")],
        tiles: [
          { label: "video.status", value: "PENDING" },
          { label: "허용 조건", value: "FAILED일 때만" },
        ],
      },
      {
        title: "다시 발행",
        body: "Core API가 PREPROCESS_REQUEST를 발행하고 202를 돌려준다. 발행이 실패하면 이전 실패 정보로 되돌린다.",
        changed: [["+", "PREPROCESS_REQUEST"], ["~", "응답 202"]],
        focus: ["core", "q-pre"],
        entities: [br, core, w, pg, s4Queue(true), flow("f-pub", go(topOf(core, 0.15), qTop), "l4", "발행"), s4Video("video: PENDING", "neutral")],
        tiles: [
          { label: "응답", value: "202", tone: "res" },
          { label: "기존 산출물", value: "지우지 않음" },
        ],
      },
      {
        title: "새 run",
        body: "Pipeline Worker는 활성 run이 없음을 확인하고 새 pipeline_run #2를 만든다. 경로에 새 run id가 들어가므로 STT부터 다시 한다.",
        key: "사용자 재시도는 새 run이다. 다시 쓰는 것은 GCS의 외부 URL 원본뿐이다.",
        changed: [["+", "run #2 (예시)"], ["~", "video: PROCESSING"]],
        focus: ["worker", "pg", "q-pre"],
        entities: [br, core, w, pg, s4Queue(false), flow("f-take", go(qTop, topOf(w, 0.15)), "l4", "꺼냄"), flow("f-run", arc(w, pg), "l7", "새 run"), s4Video("video: PROCESSING", "l7")],
        tiles: [
          { label: "활성 run", value: "#2 (예시)", tone: "l7" },
          { label: "run #1", value: "FAILED · 비활성" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절 삭제와 연쇄 정리
const s5 = {
  core: svc("core", P(-7.5, 3), "Core API"),
  w: svc("worker", P(0, 3), "Pipeline Worker"),
  gcs: store("gcs", P(6, -2), "GCS"),
  pg: store("pg", P(6, 6), "PostgreSQL", { labelPos: "front" }),
};
const S5_Q_AT = P(-3.5, -3.5);
const s5Queue = (tone: Tone) => queue("q-del", S5_Q_AT, cells(["msg"], () => tone), { cell: 1.1, label: "DELETE_REQUEST" });
const s5Video = (text: string, tone: Tone) => tag("video", above(s5.pg, 0.9), text, tone);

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
    const { core, w, gcs, pg } = s5;
    const qTop = cellTop(S5_Q_AT, 0, 1.1);
    const ctrl = ["running"];
    const first: Step[] = [
      {
        title: "표시·발행",
        body: "Core API가 영상을 DELETING으로 바꾸고 DELETE_REQUEST를 발행한다. 응답은 202다. 이때부터 판정기와 배정기가 이 영상의 작업을 거른다.",
        changed: [["~", "video: DELETING"], ["+", "DELETE_REQUEST"]],
        focus: ["core", "q-del", "pg"],
        controls: ctrl,
        entities: [core, w, gcs, pg, s5Queue("l4"), flow("f-mark", arc(core, pg, 1.4), "l7", "DELETING"), flow("f-pub", go(topOf(core, 0.15), qTop), "l4", "발행"), s5Video("video: DELETING", "warn")],
        tiles: [
          { label: "video.status", value: "DELETING", tone: "warn" },
          { label: "응답", value: "202", tone: "res" },
        ],
      },
      {
        title: "대기 작업 취소",
        body: "삭제 처리기가 메시지를 꺼낸다. 이 영상의 READY·DISPATCHED 작업을 CANCELLED로 바꾼다.",
        changed: [["~", "READY · DISPATCHED → CANCELLED"]],
        focus: ["worker", "pg"],
        controls: ctrl,
        entities: [core, w, gcs, pg, s5Queue("l4"), flow("f-take", go(qTop, topOf(w, 0.15)), "l4", "꺼냄"), flow("f-cancel", arc(w, pg), "l7", "CANCELLED"), s5Video("video: DELETING", "warn")],
        tiles: [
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
          focus: ["worker", "q-del"],
          controls: ctrl,
          entities: [core, w, gcs, pg, s5Queue("warn"), flow("f-defer", go(topOf(w, 0.15), qTop), "warn", "DeletionDeferred"), tag("wait", above(w, 0.9), "STT 실행 중", "l7"), s5Video("video: DELETING", "warn")],
          tiles: [
            { label: "결과", value: "미룸", tone: "warn" },
            { label: "다시 시도", value: "300초 뒤" },
          ],
        },
        {
          title: "끝나면 진행",
          body: "실행 중이던 STT는 완료 처리 때 DELETING을 보고 결과 JSON과 오디오 part를 지운다. 다음 배달에서 RUNNING이 없으면 삭제가 진행된다.",
          key: "삭제는 실행 중인 작업을 강제로 끊지 않는다. 끝날 때까지 메시지를 미룬다.",
          changed: [["-", "RUNNING 작업"], ["~", "다음 배달에서 삭제 진행"]],
          focus: ["worker", "q-del"],
          controls: ctrl,
          entities: [core, w, gcs, pg, s5Queue("l4"), flow("f-again", go(qTop, topOf(w, 0.15)), "l4", "재배달"), s5Video("video: DELETING", "warn")],
          tiles: [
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
        controls: ctrl,
        entities: [core, w, gcs, pg, s5Queue("l4"), flow("f-gcs", arc(w, gcs), "l3", "객체 삭제"), s5Video("video: DELETING", "warn")],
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
        focus: ["worker", "pg"],
        controls: ctrl,
        entities: [core, w, gcs, pg, s5Queue("paper"), flow("f-db", arc(w, pg), "l3", "행 삭제"), s5Video("video: 삭제됨", "neutral")],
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
