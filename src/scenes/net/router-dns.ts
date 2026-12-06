// 6강 인터넷 = Router + DNS — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, SceneDef, Tone } from "../types";
import {
  above,
  attacker,
  baseOf,
  box,
  cable,
  callout,
  cloud,
  db,
  flow,
  host,
  plate,
  proc,
  router,
  server,
  shelf,
  sw,
  tag,
  topOf,
} from "../kit";

// =========================================================================== 1절: 지금까지 배운 범위: LAN = L2 Network Access
const S1_HW = box("hw", [0.6, -0.4, 0], [4.6, 3.2, 0.55], "l2", undefined, { footprint: false });
const S1_KER = box("kernel", [0.6, -0.4, 1.3], [4.6, 3.2, 0.5], "l3", undefined, { footprint: false });
const S1_USR = box("user", [0.6, -0.4, 2.55], [4.6, 3.2, 0.35], "l7", undefined, { footprint: false });
const S1_NIC = box("nic", [-2.4, 2.2, 0], [1.4, 1.4, 0.75], "l2", "NIC", { icon: "nic", labelPos: "front" });
const S1_SW = sw("lan-sw", [-1.2, 5.6, 0], "Ethernet 스위치", { labelPos: "front" });
const S1_EDR = box("edr", [2.1, 0.6, 2.9], [1.4, 1.4, 0.7], "l7", "EDR · 보안", { icon: "firewall", footprint: false });
const s1Legend = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [5.2, 0.0, z], [6.6, -1.0, z], text, tone);

const s1Stack: Entity[] = [
  S1_HW,
  S1_KER,
  S1_USR,
  s1Legend("lg-user", 2.75, "유저 모드 · 응용 (L5~7)", "l7"),
  s1Legend("lg-kernel", 1.55, "커널 · TCP/IP (L3~4)", "l3"),
  s1Legend("lg-hw", 0.3, "하드웨어 · L2 Network Access", "l2"),
];
const s1Links: Entity[] = [
  cable("hw-nic", [0.6, 2.4, 0.2], baseOf(S1_NIC), { tone: "l2" }),
  cable("nic-sw", baseOf(S1_NIC), baseOf(S1_SW), { tone: "l2" }),
];

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "3층 구조 복습",
      body: "지금까지 배운 범위는 유저 모드, 커널, 하드웨어 3층 가운데 맨 아래 하드웨어와 L2다. DoD 기준 Network Access, OSI 기준 L2에 해당한다.",
      changed: [["+", "유저 · 커널 · 하드웨어 3층 구조"]],
      focus: ["hw"],
      entities: s1Stack,
      tiles: [
        { label: "OSI 기준", value: "L2 (Data Link)", tone: "l2" },
        { label: "DoD 기준", value: "Network Access", tone: "l2" },
      ],
    },
    {
      title: "LAN = 물리",
      body: "LAN은 NIC와 Ethernet 스위치처럼 하드웨어와 물리 신호로 설명되는 Access 수준 네트워크다. L2 구간에서는 Ethernet 프레임이 오간다.",
      key: "LAN은 L2(Network Access)이며 물리적으로 설명되는 네트워크다.",
      changed: [["+", "NIC · Ethernet 스위치 (물리 LAN)"]],
      focus: ["hw", "nic", "lan-sw"],
      entities: [
        ...s1Stack,
        S1_NIC,
        S1_SW,
        ...s1Links,
        flow("eth", [topOf(S1_NIC, 0.15), topOf(S1_SW, 0.2)], "l2", "Ethernet 프레임"),
      ],
      tiles: [
        { label: "핵심 기술", value: "Ethernet", tone: "l2" },
        { label: "설명 방식", value: "물리 · 하드웨어" },
      ],
    },
    {
      title: "보안까지 연결",
      body: "앞 시간에는 L2 Ethernet 구조를 EDR 같은 보안 관점까지 끌어올렸다. 어떤 기술이든 보안까지 논할 수 있으면 이해도가 정점에 가깝다.",
      changed: [["+", "EDR · 보안 관점 결합"]],
      focus: ["edr", "nic", "lan-sw"],
      entities: [
        ...s1Stack,
        S1_NIC,
        S1_SW,
        S1_EDR,
        ...s1Links,
        flow("edr-watch", [topOf(S1_NIC, 0.15), [0.2, 2.2, 2.4], topOf(S1_EDR, 0.1)], "l7", "단말 · L2 감시"),
      ],
      tiles: [
        { label: "확장 주제", value: "Ethernet → EDR 보안", tone: "l7" },
        { label: "이해 기준", value: "보안까지 설명 가능" },
      ],
    },
  ],
};

// =========================================================================== 2절: LAN과 WAN: 물리와 논리
type NetView = "physical" | "logical" | "sdn";
const S2_PCA = host("pc-a", [-1.6, 4.4], "PC A", { labelPos: "front" });
const S2_JOINT = router("joint", [1.3, 1.4], "접점 (라우터)");
const S2_SRVB = server("srv-b", [3.8, -1.0], "서버 B", { labelPos: "front" });
const S2_IPA = box("ip-a", [-1.25, 4.75, 1.2], [1.1, 1.1, 0.55], "l3", "커널 IP", { footprint: false });
const S2_IPB = box("ip-b", [4.15, -0.65, 2.2], [1.1, 1.1, 0.55], "l3", "커널 IP", { footprint: false });
const S2_SDN = proc("sdn-ctrl", [5.0, 4.2, 0.2], "SDN 컨트롤러", {
  sub: "SW로 LAN 제어",
  footprint: true,
  labelPos: "front",
});

const scene2: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "view",
      label: "네트워크 관점",
      options: [
        { value: "physical", label: "물리 (LAN · L2)" },
        { value: "logical", label: "논리 (WAN · IP)" },
        { value: "sdn", label: "SDN (물리까지 SW)" },
      ],
    },
  ],
  defaults: { view: "logical" },
  steps: ({ view }) => {
    const mode = view as NetView;
    const lan1 = plate("lan1", [-2.4, 3.2, 0], [3.6, 3.6], mode === "sdn" ? "l7" : "l2", "LAN #1 (물리)");
    const lan2 = plate("lan2", [2.6, -1.8, 0], [3.6, 3.6], mode === "sdn" ? "l7" : "l2", "LAN #2 (물리)");
    const c1 = cable("c-a-j", baseOf(S2_PCA), baseOf(S2_JOINT), { tone: "l2" });
    const c2 = cable("c-j-b", baseOf(S2_JOINT), baseOf(S2_SRVB), { tone: "l2" });
    const baseNodes: Entity[] = [lan1, lan2, S2_PCA, S2_JOINT, S2_SRVB, c1, c2];
    const ipArc: Entity = {
      kind: "link",
      id: "wan-arc",
      from: topOf(S2_IPA, 0.15),
      to: topOf(S2_IPB, 0.15),
      style: "virtual",
      tone: "l3",
      label: "WAN · IP 논리망",
    };

    const compareBody =
      mode === "physical"
        ? "LAN은 하드웨어와 케이블로 설명되는 물리적 네트워크(L2)다. 각 LAN 구간은 접점을 만나기 전까지 독립된 물리 영역이다."
        : mode === "logical"
          ? "WAN은 이어진 LAN 위에 IP라는 논리를 얹은 네트워크(L3)다. 커널의 IP 소프트웨어가 떨어져 있는 LAN을 하나의 인터넷으로 엮는다."
          : "물리(하드웨어)를 논리(소프트웨어)로 바꾸는 것이 가상화의 본질이다. SDN은 물리 영역인 LAN까지 소프트웨어 컨트롤러로 제어한다.";

    const compareEntities: Entity[] =
      mode === "physical"
        ? [
            ...baseNodes,
            flow("l2-1", [topOf(S2_PCA, 0.15), topOf(S2_JOINT, 0.2)], "l2", "LAN #1 (물리)"),
            flow("l2-2", [topOf(S2_JOINT, 0.2), topOf(S2_SRVB, 0.15)], "l2", "LAN #2 (물리)"),
          ]
        : mode === "logical"
          ? [
              ...baseNodes,
              S2_IPA,
              S2_IPB,
              ipArc,
              flow("ip-pkt", [topOf(S2_IPA, 0.15), [2.1, 2.2, 2.7], topOf(S2_IPB, 0.15)], "l3", "IP 패킷 (논리)"),
            ]
          : [
              ...baseNodes,
              S2_IPA,
              S2_IPB,
              S2_SDN,
              cable("sdn-a", baseOf(S2_SDN), baseOf(S2_PCA), { style: "dashed", tone: "l7" }),
              cable("sdn-j", baseOf(S2_SDN), baseOf(S2_JOINT), { style: "dashed", tone: "l7" }),
              cable("sdn-b", baseOf(S2_SDN), baseOf(S2_SRVB), { style: "dashed", tone: "l7" }),
              flow("sdn-f", [topOf(S2_SDN, 0.15), topOf(S2_JOINT, 0.25)], "l7", "소프트웨어 제어"),
            ];

    const compareFocus =
      mode === "physical"
        ? ["lan1", "lan2", "joint"]
        : mode === "logical"
          ? ["ip-a", "ip-b", "wan-arc"]
          : ["sdn-ctrl", "joint"];

    return [
      {
        title: "LAN의 접점",
        body: "LAN #1과 LAN #2는 하드웨어로 설명되는 물리 네트워크다. 두 LAN이 맞닿은 접점(라우터)을 근거로 다른 LAN이 계속 이어진다.",
        changed: [["+", "LAN #1 · LAN #2의 접점"]],
        focus: ["lan1", "lan2", "joint"],
        entities: [
          ...baseNodes,
          flow("hop1", [topOf(S2_PCA, 0.15), topOf(S2_JOINT, 0.2)], "l2", "LAN #1 구간"),
        ],
        tiles: [
          { label: "LAN", value: "물리적 · 하드웨어 (L2)", tone: "l2" },
          { label: "연결 방식", value: "접점으로 LAN이 이어짐" },
        ],
      },
      {
        title: "커널의 IP",
        body: "인터넷으로 넘어가면 핵심 프로토콜은 IP다. 범용 OS(Windows 11 등)에서 IP는 하드웨어가 아니라 커널 안에 소프트웨어로 구현돼 있다.",
        changed: [["+", "커널 소프트웨어: IP (L3)"]],
        focus: ["ip-a", "ip-b", "wan-arc"],
        entities: [
          ...baseNodes,
          S2_IPA,
          S2_IPB,
          ipArc,
          flow("ip-up", [topOf(S2_IPA, 0.15), [2.1, 2.2, 2.7], topOf(S2_IPB, 0.15)], "l3", "IP 패킷"),
        ],
        tiles: [
          { label: "IP 구현 위치", value: "OS 커널 (소프트웨어)", tone: "l3" },
          { label: "WAN", value: "이어진 LAN + IP 논리", tone: "l3" },
        ],
      },
      {
        title: "물리 · 논리 · SDN",
        body: compareBody,
        key: "LAN은 물리(하드웨어), WAN은 이어진 LAN 위에 IP(소프트웨어) 논리를 얹은 것이다.",
        changed:
          mode === "physical"
            ? [["~", "물리 관점: L2 하드웨어 구간"]]
            : mode === "logical"
              ? [["~", "논리 관점: L3 IP 소프트웨어"]]
              : [["+", "SDN: LAN까지 소프트웨어로 제어"]],
        controls: ["view"],
        focus: compareFocus,
        entities: compareEntities,
        tiles: [
          {
            label: "선택 관점",
            value: mode === "physical" ? "LAN (물리)" : mode === "logical" ? "WAN (논리)" : "SDN (가상화)",
            tone: mode === "physical" ? "l2" : mode === "logical" ? "l3" : "l7",
          },
          {
            label: "핵심 수단",
            value: mode === "physical" ? "하드웨어 · 케이블" : mode === "logical" ? "커널 IP 프로토콜" : "소프트웨어 컨트롤러",
          },
        ],
      },
    ];
  },
};

// =========================================================================== 3절: 인터넷과 웹
const S3_USER = host("user", [-1.6, 5.2], "사용자 PC", { labelPos: "front" });
const S3_BRW = proc("browser", [-1.25, 5.55, 1.2], "웹 브라우저", { sub: "HTTP · HTTPS" });
const S3_NET = cloud("inet", [1.8, 1.8], "인터넷 인프라", { tone: "l3" });
const S3_YT = server("youtube", [5.0, -1.6], "유튜브", { tone: "l7", labelPos: "front", sub: "웹 서비스" });
const S3_WEB = server("portal", [6.2, 1.8], "웹 포털", { tone: "l7", labelPos: "front", sub: "웹 서비스" });
const s3Links: Entity[] = [
  cable("u-n", baseOf(S3_USER), baseOf(S3_NET)),
  cable("n-yt", baseOf(S3_NET), baseOf(S3_YT)),
  cable("n-w", baseOf(S3_NET), baseOf(S3_WEB)),
];

const scene3: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "인터넷 인프라",
      body: "아래쪽에는 패킷을 나르는 거대한 인터넷 인프라가 깔려 있다. 사용자 PC는 이 인프라를 거쳐 전 세계 서버에 닿는다.",
      changed: [["+", "사용자 PC · 인터넷 인프라"]],
      focus: ["inet"],
      entities: [
        S3_USER,
        S3_NET,
        S3_YT,
        S3_WEB,
        ...s3Links,
        flow("ip-raw", [topOf(S3_USER, 0.15), topOf(S3_NET, 0.25), topOf(S3_YT, 0.15)], "l3", "IP 통신"),
      ],
      tiles: [{ label: "기반", value: "인터넷 인프라 (IP)", tone: "l3" }],
    },
    {
      title: "대부분 웹 서비스",
      body: "유튜브처럼 사람들이 인터넷으로 가장 많이 쓰는 서비스는 대부분 웹 서비스다. 브라우저가 웹 서버에 요청을 보내 화면을 받아 온다.",
      changed: [["+", "웹 브라우저 · 웹 서비스 (유튜브 등)"]],
      focus: ["browser", "youtube", "portal"],
      entities: [
        S3_USER,
        S3_BRW,
        S3_NET,
        S3_YT,
        S3_WEB,
        ...s3Links,
        flow("web-yt", [topOf(S3_BRW, 0.1), topOf(S3_NET, 0.35), topOf(S3_YT, 0.15)], "l7", "유튜브 (웹)"),
        flow("web-p", [topOf(S3_BRW, 0.1), topOf(S3_NET, 0.35), topOf(S3_WEB, 0.15)], "req", "웹 페이지 요청"),
      ],
      tiles: [
        { label: "대표 서비스", value: "유튜브 · 포털 (웹)", tone: "l7" },
        { label: "클라이언트", value: "웹 브라우저" },
      ],
    },
    {
      title: "인터넷 ≈ 웹",
      body: "일상에서 \"인터넷을 쓴다\"는 말은 \"웹 서비스를 쓴다\"와 거의 같은 뜻이 됐다. 그래서 인터넷을 정의할 때도 인프라와 웹 기술을 함께 놓아야 한다.",
      key: "인터넷을 쓴다 ≈ 웹 서비스를 쓴다. 인프라와 웹 핵심 기술을 함께 본다.",
      changed: [["~", "인터넷 사용 ≈ 웹 서비스 이용"]],
      focus: ["browser", "youtube", "web-link"],
      entities: [
        S3_USER,
        S3_BRW,
        S3_NET,
        S3_YT,
        S3_WEB,
        ...s3Links,
        {
          kind: "link",
          id: "web-link",
          from: topOf(S3_BRW, 0.2),
          to: topOf(S3_YT, 0.2),
          style: "virtual",
          tone: "l7",
          label: "인터넷 ≈ 웹 서비스",
        },
      ],
      tiles: [
        { label: "체감 등식", value: "인터넷 ≈ 웹 서비스", tone: "l7" },
        { label: "다음 핵심", value: "인프라(라우터) + 웹(DNS)", tone: "l3" },
      ],
    },
  ],
};

// =========================================================================== 4절: Internet = Router + DNS
type CoreState = "ok" | "no-dns" | "no-router" | "starlink";
const S4_PC = host("pc", [-1.6, 5.4], "사용자 PC", { labelPos: "front" });
const S4_DNS = server("dns", [-0.6, 0.2], "DNS 서버", { tone: "l7", sub: "도메인 ↔ IP" });
const S4_RT = router("router", [2.4, 2.6], "라우터 집합체", { sub: "인터넷 인프라" });
const S4_NAVER = server("naver", [5.8, -0.6], "www.naver.com", {
  tone: "l3",
  labelPos: "front",
  sub: "223.130.x.x",
});
const S4_SAT = router("sat", [2.4, 2.6, 3.2], "위성 (Starlink)", {
  tone: "l4",
  footprint: false,
  sub: "대기권 밖 중계",
});
const S4_ATK = attacker("atk", [3.0, 6.4], "공격자", { labelPos: "front" });

const scene4: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "state",
      label: "핵심 요소 상태",
      options: [
        { value: "ok", label: "정상 (Router + DNS)" },
        { value: "no-dns", label: "DNS 마비" },
        { value: "no-router", label: "라우터 마비" },
        { value: "starlink", label: "지상 마비 + 위성" },
      ],
    },
  ],
  defaults: { state: "ok" },
  steps: ({ state }) => {
    const st = state as CoreState;
    const pcTop = topOf(S4_PC, 0.15);
    const dnsTop = topOf(S4_DNS, 0.15);
    const rtTop = topOf(S4_RT, 0.2);
    const navTop = topOf(S4_NAVER, 0.15);
    const satTop = topOf(S4_SAT, 0.2);

    const makeBase = (dnsDown = false, rtDown = false): Entity[] => [
      S4_PC,
      {
        ...S4_DNS,
        tone: dnsDown ? "bad" : "l7",
        emphasis: dnsDown ? "alert" : "normal",
        sub: dnsDown ? "응답 불가" : "도메인 ↔ IP",
      },
      {
        ...S4_RT,
        tone: rtDown ? "bad" : "l3",
        emphasis: rtDown ? "alert" : "normal",
        sub: rtDown ? "지상 인프라 마비" : "인터넷 인프라",
      },
      S4_NAVER,
      cable("pc-dns", baseOf(S4_PC), baseOf(S4_DNS), { style: dnsDown ? "bad" : "dashed", tone: "l7" }),
      cable("pc-rt", baseOf(S4_PC), baseOf(S4_RT), { style: rtDown ? "bad" : "cable", tone: "l3" }),
      cable("rt-nav", baseOf(S4_RT), baseOf(S4_NAVER), { style: rtDown ? "bad" : "cable", tone: "l3" }),
    ];

    const step4Body =
      st === "ok"
        ? "신체의 뇌와 심장처럼 인터넷의 두 기둥은 라우터(인프라)와 DNS(웹 핵심)다. 둘이 모두 살아 있어야 도메인 조회와 패킷 전달이 이어진다."
        : st === "no-dns"
          ? "DNS 서버를 공격해 마비시키면 라우터가 멀쩡해도 도메인 이름을 IP로 바꾸지 못한다. 웹 서비스가 사실상 붕괴한다."
          : st === "no-router"
            ? "라우터 인프라가 마비되면 IP 주소를 알아도 패킷을 실어 나를 경로가 끊긴다. 인터넷 자체가 멈춘다."
            : "지진이나 해일로 지상 라우터가 무너져도 버티도록 중계 장비를 위성에 실어 대기권 밖으로 보낸 것이 Starlink의 발상이다.";

    const step4Entities: Entity[] =
      st === "ok"
        ? [
            ...makeBase(false, false),
            flow("ok-dns", [pcTop, dnsTop], "l7", "1. DNS 조회"),
            flow("ok-ip", [pcTop, rtTop, navTop], "req", "2. 라우터로 IP 전달"),
          ]
        : st === "no-dns"
          ? [
              ...makeBase(true, false),
              S4_ATK,
              cable("atk-dns", baseOf(S4_ATK), baseOf(S4_DNS), { style: "bad" }),
              flow("fail-dns", [pcTop, dnsTop], "bad", "도메인 조회 실패", { fail: true }),
              tag("dns-dead", above(S4_DNS, 0.9), "DNS 마비 → 웹 붕괴", "bad"),
            ]
          : st === "no-router"
            ? [
                ...makeBase(false, true),
                S4_ATK,
                cable("atk-rt", baseOf(S4_ATK), baseOf(S4_RT), { style: "bad" }),
                flow("fail-rt", [pcTop, rtTop], "bad", "패킷 전달 불가", { fail: true }),
                tag("rt-dead", above(S4_RT, 1.0), "라우터 마비 → 인터넷 붕괴", "bad"),
              ]
            : [
                ...makeBase(false, true),
                S4_SAT,
                cable("pc-sat", topOf(S4_PC, 0), baseOf(S4_SAT), { style: "dashed", tone: "l4" }),
                cable("sat-nav", baseOf(S4_SAT), topOf(S4_NAVER, 0), { style: "dashed", tone: "l4" }),
                flow("via-sat", [pcTop, satTop, navTop], "l4", "위성 우회 통신"),
              ];

    const step4Focus =
      st === "ok"
        ? ["router", "dns"]
        : st === "no-dns"
          ? ["dns", "atk", "pc"]
          : st === "no-router"
            ? ["router", "atk", "pc"]
            : ["sat", "router"];

    return [
      {
        title: "도메인만으론 불가",
        body: "www.naver.com 같은 도메인 이름만으로는 IP 네트워크에서 통신할 수 없다. 패킷을 보내려면 반드시 목적지 IP 주소가 있어야 한다.",
        changed: [["+", "도메인 이름만으로 전송 시도 → 실패"]],
        focus: ["pc", "router"],
        entities: [
          ...makeBase(false, false),
          flow("no-ip", [pcTop, rtTop], "bad", "www.naver.com (IP 없음)", { fail: true }),
        ],
        tiles: [
          { label: "입력값", value: "www.naver.com" },
          { label: "통신 가능", value: "불가 (IP 필요)", tone: "bad" },
        ],
      },
      {
        title: "DNS로 IP 조회",
        body: "도메인 이름과 IP 주소를 매핑해 관리하는 서비스가 DNS다. PC는 별도 DNS 서버에 물어 www.naver.com의 IP 주소를 받아 온다.",
        changed: [["+", "DNS 질의 · IP 응답"]],
        focus: ["pc", "dns"],
        entities: [
          ...makeBase(false, false),
          flow("dns-q", [pcTop, dnsTop], "req", "naver.com IP?"),
          flow("dns-a", [dnsTop, pcTop], "res", "223.130.x.x"),
        ],
        tiles: [
          { label: "DNS 역할", value: "도메인 ↔ IP 매핑", tone: "l7" },
          { label: "획득 주소", value: "223.130.x.x", tone: "l3" },
        ],
      },
      {
        title: "라우터로 전달",
        body: "IP 주소를 얻으면 라우터의 거대한 집합체인 인터넷 인프라로 패킷을 보낸다. 라우터들이 목적지 IP를 보고 네이버 서버까지 배달한다.",
        changed: [["+", "라우터 집합체 경유 IP 패킷 전송"]],
        focus: ["router", "naver"],
        entities: [
          ...makeBase(false, false),
          flow("go-nav", [pcTop, rtTop, navTop], "l3", "IP 패킷 → 223.130.x.x"),
        ],
        tiles: [
          { label: "인프라", value: "라우터 집합체", tone: "l3" },
          { label: "웹 핵심", value: "DNS", tone: "l7" },
        ],
      },
      {
        title: "무너지면 붕괴",
        body: step4Body,
        key: "Internet = Router + DNS. 인프라는 라우터, 웹을 쓰기 위한 핵심은 DNS다.",
        changed:
          st === "ok"
            ? [["~", "Router · DNS 모두 정상"]]
            : st === "no-dns"
              ? [["-", "DNS 무력화 → 웹 붕괴"]]
              : st === "no-router"
                ? [["-", "라우터 무력화 → 인터넷 붕괴"]]
                : [["+", "지상 마비 → 위성(Starlink) 중계"]],
        controls: ["state"],
        focus: step4Focus,
        entities: step4Entities,
        tiles: [
          {
            label: "라우터 상태",
            value: st === "no-router" || st === "starlink" ? "지상 마비" : "정상",
            tone: st === "no-router" || st === "starlink" ? "bad" : "l3",
          },
          {
            label: "DNS 상태",
            value: st === "no-dns" ? "마비" : "정상",
            tone: st === "no-dns" ? "bad" : "l7",
          },
          {
            label: "통신 결과",
            value: st === "ok" ? "정상" : st === "starlink" ? "위성 우회" : "인터넷 붕괴",
            tone: st === "ok" || st === "starlink" ? "l4" : "bad",
          },
        ],
      },
    ];
  },
};

// =========================================================================== 5절: ISP와 라우터의 연결 구조
const S5_PC = host("pc", [-2.4, 6.4], "내 PC", { labelPos: "front" });
const S5_HOME = router("home", [-0.1, 4.1], "공유기", { labelPos: "front" });
const S5_KT = router("kt", [2.2, 1.8], "KT 라우터", { sub: "ISP · AS" });
const S5_SKB = router("skb", [4.5, -0.5], "SKB 라우터", { sub: "ISP · AS" });
const S5_NAV = server("naver", [6.6, -2.6], "네이버", { labelPos: "front" });

const S5_NODES: Block[] = [S5_PC, S5_HOME, S5_KT, S5_SKB, S5_NAV];
const S5_HOPS = [
  {
    lan: "LAN ①",
    from: 0,
    to: 1,
    desc: "내 PC에서 가정용 공유기까지가 첫 번째 LAN 구간이다. 공유기가 집 LAN과 KT LAN의 공통점이 된다.",
    role: "공유기 (가정 ↔ KT)",
  },
  {
    lan: "LAN ②",
    from: 1,
    to: 2,
    desc: "공유기와 KT 라우터 사이도 LAN으로 묶인다. KT 라우터가 패킷을 받아 다음 목적지 방향을 고른다.",
    role: "KT 라우터 (ISP 내부)",
  },
  {
    lan: "LAN ③",
    from: 2,
    to: 3,
    desc: "KT 라우터와 SKB 라우터를 잇는 구간도 LAN이다. 서로 다른 ISP(AS)가 만나 BGP로 경로를 주고받는다(보충).",
    role: "ISP 경계 (BGP · 보충)",
  },
  {
    lan: "LAN ④",
    from: 3,
    to: 4,
    desc: "SKB 라우터에서 네이버 서버까지 마지막 LAN 구간을 건너 패킷이 도착한다. LAN을 이어 인터넷이 된다.",
    role: "SKB 라우터 → 네이버",
  },
];

const scene5: SceneDef = {
  badge: "과정",
  controls: [
    { kind: "range", id: "hop", label: "패킷 이동 구간 (LAN)", min: 1, max: 4, step: 1, unit: "구간" },
  ],
  defaults: { hop: 2 },
  steps: ({ hop }) => {
    const h = Math.min(4, Math.max(1, Number(hop)));
    const cur = S5_HOPS[h - 1];
    const plateKt = plate("isp-kt", [1.9, 1.5, 0], [2.2, 2.2], "l3", "ISP: KT");
    const plateSkb = plate("isp-skb", [4.2, -0.9, 0], [2.2, 2.2], "l4", "ISP: SKB");

    const cablesAll = (activeIdx?: number): Entity[] =>
      S5_HOPS.map((seg, i) =>
        cable(`lan-link-${i + 1}`, baseOf(S5_NODES[seg.from]), baseOf(S5_NODES[seg.to]), {
          tone: activeIdx === i ? "l2" : "neutral",
          label: seg.lan,
        }),
      );

    const nodesWithMeter = S5_NODES.map((n, idx): Block =>
      idx === cur.to
        ? { ...n, meter: { value: h, max: 4, label: `홉 ${h}/4`, tone: "l3" } }
        : n,
    );

    return [
      {
        title: "ISP의 집합체",
        body: "KT, SK브로드밴드, LG유플러스 같은 ISP는 다수의 라우터를 보유한 거대한 네트워크다. 인터넷은 라우터의 집합체이자 곧 ISP의 집합체다.",
        changed: [["+", "ISP (KT · SKB)와 라우터 사슬"]],
        focus: ["kt", "skb", "isp-kt", "isp-skb"],
        entities: [
          plateKt,
          plateSkb,
          ...S5_NODES,
          ...cablesAll(),
          tag("bgp", [4.1, 1.4, 2.0], "ISP 간 경로 교환 (BGP · 보충)", "l4", { size: "sm" }),
        ],
        tiles: [
          { label: "ISP", value: "다수 라우터 보유 네트워크", tone: "l3" },
          { label: "인터넷", value: "라우터 집합체 = ISP 집합체" },
        ],
      },
      {
        title: "구간마다 LAN",
        body: "라우터와 라우터를 잇는 구간도 각각 하나의 LAN으로 묶인다. 내 PC에서 네이버까지 LAN ①~④가 사슬처럼 이어져 거대한 WAN이 된다.",
        changed: [["+", "LAN ① ~ LAN ④ 구간 구분"]],
        focus: ["lan-link-1", "lan-link-2", "lan-link-3", "lan-link-4"],
        entities: [plateKt, plateSkb, ...S5_NODES, ...cablesAll()],
        tiles: [
          { label: "구간 성격", value: "라우터 사이도 LAN", tone: "l2" },
          { label: "확장 원리", value: "LAN을 묶고 묶어 인터넷" },
        ],
      },
      {
        title: "공통점과 라우팅",
        body: "두 LAN에 모두 속한 라우터가 공통점이 되어 패킷을 다음 LAN으로 넘긴다. 라우터가 IP 기본 단위인 패킷(Packet)을 넘기는 일이 라우팅이다.",
        key: "라우터는 양쪽 두 LAN의 공통점이며, 패킷을 다음 LAN으로 라우팅한다.",
        changed: [["+", "공통점(KT 라우터) 경유 패킷 라우팅"]],
        focus: ["kt", "lan-link-2", "lan-link-3"],
        entities: [
          plateKt,
          plateSkb,
          ...S5_NODES,
          ...cablesAll(1),
          flow("pkt-rt", [topOf(S5_HOME, 0.2), topOf(S5_KT, 0.2), topOf(S5_SKB, 0.2)], "l3", "패킷 라우팅"),
        ],
        tiles: [
          { label: "라우터 역할", value: "두 LAN의 공통점 · 라우팅", tone: "l3" },
          { label: "데이터 단위", value: "패킷 (Packet)", tone: "l3" },
        ],
      },
      {
        title: "구간별 추적",
        body: `${cur.lan} 구간이다. ${cur.desc}`,
        changed: [["~", `${cur.lan} 이동 (${h}/4 홉)`]],
        controls: ["hop"],
        focus: [S5_NODES[cur.from].id, S5_NODES[cur.to].id, `lan-link-${h}`],
        entities: [
          plateKt,
          plateSkb,
          ...nodesWithMeter,
          ...cablesAll(h - 1),
          flow(
            "hop-pkt",
            [topOf(S5_NODES[cur.from], 0.2), topOf(S5_NODES[cur.to], 0.2)],
            "l3",
            `패킷 (${cur.lan})`,
          ),
        ],
        tiles: [
          { label: "현재 구간", value: cur.lan, tone: "l2" },
          { label: "경유 지점", value: cur.role, tone: "l3" },
          { label: "단위", value: "패킷 (L3)" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절: 오늘 암기할 것
const S6_PC = host("pc", [-1.6, 5.2], "호스트", { labelPos: "front", sub: "MAC AA:01" });
const S6_GW = router("gw", [1.4, 2.4], "게이트웨이", { sub: "네트워크 대표" });
const S6_ISPA = router("isp-a", [4.2, -0.2], "ISP A 라우터", { sub: "KT" });
const S6_ISPB = router("isp-b", [6.2, 2.6], "ISP B 라우터", { labelPos: "front", sub: "SKB" });
const s6Cables: Entity[] = [
  cable("pc-gw", baseOf(S6_PC), baseOf(S6_GW), { tone: "l2", label: "L2 LAN" }),
  cable("gw-a", baseOf(S6_GW), baseOf(S6_ISPA), { tone: "l2" }),
  cable("a-b", baseOf(S6_ISPA), baseOf(S6_ISPB), { tone: "l2" }),
  cable("gw-b", baseOf(S6_GW), baseOf(S6_ISPB), { style: "dashed", tone: "l3" }),
];
const s6Base: Entity[] = [S6_PC, S6_GW, S6_ISPA, S6_ISPB, ...s6Cables];
const s6Frame = shelf(
  "frame",
  [1.0, 6.0, 0],
  [
    { text: "목적지 MAC", tone: "l2" },
    { text: "출발지 MAC", tone: "l2" },
    { text: "IP 패킷", tone: "l3" },
  ],
  { cell: 1.15, label: "L2 프레임 (Frame)" },
);

const scene6: SceneDef = {
  badge: "정리",
  steps: () => [
    {
      title: "① 라우터 집합체",
      body: "첫째, 인터넷은 라우터의 거대한 집합체다. 수많은 라우터가 서로 얽혀 하나의 거대한 네트워크를 이룬다.",
      changed: [["+", "암기 ①: 인터넷 = 라우터 집합체"]],
      focus: ["gw", "isp-a", "isp-b"],
      entities: [
        ...s6Base,
        flow("rt-mesh", [topOf(S6_GW, 0.2), topOf(S6_ISPA, 0.2), topOf(S6_ISPB, 0.2)], "l3", "라우터 연결망"),
      ],
      tiles: [{ label: "암기 ①", value: "인터넷 = 라우터 집합체", tone: "l3" }],
    },
    {
      title: "② 최대 보유 = ISP",
      body: "둘째, 라우터를 가장 많이 가진 곳은 ISP다. 그래서 인터넷은 라우터의 집합체이자 곧 ISP의 집합체다.",
      changed: [["+", "암기 ②: 라우터 최다 보유 = ISP"]],
      focus: ["isp-a", "isp-b"],
      entities: [
        ...s6Base,
        tag("isp-tag", above(S6_ISPA, 1.0), "다수 라우터 보유 = ISP", "l3"),
      ],
      tiles: [
        { label: "암기 ①", value: "인터넷 = 라우터 집합체" },
        { label: "암기 ②", value: "최다 보유 = ISP", tone: "l3" },
      ],
    },
    {
      title: "③ LAN · 게이트웨이",
      body: "셋째, 라우터와 라우터는 LAN으로 묶여 있다. 라우터는 특정 네트워크를 바깥으로 대표하는 게이트웨이(Gateway) 역할을 한다.",
      changed: [["+", "암기 ③: 게이트웨이 역할"]],
      focus: ["gw", "pc-gw", "gw-a"],
      entities: [
        ...s6Base,
        tag("gw-tag", above(S6_GW, 1.0), "네트워크 대표 = 게이트웨이", "l3"),
      ],
      tiles: [
        { label: "구간 연결", value: "라우터 간에도 LAN", tone: "l2" },
        { label: "암기 ③", value: "라우터 = 게이트웨이", tone: "l3" },
      ],
    },
    {
      title: "④ MAC · Frame",
      body: "넷째, LAN(L2 Access) 구간 통신에서는 MAC 주소로 대상을 식별하고 데이터 단위는 프레임(Frame)이다. 앞뒤 개념이 맞물리므로 반복 복습이 필수다.",
      key: "인터넷 = 라우터 집합체 = ISP 집합체. L2(LAN)는 MAC 주소와 프레임(Frame)이다.",
      changed: [["+", "암기 ④: L2 = MAC 주소 · Frame"]],
      focus: ["pc", "gw", "frame"],
      entities: [
        ...s6Base,
        s6Frame,
        flow("l2-frm", [topOf(S6_PC, 0.15), topOf(S6_GW, 0.2)], "l2", "Frame (MAC → MAC)"),
      ],
      tiles: [
        { label: "L2 식별자", value: "MAC 주소", tone: "l2" },
        { label: "L2 단위", value: "프레임 (Frame)", tone: "l2" },
      ],
    },
  ],
};

// =========================================================================== 질의응답
type CacheMode = "off" | "on";
const QA_USER = host("user", [-2.0, 5.4], "사용자", { labelPos: "front" });
const QA_API = server("api", [1.4, 2.4], "프론트 · API", { tone: "l3", labelPos: "front" });
const QA_DB = db("db", [5.2, -1.0], "DB (디스크)", { labelPos: "front", sub: "2차 메모리" });
const QA_REDIS = db("redis", [4.6, 3.6], "Redis (RAM)", {
  tone: "l4",
  labelPos: "front",
  sub: "인메모리 캐시",
});

const QA_BC_SRC = host("bc-src", [-1.6, 5.2], "PC A", { labelPos: "front" });
const QA_BC_SW = sw("bc-sw", [1.8, 2.2], "L2 스위치");
const QA_BC_B = host("bc-b", [5.0, -0.8], "PC B", { labelPos: "front" });
const QA_BC_C = host("bc-c", [5.6, 3.2], "PC C", { labelPos: "front" });

const QA_EDR_PC = host("edr-pc", [-1.4, 5.2], "단말 PC", { labelPos: "front", sub: "EDR 에이전트" });
const QA_EDR_SRV = server("edr-srv", [2.0, 2.0], "EDR 서버", { tone: "l3", labelPos: "front" });
const QA_MDS = server("mds-srv", [5.4, -1.2], "연계 보안 (MDS?)", {
  tone: "l7",
  labelPos: "front",
  sub: "보충: MDR · XDR",
});

const sceneQa: SceneDef = {
  badge: "문답",
  controls: [
    {
      kind: "toggle",
      id: "cache",
      label: "DB 캐싱 적용 (Q1)",
      options: [
        { value: "off", label: "DB 직접 조회" },
        { value: "on", label: "Redis 캐싱 (RAM)" },
      ],
    },
  ],
  defaults: { cache: "on" },
  steps: ({ cache }) => {
    const cached = (cache as CacheMode) === "on";
    const dbSlow: Block = {
      ...QA_DB,
      emphasis: "alert",
      meter: { value: 92, max: 100, label: "디스크 I/O 92%", tone: "bad" },
    };
    const dbLight: Block = {
      ...QA_DB,
      meter: { value: 18, max: 100, label: "디스크 I/O 18%", tone: "l4" },
    };
    const redisHit: Block = {
      ...QA_REDIS,
      meter: { value: 85, max: 100, label: "캐시 적중 85%", tone: "l4" },
    };

    const q1Links: Entity[] = [
      cable("u-api", baseOf(QA_USER), baseOf(QA_API)),
      cable("api-db", baseOf(QA_API), baseOf(QA_DB)),
    ];

    return [
      {
        title: "Q1. 지연 원인",
        body: "모던 웹은 사용자 → 프론트·API 서버 → DB로 이어진다. API 응답 지연은 대부분 2차 메모리(디스크)를 쓰는 DB 입출력에서 생기므로 성능의 답은 DB에 있다.",
        changed: [["+", "API → DB 입출력 병목"]],
        focus: ["db", "api"],
        entities: [
          QA_USER,
          QA_API,
          dbSlow,
          ...q1Links,
          flow("q-req", [topOf(QA_USER, 0.15), topOf(QA_API, 0.15), topOf(QA_DB, 0.15)], "warn", "디스크 I/O 지연", {
            dur: 2.4,
          }),
        ],
        tiles: [
          { label: "주된 병목", value: "DB 입출력 (2차 메모리)", tone: "bad" },
          { label: "최적화 순서", value: "제거 → 튜닝 → 가속" },
        ],
      },
      {
        title: "Q1. 캐싱 해법",
        body: cached
          ? "자주 쓸 데이터를 예측해 미리 RAM에 올려 두는 것이 캐싱이다. Redis 같은 인메모리 DB가 디스크 앞단에서 빠르게 답해 지연을 줄인다."
          : "캐싱 없이 작은 요청이 매번 디스크 DB로 내려가면 입출력 효율이 급격히 떨어진다. 토글을 켜 Redis 캐싱 효과를 비교해 보자.",
        key: "성능의 답은 대부분 DB에 있다. 자주 쓸 데이터를 RAM(Redis)에 올리는 캐싱이 핵심이다.",
        changed: cached ? [["+", "Redis 인메모리 캐시 적중"], ["~", "DB I/O 92% → 18%"]] : [["~", "모든 요청이 디스크 DB로 직행"]],
        controls: ["cache"],
        focus: cached ? ["redis", "api"] : ["db", "api"],
        entities: cached
          ? [
              QA_USER,
              QA_API,
              dbLight,
              redisHit,
              ...q1Links,
              cable("api-rd", baseOf(QA_API), baseOf(QA_REDIS), { tone: "l4" }),
              flow("fast-hit", [topOf(QA_API, 0.15), topOf(QA_REDIS, 0.15)], "l4", "RAM 고속 응답", { dur: 1.1 }),
            ]
          : [
              QA_USER,
              QA_API,
              dbSlow,
              ...q1Links,
              flow("slow-db", [topOf(QA_API, 0.15), topOf(QA_DB, 0.15)], "bad", "디스크 직접 조회", { dur: 2.4 }),
            ],
        tiles: [
          { label: "응답 경로", value: cached ? "API → Redis (RAM)" : "API → DB (디스크)", tone: cached ? "l4" : "bad" },
          { label: "디스크 부하", value: cached ? "낮음 (18%)" : "포화 (92%)", tone: cached ? "l4" : "bad" },
        ],
      },
      {
        title: "Q2. 브로드캐스트",
        body: "지금 단계에서 브로드캐스트는 세 가지만 기억한다. 존재한다, LAN 전체로 퍼지는 원리다, 비효율적이다. 쓰는 이유(ARP·DHCP)는 IPv4와 라우터 뒤에 다룬다.",
        changed: [["+", "같은 LAN 전체로 전파 (비효율)"]],
        focus: ["bc-sw", "bc-b", "bc-c"],
        entities: [
          QA_BC_SRC,
          QA_BC_SW,
          QA_BC_B,
          QA_BC_C,
          cable("bc-1", baseOf(QA_BC_SRC), baseOf(QA_BC_SW), { tone: "l2" }),
          cable("bc-2", baseOf(QA_BC_SW), baseOf(QA_BC_B), { tone: "l2" }),
          cable("bc-3", baseOf(QA_BC_SW), baseOf(QA_BC_C), { tone: "l2" }),
          flow("bc-in", [topOf(QA_BC_SRC, 0.15), topOf(QA_BC_SW, 0.2)], "req", "브로드캐스트"),
          flow("bc-o1", [topOf(QA_BC_SW, 0.2), topOf(QA_BC_B, 0.15)], "warn", "전체 전달"),
          flow("bc-o2", [topOf(QA_BC_SW, 0.2), topOf(QA_BC_C, 0.15)], "warn", "전체 전달"),
        ],
        tiles: [
          { label: "핵심 3가지", value: "존재 · 원리 · 비효율", tone: "warn" },
          { label: "쓰임 (보충)", value: "ARP · DHCP (주소 모를 때)" },
        ],
      },
      {
        title: "Q3. EDR과 MDS",
        body: "EDR과 상호 보완하는 MDS는 이번 시간에 미해결로 남겼다. 강사는 EDR 수집 서버가 다른 보안 솔루션과 엮여 종합 분석하는 형태(보충: MDR·XDR)로 짐작했다.",
        changed: [["+", "EDR 서버 ↔ 연계 보안 솔루션 (추정)"]],
        focus: ["edr-srv", "mds-srv"],
        entities: [
          QA_EDR_PC,
          QA_EDR_SRV,
          QA_MDS,
          cable("edr-1", baseOf(QA_EDR_PC), baseOf(QA_EDR_SRV)),
          cable("edr-2", baseOf(QA_EDR_SRV), baseOf(QA_MDS), { style: "dashed", tone: "l7" }),
          flow("edr-log", [topOf(QA_EDR_PC, 0.15), topOf(QA_EDR_SRV, 0.15)], "req", "단말 로그"),
          flow("mds-cor", [topOf(QA_EDR_SRV, 0.15), topOf(QA_MDS, 0.15)], "l7", "종합 분석 (추정)"),
        ],
        tiles: [
          { label: "질문 상태", value: "미해결 (다음 시간 확인)", tone: "warn" },
          { label: "관련 용어 (보충)", value: "MDR · XDR", tone: "l7" },
        ],
      },
    ];
  },
};

export const routerDns: LessonScenes = {
  complete: true,
  sections: {
    "1": scene1,
    "2": scene2,
    "3": scene3,
    "4": scene4,
    "5": scene5,
    "6": scene6,
    qa: sceneQa,
  },
  fallback: scene4,
};
