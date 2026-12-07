// biblio/search-rag — 하이브리드 검색과 답변 생성. 절마다 장면, 장면마다 단계.
// 근거: Biblio bdb2cde services/search-service, services/managed-embedding-endpoint.
// 예시 질의 "TCP TIME_WAIT은 언제 생기나"와 청크 A~D의 순위는 설명용 예시다.
import type { Block, Entity, LessonScenes, P2, SceneDef, Shelf, Step, Tile, Tone } from "../types";
import { above, ext, host, pipe, shelf, store, svc, tag, uv, wire } from "../kit";

// ---- 이 레슨의 세계 ----
// 구성요소는 한 번만 정의하고 모든 절·단계에 함께 넣는다. 절이 바뀌어도 옮기거나 지우지 않는다.
const W = {
  user: host("user", uv(-10, 2), "브라우저", { labelPos: "front" }),
  fe: svc("fe", uv(-5, 2), "Frontend"),
  search: svc("search", uv(0, 2), "Search Service"),
  emb: svc("emb", uv(5, -2), "임베딩 엔드포인트"),
  gemini: ext("gemini", uv(9, 2), "Gemini"),
  pg: store("pg", uv(5, 7), "PostgreSQL", { labelPos: "front" }),
};
const WORLD: Entity[] = [
  W.user,
  W.fe,
  W.search,
  W.emb,
  W.gemini,
  W.pg,
  pipe("p-user-fe", W.user, W.fe),
  pipe("p-fe-search", W.fe, W.search),
  pipe("p-search-pg", W.search, W.pg),
  pipe("p-search-emb", W.search, W.emb),
  pipe("p-search-gemini", W.search, W.gemini),
];
/** 월드 전체에서 일부 구성요소의 상태만 바꾼다(같은 id, 색·강조만 변경). */
const world = (over: Record<string, Partial<Block>> = {}): Entity[] =>
  WORLD.map((e) => (e.kind === "block" && over[e.id] ? ({ ...e, ...over[e.id] } as Block) : e));

// 절 전용 세부 요소(월드 구성요소 옆에 놓는다)
const listShelf = (id: string, at: P2, texts: string[], label: string, tone: Tone, o: Partial<Shelf> = {}) =>
  shelf(id, at, texts.map((t) => ({ text: t, tone: t === "…" ? "paper" : tone })), { cell: 1.0, label, ...o });
const FTS_SLOTS = ["A·1", "B·2", "…", "D·12"];
const VEC_SLOTS = ["C·1", "A·3", "…", "D·12"];
const FTS = listShelf("fts", uv(-4, 8), FTS_SLOTS, "키워드 순위", "l3");
const VEC = listShelf("vec", uv(-6, 10), VEC_SLOTS, "벡터 순위", "l3");

// =========================================================================== 1절 요청 진입과 준비 확인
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
    const result =
      ready === "all"
        ? { text: "검색 시작", tone: "res" as Tone, body: "영상 3개가 모두 READY다(예시). Search Service가 검색을 시작한다." }
        : ready === "busy"
          ? { text: "409 SEARCH_NOT_READY", tone: "bad" as Tone, body: "READY가 아닌 영상이 1개 있다. Search Service가 409 SEARCH_NOT_READY로 끝낸다." }
          : { text: "409 NO_VIDEOS_UPLOADED", tone: "bad" as Tone, body: "프로젝트에 영상이 없다. Search Service가 409 NO_VIDEOS_UPLOADED로 끝낸다." };
    const stTag = (text: string, tone: Tone) => tag("st", above(W.search, 1.0), text, tone);
    const reqTile: Tile = { label: "검색 요청", value: "1건" };
    const steps: Step[] = [
      {
        title: "프록시 분기",
        body: "Frontend 프록시가 요청을 Search Service로 넘긴다. 경로의 첫 조각이 search이기 때문이다.",
        changed: [["+", "POST /api/v1/search"]],
        focus: ["user", "fe", "search", "req1", "req2"],
        frame: ["user", "fe", "search", "req1", "req2"],
        entities: [
          ...WORLD,
          wire("req1", W.user, W.fe, "req", "POST /search"),
          wire("req2", W.fe, W.search, "req", "search로 전달"),
        ],
        tiles: [{ label: "첫 경로 조각", value: "search → Search Service", tone: "l7" }, reqTile],
      },
      {
        title: "인증",
        body: "Search Service가 JWT를 검증한다. 쿠키로 인증한 요청이면 CSRF 토큰도 맞춰 본다.",
        changed: [["+", "JWT 검증"]],
        focus: ["search", "st"],
        frame: ["search", "st"],
        entities: [...WORLD, stTag("JWT 검증", "l7")],
        tiles: [
          reqTile,
          { label: "토큰 없음·만료", value: "401", tone: "bad" },
          { label: "CSRF 불일치", value: "403", tone: "bad" },
        ],
      },
      {
        title: "정규화",
        body: "Search Service가 질의를 정규화한다. 공백·제어 문자를 정리하고 소문자로 바꾼 뒤 길이를 확인한다.",
        changed: [["~", "질의 → 소문자 · 공백 정리"]],
        focus: ["search", "st"],
        frame: ["search", "st"],
        entities: [...WORLD, stTag("tcp time_wait은 언제 생기나", "l7")],
        tiles: [
          reqTile,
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
        focus: ["search", "pg", "ready", "st"],
        frame: ["search", "pg", "ready", "st"],
        entities: [
          ...world(ready === "all" ? {} : { search: { emphasis: "alert" } }),
          wire("ready", W.search, W.pg, "req", "영상 수 세기"),
          stTag(result.text, result.tone),
        ],
        tiles: [
          reqTile,
          { label: "영상 수", value: ready === "none" ? "0개" : "3개" },
          { label: "READY 아님", value: ready === "busy" ? "1개" : "0개", tone: ready === "busy" ? "bad" : "neutral" },
        ],
      },
    ];
    return steps;
  },
};

// =========================================================================== 2절 질의 임베딩
const WAIT_AT: P2 = uv(6.5, -4.5);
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
    const waitShelf = (searchFirst: boolean) =>
      shelf(
        "wait",
        WAIT_AT,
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
        focus: ["search", "pg", "load"],
        frame: ["search", "pg", "load"],
        entities: [...WORLD, wire("load", W.pg, W.search, "res", "model_release")],
        tiles: [
          { label: "active (예시)", value: "모델 B · 인덱스 B", tone: "l7" },
          { label: "previous (예시)", value: "모델 A · 인덱스 A" },
        ],
      },
      {
        title: "대상마다 요청",
        body: "Search Service가 대상마다 임베딩 요청을 하나씩 동시에 보낸다. 헤더에 search 워크로드를 적는다.",
        changed: [["+", "POST /embed × 2"]],
        focus: ["search", "emb", "e-act", "e-prev"],
        frame: ["search", "emb", "e-act", "e-prev"],
        entities: [
          ...WORLD,
          wire("e-act", W.search, W.emb, "req", "active", { lane: -1 }),
          wire("e-prev", W.search, W.emb, "req", "previous", { lane: 1 }),
        ],
        tiles: [
          { label: "X-Embedding-Workload", value: "search", tone: "l4" },
          { label: "임베딩 요청", value: "2개" },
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
        focus: ["emb", "wait", "search", "vec"],
        frame: ["emb", "wait", "search", "vec"],
        entities: [
          ...world(late ? { emb: { emphasis: "alert" } } : {}),
          waitShelf(!late),
          late
            ? wire("vec", W.emb, W.search, "bad", "503", { fail: true })
            : wire("vec", W.emb, W.search, "res", "벡터 2개"),
        ],
        tiles: [
          { label: "슬롯 수", value: "1 (기본값)" },
          { label: "search 대기 상한", value: "5초", tone: late ? "bad" : "neutral" },
          { label: "임베딩 요청", value: "2개", tone: late ? "bad" : "neutral" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절 키워드 검색과 벡터 검색
const scene3: SceneDef = {
  badge: "비교",
  steps: () => {
    return [
      {
        title: "키워드 검색",
        body: "Search Service가 simple 사전으로 enriched_text를 단어 검색한다. ts_rank 순으로 상위 20개를 받는다.",
        changed: [["+", "키워드 순위 목록"]],
        focus: ["search", "pg", "fts", "q-fts"],
        frame: ["search", "pg", "fts", "q-fts"],
        entities: [...WORLD, wire("q-fts", W.search, W.pg, "req", "plainto_tsquery", { lane: -1 }), FTS],
        tiles: [
          { label: "키워드 후보", value: "20개 (상위, 기본값)" },
          { label: "벡터 후보", value: "0개" },
          { label: "맞추는 방법", value: "단어가 모두 들어 있음" },
        ],
      },
      {
        title: "벡터 검색",
        body: "Search Service가 질의 벡터와 가까운 청크 벡터를 찾는다. pgvector의 코사인 거리(<=>)로 상위 20개를 받는다.",
        changed: [["+", "벡터 순위 목록"]],
        focus: ["search", "pg", "vec", "q-fts", "q-vec"],
        frame: ["search", "pg", "fts", "vec", "q-fts", "q-vec"],
        entities: [
          ...WORLD,
          wire("q-fts", W.search, W.pg, "req", "plainto_tsquery", { lane: -1 }),
          wire("q-vec", W.search, W.pg, "req", "<=> 코사인 거리", { lane: 1 }),
          FTS,
          VEC,
        ],
        tiles: [
          { label: "키워드 후보", value: "20개 (상위, 기본값)" },
          { label: "벡터 후보", value: "20개 (대상마다)" },
          { label: "맞추는 방법", value: "뜻이 가까움" },
        ],
      },
      {
        title: "동시 실행",
        body: "두 검색은 동시에 실행되고 순위만 넘긴다. 단어가 달라 키워드 검색이 놓친 C를 벡터 검색이 1위로 찾았다(예시).",
        key: "키워드 검색은 같은 단어를, 벡터 검색은 가까운 뜻을 찾는다.",
        changed: [["+", "두 순위 목록 완성"]],
        focus: ["fts", "vec", "r-fts", "r-vec"],
        frame: ["pg", "fts", "vec", "r-fts", "r-vec"],
        entities: [
          ...WORLD,
          FTS,
          VEC,
          wire("r-fts", W.pg, FTS, "res", "키워드 20개", { lane: -1 }),
          wire("r-vec", W.pg, VEC, "res", "벡터 20개", { lane: 1 }),
        ],
        tiles: [
          { label: "키워드 후보", value: "20개 (상위, 기본값)" },
          { label: "벡터 후보", value: "20개 (대상마다)" },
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
const MERGED_AT: P2 = [9.2, -0.5];
const scene4: SceneDef = {
  badge: "실험",
  controls: [{ kind: "range", id: "k", label: "RRF 상수 k (기본값 60)", min: 1, max: 100, step: 1 }],
  defaults: { k: 60 },
  steps: ({ k }) => {
    const kv = Number(k);
    const order = rrf(kv);
    const merged = shelf(
      "merged",
      MERGED_AT,
      order.map((c, i) => ({ text: `${i + 1}·${c.id}`, tone: i === 0 ? "res" : "l7" })),
      { cell: 1.0, dir: "y", label: "합친 순서" },
    );
    const scoreTiles = (kk: number): Tile[] =>
      rrf(kk).slice(0, 3).map((c, i) => ({ label: `${i + 1}위 ${c.id}`, value: c.score.toFixed(4), tone: i === 0 ? "res" : "neutral" }));
    const intoRrf = [
      wire("in-fts", FTS, W.search, "l3", "키워드 순위"),
      wire("in-vec", VEC, W.search, "l3", "벡터 순위"),
    ];
    const out = wire("out", W.search, merged, "res", "상위 5개");
    const orderText = order.map((c) => c.id).join(", ");
    return [
      {
        title: "두 순위표",
        body: "RRF는 점수 대신 순위만 받는다. A는 키워드 1위·벡터 3위, D는 두 목록 모두 12위다(예시).",
        changed: [["+", "키워드 순위 · 벡터 순위"]],
        focus: ["fts", "vec"],
        frame: ["fts", "vec", "search"],
        entities: [...WORLD, FTS, VEC],
        tiles: [
          { label: "A (예시)", value: "키워드 1 · 벡터 3" },
          { label: "D (예시)", value: "키워드 12 · 벡터 12" },
        ],
      },
      {
        title: "점수 더하기",
        body: `Search Service가 목록마다 1/(k+순위)를 더한다. k=${kv}이면 A는 1/(${kv}+1) + 1/(${kv}+3)이다.`,
        changed: [["+", "청크별 RRF 점수"]],
        focus: ["search", "in-fts", "in-vec"],
        frame: ["fts", "vec", "search", "in-fts", "in-vec"],
        entities: [...WORLD, FTS, VEC, ...intoRrf],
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
        focus: ["merged", "search", "out"],
        frame: ["search", "merged", "out"],
        entities: [...WORLD, FTS, VEC, merged, out],
        tiles: scoreTiles(kv),
      },
    ];
  },
};

// =========================================================================== 5절 서빙 게이트와 검색 게이트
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
    const pass = gate === "pass";
    return [
      {
        title: "다시 조회",
        body: "Search Service가 RRF 상위 청크 id로 Metadata DB를 다시 조회한다. 이 단계가 서빙 게이트다.",
        changed: [["+", "sot_gate 조회"]],
        focus: ["search", "pg", "gate"],
        frame: ["search", "pg", "gate"],
        entities: [...WORLD, wire("gate", W.search, W.pg, "req", "chunk_id 4개", { lane: -1 })],
        tiles: [
          { label: "근거 청크 (예시)", value: "4개" },
          { label: "확인하는 것", value: "소유자 · 프로젝트 · READY" },
          { label: "프로젝트 상태", value: "SERVABLE · ACTIVE", tone: "l3" },
        ],
      },
      {
        title: "통과한 청크",
        body: "Metadata DB가 조건을 모두 통과한 청크만 본문·시각과 함께 돌려준다. Search Service는 이를 RRF 순서로 다시 줄 세운다.",
        changed: [["+", "통과한 청크 · 본문 · 시각"]],
        focus: ["search", "pg", "gate", "back", "st"],
        frame: ["search", "pg", "gate", "back", "st"],
        entities: [
          ...WORLD,
          wire("gate", W.search, W.pg, "req", "chunk_id 4개", { lane: -1 }),
          wire("back", W.pg, W.search, pass ? "res" : "warn", pass ? "4개 통과" : "0개 통과", { lane: 1 }),
          tag("st", above(W.search, 1.0), pass ? "ref 1~4" : "통과 0건", pass ? "l7" : "warn"),
        ],
        tiles: [{ label: "근거 청크 (예시)", value: pass ? "4개" : "0개", tone: pass ? "res" : "warn" }],
      },
      {
        title: "검색 게이트",
        body: pass
          ? "통과한 청크가 있으니 Search Service가 Gemini를 부른다. 프롬프트에는 이 청크만 들어간다."
          : "통과한 청크가 0건이라 Search Service가 Gemini를 부르지 않는다. 빈 결과를 돌려주고 대화 기록만 저장한다.",
        key: "근거 청크가 0건이면 LLM을 부르지 않는다.",
        changed: pass ? [["+", "LLM 호출"]] : [["-", "LLM 호출 생략"], ["+", "검색 결과가 없습니다"]],
        controls: ["gate"],
        focus: pass ? ["search", "gemini", "llm"] : ["search", "gemini", "st"],
        frame: pass ? ["search", "gemini", "llm"] : ["search", "gemini", "st"],
        entities: [
          ...world(pass ? {} : { gemini: { emphasis: "dim" } }),
          pass
            ? wire("llm", W.search, W.gemini, "req", "프롬프트 + 청크 4개")
            : tag("st", above(W.search, 1.0), "검색 결과가 없습니다", "warn"),
        ],
        tiles: [
          { label: "근거 청크 (예시)", value: pass ? "4개" : "0개", tone: pass ? "res" : "warn" },
          { label: "LLM 호출", value: pass ? "한다" : "하지 않는다", tone: pass ? "res" : "warn" },
          { label: "스냅샷 저장", value: pass ? "한다" : "하지 않는다" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절 답변 생성과 기록
const scene6: SceneDef = {
  badge: "과정",
  steps: () => {
    const chunks: Tile = { label: "근거 청크 (예시)", value: "4개" };
    return [
      {
        title: "프롬프트",
        body: "Search Service가 청크마다 1부터 ref 번호를 붙여 프롬프트를 만든다. 지시문은 청크가 뒷받침하는 내용만 [n]과 함께 쓰라고 한다.",
        changed: [["+", "컨텍스트 블록 [1]~[4]"]],
        focus: ["search", "gemini", "p"],
        frame: ["search", "gemini", "p"],
        entities: [...WORLD, wire("p", W.search, W.gemini, "req", "질의 + [1]~[4]", { lane: -1 })],
        tiles: [
          chunks,
          { label: "본문", value: "enriched_text, 없으면 text" },
          { label: "출력 형식", value: "<ANSWER> · <USED_REFS_JSON>" },
        ],
      },
      {
        title: "답변 해석",
        body: "Gemini가 답변 블록과 인용 번호 블록을 돌려준다. Search Service는 범위 안의 번호만 남겨 청크마다 used를 채운다.",
        changed: [["+", "answer"], ["~", "used: [1], [3] → true (예시)"]],
        focus: ["search", "gemini", "p", "a"],
        frame: ["search", "gemini", "p", "a"],
        entities: [
          ...WORLD,
          wire("p", W.search, W.gemini, "req", "질의 + [1]~[4]", { lane: -1 }),
          wire("a", W.gemini, W.search, "res", "<ANSWER> · used_refs [1,3]", { lane: 1 }),
        ],
        tiles: [
          chunks,
          { label: "인용 청크 (예시)", value: "2개 ([1, 3])", tone: "res" },
          { label: "버리는 번호", value: "0 이하 · 청크 수 초과 · 중복" },
        ],
      },
      {
        title: "기록",
        body: "Search Service가 검색 응답 스냅샷과 대화 기록을 저장한다. 저장이 실패해도 경고 로그만 남기고 응답은 그대로 보낸다.",
        changed: [["+", "search_response_snapshot (168시간)"], ["+", "search_conversation"]],
        focus: ["search", "pg", "save"],
        frame: ["search", "pg", "save"],
        entities: [...WORLD, wire("save", W.search, W.pg, "req", "스냅샷 · 대화 기록")],
        tiles: [
          { label: "인용 청크 (예시)", value: "2개", tone: "res" },
          { label: "스냅샷 보존", value: "168시간 (기본값)" },
          { label: "대화 기록", value: "만료 시각 없음" },
        ],
      },
      {
        title: "응답",
        body: "Search Service가 req_id, 답변, 청크 배열을 돌려준다. 청크마다 ref 번호와 실제 인용 여부(used)가 들어 있다.",
        key: "스냅샷은 피드백의 근거다. 만료되면 그 응답에 피드백을 보낼 수 없다.",
        changed: [["+", "응답 200"]],
        focus: ["user", "search", "res"],
        frame: ["user", "fe", "search", "res"],
        entities: [...WORLD, wire("res", W.search, W.user, "res", "req_id · answer · chunks")],
        tiles: [
          chunks,
          { label: "인용 청크 (예시)", value: "2개", tone: "res" },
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
