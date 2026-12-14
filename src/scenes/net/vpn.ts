// 30강 VPN 기술에 대한 이해 — 절마다 장면, 장면마다 단계.
// 1절은 장비 구조 비교, 2~3절은 사설망·전용회선·VPN, 4~5절은 IPSec 구성과 패킷 구조,
// 6~8절은 GtoG·MTU·GtoE, 9~11절은 우회·SSL VPN·망통합. 절마다 필요한 배역만 놓는다.
// tone: l3 패킷 장치·게이트웨이, l7 서버·스트림, l4 TCP·SSL 스트림, req 요청, res 응답, bad 차단·노출, warn 주의.
import type { Block, Entity, LessonScenes, P3, SceneDef, Shelf, Tile, Tone } from "../types";
import { above, attacker, box, cloud, host, pipe, queueTop, router, server, shelf, sw, tag, callout, uv, wire } from "../kit";

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

/** 선반 윗면 위쪽 공중 좌표 */
const over = (s: Shelf, dz = 1.2): P3 => {
  const p = queueTop(s, 0);
  return [p[0], p[1], p[2] + dz];
};

// =========================================================================== 1절 보안 인프라 구조 복습
const scene1: SceneDef = {
  badge: "비교",
  steps: () => {
    const waf = box("waf", uv(-9, 0), [1.8, 1.8, 1.4], "l7", "WAF", { icon: "lb", sub: "Reverse Proxy", labelPos: "front" });
    const fw = box("fw", uv(-3, 0), [1.8, 1.8, 1.2], "l3", "방화벽", { icon: "firewall", sub: "Inline", labelPos: "front" });
    const ids = box("ids", uv(3, 0), [1.8, 1.8, 1.2], "l3", "NIDS", { icon: "server", sub: "Out of path", labelPos: "front" });
    const vpn = box("vpn", uv(9, 0), [1.8, 1.8, 1.2], "l3", "VPN", { icon: "router", sub: "새로 더함", labelPos: "front" });
    const three: Entity[] = [
      waf,
      fw,
      ids,
      tag("t-waf", above(waf, 0.9), "스트림", "l7"),
      tag("t-fw", above(fw, 0.9), "패킷", "l3"),
      tag("t-ids", above(ids, 0.9), "패킷 복사본", "warn"),
    ];
    return [
      {
        title: "같은 방화벽, 다른 구조",
        body: "같은 \"방화벽\"이라도 구조가 다르면 다루는 데이터 단위가 다르다. WAF는 Reverse Proxy라 스트림을, 패킷 필터링 방화벽은 Inline이라 패킷을, NIDS는 Out of path라 패킷 복사본을 본다.",
        changed: [["+", "WAF · 방화벽 · NIDS"]],
        focus: ["waf", "fw", "ids"],
        entities: three,
        tiles: [t("보안 장비 구조", "3가지"), t("다루는 데이터", "스트림 · 패킷")],
      },
      {
        title: "VPN을 더한다",
        body: "여기에 반드시 알아야 할 보안 인프라로 VPN(Virtual Private Network)을 더한다. 24·25강의 Inline·Out of path·Proxy 구분을 알아야 이 장이 이어진다.",
        key: "장비 이름을 들으면 구조부터 확인한다.",
        changed: [["+", "VPN"]],
        focus: ["vpn"],
        entities: [...three.map((e) => (e.kind === "block" ? { ...e, emphasis: "dim" as const } : e)), vpn],
        tiles: [t("보안 장비 구조", "3가지 + VPN"), t("다루는 데이터", "스트림 · 패킷")],
      },
    ];
  },
};

// =========================================================================== 2절 폐쇄망과 사설망
const scene2: SceneDef = {
  badge: "과정",
  steps: () => {
    const pc = (o = {}): Block => host("pc", uv(-10, -2.5), "PC", { sub: "1.1.1.1", labelPos: "front", ...o });
    const nb = (o = {}): Block => host("nb", uv(-10, 2.5), "노트북", { sub: "1.1.1.2", labelPos: "front", ...o });
    const lan = (): Block => sw("lan", uv(-4, 0), "L2 스위치");
    const gw = (o = {}): Block => router("gw", uv(1, 0), "라우터", { ...o });
    const net = (o = {}): Block => cloud("net", uv(8, 0), "인터넷 (KT)", { ...o });
    const closed: Entity[] = [pc(), nb(), lan(), pipe("l1", pc(), lan()), pipe("l2", nb(), lan())];
    return [
      {
        title: "폐쇄망 안",
        body: "폐쇄망 안에서는 IP 주소를 마음대로 정해도 통신이 잘 된다. 스위치 하나로 묶은 PC와 노트북이 1.1.1.1, 1.1.1.2를 써도 둘 사이 TCP/IP 통신은 문제없다.",
        changed: [["+", "PC ↔ 노트북 통신"]],
        focus: ["pc", "nb", "f1"],
        entities: [...closed, wire("f1", pc(), nb(), "res", "통신 정상")],
        tiles: [t("바깥으로 나감", "아니오"), t("주소 문제", "없음", "res")],
      },
      {
        title: "인터넷에 붙이면",
        body: "라우터를 달아 KT 회선으로 인터넷에 붙이면 사정이 달라진다. 인터넷은 공용망이라 소유하지도 할당받지도 않은 주소는 이상 현상으로 보고 라우팅해 주지 않는다.",
        changed: [["+", "라우터 · 인터넷"], ["~", "출발지 1.1.1.1 거부"]],
        focus: ["gw", "net", "f2"],
        entities: [...closed, gw(), net(), pipe("l3", lan(), gw()), pipe("l4", gw(), net()), wire("f2", gw(), net(), "bad", "1.1.1.1 → 라우팅 거부", { fail: true })],
        tiles: [t("바깥으로 나감", "막힘", "bad"), t("주소 문제", "공인 아님", "bad")],
      },
      {
        title: "사설 IP + NAT",
        body: "호스트가 수천 대면 주소를 나중에 바꾸기 어렵다. 그래서 처음부터 사설 IP 대역으로 설정하고, 인터넷이 필요하면 NAT 게이트웨이로 공인 주소를 공유한다.",
        key: "사설망은 쉽게 말해 LAN이다. VPN은 인터넷(WAN) 위에서 LAN인 척하는 기술이다.",
        changed: [["~", "PC·노트북 = 사설 IP"], ["~", "라우터 = NAT 게이트웨이"]],
        focus: ["gw", "f3"],
        entities: [
          pc({ sub: "사설 IP" }),
          nb({ sub: "사설 IP" }),
          lan(),
          gw({ label: "NAT 게이트웨이" }),
          net(),
          pipe("l1", pc(), lan()),
          pipe("l2", nb(), lan()),
          pipe("l3", lan(), gw()),
          pipe("l4", gw(), net()),
          wire("f3", gw(), net(), "res", "공인 주소로 나감"),
        ],
        tiles: [t("바깥으로 나감", "NAT 경유", "res"), t("주소 문제", "사설 대역 사용", "res")],
      },
    ];
  },
};

// =========================================================================== 3절 전용회선 대신 VPN, 망통합
type Way = "leased" | "vpn";
const scene3: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "way",
      label: "연결 방식",
      options: [
        { value: "leased", label: "전용회선" },
        { value: "vpn", label: "VPN" },
      ],
    },
  ],
  defaults: { way: "vpn" },
  steps: (p) => {
    const w = (p.way as Way) || "vpn";
    const busan = (o = {}): Block => host("busan", uv(-9, 0), "부산 지사", { labelPos: "front", ...o });
    const seoul = (o = {}): Block => server("seoul", uv(9, 0), "서울 본사", { tone: "l3", sub: "서버 · DB", labelPos: "front", ...o });
    const net = (o = {}): Block => cloud("net", uv(0, -4), "인터넷 (공용망)", { ...o });
    const eve = attacker("eve", uv(0, 5), "도청 위험", { labelPos: "front" });
    return [
      {
        title: "인터넷의 도청 위험",
        body: "A사는 서울 본사에 IT 시스템과 DB를 두었고 부산 지사 직원도 접속해야 한다. 인터넷으로 그냥 연결하면 싸지만 기밀이 공용망으로 오가다 도청될 수 있다.",
        changed: [["+", "인터넷 직접 연결"]],
        focus: ["eve", "f1"],
        entities: [busan(), seoul(), net(), eve, wire("f1", busan(), seoul(), "bad", "기밀 평문")],
        tiles: [t("보안", "도청 가능", "bad"), t("속도·월 비용 (예시)", "—")],
      },
      {
        title: w === "leased" ? "전용회선" : "VPN",
        body:
          w === "leased"
            ? "KT가 깔아 둔 광케이블 몇 가닥을 우리만 쓴다. 물리적 보안은 KT가 보장하지만 느리고 비싸다. 강의 예시는 10Mbps에 월 수십만~50만 원이다."
            : "월 3~4만 원짜리 1Gbps 인터넷에 양쪽 VPN 소프트웨어(예시 100만 원 × 2)를 얹는다. 초기 비용 200만 원으로 암호화 보안을 확보한다.",
        key: "전용회선은 물리적으로, VPN은 암호화로 보안을 확보한다.",
        changed: [["~", w === "leased" ? "KT 전용 가닥" : "암호화 터널"]],
        focus: w === "leased" ? ["busan", "seoul", "dedicated"] : ["busan", "seoul", "tunnel"],
        controls: ["way"],
        entities: [
          busan({ sub: w === "vpn" ? "VPN SW" : undefined }),
          seoul({ sub: w === "vpn" ? "VPN SW" : "서버 · DB" }),
          net(),
          w === "leased"
            ? pipe("dedicated", busan(), seoul(), { tone: "l2", label: "KT 전용 가닥" })
            : pipe("tunnel", busan(), seoul(), { style: "virtual", tone: "l4", label: "암호화 터널" }),
        ],
        tiles:
          w === "leased"
            ? [t("속도·월 비용 (예시)", "10Mbps · 수십만~50만 원", "warn"), t("초기 비용 (예시)", "—"), t("보안", "물리적", "res")]
            : [t("속도·월 비용 (예시)", "1Gbps · 3~4만 원", "res"), t("초기 비용 (예시)", "200만 원"), t("보안", "암호화", "res")],
      },
      {
        title: "망통합",
        body: "본사와 지사를 LAN처럼 합쳐 주는 것을 망통합이라고도 한다. 물리적인 L2 통합 없이 L3 수준에서 논리적으로 합치며, 이를 구현하는 대표 프로토콜이 IPSec이다.",
        key: "망통합은 L3 수준의 논리적 통합이다.",
        changed: [["+", "L3 망통합"]],
        focus: ["busan", "seoul", "t-l3"],
        entities: [
          busan({ sub: "VPN SW" }),
          seoul({ sub: "VPN SW" }),
          net(),
          pipe("tunnel", busan(), seoul(), { style: "virtual", tone: "l4", label: "IPSec" }),
          tag("t-l3", [0, 0, 1.6], "L3 수준 망통합", "l3"),
        ],
        tiles: [t("통합 수준", "L3", "l3"), t("L2 물리 통합", "없음")],
      },
    ];
  },
};

// =========================================================================== 4절 IPSec 프로토콜 구성
const scene4: SceneDef = {
  badge: "개념",
  steps: () => {
    const ah = box("ah", uv(-9, -1), [1.8, 1.8, 1.2], "l3", "AH", { icon: "firewall", sub: "무결성", labelPos: "front" });
    const esp = box("esp", uv(-3, -1), [1.8, 1.8, 1.2], "l4", "ESP", { icon: "firewall", sub: "암호화", labelPos: "front" });
    const isa = box("isa", uv(3, -1), [1.8, 1.8, 1.2], "l7", "ISAKMP", { icon: "server", sub: "키 교환(IKE)", labelPos: "front" });
    const pki = box("pki", uv(-3, 5), [5, 1.2, 0.5], "neutral", "PKI", { sub: "공개키·개인키 (RSA)", labelPos: "front" });
    return [
      {
        title: "세 가지 구성",
        body: "IPSec은 VPN 구현에 쓰는 프로토콜 묶음이다. AH는 무결성을 보장하고, ESP는 암호화하고, ISAKMP는 키 교환 IKE에 쓰는 메시지 틀이다. 보통 무결성과 암호화를 함께 적용한다.",
        changed: [["+", "AH · ESP · ISAKMP"]],
        focus: ["ah", "esp", "isa"],
        entities: [ah, esp, isa],
        tiles: [t("구성 요소", "3개"), t("터널링", "몽땅 암호화")],
      },
      {
        title: "바탕은 PKI",
        body: "바탕 기술은 PKI(공개키 기반 구조)다. Public Key와 쌍을 이루는 Private Key가 있고 대표 알고리즘이 RSA다. 강의는 공개키를 교환하는 절차를 IKE로 설명했다. 정확히는 IKE가 Diffie-Hellman으로 세션 키를 합의하고 인증에 인증서(PKI)를 쓸 수 있다. 무결성은 해시로 확보한다.",
        key: "IKE는 ISAKMP 틀 위에서 동작하는 키 교환 프로토콜이다.",
        changed: [["+", "PKI"]],
        focus: ["isa", "pki"],
        entities: [{ ...ah, emphasis: "dim" }, { ...esp, emphasis: "dim" }, isa, pki, pipe("k1", isa, pki, { style: "dashed" })],
        tiles: [t("구성 요소", "3개"), t("키 교환", "IKE (ISAKMP)", "l7")],
      },
      {
        title: "AH와 NAT",
        body: "강의는 터널링을 암호화로 설명했지만 정확히는 패킷을 다른 패킷 안에 넣는 캡슐화다. ESP도 무결성·인증을 함께 제공해 실무에서는 ESP만 쓰는 경우가 많다. AH는 IP 헤더까지 검사하므로 주소를 바꾸는 NAT를 통과하지 못한다.",
        changed: [["~", "AH = NAT 통과 불가"]],
        focus: ["ah", "esp"],
        entities: [{ ...ah, emphasis: "alert", sub: "NAT 통과 불가" }, { ...esp, sub: "암호화 + 무결성" }, { ...isa, emphasis: "dim" }, { ...pki, emphasis: "dim" }],
        tiles: [t("AH + NAT", "통과 불가", "bad"), t("ESP", "무결성·인증도 제공", "res")],
      },
    ];
  },
};

// =========================================================================== 5절 터널링과 두 개의 IP 헤더
const scene5: SceneDef = {
  badge: "과정",
  steps: () => {
    const at = uv(-5, 0);
    const pk = (slots: { text: string; tone: Tone }[], label: string): Shelf => shelf("pkt", at, slots, { cell: 1.4, label });
    const orig = pk([{ text: "IP", tone: "l3" }, { text: "Payload", tone: "l7" }], "원본");
    const trans = pk([{ text: "IP", tone: "l3" }, { text: "ESP", tone: "paper" }, { text: "Payload", tone: "l7" }], "① 전송 모드");
    const tun = pk(
      [{ text: "New IP", tone: "l2" }, { text: "ESP", tone: "paper" }, { text: "IP", tone: "l3" }, { text: "Payload", tone: "l7" }],
      "② 터널 모드",
    );
    return [
      {
        title: "원본 패킷",
        body: "원본은 IP 헤더(출발지·목적지)와 Payload(TCP·HTTP 등)로 이루어진다. IP 헤더는 하나다.",
        changed: [["+", "원본 패킷"]],
        focus: ["pkt"],
        entities: [orig],
        tiles: [t("IP 헤더 수", "1개"), t("암호화 범위", "없음")],
      },
      {
        title: "① ESP가 끼어듦",
        body: "①번 방식은 기존 IP 헤더와 Payload 사이에 ESP 헤더가 끼어든다. 뒤에 ESP Trailer·Auth가 붙을 수 있지만 옵션이라 떼고 생각해도 좋다.",
        changed: [["+", "ESP 헤더"]],
        focus: ["pkt"],
        entities: [trans, tag("t-enc1", over(trans), "ESP 뒤부터 암호화", "warn")],
        tiles: [t("IP 헤더 수", "1개"), t("암호화 범위", "Payload", "warn")],
      },
      {
        title: "② 헤더가 두 개",
        body: "②번 방식은 맨 앞에 New IP Header가 하나 더 붙는다. 안쪽 원본 헤더가 Inner, 바깥 헤더가 Outer이고 둘의 목적지 주소는 서로 다르다. 게이트웨이 사이 VPN(GtoG·GtoE)은 이 터널 모드를 쓴다.",
        key: "터널 모드는 원본 IP 헤더까지 암호화하고 바깥에 새 IP 헤더를 붙인다.",
        changed: [["+", "New IP Header"], ["~", "원본 IP도 암호화"]],
        focus: ["pkt", "t-outer", "t-inner"],
        entities: [
          tun,
          tag("t-outer", over(tun, 1.6), "Outer: 게이트웨이 ↔ 게이트웨이", "l2"),
          tag("t-inner", over(tun, 0.5), "Inner: 호스트 ↔ 호스트 (암호화)", "l3"),
        ],
        tiles: [t("IP 헤더 수", "2개", "l3"), t("암호화 범위", "Inner IP + Payload", "warn")],
      },
    ];
  },
};

// =========================================================================== 6절 VPN GtoG
const G = { pc: uv(-10, 0), sg1: uv(-4, 0), sg2: uv(4, 0), srv: uv(10, 0), net: uv(0, -4) };
const gpc = (o = {}): Block => host("pc", G.pc, "부산 PC", { sub: "3.3.3.10", labelPos: "front", ...o });
const gsg1 = (o = {}): Block => router("sg1", G.sg1, "부산 SG", { sub: "3.3.3.1", ...o });
const gsg2 = (o = {}): Block => router("sg2", G.sg2, "서울 SG", { sub: "5.5.5.1", ...o });
const gsrv = (o = {}): Block => server("srv", G.srv, "서버·DB", { tone: "l7", sub: "5.5.5.100", labelPos: "front", ...o });
const gnet = (o = {}): Block => cloud("net", G.net, "인터넷", { ...o });

const scene6: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "vpn",
      label: "VPN",
      options: [
        { value: "off", label: "끔" },
        { value: "on", label: "켬" },
      ],
    },
  ],
  defaults: { vpn: "on" },
  steps: (p) => {
    const on = p.vpn !== "off";
    const base: Entity[] = [gpc(), gsg1(), gsg2(), gsrv(), gnet(), pipe("w1", gpc(), gsg1()), pipe("w3", gsg2(), gsrv())];
    return [
      {
        title: "PC가 만든 원본",
        body: "부산 3.3.3.10이 서버로 보낸 원본은 출발지 3.3.3.10, 목적지 5.5.5.100이다. 서버 정책은 본사 LAN(5.5.5.0 대역)에서만 접속을 허용한다. 지사 대역도 허용하면 되지만 그대로 두면 평문이 인터넷을 오간다.",
        changed: [["+", "원본 3.3.3.10 → 5.5.5.100"]],
        focus: ["pc", "sg1", "f1"],
        controls: ["vpn"],
        entities: [...base, wire("f1", gpc(), gsg1(), "req", "3.3.3.10 → 5.5.5.100")],
        tiles: [t("터널", on ? "SG 사이" : "없음"), t("인터넷에서 보이는 것", "—")],
      },
      {
        title: "지사 SG가 캡슐화",
        body: on
          ? "지사 SG는 본사와 터널을 맺어 두었다. 목적지가 본사 대역이므로 원본에 새 헤더(3.3.3.1 → 5.5.5.1)를 붙이고 원본 전체를 암호화한다. 인터넷에서는 바깥 헤더만 보여 어느 호스트끼리인지 알 수 없다."
          : "VPN이 꺼져 있으면 원본이 그대로 인터넷을 지난다. 도청자는 주소와 내용을 모두 읽을 수 있다.",
        key: "인터넷에서는 바깥 헤더만 보이고, 안쪽 호스트와 내용은 알 수 없다.",
        changed: [["+", on ? "Outer 헤더 + 암호화" : "평문 전송"]],
        focus: ["sg1", "sg2", "f2"],
        controls: ["vpn"],
        entities: [
          ...base,
          pipe("tun", gsg1(), gsg2(), { style: on ? "virtual" : "dashed", tone: on ? "l4" : "bad" }),
          wire("f2", gsg1(), gsg2(), on ? "l4" : "bad", on ? "Outer 3.3.3.1 → 5.5.5.1 | 암호화 원본" : "3.3.3.10 → 5.5.5.100 (평문)"),
          tag("t-eve", above(gnet(), 0.8), on ? "도청: 바깥 헤더만 보임" : "도청: 내용까지 보임", on ? "res" : "bad"),
        ],
        tiles: [t("터널", on ? "SG 사이" : "없음"), t("인터넷에서 보이는 것", on ? "바깥 헤더만" : "원본 전체", on ? "res" : "bad"), t("내용 노출", on ? "안 됨" : "됨", on ? "res" : "bad")],
      },
      {
        title: "본사 SG가 복호화",
        body: on
          ? "본사 SG(5.5.5.1)는 출발지 3.3.3.1을 보고 부산 터널임을 안다. 터널을 맺을 때 교환한 정책과 키로 복호화하고 Outer 헤더를 버린 뒤 원본만 내부망으로 보낸다."
          : "본사 SG는 평문 패킷을 그대로 내부망으로 넘긴다. 서버에는 같은 패킷이 닿지만 인터넷 구간이 노출되었다.",
        key: "헤더가 붙었다 떨어지고 암호화가 풀려도 끝단 호스트는 알 수 없다. 통신만 잘 된다.",
        changed: [["+", on ? "복호화 · Outer 제거" : "그대로 전달"]],
        focus: ["sg2", "srv", "f3"],
        controls: ["vpn"],
        entities: [
          ...base,
          pipe("tun", gsg1(), gsg2(), { style: on ? "virtual" : "dashed", tone: on ? "l4" : "bad" }),
          tag("t-dec", above(gsg2(), 0.9), on ? "복호화 · Outer 제거" : "평문 전달", on ? "res" : "bad"),
          wire("f3", gsg2(), gsrv(), "res", "3.3.3.10 → 5.5.5.100"),
        ],
        tiles: [t("터널", on ? "SG 사이" : "없음"), t("서버가 받는 출발지", "3.3.3.10"), t("끝단 호스트가 아는 것", "없음", "res")],
      },
    ];
  },
};

// =========================================================================== 7절 MTU와 단편화
const PATH = 1500;
const scene7: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "mtu", label: "끝단 MTU", min: 1200, max: 1500, step: 10, unit: "바이트" },
    { kind: "range", id: "ovh", label: "VPN 오버헤드 (예시)", min: 20, max: 120, step: 2, unit: "바이트" },
  ],
  defaults: { mtu: 1400, ovh: 58 },
  steps: (p) => {
    const mtuP = Number(p.mtu) || 1400;
    const ovh = Number(p.ovh) || 58;
    const endHost = (mtu: number, o = {}): Block =>
      host("end", uv(-9, 0), "끝단", { labelPos: "front", meter: { value: mtu, max: PATH, label: `MTU ${mtu}`, tone: "l4" }, ...o });
    const sgB = (tun: number): Block => {
      const frag = tun > PATH;
      return router("sg", uv(-1, 0), "SG", {
        labelPos: "front",
        emphasis: frag ? "alert" : "normal",
        meter: { value: Math.min(tun, PATH), max: PATH, label: `${tun}바이트`, tone: frag ? "bad" : "res" },
      });
    };
    const dst = (): Block => router("dst", uv(7, 0), "상대 SG", { labelPos: "front" });
    const bar = (mtu: number, o: number): Shelf =>
      shelf(
        "bar",
        uv(-6, 5),
        [
          ...(o > 0 ? [{ text: `헤더 +${o}`, tone: "warn" as Tone }] : []),
          { text: "IP 20", tone: "l3" },
          { text: "TCP 20", tone: "l4" },
          { text: `MSS ${mtu - 40}`, tone: "l7" },
        ],
        { cell: 1.4, label: o > 0 ? "터널 패킷" : "패킷" },
      );
    const step2 = (mtu: number, o: number, ctl: string[], title: string, body: string, key?: string) => {
      const tun = mtu + o;
      const frag = tun > PATH;
      const n = frag ? Math.ceil((tun - 20) / (PATH - 20)) : 1;
      return {
        title,
        body,
        key,
        changed: [["~", frag ? `터널 패킷 ${tun}바이트 > 1500` : `터널 패킷 ${tun}바이트`]] as [("+" | "~" | "-"), string][],
        focus: ["sg", "f"],
        controls: ctl,
        entities: [
          endHost(mtu),
          sgB(tun),
          dst(),
          bar(mtu, o),
          pipe("w1", endHost(mtu), sgB(tun)),
          pipe("w2", sgB(tun), dst()),
          wire("f", sgB(tun), dst(), frag ? "bad" : "res", frag ? `${n}조각으로 단편화` : "단편화 없음"),
        ] as Entity[],
        tiles: [
          t("MSS", `${mtu - 40}바이트`),
          t("터널 패킷 크기", `${tun}바이트`, frag ? "bad" : "res"),
          t("단편화", frag ? `${n}조각` : "없음", frag ? "bad" : "res"),
        ],
      };
    };
    return [
      {
        title: "MTU 1500 예산",
        body: "MTU는 1500바이트다. IP 헤더 20과 TCP 헤더 20을 빼면 Payload 최대가 1460이고, 이를 MSS라 한다.",
        changed: [["+", "MTU 1500 = 20 + 20 + 1460"]],
        focus: ["end", "bar"],
        entities: [endHost(PATH), bar(PATH, 0)],
        tiles: [t("MSS", "1460바이트"), t("터널 패킷 크기", "1500바이트"), t("단편화", "없음", "res")],
      },
      step2(
        PATH,
        ovh,
        ["ovh"],
        "헤더가 늘어 초과",
        `MTU를 꽉 채운 패킷에 SG가 헤더를 더 붙이면 1500을 넘는다. 넘으면 조각(A·B)으로 잘라 각각 IP 헤더를 붙이고 받는 쪽이 재조립해야 해 비효율적이다. 오버헤드는 슬라이더로 바꿔 본다. ESP 터널 모드는 알고리즘에 따라 대략 50~70바이트대다.`,
      ),
      step2(
        mtuP,
        ovh,
        ["mtu", "ovh"],
        "끝단 MTU 줄이기",
        `끝단 MTU를 1500에서 1400으로 줄이면 100바이트 여유가 생겨 헤더가 늘어도 단편화가 나지 않는다. 슬라이더로 단편화가 사라지는 지점을 찾아본다. 내 컴퓨터의 MSS가 보통의 1460보다 줄어 있다면 경로에 VPN 구간이 있을 수 있다.`,
        "단편화를 막으려면 처음부터 MTU(또는 MSS)를 줄인다.",
      ),
    ];
  },
};

// =========================================================================== 8절 VPN GtoE와 재택근무
type Where = "vpn" | "office";
const E = { lap: uv(-10, 0), sgB: uv(-4, 0), sgS: uv(2, 0), srv: uv(8, 0), net: uv(-1, -6) };
const scene8: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "where",
      label: "철수의 위치",
      options: [
        { value: "vpn", label: "중국 + VPN" },
        { value: "office", label: "부산 사무실" },
      ],
    },
  ],
  defaults: { where: "vpn" },
  steps: (p) => {
    const w = (p.where as Where) || "vpn";
    const vpn = w === "vpn";
    const lap = (o = {}): Block => host("lap", E.lap, vpn ? "철수 노트북" : "철수 PC", { sub: vpn ? "9.9.9.9" : "사무실", labelPos: "front", ...o });
    const sgB = (o = {}): Block => router("sgB", E.sgB, "부산 SG", { sub: "3.3.3.1", ...o });
    const sgS = (o = {}): Block => router("sgS", E.sgS, "서울 SG", { sub: "5.5.5.1", ...o });
    const srv = (o = {}): Block => server("srv", E.srv, "서버", { tone: "l7", sub: "5.5.5.100", labelPos: "front", ...o });
    const net = (): Block => cloud("net", E.net, "인터넷");
    const base = (): Entity[] => [sgB(), sgS(), srv(), net(), pipe("w2", sgB(), sgS(), { style: "virtual", tone: "l4" }), pipe("w3", sgS(), srv())];
    return [
      {
        title: "VPN 없이는 차단",
        body: "철수가 노트북을 들고 중국에 출장 갔다. 현지 인터넷 IP 9.9.9.9로 본사 서버에 접속하면 방화벽 규칙(5.5.5.0·3.3.3.0 대역 허용)에 걸려 차단된다.",
        changed: [["+", "9.9.9.9 → 서버 차단"]],
        focus: ["lap", "srv", "f0"],
        entities: [
          host("lap", E.lap, "철수 노트북", { sub: "9.9.9.9", labelPos: "front" }),
          sgB(),
          sgS(),
          srv({ sub: "허용 5.5.5.0·3.3.3.0 대역" }),
          net(),
          pipe("w2", sgB(), sgS(), { style: "virtual", tone: "l4" }),
          pipe("w3", sgS(), srv()),
          wire("f0", host("lap", E.lap, "철수 노트북"), srv(), "bad", "출발지 9.9.9.9", { fail: true }),
        ],
        tiles: [t("서버가 본 출발지", "9.9.9.9", "bad"), t("방화벽 판정", "차단", "bad")],
      },
      {
        title: vpn ? "VPN 접속·할당" : "지사 출근",
        body: vpn
          ? "노트북의 VPN 클라이언트가 부산 SG(3.3.3.1)에 접속하면 SG가 지사 대역 IP 3.3.3.40을 추가로 할당한다. 노트북은 원본(3.3.3.40 → 5.5.5.100)을 암호화하고 바깥에 Outer 9.9.9.9 → 3.3.3.1을 붙인다."
          : "철수가 실제로 부산 지사에 출근하면 지사 대역 IP 3.3.3.40을 받아 서버로 접속한다. 이 경우와 VPN을 쓴 경우를 서버는 구별할 수 없다.",
        changed: [["+", "철수 IP 3.3.3.40"]],
        focus: ["lap", "sgB", "f1"],
        controls: ["where"],
        entities: [
          lap({ sub: vpn ? "9.9.9.9 + 3.3.3.40" : "3.3.3.40" }),
          ...base(),
          wire("f1", lap(), sgB(), vpn ? "l4" : "req", vpn ? "Outer 9.9.9.9 → 3.3.3.1 | 암호화" : "3.3.3.40 → 5.5.5.100"),
        ],
        tiles: [t("철수 IP", "3.3.3.40", "l3"), t("서버가 본 출발지", "—"), t("방화벽 판정", "—")],
      },
      {
        title: "SG끼리 다시 캡슐화",
        body: vpn
          ? "부산 SG가 복호화해 원본을 꺼낸다. 목적지가 본사이므로 GtoG 터널로 다시 캡슐화한다(Outer 3.3.3.1 → 5.5.5.1). 응답은 서울 SG → 부산 SG → 중국 노트북 순서로 돌아간다."
          : "사무실 PC의 패킷도 부산 SG가 GtoG 터널로 캡슐화해 본사로 보낸다(Outer 3.3.3.1 → 5.5.5.1). 응답은 서울 SG → 부산 SG → 사무실 PC 순서로 돌아간다.",
        changed: [["+", "GtoG 터널로 재캡슐화"]],
        focus: ["sgB", "sgS", "f2"],
        controls: ["where"],
        entities: [
          lap({ sub: vpn ? "9.9.9.9 + 3.3.3.40" : "3.3.3.40" }),
          ...base(),
          wire("f2", sgB(), sgS(), "l4", "Outer 3.3.3.1 → 5.5.5.1 | 암호화"),
        ],
        tiles: [t("철수 IP", "3.3.3.40", "l3"), t("서버가 본 출발지", "—"), t("방화벽 판정", "—")],
      },
      {
        title: "사무실 접속과 같음",
        body: vpn
          ? "서울 SG가 바깥 헤더를 떼고 원본을 서버로 보낸다. 서버 5.5.5.100이 받은 패킷은 3.3.3.40 → 5.5.5.100이라 사무실에서 접속한 것과 구별되지 않는다. 방화벽 규칙에 9.9.9.9를 추가할 필요가 없다."
          : "서울 SG가 바깥 헤더를 떼고 원본을 서버로 보낸다. 서버 5.5.5.100이 받은 패킷은 3.3.3.40 → 5.5.5.100이다. VPN으로 접속했을 때와 똑같다.",
        key: vpn ? "몸은 중국에 있어도 논리적으로는 부산 지사 직원이다." : "출근해서 접속해도 VPN으로 접속해도 서버에는 같은 3.3.3.40으로 보인다.",
        changed: [["~", "서버가 본 출발지 = 3.3.3.40"]],
        focus: ["srv", "f3"],
        controls: ["where"],
        entities: [
          lap({ sub: vpn ? "9.9.9.9 + 3.3.3.40" : "3.3.3.40" }),
          ...base(),
          wire("f3", sgS(), srv(), "res", "3.3.3.40 → 5.5.5.100"),
        ],
        tiles: [t("철수 IP", "3.3.3.40", "l3"), t("서버가 본 출발지", "3.3.3.40", "res"), t("방화벽 판정", "통과", "res")],
      },
    ];
  },
};

// =========================================================================== 9절 우회와 VPN 악용
const U = { me: uv(-10, 0), sg1: uv(-4, 0), sg2: uv(2, 0), tgt: uv(8, 0) };
const scene9: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "depth",
      label: "터널 중첩",
      options: [
        { value: "1", label: "한 번" },
        { value: "2", label: "두 번" },
      ],
    },
  ],
  defaults: { depth: "2" },
  steps: (p) => {
    const two = p.depth !== "1";
    const me = (o = {}): Block => host("me", U.me, "철수 (중국)", { sub: "9.9.9.9", labelPos: "front", ...o });
    const sg1 = (o = {}): Block => router("sg1", U.sg1, "SG 1", { sub: "3.3.3.40 할당", ...o });
    const sg2 = (o = {}): Block => router("sg2", U.sg2, "SG 2", { ...o });
    const tgt = (o = {}): Block => server("tgt", U.tgt, "게임 서버", { tone: "l7", sub: "국가별 서비스", labelPos: "front", ...o });
    return [
      {
        title: "국가 제한에 막힘",
        body: "퇴근 후 호텔의 철수가 한국 게임 서버에 접속하려 한다. 게임 서버는 국가별로 서비스해서 9.9.9.9(중국)를 차단한다.",
        changed: [["+", "9.9.9.9 차단"]],
        focus: ["me", "tgt", "f1"],
        entities: [me(), tgt(), pipe("w", me(), tgt(), { style: "dashed" }), wire("f1", me(), tgt(), "bad", "9.9.9.9 → 차단", { fail: true })],
        tiles: [t("서버가 본 출발지", "9.9.9.9", "bad"), t("판정", "차단", "bad")],
      },
      {
        title: "VPN으로 우회",
        body: "VPN을 켜고 부산 SG에 붙어 3.3.3.40을 받으면 SG가 Outer 헤더를 떼고 게임 서버로 보낸다. 서버는 한국의 철수가 접속했다고 인식한다. 25강 Proxy의 우회와 같은 효과다.",
        changed: [["~", "서버가 본 출발지 = 3.3.3.40"]],
        focus: ["sg1", "tgt", "f2"],
        entities: [
          me(),
          sg1(),
          tgt(),
          pipe("w1", me(), sg1(), { style: "virtual", tone: "l4" }),
          pipe("w2", sg1(), tgt()),
          wire("f2", sg1(), tgt(), "res", "3.3.3.40 → 게임 서버"),
        ],
        tiles: [t("서버가 본 출발지", "3.3.3.40", "res"), t("판정", "통과", "res")],
      },
      {
        title: "터널 중첩과 추적 단절",
        body: two
          ? "정체 은닉도 같은 원리다. 해커가 VPN으로 공격하면 서버 로그에는 SG 쪽 IP만 남는다. 터널을 여러 번 중첩하면 추적자는 SG를 하나씩 거슬러 올라가야 하고, 연결고리가 하나만 끊겨도 실제 위치를 알 수 없다."
          : "정체 은닉도 같은 원리다. 해커가 VPN으로 공격하면 서버 로그에는 SG 쪽 IP만 남는다. 터널이 한 번이면 SG 하나만 거슬러 올라가면 되지만 중첩하면 추적이 한 단계씩 늘어난다.",
        key: "그래서 해커는 기본적으로 VPN을 탄다.",
        changed: [["+", two ? "SG 2단 추적" : "SG 1단 추적"]],
        focus: two ? ["sg1", "sg2", "f3"] : ["sg1", "f3"],
        controls: ["depth"],
        entities: [
          me({ label: "해커", emphasis: "alert" }),
          sg1({ sub: undefined }),
          sg2({ emphasis: two ? "normal" : "dim" }),
          tgt({ label: "목표 서버", sub: undefined }),
          pipe("w1", me(), sg1(), { style: "virtual", tone: "l4" }),
          ...(two ? [pipe("w2", sg1(), sg2(), { style: "virtual", tone: "l4" }), pipe("w3", sg2(), tgt())] : [pipe("w3", sg1(), tgt())]),
          wire("f3", two ? sg2() : sg1(), tgt(), "bad", "공격"),
          tag("t-trace", above(sg1(), 1.0), two ? "추적 2단계 — 한 곳만 끊겨도 중단" : "추적 1단계", two ? "warn" : "paper"),
        ],
        tiles: [t("추적 단계", two ? "2단계" : "1단계", two ? "warn" : undefined), t("로그에 남은 IP", "SG 쪽 IP", "warn")],
      },
      {
        title: "VPN 서비스의 회색 지대",
        body: "VPN 서비스에는 \"최근 1개월 사용되지 않은 클린 IP\", \"월 몇만 원에 PC방 IP 제공\", \"IP 주소 세탁\" 같은 상품도 있다. 블랙리스트에 아직 오르지 않은 IP를 주거나, 받은 트래픽을 제3의 주소로 한 번 더 바꿔 보내는 같은 원리다.",
        changed: [["+", "클린 IP · PC방 IP · IP 세탁"]],
        focus: ["sg1", "c1", "c2", "c3"],
        entities: [
          me({ label: "사용자", sub: undefined }),
          sg1({ label: "VPN 서비스", sub: undefined }),
          tgt({ label: "대상 서비스", sub: undefined }),
          pipe("w1", me(), sg1(), { style: "virtual", tone: "l4" }),
          pipe("w3", sg1(), tgt()),
          callout("c1", [...uv(-4, 0), 1.2], [...uv(-1, 5), 1.2], "클린 IP 제공 (최근 1개월 미사용)", "warn"),
          callout("c2", [...uv(-4, 0), 1.2], [...uv(-1, 5), 0.1], "PC방 IP 제공 (월 몇만 원)", "warn"),
          callout("c3", [...uv(-4, 0), 1.2], [...uv(-1, 5), -1.0], "IP 주소 세탁 (제3의 주소로 한 번 더)", "warn"),
        ],
        tiles: [t("서비스 유형", "3가지"), t("판단", "회색 지대", "warn")],
      },
    ];
  },
};

// =========================================================================== 10절 SSL VPN
type Kind = "ipsec" | "ssl";
const scene10: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "kind",
      label: "VPN 방식",
      options: [
        { value: "ipsec", label: "IPSec VPN" },
        { value: "ssl", label: "SSL VPN" },
      ],
    },
  ],
  defaults: { kind: "ssl" },
  steps: (p) => {
    const k = (p.kind as Kind) || "ssl";
    const ssl = k === "ssl";
    const cl = (): Block => host("cl", uv(-9, 0), "클라이언트", { labelPos: "front" });
    const gw = (): Block => router("gw", uv(-1, 0), ssl ? "SSL VPN 서버" : "VPN 게이트웨이", { tone: ssl ? "l7" : "l3" });
    const web = (): Block => server("web", uv(7, 0), ssl ? "인터넷 쪽 서버" : "내부 서버", { tone: "l7", labelPos: "front" });
    const base = (): Entity[] => [cl(), gw(), web(), pipe("w1", cl(), gw(), { style: "virtual", tone: "l4" }), pipe("w2", gw(), web())];
    const pkts = (): Shelf =>
      shelf("pkt", uv(-6, 5), ssl ? [1, 2, 3].map((i) => ({ text: `P${i}`, tone: "l3" as Tone })) : [{ text: "New IP", tone: "l2" }, { text: "ESP", tone: "paper" }, { text: "원본 패킷", tone: "l3" }], { cell: 1.4, label: ssl ? "패킷들 (그대로)" : "패킷 하나하나" });
    return [
      {
        title: "패킷 다루는 법",
        body: ssl
          ? "SSL VPN은 패킷 자체를 고치지 않는다. 패킷들을 묶어 SSL로 암호화한 소켓 스트림에 실어 보낸다."
          : "IPSec VPN은 패킷 하나하나를 조작한다. 헤더를 붙이고 뒤쪽을 암호화한다.",
        changed: [["+", ssl ? "SSL 소켓 스트림" : "패킷별 헤더 + 암호화"]],
        focus: ["cl", "pkt", "f1"],
        controls: ["kind"],
        entities: [...base(), pkts(), wire("f1", cl(), gw(), ssl ? "l4" : "l3", ssl ? "SSL 스트림" : "패킷 + Outer 헤더")],
        tiles: [t("처리 단위", ssl ? "스트림" : "패킷", ssl ? "l4" : "l3"), t("서버 쪽 동작", "—")],
      },
      {
        title: "서버 쪽 동작",
        body: ssl
          ? "SSL VPN 서버가 스트림에서 패킷을 꺼내 인터넷 쪽 서버와 주고받는 일을 대행한다."
          : "게이트웨이가 복호화하고 Outer 헤더를 떼어 원본을 내부망으로 그대로 전달한다.",
        changed: [["~", ssl ? "서버가 대신 송수신" : "원본 전달"]],
        focus: ["gw", "f2"],
        controls: ["kind"],
        entities: [...base(), wire("f2", gw(), web(), ssl ? "l7" : "res", ssl ? "대신 송수신" : "원본 패킷")],
        tiles: [t("처리 단위", ssl ? "스트림" : "패킷", ssl ? "l4" : "l3"), t("서버 쪽 동작", ssl ? "대행" : "복호화·전달")],
      },
      {
        title: "적용 범위",
        body: ssl
          ? "특정 서비스(보통 HTTP)에만 적용할 수 있다. 강사는 구현마다 차이가 있으니 이런 것도 있다 정도로 알아 두라고 했다. 현재의 SSL VPN은 실제로는 TLS를 쓴다."
          : "L3 수준에서 망 대 망을 잇는 데 맞다. 본사와 지사의 전체 대역이 하나의 망처럼 통신한다.",
        key: "IPSec은 L3 망 대 망, SSL VPN은 특정 서비스(보통 HTTP)에 쓴다.",
        changed: [["~", ssl ? "특정 서비스만" : "L3 망 전체"]],
        focus: ["gw"],
        controls: ["kind"],
        entities: [...base(), tag("t-scope", above(gw(), 1.0), ssl ? "특정 서비스 (보통 HTTP)" : "L3 망 대 망", ssl ? "l7" : "l3")],
        tiles: [t("처리 단위", ssl ? "스트림" : "패킷", ssl ? "l4" : "l3"), t("서버 쪽 동작", ssl ? "대행" : "복호화·전달"), t("적용 범위", ssl ? "특정 서비스" : "L3 망 전체", ssl ? "l7" : "l3")],
      },
    ];
  },
};

// =========================================================================== 11절 망통합과 통합 감시
const scene11: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "tun",
      label: "인터넷 트래픽",
      options: [
        { value: "split", label: "지사에서 바로" },
        { value: "full", label: "본사 경유 (망통합)" },
      ],
    },
  ],
  defaults: { tun: "full" },
  steps: (p) => {
    const full = p.tun !== "split";
    const pc = (): Block => host("pc", uv(-10, 0), "부산 PC", { sub: "3.3.3.20", labelPos: "front" });
    const sgB = (): Block => router("sgB", uv(-4, 0), "부산 SG");
    const hq = (): Block => router("hq", uv(2, 0), "본사 SG", { sub: "5.5.5.1" });
    const net = (): Block => cloud("net", uv(8, 0), "네이버");
    const base = (): Entity[] => [pc(), sgB(), hq(), net(), pipe("w1", pc(), sgB()), pipe("w2", sgB(), hq(), { style: "virtual", tone: "l4" }), pipe("w3", hq(), net())];
    return [
      {
        title: "원래는 바로 나감",
        body: "원래 부산 3.3.3.20은 네이버와 VPN 통신을 하지 않는다. 업무와 무관한 인터넷 트래픽은 부산 게이트웨이에서 바로 나가면 된다.",
        changed: [["+", "지사에서 바로 나가는 길"]],
        focus: ["pc", "f1", "f1b"],
        entities: [pc(), sgB(), hq(), net(), pipe("w1", pc(), sgB()), pipe("w2", sgB(), hq(), { style: "virtual", tone: "l4" }), wire("f1", pc(), sgB(), "req", "네이버 요청"), wire("f1b", sgB(), net(), "req", "바로 나감", { lane: 1 })],
        tiles: [t("본사 감시", "안 됨", "warn"), t("거치는 SG", "1곳")],
      },
      {
        title: full ? "본사를 거침" : "지사에서 바로",
        body: full
          ? "망통합을 하면 부산 지사든 중국 출장자든 네이버 접속까지 서울 본사를 거친다. 본사 내부 5.5.5.60과 같은 길로 나가는 셈이다. 병목이 생길 수 있지만 지사는 체감하기 어려운 수준이라고 했다."
          : "지사에서 바로 나가는 방식(Split tunnel)이면 업무 트래픽만 터널로 가고 나머지는 직접 인터넷으로 나간다. 본사는 이 접속을 볼 수 없다.",
        changed: [["~", full ? "모든 트래픽이 본사로" : "회사 대역만 터널"]],
        focus: full ? ["hq", "f2", "f3"] : ["sgB", "f2"],
        controls: ["tun"],
        entities: [
          ...base(),
          wire("f2", pc(), sgB(), "req", "네이버 요청"),
          full ? wire("f3", sgB(), hq(), "l4", "터널로 본사까지") : wire("f3", sgB(), net(), "req", "바로 나감", { lane: 1 }),
        ],
        tiles: [t("본사 감시", full ? "가능" : "안 됨", full ? "res" : "warn"), t("거치는 SG", full ? "2곳" : "1곳"), t("병목", full ? "생길 수 있음" : "없음", full ? "warn" : "res")],
      },
      {
        title: "통합 감시·관리",
        body: full
          ? "본사에서 누가 언제 어디에 접속했는지 통합 감시·통합 관리할 수 있다. 보안 정책도 본사 한 곳에만 적용하면 된다. 이 방식을 흔히 Full tunnel이라 부른다."
          : "지사에서 바로 나가면 접속 기록과 보안 정책이 지사마다 흩어진다. 통합 감시를 하려면 본사를 거치는 쪽으로 바꾼다.",
        key: "망통합은 모든 트래픽을 본사로 모아 한곳에서 감시·정책을 적용한다.",
        changed: [["+", full ? "본사 단일 감시점" : "감시 분산"]],
        focus: ["hq", "t-log"],
        controls: ["tun"],
        entities: [
          ...base(),
          full ? wire("f4", hq(), net(), "res", "본사에서 나감") : wire("f4", sgB(), net(), "req", "바로 나감", { lane: 1 }),
          tag("t-log", above(hq(), 1.0), full ? "누가·언제·어디에 기록" : "본사는 알 수 없음", full ? "res" : "warn"),
        ],
        tiles: [t("본사 감시", full ? "가능" : "안 됨", full ? "res" : "warn"), t("보안 정책 적용", full ? "본사 1곳" : "지사마다", full ? "res" : "warn")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const sgB = (o = {}): Block => router("sgB", uv(0, 0), "부산 SG", { sub: "3.3.3.1", ...o });
    const lap = (o = {}): Block => host("lap", uv(-8, -2.5), "철수", { labelPos: "front", ...o });
    const evil = (): Block => attacker("evil", uv(-8, 3), "제3자", { labelPos: "front" });
    const office = (o = {}): Block => host("office", uv(8, 0), "사무실 PC", { sub: "3.3.3.40", labelPos: "front", ...o });
    return [
      {
        title: "출발지 확인",
        body: "GtoE에서 부산 SG는 안쪽 패킷의 출발지를 반드시 확인한다. 접속을 시도하는 쪽이 철수가 아니라 터널을 맺지 않은 제3자일 수 있다. SG는 출발지로 어느 터널인지 식별하고 그에 맞춰 암호화·복호화한다.",
        changed: [["+", "터널 식별"]],
        focus: ["sgB", "f1", "f2"],
        entities: [lap(), evil(), sgB(), wire("f1", lap(), sgB(), "res", "터널 식별 → 복호화"), wire("f2", evil(), sgB(), "bad", "터널 없음 → 거부", { fail: true })],
        tiles: [t("출발지 확인", "필수", "res"), t("할당 주소", "—")],
      },
      {
        title: "이미 쓰는 주소",
        body: "3.3.3.40을 사무실 PC가 쓰고 있다면 SG는 철수에게 3.3.3.50처럼 다른 주소를 줘야 한다. 이미 사용 중인 주소를 VPN 사용자에게 줄 수는 없다. 받은 주소로 지사 PC에 RDP를 허용하는 정책이 있다면 출장지에서 원격 접속할 수 있다.",
        changed: [["+", "철수에게 3.3.3.50"]],
        focus: ["sgB", "office", "f3"],
        entities: [lap({ sub: "3.3.3.50" }), sgB(), office(), pipe("w1", lap(), sgB(), { style: "virtual", tone: "l4" }), pipe("w2", sgB(), office()), wire("f3", sgB(), office(), "res", "RDP 허용 정책")],
        tiles: [t("출발지 확인", "필수", "res"), t("할당 주소", "3.3.3.50", "l3")],
      },
      {
        title: "전용 IP는 추정",
        body: "NordVPN의 추가 요금 Dedicated IP(전용 IP)는 강사가 나에게만 고정 IP를 주는 것으로 추정했다. 정확한 의미는 서비스 내용을 봐야 한다.",
        key: "서비스 이름만으로 동작을 단정하지 말고 설명 문서를 확인한다.",
        changed: [["+", "Dedicated IP (추정)"]],
        focus: ["svc", "t-ded"],
        entities: [
          lap({ label: "사용자", sub: undefined }),
          router("svc", uv(0, 0), "VPN 서비스"),
          tag("t-ded", above(router("svc", uv(0, 0), "VPN 서비스"), 1.0), "나에게만 고정 IP (추정)", "warn"),
          pipe("w1", lap(), router("svc", uv(0, 0), "VPN 서비스"), { style: "virtual", tone: "l4" }),
        ],
        tiles: [t("전용 IP", "추정", "warn"), t("확인 방법", "서비스 내용")],
      },
    ];
  },
};

export const vpn: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "VPN 터널",
        body: "두 게이트웨이가 인터넷 위에 암호화 터널을 만들어 두 망을 LAN처럼 잇는다.",
        entities: [gsg1(), gsg2(), gnet(), pipe("w", gsg1(), gsg2(), { style: "virtual", tone: "l4" })],
        tiles: [t("터널", "SG 사이")],
      },
    ],
  },
};
