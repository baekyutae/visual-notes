// 18강 URL, URI와 DNS — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
// tone: DNS 서버는 서비스이므로 l7(보라), IP를 가진 호스트·라우터는 l3(파랑), 포트·프로세스 식별은 l4(초록).
import type { LessonScenes, SceneDef, Step, Tone } from "../types";
import { above, arc, box, cellTop, cloud, db, flow, go, host, pipe, plate, proc, router, server, shelf, slots, tag, topOf, wire } from "../kit";

// =========================================================================== 1절: URL과 URI
const scene1: SceneDef = {
  badge: "개념",
  steps: () => {
    const pc3 = host("pc3", [6.4, 0], "PC 3", { labelPos: "front", sub: "1.1.1.1" });
    const pc2 = host("pc2", [0, 6.4], "PC 2", { labelPos: "front" });
    const net = cloud("net", [3.2, 3.2], "인터넷");
    const path = tag("path", above(pc3, 1.0), "C:\\Windows\\Data\\test.html", "l7");
    return [
      {
        title: "URL ⊂ URI",
        body: "URL은 URI의 한 종류다. URI(식별자)는 리소스를 가리키는 말이고, URL(위치 지정자)은 그중 위치로 가리키는 것이다. 보통은 포괄적인 URI보다 구체화한 URL이라는 말을 많이 쓴다.",
        changed: [["+", "URI 안에 URL"]],
        focus: ["url"],
        entities: [plate("uri", [0, 0], [6.4, 6.4], "l7", "URI (식별자)"), plate("url", [0.7, 0.7], [3.6, 3.6], "l3", "URL (위치 지정자)")],
        tiles: [
          { label: "URL과 URI", value: "URL은 URI의 한 종류" },
          { label: "R의 뜻", value: "리소스 (Resource)" },
        ],
      },
      {
        title: "파일의 위치",
        body: "웹에서 가장 기초가 되는 리소스는 파일이고, URL은 그 파일의 위치 지정자다. 최초의 루트부터 마지막 파일까지 정확하게 쓴 경로가 풀 패스(절대 경로)다.",
        changed: [["+", "풀 패스 (절대 경로)"]],
        focus: ["pc3", "path"],
        entities: [pc3, path],
        tiles: [
          { label: "웹의 기본 리소스", value: "파일" },
          { label: "경로", value: "풀 패스 (절대 경로)", tone: "l7" },
        ],
      },
      {
        title: "IP + 풀 패스",
        body: "IP 주소와 풀 패스를 합치면 인터넷 위의 파일 하나를 정확히 특정한다. 2번 PC가 둘 다 알면 3번 PC의 그 파일에 접근할 수 있다.",
        key: "IP로 컴퓨터를, 풀 패스로 그 안의 파일을 정한다.",
        changed: [["+", "PC 2 · 인터넷"], ["+", "1.1.1.1 + 풀 패스로 접근"]],
        focus: ["pc2", "pc3", "path"],
        entities: [
          pc2, net, pc3, path,
          pipe("c-net2", pc2, net), pipe("c-net3", net, pc3),
          flow("req", [topOf(pc2, 0.15), topOf(net, 0.4), topOf(pc3, 0.15)], "req", "1.1.1.1 + 풀 패스"),
        ],
        tiles: [
          { label: "웹의 기본 리소스", value: "파일" },
          { label: "특정하는 방법", value: "IP + 풀 패스", tone: "l3" },
        ],
      },
    ];
  },
};

// =========================================================================== 2절: 도메인 네임과 호스트 네임
const scene2: SceneDef = {
  badge: "개념",
  steps: () => {
    const pc = host("pc", [0, 6.4], "사용자 PC", { labelPos: "front" });
    const dns = db("dns", [3.2, 3.2], "DNS", { sub: "이름–IP 쌍을 관리" });
    const srv = (label: string, o = {}) => server("srv", [6.4, 0], label, { labelPos: "front", sub: "5.5.5.5 (예시)", ...o });
    return [
      {
        title: "숫자는 어렵다",
        body: "호스트를 URL로 특정하려면 IP가 들어가야 하는데, 사람은 숫자를 잘 외우지 못한다. 그래서 이름을 붙이고 이름으로 IP를 찾자는 생각이 나왔다.",
        changed: [["+", "숫자 IP로 접속"]],
        focus: ["pc", "srv"],
        entities: [pc, srv("서버"), wire("ip", pc, srv("서버"), "req", "5.5.5.5 입력")],
        tiles: [
          { label: "접속 단서", value: "숫자 IP 주소" },
          { label: "사람의 약점", value: "숫자를 못 외움", tone: "warn" },
        ],
      },
      {
        title: "이름 붙이기",
        body: "www는 호스트 네임(컴퓨터 이름)이고, nullnull.co.kr은 돈을 주고 사는 도메인 네임이다. 둘을 합친 이름을 IP 주소와 매핑해 둔다.",
        changed: [["+", "호스트 네임 www"], ["+", "도메인 네임 nullnull.co.kr"]],
        focus: ["srv", "t-host", "t-domain"],
        entities: [
          pc, srv("www.nullnull.co.kr"),
          tag("t-host", above(srv("x"), 2.2), "호스트 네임: www", "l3"),
          tag("t-domain", above(srv("x"), 1.0), "도메인 네임: nullnull.co.kr (구입)", "l7"),
        ],
        tiles: [
          { label: "도메인 네임", value: "돈을 주고 구입" },
          { label: "호스트 네임", value: "컴퓨터 이름 (www)", tone: "l3" },
        ],
      },
      {
        title: "DNS가 매핑",
        body: "이름–IP 쌍을 관리해 주는 것이 DNS다. 흔히 DNS 서버라고 부르지만 본질은 분산 구조형 데이터베이스다.",
        key: "DNS는 이름–IP 쌍을 관리하는 분산 구조형 데이터베이스다.",
        changed: [["+", "DNS (이름–IP 데이터베이스)"]],
        focus: ["dns"],
        entities: [
          pc, dns, srv("www.nullnull.co.kr"),
          wire("ask", pc, dns, "req", "www.nullnull.co.kr?", { lane: -1 }),
          wire("ans", dns, pc, "res", "5.5.5.5 (예시)", { lane: 1 }),
        ],
        tiles: [
          { label: "DNS의 정체", value: "분산 구조형 데이터베이스", tone: "l7" },
          { label: "저장하는 것", value: "이름–IP 쌍" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절: 주소창 형식 읽기
const EX3 = {
  local: { proto: "http", addr: "127.0.0.1", hostLabel: "호스트 127.0.0.1", hostSub: "루프백 주소", port: "3000", portNote: "3000", path: "/app/list.do", query: "?a=3&b=4", keys: "a, b", app: "서버에서 실행 (.do)" },
  slide: { proto: "https", addr: "www.nullnull.co.kr", hostLabel: "호스트 www.nullnull.co.kr", hostSub: "도메인 → IP는 DNS가 안다", port: "443", portNote: "443 (생략, 보충)", path: "/courses", query: "?cmd=search&search_keyword=Test", keys: "cmd, search_keyword", app: "프로세스" },
} as const;
const scene3: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "ex",
      label: "예시 주소",
      options: [
        { value: "local", label: "로컬 개발 서버" },
        { value: "slide", label: "슬라이드 예 (nullnull)" },
      ],
    },
  ],
  defaults: { ex: "local" },
  steps: ({ ex }) => {
    const e = ex === "slide" ? EX3.slide : EX3.local;
    const pc = host("pc", [0, 6.4], "브라우저 (PC)", { labelPos: "front" });
    const srv = server("host", [3.2, 3.2], e.hostLabel, { sub: e.hostSub });
    const app = (label: string) => proc("app", [6.4, 0], label, { labelPos: "front", sub: `:${e.port}` });
    return [
      {
        title: "프로토콜·주소",
        body: `주소창 맨 앞은 프로토콜(${e.proto})이고, 그 뒤 :// 다음에 호스트 주소(IP 또는 도메인 이름)가 온다. 이것으로 어느 호스트에 접속할지 정한다.`,
        changed: [["+", "Protocol://Address"]],
        controls: ["ex"],
        focus: ["pc", "host"],
        entities: [pc, srv, wire("addr", pc, srv, "l7", `${e.proto}://${e.addr}`)],
        tiles: [
          { label: "프로토콜", value: e.proto, tone: "l7" },
          { label: "주소", value: e.addr, tone: "l3" },
        ],
      },
      {
        title: "포트=프로세스",
        body: "콜론 뒤 포트 번호는 그 호스트에서 실행 중인 프로세스를 식별한다. 여기까지가 호스트에 접속하기 위한 정보다.",
        changed: [["+", "포트 → 프로세스"]],
        controls: ["ex"],
        focus: ["host", "app"],
        entities: [pc, srv, app("프로세스"), pipe("same", srv, app("프로세스"), { tone: "l4" }), wire("port", srv, app("프로세스"), "l4", `포트 :${e.port}`)],
        tiles: [
          { label: "포트 번호", value: e.portNote, tone: "l4" },
          { label: "식별하는 것", value: "호스트 안의 프로세스" },
        ],
      },
      {
        title: "경로·매개변수",
        body: "뒤의 경로는 서버 안의 대상이고, ? 뒤 Parameter=value는 그 대상에 넘길 값이다. 여러 개는 &로 잇는다.",
        key: "Protocol://Address:Port/Path?Parameter=value",
        changed: [["+", "Path ? Parameter = value"]],
        controls: ["ex"],
        focus: ["pc", "app"],
        entities: [
          pc, srv, app(e.app),
          pipe("same", srv, app(e.app), { tone: "l4" }),
          flow("call", arc(pc, app(e.app), 2.0), "req", `${e.path} ${e.query}`),
        ],
        tiles: [
          { label: "경로", value: e.path },
          { label: "매개변수", value: `2개 (${e.keys})`, tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절: DNS는 분산 데이터베이스
const scene4: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "down",
      label: "서 버린 DNS",
      options: [
        { value: "none", label: "없음" },
        { value: "one", label: "DNS 1" },
        { value: "two", label: "DNS 1과 2" },
      ],
    },
  ],
  defaults: { down: "none" },
  steps: ({ down }) => {
    const pc = host("pc", [0, 6.4], "사용자 PC", { labelPos: "front" });
    const d = (id: string, at: [number, number], label: string, o = {}) => db(id, at, label, { labelPos: "front", ...o });
    const d1 = (o = {}) => d("d1", [3.2, 3.2], "DNS 1", o);
    const d2 = (o = {}) => d("d2", [6.4, 0], "DNS 2", o);
    const d3 = (o = {}) => d("d3", [6.4, 6.4], "DNS 3", o);
    const downIds = down === "two" ? ["d1", "d2"] : down === "one" ? ["d1"] : [];
    const alive = ["d1", "d2", "d3"].find((i) => !downIds.includes(i)) as "d1" | "d2" | "d3";
    const by = { d1, d2, d3 };
    const nodeOf = (id: "d1" | "d2" | "d3") => by[id]();
    const st = (id: string) => (downIds.includes(id) ? { emphasis: "down" as const } : {});
    return [
      {
        title: "이름–IP 쌍",
        body: "DNS는 이름과 IP의 쌍을 저장하는 데이터베이스다. 인터넷에서 가장 많이 쓰는 서비스가 웹이라서 DNS의 역할이 매우 중요해졌다.",
        changed: [["+", "DNS 1 (이름–IP 쌍)"]],
        focus: ["d1"],
        entities: [pc, d1({ sub: "이름–IP 쌍 저장" }), wire("q", pc, d1(), "req", "이름?", { lane: -1 }), wire("a", d1(), pc, "res", "IP", { lane: 1 })],
        tiles: [
          { label: "저장하는 것", value: "이름–IP 쌍" },
          { label: "인터넷에서 가장 많은 서비스", value: "웹", tone: "l7" },
        ],
      },
      {
        title: "한 대가 서면",
        body: "DNS가 서 버리면 라우터가 잘 작동해도 이름을 IP로 바꾸지 못해 인터넷이 통째로 멈춘다. 그래서 DNS를 한 곳에만 두지 않는다.",
        changed: [["~", "DNS 1: 멈춤"], ["+", "질의 실패"]],
        focus: ["d1"],
        entities: [pc, d1({ emphasis: "down", sub: "멈춤" }), wire("q", pc, d1(), "bad", "이름?", { fail: true })],
        tiles: [
          { label: "라우터", value: "정상 작동" },
          { label: "인터넷", value: "통째로 멈춤", tone: "bad" },
        ],
      },
      {
        title: "여러 대로 분산",
        body:
          downIds.length === 0
            ? "데이터베이스를 여러 대로 나눠 두면 안정성이 높아진다. 지금은 모두 정상이라 DNS 1이 답한다. 서 버린 서버를 골라 보자."
            : `${downIds.length}대가 서도 나머지가 답한다. 안정성을 극단적으로 확보하려고 여러 서버에 나눠 담았다.`,
        key: "DNS를 여러 대에 분산한 이유는 안정성이다.",
        changed: [["+", "DNS 2 · DNS 3"], ["~", `서 버린 DNS ${downIds.length}대`]],
        controls: ["down"],
        focus: ["pc", alive],
        entities: [
          pc,
          d1(st("d1")), d2(st("d2")), d3(st("d3")),
          wire("q", pc, nodeOf(alive), "req", "이름?", { lane: -1 }),
          wire("a", nodeOf(alive), pc, "res", "IP", { lane: 1 }),
        ],
        tiles: [
          { label: "서 버린 DNS", value: `${downIds.length}대`, tone: downIds.length ? "warn" : "neutral" },
          { label: "인터넷", value: "정상 동작", tone: "l4" },
        ],
      },
      {
        title: "이름은 유일",
        body: "여기서 핵심은 도메인 네임이 언제나 유일해야 한다는 점이다. 이름을 등록할 때 비용을 받고, 그래서 소유권 개념이 생긴다.",
        key: "도메인 네임은 언제나 유일(unique)해야 한다.",
        changed: [["+", "유일성 · 소유권"]],
        focus: ["d1", "d2", "d3"],
        entities: [
          pc, d1(), d2(), d3(),
          tag("uni", above(d3(), 1.2), "naver.com은 하나뿐", "warn"),
        ],
        tiles: [
          { label: "도메인 네임", value: "언제나 유일", tone: "warn" },
          { label: "소유권", value: "등록 비용에서 생김" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절: 도메인 이름의 트리 구조
const scene5: SceneDef = {
  badge: "개념",
  steps: () => {
    const N = "서버 N대";
    const root = db("root", [0, 6.4], "루트", { labelPos: "front", sub: `이름 13개 · ${N}` });
    const kr = db("kr", [3.2, 6.4], ".kr", { labelPos: "front", sub: `TLD · ${N}` });
    const co = db("co", [6.4, 6.4], "co", { labelPos: "front", sub: `2차 도메인 · ${N}` });
    const nn = db("nn", [6.4, 3.2], "nullnull", { sub: `3차 도메인 · ${N}` });
    const www = server("www", [6.4, 0], "www", { sub: "호스트 네임" });
    const p1 = pipe("p-root-kr", root, kr, { tone: "l7" });
    const p2 = pipe("p-kr-co", kr, co, { tone: "l7" });
    const p3 = pipe("p-co-nn", co, nn, { tone: "l7" });
    const p4 = pipe("p-nn-www", nn, www, { tone: "l3" });
    const way = { label: "읽는 방향", value: "뒤 → 앞 (넓은 곳 → 좁은 곳)" };
    return [
      {
        title: "TLD",
        body: "도메인 이름의 맨 뒤 칸이 TLD(최상위 도메인)이고, 트리는 루트에서 시작한다. .com, .net 같은 gTLD와 .kr, .jp 같은 국가 코드 ccTLD가 있다.",
        changed: [["+", "루트 → .kr"]],
        focus: ["kr"],
        entities: [root, kr, p1, tag("t1", above(kr, 1.6), "gTLD .com .net · ccTLD .kr .jp", "l7")],
        tiles: [{ label: "도메인 칸", value: ".kr (TLD)" }, way],
      },
      {
        title: "2차 도메인",
        body: "co.kr의 co는 kr 안에 속하는 2차 도메인이다. .com이면 naver.com처럼 두 칸에서 도메인이 완성된다.",
        changed: [["+", "co (2차 도메인)"]],
        focus: ["co"],
        entities: [root, kr, co, p1, p2],
        tiles: [{ label: "도메인 칸", value: "co.kr (2차)" }, way],
      },
      {
        title: "3차 도메인",
        body: "nullnull.co.kr은 한 칸 더 내려가 3차 도메인이 된다. 트리의 칸 하나는 서버 한 대가 아니라 여러 대여서, 하나가 잘못돼도 문제가 없게 한다.",
        changed: [["+", "nullnull (3차 도메인)"]],
        focus: ["nn"],
        entities: [root, kr, co, nn, p1, p2, p3],
        tiles: [{ label: "도메인 칸", value: "nullnull.co.kr (3차)" }, { label: "칸 하나", value: "서버 N대", tone: "l7" }],
      },
      {
        title: "호스트 네임",
        body: "그 앞에 점을 찍고 호스트 네임 www를 붙여 서비스한다. www ⊂ nullnull ⊂ co ⊂ kr로 범위가 점점 넓어지는 구조다.",
        key: "www.nullnull.co.kr은 뒤(루트)에서부터 읽는다.",
        changed: [["+", "www (호스트 네임)"]],
        focus: ["www"],
        entities: [root, kr, co, nn, www, p1, p2, p3, p4],
        tiles: [{ label: "도메인 칸", value: "www.nullnull.co.kr" }, way],
      },
    ];
  },
};

// =========================================================================== 6절: 캐시 DNS와 1.25 인터넷 대란
const scene6: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "down",
      label: "다운된 캐시 DNS",
      options: [
        { value: "none", label: "없음" },
        { value: "one", label: "한 대" },
        { value: "two", label: "두 대 동시" },
      ],
    },
  ],
  defaults: { down: "none" },
  steps: ({ down }) => {
    const pc = host("pc", [0, 6.4], "내 PC", { labelPos: "front", sub: "2.2.2.2" });
    const cache = (o = {}) => db("cache", [3.2, 3.2], "KT 캐시 DNS", { sub: "168.126.63.1", ...o });
    const worm = box("worm", [6.4, 0, 0], [1.4, 1.4, 1.0], "bad", "웜 바이러스", { icon: "attacker", labelPos: "front" });
    const cache2 = (o = {}) => db("cache2", [6.4, 0], "두 번째 캐시 DNS", { labelPos: "front", ...o });
    const downOne = down === "one";
    const downTwo = down === "two";
    const stateTile = (value: string, tone: Tone) => ({ label: "국내 인터넷", value, tone });
    return [
      {
        title: "대신 묻기",
        body: "PC의 DNS 서버 설정값이 KT의 캐시 DNS 168.126.63.1이다. 캐시 DNS는 사용자 대신 이름을 물어봐 주고 그 결과를 저장해 둔다.",
        changed: [["+", "PC → 캐시 DNS"]],
        focus: ["pc", "cache"],
        entities: [pc, cache(), wire("q", pc, cache(), "req", "이름?", { lane: -1 }), wire("a", cache(), pc, "res", "IP", { lane: 1 })],
        tiles: [
          { label: "DNS 서버 설정", value: "168.126.63.1", tone: "l7" },
          { label: "역할", value: "대신 묻고 저장" },
          stateTile("정상", "l4"),
        ],
      },
      {
        title: "웜 바이러스",
        body: "2003년 1월 25일 웜 바이러스 때문에 KT DNS가 다운됐다. 이것을 1.25 인터넷 대란이라고 한다.",
        changed: [["+", "웜 바이러스"], ["~", "캐시 DNS: 과부하"]],
        focus: ["worm", "cache"],
        entities: [pc, cache({ emphasis: "alert" }), worm, wire("attack", worm, cache(), "bad", "공격")],
        tiles: [{ label: "발생일", value: "2003년 1월 25일", tone: "bad" }, { label: "원인", value: "웜 바이러스" }],
      },
      {
        title: "국내 인터넷 정지",
        body: "국내에서 캐싱하는 DNS 가운데 가장 상위라서, 이것이 멈추면 카톡 하나가 아니라 우리나라 인터넷이 다 선다. 토요일이라 그나마 나았다.",
        changed: [["~", "캐시 DNS: 다운"], ["+", "질의 실패"]],
        focus: ["pc", "cache"],
        entities: [pc, cache({ emphasis: "down" }), wire("q", pc, cache(), "bad", "이름?", { fail: true })],
        tiles: [stateTile("사실상 정지", "bad"), { label: "발생한 요일", value: "토요일" }],
      },
      {
        title: "두 대로 늘림",
        body: downTwo
          ? "두 대가 동시에 다운되면 같은 일이 다시 일어난다. 다중화로 안정성은 높였지만 동시 장애에는 약하다."
          : downOne
            ? "한 대가 다운돼도 다른 한 대가 답해서 인터넷이 멈추지 않는다. 혜화동 지점에 한 대 있던 것을 두 대로 늘린 효과다."
            : "그 뒤 혜화동 지점에 한 대 있던 캐시 DNS를 두 대로 늘렸다. 다운되는 서버를 골라 결과를 보자.",
        key: "다중화로 안정성을 높여도 두 대가 동시에 다운되면 다시 멈춘다.",
        changed: [["+", "두 번째 캐시 DNS"]],
        controls: ["down"],
        focus: downTwo ? ["pc", "cache", "cache2"] : ["pc", downOne ? "cache2" : "cache"],
        entities: [
          pc,
          cache(downOne || downTwo ? { emphasis: "down" } : {}),
          cache2(downTwo ? { emphasis: "down" } : {}),
          ...(downTwo
            ? [wire("q", pc, cache(), "bad", "이름?", { fail: true })]
            : downOne
              ? [wire("q", pc, cache2(), "req", "이름?", { lane: -1 }), wire("a", cache2(), pc, "res", "IP", { lane: 1 })]
              : [wire("q", pc, cache(), "req", "이름?", { lane: -1 }), wire("a", cache(), pc, "res", "IP", { lane: 1 })]),
        ],
        tiles: [
          { label: "캐시 DNS 서버", value: "2대", tone: "l7" },
          stateTile(downTwo ? "사실상 정지" : "정상", downTwo ? "bad" : "l4"),
        ],
      },
    ];
  },
};

// =========================================================================== 7절: 캐시 DNS가 이름을 찾는 과정
const TTL_H = 24; // 유효기간 1일(예시)
const scene7: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "cache",
      label: "질의 상황",
      options: [
        { value: "first", label: "처음 묻는다 (캐시 없음)" },
        { value: "again", label: "저장 후 다시 묻는다" },
      ],
    },
    { kind: "range", id: "elapsed", label: "다시 묻기까지 지난 시간 (저장돼 있을 때)", min: 0, max: 48, step: 6, unit: "시간" },
  ],
  defaults: { cache: "first", elapsed: 6 },
  steps: ({ cache, elapsed }) => {
    const el = Number(elapsed);
    const again = cache === "again";
    const hit = again && el < TTL_H;
    const expired = again && !hit;
    const pc = host("pc", [0, 4], "내 PC", { sub: "2.2.2.2" });
    // 캐시 DNS의 저장 상태: 비어 있음 · 유효기간 지남 · 저장됨(유효)
    type CacheState = "empty" | "expired" | "fresh";
    const METER: Record<CacheState, { value: number; label: string; tone: Tone }> = {
      empty: { value: 0, label: "비어 있음", tone: "neutral" },
      expired: { value: 1, label: "유효기간 지남", tone: "warn" },
      fresh: { value: 1, label: "저장됨", tone: "l4" },
    };
    const cacheDns = (st: CacheState = "empty") =>
      db("cache", [4, 4], "캐시 DNS (KT)", { sub: "168.126.63.1", meter: { max: 1, ...METER[st] } });
    const before: CacheState = hit ? "fresh" : expired ? "expired" : "empty";
    const ctl = again ? ["cache", "elapsed"] : ["cache"];
    const root = db("root", [4, 8], "루트 DNS", { labelPos: "front", sub: "이름 13개" });
    const tld = db("tld", [8, 4], ".com DNS", { labelPos: "front", sub: "서버 N대" });
    const auth = db("auth", [4, 0], "naver.com DNS");
    const queries = (n: number) => ({ label: "바깥 질의", value: `${n}회`, tone: (n ? "req" : "neutral") as Tone });
    const state = hit ? `저장됨 (남은 ${TTL_H - el}시간)` : expired ? "유효기간 지남" : "비어 있음";
    const stateTile = { label: "캐시 상태", value: state, tone: (hit ? "l4" : expired ? "warn" : "neutral") as Tone };
    const askFlow = wire("ask", pc, cacheDns(), "req", "www.naver.com?");
    const head: Step = {
      title: "질의·캐시 확인",
      body: hit
        ? `캐시 DNS에 저장된 답이 있고 유효기간(예시 1일)이 ${TTL_H - el}시간 남았다. 이 경우 바깥에 묻지 않고 바로 답할 수 있다.`
        : expired
          ? `저장된 답의 유효기간(예시 1일)이 지났다. 캐시 DNS는 처음 묻는 것처럼 루트부터 다시 묻는다.`
          : "PC가 캐시 DNS에 www.naver.com의 IP를 묻는다. 캐시 DNS에 naver.com 정보가 전혀 없어서 바깥에 물어야 한다.",
      changed: [["+", "PC → 캐시 DNS 질의"]],
      controls: ctl,
      focus: ["pc", "cache"],
      entities: [pc, cacheDns(before), root, tld, auth, askFlow],
      tiles: [queries(0), stateTile],
    };
    if (hit) {
      return [
        head,
        {
          title: "캐시에서 답",
          body: "캐시 DNS가 저장해 둔 3.3.3.3을 바로 답한다. 루트·.com·naver.com DNS는 거치지 않으며, 그래서 캐싱 DNS라고 한다.",
          key: "유효기간 안에 같은 질문이 오면 바깥에 묻지 않고 즉시 답한다.",
          changed: [["+", "캐시 응답 3.3.3.3"]],
          controls: ctl,
          focus: ["pc", "cache"],
          entities: [pc, cacheDns("fresh"), root, tld, auth, wire("res", cacheDns(), pc, "res", "3.3.3.3 (가정)")],
          tiles: [queries(0), { label: "받은 IP", value: "3.3.3.3 (가정)", tone: "res" }],
        },
      ];
    }
    const rest = (st: CacheState) => [pc, cacheDns(st), root, tld, auth];
    return [
      { ...head, changed: [["+", "PC → 캐시 DNS 질의"]] },
      {
        title: "루트에 묻기",
        body: "캐시 DNS가 루트 DNS 13개 가운데 하나에 묻는다. 루트는 .com을 담당하는 DNS 서버의 주소 여러 개를 알려 준다.",
        changed: [["+", "캐시 DNS ↔ 루트 DNS"]],
        controls: ctl,
        focus: ["cache", "root"],
        entities: [
          ...rest(before),
          wire("q1", cacheDns(), root, "req", "TLD는 .com", { lane: -1 }),
          wire("a1", root, cacheDns(), "res", ".com DNS 주소들", { lane: 1 }),
        ],
        tiles: [queries(1), stateTile],
      },
      {
        title: ".com에 묻기",
        body: "캐시 DNS가 .com DNS에게 naver.com을 담당하는 DNS 서버의 주소들을 소개받는다. 그중 하나를 골라 다음으로 간다.",
        changed: [["+", "캐시 DNS ↔ .com DNS"]],
        controls: ctl,
        focus: ["cache", "tld"],
        entities: [
          ...rest(before),
          wire("q2", cacheDns(), tld, "req", "naver.com 담당은?", { lane: -1 }),
          wire("a2", tld, cacheDns(), "res", "naver.com DNS 주소들", { lane: 1 }),
        ],
        tiles: [queries(2), stateTile],
      },
      {
        title: "답과 저장",
        body: "naver.com DNS가 www의 IP 3.3.3.3과 유효기간을 돌려주고, 캐시 DNS는 이름–IP 쌍을 저장한다. 유효기간(예시 1일) 안에는 앞의 질의를 반복하지 않는다.",
        changed: [["+", "이름–IP 쌍 저장"]],
        controls: ctl,
        focus: ["cache", "auth"],
        entities: [
          ...rest("fresh"),
          wire("q3", cacheDns(), auth, "req", "www 있나?", { lane: -1 }),
          wire("a3", auth, cacheDns(), "res", "3.3.3.3 + 1일", { lane: 1 }),
        ],
        tiles: [queries(3), { label: "캐시 상태", value: "저장됨 (1일)", tone: "l4" }, { label: "유효기간 (예시)", value: "1일" }],
      },
      {
        title: "PC에 응답",
        body: "캐시 DNS가 저장한 답 3.3.3.3을 PC에 돌려준다. PC는 이 IP로 서버에 접속한다.",
        key: "루트 → TLD → 해당 도메인 DNS 순으로 묻고, 답은 유효기간 동안 저장한다.",
        changed: [["+", "PC에 응답"]],
        controls: ctl,
        focus: ["cache", "pc"],
        entities: [...rest("fresh"), wire("res", cacheDns(), pc, "res", "3.3.3.3 (가정)")],
        tiles: [queries(3), { label: "받은 IP", value: "3.3.3.3 (가정)", tone: "res" }, { label: "유효기간 (예시)", value: "1일" }],
      },
    ];
  },
};

// =========================================================================== 8절: 루트 DNS는 DNS만 상대한다
const scene8: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "ask",
      label: "PC가 묻는 곳",
      options: [
        { value: "cache", label: "캐시 DNS (KT)" },
        { value: "google", label: "구글 8.8.8.8" },
        { value: "root", label: "루트 DNS (nslookup 직접)" },
      ],
    },
  ],
  defaults: { ask: "root" },
  steps: ({ ask }) => {
    const pc = (o = {}) => host("pc", [0, 6.4], "내 PC", { labelPos: "front", sub: "개인 고객에 해당", ...o });
    const root = (o = {}) => db("root", [6.4, 0], "루트 DNS", { labelPos: "front", sub: "한국은행에 해당", ...o });
    const cache = (o = {}) => db("cache", [3.2, 3.2], "캐시 DNS", { sub: "시중은행에 해당", ...o });
    const google = ask === "google";
    const toRoot = ask === "root";
    const c = cache(google ? { label: "구글 DNS", sub: "8.8.8.8 · 캐시 DNS 역할(추정)" } : { label: "캐시 DNS (KT)", sub: "168.126.63.1" });
    return [
      {
        title: "은행에 비유",
        body: "한국은행이 시중은행에만 돈을 빌려주듯, 루트 DNS는 다른 DNS만 상대한다. 사용자 PC 같은 엔드포인트는 시중은행에 해당하는 캐시 DNS를 상대한다.",
        changed: [["+", "루트 DNS — 캐시 DNS — PC"]],
        focus: ["root", "cache"],
        entities: [pc(), cache(), root(), pipe("p1", pc(), cache()), pipe("p2", cache(), root(), { tone: "l7" })],
        tiles: [
          { label: "루트 DNS의 상대", value: "DNS 서버만", tone: "l7" },
          { label: "PC의 상대", value: "사실상 캐시 DNS", tone: "l7" },
        ],
      },
      {
        title: "누구에게 묻나",
        body: toRoot
          ? "루트 DNS에도 nslookup으로 직접 물어볼 수는 있다. 하지만 개인이 한국은행에 가면 시중은행으로 가라는 말을 듣듯, 최종 IP 대신 TLD 서버 안내만 받는다(보충)."
          : `PC는 ${google ? "구글 DNS(8.8.8.8)" : "KT 캐시 DNS"}에 묻고 답을 받는다. 사용자는 사실상 캐시 DNS하고만 대화한다.`,
        key: "사용자는 캐시 DNS와, 루트 DNS는 DNS끼리만 대화한다.",
        changed: [["~", toRoot ? "PC → 루트 DNS 직접 질의" : "PC → 캐시 DNS 질의"]],
        controls: ["ask"],
        focus: toRoot ? ["pc", "root"] : ["pc", "cache"],
        entities: toRoot
          ? [pc(), c, root(), wire("q", pc(), root(), "req", "직접 질의", { lane: -1 }), wire("a", root(), pc(), "warn", "TLD 서버 안내만 (보충)", { lane: 1 })]
          : [pc(), c, root(), wire("q", pc(), c, "req", "www.naver.com?", { lane: -1 }), wire("a", c, pc(), "res", "IP", { lane: 1 })],
        tiles: [
          { label: "묻는 곳", value: toRoot ? "루트 DNS" : google ? "구글 8.8.8.8" : "캐시 DNS (KT)", tone: "l7" },
          { label: "받는 답", value: toRoot ? "TLD 서버 안내 (보충)" : "이름에 맞는 IP", tone: toRoot ? "warn" : "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절: A 레코드와 CNAME
const scene9: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "rec",
      label: "DNS 레코드",
      options: [
        { value: "a", label: "A 레코드 (이름 → IP)" },
        { value: "cname", label: "CNAME (이름 → 다른 이름)" },
      ],
    },
  ],
  defaults: { rec: "a" },
  steps: ({ rec }) => {
    const isA = rec === "a";
    const name = isA ? "nullnull.co.kr" : "www.naver.com";
    const pc = host("pc", [0, 6.4], "내 PC", { labelPos: "front" });
    const cache = db("cache", [3.2, 3.2], "캐시 DNS");
    const alias = box("alias", [6.4, 3.2, 0], [1.8, 1.8, 0.9], "l7", "www.naver.com.nheos.com", { sub: "CNAME이 가리킨 이름", footprint: true });
    const srv = (sub: string, o = {}) => server("srv", [6.4, 0], isA ? "서버" : "CDN 서버", { labelPos: "front", sub, ...o });
    const both = { label: "찾는 이름", value: name };
    return [
      {
        title: "이름 질의",
        body: `PC가 ${name}의 IP를 캐시 DNS에 묻는다. DNS 데이터베이스에는 여러 종류의 레코드가 들어 있고, 어떤 레코드가 있느냐에 따라 답이 달라진다.`,
        changed: [["+", `${name}?`]],
        controls: ["rec"],
        focus: ["pc", "cache"],
        entities: [pc, cache, wire("q", pc, cache, "req", `${name}?`)],
        tiles: [both, { label: "레코드", value: isA ? "A" : "CNAME" }],
      },
      isA
        ? {
            title: "A는 IP로",
            body: "A 레코드는 이름을 IP에 바로 매핑한다. 한 번 조회하면 접속할 서버의 IP를 즉시 알 수 있는 것이 장점이다.",
            changed: [["+", "A: nullnull.co.kr → 5.5.5.5"]],
            controls: ["rec"],
            focus: ["cache", "srv"],
            entities: [pc, cache, srv("5.5.5.5 (예시)"), wire("a", cache, pc, "res", "A → 5.5.5.5 (예시)")],
            tiles: [both, { label: "IP를 아는 데", value: "한 번 조회", tone: "res" }],
          }
        : {
            title: "CNAME은 이름으로",
            body: "CNAME(Canonical Name)은 이름을 다른 이름에 매핑하는 별칭이다. CDN을 쓰면 www.naver.com을 물어도 IP 대신 다른 도메인 이름이 온다.",
            changed: [["+", "CNAME → www.naver.com.nheos.com"]],
            controls: ["rec"],
            focus: ["cache", "alias"],
            entities: [pc, cache, alias, wire("c", cache, alias, "l7", "CNAME: 다른 이름")],
            tiles: [both, { label: "IP를 아는 데", value: "이름을 한 번 더 거침", tone: "warn" }],
          },
      isA
        ? {
            title: "바로 접속",
            body: "받은 5.5.5.5로 서버에 바로 접속한다. 이름이 IP에 곧바로 이어지는 가장 단순한 형태다.",
            key: "A 레코드는 한 번에 IP를, CNAME은 다른 이름을 거쳐 IP를 알려 준다.",
            changed: [["+", "PC → 서버 접속"]],
            controls: ["rec"],
            focus: ["pc", "srv"],
            entities: [pc, cache, srv("5.5.5.5 (예시)"), flow("go", arc(pc, srv("x"), 2.0), "req", "5.5.5.5로 접속")],
            tiles: [both, { label: "접속 대상", value: "IP 1개 (예시)", tone: "l3" }],
          }
        : {
            title: "A 4개 중 하나",
            body: "CNAME을 따라가면 마지막에 A 레코드로 IP를 알게 된다. nslookup 결과에서는 4개가 돌아오고, 클라이언트는 그중 하나에 접속한다.",
            key: "A 레코드는 한 번에 IP를, CNAME은 다른 이름을 거쳐 IP를 알려 준다.",
            changed: [["+", "A 레코드 4개 → 하나에 접속"]],
            controls: ["rec"],
            focus: ["alias", "srv", "pc"],
            entities: [
              pc, cache, alias, srv("A × 4 중 하나"),
              wire("a4", alias, srv("x"), "res", "A 레코드 4개"),
              flow("go", arc(pc, srv("x"), 2.0), "req", "하나에 접속"),
            ],
            tiles: [both, { label: "접속 대상", value: "A 레코드 4개 중 1개", tone: "l3" }],
          },
    ];
  },
};

// =========================================================================== 10절: nslookup 결과 읽기
const IPS = ["223.130.192.248", "223.130.200.219", "223.130.200.236", "223.130.192.247"];
const scene10: SceneDef = {
  badge: "실험",
  controls: [{ kind: "range", id: "pick", label: "접속할 A 레코드 번호", min: 1, max: 4, step: 1, unit: "번째" }],
  defaults: { pick: 1 },
  steps: ({ pick }) => {
    const idx = Math.min(Math.max(Number(pick), 1), 4) - 1;
    const pc = host("pc", [0, 6.4], "내 PC", { labelPos: "front", sub: "nslookup" });
    const cache = db("cache", [3.2, 3.2], "KT 캐시 DNS", { sub: "kns.kornet.net · 168.126.63.1" });
    const alias = box("alias", [6.4, 3.2, 0], [1.8, 1.8, 0.9], "l7", "www.naver.com.nheos.com", { sub: "CNAME으로 바뀐 실제 이름", footprint: true });
    const mk = (picked: number) =>
      shelf("arec", [6.4, 0], slots(4, "l3", (i) => `A${i + 1}`).map((s, i) => (i === picked ? { ...s, tone: "l4" as Tone } : s)), { cell: 0.8, label: "A 레코드 4개" });
    const note = tag("na", above(cache, 1.6), "권한 없는 응답 (보충)", "warn");
    return [
      {
        title: "기본 서버",
        body: "nslookup www.naver.com을 실행하면 시스템에 설정된 DNS가 답한다. 강사는 KT 망을 쓰므로 기본 서버가 KT 캐시 DNS다.",
        changed: [["+", "PC → KT 캐시 DNS"]],
        focus: ["pc", "cache"],
        entities: [pc, cache, wire("q", pc, cache, "req", "nslookup www.naver.com")],
        tiles: [
          { label: "기본 서버", value: "168.126.63.1 (KT)", tone: "l7" },
          { label: "물은 이름", value: "www.naver.com" },
        ],
      },
      {
        title: "CNAME 응답",
        body: "결과의 Name은 전혀 다른 이름 www.naver.com.nheos.com이고, 사용자가 입력한 www.naver.com은 Aliases로 표시된다. 권한 없는 응답은 이 답이 naver.com을 직접 관리하는 서버가 아니라 캐시 DNS에서 왔다는 표시다(보충).",
        changed: [["+", "CNAME: 별칭 → 실제 이름"]],
        focus: ["cache", "alias"],
        entities: [pc, cache, alias, note, wire("c", cache, alias, "l7", "별칭 → 실제 이름")],
        tiles: [
          { label: "Name", value: "www.naver.com.nheos.com", tone: "l7" },
          { label: "Aliases", value: "www.naver.com" },
        ],
      },
      {
        title: "A 레코드 4개",
        body: "그 이름의 IP를 조회하면 A 레코드 4개가 돌아온다. 점으로 나뉜 칸이 다섯 개인 이 이름은 CDN 쪽 정식 이름이다.",
        changed: [["+", "A 레코드 4개"]],
        focus: ["alias", "arec"],
        entities: [pc, cache, alias, mk(-1), wire("a4", alias, mk(-1), "res", "Addresses 4개")],
        tiles: [
          { label: "A 레코드", value: "4개", tone: "l3" },
          { label: "주소 값", value: "슬라이드 133 기준 (지금은 다를 수 있음)" },
        ],
      },
      {
        title: "하나에 접속",
        body: `클라이언트는 넷 중 하나에 접속하면 네이버 화면을 본다. 지금은 ${idx + 1}번째 주소 ${IPS[idx]}를 골랐다.`,
        key: "A 레코드가 여러 개면 클라이언트가 그중 하나를 골라 접속한다.",
        changed: [["~", `접속: ${IPS[idx]}`]],
        controls: ["pick"],
        focus: ["pc", "arec"],
        entities: [pc, cache, alias, mk(idx), flow("go", go(topOf(pc, 0.15), cellTop(mk(idx), idx), 2.2), "req", `접속 ${idx + 1}번째`)],
        tiles: [
          { label: "A 레코드", value: "4개", tone: "l3" },
          { label: "접속한 주소", value: IPS[idx], tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 11절: DNS 설정이 조작되면
const scene11: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "dns",
      label: "캐시 DNS의 답",
      options: [
        { value: "ok", label: "정상" },
        { value: "bad", label: "변조됨" },
      ],
    },
  ],
  defaults: { dns: "bad" },
  steps: ({ dns }) => {
    const tampered = dns === "bad";
    const pc = host("pc", [0, 3.2], "내 PC", { labelPos: "front", sub: "주소창: www.naver.com" });
    const cache = (o = {}) => db("cache", [3.2, 3.2], "캐시 DNS", { ...o });
    const naver = server("naver", [6.4, 3.2], "네이버 서버", { labelPos: "front", sub: "3.3.3.3 (가정)" });
    const fake = (o = {}) => box("fake", [6.4, 0, 0], [1.6, 1.6, 1.2], "bad", "해커의 서버", { icon: "attacker", ...o });
    const admin = proc("admin", [3.2, 0], "DNS 설정 권한자", { sub: "네이버 직원", labelPos: "front" });
    return [
      {
        title: "정상 풀이",
        body: "캐시 DNS가 www.naver.com의 IP를 알려 주면 PC는 그 서버로 접속한다. 전 세계 사람들이 이렇게 DNS에 물어 접속한다.",
        changed: [["+", "정상 풀이 → 네이버 접속"]],
        focus: ["pc", "cache", "naver"],
        entities: [pc, cache(), naver, wire("a", cache(), pc, "res", "3.3.3.3 (가정)"), flow("go", arc(pc, naver, 2.2), "req", "접속")],
        tiles: [
          { label: "주소창", value: "www.naver.com" },
          { label: "접속한 서버", value: "네이버", tone: "res" },
        ],
      },
      {
        title: "캐시 DNS 변조",
        body: tampered
          ? "해커가 캐시 DNS를 고쳐 답을 바꾸면, 주소창은 그대로인데 PC는 처음부터 엉뚱한 서버로 직접 접속한다. 리다이렉트가 아니라 원래 정보가 훼손된 것이다."
          : "캐시 DNS의 답이 정상이면 PC는 네이버 서버로 접속한다. 변조됨으로 바꿔 어떻게 달라지는지 본다.",
        key: "DNS 답이 조작되면 주소창이 맞아도 엉뚱한 서버로 간다.",
        changed: tampered ? [["~", "캐시 DNS: 답 조작"], ["+", "엉뚱한 서버로 접속"]] : [["~", "캐시 DNS: 정상"]],
        controls: ["dns"],
        focus: tampered ? ["cache", "fake", "pc"] : ["cache", "naver", "pc"],
        entities: tampered
          ? [pc, cache({ emphasis: "alert" }), naver, fake(), wire("a", cache(), pc, "bad", "해커 서버 IP"), flow("go", arc(pc, fake(), 2.2), "warn", "직접 접속")]
          : [pc, cache(), naver, fake({ emphasis: "dim" }), wire("a", cache(), pc, "res", "3.3.3.3 (가정)"), flow("go", arc(pc, naver, 2.2), "req", "접속")],
        tiles: [
          { label: "주소창", value: "www.naver.com (그대로)" },
          { label: "접속한 서버", value: tampered ? "엉뚱한 서버" : "네이버", tone: tampered ? "bad" : "res" },
        ],
      },
      {
        title: "설정 권한 계정",
        body: "캐시 DNS 해킹이 어렵다면 다음 표적은 사람이다. DNS 설정을 바꿀 권한이 있는 직원의 PC를 해킹해 설정을 바꾸면, 직원이 바꾼 것인지 해커가 바꾼 것인지 알 수 없고 그대로 전 세계에 퍼진다.",
        key: "캐시 DNS와 DNS 설정 권한 계정이 핵심 보호 대상이다.",
        changed: [["+", "DNS 설정 권한자 해킹"], ["+", "바뀐 설정이 퍼짐"]],
        focus: ["admin", "fake"],
        entities: [
          pc, cache(), naver, fake(), admin,
          wire("hack", fake(), admin, "bad", "PC 해킹", { lane: -1 }),
          wire("cfg", admin, cache(), "warn", "바뀐 DNS 설정", { lane: 1 }),
        ],
        tiles: [
          { label: "공격 지점", value: "설정 권한 계정", tone: "bad" },
          { label: "정상 변경과", value: "구분이 안 됨", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const qaNet = (id: string, label: string, o = {}) => router(id, [3.2, 3.2], label, o);
const sceneQa: SceneDef = {
  badge: "문답",
  controls: [
    {
      kind: "toggle",
      id: "via",
      label: "접속 방식",
      options: [
        { value: "domain", label: "도메인으로 접속" },
        { value: "ip", label: "IP로 접속" },
      ],
    },
    {
      kind: "toggle",
      id: "dns",
      label: "PC의 DNS 설정",
      options: [
        { value: "kt", label: "KT 캐시 DNS" },
        { value: "google", label: "구글 8.8.8.8" },
      ],
    },
    {
      kind: "toggle",
      id: "origin",
      label: "원본 서버",
      options: [
        { value: "open", label: "공개" },
        { value: "private", label: "사설망으로 뺌" },
      ],
    },
  ],
  defaults: { via: "ip", dns: "kt", origin: "open" },
  steps: ({ via, dns, origin }) => {
    const byIp = via === "ip";
    const google = dns === "google";
    const priv = origin === "private";
    const pc = host("pc", [0, 3.2], "내 PC", { labelPos: "front" });
    const srv = (label: string, o = {}) => server("srv", [6.4, 3.2], label, { labelPos: "front", ...o });
    const dnsBlock = () =>
      db("dns", [3.2, 6.4], google ? "구글 DNS" : "KT 캐시 DNS", { labelPos: "front", sub: google ? "8.8.8.8" : "168.126.63.1" });
    const warn = (o = {}) => box("warn", [6.4, 6.4, 0], [1.6, 1.6, 0.9], "warn", "warning.or.kr", { sub: "경고 페이지", labelPos: "front", ...o });
    return [
      {
        title: "IP로 접속",
        body: byIp
          ? "IP로 접속하면 HTTP 요청의 Host 자리에 IP가 들어가서 서버가 어느 사이트인지 고르지 못한다. IP 접속은 설정으로 막혀 있고, 요즘은 대부분 CDN을 써서 거의 안 된다."
          : "도메인으로 접속하면 Host에 www.naver.com이 들어간다. 서버는 이 값을 보고 어느 사이트의 요청인지 골라 응답한다(보충).",
        key: "HTTP 요청에는 Host 필드가 있고, 도메인 기반으로 세팅된 서비스는 IP로 동작하지 못한다.",
        changed: [["~", byIp ? "Host: IP → 오류" : "Host: 도메인 → 정상"]],
        controls: ["via"],
        focus: ["pc", "srv"],
        entities: byIp
          ? [pc, qaNet("isp", "인터넷 · ISP"), srv("CDN 서버"), flow("req", arc(pc, srv("x"), 2.0), "bad", "Host: IP", { fail: true })]
          : [pc, qaNet("isp", "인터넷 · ISP"), srv("CDN 서버"), flow("req", arc(pc, srv("x"), 1.6), "req", "Host: www.naver.com"), flow("res", arc(srv("x"), pc, 2.6), "res", "해당 사이트 응답")],
        tiles: [
          { label: "Host 값", value: byIp ? "IP" : "www.naver.com", tone: byIp ? "bad" : "l7" },
          { label: "결과", value: byIp ? "오류" : "정상", tone: byIp ? "bad" : "res" },
        ],
      },
      {
        title: "DNS 단계 차단",
        body: google
          ? "PC가 DNS를 8.8.8.8로 바꾸면 국내 캐시 DNS에 가지도 않아서 이 단계의 차단을 피한다. 그래서 DNS만으로는 막을 수 없다."
          : "유해 사이트로 등록된 이름을 물으면 국내 캐시 DNS가 그 주소 대신 경고 페이지 warning.or.kr의 주소를 알려 준다. PC는 그리로 접속한다.",
        changed: [["~", google ? "DNS 변경 → 차단 우회" : "경고 페이지 주소로 응답"]],
        controls: ["dns"],
        focus: ["pc", "dns", google ? "srv" : "warn"],
        entities: [
          pc, qaNet("isp", "인터넷 · ISP"), srv("유해 사이트", { emphasis: google ? "alert" : "dim" }), dnsBlock(), warn(google ? { emphasis: "dim" } : {}),
          wire("q", pc, dnsBlock(), "req", "유해 사이트 이름?", { lane: -1 }),
          wire("a", dnsBlock(), pc, google ? "res" : "warn", google ? "실제 IP" : "warning.or.kr 주소", { lane: 1 }),
        ],
        tiles: [
          { label: "DNS 단계", value: google ? "우회됨" : "경고 페이지로 안내", tone: google ? "bad" : "warn" },
          { label: "접속한 곳", value: google ? "유해 사이트" : "warning.or.kr", tone: google ? "bad" : "warn" },
        ],
      },
      {
        title: "ISP 단계 차단",
        body: "ISP는 HTTPS여도 평문인 SNI의 접속 정보를 모든 트래픽에서 감시하다가 유해 사이트로 가려는 접속을 막는다. 그래서 DNS를 바꿔도 이 단계에서 걸린다.",
        key: "DNS와 ISP를 동시에 통제하는 이유는 DNS만 바꾸면 우회되기 때문이다.",
        changed: [["+", "ISP: SNI 감시 → 차단"]],
        controls: ["dns"],
        focus: ["isp", "srv"],
        entities: [
          pc, qaNet("isp", "ISP", { sub: "SNI 감시", emphasis: "alert" }), srv("유해 사이트", { emphasis: "alert" }), dnsBlock(), warn({ emphasis: "dim" }),
          wire("tls", pc, qaNet("isp", "ISP"), "req", "HTTPS 요청 (SNI는 평문)"),
          wire("blk", qaNet("isp", "ISP"), srv("x"), "bad", "차단 (강의: 경고 페이지로 이동)", { fail: true }),
        ],
        tiles: [
          { label: "DNS 단계", value: google ? "우회됨" : "경고 페이지로 안내", tone: google ? "bad" : "warn" },
          { label: "ISP 단계", value: "SNI 확인 → 차단", tone: "bad" },
        ],
      },
      {
        title: "프록시 구조",
        body: priv
          ? "Cloudflare는 프록시 구조라서 DNS가 프록시의 IP를 알려 주고, 프록시가 실제 서버에 대신 요청한다. 원본 서버를 사설망으로 빼면 사용자가 직접 접속하지 못한다."
          : "Cloudflare는 프록시 구조라서 DNS가 실제 서버 대신 프록시의 IP를 알려 준다. 프록시가 대신 요청해 응답을 돌려주므로 사용자는 실제 서버에 접속할 이유가 없다.",
        key: "IP가 가려진다는 것은 프록시가 대리 전송해서 실제 서버에 갈 이유가 없다는 뜻이다.",
        changed: [["+", "프록시 (WAF 결합 가능)"], ["~", priv ? "원본 서버: 사설망" : "원본 서버: 공개"]],
        controls: ["origin"],
        focus: ["proxy", "srv"],
        entities: [
          pc,
          box("proxy", [3.2, 3.2, 0], [1.6, 1.6, 1.0], "neutral", "프록시 (Cloudflare)", { icon: "lb", sub: "WAF가 결합되면 공격 시도 차단" }),
          srv(priv ? "원본 서버 (사설망)" : "원본 서버", priv ? { emphasis: "dim" } : {}),
          db("dns", [3.2, 6.4], "DNS", { labelPos: "front", sub: "프록시 IP를 알려 줌" }),
          wire("req", pc, box("proxy", [3.2, 3.2, 0], [1.6, 1.6, 1.0], "neutral"), "req", "프록시에 접속"),
          wire("fwd", box("proxy", [3.2, 3.2, 0], [1.6, 1.6, 1.0], "neutral"), srv("x"), "l7", "대신 요청"),
          ...(priv ? [flow("direct", arc(pc, srv("x"), 2.4), "bad", "직접 접속 불가", { fail: true })] : []),
        ],
        tiles: [
          { label: "DNS가 알려 준 IP", value: "프록시", tone: "l7" },
          { label: "원본 서버 직접 접속", value: priv ? "불가" : "가능", tone: priv ? "bad" : "warn" },
        ],
      },
    ];
  },
};

export const urlDns: LessonScenes = {
  complete: true,
  sections: {
    "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5, "6": scene6,
    "7": scene7, "8": scene8, "9": scene9, "10": scene10, "11": scene11, qa: sceneQa,
  },
  fallback: scene7,
};
