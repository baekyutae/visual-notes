// 13강 외 레슨의 레슨 단위 장면. 절마다 장면을 나누기 전까지는 레슨의 핵심 과정 하나를 단계로 보여 준다.
import type { Block, Entity, LessonScenes, P3, SceneDef, Tone } from "../types";
import { above, attacker, baseOf, box, cable, callout, cloud, flow, host, plate, proc, router, server, shelf, sock, sw, tag, topOf } from "../kit";

const one = (def: SceneDef): LessonScenes => ({ sections: {}, fallback: def });

// 공통 자리: 왼쪽 L, 가운데 M, 오른쪽 R
const L: [number, number] = [-0.9, 5.2];
const RR: [number, number] = [5.2, -0.9];
const via = (a: P3, b: P3, z = 1.4): P3[] => [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], b];
const legend = (id: string, z: number, text: string, tone: Tone, anchorX = 5.0): Entity =>
  callout(id, [anchorX, 0.5, z], [6.4, -0.7, z], text, tone);

// ============================================================ 01 기초 — 컴퓨터의 3층 구조와 소켓
const basics = one({
  badge: "개념",
  steps: () => {
    const hw = box("hw", [0, 0, 0], [5, 3.6, 0.5], "neutral", undefined, { footprint: false });
    const ker = box("kernel", [0, 0, 1.2], [5, 3.6, 0.5], "l3", undefined, { footprint: false });
    const usr = box("user", [0, 0, 2.4], [5, 3.6, 0.35], "l7", undefined, { footprint: false });
    const p = proc("proc", [0.6, 1.2, 2.75], "프로세스");
    const s = sock("sock", [2.6, 1.25, 2.75], "소켓 (파일)");
    const floors = [
      hw, ker, usr,
      legend("lg-u", 2.6, "User 모드", "l7"),
      legend("lg-k", 1.45, "Kernel · TCP/IP · 버퍼", "l3"),
      legend("lg-h", 0.25, "H/W · NIC", "neutral"),
    ];
    return [
      {
        title: "3층 구조",
        body: "컴퓨터는 User, Kernel, H/W의 3층이다. 프로세스는 User 모드에서 돌고, 장치는 Kernel이 다룬다.",
        entities: floors,
      },
      {
        title: "인터페이스는 파일",
        body: "프로세스는 장치를 직접 만지지 않고 파일 인터페이스로만 다룬다. 프로토콜 스택을 추상화한 파일이 소켓이다.",
        changed: [["+", "프로세스"], ["+", "소켓 (파일)"]],
        focus: ["proc", "sock"],
        entities: [...floors, p, s],
      },
      {
        title: "버퍼를 거친다",
        body: "프로세스가 소켓에 쓰면 데이터는 커널의 버퍼에 복사된 뒤 NIC로 나간다. 버퍼는 속도 차이의 충격을 흡수하는 메모리다.",
        key: "프로세스 → 소켓(파일) → 커널 버퍼 → NIC",
        changed: [["+", "write → 커널 버퍼 → NIC"]],
        entities: [...floors, p, s, flow("w", [topOf(p, 0.05), topOf(s, 0.05), [3.1, 1.75, 2.0], [3.1, 1.75, 0.8], [5, 1.75, 0.25], [7.4, 1.75, 0.25]], "req", "write()")],
      },
    ];
  },
});

// ============================================================ 인터넷과 스위치
const internetSwitch = one({
  badge: "개념",
  steps: () => {
    const s = sw("sw", [1.95, 2.4], "스위치");
    const hs: Block[] = [
      host("h1", [-0.6, -0.2], "Host A", { size: [1.4, 1.4, 1] }),
      host("h2", [-1.4, 5.0], "Host B", { size: [1.4, 1.4, 1], labelPos: "front" }),
      host("h3", [5.2, -0.8], "Host C", { size: [1.4, 1.4, 1] }),
      host("h4", [4.8, 4.6], "Host D", { size: [1.4, 1.4, 1], labelPos: "front" }),
    ];
    const links = hs.map((h) => cable(`c-${h.id}`, baseOf(h), baseOf(s)));
    const sTop = topOf(s, 0.2);
    return [
      {
        title: "Host + Switch",
        body: "인터넷은 이용 주체인 Host와 인프라인 Switch의 합이다. 데이터를 만들고 쓰는 쪽이 Host, 전달만 하는 쪽이 Switch다.",
        entities: [s, ...hs, ...links],
        tiles: [{ label: "인터넷", value: "Host + Switch" }],
      },
      {
        title: "인터페이스 선택",
        body: "A가 D에게 보낸 데이터가 스위치에 들어오면 스위치는 어느 인터페이스로 내보낼지 고른다. 스위치가 하는 일은 이것뿐이다.",
        changed: [["+", "A → 스위치"], ["~", "D 쪽 포트 선택"]],
        focus: ["sw", "h1", "h4"],
        entities: [s, ...hs, ...links, flow("f", [topOf(hs[0], 0.15), sTop, topOf(hs[3], 0.15)], "req", "A → D")],
        tiles: [{ label: "스위치의 일", value: "인터페이스 선택", tone: "l2" }],
      },
      {
        title: "근거 정보",
        body: "무엇을 근거로 고르느냐에 따라 스위치 이름이 갈린다. MAC 주소면 L2, IP 주소면 L3(라우터), 포트나 내용이면 L4~L7 스위치다.",
        key: "스위칭 근거 정보의 계층 = 스위치의 계층",
        changed: [["+", "근거: MAC(L2) · IP(L3) · 포트(L4)"]],
        focus: ["sw"],
        entities: [s, ...hs, ...links, tag("why", above(s, 1.6), "근거: 목적지 MAC (L2)", "l2")],
        tiles: [{ label: "L2", value: "MAC", tone: "l2" }, { label: "L3", value: "IP", tone: "l3" }, { label: "L4~L7", value: "포트 · 내용", tone: "l4" }],
      },
    ];
  },
});

// ============================================================ L2
const l2 = one({
  badge: "과정",
  steps: () => {
    const s = sw("sw", [1.95, 2.4], "L2 스위치");
    const a = host("a", L, "PC A", { labelPos: "front", sub: "MAC aa:01 · 포트 1" });
    const b = host("b", RR, "PC B", { labelPos: "front", sub: "MAC bb:02 · 포트 2" });
    const links = [cable("a-s", baseOf(a), baseOf(s)), cable("s-b", baseOf(s), baseOf(b))];
    const table = (rows: [string, Tone][]) =>
      shelf("mac", [3.4, 5.0, 0], rows.map(([text, tone]) => ({ text, tone })), { cell: 1.3, label: "MAC 테이블" });
    const aTop = topOf(a, 0.15);
    const bTop = topOf(b, 0.15);
    const sTop = topOf(s, 0.2);
    return [
      {
        title: "Frame",
        body: "L2의 데이터 단위는 Frame이다. Ethernet 헤더에 목적지 MAC과 출발지 MAC이 들어 있다.",
        entities: [s, a, b, ...links, table([["", "paper"], ["", "paper"]])],
        tiles: [{ label: "데이터 단위", value: "Frame", tone: "l2" }],
      },
      {
        title: "출발지 학습",
        body: "A의 Frame이 포트 1로 들어오면 스위치는 출발지 MAC을 보고 \"aa:01은 포트 1\"이라고 MAC 테이블에 적는다.",
        changed: [["+", "aa:01 → 포트 1"]],
        focus: ["mac", "a"],
        entities: [s, a, b, ...links, table([["aa:01→1", "l2"], ["", "paper"]]), flow("f1", [aTop, sTop], "l2", "출발지 aa:01")],
      },
      {
        title: "목적지로 전달",
        body: "목적지 MAC bb:02가 포트 2에 있다는 걸 알면 그 포트로만 내보낸다. L2 스위치는 목적지 MAC을 근거로 스위칭한다.",
        key: "학습은 출발지 MAC으로, 전달은 목적지 MAC으로.",
        changed: [["+", "bb:02 → 포트 2"], ["+", "포트 2로 전달"]],
        focus: ["mac", "b"],
        entities: [s, a, b, ...links, table([["aa:01→1", "l2"], ["bb:02→2", "l2"]]), flow("f2", [aTop, sTop, bTop], "l2", "목적지 bb:02")],
      },
    ];
  },
});

// ============================================================ LAN, WAN, Broadcast
const lanWan = one({
  badge: "개념",
  steps: () => {
    const s = sw("sw", [0.6, 3.6], "스위치");
    const r = router("gw", [4.2, 1.6], "라우터 (경계)");
    const wan = cloud("wan", [7.4, -1.4], "WAN");
    const hs: Block[] = [
      host("h1", [-2.4, 3.0], "A", { size: [1.3, 1.3, 0.9] }),
      host("h2", [0.8, 7.0], "B", { size: [1.3, 1.3, 0.9], labelPos: "front" }),
      host("h3", [-1.4, 0.4], "C", { size: [1.3, 1.3, 0.9] }),
    ];
    const lan = plate("lan", [-3.2, -0.6], [8.6, 9.2], "l2", "LAN = 브로드캐스트가 닿는 범위");
    const links = [...hs.map((h) => cable(`c-${h.id}`, baseOf(h), baseOf(s))), cable("s-r", baseOf(s), baseOf(r)), cable("r-w", baseOf(r), baseOf(wan))];
    const sTop = topOf(s, 0.2);
    const base = [lan, s, r, wan, ...hs, ...links];
    return [
      {
        title: "Unicast",
        body: "보통은 목적지 MAC이 정해진 Unicast다. A가 B에게 보내면 B에게만 간다.",
        entities: [...base, flow("u", [topOf(hs[0], 0.15), sTop, topOf(hs[1], 0.15)], "l2", "A → B")],
      },
      {
        title: "Broadcast",
        body: "목적지 MAC이 ff:ff:ff:ff:ff:ff이면 모두에게 보내는 Broadcast다. 스위치는 들어온 포트를 뺀 모든 포트로 내보낸다.",
        changed: [["+", "ff:ff:ff:ff:ff:ff → 모두"]],
        entities: [
          ...base,
          flow("b1", [topOf(hs[0], 0.15), sTop, topOf(hs[1], 0.15)], "l2", "Broadcast"),
          flow("b2", [topOf(hs[0], 0.15), sTop, topOf(hs[2], 0.15)], "l2"),
          flow("b3", [topOf(hs[0], 0.15), sTop, topOf(r, 0.15)], "l2"),
        ],
      },
      {
        title: "라우터에서 멈춤",
        body: "라우터는 브로드캐스트를 넘기지 않는다. 그래서 브로드캐스트가 닿는 범위가 곧 LAN이고, LAN과 WAN의 경계가 라우터다.",
        key: "LAN의 경계 = 라우터 = 브로드캐스트가 멈추는 곳",
        changed: [["+", "라우터에서 차단"]],
        focus: ["gw", "lan"],
        entities: [...base, flow("b4", [topOf(r, 0.15), topOf(wan, 0.2)], "bad", "넘어가지 않음", { fail: true })],
      },
    ];
  },
});

// ============================================================ Router + DNS
const routerDns = one({
  badge: "과정",
  steps: () => {
    const pc = host("pc", [-1.6, 5.6], "내 PC", { labelPos: "front" });
    const r1 = router("r1", [1.0, 3.0], "ISP 라우터");
    const r2 = router("r2", [3.6, 0.6], "ISP 라우터");
    const web = server("web", [6.4, -1.8], "웹 서버", { labelPos: "front", sub: "223.130.x.x" });
    const dns = server("dns", [-1.4, -0.4], "DNS", { tone: "l7", size: [1.4, 1.4, 1.6] });
    const links = [
      cable("pc-r1", baseOf(pc), baseOf(r1)), cable("r1-r2", baseOf(r1), baseOf(r2)), cable("r2-web", baseOf(r2), baseOf(web)),
      cable("r1-dns", baseOf(r1), baseOf(dns), { style: "dashed" }),
    ];
    const base = [pc, r1, r2, web, dns, ...links];
    const p = topOf(pc, 0.15);
    return [
      {
        title: "DNS에 묻기",
        body: "웹 주소(naver.com)로는 길을 찾을 수 없다. 먼저 DNS에 그 이름의 IP 주소를 묻는다.",
        changed: [["+", "질의: naver.com?"]],
        focus: ["pc", "dns"],
        entities: [...base, flow("q", [p, topOf(r1, 0.15), topOf(dns, 0.15)], "l7", "naver.com의 IP?")],
      },
      {
        title: "IP 받기",
        body: "DNS가 IP 주소를 알려 준다. 이제 목적지 IP가 정해졌다.",
        changed: [["+", "응답: 223.130.x.x"]],
        focus: ["pc", "dns"],
        entities: [...base, flow("a", [topOf(dns, 0.15), topOf(r1, 0.15), p], "res", "223.130.x.x")],
      },
      {
        title: "라우터를 거쳐",
        body: "목적지 IP가 담긴 패킷은 ISP의 라우터들을 차례로 거쳐 서버에 닿는다. 인터넷은 라우터의 집합, 곧 ISP의 집합이다.",
        key: "Internet = Router + DNS",
        changed: [["+", "라우터 경유 전달"]],
        entities: [...base, flow("go", [p, topOf(r1, 0.15), topOf(r2, 0.15), topOf(web, 0.15)], "req", "목적지 223.130.x.x")],
      },
    ];
  },
});

// ============================================================ IPv4
const ipv4 = one({
  badge: "개념",
  steps: () => {
    const octets = [192, 168, 0, 10];
    const rows = (mask: boolean) =>
      octets.map((v, r) =>
        shelf(`oct${r}`, [0, 0.9 * r, 0], v.toString(2).padStart(8, "0").split("").map((b) => ({ tone: (mask ? (r < 3 ? "l3" : "l4") : "paper") as Tone, text: b })), {
          cell: 0.75,
          label: String(v),
        }),
      );
    const h = host("h", [-3.6, 4.4], "호스트", { labelPos: "front", sub: "192.168.0.10/24" });
    return [
      {
        title: "32비트",
        body: "IPv4 주소는 32비트 숫자다. 사람이 읽기 쉽게 8비트씩 끊어 192.168.0.10처럼 쓴다. 호스트를 유일하게 식별한다.",
        entities: [h, ...rows(false)],
        tiles: [{ label: "주소 길이", value: "32비트 = 8비트 × 4" }],
      },
      {
        title: "Network | Host",
        body: "서브넷 마스크 255.255.255.0(/24)과 AND 연산하면 앞 24비트가 Network ID, 뒤 8비트가 Host ID로 갈린다.",
        key: "/24 = 앞 24비트가 네트워크. 같은 네트워크에 호스트 254개.",
        changed: [["~", "앞 24비트 → Network ID"], ["~", "뒤 8비트 → Host ID"]],
        entities: [h, ...rows(true), tag("net", [7.0, 0.4, 0.5], "Network ID · 24비트", "l3"), tag("hst", [7.0, 3.0, 0.4], "Host ID · 8비트", "l4")],
        tiles: [{ label: "마스크", value: "255.255.255.0", tone: "l3" }, { label: "같은 네트워크 호스트", value: "254개" }],
      },
    ];
  },
});

// ============================================================ 패킷과 데이터 단위
const packet = one({
  badge: "과정",
  steps: () => {
    const z = (i: number) => i * 1.15;
    const layer = (id: string, i: number, w: number, tone: Tone, label: string): Entity[] => [
      box(id, [(5 - w) / 2, 0.6, z(i)], [w, 2.6, 0.45], tone, undefined, { footprint: false }),
      legend(`${id}-t`, z(i) + 0.25, label, tone, (5 + w) / 2),
    ];
    const L7 = layer("l7d", 3, 2.0, "l7", "데이터 (Stream)");
    const L4 = layer("l4s", 2, 2.9, "l4", "L4 Segment · MSS 1460B");
    const L3 = layer("l3p", 1, 3.8, "l3", "L3 Packet · MTU 1500B");
    const L2 = layer("l2f", 0, 4.7, "l2", "L2 Frame · 최대 1514B");
    return [
      {
        title: "데이터",
        body: "애플리케이션이 보낼 데이터를 만든다. 아직 헤더가 없다.",
        entities: [...L7],
      },
      {
        title: "Segment",
        body: "L4에서 TCP 헤더를 붙여 Segment가 된다. 한 번에 실을 수 있는 크기(MSS)로 잘린다.",
        changed: [["+", "TCP 헤더 → Segment"]],
        focus: ["l4s"],
        entities: [...L7, ...L4],
      },
      {
        title: "Packet",
        body: "L3에서 IP 헤더를 붙여 Packet이 된다. 크기 한도는 MTU(보통 1500바이트)다.",
        changed: [["+", "IP 헤더 → Packet"]],
        focus: ["l3p"],
        entities: [...L7, ...L4, ...L3],
      },
      {
        title: "Frame",
        body: "L2에서 Ethernet 헤더를 붙여 Frame이 되고 NIC를 떠난다. 받는 쪽은 거꾸로 하나씩 벗겨 낸다(디캡슐화).",
        key: "같은 데이터도 계층마다 이름이 다르다: Segment → Packet → Frame",
        changed: [["+", "Ethernet 헤더 → Frame"]],
        focus: ["l2f"],
        entities: [...L7, ...L4, ...L3, ...L2, flow("out", [[2.5, 1.9, 0.6], [2.5, 4.8, 0.25], [2.5, 7.6, 0.25]], "req", "NIC로")],
      },
    ];
  },
});

// ============================================================ IP 헤더, Loopback, East-West
const ipDeep = one({
  badge: "비교",
  steps: () => {
    const rack = box("rack", [-0.4, -0.4, 0], [6.2, 3.8, 0.45], "neutral", undefined, { footprint: false });
    const c1 = box("c1", [0.2, 1.6, 0.45], [1.5, 1.5, 1.2], "l4", "컨테이너 A", { icon: "server", footprint: false });
    const c2 = box("c2", [3.8, 0.0, 0.45], [1.5, 1.5, 1.2], "l4", "컨테이너 B", { icon: "server", footprint: false });
    const far = server("far", [9.2, -1.6], "다른 서버", { labelPos: "front" });
    const lg = tag("rack-l", [-0.4, 4.4, 0.2], "같은 물리 서버", "neutral", { size: "sm" });
    const base = [rack, c1, c2, far, lg, cable("out", [5.8, 1.5, 0.1], baseOf(far))];
    return [
      {
        title: "Loopback",
        body: "127.0.0.1로 보낸 데이터는 NIC를 거치지 않고 커널 안에서 되돌아온다.",
        changed: [["+", "127.0.0.1"]],
        focus: ["c1"],
        entities: [...base, flow("lo", [topOf(c1, 0.1), [1.0, 2.4, 3.2], topOf(c1, 0.1)], "l3", "127.0.0.1")],
      },
      {
        title: "East-West",
        body: "같은 하드웨어 안 컨테이너끼리의 통신(East-West)은 밖으로 나가지 않아 빠르다.",
        changed: [["+", "A ↔ B (같은 하드웨어)"]],
        focus: ["c1", "c2"],
        entities: [...base, flow("ew", via(topOf(c1, 0.1), topOf(c2, 0.1), 2.6), "res", "East-West")],
        tiles: [{ label: "East-West", value: "같은 하드웨어 안", tone: "l4" }],
      },
      {
        title: "밖으로",
        body: "다른 서버로 가는 트래픽은 NIC와 케이블을 지나야 한다. 같은 일을 해도 East-West보다 느리다.",
        key: "NIC를 거치느냐가 속도를 가른다.",
        changed: [["+", "B → NIC → 다른 서버"]],
        focus: ["c2", "far"],
        entities: [...base, flow("ns", [topOf(c2, 0.1), [6.2, 1.5, 0.5], topOf(far, 0.15)], "req", "NIC 경유")],
        tiles: [{ label: "Loopback", value: "NIC 안 거침", tone: "l3" }, { label: "다른 서버", value: "NIC · 케이블 경유" }],
      },
    ];
  },
});

// ============================================================ 라우터, 단편화, DHCP
const routerDhcp = one({
  badge: "과정",
  steps: () => {
    const pc = host("pc", L, "새 PC", { labelPos: "front" });
    const s = sw("sw", [1.95, 2.4], "스위치");
    const d = server("dhcp", RR, "DHCP 서버", { tone: "l3", labelPos: "front", sub: "공유기" });
    const links = [cable("p-s", baseOf(pc), baseOf(s)), cable("s-d", baseOf(s), baseOf(d))];
    const p = topOf(pc, 0.15);
    const m = topOf(s, 0.2);
    const t = topOf(d, 0.15);
    const base = [pc, s, d, ...links];
    const ip = (text: string, tone: Tone) => tag("ip", above(pc, 1.0), text, tone);
    return [
      {
        title: "Discover",
        body: "새 PC는 IP가 없어 DHCP 서버를 모른다. 그래서 \"DHCP 서버 있나요?\"를 브로드캐스트한다.",
        changed: [["+", "Discover (브로드캐스트)"]],
        entities: [...base, ip("IP 없음", "neutral"), flow("disc", [p, m, t], "l2", "Discover")],
      },
      {
        title: "Offer",
        body: "DHCP 서버가 쓸 수 있는 주소를 제안한다.",
        changed: [["+", "Offer: 192.168.0.23"]],
        entities: [...base, ip("IP 없음", "neutral"), flow("off", [t, m, p], "res", "Offer 192.168.0.23")],
      },
      {
        title: "Request",
        body: "PC가 그 주소를 쓰겠다고 요청한다.",
        changed: [["+", "Request"]],
        entities: [...base, ip("IP 없음", "neutral"), flow("req", [p, m, t], "req", "Request")],
      },
      {
        title: "Ack",
        body: "서버가 승인하면 PC는 인터넷 설정 네 가지(IP, 서브넷 마스크, 게이트웨이, DNS)를 받는다.",
        key: "Discover → Offer → Request → Ack",
        changed: [["~", "PC: 192.168.0.23/24"]],
        focus: ["pc"],
        entities: [...base, ip("192.168.0.23/24", "l3"), flow("ack", [t, m, p], "res", "Ack")],
        tiles: [{ label: "받은 설정", value: "IP · 마스크 · 게이트웨이 · DNS", tone: "l3" }],
      },
    ];
  },
});

// ============================================================ ARP
const arp = one({
  badge: "문제",
  steps: () => {
    const pc = host("pc", L, "피해 PC", { labelPos: "front" });
    const s = sw("sw", [1.95, 2.4], "스위치");
    const gw = router("gw", [5.4, -0.7], "게이트웨이", { sub: ".1 · MAC aa:11" });
    const atk = attacker("atk", [5.0, 5.4], "공격자", { labelPos: "front", sub: "MAC ee:66" });
    const links = [cable("p-s", baseOf(pc), baseOf(s)), cable("s-g", baseOf(s), baseOf(gw)), cable("s-a", baseOf(s), baseOf(atk))];
    const p = topOf(pc, 0.15);
    const m = topOf(s, 0.2);
    const base = [pc, s, gw, atk, ...links];
    const table = (text: string, tone: Tone) => tag("table", above(pc, 1.0), text, tone);
    return [
      {
        title: "ARP Request",
        body: "PC는 게이트웨이의 IP(.1)만 알고 MAC은 모른다. 그래서 \".1의 MAC은?\"을 브로드캐스트한다.",
        changed: [["+", "ARP Request (브로드캐스트)"]],
        entities: [...base, table("ARP 테이블: 비어 있음", "neutral"), flow("who", [p, m, topOf(gw, 0.15)], "l2", ".1의 MAC은?")],
      },
      {
        title: "거짓 Reply",
        body: "공격자가 \".1은 ee:66\"이라고 먼저 답한다. ARP는 답이 진짜인지 확인하지 않으므로 PC는 그대로 믿고 테이블에 적는다.",
        changed: [["+", "거짓 Reply"], ["~", "ARP 테이블: .1 → ee:66"]],
        focus: ["atk", "pc"],
        entities: [...base, table(".1 → ee:66 (오염)", "bad"), flow("lie", [topOf(atk, 0.15), m, p], "bad", ".1은 ee:66")],
      },
      {
        title: "MITM",
        body: "이제 PC가 게이트웨이로 보내는 모든 트래픽이 공격자를 거친다. 공격자는 엿보고 게이트웨이로 넘겨 준다. 이것이 중간자 공격(MITM)이다.",
        key: "ARP는 먼저 온 답을 믿는다. 거짓 답 하나로 트래픽이 돌아간다.",
        changed: [["+", "트래픽 우회: PC → 공격자 → 게이트웨이"]],
        focus: ["atk"],
        entities: [...base, table(".1 → ee:66 (오염)", "bad"), flow("mitm", [p, m, topOf(atk, 0.15), m, topOf(gw, 0.15)], "warn", "데이터")],
        tiles: [{ label: "결과", value: "중간자 공격 (MITM)", tone: "bad" }],
      },
    ];
  },
});

// ============================================================ TCP와 UDP
const tcpUdp = one({
  badge: "비교",
  steps: () => {
    const c = host("c", L, "클라이언트", { labelPos: "front" });
    const s = server("s", RR, "서버", { labelPos: "front" });
    const ports = shelf("ports", [8.8, 1.2, 0], [{ tone: "l4", text: "TCP 80" }, { tone: "l4", text: "TCP 443" }, { tone: "l7", text: "UDP 53" }], { cell: 1.1, dir: "y" });
    const a = topOf(c, 0.15);
    const b = topOf(s, 0.15);
    const base = [c, s, ports, cable("c-s", baseOf(c), baseOf(s))];
    return [
      {
        title: "TCP",
        body: "TCP는 연결을 맺고, 받은 만큼 ACK로 확인하며, 순서를 맞춘다. 상대를 배려하는 전송이다.",
        changed: [["+", "세그먼트 → · ← ACK"]],
        entities: [...base, flow("t", via(a, b, 2.0), "l4", "TCP 세그먼트")],
        tiles: [{ label: "TCP", value: "연결 · 확인 · 순서", tone: "l4" }],
      },
      {
        title: "UDP",
        body: "UDP는 확인도 순서도 없이 그냥 보낸다. 배려가 없는 대신 빠르다.",
        changed: [["~", "확인 없음"]],
        entities: [...base, flow("u", via(a, b, 0.9), "l7", "UDP 데이터그램", { dur: 1.0 })],
        tiles: [{ label: "UDP", value: "확인 없음 · 빠름", tone: "l7" }],
      },
      {
        title: "포트",
        body: "도착한 데이터는 포트 번호로 받을 소켓을 찾는다. 포트는 그 포트를 bind한 소켓, 곧 소켓을 연 프로세스를 가리킨다.",
        key: "포트 번호 → 소켓 → 프로세스",
        changed: [["+", "포트로 소켓 찾기"]],
        focus: ["ports", "s"],
        entities: [...base, flow("p", [b, [9.35, 1.75, 0.6]], "l4", "→ TCP 80")],
      },
    ];
  },
});

// ============================================================ TCP 비정상 상황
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
  steps: ({ case: k }) => {
    const c = host("c", L, "클라이언트", { labelPos: "front" });
    const fw = box("fw", [2.25, 2.25, 0], [1.6, 1.6, 1.2], k === "drop" ? "bad" : "neutral", "방화벽", { icon: "firewall" });
    const s = server("s", RR, k === "closed" ? "서버 (포트 닫힘)" : "서버 (LISTEN)", { labelPos: "front" });
    const a = topOf(c, 0.15);
    const f = topOf(fw, 0.2);
    const b = topOf(s, 0.15);
    const base = [c, fw, s, cable("c-f", baseOf(c), baseOf(fw)), cable("f-s", baseOf(fw), baseOf(s))];
    return [
      {
        title: "SYN",
        body: "3-way handshaking은 연결 그 자체가 아니라 순서번호, MSS, SACK 지원 여부 같은 정책 정보를 교환하는 절차다. 클라이언트가 SYN을 보낸다.",
        entities: [...base, flow("syn", [a, f, b], "req", "SYN")],
      },
      {
        title: "응답",
        body:
          k === "ok"
            ? "LISTEN 중인 소켓이 있으면 SYN+ACK가 돌아오고, ACK를 보내면 연결이 성립한다."
            : k === "closed"
              ? "bind된 소켓이 없는 포트면 OS가 RST로 답한다. 클라이언트는 곧바로 connection refused를 받는다."
              : "중간의 방화벽이 SYN을 버리면 아무 응답도 오지 않는다. 클라이언트는 재전송하다 시간 초과(timeout)를 낸다.",
        key: "즉시 거절(RST)과 무응답(timeout)은 원인이 다르다.",
        controls: ["case"],
        focus: k === "drop" ? ["fw"] : ["s"],
        entities: [
          ...base,
          k === "ok"
            ? flow("sa", [b, f, a], "res", "SYN + ACK")
            : k === "closed"
              ? flow("rst", [b, f, a], "bad", "RST")
              : flow("drop", [a, f], "bad", "SYN … 응답 없음", { fail: true }),
        ],
        tiles: [
          { label: "현상", value: k === "ok" ? "연결 성립" : k === "closed" ? "즉시 거절 (RST)" : "응답 없음 → timeout", tone: k === "ok" ? "l4" : "bad" },
          { label: "원인", value: k === "ok" ? "LISTEN 소켓 있음" : k === "closed" ? "LISTEN 소켓 없음" : "중간에서 drop" },
        ],
      },
    ];
  },
});

// ============================================================ 연결이라는 착각
const illusion = one({
  badge: "문제",
  steps: () => {
    const c = host("c", L, "클라이언트", { labelPos: "front" });
    const s = server("s", RR, "서버", { labelPos: "front" });
    const a = topOf(c, 0.15);
    const b = topOf(s, 0.15);
    const st = (cs: string, ct: Tone, ss: string, stn: Tone) => [tag("cs", above(c, 1.0), cs, ct), tag("ss", above(s, 1.0), ss, stn)];
    return [
      {
        title: "연결 중",
        body: "양쪽 모두 ESTABLISHED다. 연결은 양 끝이 각자 내리는 판단이다.",
        entities: [c, s, cable("c-s", baseOf(c), baseOf(s)), ...st("ESTABLISHED", "l4", "ESTABLISHED", "l4"), flow("d", via(a, b), "req", "데이터")],
      },
      {
        title: "갑자기 꺼짐",
        body: "클라이언트가 블루스크린으로 죽거나 랜선이 뽑히면 FIN도 RST도 보내지 못한다. 서버는 그 사실을 모른 채 연결돼 있다고 믿는다.",
        changed: [["-", "클라이언트 꺼짐"], ["~", "서버는 그대로 ESTABLISHED"]],
        focus: ["s"],
        entities: [{ ...c, tone: "neutral", emphasis: "dim", label: "클라이언트 (꺼짐)" }, s, cable("c-s", baseOf(c), baseOf(s), { style: "bad" }), ...st("꺼짐", "neutral", "ESTABLISHED (착각)", "warn")],
      },
      {
        title: "heartbeat",
        body: "그래서 애플리케이션은 주기적으로 heartbeat를 보내 연결을 검증한다. 응답이 없으면 그때 정리한다.",
        key: "연결 여부는 TCP가 아니라 애플리케이션이 주기적으로 확인해야 한다.",
        changed: [["+", "heartbeat → 무응답 → 정리"]],
        focus: ["s"],
        entities: [{ ...c, tone: "neutral", emphasis: "dim", label: "클라이언트 (꺼짐)" }, s, cable("c-s", baseOf(c), baseOf(s), { style: "bad" }), ...st("꺼짐", "neutral", "무응답 → 연결 정리", "bad"), flow("hb", via(b, a), "warn", "heartbeat", { fail: true })],
        tiles: [{ label: "확인 방법", value: "health check · heartbeat", tone: "warn" }],
      },
    ];
  },
});

// ============================================================ TCP 장애 유형과 혼잡 대응
const tcpFailure = one({
  badge: "과정",
  steps: () => {
    const c = host("c", L, "송신측", { labelPos: "front" });
    const s = server("s", RR, "수신측", { labelPos: "front" });
    const buf = (cells: [string, Tone][]) => shelf("rbuf", [8.8, 0.4, 0], cells.map(([text, tone]) => ({ text, tone })), { cell: 0.95, dir: "y", label: "수신 버퍼" });
    const a = topOf(c, 0.15);
    const b = topOf(s, 0.15);
    const base = [c, s, cable("c-s", baseOf(c), baseOf(s))];
    const mid: P3 = [2.15, 2.15, 1.8];
    return [
      {
        title: "6번 유실",
        body: "송신측이 4, 5, 6, 7번을 보냈는데 6번이 중간에 사라졌다.",
        changed: [["-", "세그먼트 6 유실"]],
        entities: [...base, buf([["4", "l4"], ["5", "l4"], ["", "paper"], ["", "paper"]]), flow("s6", [a, mid], "bad", "6", { fail: true })],
      },
      {
        title: "중복 ACK",
        body: "수신측은 7번을 받아도 \"6번부터 다시\"라는 뜻으로 ACK 6을 반복해 보낸다(중복 ACK). 재전송을 요청하는 메시지가 따로 있는 게 아니다.",
        changed: [["+", "7 도착"], ["+", "ACK 6 반복"]],
        entities: [...base, buf([["4", "l4"], ["5", "l4"], ["6?", "bad"], ["7", "l4"]]), flow("ack", via(b, a, 2.0), "res", "ACK 6 · ACK 6 · ACK 6")],
      },
      {
        title: "재전송",
        body: "송신측은 중복 ACK가 쌓이면 타이머를 기다리지 않고 6번만 다시 보낸다(빠른 재전송). SACK를 쓰면 7번을 받았다는 것까지 알려 6번만 보내게 한다.",
        key: "빠진 것만 다시: 중복 ACK → 빠른 재전송, SACK",
        changed: [["+", "6 재전송"], ["~", "수신 버퍼 4~7 완성"]],
        entities: [...base, buf([["4", "l4"], ["5", "l4"], ["6", "warn"], ["7", "l4"]]), flow("re", via(a, b, 2.0), "warn", "6 재전송")],
      },
    ];
  },
});

// ============================================================ TCP 송수신 구조
const tcpIo = one({
  badge: "과정",
  steps: () => {
    const sp = proc("sp", [-2.2, 2.0, 0], "송신 프로세스", { footprint: true });
    const nic1 = box("nic1", [1.6, 1.8, 0], [1.1, 1.1, 0.7], "neutral", "NIC", { icon: "nic" });
    const nic2 = box("nic2", [5.0, -1.6, 0], [1.1, 1.1, 0.7], "neutral", "NIC", { icon: "nic" });
    const rb = (n: number) => shelf("rbuf", [7.0, -0.4, 0], [0, 1, 2].map((i) => ({ tone: (i < n ? "l4" : "paper") as Tone })), { cell: 0.8, dir: "y", label: "수신 버퍼" });
    const rp = proc("rp", [8.6, 2.4, 0], "수신 프로세스", { footprint: true });
    const full = (n: number) => shelf("sbuf", [-0.4, 3.6, 0], [0, 1, 2].map((i) => ({ tone: (i < n ? "l4" : "paper") as Tone })), { cell: 0.8, label: "송신 버퍼" });
    const net = cable("n", baseOf(nic1), baseOf(nic2));
    return [
      {
        title: "send = 버퍼에 쓰기",
        body: "send()는 데이터를 송신 버퍼에 복사하고 돌아온다. 보내졌다는 뜻이 아니다.",
        changed: [["+", "송신 버퍼에 복사"]],
        focus: ["sp", "sbuf"],
        entities: [sp, full(2), nic1, nic2, rb(0), rp, net, flow("w", [topOf(sp, 0.1), [0.8, 3.6, 0.8]], "req", "send()")],
      },
      {
        title: "세그먼트로",
        body: "커널이 버퍼의 데이터를 세그먼트로 잘라 NIC로 내보낸다. send를 두 번 했다고 패킷이 두 개 가는 것은 아니다.",
        changed: [["+", "버퍼 → 세그먼트 → 네트워크"]],
        entities: [sp, full(1), nic1, nic2, rb(1), rp, net, flow("net", [[0.8, 3.6, 0.6], topOf(nic1, 0.15), topOf(nic2, 0.15), [7.4, 0.4, 0.6]], "req", "세그먼트")],
      },
      {
        title: "recv = 버퍼 비우기",
        body: "recv()는 수신 버퍼에 쌓인 만큼을 꺼내 온다. 보낸 단위대로 받는 것이 아니다. send와 recv는 짝이 아니다.",
        key: "TCP는 스트림이다. 경계는 애플리케이션이 정한다.",
        changed: [["+", "수신 버퍼 → 프로세스"]],
        focus: ["rp", "rbuf"],
        entities: [sp, full(0), nic1, nic2, rb(3), rp, net, flow("r", [[7.4, 0.8, 0.6], topOf(rp, 0.1)], "res", "recv()")],
      },
    ];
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
