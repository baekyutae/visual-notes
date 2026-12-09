// 25강 Proxy 구조와 Reverse Proxy — 절마다 장면, 장면마다 단계.
// P에 세계 둘을 고정한다. 2~5절은 앞쪽 Proxy(사용자 PC · Proxy · 방화벽 · 웹 서버), 6·7절은 Reverse Proxy(사용자 · DNS · WAF · 웹 서버 · WAS).
// 1·8절과 질의응답은 절 전용 배치를 쓴다.
// tone: l3 패킷 장치(방화벽), l4 TCP 연결, l7 Proxy·서버·프로세스, req 요청, res 응답, bad 공격·차단, warn 주의.
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, attacker, box, cloud, host, pipe, proc, server, shelf, sock, tag, uv, wire, type Opt } from "../kit";

// =========================================================================== WORLD
const P = {
  pc: uv(-10, 0),
  px: uv(-5, 0),
  fw: uv(0, 0),
  web: uv(5, 0),
  // Reverse Proxy 세계
  user: uv(-9, 0),
  dns: uv(-9, 5),
  waf: uv(-3, 0),
  rweb: uv(3, 0),
  was2: uv(3, 5),
};

const pc = (o: Opt = {}): Block => host("pc", P.pc, "사용자 PC", { labelPos: "front", ...o });
const px = (o: Opt = {}): Block => proc("px", P.px, "Proxy", { sub: "서버 + 클라이언트", ...o });
const fw = (o: Opt = {}): Block => box("fw", P.fw, [1.8, 1.8, 1.4], "l3", "방화벽", { icon: "firewall", ...o });
const web = (o: Opt = {}): Block => server("web", P.web, "웹 서버", { tone: "l7", ...o });

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// =========================================================================== 1절 Proxy는 소켓 스트림 프로그램
const scene1: SceneDef = {
  badge: "비교",
  steps: () => {
    const os = box("os", uv(-5, 0), [2.2, 2.2, 1.0], "l3", "OS 수준", { icon: "firewall", sub: "Inline · Out of path" });
    const pk = shelf("pk", uv(-5, 4.5), [1, 2, 3].map((i) => ({ text: `P${i}`, tone: "l3" as Tone })), { label: "패킷" });
    const app = proc("px", uv(3, 0), "Proxy", { sub: "유저 모드 프로그램" });
    const s1 = sock("s1", uv(0, 4), "소켓 #1", { labelPos: "front" });
    const s2 = sock("s2", uv(6, 4), "소켓 #2", { labelPos: "front" });
    return [
      {
        title: "패킷 장치",
        body: "Inline과 Out of path 장치는 OS 수준에서 패킷을 다룬다.",
        changed: [["+", "OS 수준 · 패킷"]],
        focus: ["os", "pk"],
        entities: [os, pk],
        tiles: [t("데이터 단위", "패킷", "l3"), t("실행 위치", "OS 수준")],
      },
      {
        title: "유저 모드 Proxy",
        body: "Proxy는 엑셀처럼 실행되는 유저 모드 프로그램이라 소켓으로 통신한다. 받는 쪽 소켓(서버 기능)과 보내는 쪽 소켓(클라이언트 기능)을 함께 가진다.",
        key: "Proxy는 서버이자 클라이언트라서 \"Proxy 서버\"라 부른다.",
        changed: [["+", "소켓 2개"]],
        focus: ["px", "s1", "s2"],
        entities: [{ ...os, emphasis: "dim" }, pk, app, s1, s2, pipe("l1", s1, app), pipe("l2", app, s2)],
        tiles: [t("데이터 단위", "소켓 스트림", "l7"), t("실행 위치", "유저 모드", "l7")],
      },
    ];
  },
};

// =========================================================================== 2절 우회 구조
const scene2: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "via",
      label: "접속 방식",
      options: [
        { value: "direct", label: "직접 접속" },
        { value: "proxy", label: "Proxy 경유" },
      ],
    },
  ],
  defaults: { via: "proxy" },
  steps: (p) => {
    const via = p.via !== "direct";
    const w = web({ sub: "출발지 차단 중" });
    const base: Entity[] = via ? [pc(), px(), w, pipe("p1", pc(), px()), pipe("p2", px(), w)] : [pc(), w, pipe("p0", pc(), w)];
    return [
      {
        title: via ? "Proxy 설정" : "직접 접속",
        body: via
          ? "브라우저에 Proxy를 설정하면 모든 요청이 먼저 Proxy로 간다. 사용자와 Proxy 사이에 TCP 연결 #1이 생긴다."
          : "Proxy 없이 접속하면 서버는 사용자 PC의 IP를 그대로 본다.",
        changed: [["+", via ? "TCP 연결 #1" : "직접 연결"]],
        focus: via ? ["px", "c1"] : ["web", "c0"],
        controls: ["via"],
        entities: [...base, via ? wire("c1", pc(), px(), "req", "TCP 연결 #1") : wire("c0", pc(), w, "req", "요청")],
        tiles: [t("TCP 연결 수", "1개"), t("서버가 본 출발지", "—")],
      },
      {
        title: via ? "Proxy가 대신 접속" : "출발지 차단",
        body: via
          ? "Proxy가 클라이언트가 되어 서버에 따로 접속한다(TCP 연결 #2). 서버는 Proxy의 IP만 보므로 사용자 IP 차단을 돌아갈 수 있다."
          : "서버가 사용자 IP를 막아 두었다면 접속이 거부된다.",
        key: "서버는 마지막으로 연결한 상대의 IP만 본다.",
        changed: [["~", via ? "서버가 본 출발지 = Proxy" : "차단"]],
        focus: via ? ["px", "c2"] : ["web", "c0"],
        controls: ["via"],
        entities: [
          ...base,
          via ? wire("c2", px(), w, "req", "TCP 연결 #2") : wire("c0", pc(), w, "bad", "출발지 차단", { fail: true }),
        ],
        tiles: [
          t("TCP 연결 수", via ? "2개" : "1개"),
          t("서버가 본 출발지", via ? "Proxy IP" : "사용자 IP"),
          t("판정", via ? "통과" : "차단", via ? "res" : "bad"),
        ],
      },
    ];
  },
};

// =========================================================================== 3절 셀프 MITM
const scene3: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "who",
      label: "Proxy 운영자",
      options: [
        { value: "own", label: "내가 운영" },
        { value: "free", label: "무료 Proxy" },
      ],
    },
  ],
  defaults: { who: "free" },
  steps: (p) => {
    const evil = p.who === "free";
    const x = px({ label: evil ? "무료 Proxy" : "Proxy", sub: evil ? "운영자 모름" : "직접 관리", emphasis: evil ? "alert" : "normal" });
    const atk = attacker("atk", uv(-5, 5), "운영자", { labelPos: "front" });
    const base: Entity[] = [pc(), x, web(), pipe("p1", pc(), x), pipe("p2", x, web())];
    return [
      {
        title: "가운데 끼어 있음",
        body: "우회용 Proxy는 사용자와 서버 사이에서 모든 스트림을 읽고 다시 쓴다. 구조 자체가 스스로 만든 중간자(MITM)다. HTTPS를 CONNECT 터널로 넘기면 Proxy는 내용을 보지 못한다.",
        changed: [["+", "모든 데이터가 Proxy를 지남"]],
        focus: ["px"],
        controls: ["who"],
        entities: [...base, wire("c1", pc(), x, "req", "로그인 · 쿠키 (HTTP)")],
        tiles: [t("데이터 노출 (HTTP 평문)", "전부", "warn"), t("사용자 검증", evil ? "불가" : "직접 관리", evil ? "bad" : "res")],
      },
      {
        title: evil ? "조작·감청·탈취" : "믿을 수 있는 경우",
        body: evil
          ? "운영자가 나쁜 마음을 먹으면 내용을 바꾸거나 엿보고, 세션을 가로채 계정을 쓸 수 있다. 사용자는 이를 확인할 방법이 없다."
          : "내가 직접 운영하는 Proxy라면 데이터가 지나가도 믿을 수 있다. 문제는 운영자를 모르는 Proxy다.",
        key: "신뢰할 수 없는 Proxy, 특히 무료 Proxy는 쓰지 않는다.",
        changed: [["~", evil ? "세션 탈취 가능" : "운영자 신뢰"]],
        focus: evil ? ["atk", "steal"] : ["px"],
        controls: ["who"],
        entities: evil ? [...base, atk, wire("steal", x, atk, "bad", "세션 탈취")] : [...base, tag("t-ok", above(x, 1.0), "직접 관리", "res")],
        tiles: [t("데이터 노출 (HTTP 평문)", "전부", "warn"), t("사용자 검증", evil ? "불가" : "직접 관리", evil ? "bad" : "res"), t("위험", evil ? "높음" : "낮음", evil ? "bad" : "res")],
      },
    ];
  },
};

// =========================================================================== 4절 기업 내부 Proxy
const scene4: SceneDef = {
  badge: "과정",
  steps: () => {
    const x = px({ label: "내부 Proxy", sub: "192.168.0.200" });
    const f = fw({ sub: "아웃바운드 차단" });
    const net = cloud("net", P.web, "인터넷");
    const base: Entity[] = [pc(), x, f, net, pipe("p1", pc(), x), pipe("p2", x, f), pipe("p3", f, net)];
    return [
      {
        title: "직접 나가기 막힘",
        body: "방화벽이 내부에서 나가는 연결(아웃바운드)을 모두 막는다. PC가 인터넷에 직접 나가려 하면 차단된다.",
        changed: [["+", "아웃바운드 전부 차단"]],
        focus: ["fw", "d"],
        entities: [...base, wire("d", pc(), f, "bad", "직접 접속", { fail: true, lane: 1 })],
        tiles: [t("방화벽 예외", "—"), t("파일 검사", "—")],
      },
      {
        title: "Proxy만 예외",
        body: "방화벽은 내부 Proxy(192.168.0.200)만 예외로 열어 둔다. PC는 Proxy를 거쳐야만 인터넷을 쓴다.",
        changed: [["+", "예외: 192.168.0.200"]],
        focus: ["px", "fw", "c2"],
        entities: [...base, wire("c1", pc(), x, "req", "요청"), wire("c2", x, f, "req", "대신 접속"), wire("c3", f, net, "req", "예외 통과")],
        tiles: [t("방화벽 예외", "1곳 (Proxy)", "l3"), t("파일 검사", "—")],
      },
      {
        title: "받은 파일 검사",
        body: "Proxy는 받은 파일을 스트림으로 모아 검사한다. 1.4MB 파일은 약 1,000개 패킷으로 쪼개져 오지만 Proxy는 이어진 파일로 본다. 악성이면 PC로 넘기지 않는다.",
        key: "패킷 장치는 조각만 보고, Proxy는 파일 전체를 본다.",
        changed: [["+", "파일 검사"]],
        focus: ["px", "back"],
        entities: [...base.map((e) => (e === x ? { ...x, emphasis: "alert" as const } : e)), wire("back", f, x, "bad", "악성 파일 → Proxy에서 멈춤", { fail: true }), tag("t-blk", above(x, 1.0), "PC로 안 넘김", "bad")],
        tiles: [t("방화벽 예외", "1곳 (Proxy)", "l3"), t("파일 검사", "파일 단위", "res"), t("패킷 수 (예시)", "약 1,000개")],
      },
    ];
  },
};

// =========================================================================== 5절 쓰임에 따른 이름
type Use = "virus" | "dlp" | "link" | "att";
const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "use",
      label: "쓰임",
      options: [
        { value: "virus", label: "Virus wall" },
        { value: "dlp", label: "DLP" },
        { value: "link", label: "망 연계" },
        { value: "att", label: "근태 관리" },
      ],
    },
  ],
  defaults: { use: "virus" },
  steps: (p) => {
    const u = (p.use as Use) || "virus";
    const net = cloud("net", P.web, "인터넷");
    const m: Record<Use, { name: string; dir: "in" | "out"; tone: Tone; label: string; body: string; check: string }> = {
      virus: { name: "Virus wall", dir: "in", tone: "bad", label: "악성 파일 차단", body: "들어오는 파일을 검사해 악성이면 막는다. 유입 차단이 목적이다.", check: "유입" },
      dlp: { name: "DLP", dir: "out", tone: "bad", label: "기밀 유출 차단", body: "나가는 데이터를 검사해 기밀이 섞여 있으면 막는다. 유출 차단이 목적이다.", check: "유출" },
      link: { name: "망 연계", dir: "out", tone: "req", label: "정해진 곳만 한시 허용", body: "분리된 망에서 정해진 곳만, 정해진 시간에만 나가도록 허용한다.", check: "목적지·시간" },
      att: { name: "근태 관리", dir: "out", tone: "warn", label: "접속 기록", body: "누가 언제 어디에 접속했는지 기록한다. 막기보다 기록이 목적이다.", check: "접속 기록" },
    };
    const c = m[u];
    const x = px({ label: c.name, sub: "Proxy 구조" });
    const base: Entity[] = [pc(), x, fw(), net, pipe("p1", pc(), x), pipe("p2", x, fw()), pipe("p3", fw(), net)];
    return [
      {
        title: "같은 구조",
        body: "내부 Proxy 구조는 그대로 두고 무엇을 검사하느냐만 바꾼다. 쓰임에 따라 이름이 달라진다.",
        changed: [["+", "Proxy 구조 하나"]],
        focus: ["px"],
        controls: ["use"],
        entities: base,
        tiles: [t("장치 이름", c.name, "l7"), t("검사 대상", c.check)],
      },
      {
        title: c.name,
        body: c.body,
        key: "Virus wall · DLP · 망 연계 · 근태 관리는 모두 Proxy 구조다.",
        changed: [["~", c.label]],
        focus: ["px", "f"],
        controls: ["use"],
        entities: [
          ...base,
          c.dir === "in" ? wire("f", fw(), x, c.tone, c.label, { fail: u === "virus" }) : wire("f", x, fw(), c.tone, c.label, { fail: u === "dlp" }),
        ],
        tiles: [t("장치 이름", c.name, "l7"), t("검사 대상", c.check), t("방향", c.dir === "in" ? "들어옴" : "나감")],
      },
    ];
  },
};

// =========================================================================== 6절 Reverse Proxy
const ruser = (o: Opt = {}): Block => host("user", P.user, "사용자", { labelPos: "front", ...o });
const dns = (o: Opt = {}): Block => server("dns", P.dns, "DNS", { tone: "l7", labelPos: "front", ...o });
const waf = (o: Opt = {}): Block => box("waf", P.waf, [1.8, 1.8, 1.6], "l7", "WAF", { icon: "lb", sub: "10.10.10.20", ...o });
const rweb = (o: Opt = {}): Block => server("web", P.rweb, "웹 서버", { tone: "l7", sub: "10.10.10.30", ...o });
const rbase = (): Entity[] => [ruser(), dns(), waf(), rweb(), pipe("r1", ruser(), waf()), pipe("r2", waf(), rweb()), pipe("r0", ruser(), dns(), { style: "dashed" })];

const scene6: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "DNS가 WAF를 알려 줌",
      body: "사용자가 도메인을 물으면 DNS는 웹 서버가 아니라 Reverse Proxy(WAF)의 IP 10.10.10.20을 알려 준다.",
      changed: [["+", "DNS 응답 = 10.10.10.20"]],
      focus: ["dns", "q"],
      entities: [...rbase(), wire("q", dns(), ruser(), "res", "→ 10.10.10.20")],
      tiles: [t("사용자가 아는 IP", "10.10.10.20", "l7"), t("웹 서버 직접 접근", "—")],
    },
    {
      title: "WAF가 대신 받음",
      body: "사용자는 WAF와 연결하고, WAF가 검사한 뒤 웹 서버에 따로 연결한다. 사용자는 웹 서버 10.10.10.30에 직접 가지 못한다.",
      key: "Reverse Proxy는 서버 앞에서 연결을 대신 받는다.",
      changed: [["+", "연결 #1 · 연결 #2"]],
      focus: ["waf", "c1", "c2"],
      entities: [...rbase(), wire("c1", ruser(), waf(), "req", "연결 #1"), wire("c2", waf(), rweb(), "req", "연결 #2")],
      tiles: [t("사용자가 아는 IP", "10.10.10.20", "l7"), t("웹 서버 직접 접근", "불가", "res")],
    },
    {
      title: "로그의 출발지",
      body: "웹 서버 로그에는 마지막으로 연결한 WAF의 IP만 남는다. 실제 사용자 IP를 알려면 Reverse Proxy에 XFF 설정을 더해 헤더로 넘겨야 한다.",
      changed: [["~", "로그 IP = WAF"]],
      focus: ["web", "t-log"],
      entities: [...rbase(), tag("t-log", above(rweb(), 1.0), "로그: 10.10.10.20", "warn")],
      tiles: [t("사용자가 아는 IP", "10.10.10.20", "l7"), t("서버 로그 IP", "10.10.10.20", "warn")],
    },
  ],
};

// =========================================================================== 7절 역할과 XFF
const scene7: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "xff",
      label: "XFF 헤더",
      options: [
        { value: "off", label: "안 붙임" },
        { value: "on", label: "붙임" },
        { value: "fake", label: "사용자가 위조" },
      ],
    },
  ],
  defaults: { xff: "on" },
  steps: (p) => {
    const x = (p.xff as "off" | "on" | "fake") || "on";
    const alb = waf({ label: "ALB", sub: "HTTPS 종단" });
    const was2 = server("was2", P.was2, "웹 서버 2", { tone: "l7", labelPos: "front" });
    const base: Entity[] = [ruser(), dns(), alb, rweb({ label: "웹 서버 1" }), was2, pipe("r1", ruser(), alb), pipe("r2", alb, rweb()), pipe("r3", alb, was2), pipe("r0", ruser(), dns(), { style: "dashed" })];
    const logIp = x === "off" ? "ALB IP" : x === "on" ? "사용자 IP" : "위조된 IP (왼쪽 값)";
    return [
      {
        title: "부하분산",
        body: "Reverse Proxy는 요청을 여러 서버에 나눠 준다. AWS의 ALB가 대표다.",
        changed: [["+", "서버 2대"]],
        focus: ["waf", "b1", "b2"],
        entities: [...base, wire("b1", alb, rweb(), "req", "요청 A"), wire("b2", alb, was2, "req", "요청 B")],
        tiles: [t("뒤쪽 서버", "2대"), t("서버 로그 IP", "—")],
      },
      {
        title: "SSL Termination",
        body: "암호화는 ALB에서 풀고, 안쪽 서버로는 HTTP로 보낸다. 서버는 암복호화 부담을 덜고, 인증서는 ALB 한 곳에서 관리한다.",
        changed: [["+", "HTTPS → HTTP"]],
        focus: ["waf", "s1", "s2"],
        entities: [...base, wire("s1", ruser(), alb, "l4", "HTTPS"), wire("s2", alb, rweb(), "req", "HTTP")],
        tiles: [t("뒤쪽 서버", "2대"), t("암호화 해제", "ALB", "res")],
      },
      {
        title: "XFF 헤더",
        body:
          x === "off"
            ? "XFF를 붙이지 않으면 서버 로그에는 ALB의 IP만 남는다."
            : x === "on"
              ? "ALB가 X-Forwarded-For 헤더에 실제 사용자 IP를 적어 넘긴다. 서버는 이 값으로 사용자를 안다."
              : "사용자도 XFF에 가짜 IP를 미리 써 넣을 수 있다. ALB는 실제 IP를 오른쪽에 덧붙이므로, 서버가 맨 왼쪽 값을 그대로 믿으면 위조된 IP를 기록한다.",
        key: "XFF로 실제 IP를 넘기되, 조작될 수 있으니 무조건 믿지 않는다.",
        changed: [["~", `서버 로그 = ${logIp}`]],
        focus: ["web", "h"],
        controls: ["xff"],
        entities: [
          ...base,
          wire("h", alb, rweb(), x === "fake" ? "bad" : "req", x === "off" ? "헤더 없음" : x === "on" ? "XFF: 사용자 IP" : "XFF: 위조 IP"),
        ],
        tiles: [t("뒤쪽 서버", "2대"), t("서버 로그 IP", logIp, x === "on" ? "res" : x === "fake" ? "bad" : "warn")],
      },
    ];
  },
};

// =========================================================================== 8절 세 가지 구조 정리
const scene8: SceneDef = {
  badge: "정리",
  steps: () => {
    const a = box("st-in", uv(-6, 0), [1.8, 1.8, 1.2], "l3", "Inline", { icon: "firewall", sub: "방화벽 · 라우터", labelPos: "front" });
    const b = box("st-oop", uv(0, 0), [1.8, 1.8, 1.2], "l3", "Out of path", { icon: "server", sub: "센서 · Read only", labelPos: "front" });
    const c = box("st-px", uv(6, 0), [1.8, 1.8, 1.2], "l7", "Proxy", { icon: "lb", sub: "Proxy · Reverse Proxy", labelPos: "front" });
    return [
      {
        title: "세 가지 구조",
        body: "Inline은 패킷을 통과시키거나 막는다. Out of path는 센서로 읽기만 한다. Proxy는 소켓 스트림을 다루며 서버 쪽(Proxy)과 앞단(Reverse Proxy)으로 나뉜다.",
        key: "장비 이름을 들으면 구조부터 확인해 되는 일과 안 되는 일을 판단한다.",
        changed: [["+", "Inline · Out of path · Proxy"]],
        focus: ["st-in", "st-oop", "st-px"],
        entities: [a, b, c, tag("t-a", above(a, 0.9), "막기 가능", "res"), tag("t-b", above(b, 0.9), "보기만", "warn"), tag("t-c", above(c, 0.9), "스트림 검사", "l7")],
        tiles: [t("장치 구조", "3가지"), t("판단 기준", "구조")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const seg = shelf(
      "pkt",
      uv(-4, 0),
      [
        { text: "IP", tone: "l3" },
        { text: "TCP", tone: "l4" },
        { text: "세그먼트 데이터", tone: "l7" },
      ],
      { label: "패킷 하나", cell: 1.4 },
    );
    const br = host("br", uv(-8, 5), "브라우저", { labelPos: "front" });
    const s1 = server("srv1", uv(-2, 5), "내 서버", { tone: "l7", labelPos: "front" });
    const s2 = server("srv2", uv(4, 5), "외부 API", { tone: "l7", labelPos: "front" });
    const cf = box("cf", uv(-5, 5), [1.8, 1.8, 1.4], "l7", "Cloudflare", { icon: "lb", sub: "Reverse Proxy" });
    return [
      {
        title: "세그먼트는 패킷 안",
        body: "세그먼트는 패킷 안에 들어 있다. 장치 구조를 나눌 때는 패킷과 소켓 스트림만 구분하면 된다.",
        changed: [["+", "패킷 ⊃ 세그먼트"]],
        focus: ["pkt"],
        entities: [seg],
        tiles: [t("데이터 단위", "2가지 (패킷·스트림)"), t("CORS 적용", "—")],
      },
      {
        title: "CORS는 브라우저 규칙",
        body: "CORS는 브라우저가 지키는 규칙이다. 서버가 다른 서버를 부르는 호출에는 적용되지 않는다.",
        changed: [["+", "서버 간 호출"]],
        focus: ["br", "srv1", "srv2"],
        entities: [{ ...seg, emphasis: "dim" }, br, s1, s2, wire("a", br, s1, "req", "CORS 적용"), wire("b", s1, s2, "req", "CORS 무관")],
        tiles: [t("데이터 단위", "2가지 (패킷·스트림)"), t("CORS 적용", "브라우저만", "l7")],
      },
      {
        title: "Cloudflare",
        body: "Cloudflare 같은 서비스는 내 서버 앞에 서는 Reverse Proxy다. 사용자는 Cloudflare에 연결하고, Cloudflare가 내 서버에 대신 연결한다.",
        key: "이름이 낯설어도 구조로 보면 Proxy 또는 Reverse Proxy다.",
        changed: [["+", "Cloudflare = Reverse Proxy"]],
        focus: ["cf", "c1", "c2"],
        entities: [br, s1, cf, wire("c1", br, cf, "req", "연결 #1"), wire("c2", cf, s1, "req", "연결 #2")],
        tiles: [t("데이터 단위", "2가지 (패킷·스트림)"), t("CORS 적용", "브라우저만", "l7")],
      },
    ];
  },
};

export const proxy: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "Proxy 구조",
        body: "사용자와 서버 사이에서 Proxy가 연결 두 개를 이어 준다.",
        entities: [pc(), px(), web(), pipe("p1", pc(), px()), pipe("p2", px(), web())],
        tiles: [t("TCP 연결 수", "2개")],
      },
    ],
  },
};
