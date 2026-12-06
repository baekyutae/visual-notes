// 11강 ARP, ARP spoofing, MITM — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Entity, LessonScenes, P3, SceneDef, Step, Tone } from "../types";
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
  router,
  server,
  shelf,
  sw,
  tag,
  topOf,
} from "../kit";

// =========================================================================== 1절: 수업 예고와 ARP를 배우는 이유
const s1Nic = box("l2-nic", [0, 0, 0], [4.4, 3.0, 0.52], "l2", "이더넷 · NIC", {
  icon: "nic",
  footprint: false,
});
const s1Ip = box("l3-ip", [0, 0, 1.2], [4.4, 3.0, 0.52], "l3", "IP", { footprint: false });
const s1Tcp = box("l4-tcp", [0, 0, 2.35], [4.4, 3.0, 0.52], "l4", "TCP", { footprint: false });
const s1App = box("l7-app", [0, 0, 3.5], [4.4, 3.0, 0.42], "l7", "애플리케이션", { footprint: false });
const s1Legend = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.4, 0.3, z], [5.9, -0.7, z], text, tone);

const s1Stack: Entity[] = [
  s1Nic,
  s1Ip,
  s1Tcp,
  s1App,
  s1Legend("lg-l7", 3.7, "L7 · 웹 · 애플리케이션", "l7"),
  s1Legend("lg-l4", 2.6, "L4 · TCP (다음 강의)", "l4"),
  s1Legend("lg-l3", 1.45, "L3 · IP 주소", "l3"),
  s1Legend("lg-l2", 0.26, "L1~L2 · NIC · MAC", "l2"),
];

const s1Arp = box("arp-bridge", [1.3, 0.85, 0.62], [1.8, 1.3, 0.48], "warn", "ARP", {
  footprint: false,
});
const s1PeerA = host("peer-a", [-0.4, 5.4], "주변 단말 A", { size: [1.5, 1.5, 1.0], labelPos: "front" });
const s1PeerB = host("peer-b", [4.8, 4.6], "주변 단말 B", { size: [1.5, 1.5, 1.0], labelPos: "front" });

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "L4 전 보안",
      body: "L3 기본을 마치고 L4 TCP로 넘어가기 전에 보안과 ARP를 먼저 다룬다. 네트워크 장애 규명과 해킹 이해는 계층의 원리에서 출발한다.",
      changed: [["+", "L1~L2 · L3 · L4 · L7 계층 구조"]],
      entities: s1Stack,
      tiles: [
        { label: "이번 주제", value: "보안 · ARP", tone: "warn" },
        { label: "다음 주제", value: "L4 TCP", tone: "l4" },
      ],
    },
    {
      title: "L2·L3 결합점",
      body: "L2(이더넷·MAC)와 L3(IP)는 계층이 나뉘어 있지만 함께 동작할 때 맞물리는 지점이 있다. ARP가 바로 IP와 MAC을 잇는 결합 지점이다.",
      key: "ARP는 L2(MAC)와 L3(IP)가 맞물리는 지점이다.",
      changed: [["+", "ARP (L2 ↔ L3 결합)"]],
      focus: ["l2-nic", "l3-ip", "arp-bridge"],
      entities: [
        ...s1Stack,
        s1Arp,
        flow("ip-mac", [[2.2, 1.5, 1.45], [2.2, 1.5, 0.52]], "warn", "IP ↔ MAC"),
      ],
      tiles: [
        { label: "L3 주소", value: "IP", tone: "l3" },
        { label: "L2 주소", value: "MAC (NIC)", tone: "l2" },
      ],
    },
    {
      title: "브로드캐스트",
      body: "ARP를 이해하려면 브로드캐스트를 알아야 한다. 특히 무선은 전파를 공중에 뿌리므로 기본이 브로드캐스트이며, 이것이 ARP와 결합하면 보안 취약점이 된다.",
      changed: [["+", "무선 · LAN 브로드캐스트 확산"]],
      focus: ["l2-nic", "arp-bridge", "peer-a", "peer-b"],
      entities: [
        plate("bc-area", [-1.2, -0.6], [8.0, 8.0], "warn", "브로드캐스트 영역"),
        ...s1Stack,
        s1Arp,
        s1PeerA,
        s1PeerB,
        flow("bc-a", [[1.4, 3.0, 0.3], topOf(s1PeerA, 0.15)], "req", "브로드캐스트"),
        flow("bc-b", [[3.2, 3.0, 0.3], topOf(s1PeerB, 0.15)], "req", "전파 확산"),
      ],
      tiles: [
        { label: "무선 특성", value: "기본이 브로드캐스트", tone: "warn" },
        { label: "보안 위험", value: "L1·L2 노출 + ARP", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 2절: ARP와 게이트웨이 MAC 문제
const s2Pc = host("pc", [-1.4, 4.8], "내 PC", { sub: "192.168.0.10", labelPos: "front" });
const s2Ssd = box("ssd", [-1.8, 1.0, 0], [1.6, 1.6, 0.8], "neutral", "SSD 설정", {
  sub: "GW: .0.1",
});
const s2Gw = router("gw", [5.2, -0.8], "게이트웨이", { sub: "192.168.0.1", labelPos: "front" });
const s2GwNic = (sub: string, tone: Tone, alert = false) =>
  box("gw-nic", [5.3, 2.7, 0], [1.5, 1.5, 0.55], tone, "GW NIC", {
    icon: "nic",
    sub,
    emphasis: alert ? "alert" : "normal",
    labelPos: "front",
  });
const s2Table = (macText: string, macTone: Tone) =>
  shelf(
    "arp-tbl",
    [1.6, 5.8, 0],
    [
      { text: ".0.1", tone: "l3" },
      { text: macText, tone: macTone },
    ],
    { cell: 1.4, label: "ARP 테이블 (IP → MAC)" },
  );

const s2Cables = [
  cable("ssd-pc", baseOf(s2Ssd), baseOf(s2Pc), { style: "dashed" }),
  cable("pc-gw", baseOf(s2Pc), baseOf(s2Gw)),
  cable("gw-nic-link", baseOf(s2Gw), [6.05, 3.45, 0], { style: "dashed" }),
];

const scene2: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "부팅과 설정",
      body: "PC를 켜면 SSD에서 내 IP(192.168.0.10), 서브넷 마스크, 게이트웨이 IP(192.168.0.1)를 읽는다. 내 NIC의 MAC은 알지만 설정 파일에는 게이트웨이 MAC이 없다.",
      changed: [["+", "SSD에서 IP · GW IP 로드"], ["~", "게이트웨이 MAC: 미상"]],
      focus: ["ssd", "pc", "arp-tbl"],
      entities: [
        s2Pc,
        s2Ssd,
        s2Gw,
        s2GwNic("MAC AA:BB", "l2"),
        ...s2Cables,
        s2Table("???", "warn"),
        flow("boot", [topOf(s2Ssd, 0.1), topOf(s2Pc, 0.15)], "l3", "IP · GW IP"),
      ],
      tiles: [
        { label: "알고 있는 값", value: "GW IP (192.168.0.1)", tone: "l3" },
        { label: "모르는 값", value: "GW MAC", tone: "warn" },
      ],
    },
    {
      title: "NIC 교체 가능",
      body: "게이트웨이도 NIC를 가진 호스트이므로 NIC를 바꾸면 MAC 주소도 바뀐다. 디스크에 고정 저장해 두면 바뀐 실제 MAC과 어긋나 통신할 수 없다.",
      changed: [["~", "GW NIC 교체: AA:BB → CC:DD"]],
      focus: ["gw", "gw-nic"],
      entities: [
        s2Pc,
        s2Ssd,
        s2Gw,
        s2GwNic("CC:DD (교체)", "warn", true),
        ...s2Cables,
        s2Table("AA:BB?", "bad"),
        tag("mismatch", above(s2Gw, 0.9), "고정 저장 시 불일치", "bad"),
      ],
      tiles: [
        { label: "NIC 교체 시", value: "MAC 변경됨", tone: "warn" },
        { label: "해결 방식", value: "실행 중 동적 조회", tone: "l2" },
      ],
    },
    {
      title: "ARP Request",
      body: "그래서 IP와 MAC 짝을 실행 중에 동적으로 알아낸다. PC가 게이트웨이 MAC을 묻는 ARP Request를 브로드캐스트로 보낸다. (반대로 MAC→IP는 RARP다.)",
      changed: [["+", "ARP Request (브로드캐스트)"]],
      focus: ["pc", "gw"],
      entities: [
        s2Pc,
        s2Ssd,
        s2Gw,
        s2GwNic("MAC CC:DD", "l2"),
        ...s2Cables,
        s2Table("조회 중", "warn"),
        flow("arp-req", [topOf(s2Pc, 0.15), [2.4, 2.2, 1.8], topOf(s2Gw, 0.15)], "req", "192.168.0.1 MAC?"),
      ],
      tiles: [
        { label: "ARP", value: "IP → MAC", tone: "req" },
        { label: "RARP", value: "MAC → IP", tone: "neutral" },
      ],
    },
    {
      title: "Reply · 갱신",
      body: "게이트웨이가 ARP Reply로 자기 MAC(CC:DD)을 알려 주면 PC는 ARP 테이블을 동적으로 갱신한다. 다만 Reply를 의심 없이 믿는 점이 스푸핑의 출발점이 된다.",
      key: "ARP는 IP로 MAC을 동적으로 알아내며, Reply를 검증 없이 받아들인다.",
      changed: [["+", "ARP Reply (CC:DD)"], ["~", "ARP 테이블 동적 갱신"]],
      focus: ["gw", "pc", "arp-tbl"],
      entities: [
        s2Pc,
        s2Ssd,
        s2Gw,
        s2GwNic("MAC CC:DD", "l2"),
        ...s2Cables,
        s2Table("CC:DD", "l2"),
        flow("arp-rep", [topOf(s2Gw, 0.15), [2.4, 2.2, 1.8], topOf(s2Pc, 0.15)], "res", "Reply · CC:DD"),
      ],
      tiles: [
        { label: "ARP 테이블", value: ".0.1 → CC:DD (동적)", tone: "l2" },
        { label: "취약점", value: "Reply 검증 없음", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 3절: ARP 테이블 확인 (arp -a)
const s3Pc = host("pc", [-3.2, 2.8], "내 PC", { sub: "arp -a", labelPos: "front" });
const s3RowMc = box("row-mc", [0, 0, 0], [4.6, 2.8, 0.52], "neutral", "224.0.0.x · 239.255…", {
  footprint: false,
});
const s3RowBc = box("row-bc", [0, 0, 1.15], [4.6, 2.8, 0.52], "warn", "192.168.50.255", {
  footprint: false,
});
const s3RowLan = box("row-lan", [0, 0, 2.3], [4.6, 2.8, 0.52], "l2", "192.168.50.2, .3", {
  footprint: false,
});
const s3RowGw = box("row-gw", [0, 0, 3.45], [4.6, 2.8, 0.52], "l3", "192.168.50.1 (GW)", {
  footprint: false,
});
const s3Leg = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.6, 0.3, z], [6.1, -0.7, z], text, tone);

const s3All: Entity[] = [
  s3Pc,
  s3RowMc,
  s3RowBc,
  s3RowLan,
  s3RowGw,
  s3Leg("lg-gw", 3.7, "70-5d-…-38 · 동적 (게이트웨이)", "l3"),
  s3Leg("lg-lan", 2.55, "84-25-… · 동적 (같은 LAN 호스트)", "l2"),
  s3Leg("lg-bc", 1.4, "ff-ff-ff-ff-ff-ff · 정적 (브로드캐스트)", "warn"),
  s3Leg("lg-mc", 0.25, "01-00-5e-… · 정적 (멀티캐스트)", "neutral"),
];

const scene3: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "arp -a 조회",
      body: "명령 프롬프트에 arp -a를 입력하면 IP 주소마다 물리적 주소(MAC)가 짝지어진 ARP 테이블이 출력된다. 동적 항목과 정적 항목이 함께 들어 있다.",
      changed: [["+", "ARP 테이블 4종 항목 조회"]],
      entities: [
        ...s3All,
        flow("cmd", [topOf(s3Pc, 0.1), [0, 2.0, 2.0]], "l3", "arp -a"),
      ],
      tiles: [
        { label: "명령어", value: "arp -a", tone: "l3" },
        { label: "구성", value: "IP · MAC · 유형(동적/정적)" },
      ],
    },
    {
      title: "게이트웨이 필수",
      body: "끝자리가 1인 192.168.50.1은 보통 게이트웨이(공유기)다. 인터넷이 된다면 게이트웨이와 통신 중이므로 이 동적 항목은 표에 반드시 있다. 같은 LAN 호스트(.2, .3)도 통신하면 동적으로 쌓인다.",
      key: "인터넷이 되는 PC의 arp -a에는 게이트웨이 동적 항목이 반드시 있다.",
      changed: [["+", "동적 항목: 게이트웨이 · LAN 호스트"]],
      focus: ["row-gw", "row-lan", "lg-gw", "lg-lan"],
      entities: s3All,
      tiles: [
        { label: "게이트웨이", value: ".50.1 · 동적 (필수)", tone: "l3" },
        { label: "LAN 호스트", value: ".50.2, .3 · 동적", tone: "l2" },
      ],
    },
    {
      title: "정적 항목",
      body: ".255는 이 네트워크 전체를 가리키는 브로드캐스트(ff-ff-ff-ff-ff-ff)다. 224.0.0.x와 239.255.255.250은 IPv4 멀티캐스트용 MAC(01-00-5e-…)으로 정적 등록되어 있다.",
      changed: [["+", "정적 항목: 브로드캐스트 · 멀티캐스트"]],
      focus: ["row-bc", "row-mc", "lg-bc", "lg-mc"],
      entities: s3All,
      tiles: [
        { label: "브로드캐스트", value: "ff-ff-ff-ff-ff-ff (정적)", tone: "warn" },
        { label: "멀티캐스트", value: "01-00-5e-… (정적)", tone: "neutral" },
      ],
    },
  ],
};

// =========================================================================== 4절: ARP Request와 Reply 흐름
const s4Pc = host("pc", [-2.2, 5.2], "PC", { sub: "5.5.5.50", labelPos: "front" });
const s4SwAcc = sw("sw-acc", [0.8, 3.0], "액세스", { sub: "L2 스위치" });
const s4SwDist = sw("sw-dist", [3.6, 0.8], "디스트리뷰션", { sub: "스위치" });
const s4Gw = router("gw", [6.6, -1.4], "라우터 R", { sub: "5.5.5.1 (GW)", labelPos: "front" });
const s4Dhcp = server("dhcp", [6.2, 3.6], "DHCP", {
  sub: "5.5.5.100",
  size: [1.5, 1.5, 1.5],
  tone: "neutral",
  labelPos: "front",
});

const s4Cables = [
  cable("pc-acc", baseOf(s4Pc), baseOf(s4SwAcc)),
  cable("acc-dist", baseOf(s4SwAcc), baseOf(s4SwDist)),
  cable("dist-gw", baseOf(s4SwDist), baseOf(s4Gw)),
  cable("dist-dhcp", baseOf(s4SwDist), baseOf(s4Dhcp), { style: "dashed" }),
];
const s4Base: Entity[] = [s4Pc, s4SwAcc, s4SwDist, s4Gw, s4Dhcp, ...s4Cables];

const s4Tbl = (mac: string, tone: Tone) =>
  shelf(
    "arp-tbl",
    [0.8, 6.4, 0],
    [
      { text: "5.5.5.1", tone: "l3" },
      { text: mac, tone },
    ],
    { cell: 1.45, label: "PC ARP 테이블" },
  );

const s4PcTop = topOf(s4Pc, 0.15);
const s4AccTop = topOf(s4SwAcc, 0.2);
const s4DistTop = topOf(s4SwDist, 0.2);
const s4GwTop = topOf(s4Gw, 0.15);
const s4DhcpTop = topOf(s4Dhcp, 0.15);

const scene4: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "DHCP 설정",
      body: "전원을 켠 PC(5.5.5.50)는 DHCP(5.5.5.100)에서 내 IP와 게이트웨이 IP(5.5.5.1)를 받았다. 하지만 게이트웨이 MAC은 아직 비어 있어 프레임을 만들 수 없다.",
      changed: [["+", "IP 5.5.5.50 · GW 5.5.5.1 할당"]],
      focus: ["dhcp", "pc", "arp-tbl"],
      entities: [
        ...s4Base,
        s4Tbl("???", "warn"),
        flow("dhcp-cfg", [s4DhcpTop, s4DistTop, s4AccTop, s4PcTop], "l3", "GW = 5.5.5.1"),
      ],
      tiles: [
        { label: "내 IP", value: "5.5.5.50", tone: "l3" },
        { label: "GW MAC", value: "비어 있음", tone: "warn" },
      ],
    },
    {
      title: "①~④ Request",
      body: "PC가 목적지 MAC을 ff:ff:ff:ff:ff:ff로 적어 ARP Request를 브로드캐스트한다. 액세스·디스트리뷰션 스위치를 타고 같은 LAN(VLAN) 전체와 게이트웨이 R까지 퍼진다.",
      changed: [["+", "ARP Request (브로드캐스트)"]],
      focus: ["pc", "sw-acc", "sw-dist", "gw"],
      entities: [
        ...s4Base,
        s4Tbl("대기", "warn"),
        flow("req-gw", [s4PcTop, s4AccTop, s4DistTop, s4GwTop], "req", "①~④ Request · D=ff:ff…"),
        flow("req-bc", [s4DistTop, s4DhcpTop], "req", "LAN 전체 확산"),
      ],
      tiles: [
        { label: "전달 방식", value: "브로드캐스트", tone: "req" },
        { label: "질문", value: "5.5.5.1 MAC 누구?", tone: "l2" },
      ],
    },
    {
      title: "⑤ Reply",
      body: "5.5.5.1인 게이트웨이 R만 응답한다. 이때는 브로드캐스트가 아니라 D MAC = PC, S MAC = R로 요청한 PC만 콕 집어 보내는 유니캐스트다.",
      changed: [["+", "ARP Reply (유니캐스트)"]],
      focus: ["gw", "pc"],
      entities: [
        ...s4Base,
        s4Tbl("수신 중", "res"),
        flow("rep-pc", [s4GwTop, s4DistTop, s4AccTop, s4PcTop], "res", "⑤ Reply · D=PC, S=R"),
      ],
      tiles: [
        { label: "전달 방식", value: "유니캐스트 (D=PC)", tone: "res" },
        { label: "응답자", value: "라우터 R (5.5.5.1)", tone: "l3" },
      ],
    },
    {
      title: "⑥ 테이블 갱신",
      body: "PC가 비어 있던 ARP 테이블의 5.5.5.1 칸에 R의 MAC을 채운다. 이제야 외부로 나가는 프레임의 L2 헤더를 완성할 수 있다.",
      changed: [["~", "ARP 테이블: 5.5.5.1 → R MAC"]],
      focus: ["pc", "arp-tbl"],
      entities: [
        ...s4Base,
        s4Tbl("R MAC", "l2"),
        tag("ready", above(s4Pc, 1.0), "인터넷 통신 준비 완료", "l4"),
      ],
      tiles: [
        { label: "ARP 테이블", value: "5.5.5.1 → R의 MAC", tone: "l2" },
        { label: "상태", value: "통신 가능", tone: "l4" },
      ],
    },
    {
      title: "외부행 MAC",
      body: "구글(8.8.8.8)로 데이터를 보낼 때 L3 목적지 IP는 8.8.8.8이지만 우리 대역(5.5.5.x) 밖이다. 게이트웨이가 포워딩해야 나가므로 L2 목적지 MAC은 반드시 게이트웨이 R이어야 한다.",
      key: "Request는 브로드캐스트, Reply는 유니캐스트. 외부행 프레임의 목적지 MAC은 항상 게이트웨이다.",
      changed: [["+", "L3 D=8.8.8.8 · L2 D=R MAC"]],
      focus: ["pc", "gw", "arp-tbl"],
      entities: [
        ...s4Base,
        s4Tbl("R MAC", "l2"),
        flow("ext-out", [s4PcTop, s4AccTop, s4DistTop, s4GwTop], "l3", "IP 8.8.8.8 · MAC R"),
        tag("hdr", [1.0, 0.2, 2.2], "L3 D: 8.8.8.8 | L2 D: R의 MAC", "l2"),
      ],
      tiles: [
        { label: "L3 목적지 IP", value: "8.8.8.8", tone: "l3" },
        { label: "L2 목적지 MAC", value: "게이트웨이 R", tone: "l2" },
      ],
    },
  ],
};

// =========================================================================== 5절: 거짓 Reply: ARP 스푸핑과 MITM
type SpoofMode = "normal" | "oneway" | "mitm";
const s5Victim = host("victim", [-2.0, 4.4], "피해자", { sub: "5.5.5.50", labelPos: "front" });
const s5Gw = router("gw", [2.6, 1.2], "게이트웨이 R", { sub: "5.5.5.1" });
const s5Naver = server("naver", [6.6, -1.8], "네이버", { sub: "9.9.9.9", labelPos: "front" });
const s5Atk = attacker("atk", [2.6, 5.4], "공격자 PC#2", { sub: "5.5.5.52", labelPos: "front" });

const s5VTop = topOf(s5Victim, 0.15);
const s5GTop = topOf(s5Gw, 0.2);
const s5NTop = topOf(s5Naver, 0.15);
const s5ATop = topOf(s5Atk, 0.15);

const s5VTbl = (mac: string, tone: Tone) =>
  shelf(
    "v-tbl",
    [-2.0, 7.2, 0],
    [
      { text: ".1", tone: "l3" },
      { text: mac, tone },
    ],
    { cell: 1.35, label: "피해자 ARP표" },
  );

const s5RTbl = (mac: string, tone: Tone) =>
  shelf(
    "r-tbl",
    [5.8, 2.2, 0],
    [
      { text: ".50", tone: "l3" },
      { text: mac, tone },
    ],
    { cell: 1.35, label: "라우터 ARP표" },
  );

const s5Cables = (spoofV: boolean, spoofR: boolean): Entity[] => [
  cable("v-g", baseOf(s5Victim), baseOf(s5Gw), { style: spoofV && spoofR ? "dashed" : "cable" }),
  cable("g-n", baseOf(s5Gw), baseOf(s5Naver)),
  cable("v-a", baseOf(s5Victim), baseOf(s5Atk), { style: spoofV ? "bad" : "dashed" }),
  cable("a-g", baseOf(s5Atk), baseOf(s5Gw), { style: spoofR ? "bad" : "dashed" }),
];

const scene5: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "attack",
      label: "ARP 테이블 오염 범위",
      options: [
        { value: "normal", label: "정상 (오염 없음)" },
        { value: "oneway", label: "피해자만 오염" },
        { value: "mitm", label: "양방향 오염 (MITM)" },
      ],
    },
  ],
  defaults: { attack: "mitm" },
  steps: ({ attack }) => {
    const mode = attack as SpoofMode;
    const base = (sv: boolean, sr: boolean, vMac: string, vTone: Tone, rMac: string, rTone: Tone): Entity[] => [
      s5Victim,
      s5Gw,
      s5Naver,
      s5Atk,
      ...s5Cables(sv, sr),
      s5VTbl(vMac, vTone),
      s5RTbl(rMac, rTone),
    ];

    const compareStep = (): Step => {
      if (mode === "normal") {
        return {
          title: "경로 비교",
          body: "양쪽 ARP 테이블이 모두 정상이다. 요청과 응답 모두 피해자 ↔ 게이트웨이 R ↔ 네이버로 직행하며 공격자는 트래픽을 받지 못한다.",
          controls: ["attack"],
          focus: ["victim", "gw", "naver"],
          entities: [
            ...base(false, false, "R MAC", "l2", "PC MAC", "l2"),
            flow("n-req", [s5VTop, s5GTop, s5NTop], "req", "정상 요청 (D MAC R)"),
            flow("n-res", [s5NTop, [4.6, 0.2, 1.8], s5GTop, [0.3, 3.2, 1.8], s5VTop], "res", "정상 응답"),
          ],
          tiles: [
            { label: "요청 경로", value: "피해자 → R → 네이버", tone: "req" },
            { label: "응답 경로", value: "네이버 → R → 피해자", tone: "res" },
            { label: "MITM", value: "실패 (정상)", tone: "l4" },
          ],
        };
      }
      if (mode === "oneway") {
        return {
          title: "경로 비교",
          body: "피해자 ARP 테이블만 속이면 요청은 공격자를 거치지만, 라우터 R의 ARP 테이블은 정상이라 응답은 피해자에게 바로 돌아간다. 응답까지 가로채려면 라우터도 속여야 한다.",
          controls: ["attack"],
          focus: ["victim", "atk", "r-tbl"],
          entities: [
            ...base(true, false, "PC#2", "bad", "PC MAC", "l2"),
            flow("o-req", [s5VTop, s5ATop, s5GTop, s5NTop], "bad", "요청만 우회 (D MAC PC#2)"),
            flow("o-res", [s5NTop, s5GTop, s5VTop], "res", "응답은 R → 피해자 직행"),
          ],
          tiles: [
            { label: "요청 경로", value: "공격자 경유", tone: "bad" },
            { label: "응답 경로", value: "R → 피해자 직행", tone: "warn" },
            { label: "MITM", value: "단방향 (불완전)", tone: "warn" },
          ],
        };
      }
      return {
        title: "경로 비교",
        body: "피해자와 라우터 R 양쪽 ARP 테이블을 모두 오염시키면 요청과 응답이 전부 공격자를 통과한다. 공격자는 모든 내용을 열람·변조할 수 있고 피해자는 정상 접속으로 착각한다.",
        key: "L2는 신뢰를 전제한 '집안'이라 거짓 Reply로 양쪽 ARP표를 오염시키면 MITM이 성립한다.",
        controls: ["attack"],
        focus: ["atk", "v-tbl", "r-tbl"],
        entities: [
          ...base(true, true, "PC#2", "bad", "PC#2", "bad"),
          flow("m-req", [s5VTop, s5ATop, s5GTop, s5NTop], "bad", "요청 우회 · 열람/변조"),
          flow("m-res", [s5NTop, [4.6, 0.2, 1.8], s5GTop, [3.1, 3.6, 1.9], s5ATop, [0.3, 5.4, 1.9], s5VTop], "warn", "응답 우회 · 열람/변조"),
          tag("mitm-tag", above(s5Atk, 1.0), "MITM · 열람/변조", "bad"),
        ],
        tiles: [
          { label: "요청 경로", value: "피해자 → PC#2 → R", tone: "bad" },
          { label: "응답 경로", value: "R → PC#2 → 피해자", tone: "bad" },
          { label: "MITM", value: "양방향 완성", tone: "bad" },
        ],
      };
    };

    return [
      {
        title: "정상 상태",
        body: "정상 Reply 뒤 피해자(5.5.5.50)의 ARP 테이블에는 5.5.5.1 → R의 MAC이 적혀 있다. L2는 일단 믿고 보는 '집안' 구조라 응답을 인증하지 않는다.",
        entities: base(false, false, "R MAC", "l2", "PC MAC", "l2"),
        tiles: [
          { label: "피해자 ARP표", value: ".1 → R MAC", tone: "l2" },
          { label: "라우터 ARP표", value: ".50 → PC MAC", tone: "l2" },
        ],
      },
      {
        title: "거짓 Reply",
        body: "같은 LAN의 PC#2(5.5.5.52)가 피해자에게 \"내가 5.5.5.1이고 MAC은 PC#2\"라고 거짓 Reply를 보낸다. 피해자는 확인 없이 기존 항목을 PC#2로 덮어쓴다(ARP 포이즈닝).",
        changed: [["+", "거짓 ARP Reply"], ["~", "피해자 ARP표: R → PC#2"]],
        focus: ["atk", "victim", "v-tbl"],
        entities: [
          ...base(true, false, "PC#2", "bad", "PC MAC", "l2"),
          flow("spoof-v", [s5ATop, s5VTop], "bad", "거짓 Reply: .1 = PC#2"),
        ],
        tiles: [
          { label: "피해자 ARP표", value: ".1 → PC#2 (오염)", tone: "bad" },
          { label: "라우터 ARP표", value: ".50 → PC MAC", tone: "l2" },
        ],
      },
      {
        title: "요청 가로채기",
        body: "피해자가 네이버(9.9.9.9)로 보낼 때 IP 헤더는 정상이지만 L2 목적지 MAC에 PC#2가 들어간다. 프레임이 공격자에게 가고, 공격자는 열람 뒤 진짜 라우터 R로 넘긴다.",
        changed: [["~", "L2 D MAC: R → PC#2"], ["+", "공격자 → R 재전송"]],
        focus: ["victim", "atk", "gw"],
        entities: [
          ...base(true, false, "PC#2", "bad", "PC MAC", "l2"),
          flow("hijack-1", [s5VTop, s5ATop], "bad", "D IP 9.9.9.9 · D MAC PC#2"),
          flow("hijack-2", [s5ATop, s5GTop, s5NTop], "req", "D MAC R로 바꿔 전달"),
        ],
        tiles: [
          { label: "L3 IP 헤더", value: "5.5.5.50 → 9.9.9.9 (유지)", tone: "l3" },
          { label: "L2 MAC 헤더", value: "PC#2 경유로 변조", tone: "bad" },
        ],
      },
      {
        title: "라우터도 오염",
        body: "응답까지 공격자를 거치게 하려면 라우터 R에도 \"5.5.5.50의 MAC은 PC#2\"라는 거짓 Reply를 보내야 한다. 라우터는 응답의 목적지 MAC을 자기 ARP 테이블에서 찾기 때문이다.",
        changed: [["+", "라우터 R에 거짓 Reply"], ["~", "라우터 ARP표: PC → PC#2"]],
        focus: ["atk", "gw", "r-tbl"],
        entities: [
          ...base(true, true, "PC#2", "bad", "PC#2", "bad"),
          flow("spoof-r", [s5ATop, s5GTop], "bad", "거짓 Reply: .50 = PC#2"),
        ],
        tiles: [
          { label: "피해자 ARP표", value: ".1 → PC#2 (오염)", tone: "bad" },
          { label: "라우터 ARP표", value: ".50 → PC#2 (오염)", tone: "bad" },
        ],
      },
      compareStep(),
    ];
  },
};

// =========================================================================== 6절: 와이파이에서 AP 사칭
const s6Yh = host("yh", [-1.6, 5.2], "영희", { sub: "자동 재연결", labelPos: "front" });
const s6RealAp = router("ap-real", [2.4, 0.2], "매장 AP", {
  sub: "SSID: star001",
  meter: { value: 60, max: 100, label: "신호 60%", tone: "l3" },
});
const s6Net = cloud("net", [6.2, -1.2], "인터넷");
const s6Phone = box("phone", [6.2, 4.4, 0], [1.2, 1.2, 1.1], "l2", "길동 폰", {
  sub: "USB 테더링",
  labelPos: "front",
});

const scene6: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "range",
      id: "power",
      label: "길동 가짜 AP(star001) 신호 세기",
      min: 20,
      max: 100,
      step: 10,
      unit: "%",
    },
  ],
  defaults: { power: 90 },
  steps: ({ power }) => {
    const p = Number(power);
    const hijacked = p > 60;
    const mkAtk = (showMeter: boolean, sub: string) =>
      attacker("atk", [2.6, 5.4], "길동 노트북", {
        sub,
        labelPos: "front",
        emphasis: showMeter && hijacked ? "alert" : "normal",
        meter: showMeter
          ? { value: p, max: 100, label: `신호 ${p}%`, tone: hijacked ? "bad" : "warn" }
          : undefined,
      });

    const env = (atkNode: Entity, yhReal: "dashed" | "bad", yhAtk: "dashed" | "bad"): Entity[] => [
      plate("cafe", [-2.4, -1.6], [10.4, 9.2], "neutral", "별다방 (무선 브로드캐스트 공간)"),
      s6Yh,
      s6RealAp,
      s6Net,
      atkNode,
      s6Phone,
      cable("yh-real", baseOf(s6Yh), baseOf(s6RealAp), { style: yhReal }),
      cable("real-net", baseOf(s6RealAp), baseOf(s6Net)),
      cable("yh-atk", baseOf(s6Yh), [3.4, 6.2, 0], { style: yhAtk }),
      cable("atk-phone", [3.4, 6.2, 0], baseOf(s6Phone)),
      cable("phone-net", baseOf(s6Phone), baseOf(s6Net), { style: "dashed" }),
    ];

    const yTop = topOf(s6Yh, 0.15);
    const rTop = topOf(s6RealAp, 0.2);
    const nTop = topOf(s6Net, 0.2);
    const aTop: P3 = [3.4, 6.2, 1.35];
    const phTop = topOf(s6Phone, 0.15);

    return [
      {
        title: "무선 브로드캐스트",
        body: "카페에서 영희는 매장 AP(star001)로 인터넷을 쓴다. 무선은 전파가 공중에 퍼져 기본이 브로드캐스트다. 길동은 자기 인터넷을 휴대폰 USB 테더링으로 미리 확보한다.",
        entities: [
          ...env(mkAtk(false, "무선 랜카드 장착"), "dashed", "dashed"),
          flow("norm-wifi", [yTop, rTop, nTop], "res", "정상 트래픽 (star001)"),
        ],
        tiles: [
          { label: "매장 AP", value: "star001 (60%)", tone: "l3" },
          { label: "길동 회선", value: "휴대폰 USB 테더링", tone: "l2" },
        ],
      },
      {
        title: "끊기 신호 위조",
        body: "길동이 매장 AP인 척 \"연결을 끊어야 해\"라는 관리 프레임(Deauth)을 영희에게 보낸다. 영희 단말은 진짜 AP에서 왔는지 구분하지 못하고 연결이 끊긴다.",
        changed: [["+", "위조 연결 해제 신호 (Deauth)"], ["-", "영희 ↔ 매장 AP 단절"]],
        focus: ["atk", "yh"],
        entities: [
          ...env(mkAtk(false, "AP 사칭 중"), "bad", "bad"),
          flow("deauth", [aTop, yTop], "bad", "가짜 끊기 신호 (Deauth)"),
          tag("disc", above(s6Yh, 1.0), "와이파이 끊김", "bad"),
        ],
        tiles: [
          { label: "영희 상태", value: "연결 끊김 (속음)", tone: "bad" },
          { label: "보완 기술", value: "802.11w PMF · WPA3 (보충)", tone: "l4" },
        ],
      },
      {
        title: "동일 SSID AP",
        body: "길동은 노트북을 AP처럼 동작시키고 SSID를 똑같이 star001로 띄운다(Evil Twin). 같은 공간에 이름이 같은 AP가 두 개 생겼다.",
        changed: [["+", "가짜 AP: SSID star001"]],
        focus: ["atk", "ap-real"],
        entities: [
          ...env(mkAtk(true, "가짜 AP · star001"), "dashed", "dashed"),
          tag("twin-1", above(s6RealAp, 1.4), "진짜 star001", "l3"),
          tag("twin-2", [3.4, 6.2, 2.7], "가짜 star001", "bad"),
        ],
        tiles: [
          { label: "매장 AP", value: "star001 · 60%", tone: "l3" },
          { label: "가짜 AP", value: `star001 · ${p}%`, tone: hijacked ? "bad" : "warn" },
        ],
      },
      {
        title: "센 신호로 붙음",
        body: hijacked
          ? `길동의 가짜 AP 신호(${p}%)가 매장 AP(60%)보다 세다. 자동 재연결된 영희의 트래픽은 길동 노트북 → USB 테더링 → 인터넷으로 흘러 무선판 MITM이 완성된다.`
          : `가짜 AP 신호(${p}%)가 매장 AP(60%)보다 약하거나 같다. 영희 단말은 신호가 센 매장 진짜 AP에 다시 붙는다. 슬라이더를 70% 이상으로 올려 보자.`,
        key: "무선은 끊기면 같은 SSID 중 신호가 더 센 AP에 자동으로 붙는다.",
        changed: hijacked
          ? [["~", `영희 → 가짜 AP(${p}%) 연결`], ["+", "무선 MITM 성립"]]
          : [["~", "영희 → 매장 AP(60%) 유지"]],
        controls: ["power"],
        focus: hijacked ? ["yh", "atk", "phone"] : ["yh", "ap-real"],
        entities: [
          ...env(mkAtk(true, "가짜 AP · star001"), hijacked ? "dashed" : "dashed", hijacked ? "bad" : "dashed"),
          hijacked
            ? flow("evil-mitm", [yTop, aTop, phTop, nTop], "bad", "길동 경유 · 열람/변조")
            : flow("safe-re", [yTop, rTop, nTop], "res", "매장 AP(60%) 재연결"),
        ],
        tiles: [
          { label: "매장 AP 신호", value: "60%", tone: "l3" },
          { label: "가짜 AP 신호", value: `${p}%`, tone: hijacked ? "bad" : "warn" },
          { label: "영희 연결 대상", value: hijacked ? "길동 노트북 (MITM)" : "매장 AP (정상)", tone: hijacked ? "bad" : "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절: 공공장소 대책과 다른 MITM 사례
const s7Me = host("me", [-1.8, 4.8], "내 노트북", { labelPos: "front" });
const s7Pub = router("pub-ap", [2.0, 6.0], "공공 Wi-Fi", {
  tone: "bad",
  emphasis: "dim",
  sub: "사칭 위험",
  labelPos: "front",
});
const s7Phone = box("phone", [1.6, 2.0, 0], [1.3, 1.3, 1.1], "l4", "내 휴대폰", {
  sub: "USB 테더링",
});
const s7Tower = server("tower", [5.2, -0.8], "통신사 기지국", {
  size: [1.6, 1.6, 2.2],
  tone: "l3",
  labelPos: "front",
});
const s7Femto = attacker("femto", [5.2, 3.6], "가짜 펨토셀", {
  sub: "불법 초소형 기지국",
  labelPos: "front",
});
const s7Clone = attacker("clone", [-1.6, 5.0], "복제 유심", {
  sub: "예전 수법 · 현재 차단",
  labelPos: "front",
});

// 4단계: 같은 건물 L2 공유
const s7B1 = sw("sw-b1", [2.2, 2.2], "지하 L2 스위치", { sub: "같은 통신사 회선" });
const s7F5 = host("f5", [5.8, -0.8], "5층 사무실", { sub: "070 IP폰 사용", tone: "l3", labelPos: "front" });
const s7F3 = attacker("f3", [-1.6, 5.0], "3층 공격자", { sub: "같은 L2 도메인", labelPos: "front" });
const s7Telco = cloud("telco", [5.8, 4.8], "외부 통신망");

const scene7: SceneDef = {
  badge: "비교",
  steps: () => [
    {
      title: "USB 테더링",
      body: "공공 와이파이와 카페 무료 와이파이는 SSID 사칭 위험이 크다. 공공장소에서는 휴대폰을 USB 선으로 연결하는 유선 테더링이 안전한 대책이다.",
      key: "공공장소에서는 공공 와이파이 대신 휴대폰 유선(USB) 테더링을 쓴다.",
      changed: [["-", "공공 Wi-Fi 회피"], ["+", "USB 유선 테더링"]],
      focus: ["me", "phone", "tower"],
      entities: [
        s7Me,
        s7Pub,
        s7Phone,
        s7Tower,
        cable("me-ph", baseOf(s7Me), baseOf(s7Phone)),
        cable("ph-tw", baseOf(s7Phone), baseOf(s7Tower), { style: "dashed" }),
        flow("usb-go", [topOf(s7Me, 0.15), topOf(s7Phone, 0.15), topOf(s7Tower, 0.15)], "res", "USB 테더링"),
      ],
      tiles: [
        { label: "권장 대책", value: "휴대폰 USB 테더링", tone: "l4" },
        { label: "회피 대상", value: "공공 · 무료 Wi-Fi", tone: "bad" },
      ],
    },
    {
      title: "가짜 중계기",
      body: "유선 테더링에도 한계가 있다. 휴대폰이 붙는 통신사 중계기 자체가 가짜(불법 펨토셀)라면 단말 차원에서 막기 어렵고 대규모 MITM으로 이어진다.",
      changed: [["+", "불법 초소형 기지국 (가짜 펨토셀)"]],
      focus: ["phone", "femto"],
      entities: [
        s7Me,
        s7Phone,
        { ...s7Tower, emphasis: "dim" },
        s7Femto,
        cable("me-ph", baseOf(s7Me), baseOf(s7Phone)),
        cable("ph-fm", baseOf(s7Phone), baseOf(s7Femto), { style: "bad" }),
        cable("fm-tw", baseOf(s7Femto), baseOf(s7Tower), { style: "bad" }),
        flow("femto-mitm", [topOf(s7Me, 0.15), topOf(s7Phone, 0.15), topOf(s7Femto, 0.15), topOf(s7Tower, 0.15)], "bad", "가짜 기지국 MITM"),
      ],
      tiles: [
        { label: "테더링 한계", value: "가짜 중계기(펨토셀)", tone: "bad" },
        { label: "사례 (보충)", value: "불법 초소형 기지국 악용", tone: "warn" },
      ],
    },
    {
      title: "유심 복제",
      body: "예전에는 같은 중계기에 복제된 유심이 두 개 붙으면 철수에게 가는 문자를 길동도 함께 받는 취약점이 있었다. 현재는 통신망에서 차단된다.",
      changed: [["+", "동일 기지국 내 복제 유심 (예전)"]],
      focus: ["tower", "phone", "clone"],
      entities: [
        s7Clone,
        { ...s7Phone, label: "철수 폰", sub: "원본 유심", tone: "l3" },
        s7Tower,
        cable("tw-ph", baseOf(s7Tower), baseOf(s7Phone), { style: "dashed" }),
        cable("tw-cl", baseOf(s7Tower), baseOf(s7Clone), { style: "bad" }),
        flow("sms-orig", [topOf(s7Tower, 0.15), topOf(s7Phone, 0.15)], "res", "문자 수신"),
        flow("sms-dup", [topOf(s7Tower, 0.15), topOf(s7Clone, 0.15)], "warn", "복제 폰 동시 수신 (예전)"),
      ],
      tiles: [
        { label: "경로", value: "같은 중계기 + 복제 유심", tone: "warn" },
        { label: "현재", value: "차단됨", tone: "l4" },
      ],
    },
    {
      title: "건물 L2 공유",
      body: "오피스 빌딩의 같은 통신사 회선은 지하 주차장 L2 스위치에 모인다. 장비 보안이 약하면 3층이 같은 L2에 묶인 5층에 MITM을 걸어 070 IP폰을 도청하거나 국제전화를 도용할 수 있다.",
      changed: [["+", "지하 L2 스위치 공유 (3층 ↔ 5층)"]],
      focus: ["f3", "sw-b1", "f5"],
      entities: [
        plate("bldg", [-2.4, -1.6], [10.4, 8.8], "neutral", "오피스 빌딩 (같은 L2 공유)"),
        s7B1,
        s7F5,
        s7F3,
        s7Telco,
        cable("f5-b1", baseOf(s7F5), baseOf(s7B1)),
        cable("f3-b1", baseOf(s7F3), baseOf(s7B1), { style: "bad" }),
        cable("b1-tel", baseOf(s7B1), baseOf(s7Telco)),
        flow("voip-tap", [topOf(s7F5, 0.15), topOf(s7B1, 0.2), topOf(s7F3, 0.15), topOf(s7B1, 0.2), topOf(s7Telco, 0.2)], "bad", "070 도청 · 국제전화 도용"),
      ],
      tiles: [
        { label: "공유 지점", value: "지하 L2 스위치", tone: "l2" },
        { label: "피해", value: "IP폰 도청 · 요금 폭탄", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 8절: ARP 스푸핑을 보안에 쓴 NAC
type NacMethod = "nac" | "dot1x";
const s8Db = db("mac-db", [-1.8, 1.0], "IP·MAC DB", { sub: "허가 단말 목록" });
const s8Probe = box("probe", [-1.6, 5.2, 0], [1.7, 1.7, 1.2], "warn", "NAC 프로브", {
  icon: "firewall",
  sub: "트래픽 감시",
  labelPos: "front",
});
const s8Rogue = attacker("rogue", [2.4, 6.2], "미등록 PC", { sub: "비인가 MAC", labelPos: "front" });
const s8Gw = router("gw", [6.0, -0.8], "게이트웨이", { labelPos: "front" });

const s8Sw = (meterVal: number, meterLabel: string, meterTone: Tone, alert = false) =>
  sw("l2sw", [2.2, 2.4], "L2 스위치", {
    tone: alert ? "bad" : "l2",
    emphasis: alert ? "alert" : "normal",
    meter: { value: meterVal, max: 100, label: meterLabel, tone: meterTone },
  });

const s8Cables = (badSw = false): Entity[] => [
  cable("db-pr", baseOf(s8Db), baseOf(s8Probe), { style: "dashed" }),
  cable("pr-sw", baseOf(s8Probe), [3.3, 3.05, 0], { style: badSw ? "bad" : "cable" }),
  cable("rg-sw", baseOf(s8Rogue), [3.3, 3.05, 0], { style: "bad" }),
  cable("sw-gw", [3.3, 3.05, 0], baseOf(s8Gw), { style: badSw ? "bad" : "cable" }),
];

const scene8: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "method",
      label: "비인가 단말 차단 방식",
      options: [
        { value: "nac", label: "ARP 스푸핑 NAC (구식)" },
        { value: "dot1x", label: "IEEE 802.1X + RADIUS (표준)" },
      ],
    },
  ],
  defaults: { method: "nac" },
  steps: ({ method }) => {
    const m = method as NacMethod;
    const swTop: P3 = [3.3, 3.05, 0.8];
    const prTop = topOf(s8Probe, 0.15);
    const dbTop = topOf(s8Db, 0.15);
    const rgTop = topOf(s8Rogue, 0.15);
    const gwTop = topOf(s8Gw, 0.15);

    const compareStep = (): Step => {
      if (m === "dot1x") {
        const rad = db("mac-db", [-1.8, 1.0], "RADIUS 서버", { sub: "사용자 인증 (표준)", tone: "l4" });
        const authSw = s8Sw(18, "스위치 안정", "l4", false);
        return {
          title: "부작용 vs 표준",
          body: "오늘날 표준인 IEEE 802.1X는 접속 단계에서 스위치·AP가 RADIUS 서버와 대조해 인증된 사용자만 포트를 연다. 공격 트래픽을 뿌리지 않아 스위치 장애가 생기지 않는다.",
          key: "접속 통제의 표준은 ARP 스푸핑이 아니라 802.1X(RADIUS) 사용자 인증이다.",
          controls: ["method"],
          focus: ["mac-db", "l2sw", "rogue"],
          entities: [
            rad,
            authSw,
            s8Rogue,
            s8Gw,
            cable("rad-sw", baseOf(rad), [3.3, 3.05, 0]),
            cable("rg-sw", baseOf(s8Rogue), [3.3, 3.05, 0], { style: "bad" }),
            cable("sw-gw", [3.3, 3.05, 0], baseOf(s8Gw)),
            flow("auth-chk", [swTop, topOf(rad, 0.15)], "l4", "RADIUS 인증 대조"),
            flow("auth-deny", [rgTop, swTop], "bad", "미인증 포트 차단", { fail: true }),
          ],
          tiles: [
            { label: "방식", value: "802.1X + RADIUS (보충)", tone: "l4" },
            { label: "스위치 상태", value: "정상 · 안정", tone: "l4" },
          ],
        };
      }
      return {
        title: "부작용 vs 표준",
        body: "ARP 스푸핑 공격 트래픽을 계속 뿌리면 L2 스위치에 혼선이 생기고, 최악의 경우 장비가 다운되어 회사 전체 장애로 번진다. 보안 목적이라도 ARP 스푸핑은 부적절하다.",
        key: "ARP 스푸핑 기반 NAC는 L2 스위치 혼선·다운을 일으켜 부적절하다.",
        controls: ["method"],
        focus: ["l2sw", "probe"],
        entities: [
          s8Db,
          s8Probe,
          s8Sw(100, "혼선 · 다운", "bad", true),
          s8Rogue,
          s8Gw,
          ...s8Cables(true),
          flow("flood", [prTop, swTop], "bad", "스푸핑 트래픽 폭주"),
          flow("down", [swTop, gwTop], "bad", "망 전체 장애", { fail: true }),
        ],
        tiles: [
          { label: "방식", value: "ARP 스푸핑 NAC", tone: "bad" },
          { label: "스위치 상태", value: "혼선 · 다운 위험", tone: "bad" },
        ],
      };
    };

    return [
      {
        title: "DB · 감시",
        body: "회사 전체 호스트의 IP와 MAC 짝을 DB로 만들어 두고, 프로브(probe) 장비를 네트워크에 붙여 L2 스위치 트래픽을 감시한다.",
        changed: [["+", "IP·MAC DB · NAC 프로브"]],
        focus: ["mac-db", "probe", "l2sw"],
        entities: [
          s8Db,
          s8Probe,
          s8Sw(20, "정상", "l2"),
          { ...s8Rogue, emphasis: "dim" },
          s8Gw,
          ...s8Cables(false),
          flow("mirror", [swTop, prTop], "l2", "트래픽 감시"),
        ],
        tiles: [
          { label: "기준 자료", value: "회사 IP·MAC DB", tone: "l7" },
          { label: "감시 장비", value: "프로브 (NAC)", tone: "warn" },
        ],
      },
      {
        title: "미등록 탐지",
        body: "몰래 랜선을 꽂거나 와이파이를 붙인 미등록 PC가 보이면, 프로브가 DB를 조회해 허가되지 않은 MAC임을 탐지한다.",
        changed: [["+", "미등록 MAC 접속 탐지"]],
        focus: ["rogue", "probe", "mac-db"],
        entities: [
          s8Db,
          s8Probe,
          s8Sw(35, "트래픽 증가", "warn"),
          s8Rogue,
          s8Gw,
          ...s8Cables(false),
          flow("rg-in", [rgTop, swTop], "warn", "미등록 MAC 프레임"),
          flow("db-chk", [prTop, dbTop], "warn", "DB 조회 → 미등록!"),
        ],
        tiles: [
          { label: "탐지 결과", value: "DB에 없는 MAC", tone: "bad" },
          { label: "대응", value: "차단 대상 지정", tone: "warn" },
        ],
      },
      {
        title: "스푸핑 차단",
        body: "프로브가 미등록 PC에 ARP 스푸핑을 걸어 게이트웨이 MAC을 망가뜨린다. 미등록 PC는 게이트웨이로 프레임을 보낼 수 없어 인터넷이 끊긴다.",
        changed: [["+", "차단용 거짓 ARP Reply"], ["-", "미등록 PC 인터넷 차단"]],
        focus: ["probe", "rogue"],
        entities: [
          s8Db,
          s8Probe,
          s8Sw(68, "부하 상승", "warn"),
          s8Rogue,
          s8Gw,
          ...s8Cables(false),
          flow("nac-spoof", [prTop, swTop, rgTop], "bad", "차단용 거짓 ARP"),
          flow("rg-block", [rgTop, swTop], "bad", "외부 통신 실패", { fail: true }),
        ],
        tiles: [
          { label: "미등록 PC", value: "GW MAC 오염 → 차단", tone: "bad" },
          { label: "스위치 부하", value: "상승 중", tone: "warn" },
        ],
      },
      compareStep(),
    ];
  },
};

// =========================================================================== 9절: Ping과 RTT
type PingDest = "lan" | "sameIsp" | "diffIsp" | "google";
const s9Gw = router("gw", [0.4, 2.8], "집 공유기", { sub: "같은 LAN" });
const s9IspA = server("isp-a", [3.2, 0.4], "서버 A", {
  sub: "같은 ISP (예: KT)",
  size: [1.6, 1.6, 1.8],
  tone: "l3",
});
const s9IspB = server("isp-b", [6.0, 2.8], "서버 B", {
  sub: "다른 ISP (KT→U+)",
  size: [1.6, 1.6, 1.8],
  tone: "warn",
  labelPos: "front",
});
const s9Google = server("google", [6.2, -1.8], "8.8.8.8", {
  sub: "구글 DNS",
  size: [1.6, 1.6, 2.0],
  tone: "l7",
  labelPos: "front",
});

const s9Cables = (pcBase: P3): Entity[] => [
  cable("pc-gw", pcBase, baseOf(s9Gw)),
  cable("gw-a", baseOf(s9Gw), baseOf(s9IspA)),
  cable("a-b", baseOf(s9IspA), baseOf(s9IspB), { style: "dashed" }),
  cable("a-g", baseOf(s9IspA), baseOf(s9Google)),
];

const scene9: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "dest",
      label: "Ping 대상 선택",
      options: [
        { value: "lan", label: "집 공유기 (같은 LAN)" },
        { value: "sameIsp", label: "같은 ISP 서버 A" },
        { value: "diffIsp", label: "다른 ISP 서버 B" },
        { value: "google", label: "구글 8.8.8.8" },
      ],
    },
  ],
  defaults: { dest: "google" },
  steps: ({ dest }) => {
    const d = dest as PingDest;
    const mkPc = (val: number, label: string, tone: Tone) =>
      host("pc", [-2.4, 5.2], "내 PC", {
        sub: "ping (ICMP)",
        labelPos: "front",
        meter: { value: val, max: 40, label, tone },
      });

    const pBase: P3 = [-1.5, 6.1, 0];
    const pTop: P3 = [-1.5, 6.1, 1.35];
    const gTop = topOf(s9Gw, 0.2);
    const aTop = topOf(s9IspA, 0.15);
    const bTop = topOf(s9IspB, 0.15);
    const ggTop = topOf(s9Google, 0.15);

    const cfg: Record<
      PingDest,
      {
        val: number;
        rtt: string;
        ttl: string;
        tone: Tone;
        dur: number;
        focus: string[];
        reqPath: P3[];
        resPath: P3[];
        body: string;
      }
    > = {
      lan: {
        val: 1,
        rtt: "< 1ms",
        ttl: "TTL 64",
        tone: "l4",
        dur: 0.8,
        focus: ["pc", "gw"],
        reqPath: [pTop, gTop],
        resPath: [gTop, [pTop[0] + 0.4, pTop[1] - 0.3, 2.0], pTop],
        body: "집 공유기(게이트웨이)는 같은 LAN 안에 있어 RTT가 1ms 미만으로 가장 짧다. 라우터를 넘지 않으므로 가장 빠르다.",
      },
      sameIsp: {
        val: 10,
        rtt: "짧음 (예시 ~10ms)",
        ttl: "망 내부",
        tone: "l3",
        dur: 1.4,
        focus: ["pc", "gw", "isp-a"],
        reqPath: [pTop, gTop, aTop],
        resPath: [aTop, [1.8, 1.9, 2.1], gTop, pTop],
        body: "같은 ISP 안의 서버 A는 외부 통신사 망을 넘지 않으므로 다른 ISP 서버보다 RTT가 짧다. (예시 수치는 측정값이 아니다.)",
      },
      diffIsp: {
        val: 24,
        rtt: "더 김 (예시 ~24ms)",
        ttl: "ISP 간 경유",
        tone: "warn",
        dur: 2.0,
        focus: ["pc", "gw", "isp-a", "isp-b"],
        reqPath: [pTop, gTop, aTop, bTop],
        resPath: [bTop, [4.6, 2.0, 2.2], aTop, gTop, pTop],
        body: "KT에서 U+처럼 다른 ISP에 있는 서버 B로 가면 ISP 대 ISP 구간을 지나므로 같은 ISP 서버보다 RTT가 길어진다.",
      },
      google: {
        val: 31,
        rtt: "31~33ms (평균 31ms)",
        ttl: "TTL=116",
        tone: "l7",
        dur: 2.4,
        focus: ["pc", "gw", "isp-a", "google"],
        reqPath: [pTop, gTop, aTop, ggTop],
        resPath: [ggTop, [4.6, -0.4, 2.3], aTop, gTop, pTop],
        body: "슬라이드 90의 강사 PC → 8.8.8.8 ping 결과는 평균 31ms(31~33ms, TTL=116)였다. 일반 서버는 대체로 100ms 미만이다(경험적 기준).",
      },
    };

    const cur = cfg[d];

    return [
      {
        title: "Ping과 RTT",
        body: "RTT(Round Trip Time)는 보낸 뒤 응답이 오기까지 걸린 왕복 시간이다. Ping은 ICMP Echo Request를 보내고 Echo Reply를 받아 RTT를 잰다. 라우터를 지날 때마다 TTL이 1씩 줄어든다.",
        changed: [["+", "ICMP Echo Request · Reply 왕복"]],
        focus: ["pc", "gw", "isp-a"],
        entities: [
          mkPc(10, "RTT 측정", "l3"),
          s9Gw,
          s9IspA,
          s9IspB,
          s9Google,
          ...s9Cables(pBase),
          flow("echo-req", [pTop, gTop, aTop], "req", "ICMP Echo Request"),
          flow("echo-rep", [aTop, [1.8, 1.9, 2.1], gTop, pTop], "res", "ICMP Echo Reply"),
        ],
        tiles: [
          { label: "프로토콜", value: "ICMP", tone: "l3" },
          { label: "TTL", value: "라우터 1홉마다 −1" },
        ],
      },
      {
        title: "거리별 RTT",
        body: cur.body,
        key: "RTT는 같은 LAN → 같은 ISP → 다른 ISP 순으로 길어진다.",
        changed: [["~", `RTT: ${cur.rtt}`]],
        controls: ["dest"],
        focus: cur.focus,
        entities: [
          mkPc(cur.val, cur.rtt, cur.tone),
          s9Gw,
          s9IspA,
          s9IspB,
          s9Google,
          ...s9Cables(pBase),
          flow("ping-req", cur.reqPath, "req", "Echo Request", { dur: cur.dur }),
          flow("ping-res", cur.resPath, "res", `Echo Reply · ${cur.rtt}`, { dur: cur.dur }),
        ],
        tiles: [
          { label: "왕복 시간 (RTT)", value: cur.rtt, tone: cur.tone },
          { label: "경로 · TTL", value: cur.ttl },
        ],
      },
      {
        title: "RTT ≠ 대역폭",
        body: "RTT가 재는 것은 응답이 얼마나 빨리 오느냐(반응성)이지, 1Gbps·500Mbps처럼 한 번에 얼마나 많이 보내느냐(대역폭)가 아니다. 또 방화벽이 ICMP를 막으면 서버가 살아 있어도 응답이 안 온다.",
        key: "RTT는 반응성, 대역폭은 한 번에 보내는 양이다. 둘은 다른 지표다.",
        changed: [["~", "반응성(RTT) vs 대역폭(Gbps)"], ["+", "방화벽 ICMP 차단 시 무응답"]],
        focus: ["pc", "isp-b"],
        entities: [
          mkPc(24, "반응성(ms)", "warn"),
          s9Gw,
          s9IspA,
          { ...s9IspB, sub: "방화벽 ICMP 차단", tone: "bad" },
          s9Google,
          ...s9Cables(pBase),
          flow("icmp-drop", [pTop, gTop, aTop, bTop], "bad", "ICMP 차단 → 무응답", { fail: true }),
        ],
        tiles: [
          { label: "RTT (ms)", value: "반응성 (왕복 시간)", tone: "l3" },
          { label: "대역폭 (Gbps)", value: "한 번에 보내는 양", tone: "l4" },
          { label: "ICMP 차단 시", value: "살아 있어도 무응답", tone: "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const qaPc = host("pc", [-2.0, 4.8], "Windows PC", { labelPos: "front" });
const qaAtk = attacker("atk", [2.2, 4.8], "공격자 맥북", { sub: "SSL strip", labelPos: "front" });
const qaGw = router("gw", [2.2, 0.8], "공유기");
const qaNaver = server("naver", [6.0, -1.6], "네이버", { sub: "HTTPS · HSTS", labelPos: "front" });

const qaSecAp = router("sec-ap", [1.2, 3.2], "Secure AP", { sub: "이상 신호 탐지", tone: "l4" });
const qaL2 = sw("sep-sw", [3.8, 1.0], "분리 L2 스위치");
const qaRadius = db("radius", [6.2, 3.4], "RADIUS", { sub: "사용자 인증", tone: "l7", labelPos: "front" });
const qaFakeAp = attacker("fake-ap", [1.8, 6.4], "가짜 AP", { emphasis: "dim", labelPos: "front" });

const qaAiAtk = attacker("ai-atk", [-1.6, 4.8], "공격 AI", {
  sub: "24시간 자동 시도",
  labelPos: "front",
  meter: { value: 95, max: 100, label: "지속 공격", tone: "bad" },
});
const qaAiDef = box("ai-def", [2.2, 2.0, 0], [1.8, 1.8, 1.4], "l4", "방어 AI", {
  icon: "firewall",
  sub: "실시간 자동 대응",
  meter: { value: 90, max: 100, label: "AI 방어", tone: "l4" },
});
const qaCorp = server("corp", [5.8, -1.0], "기업 서버", { sub: "중소업체 취약", labelPos: "front" });

const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => [
    {
      title: "Q1. SSL strip",
      body: "스푸핑 실험에서 네이버 화면이 떴다 끊겼다 하는 이유는 MITM 실패보다 HTTPS의 SSL strip이 불안정하기 때문일 가능성이 크다(강사 추정). HSTS를 쓰는 사이트에서는 HTTP 강등이 막힌다(보충).",
      changed: [["+", "HTTPS 구간 SSL strip 강등 불안정"]],
      focus: ["atk", "naver"],
      entities: [
        qaPc,
        qaAtk,
        qaGw,
        qaNaver,
        cable("p-a", baseOf(qaPc), baseOf(qaAtk), { style: "bad" }),
        cable("a-g", baseOf(qaAtk), baseOf(qaGw)),
        cable("g-n", baseOf(qaGw), baseOf(qaNaver)),
        flow("strip", [topOf(qaPc, 0.15), topOf(qaAtk, 0.15)], "bad", "HTTP 강등 실패 (HSTS)", { fail: true }),
        flow("https", [topOf(qaAtk, 0.15), topOf(qaGw, 0.2), topOf(qaNaver, 0.15)], "l4", "HTTPS 핸드셰이크"),
      ],
      tiles: [
        { label: "의심 원인", value: "SSL strip 불안정", tone: "warn" },
        { label: "방어 (보충)", value: "HTTPS · HSTS", tone: "l4" },
      ],
    },
    {
      title: "Q2. Secure AP",
      body: "공공 와이파이 취약점은 AP 앞에 L2 스위치를 따로 두는 Secure AP와 RADIUS 사용자 인증으로 보완할 수 있다. 다만 비용이 커 무료 공공 와이파이에는 현실적으로 적용하기 어렵다.",
      changed: [["+", "Secure AP · 분리 L2 스위치 · RADIUS"]],
      focus: ["sec-ap", "sep-sw", "radius"],
      entities: [
        { ...qaPc, label: "사용자 단말" },
        qaSecAp,
        qaL2,
        qaRadius,
        qaFakeAp,
        cable("u-ap", baseOf(qaPc), baseOf(qaSecAp), { style: "dashed" }),
        cable("ap-sw", baseOf(qaSecAp), baseOf(qaL2)),
        cable("sw-rad", baseOf(qaL2), baseOf(qaRadius)),
        flow("auth-req", [topOf(qaPc, 0.15), topOf(qaSecAp, 0.2), topOf(qaL2, 0.2)], "req", "접속 요청"),
        flow("rad-chk", [topOf(qaL2, 0.2), topOf(qaRadius, 0.15)], "l7", "RADIUS 사용자 인증"),
      ],
      tiles: [
        { label: "기술 보완", value: "Secure AP + RADIUS", tone: "l4" },
        { label: "현실 장벽", value: "구축 · 인증 비용", tone: "warn" },
      ],
    },
    {
      title: "Q3. AI 대응",
      body: "AI는 쉬지 않고 될 때까지 취약점을 시도하므로 사람이 일일이 막기 어렵다. AI 공격은 AI 방어로 맞서야 하며, 해킹을 공부할 때 가장 먼저 갖출 것은 윤리의식이다.",
      key: "AI 공격은 AI 방어로 대응해야 하며, 보안 학습의 첫걸음은 윤리의식이다.",
      changed: [["+", "공격 AI ↔ 방어 AI 대치"]],
      focus: ["ai-atk", "ai-def"],
      entities: [
        qaAiAtk,
        qaAiDef,
        qaCorp,
        cable("atk-def", baseOf(qaAiAtk), baseOf(qaAiDef), { style: "bad" }),
        cable("def-srv", baseOf(qaAiDef), baseOf(qaCorp)),
        flow("ai-probe", [topOf(qaAiAtk, 0.15), topOf(qaAiDef, 0.2)], "bad", "24시간 자동화 공격", { fail: true }),
        flow("clean-tr", [topOf(qaAiDef, 0.2), topOf(qaCorp, 0.15)], "res", "정상 트래픽만 통과"),
      ],
      tiles: [
        { label: "대응 방향", value: "AI 공격 → AI 방어", tone: "l4" },
        { label: "최우선 덕목", value: "윤리의식", tone: "warn" },
      ],
    },
  ],
};

export const arp: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: scene5,
};
