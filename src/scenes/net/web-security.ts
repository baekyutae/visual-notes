// 22강 웹 보안과 SOP·CSRF·CORS — 절마다 장면, 장면마다 단계.
// 4·7·8·9·10·11·13절은 P에 고정한 세계(사용자 브라우저 · 프런트 www · API 서버 · 은행 · 해커 페이지)를 쓴다.
// 1·2·3·5·6·12절과 질의응답은 설명에 맞춘 절 전용 배치를 쓴다.
// tone: l7 서버·브라우저, req 요청, res 응답, bad 공격·차단, warn 주의, l4 쿠키·토큰.
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, attacker, box, db, host, pipe, server, shelf, tag, uv, wire, type Opt } from "../kit";

// =========================================================================== WORLD
const P = {
  br: uv(-8, 0),
  www: uv(-1, -4),
  api: uv(6, -4),
  bank: uv(6, 3),
  evil: uv(-1, 4),
};

const br = (o: Opt = {}): Block => host("br", P.br, "사용자 브라우저", { labelPos: "front", ...o });
const www = (o: Opt = {}): Block => server("www", P.www, "프런트", { tone: "l7", sub: "www.nullnull.co.kr", ...o });
const api = (o: Opt = {}): Block => server("api", P.api, "API 서버", { tone: "l7", sub: "api.nullnull.co.kr", ...o });
const bank = (o: Opt = {}): Block => server("bank", P.bank, "은행", { tone: "l7", sub: "bank.com", labelPos: "front", ...o });
const evil = (o: Opt = {}): Block => attacker("evil", P.evil, "해커 페이지", { sub: "evil.com", labelPos: "front", ...o });

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// =========================================================================== 1절 입력 검증
const scene1: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "check",
      label: "입력 검증",
      options: [
        { value: "on", label: "검증함" },
        { value: "off", label: "검증 안 함" },
      ],
    },
  ],
  defaults: { check: "on" },
  steps: (p) => {
    const on = p.check !== "off";
    const u = host("user", uv(-7, -3), "일반 사용자", { labelPos: "front" });
    const atk = attacker("atk", uv(-7, 3), "해커", { labelPos: "front" });
    const s = server("srv", uv(0, 0), "백엔드", { tone: "l7", sub: on ? "입력 검증" : "검증 없음" });
    const d = db("db", uv(6, 0), "DB", { labelPos: "front" });
    const base: Entity[] = [u, atk, s, d, pipe("p1", s, d)];
    return [
      {
        title: "원격 사용자",
        body: "서버에 들어오는 원격 입력에는 일반 사용자와 해커가 섞여 있다. 서버는 누가 보낸 것인지 미리 알 수 없다.",
        changed: [["+", "원격 입력 두 갈래"]],
        focus: ["user", "atk", "srv"],
        controls: ["check"],
        entities: [...base, wire("a", u, s, "req", "정상 입력"), wire("b", atk, s, "bad", "조작된 입력")],
        tiles: [t("입력 검증", on ? "함" : "안 함", on ? "res" : "bad"), t("DB 상태", "—")],
      },
      {
        title: on ? "검증으로 거름" : "그대로 실행",
        body: on
          ? "백엔드가 입력을 검증해 조작된 입력을 거른다. DB까지 가지 않는다."
          : "검증 없이 받으면 조작된 입력이 그대로 DB까지 간다.",
        key: "원격 입력은 무조건 검증한다. 협상할 수 없는 개발자의 의무다.",
        changed: [["~", on ? "조작 입력 차단" : "DB 오염"]],
        focus: on ? ["srv"] : ["db", "c"],
        controls: ["check"],
        entities: on
          ? [...base, wire("b", atk, s, "bad", "조작된 입력", { fail: true })]
          : [...base.map((e) => (e === d ? { ...d, emphasis: "alert" as const } : e)), wire("c", s, d, "bad", "조작된 쿼리")],
        tiles: [t("입력 검증", on ? "함" : "안 함", on ? "res" : "bad"), t("DB 상태", on ? "안전" : "오염", on ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 2절 워터링 홀
const scene2: SceneDef = {
  badge: "과정",
  steps: () => {
    const atk = attacker("atk", uv(-8, 0), "해커", { labelPos: "front" });
    const corp = box("corp", uv(5, -3), [2.2, 2.2, 1.6], "l3", "대기업", { icon: "firewall", sub: "보안 강함" });
    const site = server("site", uv(-1, 4), "협력사 사이트", { tone: "l7", sub: "보안 허술", labelPos: "front" });
    const emp = host("emp", uv(5, 4), "협력사 직원", { labelPos: "front" });
    const base: Entity[] = [atk, corp, site, emp];
    return [
      {
        title: "정면은 막힘",
        body: "보안이 잘된 대기업은 정면으로 뚫기 어렵다.",
        changed: [["+", "정면 공격 실패"]],
        focus: ["corp", "a"],
        entities: [...base, wire("a", atk, corp, "bad", "직접 공격", { fail: true })],
        tiles: [t("공격 대상", "대기업"), t("결과", "실패", "res")],
      },
      {
        title: "물웅덩이에 덫",
        body: "대신 협력사 직원이 자주 들르는 허술한 사이트에 악성 코드를 심어 두고 기다린다. 동물이 모이는 물웅덩이에 숨어 있는 것과 같다.",
        changed: [["+", "허술한 사이트에 덫"]],
        focus: ["site", "b"],
        entities: [...base.map((e) => (e === site ? { ...site, emphasis: "alert" as const } : e)), wire("b", atk, site, "bad", "악성 코드 심기")],
        tiles: [t("공격 대상", "협력사 사이트", "warn"), t("결과", "대기 중")],
      },
      {
        title: "직원을 통해 침투",
        body: "직원이 평소처럼 사이트에 들르면 감염되고, 그 직원을 통해 대기업 안으로 들어간다. 해킹이 이렇게 기업형으로 바뀌었다.",
        key: "보안이 강한 곳은 주변의 약한 곳을 통해 뚫린다.",
        changed: [["+", "직원 감염 → 내부 침투"]],
        focus: ["emp", "c", "d"],
        entities: [...base.map((e) => (e === emp ? { ...emp, emphasis: "alert" as const } : e)), wire("c", site, emp, "bad", "방문 → 감염"), wire("d", emp, corp, "bad", "내부 접속")],
        tiles: [t("공격 대상", "협력사 직원", "warn"), t("결과", "내부 침투", "bad")],
      },
    ];
  },
};

// =========================================================================== 3절 드라이브 바이 다운로드
const scene3: SceneDef = {
  badge: "과정",
  steps: () => {
    const b = host("br", uv(-9, 0), "사용자 브라우저", { labelPos: "front" });
    const land = server("land", uv(-3, 0), "랜딩", { tone: "l7", sub: "처음 들른 페이지" });
    const hop = server("hop", uv(3, 0), "호핑", { tone: "warn", sub: "경유지" });
    const repo = server("repo", uv(9, 0), "리포지토리", { tone: "bad", sub: "악성 코드" });
    const base: Entity[] = [b, land, hop, repo, pipe("p1", b, land), pipe("p2", land, hop), pipe("p3", hop, repo)];
    return [
      {
        title: "랜딩 → 호핑",
        body: "사용자는 평범한 페이지(랜딩)에 들어갔을 뿐이다. 페이지 안의 리소스가 다른 곳(호핑)을 거쳐 가도록 숨겨져 있다.",
        changed: [["+", "숨은 리소스 요청"]],
        focus: ["land", "hop", "a"],
        entities: [...base, wire("a", land, hop, "warn", "리소스 경유")],
        tiles: [t("사용자가 누른 것", "없음"), t("감염", "아직")],
      },
      {
        title: "리포지토리에서 내려옴",
        body: "호핑이 악성 코드 저장소(리포지토리)로 이어 주고, 악성 코드가 사용자 PC로 내려온다. 접속만 했는데 감염된다.",
        key: "한 화면을 이루는 리소스가 엉뚱한 곳에서 올 수 있다.",
        changed: [["+", "악성 코드 다운로드"]],
        focus: ["repo", "b"],
        entities: [...base.map((e) => (e === b ? { ...b, emphasis: "alert" as const } : e)), wire("b", repo, b, "bad", "악성 코드")],
        tiles: [t("사용자가 누른 것", "없음"), t("감염", "됨", "bad")],
      },
    ];
  },
};

// =========================================================================== 4절 SOP
const scene4: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "to",
      label: "요청 대상",
      options: [
        { value: "same", label: "같은 출처 (www)" },
        { value: "cross", label: "다른 출처 (api)" },
      ],
    },
  ],
  defaults: { to: "cross" },
  steps: (p) => {
    const cross = p.to === "cross";
    const base: Entity[] = [br(), www(), api(), pipe("p1", br(), www()), pipe("p2", br(), api())];
    return [
      {
        title: "현재 페이지",
        body: "브라우저는 www.nullnull.co.kr 페이지를 보고 있다. 이 페이지의 출처가 판단 기준이다.",
        changed: [["+", "기준 출처 = www"]],
        focus: ["www", "a"],
        controls: ["to"],
        entities: [...base, wire("a", www(), br(), "res", "HTML · JS")],
        tiles: [t("기준 출처", "www", "l7"), t("SOP 판정", "—")],
      },
      {
        title: cross ? "다른 출처 요청" : "같은 출처 요청",
        body: cross
          ? "페이지의 스크립트가 다른 출처(api)에 요청한다. 요청은 서버까지 가지만, 브라우저는 그 응답을 스크립트가 읽도록 허용하지 않는다."
          : "같은 출처(www)에 다시 요청하면 브라우저는 그대로 허용한다.",
        key: "SOP는 출처가 다른 응답을 스크립트가 읽지 못하게 브라우저가 기본 차단하는 정책이다.",
        changed: [["~", cross ? "다른 출처 → 응답 읽기 차단" : "같은 출처 → 허용"]],
        focus: cross ? ["br", "c"] : ["www", "b"],
        controls: ["to"],
        entities: [...base, ...(cross
            ? [wire("b", br(), api(), "req", "fetch → api", { lane: -1 }), wire("c", api(), br(), "bad", "응답 읽기 차단", { lane: 1, fail: true })]
            : [wire("b", br(), www(), "req", "fetch → www", { lane: 1 })])],
        tiles: [t("기준 출처", "www", "l7"), t("SOP 판정", cross ? "읽기 차단" : "허용", cross ? "bad" : "res")],
      },
    ];
  },
};

// =========================================================================== 5절 출처 비교
type Cmp = "path" | "p443" | "http" | "host" | "port";
const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "url",
      label: "비교할 주소",
      options: [
        { value: "path", label: "경로만 다름" },
        { value: "p443", label: ":443 명시" },
        { value: "http", label: "http" },
        { value: "host", label: "api 호스트" },
        { value: "port", label: ":8080" },
      ],
    },
  ],
  defaults: { url: "host" },
  steps: (p) => {
    const c = (p.url as Cmp) || "host";
    const m: Record<Cmp, { cells: [string, string, string]; diff: number[]; url: string }> = {
      path: { cells: ["https", "www", "443"], diff: [], url: "https://www…/courses" },
      p443: { cells: ["https", "www", "443"], diff: [], url: "https://www…:443/api" },
      http: { cells: ["http", "www", "80"], diff: [0, 2], url: "http://www…" },
      host: { cells: ["https", "api", "443"], diff: [1], url: "https://api…" },
      port: { cells: ["https", "www", "8080"], diff: [2], url: "https://www…:8080" },
    };
    const x = m[c];
    const same = x.diff.length === 0;
    const names = ["프로토콜", "호스트", "포트"];
    const cur = shelf(
      "cur",
      uv(-3, -3),
      [
        { text: "https", tone: "l7" },
        { text: "www", tone: "l7" },
        { text: "443", tone: "l7" },
      ],
      { label: "현재 페이지 출처", cell: 1.6 },
    );
    const cmp = shelf(
      "cmp",
      uv(-3, 3),
      x.cells.map((v, i) => ({ text: v, tone: (x.diff.includes(i) ? "bad" : "l7") as Tone })),
      { label: x.url, cell: 1.6 },
    );
    return [
      {
        title: "출처의 세 칸",
        body: "출처는 프로토콜 + 호스트 + 포트다. 경로는 상관없고, https에서 생략한 포트는 443이라 적은 것과 같다.",
        changed: [["+", "프로토콜 · 호스트 · 포트"]],
        focus: ["cur"],
        controls: ["url"],
        entities: [cur],
        tiles: [t("비교 칸", "3칸"), t("출처 판정", "—")],
      },
      {
        title: same ? "같은 출처" : "다른 출처",
        body: same
          ? "세 칸이 모두 같다. 경로가 다르거나 기본 포트를 적었을 뿐이면 같은 출처다."
          : c === "http"
            ? "프로토콜이 다르고, 생략한 기본 포트도 80으로 바뀐다. 셋 중 하나만 달라도 다른 출처다."
            : `다른 칸은 ${names[x.diff[0]]} 하나다. 셋 중 하나만 달라도 다른 출처다.`,
        key: "세 칸 중 하나라도 다르면 다른 출처다.",
        changed: [["~", same ? "세 칸 일치" : `${x.diff.length}칸 다름`]],
        focus: ["cmp"],
        controls: ["url"],
        entities: [cur, cmp],
        tiles: [t("비교 칸", "3칸"), t("출처 판정", same ? "같음" : "다름", same ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 6절 XSS
const scene6: SceneDef = {
  badge: "개념",
  steps: () => {
    const atk = attacker("atk", uv(-8, -3), "해커", { labelPos: "front" });
    const board = server("board", uv(0, 0), "게시판 서버", { tone: "l7" });
    const v = host("victim", uv(-8, 3), "다른 사용자", { labelPos: "front" });
    return [
      {
        title: "스크립트 주입",
        body: "해커가 게시글에 자바스크립트를 섞어 올린다. 서버가 입력을 거르지 않으면 그대로 저장된다.",
        changed: [["+", "<script> 저장"]],
        focus: ["board", "a"],
        entities: [atk, board, v, wire("a", atk, board, "bad", "<script> 글")],
        tiles: [t("주입된 스크립트", "1개", "bad"), t("실행 위치", "—")],
      },
      {
        title: "남의 브라우저에서 실행",
        body: "다른 사용자가 글을 열면 그 브라우저에서 해커의 스크립트가 실행된다. 의도하지 않은 외부 스크립트가 돌면 그 순간 해킹이다.",
        key: "XSS는 주입된 스크립트가 다른 사용자의 브라우저에서 실행되는 공격이다.",
        changed: [["+", "피해자 브라우저에서 실행"]],
        focus: ["victim", "b"],
        entities: [atk, board, { ...v, emphasis: "alert" }, wire("b", board, v, "bad", "글 + 스크립트")],
        tiles: [t("주입된 스크립트", "1개", "bad"), t("실행 위치", "피해자 브라우저", "bad")],
      },
    ];
  },
};

// =========================================================================== 7절 CSRF
const scene7: SceneDef = {
  badge: "과정",
  steps: () => {
    const base: Entity[] = [br(), bank(), evil(), pipe("p1", br(), bank()), pipe("p2", br(), evil())];
    return [
      {
        title: "은행에 로그인",
        body: "사용자가 은행에 로그인해 세션 쿠키를 받았다. 이후 은행으로 가는 요청에는 쿠키가 자동으로 붙는다.",
        changed: [["+", "세션 쿠키"]],
        focus: ["bank", "a"],
        entities: [...base, wire("a", bank(), br(), "l4", "Set-Cookie: SID")],
        tiles: [t("은행 로그인", "됨", "l4"), t("송금 요청 출처", "—")],
      },
      {
        title: "해커 페이지 방문",
        body: "로그인한 채로 해커 페이지에 들어간다. 페이지에는 은행 송금 주소로 향하는 숨은 폼이 있다.",
        changed: [["+", "숨은 폼"]],
        focus: ["evil", "b"],
        entities: [...base, wire("b", evil(), br(), "bad", "숨은 송금 폼")],
        tiles: [t("은행 로그인", "됨", "l4"), t("송금 요청 출처", "—")],
      },
      {
        title: "위조된 송금",
        body: "숨은 폼이 은행으로 송금 POST를 보내고 쿠키가 따라간다. 은행은 로그인한 사용자의 정상 요청으로 보고 처리한다.",
        key: "CSRF는 로그인 상태를 악용해 사용자가 원하지 않는 요청을 보내게 한다.",
        changed: [["+", "쿠키 붙은 송금 POST"]],
        focus: ["bank", "c"],
        entities: [...base.map((e) => (e.id === "bank" ? { ...bank(), emphasis: "alert" as const } : e)), wire("c", br(), bank(), "bad", "POST /transfer + 쿠키")],
        tiles: [t("은행 로그인", "됨", "l4"), t("송금 요청 출처", "evil.com", "bad"), t("은행 판정", "정상 처리", "bad")],
      },
    ];
  },
};

// =========================================================================== 8절 응답 읽기 차단
const scene8: SceneDef = {
  badge: "과정",
  steps: () => {
    const base: Entity[] = [br(), bank(), evil(), pipe("p1", br(), bank()), pipe("p2", br(), evil())];
    return [
      {
        title: "요청은 감",
        body: "해커 페이지의 스크립트가 은행 계좌 조회를 요청한다. 요청은 쿠키와 함께 서버까지 가고 응답도 돌아온다.",
        changed: [["+", "요청 · 응답"]],
        focus: ["bank", "a", "b"],
        entities: [...base, wire("a", br(), bank(), "req", "GET /account", { lane: -1 }), wire("b", bank(), br(), "res", "계좌 정보", { lane: 1 })],
        tiles: [t("서버 도착", "도착"), t("스크립트 읽기", "—")],
      },
      {
        title: "읽기 단계에서 막힘",
        body: "브라우저는 다른 출처 응답을 해커 스크립트가 읽지 못하게 막는다. SOP의 핵심 목적은 다른 출처 데이터 탈취 방지다.",
        key: "SOP는 요청이 아니라 응답 읽기를 막는다.",
        changed: [["~", "응답 읽기 차단"]],
        focus: ["br", "c"],
        entities: [...base, wire("c", br(), evil(), "bad", "응답 넘기기", { fail: true }), tag("t-b", above(br(), 1.0), "SOP: 읽기 차단", "l7")],
        tiles: [t("서버 도착", "도착"), t("스크립트 읽기", "차단", "res")],
      },
    ];
  },
};

// =========================================================================== 9절 CORS
const scene9: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "cors",
      label: "API 서버 CORS",
      options: [
        { value: "off", label: "설정 없음" },
        { value: "on", label: "www 허용" },
      ],
    },
  ],
  defaults: { cors: "on" },
  steps: (p) => {
    const on = p.cors === "on";
    const base: Entity[] = [br(), www(), api({ sub: on ? "CORS: www 허용" : "CORS 없음" }), pipe("p1", br(), www()), pipe("p2", br(), api())];
    return [
      {
        title: "출처가 갈린 모던 웹",
        body: "모던 웹은 화면을 주는 프런트(www)와 데이터를 주는 API(api)의 출처가 다르다. SOP만 있으면 내 서비스끼리도 막힌다.",
        changed: [["+", "프런트 · API 분리"]],
        focus: ["www", "api"],
        controls: ["cors"],
        entities: [...base, wire("a", www(), br(), "res", "화면")],
        tiles: [t("기본 정책", "차단 (화이트리스트)"), t("API 응답 읽기", "—")],
      },
      {
        title: on ? "믿을 출처 추가" : "설정 없음",
        body: on
          ? "API 서버가 www를 믿을 출처로 알려 주면 브라우저는 www 페이지의 스크립트가 응답을 읽게 허용한다."
          : "CORS 설정이 없으면 www 페이지도 api 응답을 읽지 못한다.",
        key: "CORS는 기본 차단 위에 서버가 믿을 출처를 추가하는 설정이다.",
        changed: [["~", on ? "www 허용" : "차단 유지"]],
        focus: ["api", "b"],
        controls: ["cors"],
        entities: [...base, wire("b", api(), br(), on ? "res" : "bad", on ? "JSON (허용)" : "JSON (폐기)", { fail: !on })],
        tiles: [t("기본 정책", "차단 (화이트리스트)"), t("API 응답 읽기", on ? "허용" : "차단", on ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 10절 API 서버의 CORS 설정
const scene10: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "from",
      label: "요청한 페이지",
      options: [
        { value: "www", label: "www.nullnull.co.kr" },
        { value: "evil", label: "evil.com" },
      ],
    },
  ],
  defaults: { from: "www" },
  steps: (p) => {
    const ok = p.from !== "evil";
    const a = api({ sub: "Allow-Origin: www" });
    const base: Entity[] = [br(), www(), a, evil(), pipe("p2", br(), a)];
    return [
      {
        title: "서버 코드는 실행",
        body: `${ok ? "www" : "evil.com"} 페이지의 스크립트가 api를 호출한다. CORS와 상관없이 API 서버 코드는 실행되고 응답이 온다.`,
        changed: [["+", "fetch → api"]],
        focus: ["api", "a"],
        controls: ["from"],
        entities: [...base, wire("a", br(), a, "req", "fetch /api/users")],
        tiles: [t("요청 출처", ok ? "www" : "evil.com", ok ? "l7" : "bad"), t("API 응답 읽기", "—")],
      },
      {
        title: "브라우저가 비교",
        body: ok
          ? "응답의 Access-Control-Allow-Origin이 www다. 현재 페이지 출처와 같아 스크립트가 응답을 읽는다."
          : "응답의 Access-Control-Allow-Origin은 www인데 현재 페이지는 evil.com이다. 브라우저가 응답을 버리고 스크립트를 멈춘다.",
        key: "허용 목록은 서버가 응답에 싣고, 비교와 폐기는 브라우저가 한다.",
        changed: [["~", ok ? "목록에 있음" : "목록에 없음 → 폐기"]],
        focus: ["br", "b"],
        controls: ["from"],
        entities: [...base, wire("b", a, br(), ok ? "res" : "bad", ok ? "JSON → 읽기" : "JSON → 폐기", { fail: !ok })],
        tiles: [t("요청 출처", ok ? "www" : "evil.com", ok ? "l7" : "bad"), t("API 응답 읽기", ok ? "허용" : "차단", ok ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 11절 SOP의 한계와 Preflight
const scene11: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "pre",
      label: "요청 종류",
      options: [
        { value: "no", label: "폼 POST (단순 요청)" },
        { value: "yes", label: "JSON POST (Preflight)" },
      ],
    },
  ],
  defaults: { pre: "no" },
  steps: (p) => {
    const pre = p.pre === "yes";
    const d = db("db", uv(11, -4), "DB", { labelPos: "front" });
    const cli = box("curl", uv(-1, -4), [1.6, 1.6, 1.0], "neutral", "curl · 서버 간 호출", { icon: "process", labelPos: "front" });
    const base: Entity[] = [br(), evil(), api(), d, pipe("p2", br(), api()), pipe("p3", api(), d)];
    return [
      {
        title: pre ? "먼저 물어봄" : "바로 실행",
        body: pre
          ? "JSON 본문이나 Authorization 헤더가 붙은 요청이면 브라우저가 자동으로 OPTIONS를 먼저 보낸다(Preflight). 허용되지 않으면 실제 요청은 보내지 않는다."
          : "폼 형식 POST 같은 단순 요청은 Preflight 없이 바로 서버로 가서 코드가 실행된다. 응답만 버릴 뿐 DB는 이미 바뀌었을 수 있다.",
        key: "SOP는 응답 읽기만 막는다. 서버 코드 실행은 막지 못한다.",
        changed: [["~", pre ? "OPTIONS 거절 → 실제 요청 안 감" : "서버 코드 실행"]],
        focus: pre ? ["api", "a"] : ["db", "c"],
        controls: ["pre"],
        entities: pre
          ? [...base, wire("a", br(), api(), "bad", "OPTIONS /api/users", { fail: true })]
          : [...base.map((e) => (e === d ? { ...d, emphasis: "alert" as const } : e)), wire("a", br(), api(), "req", "폼 POST /api/users"), wire("c", api(), d, "bad", "테이블 변경")],
        tiles: [t("서버 코드 실행", pre ? "안 함" : "실행", pre ? "res" : "bad"), t("DB 상태", pre ? "그대로" : "바뀜", pre ? "res" : "bad")],
      },
      {
        title: "브라우저 밖",
        body: "SOP는 브라우저 정책이다. curl, Postman, 서버 간 호출, 모바일 앱에는 SOP가 없다. 서버는 이런 호출도 따로 막아야 한다.",
        changed: [["+", "브라우저 밖 호출"]],
        focus: ["curl", "b"],
        entities: [...base, cli, wire("b", cli, api(), "warn", "SOP 없음")],
        tiles: [t("서버 코드 실행", "실행", "bad"), t("SOP 적용", "브라우저만", "warn")],
      },
    ];
  },
};

// =========================================================================== 12절 비기능 요구사항
const scene12: SceneDef = {
  badge: "보충",
  steps: () => {
    const dev = host("dev", uv(-6, 0), "개발자 · AI", { labelPos: "front" });
    const req = shelf(
      "req",
      uv(1, 0),
      [
        { text: "SOP", tone: "l7" },
        { text: "CSRF", tone: "l7" },
        { text: "XSS", tone: "l7" },
      ],
      { label: "보안 요구사항", cell: 1.3 },
    );
    return [
      {
        title: "명시해서 요구",
        body: "웹 보안 대응은 기능에 드러나지 않는 비기능 요구사항이다. 개발자나 AI에게 명시해 요구하고, 지침으로 저장해 두게 한다.",
        key: "말하지 않으면 빠진다. 보안은 요구사항으로 적는다.",
        changed: [["+", "보안 요구사항 3개"]],
        focus: ["req"],
        entities: [dev, req, wire("a", req, dev, "l7", "지침으로 저장")],
        tiles: [t("요구사항 종류", "비기능"), t("항목", "3개")],
      },
    ];
  },
};

// =========================================================================== 13절 CSRF 토큰
const scene13: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "who",
      label: "송금 요청",
      options: [
        { value: "user", label: "은행 폼에서" },
        { value: "evil", label: "해커 숨은 폼에서" },
      ],
    },
  ],
  defaults: { who: "evil" },
  steps: (p) => {
    const bad = p.who === "evil";
    const b = bank({ sub: "세션: csrf=x7k9…" });
    const base: Entity[] = [br(), b, evil(), pipe("p1", br(), b), pipe("p2", br(), evil())];
    return [
      {
        title: "토큰 발급",
        body: "서버가 예측할 수 없는 랜덤 값(CSRF 토큰)을 만들어 세션에 저장하고, 송금 폼에 숨겨 내려준다.",
        changed: [["+", "_csrf=x7k9…"]],
        focus: ["bank", "a"],
        controls: ["who"],
        entities: [...base, wire("a", b, br(), "l4", "폼 + _csrf")],
        tiles: [t("토큰 일치", "—"), t("송금 처리", "—")],
      },
      {
        title: bad ? "토큰 없음 → 거부" : "토큰 일치 → 처리",
        body: bad
          ? "해커의 숨은 폼은 쿠키는 실어 보내도 랜덤 토큰은 맞출 수 없다. 서버가 세션 값과 비교해 거부한다."
          : "은행 폼에서 보낸 요청에는 토큰이 들어 있다. 세션 값과 같아 송금을 처리한다.",
        key: "실무는 SameSite 쿠키 + CSRF 토큰 + Origin 검증을 조합한다.",
        changed: [["~", bad ? "토큰 불일치" : "토큰 일치"]],
        focus: ["bank", "b"],
        controls: ["who"],
        entities: [...base, wire("b", br(), b, bad ? "bad" : "req", bad ? "POST + 쿠키 (토큰 없음)" : "POST + 쿠키 + _csrf", { fail: bad })],
        tiles: [t("토큰 일치", bad ? "불일치" : "일치", bad ? "bad" : "res"), t("송금 처리", bad ? "거부" : "처리", bad ? "res" : undefined)],
      },
    ];
  },
};

// =========================================================================== 질의응답 (질문 없음 → 정리)
const sceneQa: SceneDef = {
  badge: "정리",
  steps: () => {
    const a = box("k-sop", uv(-6, 0), [1.8, 1.8, 1.0], "l7", "SOP", { sub: "브라우저 기본 차단", labelPos: "front" });
    const b = box("k-cors", uv(0, 0), [1.8, 1.8, 1.0], "res", "CORS", { sub: "믿을 출처 추가", labelPos: "front" });
    const c = box("k-csrf", uv(6, 0), [1.8, 1.8, 1.0], "bad", "CSRF", { sub: "토큰 · SameSite · Origin", labelPos: "front" });
    return [
      {
        title: "세 가지 정리",
        body: "이번 강의에는 채팅 질문이 없었다. SOP는 다른 출처 응답 읽기를 막고, CORS는 그 위에 믿을 출처를 열고, CSRF는 토큰 조합으로 막는다.",
        changed: [["+", "SOP · CORS · CSRF"]],
        focus: ["k-sop", "k-cors", "k-csrf"],
        entities: [a, b, c],
        tiles: [t("정리 항목", "3개"), t("채팅 질문", "0개")],
      },
    ];
  },
};

export const webSecurity: LessonScenes = {
  complete: true,
  sections: {
    "1": scene1,
    "2": scene2,
    "3": scene3,
    "4": scene4,
    "5": scene5,
    "6": scene6,
    "7": scene7,
    "8": scene8,
    "9": scene9,
    "10": scene10,
    "11": scene11,
    "12": scene12,
    "13": scene13,
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "웹 보안",
        body: "사용자 브라우저, 프런트, API 서버, 은행, 해커 페이지의 관계를 본다.",
        entities: [br(), www(), api(), bank(), evil()],
        tiles: [t("기준 출처", "www", "l7")],
      },
    ],
  },
};
