// 20강 HTTP와 REST API — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 같은 배역은 같은 id와 좌표를 유지하고 상태만 바꾼다.
import type { Entity, LessonScenes, SceneDef, Step, Tile, Tone } from "../types";
import { above, box, db, host, server, shelf, tag, wire, type Opt } from "../kit";

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// ---- 공통 배치: 왼쪽 클라이언트, 가운데 웹 서버, 오른쪽 DB (같은 행에 놓아 직선 배선) ----
const AT_B: [number, number] = [0, 4];
const AT_W: [number, number] = [4.6, 4];
const AT_D: [number, number] = [9.2, 4];

const browser = (label = "브라우저", o: Opt = {}) => host("browser", AT_B, label, { labelPos: "front", ...o });
const web = (label = "웹 서버", o: Opt = {}) => server("web", AT_W, label, { tone: "l7", labelPos: "front", ...o });
const store = (o: Opt = {}) => db("db", AT_D, "DB", { labelPos: "front", ...o });

// =========================================================================== 1절: 리소스, 호스트, 프로토콜
const scene1: SceneDef = {
  badge: "개념",
  steps: () => {
    const user = (o: Opt = {}) => host("user", AT_B, "일반 사용자", { labelPos: "front", ...o });
    const admin = (o: Opt = {}) => host("admin", [4.6, 8], "관리자", { labelPos: "front", ...o });
    const srv = (sub: string, o: Opt = {}) => server("web", AT_W, "웹 서버", { tone: "l7", sub, ...o });
    return [
      {
        title: "정적 파일",
        body: "웹의 리소스는 원래 정적인 파일이다. 일반 사용자가 리소스에 접근하는 목적은 읽기(read)다.",
        changed: [["+", "일반 사용자 → 파일 읽기"]],
        focus: ["user", "web", "read"],
        entities: [user(), admin({ emphasis: "dim" }), srv("a.html · 정적 파일"), wire("read", user(), srv(""), "req", "읽기 (read)")],
        tiles: [t("리소스", "파일 (정적)"), t("일반 사용자", "읽기만", "res")],
      },
      {
        title: "관리자 쓰기",
        body: "관리자는 쓰기(write), 즉 변경도 할 수 있어야 한다. 그래야 일반 사용자가 읽는 리소스가 그때그때 바뀐다.",
        changed: [["+", "관리자 → 쓰기"], ["~", "파일 내용이 바뀜"]],
        focus: ["admin", "web", "write"],
        entities: [user({ emphasis: "dim" }), admin(), srv("a.html · 관리자가 변경"), wire("write", admin(), srv(""), "req", "쓰기 (write)")],
        tiles: [t("리소스", "파일 (관리자가 변경)"), t("관리자", "쓰기도 가능", "warn")],
      },
      {
        title: "REST API",
        body: "읽기와 쓰기 처리를 애플리케이션 프로그래밍 인터페이스 형태로 만든 것이 REST API다. 이번 시간은 HTTP 프로토콜 자체와 리소스 관점의 REST API를 본다.",
        key: "읽기·쓰기 처리를 API로 만든 것이 REST API다.",
        changed: [["~", "웹 서버: 읽기·쓰기를 API로 처리"]],
        focus: ["web"],
        entities: [
          user(), admin(), srv("REST API"),
          wire("read", user(), srv(""), "req", "읽기 API"),
          wire("write", admin(), srv(""), "req", "쓰기 API"),
        ],
        tiles: [t("리소스", "API로 처리", "l7"), t("일반 사용자", "읽기만", "res"), t("관리자", "쓰기도 가능", "warn")],
      },
    ];
  },
};

// =========================================================================== 2절: 웹의 창시자와 하이퍼링크
const scene2: SceneDef = {
  badge: "개념",
  steps: () => {
    const size: [number, number, number] = [1.6, 1.6, 0.7];
    const A = box("paper-a", [0, 4], size, "paper", "논문 A", { labelPos: "front" });
    const B = box("paper-b", [4.2, 4], size, "paper", "논문 B", { labelPos: "front" });
    const C = box("paper-c", [8.4, 4], size, "paper", "논문 C", { labelPos: "front" });
    const papers = [A, B, C];
    return [
      {
        title: "참고 문헌",
        body: "논문 끝에는 항상 참고 문헌이 있어 A를 보다가 B, B를 보다가 C를 봐야 한다. 꼬리에 꼬리를 무는 구조다.",
        changed: [["+", "A → B → C 참고 문헌"]],
        focus: ["paper-a", "paper-b", "paper-c"],
        entities: [...papers, wire("r1", A, B, "l7", "참고 문헌"), wire("r2", B, C, "l7", "참고 문헌")],
        tiles: [t("문서 사이 관계", "참고 문헌 (링크)"), t("문서 형식", "ASCII 텍스트")],
      },
      {
        title: "텍스트의 한계",
        body: "당시 데이터는 전부 ASCII 텍스트였고 표도 문자로 그렸다. 그 상태로는 검색도, 문서 사이를 오가기도 불편하다.",
        changed: [["+", "ASCII 텍스트 문서"], ["~", "문서 이동: 직접 찾아감"]],
        focus: ["doc", "find"],
        entities: [
          ...papers,
          shelf("doc", [3.0, 0.4], [{ text: "ASCII 텍스트", tone: "paper" }, { text: "표도 문자로", tone: "paper" }], { cell: 1.6, label: "당시 문서" }),
          wire("find", A, B, "bad", "직접 찾아감", { fail: true }),
        ],
        tiles: [t("문서 형식", "ASCII 텍스트"), t("링크", "직접 찾아감", "bad")],
      },
      {
        title: "콘텐츠·태그",
        body: "일반 텍스트로는 링크를 구현할 수 없어서 콘텐츠와 태그(tag)를 분리했다. 태그에는 콘텐츠를 어떻게 표현할지 서술한다.",
        changed: [["~", "문서: 콘텐츠 + 태그"]],
        focus: ["doc"],
        entities: [
          ...papers,
          shelf("doc", [3.0, 0.4], [{ text: "콘텐츠", tone: "paper" }, { text: "태그", tone: "l7" }], { cell: 1.6, label: "콘텐츠와 태그 분리" }),
        ],
        tiles: [t("문서 형식", "콘텐츠 + 태그", "l7"), t("링크", "태그로 구현", "l7")],
      },
      {
        title: "클릭 한 번",
        body: "링크가 태그가 되면 클릭 한 번에 다음 문서가 열린다. 이 문서를 TCP/IP로 쉽고 빠르게 주고받게 한 것이 HTML과 HTTP, 곧 웹이다.",
        key: "참고 문헌 링크를 태그로 구현한 것이 웹이다.",
        changed: [["+", "A → B 클릭 한 번"]],
        focus: ["click", "paper-b"],
        entities: [
          ...papers,
          shelf("doc", [3.0, 0.4], [{ text: "콘텐츠", tone: "paper" }, { text: "태그 (링크)", tone: "l7" }], { cell: 1.6, label: "콘텐츠와 태그 분리" }),
          wire("click", A, B, "res", "클릭 한 번"),
        ],
        tiles: [t("문서 형식", "콘텐츠 + 태그", "l7"), t("링크", "클릭 한 번", "res")],
      },
    ];
  },
};

// =========================================================================== 3절: HTTP 1.0 기본 구조
const scene3: SceneDef = {
  badge: "과정",
  steps: () => {
    const B = browser();
    const W = web("웹 서버", { sub: "/a.html 파일" });
    return [
      {
        title: "TCP 연결",
        body: "브라우저는 주소창의 URL을 받으면 먼저 알아서 TCP 연결을 한다. 초기 웹 서비스는 HTTP 1.0이다.",
        changed: [["+", "TCP 연결"]],
        focus: ["browser", "web", "tcp"],
        entities: [B, W, wire("tcp", B, W, "l4", "TCP 연결")],
        tiles: [t("TCP 연결", "연결됨", "l4"), t("HTTP 버전", "1.0")],
      },
      {
        title: "GET 요청",
        body: "브라우저가 URL에 담긴 서버와 디렉터리 경로로 GET 요청을 보낸다. 가져올 리소스는 a.html이다.",
        changed: [["+", "GET /a.html →"]],
        focus: ["browser", "get"],
        entities: [B, W, wire("get", B, W, "req", "GET /a.html HTTP/1.0")],
        tiles: [t("TCP 연결", "연결됨", "l4"), t("요청", "GET /a.html", "req")],
      },
      {
        title: "HTML 수신",
        body: "서버가 문서를 보내 주면 요청 하나가 끝나고 연결이 종료된다. 이때 오는 것은 텍스트와 태그가 섞인 HTML이다.",
        changed: [["+", "← 200 OK + HTML"], ["~", "TCP 연결: 종료"]],
        focus: ["web", "res"],
        entities: [B, W, wire("res", W, B, "res", "HTTP/1.0 200 OK + HTML")],
        tiles: [t("TCP 연결", "종료", "warn"), t("응답", "200 OK + HTML", "res")],
      },
      {
        title: "파싱·렌더링",
        body: "브라우저는 받은 HTML에서 텍스트와 태그를 분리(파싱)하고, 의미를 조합해 화면에 그린다(렌더링). 브라우저는 원격지 문서 뷰어다.",
        key: "브라우저 = 원격지 문서 뷰어. 내 PC가 아닌 인터넷 너머의 문서를 본다.",
        changed: [["+", "파싱 결과: 텍스트 · 태그"]],
        focus: ["parsed", "browser"],
        entities: [
          B, W,
          shelf("parsed", [0.2, 0.6], [{ text: "텍스트", tone: "paper" }, { text: "태그", tone: "l7" }], { cell: 1.5, label: "파싱 (파서)" }),
          tag("render", above(B, 1.0), "렌더링 (렌더러)", "l7"),
        ],
        tiles: [t("처리", "파싱 → 렌더링", "l7"), t("브라우저", "원격지 문서 뷰어")],
      },
    ];
  },
};

// =========================================================================== 4절: HTTP 요청 헤더 읽기
const FIELDS: Record<string, { value: string; mean: string; body: string }> = {
  "Host": { value: "www.cheezburger.com", mean: "접속할 호스트", body: "Host는 접속할 호스트를 가리키며, IP가 아니라 이름이 들어간다." },
  "User-Agent": { value: "Mozilla/5.0 … Firefox/16.0", mean: "요청을 보낸 브라우저와 운영체제", body: "User-Agent는 요청을 보낸 브라우저와 운영체제를 알린다." },
  "Accept-Encoding": { value: "gzip, deflate", mean: "압축해 보내면 풀어서 보겠다", body: "Accept-Encoding은 이 방식으로 압축해 보내면 풀어서 보겠다는 뜻이다. 네트워크가 비쌌기 때문에 압축해서 보낸다." },
  "Referer": { value: "http://www.google.com/url?…", mean: "어디에서 넘어왔나", body: "Referer는 어디에서 넘어왔는지를 알린다. 구글 검색 결과를 클릭해 넘어왔다. 이름에 R이 하나 빠진 오타가 그대로 표준이 됐다." },
};
const FIELD_NAMES = Object.keys(FIELDS);

const scene4: SceneDef = {
  badge: "개념",
  controls: [{ kind: "toggle", id: "field", label: "헤더 필드", options: FIELD_NAMES.map((f) => ({ value: f, label: f })) }],
  defaults: { field: "Host" },
  steps: ({ field }) => {
    const f = String(field);
    const info = FIELDS[f] ?? FIELDS["Host"];
    const B = browser();
    const W = web();
    const reqline = (tone: Tone) =>
      shelf("reqline", [-1.4, -5.6], [{ text: "GET", tone: "req" }, { text: "/", tone }, { text: "HTTP/1.1", tone: "l4" }], { cell: 1.3, label: "요청 첫 줄" });
    const hdr = (sel?: string) =>
      shelf("hdr", [0.2, -2.0], FIELD_NAMES.map((n) => ({ text: n, tone: (sel ? (n === sel ? "req" : "paper") : "l7") as Tone })), { cell: 2.4, label: "헤더 (필드: 값)" });
    return [
      {
        title: "요청 첫 줄",
        body: "요청의 첫 줄은 메서드, 경로, 프로토콜 버전 순서다. GET이 HTTP 메서드이고, /는 URI가 될 수 있는 위치 정보다. 전부 ASCII 텍스트라 사람이 읽을 수 있다.",
        changed: [["+", "GET / HTTP/1.1"]],
        focus: ["reqline", "req"],
        entities: [B, W, reqline("l7"), wire("req", B, W, "req", "GET / HTTP/1.1")],
        tiles: [t("메서드", "GET", "req"), t("프로토콜 버전", "HTTP/1.1", "l4"), t("전송 형식", "ASCII 텍스트")],
      },
      {
        title: "헤더 줄",
        body: "첫 줄 아래에는 필드: 값 형식의 헤더 줄이 이어진다. 문자열이라 길이가 가변이어서 분석은 조금 까다롭지만 유연하다.",
        changed: [["+", "헤더: Host · User-Agent · Accept-Encoding · Referer"]],
        focus: ["hdr"],
        entities: [B, W, reqline("l7"), hdr()],
        tiles: [t("헤더 형식", "필드: 값"), t("전송 형식", "ASCII 텍스트")],
      },
      {
        title: "필드 뜻",
        body: info.body,
        key: "Referer는 어디에서 왔는지, Host는 어디로 가는지를 알린다.",
        changed: [["~", `선택한 필드: ${f}`]],
        controls: ["field"],
        focus: ["hdr"],
        entities: [B, W, reqline("l7"), hdr(f)],
        tiles: [t("필드", f, "req"), t("화면의 값", info.value), t("뜻", info.mean)],
      },
    ];
  },
};

// =========================================================================== 5절: 응답 헤더, 파싱과 렌더링
const scene5: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "code",
      label: "응답 코드",
      options: [{ value: "200", label: "200 OK" }, { value: "404", label: "404 Not Found" }],
    },
  ],
  defaults: { code: "200" },
  steps: ({ code }) => {
    const ok = String(code) !== "404";
    const B = browser();
    const W = web();
    // 고른 응답 코드는 모든 단계의 첫 줄과 타일에 그대로 남는다.
    const codeText = ok ? "200 OK" : "404 Not Found";
    const codeTone: Tone = ok ? "res" : "bad";
    const codeTile = t("응답 코드", codeText, codeTone);
    const resp = (tones: Tone[], first = `HTTP/1.1 ${codeText}`, firstTone: Tone = codeTone) =>
      shelf(
        "resp",
        [0.2, 0.4],
        [
          { text: first, tone: firstTone },
          { text: "헤더 줄", tone: tones[0] },
          { text: "\\r\\n \\r\\n", tone: tones[1] },
          { text: "본문", tone: tones[2] },
        ],
        { cell: 1.6, label: "응답" },
      );
    return [
      {
        title: "응답 첫 줄",
        body: ok
          ? "응답은 항상 HTTP/1.1 200 OK 꼴의 첫 줄로 시작한다. 가운데 응답 코드는 달라질 수 있다."
          : "에러가 나면 400번대, 예를 들어 404 Not Found가 온다. 응답 첫 줄의 꼴은 같고 가운데 응답 코드만 달라진다.",
        changed: [["+", ok ? "← HTTP/1.1 200 OK" : "← HTTP/1.1 404 Not Found"]],
        controls: ["code"],
        focus: ["resp", "res"],
        entities: [
          B, W,
          resp(["paper", "paper", "paper"]),
          wire("res", W, B, codeTone, codeText),
        ],
        tiles: [codeTile],
      },
      {
        title: "응답 헤더",
        body: "응답 헤더에는 gzip으로 압축했으니 풀어서 보라는 Content-Encoding, 쿠키를 세팅해 주겠다는 Set-Cookie 같은 내용이 나온다. 그다음에 데이터가 나온다.",
        changed: [["+", "헤더 줄: Content-Encoding · Set-Cookie"]],
        focus: ["resp"],
        controls: ["code"],
        entities: [B, W, resp(["l7", "paper", "paper"])],
        tiles: [codeTile, t("헤더 내용", "Content-Encoding · Set-Cookie")],
      },
      {
        title: "헤더의 끝",
        body: "\\r\\n(0x0D 0x0A)이 두 번 연속 나오면 헤더가 끝나고 본문(페이로드)이 시작된다. 이 시그니처로 헤더와 페이로드를 구별한다.",
        key: "\\r\\n이 두 번 연속 나오면 헤더가 끝나고 본문이 시작된다.",
        changed: [["+", "\\r\\n \\r\\n 표지"]],
        focus: ["resp"],
        controls: ["code"],
        entities: [B, W, resp(["l7", "warn", "paper"])],
        tiles: [codeTile, t("헤더 끝 표지", "\\r\\n 두 번 (0D 0A 0D 0A)", "warn")],
      },
      {
        title: "렌더링",
        body: ok
          ? "브라우저는 헤더나 태그를 표시하지 않고, 파서가 태그와 텍스트를 분리해 콘텐츠만 뽑는다. 렌더러가 Example Page는 탭 제목에, Hello, World!는 큰 제목에 배치한다."
          : "404 응답에도 본문(오류 안내 페이지)이 올 수 있고, 같은 방식으로 파서가 태그와 텍스트를 분리해 그린다(보충). 헤더나 태그는 화면에 나오지 않는다.",
        changed: [["+", "파싱 → 렌더링"]],
        focus: ["resp", "browser"],
        controls: ["code"],
        entities: [B, W, resp(["l7", "warn", "l4"]), tag("render", above(B, 1.0), ok ? "탭 제목 · 큰 제목 · 문단" : "오류 안내 페이지 (보충)", ok ? "l7" : "bad")],
        tiles: [codeTile, t("처리", "파싱 → 렌더링", "l7"), t("화면에 나오는 것", "콘텐츠 텍스트만")],
      },
    ];
  },
};

// =========================================================================== 6절: HTTP 메서드
type MethodKind = "read" | "write" | "policy";
const METHODS: { m: string; kind: MethodKind }[] = [
  { m: "GET", kind: "read" },
  { m: "HEAD", kind: "read" },
  { m: "POST", kind: "write" },
  { m: "PUT", kind: "write" },
  { m: "PATCH", kind: "write" },
  { m: "DELETE", kind: "write" },
  { m: "OPTIONS", kind: "policy" },
];
const KIND_TONE: Record<MethodKind, Tone> = { read: "res", write: "req", policy: "l7" };
const WRITE_NAME: Record<string, string> = { POST: "생성 (create)", PUT: "전체 수정 (교체)", PATCH: "부분 수정", DELETE: "삭제" };

const scene6: SceneDef = {
  badge: "비교",
  controls: [
    { kind: "toggle", id: "method", label: "HTTP 메서드", options: METHODS.map(({ m }) => ({ value: m, label: m })) },
    { kind: "toggle", id: "who", label: "요청자", options: [{ value: "user", label: "일반 사용자" }, { value: "admin", label: "관리자" }] },
  ],
  defaults: { method: "GET", who: "user" },
  steps: ({ method, who }) => {
    const m = String(method);
    const kind = METHODS.find((x) => x.m === m)?.kind ?? "read";
    const isAdmin = who === "admin";
    const B = browser(isAdmin ? "관리자" : "일반 사용자");
    const W = web("웹 서버", { sub: "리소스 (정적 파일)" });
    const methods = (sel?: string, selTone?: Tone) =>
      shelf("methods", [0.2, -2.0], METHODS.map(({ m: n, kind: k }) => ({ text: n, tone: (sel ? (n === sel ? selTone ?? KIND_TONE[k] : "paper") : KIND_TONE[k]) as Tone })), { cell: 1.3, label: "HTTP 메서드" });

    let body: string;
    let flows: Entity[];
    let webNode = W;
    let tiles: Tile[];
    if (kind === "read") {
      body = m === "GET"
        ? "GET은 리소스를 조회(read)하며 헤더와 본문이 함께 돌아온다. 읽기는 일반 사용자에게도 열려 있다."
        : "HEAD는 GET과 같지만 헤더만 돌려받고 페이로드는 오지 않는다. 헤더로 서버 운영 방식, 지원하는 콘텐츠·인코딩, 데이터 길이를 미리 알 수 있다.";
      flows = [wire("q", B, W, "req", m, { lane: -1 }), wire("a", W, B, "res", m === "GET" ? "헤더 + 본문" : "헤더만", { lane: 1 })];
      tiles = [t("메서드", m, "res"), t("요청 종류", "읽기 (R)", "res"), t("결과", "허용", "l4")];
    } else if (kind === "policy") {
      body = "OPTIONS는 이 리소스에 어떤 메서드가 허용되는지, 즉 정책을 묻는다. 일반 사용자와 관리자 모두 물어볼 수 있다.";
      flows = [wire("q", B, W, "req", "OPTIONS", { lane: -1 }), wire("a", W, B, "res", "허용 메서드 (정책)", { lane: 1 })];
      tiles = [t("메서드", m, "l7"), t("요청 종류", "정책 조회", "l7"), t("결과", "허용", "l4")];
    } else if (isAdmin) {
      body = `${m}는 ${WRITE_NAME[m]} 요청이다. 관리자는 쓰기가 허용되어 리소스가 바뀐다.`;
      flows = [wire("q", B, W, "req", `${m} (쓰기)`)];
      webNode = web("웹 서버", { sub: "리소스 변경됨" });
      tiles = [t("메서드", m, "req"), t("요청 종류", "쓰기 (W)", "req"), t("결과", "허용", "l4")];
    } else {
      body = `일반 사용자가 ${m}로 정적 파일을 바꾸려 하면 해킹이다. 네이버 메인 페이지를 접속자가 마음대로 고치면 난리가 나므로 쓰기 메서드는 일반적이지 않다.`;
      flows = [wire("q", B, W, "bad", `${m} 쓰기 시도`, { fail: true }), tag("hack", above(W, 1.1), "해킹", "bad")];
      webNode = web("웹 서버", { sub: "리소스 (정적 파일)", emphasis: "alert" });
      tiles = [t("메서드", m, "bad"), t("요청 종류", "쓰기 (W)", "req"), t("결과", "차단 (해킹 시도)", "bad")];
    }
    return [
      {
        title: "읽기와 쓰기",
        body: "리소스에 할 수 있는 일은 읽기와 쓰기다. 읽기는 GET·HEAD, 쓰기는 생성(POST), 수정(PUT·PATCH), 삭제(DELETE)로 나뉜다. OPTIONS는 허용되는 것을 묻는다.",
        changed: [["+", "읽기 2 · 쓰기 4 · 정책 1"]],
        focus: ["methods"],
        entities: [B, W, methods()],
        tiles: [t("읽기", "GET · HEAD", "res"), t("쓰기", "POST · PUT · PATCH · DELETE", "req"), t("정책", "OPTIONS", "l7")],
      },
      {
        title: "직접 보내기",
        body,
        key: "정적 파일에 일반 사용자가 쓰기를 하면 해킹이다. 읽기는 열려 있고 쓰기는 관리자만 한다.",
        changed: [["~", `${m} · ${isAdmin ? "관리자" : "일반 사용자"}`]],
        controls: ["method", "who"],
        focus: ["methods", "browser", "web"],
        entities: [B, webNode, methods(m, kind === "write" && !isAdmin ? "bad" : undefined), ...flows],
        tiles,
      },
      {
        title: "OPTIONS",
        body: "OPTIONS로 해도 되는지 미리 찔러 보는 것을 프리플라이트(Pre-flight) 요청이라 한다. 읽기만 된다고 답하면 생성·수정·삭제는 다 안 된다는 뜻이고, CORS와 함께 나오는 것은 OPTIONS다.",
        changed: [["+", "OPTIONS → 허용 메서드 응답"]],
        focus: ["q", "a", "methods"],
        entities: [
          browser("브라우저"), W,
          shelf("methods", [0.2, -2.0], METHODS.map(({ m: n, kind: k }) => ({ text: n, tone: (n === "GET" ? "res" : n === "OPTIONS" ? "l7" : k === "write" ? "bad" : "paper") as Tone })), { cell: 1.3, label: "HTTP 메서드" }),
          wire("q", browser("브라우저"), W, "req", "OPTIONS", { lane: -1 }),
          wire("a", W, browser("브라우저"), "res", "GET만 허용 (예)", { lane: 1 }),
        ],
        tiles: [t("프리플라이트", "OPTIONS (CORS 사전 요청)", "l7"), t("허용 메서드", "GET만 (예)", "res"), t("쓰기", "모두 안 됨", "bad")],
      },
    ];
  },
};

// =========================================================================== 7절: 응답 코드와 Mixed Content
const CODES: Record<string, { name: string; band: string; body: string; tone: Tone }> = {
  "200": { name: "200 OK", band: "200번대 · 성공", body: "200 OK는 정상 처리다. 가장 흔한 응답이다.", tone: "res" },
  "403": { name: "403 Forbidden", band: "400번대 · 요청 쪽 문제", body: "403 Forbidden은 권한 없이 접근했다는 뜻이다. 일반 유저가 관리자 시스템에 접근하면 나온다.", tone: "bad" },
  "404": { name: "404 Not Found", band: "400번대 · 요청 쪽 문제", body: "404 Not Found는 없는 리소스에 접근했다는 뜻이다. 가장 많이 보는 오류다.", tone: "bad" },
  "500": { name: "500 Internal Server Error", band: "500번대 · 서버 내부 오류", body: "500은 서버 내부 오류로 처리하지 못했다는 뜻이다. 개발 중 SQL 쿼리를 잘못 짜면 늘 나오고, 운영 중에 나오면 백엔드에 심각한 문제가 있는 것이다.", tone: "bad" },
};
const scene7: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "toggle", id: "code", label: "응답 코드", options: Object.keys(CODES).map((c) => ({ value: c, label: c })) },
    { kind: "toggle", id: "env", label: "실행 환경", options: [{ value: "dev", label: "개발 PC" }, { value: "deploy", label: "배포 (HTTPS)" }] },
    { kind: "toggle", id: "res", label: "리소스 주소", options: [{ value: "http", label: "http://" }, { value: "https", label: "https://" }] },
  ],
  defaults: { code: "403", env: "deploy", res: "http" },
  steps: ({ code, env, res }) => {
    const c = CODES[String(code)] ?? CODES["403"];
    const cs = String(code);
    const band = (sel?: string) =>
      shelf(
        "band",
        [0.2, 0.4],
        [
          { text: "200번대 성공", tone: (sel ? (sel === "200" ? "res" : "paper") : "res") as Tone },
          { text: "400번대 요청 쪽", tone: (sel ? (sel === "403" || sel === "404" ? "warn" : "paper") : "warn") as Tone },
          { text: "500번대 서버 내부", tone: (sel ? (sel === "500" ? "bad" : "paper") : "bad") as Tone },
        ],
        { cell: 1.8, label: "응답 코드 대역" },
      );
    const B = browser();
    const W = web();
    const D = store({ emphasis: cs === "500" ? "alert" : "normal" });
    const mixed = env === "deploy" && res === "http";
    const httpsPage = env === "deploy";
    const ext = server("ext", [0, 8], "사진 서버", { tone: res === "https" ? "l7" : "warn", labelPos: "front" });
    const bb = browser("브라우저", { sub: httpsPage ? "HTTPS 페이지 (배포)" : "HTTP 페이지 (개발 PC)" });
    const flows2: Entity[] = [wire("q", B, W, "req", "요청", { lane: -1 }), wire("a", W, B, c.tone, c.name, { lane: 1 })];
    if (cs === "500") flows2.push(wire("sql", W, D, "bad", "잘못된 SQL", { fail: true }));
    if (cs === "403") flows2.push(tag("t403", above(W, 1.1), "권한 없음", "bad"));
    if (cs === "404") flows2.push(tag("t404", above(W, 1.1), "리소스 없음", "warn"));
    return [
      {
        title: "코드 대역",
        body: "200번대는 성공, 400번대는 요청 쪽 문제, 500번대는 서버 내부 오류다. 실무에서는 403(권한), 404(없음), 500(백엔드 오류), 그리고 배포 뒤에 터지는 Mixed Content를 특히 본다.",
        changed: [["+", "응답 코드 3개 대역"]],
        focus: ["band"],
        entities: [B, W, D, band()],
        tiles: [t("성공", "200번대", "res"), t("요청 쪽 문제", "400번대", "warn"), t("서버 내부 오류", "500번대", "bad")],
      },
      {
        title: "코드 골라 보기",
        body: c.body,
        key: "403은 권한, 404는 없는 리소스, 500은 백엔드 오류다.",
        changed: [["~", `응답: ${c.name}`]],
        controls: ["code"],
        focus: ["a", "band"],
        entities: [B, W, D, band(cs), ...flows2],
        tiles: [t("응답 코드", c.name, c.tone), t("대역", c.band, c.tone === "res" ? "res" : cs === "500" ? "bad" : "warn")],
      },
      {
        title: "Mixed Content",
        body: mixed
          ? "배포 뒤에는 HTTPS 페이지가 HTTP로 가져오는 리소스와 섞여 Mixed Content가 된다. 최신 브라우저는 이 요청을 아예 보내지 않고 차단한다."
          : httpsPage
            ? "페이지도 리소스도 HTTPS라 암호화 상태가 섞이지 않는다. 정상으로 열린다."
            : "개발 PC에는 SSL 서버가 없어 페이지도 HTTP다. 섞이지 않아 정상으로 보이므로 개발 중에는 이 오류를 보지 못한다.",
        key: "Mixed Content는 개발 PC에서는 안 나고 배포 뒤에 터진다.",
        changed: [["~", mixed ? "HTTPS 페이지 + HTTP 리소스" : "섞이지 않음"]],
        controls: ["env", "res"],
        focus: mixed ? ["pic", "ext"] : ["page", "browser"],
        entities: [
          bb, web("웹 서버", { sub: httpsPage ? "HTTPS" : "HTTP" }), ext,
          wire("page", bb, web("웹 서버"), "res", httpsPage ? "페이지 (HTTPS)" : "페이지 (HTTP)"),
          wire("pic", bb, ext, mixed ? "bad" : "req", res === "https" ? "HTTPS 리소스 요청" : "HTTP 리소스 요청", { fail: mixed }),
          ...(mixed ? [tag("mixed", above(ext, 1.2), "Mixed Content", "bad")] : []),
        ],
        tiles: [
          t("페이지 주소", httpsPage ? "HTTPS (배포)" : "HTTP (개발 PC)", httpsPage ? "l4" : "neutral"),
          t("리소스 주소", res === "https" ? "HTTPS" : "HTTP", res === "https" ? "l4" : "warn"),
          t("결과", mixed ? "Mixed Content 차단" : "정상", mixed ? "bad" : "l4"),
        ],
      },
    ];
  },
};

// =========================================================================== 8절: REST, 리소스가 DB 레코드가 되다
const scene8: SceneDef = {
  badge: "개념",
  controls: [
    { kind: "toggle", id: "target", label: "대상 레코드", options: [{ value: "own", label: "영희 (내 것)" }, { value: "other", label: "길동 (남의 것)" }] },
    { kind: "toggle", id: "act", label: "동작", options: [{ value: "read", label: "읽기" }, { value: "write", label: "쓰기" }] },
  ],
  defaults: { target: "own", act: "read" },
  steps: ({ target, act }) => {
    const own = target === "own";
    const isRead = act === "read";
    const B = browser("영희 (일반 유저)");
    const W = (sub: string, o: Opt = {}) => web("웹 서버", { sub, ...o });
    const D = store();
    const recs = (a: Tone, b: Tone) =>
      shelf("rec", [8.4, 0.4], [{ text: "영희 · 서울시", tone: a }, { text: "길동 · 경기도", tone: b }], { cell: 1.4, label: "사용자 테이블 레코드" });
    return [
      {
        title: "파일 리소스",
        body: "리소스가 파일이면 관리자는 읽고 쓰기가 되고 일반 사용자는 거의 언제나 읽기 전용이다. 일반 사용자에게는 상태라는 개념이 사실상 의미가 없어 REST라는 말이 필요 없었다.",
        changed: [["+", "파일 리소스 · 읽기 전용"]],
        focus: ["browser", "web", "read"],
        entities: [B, W("a.html · 정적 파일"), wire("read", B, W(""), "req", "읽기만")],
        tiles: [t("리소스", "파일 (정적)"), t("일반 사용자", "읽기 전용", "res")],
      },
      {
        title: "DB 레코드",
        body: "리소스가 DB 레코드가 되면 달라진다. 테이블의 한 줄이 레코드 하나, 곧 리소스 하나이고 레코드마다 소유자가 있다.",
        changed: [["+", "DB · 사용자 레코드"], ["~", "리소스: 파일 → DB 레코드"]],
        focus: ["db", "rec"],
        entities: [B, W("REST API"), D, recs("l7", "l7"), wire("q", W(""), D, "req", "조회")],
        tiles: [t("리소스", "DB 레코드 (소유자 있음)", "l7"), t("한 줄", "레코드 하나 = 리소스 하나")],
      },
      {
        title: "소유자 기준",
        body: own
          ? `영희는 자기 레코드는 ${isRead ? "읽을" : "쓸"} 수 있다. 생성·삭제·수정도 해야 하므로 읽기·쓰기가 모두 된다.`
          : `영희는 길동이 레코드를 ${isRead ? "읽을" : "쓸"} 수 없다. 소유자가 아니면 읽기도 쓰기도 모조리 안 돼야 한다.`,
        key: "리소스가 DB 레코드가 되면 메서드마다 누구에게 허용할지가 달라진다.",
        changed: [["~", `${own ? "내 레코드" : "남의 레코드"} ${isRead ? "읽기" : "쓰기"}: ${own ? "허용" : "차단"}`]],
        controls: ["target", "act"],
        focus: ["rec", "q"],
        entities: [
          B, W("REST API"), D,
          recs(own ? "res" : "paper", own ? "paper" : "bad"),
          wire("q", W(""), D, own ? "req" : "bad", own ? (isRead ? "읽기" : "쓰기") : `남의 레코드 ${isRead ? "읽기" : "쓰기"}`, { fail: !own }),
        ],
        tiles: [t("대상 레코드", own ? "영희 (내 것)" : "길동 (남의 것)"), t("동작", isRead ? "읽기" : "쓰기"), t("결과", own ? "허용" : "차단", own ? "l4" : "bad")],
      },
      {
        title: "JSON 표현",
        body: "서버의 자원을 클라이언트가 이해할 수 있는 JSON 형태로 변환해 HTTP로 전달한다. 그래서 Representational State Transfer다. 옛날에는 HTML로 통째로 만들어 줬지만 지금은 순수하게 데이터만 보낸다.",
        key: "자원을 JSON으로 표현해 HTTP로 전달한다 = REST.",
        changed: [["+", "← JSON 데이터"]],
        focus: ["json", "web"],
        entities: [B, W("REST API"), D, recs("res", "paper"), wire("json", W(""), B, "res", "JSON")],
        tiles: [t("응답 형식", "JSON", "res"), t("자원 표시", "/api/users/123", "l7")],
      },
    ];
  },
};

// =========================================================================== 9절: CRUD 매핑과 컨트롤러
type Req = { label: string; uri: string; m: string; logic: string; write: boolean; code: string };
const REQS: Record<string, Req> = {
  list: { label: "GET /api/courses", m: "GET", uri: "/api/courses", logic: "강의 목록 조회", write: false, code: "200 OK" },
  one: { label: "GET /api/courses/1", m: "GET", uri: "/api/courses/1", logic: "1번 강의 상세 조회", write: false, code: "200 OK" },
  post: { label: "POST /api/courses", m: "POST", uri: "/api/courses", logic: "새 강의 생성", write: true, code: "201 Created" },
  put: { label: "PUT /api/courses/1", m: "PUT", uri: "/api/courses/1", logic: "1번 강의 전체 수정", write: true, code: "2xx 성공" },
  patch: { label: "PATCH /api/courses/1", m: "PATCH", uri: "/api/courses/1", logic: "1번 강의 부분 수정", write: true, code: "2xx 성공" },
  delete: { label: "DELETE /api/courses/1", m: "DELETE", uri: "/api/courses/1", logic: "1번 강의 삭제", write: true, code: "2xx 성공" },
};
const scene9: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "toggle", id: "req", label: "요청 (메서드 + URI)", options: Object.entries(REQS).map(([value, r]) => ({ value, label: r.label })) },
    { kind: "toggle", id: "who", label: "요청자", options: [{ value: "admin", label: "관리자" }, { value: "user", label: "일반 유저" }] },
  ],
  defaults: { req: "delete", who: "admin" },
  steps: ({ req, who }) => {
    const r = REQS[String(req)] ?? REQS["delete"];
    const denied = r.write && who !== "admin";
    const B = browser("클라이언트");
    const W = (sub: string, o: Opt = {}) => web("컨트롤러", { sub, ...o });
    const D = store();
    return [
      {
        title: "레거시 호출",
        body: "과거 모놀리식 웹은 del.do 같은 서버 사이드 스크립트 파일을 함수처럼 보고 물음표 뒤로 파라미터를 넘겼다. 지우는 일도 GET 요청으로 불렀다.",
        changed: [["+", "GET del.do?courses=1"]],
        focus: ["req", "web"],
        entities: [B, W("del.do (스크립트)"), D, wire("req", B, W(""), "req", "GET del.do?courses=1")],
        tiles: [t("호출 방식", "스크립트 파일 + ? 파라미터"), t("메서드", "GET")],
      },
      {
        title: "URL에 녹임",
        body: "REST API는 이것을 모조리 URL에 녹인다. 지우라는 말은 웹 메서드에 이미 DELETE가 있으니 그것을 쓴다. /api는 API 호출 컨벤션, courses는 형식인수, 1은 실인수이고 구분자는 슬래시다.",
        key: "DELETE /api/courses/1 = 할 일(메서드) + 자원 종류 + ID.",
        changed: [["~", "GET del.do?courses=1 → DELETE /api/courses/1"]],
        focus: ["req"],
        entities: [B, W("컨트롤러"), D, wire("req", B, W(""), "req", "DELETE /api/courses/1")],
        tiles: [t("메서드", "DELETE", "req"), t("형식인수 · 실인수", "courses · 1")],
      },
      {
        title: "컨트롤러가 고름",
        body: denied
          ? `${r.label} 요청은 매핑된 "${r.logic}" 로직이 실행되기 전에 권한을 검사한다. 일반 유저에게는 쓰기가 허용되지 않아 403 Forbidden이 돌아간다.`
          : `컨트롤러가 URI와 메서드의 조합으로 "${r.logic}" 로직을 고른다. 같은 URI라도 메서드에 따라 실행되는 코드가 바뀐다.`,
        key: "URI와 메서드의 조합으로 로직을 고르는 것이 컨트롤러다.",
        changed: [["~", `${r.label} → ${denied ? "403 차단" : r.logic}`]],
        controls: ["req", "who"],
        focus: ["req", "web", "logic"],
        entities: [
          B, W("URI + 메서드로 로직 선택"), D,
          wire("req", B, W(""), "req", r.label),
          wire("logic", W(""), D, denied ? "bad" : "l7", denied ? "403 권한 없음" : r.logic, { fail: denied }),
          tag("auth", above(W(""), 1.2), "권한 검사 (예시 규칙: 쓰기는 관리자만)", denied ? "bad" : "warn"),
        ],
        tiles: [t("메서드", r.m, "req"), t("실행 로직", denied ? "실행 안 됨" : r.logic, denied ? "bad" : "l7"), t("응답 코드", denied ? "403 Forbidden" : r.code, denied ? "bad" : "res")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  controls: [{ kind: "toggle", id: "m", label: "상태를 바꾸는 요청에 쓴 메서드", options: [{ value: "GET", label: "GET" }, { value: "POST", label: "POST" }] }],
  defaults: { m: "GET" },
  steps: ({ m }) => {
    const get = m === "GET";
    const B = browser("영희");
    const W = (sub: string, o: Opt = {}) => web("컨트롤러", { sub, ...o });
    const D = store();
    return [
      {
        title: "읽기도 검사",
        body: "읽기라고 다 읽으면 안 된다. 매핑된 로직이 작동하기 전에 소유자인지 권한을 먼저 검사하고, 영희가 철수의 정보를 읽는 것은 남의 정보라 막는다.",
        key: "GET 조회 API도 로직 실행 전에 권한을 검사한다.",
        changed: [["+", "권한 검사 층 (AOP)"], ["+", "남의 정보 조회 차단"]],
        focus: ["auth", "logic"],
        entities: [
          B, W("권한 검사 → 로직"), D,
          wire("req", B, W(""), "req", "GET (철수 정보)"),
          wire("logic", W(""), D, "bad", "남의 정보라 차단", { fail: true }),
          tag("auth", above(W(""), 1.2), "권한 검사 (AOP)", "warn"),
        ],
        tiles: [t("검사 시점", "로직 실행 전", "warn"), t("결과", "차단", "bad")],
      },
      {
        title: "form의 GET",
        body: "REST API의 GET과 HTML form의 GET은 같다. 둘 다 HTTP 메서드 GET이다. 모놀리식 구형 웹에서 form method GET으로 서버에서 가져와 채워서 보여 주던 것이 그 GET이다.",
        changed: [["~", "form GET = REST GET"]],
        focus: ["req"],
        entities: [B, W("컨트롤러"), D, wire("req", B, W(""), "req", "GET"), tag("same", above(B, 1.0), "form GET = REST GET", "l7")],
        tiles: [t("메서드", "GET", "req"), t("form의 GET과 REST의 GET", "같다", "l7")],
      },
      {
        title: "GET 쓰기 금지",
        body: get
          ? "등록·수정·삭제처럼 상태를 바꾸는 요청에 GET을 쓰면 시큐어 코딩 지침에 어긋난다. GET은 URL에 파라미터가 그대로 노출되고 CSRF에도 취약하다."
          : "등록·수정·삭제 요청에는 POST를 쓰는 것이 지침에 맞다. GET은 상식적으로 읽기이므로 핸들러 안에서 리소스에 쓰는 행위를 하면 안 된다.",
        key: "상태를 바꾸는 요청에 GET을 쓰지 않는다. form + GET 조합을 쓰지 마라.",
        changed: [["~", get ? "GET으로 쓰기: 지침 위반" : "POST로 쓰기: 지침에 맞음"]],
        controls: ["m"],
        focus: ["req", "logic"],
        entities: [
          B, W("컨트롤러"), D,
          wire("req", B, W(""), get ? "bad" : "req", `${m} (등록·수정·삭제)`),
          wire("logic", W(""), D, get ? "bad" : "l7", "리소스 변경"),
        ],
        tiles: [t("메서드", String(m), get ? "bad" : "req"), t("시큐어 코딩 지침", get ? "위반" : "맞음", get ? "bad" : "l4"), t("위험", get ? "URL 노출 · CSRF" : "해당 없음", get ? "bad" : "neutral")],
      },
    ] as Step[];
  },
};

export const httpRest: LessonScenes = {
  complete: true,
  sections: { "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5, "6": scene6, "7": scene7, "8": scene8, "9": scene9, qa: sceneQa },
  fallback: scene3,
};
