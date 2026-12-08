// 19강 DNS 캐싱과 AWS Route 53 설정 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 같은 배역은 같은 id와 좌표를 쓰고 상태는 tone·emphasis로만 바꾼다.
import type { Block, LessonScenes, P3, SceneDef, Step } from "../types";
import { above, box, flow, host, pipe, proc, router, server, shelf, store, tag, topOf, uv, wire, attacker, go } from "../kit";

type Opt = Partial<Omit<Block, "kind" | "id" | "at">>;
const mod = (b: Block, o: Opt): Block => ({ ...b, ...o });

/** 블록 윗면을 차례로 잇는 경로 (사이 블록 위로 넘어간다) */
const hop = (bs: Block[], lift = 0.9): P3[] => {
  const out: P3[] = [];
  for (let i = 0; i < bs.length - 1; i++) {
    const seg = go(topOf(bs[i], 0.15), topOf(bs[i + 1], 0.15), lift);
    out.push(...(i === 0 ? seg : seg.slice(1)));
  }
  return out;
};

// =========================================================================== 1절 공유기
const A_PC = host("pc", uv(-5, 0), "PC", { sub: "192.168.0.10", labelPos: "front" });
const A_RT = router("rt", uv(0, 0), "공유기", { sub: "192.168.0.1", labelPos: "front" });
const A_OUT = server("out", uv(5, 0), "바깥 DNS", { tone: "l7", sub: "예: 168.126.63.1", labelPos: "front" });

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "DNS 포워딩",
      body: "공유기는 IP 주소를 공유하면서 DNS 포워딩 기능도 함께 제공한다. 그래서 집 안 PC의 DNS 서버 주소는 공유기 주소인 192.168.0.1로 나온다.",
      changed: [["+", "PC의 DNS 서버 = 공유기"]],
      focus: ["pc", "rt", "dns-addr", "q1"],
      entities: [
        A_PC, A_RT,
        tag("dns-addr", above(A_PC, 1.0), "DNS 서버: 192.168.0.1", "l3"),
        wire("q1", A_PC, A_RT, "req", "이름 질의"),
      ],
      tiles: [
        { label: "DNS 서버 주소", value: "192.168.0.1", tone: "l3" },
        { label: "공유기 역할", value: "DNS 포워딩 + IP 공유" },
      ],
    },
    {
      title: "대신 질의",
      body: "바깥 DNS에 질의하고 정보를 받아 오는 일은 공유기가 한다. 공유기가 집 안의 캐시 DNS 역할을 하는 것이다.",
      changed: [["+", "공유기 → 바깥 DNS 질의"]],
      focus: ["rt", "out", "q2", "r2"],
      entities: [
        A_PC, A_RT, A_OUT,
        tag("dns-addr", above(A_PC, 1.0), "DNS 서버: 192.168.0.1", "l3"),
        wire("q2", A_RT, A_OUT, "req", "대신 질의", { lane: -1 }),
        wire("r2", A_OUT, A_RT, "res", "응답", { lane: 1 }),
      ],
      tiles: [
        { label: "DNS 서버 주소", value: "192.168.0.1", tone: "l3" },
        { label: "공유기 역할", value: "캐시 DNS", tone: "l7" },
      ],
    },
    {
      title: "공유기 고장",
      body: "공유기가 해킹당하거나 다운되면 집 안 PC는 인터넷이 안 된다. 18강의 1.25 인터넷 대란처럼 캐시 DNS가 멈추면 이름 풀이 전체가 멈춘다.",
      changed: [["~", "공유기: 정상 → 다운"]],
      focus: ["rt", "pc", "q1"],
      entities: [
        A_PC, mod(A_RT, { emphasis: "down" }), A_OUT,
        tag("dns-addr", above(A_PC, 1.0), "DNS 서버: 192.168.0.1", "bad"),
        wire("q1", A_PC, A_RT, "bad", "질의 실패", { fail: true }),
      ],
      tiles: [
        { label: "DNS 서버 주소", value: "192.168.0.1 (응답 없음)", tone: "bad" },
        { label: "이름 풀이", value: "중단", tone: "bad" },
      ],
    },
    {
      title: "주소 변경",
      body: "DNS 포워딩만 고장 났다면 PC의 인터넷 설정에서 DNS 서버 주소를 다른 곳으로 바꾸면 된다. 공유기를 거치지 않고 바깥 DNS에 직접 묻는다.",
      key: "공유기 DNS가 고장 나면 PC의 DNS 서버 주소를 바꿔 우회한다.",
      changed: [["~", "PC의 DNS 서버: 공유기 → 다른 DNS"]],
      focus: ["pc", "out", "q4"],
      entities: [
        A_PC, mod(A_RT, { emphasis: "down" }), A_OUT,
        tag("dns-addr", above(A_PC, 1.0), "DNS 서버: 바깥 DNS", "res"),
        wire("q4", A_PC, A_OUT, "req", "직접 질의"),
      ],
      tiles: [
        { label: "DNS 서버 주소", value: "168.126.63.1 (예)", tone: "res" },
        { label: "이름 풀이", value: "복구", tone: "res" },
      ],
    },
  ],
};

// =========================================================================== 2절 캐시 계층
const LAYERS = ["br", "os", "rt", "isp", "auth"] as const;
const LAYER_NAME = ["브라우저", "운영체제", "공유기", "ISP 캐시 DNS", "권한 있는 DNS"];
const B_BR = proc("br", uv(-8, 0), "브라우저 캐시", { sub: "애플리케이션", labelPos: "front" });
const B_OS = host("os", uv(-4, 0), "운영체제 캐시", { sub: "DNS Client", labelPos: "front" });
const B_RT = router("rt", uv(0, 0), "공유기 캐시", { labelPos: "front" });
const B_ISP = server("isp", uv(4, 0), "ISP 캐시 DNS", { tone: "l7", labelPos: "front" });
const B_AUTH = server("auth", uv(8, 0), "권한 있는 DNS", { tone: "l7", labelPos: "front" });
const B_ALL = [B_BR, B_OS, B_RT, B_ISP, B_AUTH];
const FLUSH = ["Clear host cache", "ipconfig /flushdns", "재시작", "유효기간(TTL) 만료 대기"];

const scene2: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "cache",
      label: "옛 답이 남은 곳",
      options: [
        { value: "none", label: "없음" },
        { value: "br", label: "브라우저" },
        { value: "os", label: "운영체제" },
        { value: "rt", label: "공유기" },
        { value: "isp", label: "ISP" },
      ],
    },
  ],
  defaults: { cache: "os" },
  steps: ({ cache }) => {
    const hit = Math.max(0, LAYERS.indexOf(String(cache) as (typeof LAYERS)[number]));
    const stale = hit < 4;
    const nodes = (state: "ask" | "flush"): Block[] =>
      B_ALL.map((b, i) => {
        if (!stale) return b;
        if (i === hit) return state === "ask" || hit === 3 ? mod(b, { tone: "warn", emphasis: "alert" }) : mod(b, { tone: "paper" });
        if (i > hit && state === "ask") return mod(b, { emphasis: "dim" });
        return b;
      });
    const steps: Step[] = [
      {
        title: "조회 순서",
        body: "이름은 안쪽 캐시부터 찾는다. 브라우저, 운영체제, 공유기, ISP 캐시 DNS 순서로 묻고, 앞 단계에 답이 있으면 거기서 끝난다.",
        changed: [["+", "안쪽 → 바깥 조회 순서"]],
        entities: [...B_ALL, flow("walk", hop(B_ALL), "req", "캐시마다 조회", { dur: 3.2 })],
        tiles: [
          { label: "물어본 곳", value: "5곳" },
          { label: "응답한 곳", value: "권한 있는 DNS", tone: "l7" },
        ],
      },
      {
        title: "캐시 적중",
        body: stale
          ? `${LAYER_NAME[hit]}에 옛 답이 남아 있으면 거기서 응답이 끝난다. 권한 있는 DNS의 설정을 바꿨어도 옛 값이 보여 "반영이 안 된다"처럼 느껴진다.`
          : "어느 캐시에도 답이 없으면 권한 있는 DNS까지 가서 새 설정을 받는다. 돌아오는 길에 각 단계가 그 답을 캐싱한다.",
        changed: stale ? [["~", `${LAYER_NAME[hit]}: 옛 답 적중`]] : [["~", "캐시 모두 비어 있음"]],
        controls: ["cache"],
        focus: [LAYERS[hit], "ask"],
        entities: [
          ...nodes("ask"),
          flow("ask", hop(B_ALL.slice(0, hit + 1)), stale ? "warn" : "req", stale ? "옛 답이 먼저 나온다" : "끝까지 질의", { dur: 2.6 }),
        ],
        tiles: [
          { label: "물어본 곳", value: `${hit + 1}곳` },
          { label: "응답한 곳", value: LAYER_NAME[hit], tone: stale ? "warn" : "l7" },
          { label: "받은 IP", value: stale ? "옛 IP" : "새 IP", tone: stale ? "warn" : "res" },
        ],
      },
      {
        title: "캐시 비우기",
        body:
          hit === 3
            ? "ISP 캐시 DNS는 사용자가 비울 수 없어서 레코드의 유효기간(TTL)이 끝나야 새 값을 받는다. 그래서 설정을 바꾸기 전에 TTL을 미리 짧게 줄여 둔다(보충)."
            : stale
              ? `${LAYER_NAME[hit]} 캐시를 비우면 다음 조회가 바깥으로 나가 새 설정을 받는다. 브라우저·운영체제 모두 비워야 새 값이 보인다.`
              : "비울 캐시가 없으면 이미 새 설정이 보인다. 설정을 바꿨는데 반영이 안 되면 캐시부터 비운다.",
        key: "도메인 설정을 바꿨는데 반영이 안 되면 안쪽 캐시부터 비운다.",
        changed: hit === 3 ? [["~", "ISP 캐시: 만료까지 대기"]] : stale ? [["-", `${LAYER_NAME[hit]} 옛 캐시 비움`]] : [["~", "비울 캐시 없음"]],
        controls: ["cache"],
        focus: [LAYERS[stale ? hit : 4], "ask"],
        entities: [
          ...nodes("flush"),
          hit === 3
            ? flow("ask", hop(B_ALL.slice(0, 4)), "warn", "비울 수 없음", { fail: true })
            : flow("ask", hop(B_ALL), "res", "새 답", { dur: 3.2 }),
        ],
        tiles: [
          { label: "비우는 법 (보충)", value: stale ? FLUSH[hit] : "비울 캐시 없음", tone: hit === 3 ? "warn" : undefined },
          { label: "받은 IP", value: hit === 3 ? "옛 IP" : "새 IP", tone: hit === 3 ? "warn" : "res" },
        ],
      },
    ];
    return steps;
  },
};

// =========================================================================== 3절 hosts·localhost
const C_BR = proc("br", uv(-6, 1), "브라우저", { labelPos: "front" });
const C_OS = host("os", uv(-1.5, 1), "운영체제", { sub: "DNS Client", labelPos: "front" });
const C_DNS = server("dns", uv(5, 1), "캐시 DNS", { tone: "l7", labelPos: "front" });
const C_APP = proc("app", uv(0.5, -4), "Node.js 서버", { sub: ":3000", tone: "l7" });
const hostsShelf = (on: boolean) =>
  shelf("hosts", uv(-5, -4), [
    { text: "이름", tone: "paper" },
    { text: "IP", tone: "l3" },
    { text: on ? "www" : "", tone: on ? "warn" : "neutral" },
  ], { label: "hosts 파일" });

const scene3: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "name",
      label: "주소창에 입력한 이름",
      options: [
        { value: "www", label: "www.nullnull.co.kr" },
        { value: "lh", label: "localhost" },
      ],
    },
    {
      kind: "toggle",
      id: "hosts",
      label: "hosts에 테스트 줄 (보충)",
      options: [
        { value: "off", label: "없음" },
        { value: "on", label: "127.0.0.1 www 추가" },
      ],
    },
  ],
  defaults: { name: "www", hosts: "off" },
  steps: ({ name, hosts }) => {
    const local = name === "lh" || hosts === "on";
    const viaHosts = name !== "lh" && hosts === "on";
    return [
      {
        title: "hosts 파일",
        body: "hosts 파일은 이름–IP 쌍을 PC 안에 직접 적어 두는 곳이다. 운영체제 설정 쪽에 있어서 DNS 서버에 묻기 전에 PC 안에서 답이 나올 수 있다.",
        changed: [["+", "hosts 파일 (이름–IP 쌍)"]],
        focus: ["hosts", "os"],
        entities: [C_BR, C_OS, hostsShelf(false), wire("q", C_BR, C_OS, "req", "이름 조회")],
        tiles: [
          { label: "이름 풀이 위치", value: "PC 안" },
          { label: "DNS 질의", value: "보내지 않음" },
        ],
      },
      {
        title: "풀이 경로",
        body: local
          ? viaHosts
            ? "hosts의 테스트 줄이 이겨서 DNS에 묻지 않고 내 PC(127.0.0.1)로 접속한다. 테스트가 끝나면 이 줄을 지워야 진짜 서버가 보인다."
            : "localhost는 DNS 서버에 묻지 않고 PC 안에서 127.0.0.1로 바뀐다. 공유기도 DNS 서버도 거치지 않는다."
          : "hosts에 줄이 없으면 운영체제는 DNS에 묻는다. 캐시 DNS가 권한 있는 DNS까지 가서 IP를 받아 온다.",
        changed: local ? [["~", "이름 → 127.0.0.1 (PC 안)"]] : [["~", "이름 → DNS 질의"]],
        controls: ["name", "hosts"],
        focus: local ? ["os", "app", "to-app"] : ["os", "dns", "to-dns"],
        entities: [
          C_BR, C_OS, C_DNS, C_APP, hostsShelf(viaHosts),
          wire("q", C_BR, C_OS, "req", "이름 조회"),
          local ? wire("to-app", C_OS, C_APP, "res", "127.0.0.1") : wire("to-dns", C_OS, C_DNS, "req", "DNS 질의"),
        ],
        tiles: [
          { label: "이름 풀이 위치", value: local ? "PC 안" : "PC 밖 (DNS)", tone: local ? "res" : "l7" },
          { label: "DNS 질의", value: local ? "보내지 않음" : "보냄", tone: local ? "res" : "req" },
          { label: "풀린 IP", value: local ? "127.0.0.1" : "DNS가 알려 준 IP" },
        ],
      },
      {
        title: "PC 안 변환",
        body: "localhost:3000은 127.0.0.1:3000과 같다. DNS가 바꿔 준 것이 아니라 PC 안의 설정에 따라 변환된다.",
        key: "localhost는 DNS에 없다. PC 안에서 127.0.0.1로 바뀐다.",
        changed: [["~", "변환 주체: 운영체제 DNS Client (확인 필요)"]],
        focus: ["os", "app", "to-app"],
        entities: [
          C_BR, C_OS, mod(C_DNS, { emphasis: "dim" }), C_APP, hostsShelf(false),
          wire("q", C_BR, C_OS, "req", "localhost:3000"),
          wire("to-app", C_OS, C_APP, "res", "127.0.0.1:3000"),
        ],
        tiles: [
          { label: "이름 풀이 위치", value: "PC 안", tone: "res" },
          { label: "DNS 질의", value: "보내지 않음", tone: "res" },
          { label: "풀린 IP", value: "127.0.0.1" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절 주소창 질문
const D_PC = host("pc", uv(-6, 0), "내 PC", { labelPos: "front" });
const D_RT = router("rt", uv(-2, 0), "공유기", { labelPos: "front" });
const D_DNS = server("dns", uv(3, -3.5), "캐시 DNS", { tone: "l7" });
const D_WEB = server("web", uv(3, 3.5), "웹 서버", { tone: "l7", labelPos: "front" });

const scene4: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "내 PC",
      body: "먼저 내 PC 안에서 브라우저 캐시, 운영체제 캐시, 브라우저 설정, hosts 파일을 본다. 여기서 답이 나오지 않으면 공유기를 타고 나간다.",
      changed: [["+", "내 PC 안의 확인 지점 4곳"]],
      focus: ["pc", "pc-tag"],
      entities: [D_PC, tag("pc-tag", above(D_PC, 1.0), "브라우저·OS 캐시 · 설정 · hosts", "l7")],
      tiles: [
        { label: "현재 단계", value: "1 · 내 PC" },
        { label: "확인 지점", value: "4곳" },
      ],
    },
    {
      title: "공유기·DNS",
      body: "공유기가 DNS로 설정돼 있으면 그 영향을 받고, 아니면 PC의 DNS 설정에 따라 접근할 DNS가 정해진다. 캐시 DNS가 이름을 IP로 바꿔 온다.",
      changed: [["+", "공유기 · 캐시 DNS"], ["+", "이름 질의"]],
      focus: ["rt", "dns", "q1", "q2"],
      entities: [
        D_PC, D_RT, D_DNS,
        wire("q1", D_PC, D_RT, "req", "이름 질의"),
        wire("q2", D_RT, D_DNS, "req", "이름 → IP"),
      ],
      tiles: [
        { label: "현재 단계", value: "2 · 공유기와 DNS" },
        { label: "DNS 질의", value: "보냄", tone: "req" },
      ],
    },
    {
      title: "TCP 연결",
      body: "받은 IP로 서버에 TCP/IP 연결을 만든다. DNS는 이 단계 앞에서 이미 끝났다.",
      changed: [["+", "웹 서버 · TCP 연결"]],
      focus: ["web", "tcp"],
      entities: [D_PC, D_RT, mod(D_DNS, { emphasis: "dim" }), D_WEB, wire("tcp", D_PC, D_WEB, "l4", "TCP 연결")],
      tiles: [
        { label: "현재 단계", value: "3 · TCP 연결", tone: "l4" },
        { label: "DNS 질의", value: "끝남" },
      ],
    },
    {
      title: "HTTP 세션",
      body: "그다음에는 HTTP 레이어의 일이 이어진다. 면접에서는 이 순서대로 답한다.",
      key: "내 PC → 공유기 → DNS → 서버와 TCP 연결 → HTTP 순서로 답한다.",
      changed: [["~", "TCP 위에 HTTP 요청·응답"]],
      focus: ["web", "http-q", "http-r"],
      entities: [
        D_PC, D_RT, mod(D_DNS, { emphasis: "dim" }), D_WEB,
        wire("http-q", D_PC, D_WEB, "l7", "HTTP 요청", { lane: -1 }),
        wire("http-r", D_WEB, D_PC, "res", "HTTP 응답", { lane: 1 }),
      ],
      tiles: [
        { label: "현재 단계", value: "4 · HTTP 세션", tone: "l7" },
        { label: "답하는 순서", value: "5단계 (PC→공유기→DNS→TCP→HTTP)" },
      ],
    },
  ],
};

// =========================================================================== 5절 DNS 운영
const E_OWNER = host("owner", uv(-5, 0), "나 (도메인 구매자)", { labelPos: "front" });
const E_MY = server("mydns", uv(2.5, -7), "내 DNS 서버", { tone: "l7", sub: "원칙" });
const E_GB = server("gabia", uv(2.5, 0), "가비아 DNS 대행", { tone: "l7" });
const E_R53 = server("r53", uv(2.5, 7), "AWS Route 53", { tone: "l7", labelPos: "front" });

const scene5: SceneDef = {
  badge: "비교",
  steps: () => [
    {
      title: "내 DNS 서버",
      body: "도메인을 사면 원래는 그 안의 호스트 이름과 IP를 관리할 DNS 서버를 내가 가져야 한다. 네이버 정도의 회사가 아니면 보통 그렇게 하지 않는다.",
      changed: [["+", "원칙: 내 DNS 서버"]],
      focus: ["owner", "mydns", "set"],
      entities: [E_OWNER, E_MY, wire("set", E_OWNER, E_MY, "req", "이름·IP 관리")],
      tiles: [
        { label: "DNS 운영 주체", value: "내 서버" },
        { label: "직접 운영 부담", value: "있음", tone: "warn" },
      ],
    },
    {
      title: "가비아 대행",
      body: "DNS 서버가 없으면 도메인을 판 가비아가 DNS 설정을 대신 제공한다. 가비아 화면에서 레코드를 매핑하며 2단계 인증으로 보호된다.",
      changed: [["+", "가비아 DNS 대행"], ["~", "내 DNS 서버: 사용 안 함"]],
      focus: ["owner", "gabia", "set"],
      entities: [E_OWNER, mod(E_MY, { emphasis: "dim" }), E_GB, wire("set", E_OWNER, E_GB, "req", "설정 (2단계 인증)")],
      tiles: [
        { label: "DNS 운영 주체", value: "가비아 DNS 대행", tone: "l7" },
        { label: "직접 운영 부담", value: "없음", tone: "res" },
      ],
    },
    {
      title: "Route 53",
      body: "AWS에서 서비스하면 Route 53이 내 DNS 서버처럼 동작한다. 도메인을 가비아에서 샀다면 가비아 쪽 설정 일부도 직접 고쳐 줘야 한다.",
      key: "다른 곳에서 산 도메인을 Route 53으로 운영하려면 산 곳의 설정도 고친다.",
      changed: [["+", "AWS Route 53"], ["~", "가비아 설정 일부 수정"]],
      focus: ["owner", "gabia", "r53", "set", "fix"],
      entities: [
        E_OWNER, mod(E_MY, { emphasis: "dim" }), E_GB, E_R53,
        wire("set", E_OWNER, E_R53, "req", "Route 53 설정"),
        tag("fix", above(E_GB), "가비아 설정 일부 수정", "warn"),
      ],
      tiles: [
        { label: "DNS 운영 주체", value: "Route 53", tone: "l7" },
        { label: "직접 운영 부담", value: "없음", tone: "res" },
        { label: "고칠 곳", value: "2곳 (Route 53 · 가비아)", tone: "warn" },
      ],
    },
  ],
};

// =========================================================================== 6절 레코드 목록
const F_R53 = server("r53", uv(-5, 0), "Route 53", { tone: "l7", sub: "권한 있는 DNS", labelPos: "front" });
const recBase = shelf("rec-base", uv(0, -4), [
  { text: "A", tone: "l3" }, { text: "NS", tone: "l7" }, { text: "SOA", tone: "neutral" },
], { label: "기본 레코드" });
const recVerify = shelf("rec-verify", uv(0, 0), [
  { text: "CNAME", tone: "warn" }, { text: "CNAME", tone: "warn" }, { text: "CNAME", tone: "warn" }, { text: "CNAME", tone: "warn" },
], { label: "검증용 CNAME" });
const recSvc = shelf("rec-svc", uv(0, 4), [
  { text: "api", tone: "l3" }, { text: "cdn", tone: "paper" }, { text: "www", tone: "paper" },
], { label: "서비스 이름" });

const scene6: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "레코드 종류",
      body: "Route 53 화면에는 A, NS, SOA, CNAME 레코드가 들어 있다. A는 도메인에서 IP로, NS는 이 도메인의 권한 있는 네임서버를, SOA는 도메인 관리 정보를 담는다.",
      changed: [["+", "A · NS · SOA"]],
      focus: ["r53", "rec-base"],
      entities: [F_R53, recBase, pipe("p1", F_R53, recBase)],
      tiles: [
        { label: "레코드 종류", value: "4종 (A · NS · SOA · CNAME)" },
        { label: "NS의 뜻", value: "권한 있는 네임서버", tone: "l7" },
      ],
    },
    {
      title: "검증 CNAME",
      body: "사람이 외워 칠 수 없는 이상한 이름의 CNAME 4개는 \"그 도메인을 정말 가졌나\"를 검증하려고 넣은 것이다. 설정을 수정할 수 있는 사람이어야 레코드 하나를 넣을 수 있기 때문이다.",
      changed: [["+", "검증용 CNAME 4개"]],
      focus: ["r53", "rec-verify"],
      entities: [F_R53, recBase, recVerify, pipe("p1", F_R53, recBase), pipe("p2", F_R53, recVerify)],
      tiles: [
        { label: "검증용 CNAME", value: "4개", tone: "warn" },
        { label: "검증하는 것", value: "도메인 소유" },
      ],
    },
    {
      title: "서비스 이름",
      body: "api는 A 레코드로 API 서버를 가리키고, cdn과 www는 CNAME으로 CDN을 가리킨다. 이 값들은 8절에서 따라가 본다.",
      key: "서비스 이름 레코드: api는 A, cdn·www는 CNAME.",
      changed: [["+", "api · cdn · www 레코드"]],
      focus: ["r53", "rec-svc"],
      entities: [
        F_R53, recBase, recVerify, recSvc,
        pipe("p1", F_R53, recBase), pipe("p2", F_R53, recVerify), pipe("p3", F_R53, recSvc),
      ],
      tiles: [
        { label: "서비스 이름", value: "3개 (api · cdn · www)" },
        { label: "검증용 CNAME", value: "4개", tone: "warn" },
      ],
    },
  ],
};

// =========================================================================== 7절 권한 있는 DNS와 위임
type Owner = "self" | "gabia" | "r53";
const G_CACHE = server("cache", uv(0, 3), "캐시 DNS", { tone: "l7", sub: "168.126.63.1", labelPos: "front" });
const G_ROOT = server("root", uv(-6, -1), "루트 DNS", { tone: "l7" });
const G_TLD = server("tld", uv(0, -3), "kr · co.kr 서버", { tone: "l7" });
const authNode = (o: Owner) =>
  server("auth", uv(6, -1), o === "self" ? "내 DNS 서버" : o === "gabia" ? "가비아 DNS 대행" : "Route 53", {
    tone: "l7",
    sub: o === "self" ? "3.3.3.3" : o === "r53" ? "네임서버 4개" : undefined,
  });

const scene7: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "owner",
      label: "NS를 등록한 곳",
      options: [
        { value: "self", label: "내 DNS 서버" },
        { value: "gabia", label: "가비아 대행" },
        { value: "r53", label: "Route 53" },
      ],
    },
  ],
  defaults: { owner: "r53" },
  steps: ({ owner }) => {
    const o = (owner as Owner) in { self: 1, gabia: 1, r53: 1 } ? (owner as Owner) : "r53";
    const ans = o === "r53" ? "CNAME → CloudFront 이름" : "www = 3.3.3.4 (A)";
    return [
      {
        title: "루트에 질의",
        body: "캐시 DNS는 먼저 루트 DNS에 묻는다. 루트는 도메인의 kr을 보고 kr 전문 서버를 알려 준다.",
        changed: [["+", "① 루트 DNS 질의"]],
        focus: ["cache", "root", "q1", "r1"],
        entities: [
          G_CACHE, G_ROOT,
          wire("q1", G_CACHE, G_ROOT, "req", "① 질의", { lane: -1 }),
          wire("r1", G_ROOT, G_CACHE, "res", "kr 전문 서버 안내", { lane: 1 }),
        ],
        tiles: [
          { label: "질의한 곳", value: "루트 DNS", tone: "l7" },
          { label: "받은 답", value: "kr 전문 서버 안내" },
        ],
      },
      {
        title: "co.kr 질의",
        body: "kr 다음에 co를 거치면 co.kr 쪽에 \"nullnull은 이 DNS에 물어라\"는 NS가 등록돼 있다. 그 NS가 권한 있는 DNS를 정한다.",
        changed: [["+", "② 더 안쪽으로 질의"], ["+", "nullnull의 NS 확인"]],
        focus: ["cache", "tld", "tld-tag", "q2", "r2"],
        entities: [
          G_CACHE, mod(G_ROOT, { emphasis: "dim" }), G_TLD,
          tag("tld-tag", above(G_TLD, 1.0), "nullnull의 NS 보관", "l7"),
          wire("q2", G_CACHE, G_TLD, "req", "② 질의", { lane: -1 }),
          wire("r2", G_TLD, G_CACHE, "res", "nullnull의 NS", { lane: 1 }),
        ],
        tiles: [
          { label: "질의한 곳", value: "kr · co.kr 서버", tone: "l7" },
          { label: "받은 답", value: "nullnull의 NS", tone: "l7" },
        ],
      },
      {
        title: "권한 DNS",
        body: "마지막 질문은 NS가 가리킨 권한 있는 DNS로 간다. \"너희 집에 www 살지? IP 알려 줘\"에 진짜 답을 아는 곳은 여기뿐이다.",
        key: "상위 도메인에 등록한 NS가 권한 있는 DNS를 정한다.",
        changed: [["+", "③ 권한 있는 DNS 질의"], ["~", `권한 있는 DNS: ${o === "self" ? "내 서버" : o === "gabia" ? "가비아" : "Route 53"}`]],
        controls: ["owner"],
        focus: ["cache", "auth", "q3", "r3"],
        entities: [
          G_CACHE, mod(G_ROOT, { emphasis: "dim" }), mod(G_TLD, { emphasis: "dim" }), authNode(o),
          wire("q3", G_CACHE, authNode(o), "req", "③ www의 IP는?", { lane: -1 }),
          wire("r3", authNode(o), G_CACHE, "res", ans, { lane: 1 }),
        ],
        tiles: [
          { label: "질의한 곳", value: "권한 있는 DNS", tone: "l7" },
          { label: "받은 답", value: o === "r53" ? "CloudFront 이름" : "3.3.3.4 (A)", tone: "res" },
          {
            label: "권한 있는 DNS",
            value: o === "self" ? "3.3.3.3 (내 서버)" : o === "gabia" ? "가비아 네임서버" : "4개 (Route 53 네임서버)",
            tone: "l7",
          },
        ],
      },
    ] as Step[];
  },
};

// =========================================================================== 8절 CDN·WAF
const H_CACHE = server("cache", uv(-5, 0), "캐시 DNS", { tone: "l7", labelPos: "front" });
const H_R53 = server("r53", uv(0, -4), "Route 53", { tone: "l7", sub: "권한 있는 DNS" });
const H_CF = server("cf", uv(0, 4), "CloudFront", { tone: "l7", sub: "CDN + WAF", labelPos: "front" });
const H_ORG = box("origin", uv(5, 0), [1.8, 1.8, 1.4], "l3", "오리진", { sub: "프런트엔드 · S3", labelPos: "front" });

const scene8: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "권한 DNS",
      body: "권한 있는 DNS에 가도 IP가 바로 나오지 않는다. 프런트엔드가 CloudFront와 연동돼 있어서 다른 이름(d2h9…cloudfront.net)이 돌아온다.",
      changed: [["+", "권한 있는 DNS의 답: CloudFront 이름"]],
      focus: ["cache", "r53", "q1", "r1"],
      entities: [
        H_CACHE, H_R53,
        wire("q1", H_CACHE, H_R53, "req", "www 질의", { lane: -1 }),
        wire("r1", H_R53, H_CACHE, "res", "d2h9…cloudfront.net", { lane: 1 }),
      ],
      tiles: [
        { label: "이름 풀이 단계", value: "1 · 권한 있는 DNS" },
        { label: "받은 답", value: "CloudFront 이름", tone: "res" },
      ],
    },
    {
      title: "이름 다시 풀기",
      body: "캐시 DNS는 그 CloudFront 이름을 다시 풀어 CDN 엣지의 IP를 받는다. 엣지 IP는 한 개가 아니라 여러 개가 돌아올 수 있다.",
      changed: [["+", "CloudFront 이름 재질의"], ["+", "엣지 IP"]],
      focus: ["cache", "cf", "q2", "r2"],
      entities: [
        H_CACHE, mod(H_R53, { emphasis: "dim" }), H_CF,
        wire("q2", H_CACHE, H_CF, "req", "이름 재질의", { lane: -1 }),
        wire("r2", H_CF, H_CACHE, "res", "엣지 IP 여러 개", { lane: 1 }),
      ],
      tiles: [
        { label: "이름 풀이 단계", value: "2 · CloudFront 이름" },
        { label: "받은 답", value: "엣지 IP 여러 개", tone: "res" },
      ],
    },
    {
      title: "WAF·오리진",
      body: "사용자는 WAF가 붙은 앞단에 접속하고, 앞단은 캐시에 없는 내용을 오리진에서 가져온다. 강의는 WAF를 별도 주소로 설명했지만 CloudFront에서는 엣지 안의 규칙으로 동작한다(확인 필요).",
      changed: [["+", "WAF 규칙"], ["+", "오리진 연결"]],
      focus: ["cf", "origin", "waf", "fetch"],
      entities: [
        H_CACHE, mod(H_R53, { emphasis: "dim" }), H_CF, H_ORG,
        tag("waf", above(H_CF, 1.0), "WAF 규칙 적용", "bad"),
        wire("fetch", H_CF, H_ORG, "l7", "캐시에 없으면 가져옴"),
      ],
      tiles: [
        { label: "이름 풀이 단계", value: "3 · 앞단 → 오리진" },
        { label: "접속하는 곳", value: "CDN + WAF 앞단", tone: "l7" },
      ],
    },
    {
      title: "고리 끊김",
      body: "한 번의 주소 입력은 Route 53, CloudFront 이름, 엣지 IP, 오리진 연결 고리를 거친다. 고리 하나만 끊겨도 서비스 페이지는 열리지 않는다.",
      key: "Route 53 → CloudFront 이름 → 엣지 IP → 오리진, 고리 하나만 끊겨도 안 열린다.",
      changed: [["~", "오리진: 정상 → 끊김"]],
      focus: ["origin", "fetch"],
      entities: [
        H_CACHE, mod(H_R53, { emphasis: "dim" }), H_CF, mod(H_ORG, { emphasis: "down" }),
        wire("fetch", H_CF, H_ORG, "bad", "연결 실패", { fail: true }),
      ],
      tiles: [
        { label: "이름 풀이 단계", value: "4 · 연결 고리 확인" },
        { label: "서비스 페이지", value: "열리지 않음", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 9절 면접 답·해커 관점
const I_PC = host("pc", uv(-6, 0), "PC", { labelPos: "front" });
const I_CACHE = server("cache", uv(-1, 0), "캐시 DNS", { tone: "l7", labelPos: "front" });
const I_AUTH = server("auth", uv(4, 0), "권한 있는 DNS", { tone: "l7", labelPos: "front" });
const I_MID = attacker("mid", uv(-3.5, -4), "위·변조 가능 지점");
const scopeShelf = shelf("scope", uv(2.5, -8), [
  { text: "구조", tone: "l7" }, { text: "권한", tone: "l7" }, { text: "CDN", tone: "l7" }, { text: "커널", tone: "neutral" },
], { label: "면접 답의 범위" });

const scene9: SceneDef = {
  badge: "문제",
  steps: () => [
    {
      title: "고리 하나",
      body: "DNS 체계는 복잡해서 연결 고리 하나만 끊겨도 서비스 페이지에 못 들어간다. \"주소창에 URL을 치면?\"은 이 고리를 모두 건드리는 질문이다.",
      changed: [["~", "권한 있는 DNS: 정상 → 응답 없음"]],
      focus: ["auth", "q"],
      entities: [
        I_PC, I_CACHE, mod(I_AUTH, { emphasis: "down" }),
        wire("q", I_CACHE, I_AUTH, "bad", "응답 없음", { fail: true }),
      ],
      tiles: [
        { label: "끊긴 고리", value: "1개", tone: "bad" },
        { label: "서비스 접속", value: "실패", tone: "bad" },
      ],
    },
    {
      title: "평문 질의",
      body: "해커 관점에서 DNS 질의는 평문이라 위조하거나 변조할 수 있다. 우리나라도 유해 사이트 차단을 위해 ISP 수준에서 질의를 조사하고 필요하면 조작·리다이렉트한다.",
      changed: [["+", "중간에서 위·변조"]],
      focus: ["mid", "fake", "pc"],
      entities: [
        I_PC, I_CACHE, I_AUTH, I_MID,
        wire("fake", I_MID, I_PC, "bad", "위조 응답"),
      ],
      tiles: [
        { label: "DNS 질의", value: "평문", tone: "bad" },
        { label: "위·변조", value: "가능", tone: "bad" },
      ],
    },
    {
      title: "답의 범위",
      body: "면접에서는 DNS 서비스 구조, 권한 있는 데이터베이스, 그 전에 CDN이 있다는 것까지 섞어 답하면 훌륭하다. OS 레벨까지 깊이 갈 필요는 없고 커널 이야기는 별로 메리트가 없다.",
      key: "면접 답은 권한 있는 DNS와 CDN까지면 된다.",
      changed: [["+", "답의 범위: 구조 · 권한 DNS · CDN"]],
      focus: ["scope"],
      entities: [I_PC, I_CACHE, I_AUTH, mod(I_MID, { emphasis: "dim" }), scopeShelf],
      tiles: [
        { label: "면접 답의 범위", value: "권한 있는 DNS + CDN", tone: "l7" },
        { label: "OS 깊이", value: "필요 없음" },
      ],
    },
  ],
};

// =========================================================================== 10절 엔드포인트 보안
const J_CHROME = proc("chrome", uv(-7, -2.5), "크롬", { sub: "유저 모드", labelPos: "front" });
const J_KAKAO = proc("kakao", uv(-7, 2.5), "카카오톡", { sub: "유저 모드", labelPos: "front" });
const J_SVC = box("svc", uv(-1, 0), [2, 2, 1.2], "l4", "소켓 서비스", { sub: "정해진 인터페이스", labelPos: "front" });
const J_TCP = box("tcp", uv(5, 0), [2, 2, 1.2], "l4", "TCP 스택", { sub: "커널 모드", labelPos: "front" });

const scene10: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "플러그인",
      body: "브라우저 플러그인은 크롬에 꽂아 쓰므로 크롬만 통제된다. 엣지·파이어폭스·웨일은 따로 해야 한다.",
      changed: [["+", "① 브라우저 플러그인"]],
      focus: ["chrome", "t1"],
      entities: [J_CHROME, J_KAKAO, J_SVC, J_TCP, tag("t1", above(J_CHROME, 1.0), "① 플러그인: 크롬만", "l7")],
      tiles: [
        { label: "감시 범위", value: "1개 앱 (크롬)" },
        { label: "위험도", value: "낮음", tone: "res" },
      ],
    },
    {
      title: "서비스 필터",
      body: "프로그램은 소켓 서비스를 통해 소켓을 쓰므로 이 계층의 정해진 인터페이스에 필터를 건다. 대부분 적어도 이 수준에서 하고, 모든 앱을 잡을 수 있다.",
      changed: [["+", "② 서비스 인터페이스 필터"]],
      focus: ["svc", "t2", "f1", "f2"],
      entities: [
        J_CHROME, J_KAKAO, J_SVC, J_TCP,
        tag("t2", above(J_SVC, 1.0), "② 서비스 필터: 모든 앱", "res"),
        wire("f1", J_CHROME, J_SVC, "req", "통신"),
        wire("f2", J_KAKAO, J_SVC, "req", "통신"),
      ],
      tiles: [
        { label: "감시 범위", value: "모든 앱" },
        { label: "위험도", value: "낮음 (권장 수준)", tone: "res" },
      ],
    },
    {
      title: "API 훅",
      body: "API 훅은 소켓 API를 가로채는 방법으로 권장되지 않지만 가능하다. 커널 수준에서 잘못하면 블루스크린이 뜬다.",
      changed: [["+", "③ API 훅"]],
      focus: ["svc", "t3"],
      entities: [J_CHROME, J_KAKAO, mod(J_SVC, { tone: "warn" }), J_TCP, tag("t3", above(J_SVC, 1.0), "③ API 훅 (비권장)", "warn")],
      tiles: [
        { label: "감시 범위", value: "소켓 API 호출 가로채기" },
        { label: "위험도", value: "높음", tone: "warn" },
      ],
    },
    {
      title: "커널 필터",
      body: "커널의 TCP 프로토콜 스택에 필터를 올리면 가장 넓게 잡지만 가장 위험하다. 커널 훅 프로그램을 여러 개 설치하면 충돌 가능성이 높아져 OS 안정성이 급격히 떨어진다.",
      key: "EDR도 웬만하면 커널은 건드리지 말고 서비스 인터페이스 수준까지만 한다.",
      changed: [["+", "④ 커널 TCP 필터"]],
      focus: ["tcp", "t4", "f3"],
      entities: [
        J_CHROME, J_KAKAO, J_SVC, mod(J_TCP, { tone: "bad", emphasis: "alert" }),
        tag("t4", above(J_TCP, 1.0), "④ 커널 필터: 블루스크린 위험", "bad"),
        wire("f3", J_SVC, J_TCP, "req", "TCP 통신"),
      ],
      tiles: [
        { label: "감시 범위", value: "모든 TCP 통신" },
        { label: "위험도", value: "가장 높음 (충돌 · 블루스크린)", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 11절 S3와 Presigned URL
type UrlState = "valid" | "expired" | "tampered";
const K_USER = host("user", uv(-5, 0), "구매자", { labelPos: "front" });
const K_API = server("api", uv(0, -4), "API 서버", { tone: "l7" });
const K_PUB = store("pub", uv(0, 4), "S3 공개 버킷", { labelPos: "front" });
const K_PRIV = store("priv", uv(5, 0), "S3 비공개 버킷", { labelPos: "front" });

const scene11: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "url",
      label: "받은 Presigned URL의 상태",
      options: [
        { value: "valid", label: "유효" },
        { value: "expired", label: "기간 만료" },
        { value: "tampered", label: "서명 변조" },
      ],
    },
  ],
  defaults: { url: "valid" },
  steps: ({ url }) => {
    const u: UrlState = url === "expired" || url === "tampered" ? url : "valid";
    const ok = u === "valid";
    return [
      {
        title: "공개 이미지",
        body: "누구나 봐도 되는 이미지는 공개 버킷에 올리고 고정 URL로 내준다. URL만 알면 누구나 읽는다.",
        changed: [["+", "공개 버킷 · 고정 URL"]],
        focus: ["user", "pub", "q1", "r1"],
        entities: [
          K_USER, K_PUB,
          wire("q1", K_USER, K_PUB, "req", "고정 URL", { lane: -1 }),
          wire("r1", K_PUB, K_USER, "res", "이미지", { lane: 1 }),
        ],
        tiles: [
          { label: "자료 종류", value: "공개 이미지" },
          { label: "접근 조건", value: "URL만 알면 누구나", tone: "res" },
        ],
      },
      {
        title: "URL 발급",
        body: "돈 주고 파는 영상은 URL을 만들어 아무나 접속하게 하면 안 된다. 구매 확인 뒤 일정 기간만 유효한 Presigned URL을 만들어 구매자에게만 알려 준다. API 서버가 서명하는 흐름은 보충이다.",
        changed: [["+", "API 서버 · 비공개 버킷"], ["+", "Presigned URL 발급"]],
        focus: ["user", "api", "q2", "r2"],
        entities: [
          K_USER, mod(K_PUB, { emphasis: "dim" }), K_API, K_PRIV,
          wire("q2", K_USER, K_API, "req", "① 영상 요청", { lane: -1 }),
          wire("r2", K_API, K_USER, "res", "② Presigned URL", { lane: 1 }),
        ],
        tiles: [
          { label: "자료 종류", value: "유료 영상" },
          { label: "접근 조건", value: "유효 기간 안 + 서명 일치", tone: "warn" },
        ],
      },
      {
        title: "URL로 요청",
        body: ok
          ? "유효 기간 안에 서명이 맞는 URL로 요청하면 S3가 비공개 버킷에서 영상을 바로 내준다."
          : u === "expired"
            ? "기간이 지난 URL은 S3가 403으로 거절한다. 구매자는 API 서버에서 새 URL을 받아야 한다."
            : "서명을 한 글자만 바꿔도 S3가 403으로 거절한다. 서명이 맞아야 읽을 수 있다.",
        key: "기간이 지나거나 서명을 바꾸면 S3가 403으로 거절한다.",
        changed: ok ? [["+", "③ URL로 직접 받기"]] : [["~", `URL ${u === "expired" ? "기간 만료" : "서명 변조"} → 403`]],
        controls: ["url"],
        focus: ["user", "priv", ok ? "r3" : "q3"],
        entities: [
          K_USER, mod(K_PUB, { emphasis: "dim" }), mod(K_API, { emphasis: "dim" }),
          ok ? K_PRIV : mod(K_PRIV, { emphasis: "alert" }),
          ok
            ? wire("r3", K_PRIV, K_USER, "res", "영상 전달")
            : wire("q3", K_USER, K_PRIV, "bad", u === "expired" ? "403 (기간 만료)" : "403 (서명 불일치)", { fail: true }),
        ],
        tiles: [
          { label: "URL 상태", value: ok ? "유효" : u === "expired" ? "기간 만료" : "서명 변조", tone: ok ? "res" : "bad" },
          { label: "S3 응답", value: ok ? "영상 전달" : "403 거절", tone: ok ? "res" : "bad" },
        ],
      },
    ] as Step[];
  },
};

// =========================================================================== 질의응답
const Q_CACHE = server("cache", uv(-6, 0), "캐시 DNS", { tone: "l7", labelPos: "front" });
const Q_R53 = server("r53", uv(0, -4), "Route 53", { tone: "l7", sub: "권한 있는 DNS" });
const Q_WAF = server("waf", uv(0, 3), "방화벽·CDN", { tone: "l7", sub: "공인 IP", labelPos: "front" });
const Q_WEB = server("web", uv(6, 3), "웹 서버", { tone: "l3", sub: "사설 IP", labelPos: "front" });
const qWorld = (o: Record<string, Opt> = {}): Block[] =>
  [Q_CACHE, Q_R53, Q_WAF, Q_WEB].map((b) => (o[b.id] ? mod(b, o[b.id]) : b));

const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => [
    {
      title: "Q1 운영 주체",
      body: "그렇다. 강사의 구성에서는 가비아에서 산 도메인의 DNS 운영을 Route 53이 맡는다.",
      changed: [["+", "www 질의 → Route 53"]],
      focus: ["cache", "r53", "q1"],
      entities: [...qWorld(), wire("q1", Q_CACHE, Q_R53, "req", "www 질의")],
      tiles: [
        { label: "권한 있는 DNS", value: "Route 53", tone: "l7" },
        { label: "도메인 구매처", value: "가비아" },
      ],
    },
    {
      title: "Q2 선택 이유",
      body: "AWS를 고른 가장 큰 이유는 비용, 특히 네트워크 비용이다. 공공기관이 아니라 DB를 국내에 둘 정책 제약이 없었고, 다수 기업이 쓰는 AWS의 경험도 필요했다.",
      changed: [["+", "이유: 비용 · 정책 제약 없음 · 경험"]],
      focus: ["waf", "why"],
      entities: [...qWorld(), tag("why", above(Q_WAF, 1.0), "영상 송출·스토리지 비용 비교", "warn")],
      tiles: [
        { label: "가장 큰 이유", value: "네트워크 비용", tone: "warn" },
        { label: "국내 DB 정책 제약", value: "없음" },
      ],
    },
    {
      title: "Q4 A 응답",
      body: "A 레코드의 값은 언제나 IPv4 주소다(보충). 다만 응답 하나에 CNAME과 A가 함께 담겨 오므로 각 레코드의 타입 칸을 보고 이름인지 IP인지 구분한다.",
      changed: [["+", "응답 안에 CNAME + A"]],
      focus: ["r53", "cache", "ans", "r4"],
      entities: [
        ...qWorld(),
        shelf("ans", uv(-6, -4), [{ text: "CNAME", tone: "paper" }, { text: "A", tone: "l3" }], { label: "응답 안의 레코드" }),
        wire("r4", Q_R53, Q_CACHE, "res", "CNAME + A"),
      ],
      tiles: [
        { label: "A 레코드 값 (보충)", value: "IPv4 주소", tone: "l3" },
        { label: "구분하는 법", value: "타입 칸을 본다" },
      ],
    },
    {
      title: "Q5 IP 다수",
      body: "IP가 여러 개 나오는 것은 보통 웹 서버 자체의 주소가 아니다. 방화벽이 공인 IP를 갖고 뒤의 웹 서버는 사설 IP를 쓰는 프록시 구조여서, A 레코드가 돌려주는 것도 대부분 방화벽의 IP다.",
      changed: [["+", "방화벽 → 웹 서버 프록시"]],
      focus: ["waf", "web", "q5", "p5"],
      entities: [
        ...qWorld(),
        wire("q5", Q_CACHE, Q_WAF, "req", "IP 여러 개 중 하나"),
        wire("p5", Q_WAF, Q_WEB, "l7", "프록시"),
      ],
      tiles: [
        { label: "A가 돌려주는 IP", value: "방화벽 공인 IP", tone: "l7" },
        { label: "여러 IP의 의미", value: "웹 서버 대수와 다름" },
      ],
    },
  ],
};

export const dnsCache: LessonScenes = {
  complete: true,
  sections: {
    "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5, "6": scene6,
    "7": scene7, "8": scene8, "9": scene9, "10": scene10, "11": scene11, qa: sceneQa,
  },
  fallback: scene4,
};
