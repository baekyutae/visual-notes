// 13강 외 레슨의 레슨 단위 장면. 절마다 장면을 나누기 전까지는 레슨 전체를 대표하는 장면 하나를 쓴다.
import type { LessonScenes, P3, SceneDef, Tone } from "../types";
import {
  attacker, baseOf, box, cable, cloud, flow, host, plate, proc, router, server, shelf, sock, states, sw, tag, topOf,
} from "../kit";

const one = (def: SceneDef): LessonScenes => ({ sections: {}, fallback: def });
const up = (p: P3, dz: number): P3 => [p[0], p[1], p[2] + dz];

// 01 기초 — 컴퓨터의 3층 구조와 소켓
const basics = one({
  badge: "개념",
  build: () => {
    const hw = box("hw", [0.6, 0.6, 0], [4.4, 3.2, 0.45], "neutral");
    const kernel = box("kernel", [0.6, 0.6, 1.1], [4.4, 3.2, 0.45], "l3");
    const user = box("user", [0.6, 0.6, 2.2], [4.4, 3.2, 0.3], "l7");
    const p = proc("proc", [1.0, 1.1, 2.5], "프로세스");
    const s = sock("sock", [2.7, 1.15, 2.5]);
    return {
      caption:
        "컴퓨터는 User, Kernel, H/W의 3층 구조다. 프로세스는 장치를 직접 만지지 않고 파일 인터페이스로만 다루며, 프로토콜 스택을 추상화한 파일이 소켓이다.",
      entities: [
        hw, kernel, user, p, s,
        tag("user-label", [6.6, -0.6, 3.3], "User 모드 · 프로세스", "l7", { size: "sm" }),
        tag("sock-label", [6.6, -0.6, 2.4], "소켓 = 프로토콜 파일", "l4", { size: "sm" }),
        tag("kernel-label", [6.6, -0.6, 1.4], "Kernel · TCP/IP · 버퍼", "l3", { size: "sm" }),
        tag("hw-label", [6.6, -0.6, 0.3], "H/W · NIC", "neutral", { size: "sm" }),
        flow("w", [topOf(p, 0.1), topOf(s, 0.1), [3.1, 1.6, 1.8], [3.1, 1.6, 0.7], [5, 2.2, 0.2], [7, 2.4, 0.2]], "req", "write()", { cycle: 3.4, window: [0, 0.75] }),
      ],
      tiles: [
        { label: "인터페이스", value: "파일", tone: "l7" },
        { label: "소켓", value: "프로토콜을 추상화한 파일", tone: "l4" },
      ],
    };
  },
});

// 인터넷과 스위치
const internetSwitch = one({
  badge: "개념",
  build: () => {
    const s = sw("sw", [3.0, 3.4], "스위치");
    const hs = [
      host("h1", [0.4, 1.4], "Host A", { size: [1.2, 1.2, 0.9] }),
      host("h2", [0.6, 6.2], "Host B", { size: [1.2, 1.2, 0.9] }),
      host("h3", [6.0, 0.6], "Host C", { size: [1.2, 1.2, 0.9] }),
      host("h4", [6.4, 5.4], "Host D", { size: [1.2, 1.2, 0.9] }),
    ];
    const sTop = topOf(s, 0.2);
    return {
      caption:
        "인터넷은 이용 주체인 Host와 인프라인 Switch의 합이다. 스위치는 받은 데이터를 어느 인터페이스로 내보낼지 고르고, 그 근거 정보의 계층에 따라 L2~L7 스위치로 나뉜다.",
      entities: [
        s, ...hs,
        ...hs.map((h) => cable(`c-${h.id}`, baseOf(h), baseOf(s))),
        flow("f", [topOf(hs[0], 0.2), sTop, topOf(hs[3], 0.2)], "req", "데이터", { cycle: 3 }),
        tag("pick", up(sTop, 2.3), "어느 포트로? → D 쪽", "l2"),
      ],
      tiles: [
        { label: "인터넷", value: "Host + Switch" },
        { label: "스위치의 일", value: "인터페이스 선택", tone: "l2" },
      ],
    };
  },
});

// L2
const l2 = one({
  badge: "개념",
  build: () => {
    const s = sw("sw", [3.0, 3.0], "L2 스위치");
    const a = host("a", [0.4, 5.6], "PC A · MAC aa:01", { labelPos: "front" });
    const b = host("b", [5.6, 0.4], "PC B · MAC bb:02", { labelPos: "front" });
    const table = shelf("mac", [4.2, 5.0, 0], [
      { tone: "l2", text: "aa:01→1" }, { tone: "l2", text: "bb:02→2" }, { tone: "paper" },
    ], { cell: 1.1, label: "MAC 테이블" });
    return {
      caption:
        "L2 스위치는 프레임의 목적지 MAC 주소를 근거로 내보낼 포트를 고른다. 출발지 MAC을 보고 MAC 테이블을 채우므로, 출발지 MAC을 속이면 테이블이 오염된다.",
      entities: [
        s, a, b, table,
        cable("a-s", baseOf(a), baseOf(s)), cable("s-b", baseOf(s), baseOf(b)),
        flow("f", [topOf(a, 0.2), topOf(s, 0.2), topOf(b, 0.2)], "l2", "Frame → bb:02", { cycle: 3 }),
      ],
      tiles: [
        { label: "데이터 단위", value: "Frame", tone: "l2" },
        { label: "스위칭 근거", value: "목적지 MAC" },
      ],
    };
  },
});

// LAN, WAN, Broadcast
const lanWan = one({
  badge: "개념",
  build: () => {
    const s = sw("sw", [1.3, 4.25], "스위치");
    const r = router("gw", [3.88, 1.82], "라우터 (경계)");
    const net = cloud("wan", [5.75, -0.85], "WAN");
    const hs = [
      host("h1", [-1.55, 5.45], "A", { size: [1.1, 1.1, 0.8] }),
      host("h2", [1.7, 7.9], "B", { size: [1.1, 1.1, 0.8] }),
      host("h3", [-0.37, 2.13], "C", { size: [1.1, 1.1, 0.8] }),
    ];
    const sTop = topOf(s, 0.2);
    return {
      caption:
        "LAN과 WAN의 경계는 라우터다. 모두에게 보내는 브로드캐스트(ff:ff:ff:ff:ff:ff)는 같은 LAN의 모든 호스트에 닿고 라우터를 넘지 않는다. 브로드캐스트가 닿는 범위가 곧 LAN이다.",
      entities: [
        plate("lan", [-2.0, 1.4], [7.6, 7.9], "l2", "LAN (브로드캐스트 도메인)"),
        s, r, net, ...hs,
        ...hs.map((h) => cable(`c-${h.id}`, baseOf(h), baseOf(s))),
        cable("s-r", baseOf(s), baseOf(r)), cable("r-w", baseOf(r), baseOf(net)),
        flow("b0", [topOf(hs[0], 0.2), sTop], "l2", "Broadcast", { cycle: 3.2, window: [0, 0.4] }),
        flow("b1", [sTop, topOf(hs[1], 0.2)], "l2", undefined, { cycle: 3.2, window: [0.4, 0.75], shape: "dot" }),
        flow("b2", [sTop, topOf(hs[2], 0.2)], "l2", undefined, { cycle: 3.2, window: [0.4, 0.75], shape: "dot" }),
        flow("b3", [sTop, topOf(r, 0.2)], "l2", undefined, { cycle: 3.2, window: [0.4, 0.75], shape: "dot" }),
        tag("stop", [5.3, 3.9, 0], "라우터는 넘기지 않음", "bad", { size: "sm" }),
      ],
      tiles: [
        { label: "LAN의 경계", value: "라우터", tone: "l3" },
        { label: "Broadcast MAC", value: "ff:ff:ff:ff:ff:ff", tone: "l2" },
      ],
    };
  },
});

// Router + DNS
const routerDns = one({
  badge: "개념",
  build: () => {
    const pc = host("pc", [0.2, 5.6], "내 PC", { labelPos: "front" });
    const r1 = router("r1", [2.6, 4.0], "ISP 라우터");
    const r2 = router("r2", [5.0, 2.2], "ISP 라우터");
    const web = server("web", [7.6, 0.4], "웹 서버", { labelPos: "front" });
    const dns = server("dns", [1.2, 1.0], "DNS", { tone: "l7", size: [1.2, 1.2, 1.5] });
    return {
      caption:
        "인터넷은 라우터의 집합, 곧 ISP의 집합이다. 웹을 쓰려면 먼저 DNS에 도메인 이름의 IP를 묻고, 그 IP로 라우터들을 거쳐 서버에 간다.",
      entities: [
        pc, r1, r2, web, dns,
        cable("pc-r1", baseOf(pc), baseOf(r1)), cable("r1-r2", baseOf(r1), baseOf(r2)), cable("r2-web", baseOf(r2), baseOf(web)),
        cable("r1-dns", baseOf(r1), baseOf(dns), { style: "dashed" }),
        flow("q", [topOf(pc, 0.2), topOf(r1, 0.2), topOf(dns, 0.2)], "l7", "naver.com?", { cycle: 5, window: [0, 0.22] }),
        flow("a", [topOf(dns, 0.2), topOf(r1, 0.2), topOf(pc, 0.2)], "res", "223.130.x.x", { cycle: 5, window: [0.22, 0.44] }),
        flow("go", [topOf(pc, 0.2), topOf(r1, 0.2), topOf(r2, 0.2), topOf(web, 0.2)], "req", "IP 패킷", { cycle: 5, window: [0.48, 1] }),
      ],
      tiles: [
        { label: "Internet", value: "Router + DNS" },
        { label: "LAN / WAN", value: "물리(L2) / 논리(IP)" },
      ],
    };
  },
});

// IPv4
const ipv4 = one({
  badge: "개념",
  build: () => {
    const octets = [192, 168, 0, 10];
    const rows = octets.map((v, r) =>
      shelf(`oct${r}`, [0, 1.0 + 0.75 * r, 0], v.toString(2).padStart(8, "0").split("").map((b) => ({ tone: (r < 3 ? "l3" : "l4") as Tone, text: b })), {
        cell: 0.6,
        label: String(v),
      }),
    );
    return {
      caption:
        "IPv4 주소는 32비트 숫자다. 서브넷 마스크와 AND 연산하면 앞쪽 Network ID와 뒤쪽 Host ID로 갈리고, /24는 앞 24비트가 네트워크라는 CIDR 표기다.",
      entities: [
        ...rows,
        tag("net", [6.0, 1.4, 0.5], "Network ID · 앞 24비트", "l3"),
        tag("hst", [5.8, 4.1, 0.3], "Host ID · 뒤 8비트", "l4"),
        host("h", [-2.6, 4.4], "192.168.0.10/24", { size: [1.2, 1.2, 0.9], labelPos: "front" }),
      ],
      tiles: [
        { label: "주소 길이", value: "32비트" },
        { label: "/24 마스크", value: "255.255.255.0", tone: "l3" },
        { label: "같은 네트워크 호스트", value: "254개" },
      ],
    };
  },
});

// 패킷과 계층별 데이터 단위
const packet = one({
  badge: "개념",
  build: () => {
    const z = (i: number) => i * 0.85;
    const layer = (id: string, i: number, w: number, tone: Tone, label: string) => [
      box(id, [0.6 + (4.6 - w) / 2, 1.2, z(i)], [w, 2.4, 0.42], tone),
      tag(`${id}-t`, [6.4, -0.6, z(i) + 0.3], label, tone, { size: "sm" }),
    ];
    return {
      caption:
        "보내는 쪽은 데이터에 계층마다 헤더를 붙여 캡슐화하고, 받는 쪽은 거꾸로 벗겨 낸다. 같은 데이터가 L4에서는 Segment, L3에서는 Packet, L2에서는 Frame이라 불린다.",
      entities: [
        ...layer("l2f", 0, 4.6, "l2", "L2 Frame · 최대 1514B"),
        ...layer("l3p", 1, 3.8, "l3", "L3 Packet · MTU 1500B"),
        ...layer("l4s", 2, 3.0, "l4", "L4 Segment · MSS 1460B"),
        ...layer("l7d", 3, 2.2, "l7", "데이터 (Stream)"),
        flow("enc", [[2.9, 2.4, 3.4], [2.9, 2.4, 0.5], [2.9, 4.2, 0.2], [2.9, 6.4, 0.2]], "req", "캡슐화", { cycle: 3.4, window: [0, 0.85] }),
      ],
      tiles: [
        { label: "L4", value: "Segment", tone: "l4" },
        { label: "L3", value: "Packet", tone: "l3" },
        { label: "L2", value: "Frame", tone: "l2" },
      ],
    };
  },
});

// IP 헤더, Loopback, East-West
const ipDeep = one({
  badge: "개념",
  build: () => {
    const hw = box("rack", [0.6, 0.6, 0], [5.4, 3.2, 0.45], "neutral", "같은 물리 서버", { labelPos: "front" });
    const c1 = box("c1", [0.8, 2.4, 0.45], [1.3, 1.3, 1.1], "l4", "컨테이너 A", { icon: "server" });
    const c2 = box("c2", [3.8, 0.6, 0.45], [1.3, 1.3, 1.1], "l4", "컨테이너 B", { icon: "server" });
    const lo = box("lo", [2.6, 1.8, 0.45], [1.1, 1.1, 0.35], "l3", "127.0.0.1");
    const far = server("far", [8.6, -0.4], "다른 서버", { size: [1.3, 1.3, 1.6] });
    return {
      caption:
        "루프백(127.0.0.1)으로 보낸 데이터는 NIC를 거치지 않고 커널 안에서 돈다. 같은 하드웨어 안 컨테이너끼리 주고받는 East-West 트래픽이 바깥 서버로 나가는 트래픽보다 빠른 이유다.",
      entities: [
        hw, c1, c2, lo, far,
        cable("out", [6, 2.2, 0.1], baseOf(far)),
        flow("ew", [topOf(c1, 0.2), topOf(lo, 0.2), topOf(c2, 0.2)], "res", "East-West", { cycle: 2.4 }),
        flow("ns", [topOf(c2, 0.2), [6.6, 2.2, 0.4], topOf(far, 0.2)], "req", "NIC 경유", { cycle: 4.8 }),
      ],
      tiles: [
        { label: "Loopback", value: "NIC를 거치지 않음", tone: "l3" },
        { label: "East-West", value: "같은 하드웨어 안", tone: "l4" },
      ],
    };
  },
});

// 라우터, 단편화, DHCP
const routerDhcp = one({
  badge: "과정",
  build: () => {
    const pc = host("pc", [0.4, 5.4], "새 PC", { labelPos: "front" });
    const s = sw("sw", [2.8, 3.2], "스위치");
    const dhcp = server("dhcp", [5.6, 0.6], "DHCP 서버 (공유기)", { tone: "l3", labelPos: "front", size: [1.4, 1.4, 1.5] });
    const pTop = topOf(pc, 0.2);
    const sTop = topOf(s, 0.2);
    const dTop = topOf(dhcp, 0.2);
    const cy = 6;
    return {
      caption:
        "인터넷 설정 네 가지(IP, 서브넷 마스크, 게이트웨이, DNS)를 DHCP가 자동으로 준다. 새 PC는 주소가 없으므로 Discover를 브로드캐스트하고, Offer, Request, Ack를 거쳐 주소를 받는다.",
      entities: [
        pc, s, dhcp,
        cable("p-s", baseOf(pc), baseOf(s)), cable("s-d", baseOf(s), baseOf(dhcp)),
        flow("disc", [pTop, sTop, dTop], "l2", "Discover (방송)", { cycle: cy, window: [0, 0.24] }),
        flow("off", [dTop, sTop, pTop], "res", "Offer", { cycle: cy, window: [0.25, 0.49] }),
        flow("req", [pTop, sTop, dTop], "req", "Request", { cycle: cy, window: [0.5, 0.74] }),
        flow("ack", [dTop, sTop, pTop], "res", "Ack · 192.168.0.23", { cycle: cy, window: [0.75, 0.99] }),
        states("ip", up(pTop, 1.3), cy, [
          [[0, 0.75], "IP 없음", "neutral"],
          [[0.75, 1], "192.168.0.23/24", "l3"],
        ]),
      ],
      tiles: [
        { label: "인터넷 설정", value: "IP · 마스크 · 게이트웨이 · DNS" },
        { label: "DHCP 순서", value: "Discover → Offer → Request → Ack", tone: "l3" },
      ],
    };
  },
});

// ARP
const arp = one({
  badge: "문제",
  build: () => {
    const pc = host("pc", [0.4, 5.4], "피해 PC", { labelPos: "front" });
    const s = sw("sw", [3.0, 3.0], "스위치");
    const gw = router("gw", [5.8, 0.6], "게이트웨이 · .1");
    const atk = attacker("atk", [6.4, 6.8], "공격자 · MAC ee:66");
    const pTop = topOf(pc, 0.2);
    const sTop = topOf(s, 0.2);
    const cy = 6;
    return {
      caption:
        "PC는 게이트웨이의 IP만 알고 MAC은 몰라 ARP로 묻는다. ARP는 답이 진짜인지 확인하지 않으므로 공격자의 거짓 Reply 하나로 PC의 ARP 테이블이 바뀌고, 트래픽이 공격자를 거친다(MITM).",
      entities: [
        pc, s, gw, atk,
        cable("p-s", baseOf(pc), baseOf(s)), cable("s-g", baseOf(s), baseOf(gw)), cable("s-a", baseOf(s), baseOf(atk)),
        flow("who", [pTop, sTop, topOf(gw, 0.2)], "l2", ".1의 MAC은? (방송)", { cycle: cy, window: [0, 0.25] }),
        flow("lie", [topOf(atk, 0.2), sTop, pTop], "bad", ".1은 ee:66 (거짓)", { cycle: cy, window: [0.28, 0.52] }),
        flow("mitm", [pTop, sTop, topOf(atk, 0.2), sTop, topOf(gw, 0.2)], "warn", "데이터", { cycle: cy, window: [0.56, 1] }),
        states("table", up(pTop, 1.3), cy, [
          [[0, 0.52], "ARP 테이블: (비어 있음)", "neutral"],
          [[0.52, 1], ".1 → ee:66 (오염)", "bad"],
        ]),
      ],
      tiles: [
        { label: "ARP가 확인하는 것", value: "없음 · 먼저 온 답을 믿음", tone: "bad" },
        { label: "결과", value: "중간자 공격(MITM)" },
      ],
    };
  },
});

// TCP와 UDP, 포트
const tcpUdp = one({
  badge: "비교",
  build: () => {
    const c = host("c", [0.4, 5.4], "클라이언트", { labelPos: "front" });
    const s = server("s", [5.6, 0.4], "서버");
    const ports = shelf("ports", [7.4, 2.2, 0], [
      { tone: "l4", text: "TCP 80" }, { tone: "l4", text: "TCP 443" }, { tone: "l7", text: "UDP 53" },
    ], { cell: 1.0, dir: "y" });
    const cTop = topOf(c, 0.2);
    const sTop = topOf(s, 0.2);
    return {
      caption:
        "TCP는 연결을 맺고 받은 만큼 ACK로 확인하며 순서를 맞춘다. UDP는 상대를 배려하지 않는 대신 빠르다. 포트 번호는 그 포트를 bind한 소켓, 곧 소켓을 연 프로세스를 가리킨다.",
      entities: [
        c, s, ports,
        cable("c-s", baseOf(c), baseOf(s)),
        flow("t1", [cTop, [3.2, 3.2, 2.2], sTop], "l4", "TCP 1", { cycle: 4, window: [0, 0.3] }),
        flow("a1", [sTop, [3.2, 3.2, 2.2], cTop], "res", "ACK", { cycle: 4, window: [0.3, 0.55] }),
        flow("u1", [cTop, [3.2, 3.2, 1.0], sTop], "l7", "UDP", { cycle: 1.6, shape: "dot" }),
      ],
      tiles: [
        { label: "TCP", value: "연결 지향 · 확인 · 순서", tone: "l4" },
        { label: "UDP", value: "확인 없음 · 빠름", tone: "l7" },
      ],
    };
  },
});

// TCP 비정상 상황
const tcpAbnormal = one({
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "case",
      label: "상황",
      options: [
        { value: "ok", label: "정상 (LISTEN)" },
        { value: "closed", label: "bind 안 된 포트" },
        { value: "drop", label: "방화벽 차단" },
      ],
    },
  ],
  defaults: { case: "ok" },
  build: ({ case: k }) => {
    const c = host("c", [0.4, 5.4], "클라이언트", { labelPos: "front" });
    const fw = box("fw", [3.0, 3.0, 0], [1.3, 1.3, 1.1], k === "drop" ? "bad" : "neutral", "방화벽", { icon: "firewall" });
    const s = server("s", [5.6, 0.4], k === "closed" ? "서버 · 포트 닫힘" : "서버 · LISTEN", { labelPos: "front" });
    const cTop = topOf(c, 0.2);
    const fTop = topOf(fw, 0.2);
    const sTop = topOf(s, 0.2);
    const fl =
      k === "ok"
        ? [
            flow("syn", [cTop, fTop, sTop], "req", "SYN", { cycle: 4, window: [0, 0.33] }),
            flow("sa", [sTop, fTop, cTop], "res", "SYN + ACK", { cycle: 4, window: [0.33, 0.66] }),
            flow("ack", [cTop, fTop, sTop], "req", "ACK", { cycle: 4, window: [0.66, 1] }),
          ]
        : k === "closed"
          ? [
              flow("syn", [cTop, fTop, sTop], "req", "SYN", { cycle: 3.4, window: [0, 0.45] }),
              flow("rst", [sTop, fTop, cTop], "bad", "RST", { cycle: 3.4, window: [0.45, 0.9] }),
            ]
          : [flow("syn", [cTop, fTop], "req", "SYN … 응답 없음", { cycle: 3, window: [0, 0.6], fail: true })];
    return {
      caption:
        k === "ok"
          ? "3-way handshaking은 순서번호, MSS, SACK 지원 여부 같은 정책 정보를 교환하는 절차다. SYN, SYN+ACK, ACK가 오가면 양쪽이 ESTABLISHED가 된다."
          : k === "closed"
            ? "bind된 소켓이 없는 포트로 SYN이 오면 OS가 RST로 답한다. 클라이언트는 곧바로 connection refused를 받는다."
            : "중간의 방화벽이 SYN을 버리면 아무 응답도 오지 않는다. 클라이언트는 재전송하다가 시간 초과(timeout)를 낸다.",
      entities: [
        c, fw, s,
        cable("c-f", baseOf(c), baseOf(fw)), cable("f-s", baseOf(fw), baseOf(s)),
        ...fl.map((f) => ({ ...f, id: `${f.id}-${k}` })),
      ],
      tiles: [
        { label: "현상", value: k === "ok" ? "연결 성립" : k === "closed" ? "즉시 거절 (RST)" : "응답 없음 → timeout", tone: k === "ok" ? "l4" : "bad" },
        { label: "원인", value: k === "ok" ? "-" : k === "closed" ? "LISTEN 소켓 없음" : "중간에서 drop" },
      ],
    };
  },
});

// 연결이라는 착각
const illusion = one({
  badge: "문제",
  build: () => {
    const c = host("c", [0.4, 5.4], "클라이언트 (전원 꺼짐)", { labelPos: "front", emphasis: "dim", tone: "neutral" });
    const s = server("s", [5.6, 0.4], "서버", { labelPos: "front" });
    const cTop = topOf(c, 0.2);
    const sTop = topOf(s, 0.2);
    const cy = 6;
    return {
      caption:
        "클라이언트가 랜선을 뽑거나 블루스크린으로 죽어도 서버는 그 사실을 모른 채 연결돼 있다고 믿는다. 그래서 애플리케이션은 하트비트로 연결을 주기적으로 확인해야 한다.",
      entities: [
        c, s,
        cable("c-s", baseOf(c), baseOf(s), { style: "bad" }),
        states("srv", up(sTop, 1.0), cy, [
          [[0, 0.7], "ESTABLISHED (라고 믿음)", "l4"],
          [[0.7, 1], "heartbeat 무응답 → 정리", "bad"],
        ]),
        flow("hb", [sTop, [3.4, 3.4, 2], cTop], "warn", "heartbeat", { cycle: cy, window: [0.35, 0.65], fail: true }),
      ],
      tiles: [
        { label: "연결 판단", value: "양 끝이 각자 내림" },
        { label: "확인 방법", value: "health check · heartbeat", tone: "warn" },
      ],
    };
  },
});

// TCP 장애 유형과 혼잡 대응
const tcpFailure = one({
  badge: "과정",
  build: () => {
    const c = host("c", [0.4, 5.4], "송신측", { labelPos: "front" });
    const s = server("s", [5.6, 0.4], "수신측", { labelPos: "front" });
    const buf = shelf("rbuf", [6.4, 2.6, 0], [
      { tone: "l4", text: "4" }, { tone: "l4", text: "5" }, { tone: "bad", text: "6?" }, { tone: "l4", text: "7" },
    ], { cell: 0.8, label: "수신 버퍼" });
    const cTop = topOf(c, 0.2);
    const sTop = topOf(s, 0.2);
    const mid: P3 = [3.4, 3.4, 2.1];
    const cy = 6;
    return {
      caption:
        "6번 세그먼트가 유실되면 수신측은 7번을 받아도 ACK 6을 반복해 보낸다(중복 ACK). 송신측은 중복 ACK가 쌓이면 6번만 다시 보낸다. SACK를 쓰면 무엇을 받았는지까지 알려 줄 수 있다.",
      entities: [
        c, s, buf,
        cable("c-s", baseOf(c), baseOf(s)),
        flow("s6", [cTop, mid], "bad", "6", { cycle: cy, window: [0, 0.2], fail: true }),
        flow("s7", [cTop, mid, sTop], "l3", "7", { cycle: cy, window: [0.1, 0.32] }),
        flow("ack", [sTop, mid, cTop], "res", "ACK 6 (중복)", { cycle: cy, window: [0.35, 0.6] }),
        flow("re", [cTop, mid, sTop], "warn", "6 재전송", { cycle: cy, window: [0.65, 0.92] }),
      ],
      tiles: [
        { label: "유형 #1", value: "유실 · 순서 뒤바뀜 (인프라)" },
        { label: "유형 #2", value: "Zero window (애플리케이션)", tone: "bad" },
      ],
    };
  },
});

// TCP 송수신 구조
const tcpIo = one({
  badge: "과정",
  build: () => {
    const sp = proc("sp", [0.4, 1.2, 0], "송신 프로세스");
    const sb = shelf("sbuf", [0.4, 3.0, 0], [{ tone: "l4" }, { tone: "l4" }, { tone: "paper" }], { cell: 0.55, dir: "y", label: "송신 버퍼" });
    const nic1 = box("nic1", [2.2, 3.6, 0], [0.9, 0.9, 0.6], "neutral", "NIC");
    const nic2 = box("nic2", [5.6, 1.0, 0], [0.9, 0.9, 0.6], "neutral", "NIC");
    const rb = shelf("rbuf", [7.6, 0.8, 0], [{ tone: "l4" }, { tone: "paper" }, { tone: "paper" }], { cell: 0.55, label: "수신 버퍼" });
    const rp = proc("rp", [7.8, 3.0, 0], "수신 프로세스");
    return {
      caption:
        "파일이 상대 프로세스에 닿기까지 송신 버퍼, NIC, 네트워크, 수신 버퍼를 거친다. send와 recv는 짝이 아니다. send 두 번이 패킷 두 개가 되는 것도, recv가 보낸 단위대로 받는 것도 아니다.",
      entities: [
        sp, sb, nic1, nic2, rb, rp,
        cable("n", baseOf(nic1), baseOf(nic2)),
        flow("f", [topOf(sp, 0.2), [0.7, 3.6, 0.6], topOf(nic1, 0.2), topOf(nic2, 0.2), [8.2, 1.1, 0.6], topOf(rp, 0.2)], "req", "stream", { cycle: 4 }),
      ],
      tiles: [
        { label: "send ≠ 패킷", value: "버퍼에 쓰기만 함" },
        { label: "recv", value: "수신 버퍼 비우기", tone: "l4" },
      ],
    };
  },
});

export const lessonScenes: Record<string, LessonScenes> = {
  basics,
  "internet-switch": internetSwitch,
  l2,
  "lan-wan": lanWan,
  "router-dns": routerDns,
  ipv4,
  packet,
  "ip-deep": ipDeep,
  "router-dhcp": routerDhcp,
  arp,
  "tcp-udp": tcpUdp,
  "tcp-abnormal": tcpAbnormal,
  "connection-illusion": illusion,
  "tcp-failure": tcpFailure,
  "tcp-io": tcpIo,
};

