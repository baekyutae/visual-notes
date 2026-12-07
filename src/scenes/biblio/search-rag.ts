// biblio/search-rag — 하이브리드 검색과 답변 생성. 절마다 장면, 장면마다 단계.
// 근거: Biblio bdb2cde services/search-service, services/managed-embedding-endpoint.
// 예시 질의 "TCP TIME_WAIT은 언제 생기나"와 청크 A~D의 순위는 설명용 예시다.
import type { Entity, LessonScenes, P3, SceneDef, Step, Tile, Tone } from "../types";
import { above, ext, flow, host, shelf, store, svc, tag, topOf } from "../kit";

// ---- 공통 배역 ----
const user = (at: [number, number]) => host("user", at, "브라우저", { labelPos: "front" });
const searchSvc = (at: [number, number], o = {}) => svc("search", at, "Search Service", o);
const pg = (at: [number, number], o = {}) => store("pg", at, "PostgreSQL", o);

// =========================================================================== 1절 요청 진입과 준비 확인
const S1 = {
  user: user([-2.2, 6.2]),
  fe: svc("fe", [0.8, 3.2], "Frontend"),
  ss: searchSvc([3.8, 0.2]),
  pg: pg([4.4, 4.6], { labelPos: "front" }),
};
const scene1: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "ready",
      label: "프로젝트의 영상 상태 (예시)",
      options: [
        { value: "all", label: "모두 READY" },
        { value: "busy", label: "처리 중 1개" },
        { value: "none", label: "영상 없음" },
      ],
    },
  ],
  defaults: { ready: "all" },
  steps: ({ ready }) => {
    const base: Entity[] = [S1.user, S1.fe, S1.ss, S1.pg];
    const uTop = topOf(S1.user, 0.15);
    const fTop = topOf(S1.fe, 0.15);
    const sTop = topOf(S1.ss, 0.15);
    const pTop = topOf(S1.pg, 0.15);
    const result =
      ready === "all"
        ? { text: "검색 시작", tone: "res" as Tone, body: "영상 3개가 모두 READY다(예시). Search Service가 검색을 시작한다." }
        : ready === "busy"
          ? { text: "409 SEARCH_NOT_READY", tone: "bad" as Tone, body: "READY가 아닌 영상이 1개 있다. Search Service가 409 SEARCH_NOT_READY로 끝낸다." }
          : { text: "409 NO_VIDEOS_UPLOADED", tone: "bad" as Tone, body: "프로젝트에 영상이 없다. Search Service가 409 NO_VIDEOS_UPLOADED로 끝낸다." };
    const steps: Step[] = [
      {
        title: "프록시 분기",
        body: "Frontend 프록시가 요청을 Search Service로 넘긴다. 경로의 첫 조각이 search이기 때문이다.",
        changed: [["+", "POST /api/v1/search"]],
        focus: ["fe", "search"],
        entities: [...base, flow("req", [uTop, fTop, sTop], "req", "POST /search")],
        tiles: [{ label: "첫 경로 조각", value: "search → Search Service", tone: "l7" }],
      },
      {
        title: "인증",
        body: "Search Service가 JWT를 검증한다. 쿠키로 인증한 요청이면 CSRF 토큰도 맞춰 본다.",
        changed: [["+", "JWT 검증"]],
        focus: ["search"],
        entities: [...base, tag("st", above(S1.ss, 1.0), "JWT 검증", "l7")],
        tiles: [
          { label: "토큰 없음·만료", value: "401", tone: "bad" },
          { label: "CSRF 불일치", value: "403", tone: "bad" },
        ],
      },
      {
        title: "정규화",
        body: "Search Service가 질의를 정규화한다. 공백·제어 문자를 정리하고 소문자로 바꾼 뒤 길이를 확인한다.",
        changed: [["~", "질의 → 소문자 · 공백 정리"]],
        focus: ["search"],
        entities: [...base, tag("st", above(S1.ss, 1.0), "tcp time_wait은 언제 생기나", "l7")],
        tiles: [
          { label: "원문 (예시)", value: "TCP TIME_WAIT은 언제 생기나" },
          { label: "허용 길이", value: "2~1,000자" },
        ],
      },
      {
        title: "준비 확인",
        body: result.body,
        key: "프로젝트의 모든 영상이 READY일 때만 검색을 시작한다.",
        changed: [["+", "코퍼스 준비 확인"]],
        controls: ["ready"],
        focus: ["search", "pg"],
        entities: [
          ...base,
          flow("ready", [sTop, pTop], "req", "영상 수 세기"),
          tag("st", above(S1.ss, 1.0), result.text, result.tone),
        ],
        tiles: [
          { label: "영상 수", value: ready === "none" ? "0개" : "3개" },
          { label: "READY 아님", value: ready === "busy" ? "1개" : "0개", tone: ready === "busy" ? "bad" : "neutral" },
        ],
      },
    ];
    return steps;
  },
};

// =========================================================================== 2절 질의 임베딩
const S2 = {
  ss: searchSvc([-1.6, 5.4], { labelPos: "front" }),
  pg: pg([-4.2, 0.8]),
  emb: svc("emb", [4.2, -0.4], "임베딩 엔드포인트"),
};
const SLOT_AT: P3 = [3.4, 3.2, 0];
const scene2: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "slot",
      label: "슬롯을 기다린 시간",
      options: [
        { value: "ok", label: "5초 안" },
        { value: "late", label: "5초 넘음" },
      ],
    },
  ],
  defaults: { slot: "ok" },
  steps: ({ slot }) => {
    const sTop = topOf(S2.ss, 0.15);
    const pTop = topOf(S2.pg, 0.15);
    const eTop = topOf(S2.emb, 0.15);
    const base: Entity[] = [S2.ss, S2.pg, S2.emb];
    const waitShelf = (searchFirst: boolean) =>
      shelf(
        "wait",
        SLOT_AT,
        searchFirst
          ? [
              { text: "S", tone: "l4" },
              { text: "V", tone: "paper" },
              { text: "V", tone: "paper" },
            ]
          : [
              { text: "V", tone: "paper" },
              { text: "V", tone: "paper" },
              { text: "S", tone: "l4" },
            ],
        { cell: 0.9, label: "슬롯 대기열" },
      );
    const late = slot === "late";
    return [
      {
        title: "대상 읽기",
        body: "Search Service는 시작할 때 model_release에서 검색 대상을 읽어 메모리에 둔다. 요청마다 다시 읽지 않는다.",
        changed: [["+", "active · previous 대상"]],
        focus: ["search", "pg"],
        entities: [...base, flow("load", [pTop, sTop], "res", "model_release")],
        tiles: [
          { label: "active (예시)", value: "모델 B · 인덱스 B", tone: "l7" },
          { label: "previous (예시)", value: "모델 A · 인덱스 A" },
        ],
      },
      {
        title: "대상마다 요청",
        body: "Search Service가 대상마다 임베딩 요청을 하나씩 동시에 보낸다. 헤더에 search 워크로드를 적는다.",
        changed: [["+", "POST /embed × 2"]],
        focus: ["search", "emb"],
        entities: [
          ...base,
          flow("e-act", [sTop, [1.6, 2.4, 2.6], eTop], "req", "active"),
          flow("e-prev", [sTop, [1.0, 1.8, 3.4], eTop], "req", "previous"),
        ],
        tiles: [
          { label: "X-Embedding-Workload", value: "search", tone: "l4" },
          { label: "요청 수", value: "2개" },
        ],
      },
      {
        title: "슬롯 대기",
        body: late
          ? "영상 처리 추론이 오래 걸려 5초가 지났다. 임베딩 엔드포인트가 503을 돌려주고, 재시도도 실패하면 검색은 503이다."
          : "추론 슬롯이 비면 엔드포인트가 search 요청(S)을 영상 처리 요청(V)보다 먼저 꺼낸다. 검색은 벡터 2개를 받는다.",
        key: "검색 임베딩은 먼저 슬롯을 받지만, 5초(기본값)를 넘기면 503이다.",
        changed: late ? [["+", "대기 상한 초과 → 503"]] : [["~", "search 요청이 앞으로"]],
        controls: ["slot"],
        focus: ["emb", "wait"],
        entities: [
          ...base,
          waitShelf(!late),
          late
            ? flow("vec", [eTop, [1.6, 2.4, 2.6], sTop], "bad", "503", { fail: true })
            : flow("vec", [eTop, [1.6, 2.4, 2.6], sTop], "res", "벡터 2개"),
        ],
        tiles: [
          { label: "슬롯 수", value: "1 (기본값)" },
          { label: "search 대기 상한", value: "5초", tone: late ? "bad" : "neutral" },
          { label: "결과", value: late ? "503" : "벡터 2개", tone: late ? "bad" : "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절 키워드 검색과 벡터 검색
const S3 = {
  ss: searchSvc([-2.6, 3.0]),
  pg: pg([4.2, -2.2]),
};
const FTS_SLOTS = ["A·1", "B·2", "…", "D·12"];
const VEC_SLOTS = ["C·1", "A·3", "…", "D·12"];
const listShelf = (id: string, at: P3, texts: string[], label: string, tone: Tone) =>
  shelf(id, at, texts.map((t) => ({ text: t, tone: t === "…" ? "paper" : tone })), { cell: 1.0, label });
const FTS_AT: P3 = [1.0, 4.8, 0];
const VEC_AT: P3 = [1.0, 7.0, 0];
const scene3: SceneDef = {
  badge: "비교",
  steps: () => {
    const sTop = topOf(S3.ss, 0.15);
    const pTop = topOf(S3.pg, 0.15);
    const base: Entity[] = [S3.ss, S3.pg];
    const fts = listShelf("fts", FTS_AT, FTS_SLOTS, "키워드 순위", "l3");
    const vec = listShelf("vec", VEC_AT, VEC_SLOTS, "벡터 순위", "l3");
    return [
      {
        title: "키워드 검색",
        body: "Search Service가 simple 사전으로 enriched_text를 단어 검색한다. ts_rank 순으로 상위 20개를 받는다.",
        changed: [["+", "키워드 순위 목록"]],
        focus: ["search", "pg", "fts"],
        entities: [...base, flow("q-fts", [sTop, [1.6, 1.2, 3.0], pTop], "req", "plainto_tsquery"), fts],
        tiles: [
          { label: "맞추는 방법", value: "단어가 모두 들어 있음" },
          { label: "개수", value: "상위 20 (기본값)" },
        ],
      },
      {
        title: "벡터 검색",
        body: "Search Service가 질의 벡터와 가까운 청크 벡터를 찾는다. pgvector의 코사인 거리(<=>)로 상위 20개를 받는다.",
        changed: [["+", "벡터 순위 목록"]],
        focus: ["search", "pg", "vec"],
        entities: [...base, flow("q-vec", [sTop, [1.6, 1.2, 3.0], pTop], "req", "<=> 코사인 거리"), fts, vec],
        tiles: [
          { label: "맞추는 방법", value: "뜻이 가까움" },
          { label: "개수", value: "대상마다 상위 20" },
        ],
      },
      {
        title: "동시 실행",
        body: "두 검색은 동시에 실행되고 순위만 넘긴다. 단어가 달라 키워드 검색이 놓친 C를 벡터 검색이 1위로 찾았다(예시).",
        key: "키워드 검색은 같은 단어를, 벡터 검색은 가까운 뜻을 찾는다.",
        changed: [["+", "두 순위 목록 완성"]],
        focus: ["fts", "vec"],
        entities: [
          ...base,
          fts,
          vec,
          flow("r-fts", [pTop, [3.0, 3.0, 1.6], [2.0, 5.3, 0.6]], "res", "키워드 20개"),
          flow("r-vec", [pTop, [3.6, 4.4, 2.2], [2.0, 7.5, 0.6]], "res", "벡터 20개"),
        ],
        tiles: [
          { label: "넘기는 값", value: "chunk_id · 순위" },
          { label: "C (예시)", value: "키워드 없음 · 벡터 1위", tone: "l3" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절 RRF 병합
type Chunk = { id: string; fts?: number; vec?: number };
const CHUNKS: Chunk[] = [
  { id: "A", fts: 1, vec: 3 },
  { id: "B", fts: 2 },
  { id: "D", fts: 12, vec: 12 },
  { id: "C", vec: 1 },
];
// rrf.py와 같은 계산: 점수 = Σ 1/(k + 순위). 키워드 결과가 먼저 들어가고, 점수가 같으면 먼저 들어온 순서를 지킨다.
function rrf(k: number) {
  const scored = CHUNKS.map((c, i) => ({
    ...c,
    i,
    score: (c.fts ? 1 / (k + c.fts) : 0) + (c.vec ? 1 / (k + c.vec) : 0),
  }));
  return [...scored].sort((a, b) => b.score - a.score || a.i - b.i);
}
const S4 = {
  ss: searchSvc([5.0, -0.6]),
};
const MERGED_AT: P3 = [3.4, 4.6, 0];
const scene4: SceneDef = {
  badge: "실험",
  controls: [{ kind: "range", id: "k", label: "RRF 상수 k (기본값 60)", min: 1, max: 100, step: 1 }],
  defaults: { k: 60 },
  steps: ({ k }) => {
    const kv = Number(k);
    const fts = listShelf("fts", [-1.6, 2.4, 0], FTS_SLOTS, "키워드 순위", "l3");
    const vec = listShelf("vec", [-1.6, 4.0, 0], VEC_SLOTS, "벡터 순위", "l3");
    const sTop = topOf(S4.ss, 0.15);
    const order = rrf(kv);
    const merged = shelf(
      "merged",
      MERGED_AT,
      order.map((c, i) => ({ text: `${i + 1}·${c.id}`, tone: i === 0 ? "res" : "l7" })),
      { cell: 1.0, label: "합친 순서" },
    );
    const scoreTiles = (kk: number): Tile[] =>
      rrf(kk).map((c, i) => ({ label: `${i + 1}위 ${c.id}`, value: c.score.toFixed(4), tone: i === 0 ? "res" : "neutral" }));
    const intoRrf = [
      flow("in-fts", [[0.4, 2.9, 0.6], [2.4, 0.6, 2.6], sTop], "l3", "키워드 순위"),
      flow("in-vec", [[0.4, 4.5, 0.6], [3.4, 1.4, 2.8], sTop], "l3", "벡터 순위"),
    ];
    const out = flow("out", [sTop, [5.4, 3.2, 1.6], [5.4, 5.1, 0.6]], "res", "상위 5개");
    const orderText = order.map((c) => c.id).join(", ");
    return [
      {
        title: "두 순위표",
        body: "RRF는 점수 대신 순위만 받는다. A는 키워드 1위·벡터 3위, D는 두 목록 모두 12위다(예시).",
        changed: [["+", "키워드 순위 · 벡터 순위"]],
        focus: ["fts", "vec"],
        entities: [fts, vec, S4.ss],
        tiles: [
          { label: "A (예시)", value: "키워드 1 · 벡터 3" },
          { label: "D (예시)", value: "키워드 12 · 벡터 12" },
        ],
      },
      {
        title: "점수 더하기",
        body: `Search Service가 목록마다 1/(k+순위)를 더한다. k=${kv}이면 A는 1/(${kv}+1) + 1/(${kv}+3)이다.`,
        changed: [["+", "청크별 RRF 점수"]],
        focus: ["search"],
        entities: [fts, vec, S4.ss, ...intoRrf],
        tiles: [
          { label: "식", value: "Σ 1 / (k + 순위)", tone: "l7" },
          { label: `A 점수 (k=${kv})`, value: (1 / (kv + 1) + 1 / (kv + 3)).toFixed(4) },
        ],
      },
      {
        title: "k 바꾸기",
        body:
          kv >= 10
            ? `k=${kv}이면 합친 순서는 ${orderText}다. 두 목록에 모두 있는 D가 1위 한 번뿐인 C보다 앞선다.`
            : `k=${kv}이면 합친 순서는 ${orderText}다. k가 작으면 1위 한 번의 몫이 커져 C가 D보다 앞선다.`,
        key: "k가 클수록 여러 목록에 함께 나온 청크가 유리하다. Biblio 기본값은 60이다.",
        changed: [["~", `k = ${kv}`], ["~", `순서 ${orderText}`]],
        controls: ["k"],
        focus: ["merged", "search"],
        entities: [fts, vec, S4.ss, merged, out],
        tiles: scoreTiles(kv),
      },
    ];
  },
};

// =========================================================================== 5절 서빙 게이트와 검색 게이트
const S5 = {
  ss: searchSvc([-1.8, 4.6], { labelPos: "front" }),
  pg: pg([4.0, -1.2]),
  llm: ext("gemini", [4.4, 4.4], "Gemini"),
};
const scene5: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "gate",
      label: "게이트 결과 (예시)",
      options: [
        { value: "pass", label: "4개 통과" },
        { value: "zero", label: "0개 통과" },
      ],
    },
  ],
  defaults: { gate: "pass" },
  steps: ({ gate }) => {
    const sTop = topOf(S5.ss, 0.15);
    const pTop = topOf(S5.pg, 0.15);
    const lTop = topOf(S5.llm, 0.2);
    const base: Entity[] = [S5.ss, S5.pg, S5.llm];
    const pass = gate === "pass";
    return [
      {
        title: "다시 조회",
        body: "Search Service가 RRF 상위 청크 id로 Metadata DB를 다시 조회한다. 이 단계가 서빙 게이트다.",
        changed: [["+", "sot_gate 조회"]],
        focus: ["search", "pg"],
        entities: [...base, flow("gate", [sTop, [1.6, 1.2, 3.0], pTop], "req", "chunk_id 4개")],
        tiles: [
          { label: "확인하는 것", value: "소유자 · 프로젝트 · READY" },
          { label: "프로젝트 상태", value: "SERVABLE · ACTIVE", tone: "l3" },
        ],
      },
      {
        title: "통과한 청크",
        body: "Metadata DB가 조건을 모두 통과한 청크만 본문·시각과 함께 돌려준다. Search Service는 이를 RRF 순서로 다시 줄 세운다.",
        changed: [["+", "통과한 청크 · 본문 · 시각"]],
        focus: ["search"],
        entities: [
          ...base,
          flow("back", [pTop, [1.6, 1.2, 3.0], sTop], pass ? "res" : "warn", pass ? "4개 통과" : "0개 통과"),
          tag("st", above(S5.ss, 1.0), pass ? "ref 1~4" : "통과 0건", pass ? "l7" : "warn"),
        ],
        tiles: [{ label: "통과", value: pass ? "4개 (예시)" : "0개", tone: pass ? "res" : "warn" }],
      },
      {
        title: "검색 게이트",
        body: pass
          ? "통과한 청크가 있으니 Search Service가 Gemini를 부른다. 프롬프트에는 이 청크만 들어간다."
          : "통과한 청크가 0건이라 Search Service가 Gemini를 부르지 않는다. 빈 결과를 돌려주고 대화 기록만 저장한다.",
        key: "근거 청크가 0건이면 LLM을 부르지 않는다.",
        changed: pass ? [["+", "LLM 호출"]] : [["-", "LLM 호출 생략"], ["+", "검색 결과가 없습니다"]],
        controls: ["gate"],
        focus: pass ? ["search", "gemini"] : ["search"],
        entities: [
          ...base,
          pass
            ? flow("llm", [sTop, [1.8, 5.6, 2.4], lTop], "req", "프롬프트 + 청크 4개")
            : tag("st", above(S5.ss, 1.0), "검색 결과가 없습니다", "warn"),
        ],
        tiles: [
          { label: "LLM 호출", value: pass ? "한다" : "하지 않는다", tone: pass ? "res" : "warn" },
          { label: "스냅샷 저장", value: pass ? "한다" : "하지 않는다" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절 답변 생성과 기록
const S6 = {
  user: user([-2.4, 6.4]),
  ss: searchSvc([0.6, 3.4]),
  llm: ext("gemini", [4.0, -0.4], "Gemini"),
  pg: pg([4.6, 4.4], { labelPos: "front" }),
};
const scene6: SceneDef = {
  badge: "과정",
  steps: () => {
    const uTop = topOf(S6.user, 0.15);
    const sTop = topOf(S6.ss, 0.15);
    const lTop = topOf(S6.llm, 0.2);
    const pTop = topOf(S6.pg, 0.15);
    const base: Entity[] = [S6.user, S6.ss, S6.llm, S6.pg];
    return [
      {
        title: "프롬프트",
        body: "Search Service가 청크마다 1부터 ref 번호를 붙여 프롬프트를 만든다. 지시문은 청크가 뒷받침하는 내용만 [n]과 함께 쓰라고 한다.",
        changed: [["+", "컨텍스트 블록 [1]~[4]"]],
        focus: ["search", "gemini"],
        entities: [...base, flow("p", [sTop, lTop], "req", "질의 + [1]~[4]")],
        tiles: [
          { label: "본문", value: "enriched_text, 없으면 text" },
          { label: "출력 형식", value: "<ANSWER> · <USED_REFS_JSON>" },
        ],
      },
      {
        title: "답변 해석",
        body: "Gemini가 답변 블록과 인용 번호 블록을 돌려준다. Search Service는 범위 안의 번호만 남겨 청크마다 used를 채운다.",
        changed: [["+", "answer"], ["~", "used: [1], [3] → true (예시)"]],
        focus: ["search"],
        entities: [...base, flow("a", [lTop, sTop], "res", "<ANSWER> · used_refs [1,3]")],
        tiles: [
          { label: "used_refs (예시)", value: "[1, 3]", tone: "res" },
          { label: "버리는 번호", value: "0 이하 · 청크 수 초과 · 중복" },
        ],
      },
      {
        title: "기록",
        body: "Search Service가 검색 응답 스냅샷과 대화 기록을 저장한다. 저장이 실패해도 경고 로그만 남기고 응답은 그대로 보낸다.",
        changed: [["+", "search_response_snapshot (168시간)"], ["+", "search_conversation"]],
        focus: ["search", "pg"],
        entities: [...base, flow("save", [sTop, pTop], "req", "스냅샷 · 대화 기록")],
        tiles: [
          { label: "스냅샷 보존", value: "168시간 (기본값)" },
          { label: "대화 기록", value: "만료 시각 없음" },
        ],
      },
      {
        title: "응답",
        body: "Search Service가 req_id, 답변, 청크 배열을 돌려준다. 청크마다 ref 번호와 실제 인용 여부(used)가 들어 있다.",
        key: "스냅샷은 피드백의 근거다. 만료되면 그 응답에 피드백을 보낼 수 없다.",
        changed: [["+", "응답 200"]],
        focus: ["user", "search"],
        entities: [...base, flow("res", [sTop, uTop], "res", "req_id · answer · chunks")],
        tiles: [
          { label: "청크 필드", value: "ref · 시각 · text · used" },
          { label: "LLM 재시도 후 실패", value: "503 또는 500", tone: "bad" },
        ],
      },
    ];
  },
};

export const searchRag: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5, "6": scene6 },
  fallback: scene1,
};
