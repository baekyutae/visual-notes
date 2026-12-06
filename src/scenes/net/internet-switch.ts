import type { Entity, LessonScenes, SceneDef, Tone } from "../types";
import {
  above,
  baseOf,
  box,
  cable,
  callout,
  cloud,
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

/** 1. 인터넷과 두 가지 관점 */
const s1: SceneDef = {
  badge: "개념",
  steps: () => {
    const old1 = box("o1", [0.8, 1.0, 0], [1.8, 1.2, 0.7], "neutral", "구 WAN A", { emphasis: "dim" });
    const old2 = box("o2", [0.8, 3.4, 0], [1.8, 1.2, 0.7], "neutral", "구 WAN B", { emphasis: "dim", labelPos: "front" });
    const inet = cloud("inet", [4.2, 2.0, 0], "Internet (TCP/IP)", { tone: "l3", labelPos: "front" });
    const users = host("u1", [0.8, 2.2, 0], "이용 주체", { sub: "사용자 PC", tone: "l7", labelPos: "front" });
    const infra = sw("inf", [4.4, 2.3, 0], "네트워크 그 자체", { sub: "전달 인프라", tone: "l2", labelPos: "front" });
    const srv = server("srv", [8.0, 2.0, 0], "이용 주체", { sub: "웹 서버", tone: "l7", labelPos: "front" });

    return [
      {
        title: "인터넷만 살아남다",
        body: "예전엔 WAN(광대역 네트워크) 프로토콜이 여럿 있었지만 모두 사라지고 인터넷만 살아남았다. 그래서 오늘날 네트워크 계층은 고민 없이 TCP/IP를 중심으로 다룬다.",
        changed: [["+", "구 WAN 프로토콜 도태 → Internet(TCP/IP) 단일화"]],
        focus: ["inet", "t-only"],
        tiles: [{ label: "WAN 표준", value: "Internet (TCP/IP)", tone: "l3" }],
        entities: [
          old1,
          old2,
          inet,
          cable("c1", baseOf(old1), baseOf(inet), { style: "bad" }),
          cable("c2", baseOf(old2), baseOf(inet), { style: "bad" }),
          tag("t-only", above(inet, 1.1), "유일하게 살아남은 WAN 프로토콜", "l3"),
        ],
      },
      {
        title: "두 관점을 분리",
        body: "네트워크를 볼 때는 '네트워크 그 자체(전달 인프라)'와 '네트워크를 이용하는 주체(단말)'를 떼어 생각해야 한다. 둘을 섞으면 장비 역할이 흐려진다.",
        key: "인터넷을 볼 때는 '네트워크 그 자체(인프라)'와 '이용 주체'를 철저히 구분한다",
        changed: [["+", "이용 주체(양 끝)와 네트워크 인프라(가운데) 분리"]],
        focus: ["u1", "inf", "srv", "f-tr"],
        tiles: [{ label: "관점 1", value: "네트워크 그 자체", tone: "l2" }, { label: "관점 2", value: "이용 주체", tone: "l7" }],
        entities: [
          plate("p-inf", [3.6, 1.2, 0], [3.8, 3.0], "l2", "네트워크 인프라"),
          users,
          infra,
          srv,
          cable("l1", baseOf(users), baseOf(infra)),
          cable("l2", baseOf(infra), baseOf(srv)),
          flow("f-tr", [topOf(users), topOf(infra), topOf(srv)], "req", "인프라 위 통신"),
        ],
      },
    ];
  },
};

/** 2. Host와 End-point */
const s2: SceneDef = {
  badge: "개념",
  steps: () => {
    const net = cloud("net", [4.0, 2.2, 0], "인터넷 인프라", { tone: "neutral", labelPos: "front" });
    const pc = host("pc", [0.6, 1.0, 0], "PC (Host)", { sub: "End-point" });
    const phone = host("ph", [0.6, 3.8, 0], "휴대폰 (단말기)", { sub: "End-point", labelPos: "front" });
    const api = server("api", [7.8, 2.1, 0], "API 서버", { sub: "End-point", tone: "l7", labelPos: "front" });
    const links: Entity[] = [
      cable("l1", baseOf(pc), baseOf(net)),
      cable("l2", baseOf(phone), baseOf(net)),
      cable("l3", baseOf(net), baseOf(api)),
    ];

    return [
      {
        title: "Host = 연결된 컴퓨터",
        body: "Host는 인터넷에 연결된 컴퓨터이며, 보통 네트워크를 이용하는 주체인 End-point(끝단 지점, 단말기)를 가리킨다. PC·휴대폰·API 서버 모두 끝단에 선다.",
        changed: [["+", "네트워크 양 끝단에 놓인 PC·휴대폰·API 서버"]],
        focus: ["pc", "ph", "api", "c-ep"],
        tiles: [{ label: "Host", value: "인터넷 연결 컴퓨터", tone: "l7" }, { label: "End-point", value: "끝단(단말기)", tone: "l4" }],
        entities: [
          net,
          pc,
          phone,
          api,
          ...links,
          callout("c-ep", topOf(api, 0), [6.2, 0.4, 2.7], "Spring의 '엔드포인트'도 같은 낱말", "l7"),
        ],
      },
      {
        title: "인프라가 아닌 이용자",
        body: "휴대폰과 PC는 네트워크 인프라 자체가 아니라 인프라에 붙어 서비스를 주고받는 이용 주체다. 패킷은 한 End-point에서 출발해 다른 End-point에서 끝난다.",
        key: "Host는 인터넷에 연결된 컴퓨터이며, 보통 인프라 끝단의 이용 주체(End-point)를 뜻한다",
        changed: [["+", "휴대폰(End-point) → 인프라 → API 서버(End-point) 통신"]],
        focus: ["ph", "api", "f-ep"],
        entities: [
          net,
          pc,
          phone,
          api,
          ...links,
          flow("f-ep", [topOf(phone), topOf(net), topOf(api)], "req", "End-point ↔ End-point"),
        ],
      },
    ];
  },
};

/** 3. 인터넷 = Host + Switch */
const s3: SceneDef = {
  badge: "개념",
  steps: () => {
    const h1 = host("h1", [0.6, 2.2, 0], "Host A", { sub: "이용 주체", labelPos: "front" });
    const s1b = sw("s1", [3.6, 1.3, 0], "스위치 1");
    const r1 = router("r1", [5.0, 3.6, 0], "라우터", { sub: "스위치 범주", labelPos: "front" });
    const s2b = sw("s2", [6.2, 1.3, 0], "스마트 스위치", { sub: "관리 CPU 내장", tone: "l4" });
    const h2 = server("h2", [8.8, 2.2, 0], "Host B", { sub: "이용 주체", tone: "l7", labelPos: "front" });
    const swZone = plate("p-sw", [3.0, 0.6, 0], [5.4, 4.4], "l2", "네트워크 그 자체 = 스위치 집합");

    const links: Entity[] = [
      cable("l1", baseOf(h1), baseOf(s1b)),
      cable("l2", baseOf(s1b), baseOf(s2b)),
      cable("l3", baseOf(s1b), baseOf(r1)),
      cable("l4", baseOf(r1), baseOf(s2b)),
      cable("l5", baseOf(s2b), baseOf(h2)),
    ];
    const base: Entity[] = [swZone, h1, s1b, r1, s2b, h2, ...links];

    return [
      {
        title: "인터넷 = Host + Switch",
        body: "네트워크 그 자체는 라우터를 포함한 스위치들의 집합체다. 따라서 인터넷 전체는 '스위치 집합(인프라)'과 'Host(이용 주체)'의 합으로 정리할 수 있다.",
        changed: [["+", "Host(양 끝) + Switch 집합(인프라) 공식"]],
        focus: ["h1", "s1", "r1", "s2", "h2", "f-fwd"],
        tiles: [{ label: "공식", value: "Internet = Host + Switch", tone: "l3" }],
        entities: [
          ...base,
          flow("f-fwd", [topOf(h1), topOf(s1b), topOf(s2b), topOf(h2)], "req", "스위치 집합 통과"),
        ],
      },
      {
        title: "스마트 스위치의 예외",
        body: "스위치의 본업은 길 찾기지만, 관리용 CPU를 넣은 스마트 스위치는 관리자가 SSH·웹으로 접속할 때 잠시 스스로 End-point처럼 동작하기도 한다.",
        key: "인터넷 = Host + Switch이며, 스마트 스위치는 관리 시 잠시 End-point 역할도 한다",
        changed: [["+", "관리 PC → 스마트 스위치 관리 접속(일시적 End-point)"]],
        focus: ["h1", "s2", "f-mgmt", "c-smart"],
        tiles: [{ label: "본업", value: "패킷 길 찾기", tone: "l2" }, { label: "예외", value: "관리 시 End-point", tone: "l4" }],
        entities: [
          ...base,
          flow("f-mgmt", [topOf(h1), topOf(s1b), topOf(s2b)], "warn", "관리 접속(SSH/Web)"),
          callout("c-smart", topOf(s2b, 0), [6.4, 0.2, 2.2], "관리 시 잠시 End-point로 동작", "l4"),
        ],
      },
    ];
  },
};

/** 4. End-point와 Switch에 속하는 것들 */
const s4: SceneDef = {
  badge: "비교",
  steps: () => {
    const epZone = plate("p-ep", [0.4, 0.8, 0], [3.8, 4.6], "l7", "End-point (이용 주체)");
    const swZone = plate("p-sw", [4.8, 0.8, 0], [5.2, 4.6], "l2", "Switch (네트워크 인프라)");

    const cli = host("cli", [0.9, 1.3, 0], "클라이언트", { sub: "Peer", tone: "l7" });
    const srv = server("srv", [0.9, 3.5, 0], "서버", { sub: "Peer", tone: "l7", labelPos: "front" });

    const rtr = router("rtr", [5.3, 1.3, 0], "라우터", { sub: "L3 라우팅" });
    const l2s = sw("l2s", [5.2, 3.7, 0], "L2·L3 스위치", { labelPos: "front" });
    const fw = box("fw", [8.0, 2.4, 0], [1.7, 1.7, 1.3], "bad", "방화벽·VPN", {
      icon: "firewall",
      sub: "보안 게이트웨이",
      labelPos: "front",
    });

    const base: Entity[] = [epZone, swZone, cli, srv, rtr, l2s, fw];

    return [
      {
        title: "End-point: Cli·Srv·Peer",
        body: "클라이언트와 서버는 모두 네트워크의 이용 주체(End-point)다. 요청·응답 역할을 떼고 대등한 통신 주체로 부를 때는 Peer라고 한다.",
        changed: [["+", "클라이언트·서버·Peer를 End-point 구역에 배치"]],
        focus: ["cli", "srv", "c-peer"],
        tiles: [{ label: "End-point", value: "Client · Server · Peer", tone: "l7" }],
        entities: [
          ...base,
          cable("l-p", baseOf(cli), baseOf(srv), { style: "dashed", tone: "l7" }),
          callout("c-peer", [2.7, 2.6, 0.5], [1.0, 5.5, 0.6], "대등한 통신 주체 = Peer", "l7"),
        ],
      },
      {
        title: "Switch: 라우터·보안장비",
        body: "라우터, L2·L3 스위치뿐 아니라 방화벽과 VPN 게이트웨이 같은 보안 게이트웨이도 트래픽을 받아 경로를 결정하므로 모두 Switch 범주에 속한다.",
        key: "클라이언트·서버·Peer는 End-point, 라우터·L2/L3 스위치·방화벽/VPN은 Switch 범주다",
        changed: [["+", "라우터·L2/L3 스위치·방화벽/VPN을 Switch 범주로 강조"]],
        focus: ["rtr", "l2s", "fw", "c-sec"],
        tiles: [{ label: "Switch 범주", value: "라우터·스위치·방화벽", tone: "l2" }],
        entities: [
          ...base,
          callout("c-sec", topOf(fw, 0), [6.8, 0.4, 2.2], "방화벽·VPN도 스위치 범주!", "bad"),
        ],
      },
    ];
  },
};

/** 5. 스위치가 하는 일: 인터페이스 선택 (인터랙티브 #1) */
const s5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "outPort",
      label: "선택된 출력 인터페이스",
      options: [
        { value: "nic1", label: "NIC 1 (저비용 직행)" },
        { value: "nic2", label: "NIC 2 (우회 경로)" },
        { value: "nic3", label: "NIC 3 (내부 서버)" },
      ],
    },
  ],
  defaults: { outPort: "nic1" },
  steps: (p) => {
    const out = String(p.outPort ?? "nic1");
    const nic0 = box("nic0", [0.6, 2.3, 0], [1.5, 1.4, 0.8], "req", "NIC 0 (수신)", { icon: "nic", labelPos: "front" });
    const core = sw("core", [3.6, 2.3, 0], "스위칭 엔진", { sub: "근거 + 비용 판단", tone: "l3", labelPos: "front" });

    const nic1 = box("nic1", [7.6, 0.6, 0], [1.7, 1.2, 0.8], out === "nic1" ? "res" : "l2", "NIC 1", {
      icon: "nic",
      sub: "비용 10 (최적)",
      emphasis: out === "nic1" ? "normal" : "dim",
    });
    const nic2 = box("nic2", [7.6, 2.4, 0], [1.7, 1.2, 0.8], out === "nic2" ? "warn" : "l2", "NIC 2", {
      icon: "nic",
      sub: "비용 50 (우회)",
      emphasis: out === "nic2" ? "normal" : "dim",
    });
    const nic3 = box("nic3", [7.6, 4.2, 0], [1.7, 1.2, 0.8], out === "nic3" ? "l7" : "l2", "NIC 3", {
      icon: "nic",
      sub: "내부 서버망",
      emphasis: out === "nic3" ? "normal" : "dim",
      labelPos: "front",
    });

    const targetMap = { nic1, nic2, nic3 } as const;
    const chosen = targetMap[out as keyof typeof targetMap] ?? nic1;

    const tbl = shelf(
      "tbl",
      [2.6, 4.7, 0],
      [
        { text: "NIC 1 (10)", tone: out === "nic1" ? "res" : "paper" },
        { text: "NIC 2 (50)", tone: out === "nic2" ? "warn" : "paper" },
        { text: "NIC 3 (내부)", tone: out === "nic3" ? "l7" : "paper" },
      ],
      { label: "스위칭 판단 테이블 (근거·비용)" },
    );

    const links: Entity[] = [
      cable("l0", baseOf(nic0), baseOf(core)),
      cable("l1", baseOf(core), baseOf(nic1), { tone: out === "nic1" ? "res" : "neutral" }),
      cable("l2", baseOf(core), baseOf(nic2), { tone: out === "nic2" ? "warn" : "neutral" }),
      cable("l3", baseOf(core), baseOf(nic3), { tone: out === "nic3" ? "l7" : "neutral" }),
    ];

    return [
      {
        title: "0번 NIC로 수신",
        body: "4포트 LAN 카드가 꽂힌 장비에는 NIC 0~3번 인터페이스가 생긴다. 0번 NIC로 단위 데이터가 들어오면 스위칭 프로그램이 어디로 내보낼지 판단을 시작한다.",
        changed: [["+", "NIC 0 수신 → 스위칭 엔진 도착"]],
        focus: ["nic0", "core", "f-in"],
        tiles: [{ label: "수신 포트", value: "NIC 0", tone: "req" }, { label: "후보 포트", value: "NIC 1 ~ 3", tone: "l2" }],
        entities: [nic0, core, nic1, nic2, nic3, ...links, flow("f-in", [topOf(nic0), topOf(core)], "req", "데이터 수신")],
      },
      {
        title: "최적 인터페이스 선택",
        body:
          out === "nic1"
            ? "스위칭 엔진이 목적지 근거 정보와 경로 비용(10)을 함께 따져 가장 적절한 NIC 1번으로 내보낸다. 이것이 스위치가 하는 일의 전부다."
            : out === "nic2"
              ? "직행 경로에 장애가 있거나 정책이 바뀌면 비용(50)이 더 드는 우회 경로 NIC 2번을 선택해 전달한다. 적절성 판단에는 비용도 포함된다."
              : "목적지가 내부 서버 대역이면 내부망과 연결된 NIC 3번 인터페이스를 골라 포워딩한다. 판단 근거의 계층에 따라 L2~L7 스위치로 나뉜다.",
        key: "스위치가 하는 일은 받은 데이터를 근거와 비용에 따라 가장 적절한 인터페이스로 고르는 것이다",
        changed: [["~", `출력 인터페이스 → ${chosen.label} 선택`]],
        focus: ["nic0", "core", chosen.id, "tbl", "f-sel"],
        controls: ["outPort"],
        tiles: [
          { label: "선택 출력", value: chosen.label ?? "NIC 1", tone: chosen.tone },
          { label: "판단 기준", value: "근거 + 비용", tone: "l3" },
        ],
        entities: [
          nic0,
          core,
          nic1,
          nic2,
          nic3,
          tbl,
          ...links,
          flow("f-sel", [topOf(nic0), topOf(core), topOf(chosen)], chosen.tone, `${chosen.label}로 전달`),
        ],
      },
    ];
  },
};

/** 6. 인터페이스가 여러 개인 경우 */
const s6: SceneDef = {
  badge: "개념",
  steps: () => {
    const laptop = host("lap", [1.6, 2.2, 0], "노트북", { sub: "NIC 2개 보유", tone: "l7", labelPos: "front" });
    const wifi = box("wifi", [4.6, 1.0, 0], [1.6, 1.2, 0.7], "l4", "wlan0 (Wi-Fi)", { icon: "nic", sub: "무선 NIC" });
    const eth = box("eth", [4.6, 3.6, 0], [1.6, 1.2, 0.7], "l2", "eth0 (USB LAN)", { icon: "nic", sub: "유선 NIC", labelPos: "front" });
    const ap = sw("ap", [8.0, 1.0, 0], "무선 AP", { tone: "l4" });
    const lsw = sw("lsw", [8.0, 3.6, 0], "유선 스위치", { tone: "l2", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(laptop), baseOf(wifi), { style: "dashed", tone: "l4" }),
      cable("l2", baseOf(wifi), baseOf(ap), { style: "dashed", tone: "l4" }),
      cable("l3", baseOf(laptop), baseOf(eth), { tone: "l2" }),
      cable("l4", baseOf(eth), baseOf(lsw), { tone: "l2" }),
    ];

    return [
      {
        title: "NIC 1개 = 점 1개",
        body: "NIC(LAN 카드) 하나가 곧 인터페이스 하나다. 네트워크 구성도에서는 장치 네모에서 선이 나가는 점(포트) 하나로 인터페이스 하나를 표시한다.",
        changed: [["+", "노트북에 무선(wlan0)·유선(eth0) 두 NIC 배치"]],
        focus: ["lap", "wifi", "eth", "c-dot"],
        tiles: [{ label: "1:1 대응", value: "NIC 1개 = 인터페이스 1개", tone: "l2" }],
        entities: [
          laptop,
          wifi,
          eth,
          ap,
          lsw,
          ...links,
          callout("c-dot", topOf(eth, 0), [1.4, 4.9, 1.0], "구성도에서 선이 나가는 점 = NIC", "l2"),
        ],
      },
      {
        title: "유·무선 동시 연결",
        body: "노트북은 기본 Wi-Fi(AP 연결)에 USB 유선 LAN 카드를 꽂아 인터페이스 두 개를 동시에 갖는 일이 흔하다. 두 경로가 각각 별도 인터페이스로 동작한다.",
        key: "NIC 하나가 인터페이스 하나이며, 한 기기도 유선·무선 등 여러 인터페이스를 가질 수 있다",
        changed: [["+", "무선 AP와 유선 스위치로 동시에 뻗은 두 경로"]],
        focus: ["lap", "wifi", "ap", "eth", "lsw", "f-w", "f-e"],
        entities: [
          laptop,
          wifi,
          eth,
          ap,
          lsw,
          ...links,
          flow("f-w", [topOf(laptop), topOf(wifi), topOf(ap)], "l4", "무선 경로"),
          flow("f-e", [topOf(laptop), topOf(eth), topOf(lsw)], "l2", "유선 경로"),
        ],
      },
    ];
  },
};

/** 7. 도로망 비유와 네트워크 경로 */
const s7: SceneDef = {
  badge: "과정",
  steps: () => {
    const src = host("src", [0.4, 2.3, 0], "출발지 (PC)", { sub: "End-point", labelPos: "front" });
    const xA = router("xA", [3.0, 2.3, 0], "교차로 A", { sub: "스위치 A", labelPos: "front" });
    const xB = router("xB", [5.6, 1.0, 0], "교차로 B", { sub: "스위치 B" });
    const xC = router("xC", [5.6, 3.8, 0], "교차로 C", { sub: "우회로", tone: "neutral", labelPos: "front" });
    const dst = server("dst", [8.4, 2.2, 0], "목적지 (서버)", { sub: "End-point", tone: "l7", labelPos: "front" });

    const signA = shelf("sigA", [1.8, 4.7, 0], [{ text: "서버→B", tone: "res" }, { text: "우회→C", tone: "paper" }], { label: "이정표 = 라우팅 테이블" });
    const links: Entity[] = [
      cable("l1", baseOf(src), baseOf(xA)),
      cable("l2", baseOf(xA), baseOf(xB), { tone: "res" }),
      cable("l3", baseOf(xA), baseOf(xC), { style: "dashed" }),
      cable("l4", baseOf(xB), baseOf(dst), { tone: "res" }),
      cable("l5", baseOf(xC), baseOf(dst), { style: "dashed" }),
    ];
    const base: Entity[] = [src, xA, xB, xC, dst, ...links];

    return [
      {
        title: "도로망 ↔ 네트워크",
        body: "자동차는 패킷, 도로는 네트워크, 교차로는 스위치, 교차로에 붙은 도로 수는 인터페이스 수에 대응한다. 사거리라면 인터페이스가 4개인 스위치다.",
        changed: [["+", "출발지 → 교차로(스위치) A·B·C → 목적지 도로망"]],
        focus: ["src", "xA", "xB", "dst", "c-map"],
        tiles: [{ label: "자동차", value: "패킷", tone: "req" }, { label: "교차로", value: "스위치", tone: "l3" }],
        entities: [
          ...base,
          callout("c-map", topOf(xA, 0), [1.8, 0.3, 1.8], "교차로 = 스위치 / 도로 수 = 인터페이스 수", "l3"),
        ],
      },
      {
        title: "이정표 보고 선택",
        body: "패킷이 교차로 A에 도착하면 스위치는 이정표(라우팅 테이블)를 확인해 목적지 서버로 가는 최적 도로(교차로 B 방향)를 선택한다.",
        changed: [["+", "교차로 A의 이정표(라우팅 테이블) 참조"]],
        focus: ["xA", "xB", "sigA", "f-ab"],
        tiles: [{ label: "이정표", value: "라우팅 테이블", tone: "res" }],
        entities: [
          ...base,
          signA,
          flow("f-ab", [topOf(src), topOf(xA), topOf(xB)], "req", "이정표 확인 → B 선택"),
        ],
      },
      {
        title: "연속 선택 = 경로",
        body: "교차로마다 이정표를 보고 길을 고른 선택들이 끝까지 이어져 지나온 길 전체가 바로 네트워크 경로(Network Path)다.",
        key: "교차로(스위치)마다 이정표(라우팅 테이블)로 길을 고른 연속이 네트워크 경로다",
        changed: [["+", "출발지 → A → B → 목적지 전체 네트워크 경로 완성"]],
        focus: ["src", "xA", "xB", "dst", "f-path"],
        tiles: [{ label: "지나온 길 전체", value: "Network Path", tone: "l7" }],
        entities: [
          ...base,
          signA,
          flow("f-path", [topOf(src), topOf(xA), topOf(xB), topOf(dst)], "res", "네트워크 경로 (Path)", { dur: 2.2 }),
        ],
      },
    ];
  },
};

/** 8. 스위칭 근거 정보와 L2~L7 스위치 (인터랙티브 #2) */
const s8: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "swLayer",
      label: "스위치 등급",
      options: [
        { value: "l2", label: "L2 스위치" },
        { value: "l3", label: "L3 스위치" },
        { value: "l4", label: "L4 스위치" },
        { value: "l7", label: "L7 스위치" },
      ],
    },
  ],
  defaults: { swLayer: "l4" },
  steps: (p) => {
    const lv = String(p.swLayer ?? "l4") as "l2" | "l3" | "l4" | "l7";
    const order = ["l2", "l3", "l4", "l7"] as const;
    const rank = order.indexOf(lv);

    const meta: Record<typeof lv, { basis: string; table: string; tone: Tone; desc: string }> = {
      l2: { basis: "MAC 주소 (2계층)", table: "MAC 주소 테이블", tone: "l2", desc: "L2 스위치는 프레임의 MAC 주소만 보고 MAC 테이블로 포트를 고른다." },
      l3: { basis: "IP 주소 (3계층)", table: "라우팅 테이블 (IP)", tone: "l3", desc: "L3 스위치는 IP 주소와 라우팅 테이블을 보며, L2 스위칭 기능도 함께 포함한다." },
      l4: { basis: "TCP/UDP 포트 번호", table: "세션·포트 테이블", tone: "l4", desc: "L4 스위치는 포트 번호로 로드밸런싱하며, 하위 L2·L3 기능을 모두 포함한다." },
      l7: { basis: "HTTP URL·헤더", table: "응용 규칙 테이블", tone: "l7", desc: "L7 스위치는 HTTP 내용까지 검사해 분기하며, 하위 L2·L3·L4 기능을 모두 품는다." },
    };
    const info = meta[lv];

    const layers: { id: typeof lv; label: string; sub: string; tone: Tone }[] = [
      { id: "l2", label: "L2 · MAC 주소", sub: "MAC 테이블", tone: "l2" },
      { id: "l3", label: "L3 · IP 주소", sub: "라우팅 테이블", tone: "l3" },
      { id: "l4", label: "L4 · Port 번호", sub: "TCP/UDP", tone: "l4" },
      { id: "l7", label: "L7 · HTTP 정보", sub: "URL·헤더", tone: "l7" },
    ];

    const stack = layers.map((it, idx) =>
      box(it.id, [1.6, 1.8, idx * 1.05], [3.2, 2.2, 0.72], idx <= rank ? it.tone : "neutral", it.label, {
        sub: it.sub,
        emphasis: idx <= rank ? "normal" : "dim",
        labelPos: idx === 0 ? "front" : "top",
      }),
    );

    const notes = layers.map((it, idx) => {
      const z = idx * 1.05 + 0.36;
      const zNote = z + (idx - 1.5) * 0.38;
      return callout(
        `n-${it.id}`,
        [4.8, 2.9, z],
        [6.3, 2.2, zNote],
        idx === rank ? `★ ${lv.toUpperCase()} 기준 근거` : idx < rank ? "하위 기능 포함" : "미지원 (상위)",
        idx <= rank ? it.tone : "neutral",
      );
    });

    const tbl = shelf(
      "db",
      [1.4, 4.8, 0],
      layers.map((it, idx) => ({
        text: idx <= rank ? it.id.toUpperCase() : "—",
        tone: idx <= rank ? it.tone : "paper",
      })),
      { label: `${lv.toUpperCase()} 스위치 내부 참조 테이블 (${info.table})` },
    );

    return [
      {
        title: "근거 계층 = 스위치 이름",
        body: "스위치가 인터페이스를 고를 때 참고하는 근거 정보가 OSI 몇 계층에 속하는지가 곧 L2~L7 스위치의 이름이다. 근거 정보는 스위치 내부의 작은 테이블(DB)에 저장된다.",
        changed: [["+", "L2(MAC) · L3(IP) · L4(Port) · L7(HTTP) 근거 스택"]],
        focus: ["l2", "l3", "l4", "l7", "db"],
        controls: ["swLayer"],
        tiles: [{ label: "근거 정보", value: info.basis, tone: info.tone }, { label: "참조 테이블", value: info.table, tone: info.tone }],
        entities: [...stack, tbl],
      },
      {
        title: "상위는 하위를 포함",
        body: `${info.desc} 스위치 등급 버튼을 바꿔 하위 계층이 누적 포함되는 구조를 확인해 보자.`,
        key: "스위치 등급은 참조하는 근거 계층으로 정해지며, 상위 스위치는 하위 계층 기능을 모두 포함한다",
        changed: [["~", `${lv.toUpperCase()} 선택: ${order.slice(0, rank + 1).map((v) => v.toUpperCase()).join("+")} 기능 활성`]],
        focus: [...order.slice(0, rank + 1), ...order.slice(0, rank + 1).map((v) => `n-${v}`), "db"],
        controls: ["swLayer"],
        tiles: [
          { label: "선택 등급", value: `${lv.toUpperCase()} 스위치`, tone: info.tone },
          { label: "포함 기능", value: order.slice(0, rank + 1).map((v) => v.toUpperCase()).join(" + "), tone: info.tone },
        ],
        entities: [...stack, ...notes, tbl],
      },
    ];
  },
};

/** 9. 스위치 가격과 공유기 */
const s9: SceneDef = {
  badge: "비교",
  steps: () => {
    const b2 = box("b2", [0.6, 2.2, 0], [1.6, 1.5, 0.7], "l2", "L2", { sub: "10만 원대", meter: { value: 1, max: 10, label: "10만", tone: "l2" }, labelPos: "front" });
    const b3 = box("b3", [2.9, 2.2, 0], [1.6, 1.5, 1.2], "l3", "L3", { sub: "100만 원대", meter: { value: 3, max: 10, label: "100만", tone: "l3" }, labelPos: "front" });
    const b4 = box("b4", [5.2, 2.2, 0], [1.6, 1.5, 1.8], "l4", "L4", { sub: "1,000만 원대", meter: { value: 6, max: 10, label: "1,000만", tone: "l4" }, labelPos: "front" });
    const b7 = box("b7", [7.5, 2.2, 0], [1.6, 1.5, 2.5], "l7", "L7", { sub: "억 단위", meter: { value: 10, max: 10, label: "억대", tone: "l7" }, labelPos: "front" });

    const home = router("home", [4.0, 2.2, 0], "가정용 공유기", {
      sub: "몇만 원 · L3~L7 기능",
      tone: "res",
      meter: { value: 2, max: 10, label: "성능↓ 가격↓", tone: "res" },
      labelPos: "front",
    });

    return [
      {
        title: "계층↑ 가격 급상승",
        body: "상위 계층 기능을 고속으로 처리할수록 하드웨어 부담이 커져 가격이 10만 원대(L2)에서 억 단위(L7)까지 급상승한다. 물론 구성에 따라 시세는 달라진다.",
        changed: [["+", "L2 → L3 → L4 → L7 가격대 비교 막대"]],
        focus: ["b2", "b3", "b4", "b7"],
        tiles: [{ label: "L2 → L7", value: "10만 → 억 단위", tone: "l7" }],
        entities: [b2, b3, b4, b7],
      },
      {
        title: "공유기 = 가성비 스위치",
        body: "가정용 공유기는 L3·L4 심지어 L7에 가까운 기능까지 모두 넣되 하드웨어 처리 성능을 낮춰 몇만 원대로 만든 스위치다. 네트워크 공부의 훌륭한 기준점이 된다.",
        key: "계층이 높을수록 비싸지지만, 공유기는 기능을 다 넣고 성능을 낮춘 가정용 스위치다",
        changed: [["+", "기능↑·성능↓·가격↓ 가정용 공유기 구조 대비"]],
        focus: ["home", "c-f", "c-p"],
        tiles: [{ label: "기능", value: "L3~L7급 다수", tone: "l7" }, { label: "가격", value: "몇만 원대", tone: "res" }],
        entities: [
          home,
          callout("c-f", topOf(home, 0), [1.0, 0.8, 2.1], "라우팅·NAT·방화벽·포트포워딩 탑재", "l7"),
          callout("c-p", [5.6, 3.0, 0.4], [6.6, 2.2, 1.6], "H/W 성능을 가정 수준으로 낮춰 저렴", "res"),
        ],
      },
    ];
  },
};

/** qa. 질의응답 */
const sQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const uZone = plate("pu", [0.4, 0.8, 2.2], [8.8, 3.4], "l7", "User 스레드");
    const kZone = plate("pk", [0.4, 0.8, 0.0], [8.8, 3.4], "l3", "Kernel 스레드 & H/W");

    const ut1 = proc("ut1", [1.4, 1.8, 2.3], "유저 스레드", { sub: "1:1 네이티브" });
    const kt1 = box("kt1", [1.2, 1.7, 0.2], [1.6, 1.4, 0.8], "l3", "커널 스레드", { labelPos: "front" });

    const vt1 = proc("vt1", [4.4, 1.2, 2.3], "가상 T1", { tone: "l4" });
    const vt2 = proc("vt2", [4.4, 2.7, 2.3], "가상 T2", { tone: "l4" });
    const kt2 = box("kt2", [4.4, 1.8, 0.2], [1.6, 1.4, 0.8], "l3", "커널 스레드", { sub: "N:1 매핑", labelPos: "front" });

    const hw = box("hw", [7.2, 1.8, 0.2], [1.6, 1.4, 0.9], "l2", "전용 H/W", { icon: "nic", sub: "별도 오프로드", labelPos: "front" });

    return [
      {
        title: "네이티브 vs 가상 스레드",
        body: "비동기 I/O는 대개 미리 준비된 OS 커널 스레드가 처리한다. 유저 스레드와 커널 스레드가 1:1이면 네이티브 스레드, 여러 유저 스레드를 하나에 얹으면 가상 스레드다.",
        changed: [["+", "1:1 네이티브 스레드와 N:1 가상 스레드 대비"]],
        focus: ["ut1", "kt1", "vt1", "vt2", "kt2"],
        tiles: [{ label: "1:1 매핑", value: "네이티브 스레드", tone: "l7" }, { label: "N:1 매핑", value: "가상 스레드", tone: "l4" }],
        entities: [
          uZone,
          kZone,
          ut1,
          kt1,
          vt1,
          vt2,
          kt2,
          hw,
          cable("c1", baseOf(ut1), topOf(kt1, 0)),
          cable("c2", baseOf(vt1), topOf(kt2, 0), { style: "dashed", tone: "l4" }),
          cable("c3", baseOf(vt2), topOf(kt2, 0), { style: "dashed", tone: "l4" }),
        ],
      },
      {
        title: "H/W 오프로드와 I/O",
        body: "고성능 장치는 OS 스레드 대신 하드웨어 자체가 입출력을 따로 처리해 CPU 부담을 덜기도 한다. 결국 작업 특성에 맞춰 동기·비동기와 스레드 모델을 고르는 것이 핵심이다.",
        key: "비동기 I/O는 커널 스레드 풀이나 전용 H/W가 처리하며, 1:1은 네이티브·N:1은 가상 스레드다",
        changed: [["+", "커널 → 전용 H/W 오프로드 흐름 강조"]],
        focus: ["kt2", "hw", "f-hw"],
        entities: [
          uZone,
          kZone,
          ut1,
          kt1,
          vt1,
          vt2,
          kt2,
          hw,
          cable("c1", baseOf(ut1), topOf(kt1, 0)),
          cable("c2", baseOf(vt1), topOf(kt2, 0), { style: "dashed", tone: "l4" }),
          cable("c3", baseOf(vt2), topOf(kt2, 0), { style: "dashed", tone: "l4" }),
          cable("c4", baseOf(kt2), baseOf(hw)),
          flow("f-hw", [topOf(kt2), topOf(hw)], "res", "H/W 직접 처리"),
        ],
      },
    ];
  },
};

export const internetSwitch: LessonScenes = {
  complete: true,
  sections: {
    "1": s1,
    "2": s2,
    "3": s3,
    "4": s4,
    "5": s5,
    "6": s6,
    "7": s7,
    "8": s8,
    "9": s9,
    "qa": sQa,
  },
  fallback: s5,
};
