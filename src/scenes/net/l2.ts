import type { Entity, LessonScenes, SceneDef } from "../types";
import {
  above,
  attacker,
  baseOf,
  box,
  cable,
  callout,
  cloud,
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

/** 1. L2에서 외울 용어 */
const s1: SceneDef = {
  badge: "정리",
  steps: () => {
    const nic = box("nic", [0.8, 1.4, 0], [2.2, 1.5, 1.0], "l2", "NIC", { icon: "nic", sub: "LAN 카드" });
    const mac = box("mac", [4.2, 1.4, 0], [2.2, 1.5, 1.0], "l3", "MAC 주소", { sub: "NIC 고유 식별자" });
    const frm = box("frm", [7.6, 1.4, 0], [2.2, 1.5, 1.0], "l4", "L2 Frame", { sub: "L2 데이터 단위" });
    const lane = plate("pl2", [0.4, 0.9, 0], [9.8, 3.0], "l2", "L2 핵심 어휘 4종 세트");

    return [
      {
        title: "늘 함께 다니는 4단어",
        body: "L2에서 반드시 외울 용어는 NIC(LAN 카드), MAC 주소, L2 Frame이다. 이 네 낱말은 언제나 한 세트로 묶여 문장에 등장한다.",
        changed: [["+", "NIC(LAN 카드) · MAC 주소 · L2 Frame 4종 배치"]],
        focus: ["nic", "mac", "frm"],
        tiles: [{ label: "장비", value: "NIC = LAN 카드", tone: "l2" }, { label: "식별·단위", value: "MAC · Frame", tone: "l4" }],
        entities: [
          lane,
          nic,
          mac,
          frm,
          cable("c1", baseOf(nic), baseOf(mac)),
          cable("c2", baseOf(mac), baseOf(frm)),
        ],
      },
      {
        title: "정확한 어휘가 이해다",
        body: "완전히 이해하기 전까지는 용어를 정확히 외워 써야 한다. 어휘력이 곧 이해의 척도가 되며, NIC가 MAC 주소를 달고 Frame을 주고받는다고 말할 수 있어야 한다.",
        key: "L2의 필수 세트: NIC(LAN 카드) · MAC 주소(식별자) · Frame(데이터 단위)",
        changed: [["+", "NIC → MAC 주소 부여 → Frame 송신 관계 흐름"]],
        focus: ["nic", "mac", "frm", "f-set"],
        entities: [
          lane,
          nic,
          mac,
          frm,
          cable("c1", baseOf(nic), baseOf(mac)),
          cable("c2", baseOf(mac), baseOf(frm)),
          flow("f-set", [topOf(nic), topOf(mac), topOf(frm)], "l2", "NIC(MAC) → Frame 송수신"),
        ],
      },
    ];
  },
};

/** 2. NIC와 MAC 주소 */
const s2: SceneDef = {
  badge: "개념",
  steps: () => {
    const pc = host("pc", [1.0, 2.2, 0], "노트북 / PC", { sub: "NIC 장착", labelPos: "front" });
    const nicW = box("nw", [4.6, 1.0, 0], [2.2, 1.4, 0.8], "l4", "무선 NIC", { icon: "nic", sub: "MAC: A1:B2:..." });
    const nicL = box("nl", [4.6, 3.5, 0], [2.2, 1.4, 0.8], "l2", "유선 NIC (LAN 카드)", { icon: "nic", sub: "MAC: 00:50:...", labelPos: "front" });
    const links: Entity[] = [
      cable("l1", baseOf(pc), baseOf(nicW), { style: "dashed", tone: "l4" }),
      cable("l2", baseOf(pc), baseOf(nicL), { tone: "l2" }),
    ];

    return [
      {
        title: "NIC = LAN 카드",
        body: "NIC(Network Interface Card)를 흔히 LAN 카드라 부르며, 단자 하나가 인터페이스 하나다. 4포트 LAN 카드라면 인터페이스 4개가 한 카드에 들어 있는 셈이다.",
        changed: [["+", "PC에 유선·무선 NIC와 고유 MAC 표시"]],
        focus: ["pc", "nw", "nl", "c-nic"],
        tiles: [{ label: "약자", value: "Network Interface Card", tone: "l2" }, { label: "구분", value: "유선 / 무선", tone: "l4" }],
        entities: [
          pc,
          nicW,
          nicL,
          ...links,
          callout("c-nic", topOf(nicL, 0), [7.5, 3.2, 1.4], "단자 1개 = 인터페이스 1개", "l2"),
        ],
      },
      {
        title: "NIC마다 고유 MAC",
        body: "모든 NIC에는 고유한 식별값인 MAC 주소가 새겨져 있다. 유선과 무선은 필요할 때만 구분하되, 둘 다 각자의 MAC 주소를 가진 별도 NIC로 동작한다.",
        key: "NIC(=LAN 카드)의 단자 하나가 인터페이스이고, NIC마다 고유한 MAC 주소가 붙는다",
        changed: [["+", "유선·무선 NIC 각각 고유 MAC 주소 강조"]],
        focus: ["nw", "nl", "c-m1", "c-m2"],
        entities: [
          pc,
          nicW,
          nicL,
          ...links,
          callout("c-m1", topOf(nicW, 0), [7.4, 0.8, 1.4], "무선 NIC 고유 MAC", "l4"),
          callout("c-m2", topOf(nicL, 0), [7.4, 3.4, 1.4], "유선 NIC 고유 MAC", "l2"),
        ],
      },
    ];
  },
};

/** 3. 데이터 단위와 패킷 */
const s3: SceneDef = {
  badge: "비교",
  steps: () => {
    const a1 = host("a1", [0.8, 1.1, 0], "전화기 A", { tone: "neutral" });
    const a2 = host("a2", [7.6, 1.1, 0], "전화기 B", { tone: "neutral" });

    const p1 = host("p1", [0.8, 3.8, 0], "PC A·B", { tone: "l7", labelPos: "front" });
    const p2 = server("p2", [7.6, 3.8, 0], "서버", { tone: "l3", labelPos: "front" });
    const pkts = shelf(
      "pkts",
      [3.3, 4.1, 0],
      [
        { text: "A#1", tone: "req" },
        { text: "B#1", tone: "l4" },
        { text: "A#2", tone: "req" },
        { text: "B#2", tone: "l4" },
      ],
      { label: "끊어 보낸 패킷(Packet) 공유" },
    );

    return [
      {
        title: "아날로그: 회선 독점",
        body: "전화선을 직접 꽂던 아날로그 시절에는 데이터 단위가 없었다. 통화하는 동안 두 사람만 회선을 스트림으로 계속 점유해 다른 통신이 끼어들 수 없었다.",
        changed: [["+", "아날로그 연속 회선 독점 경로"]],
        focus: ["a1", "a2", "l-an", "f-an"],
        tiles: [{ label: "아날로그", value: "단위 없음 · 회선 점유", tone: "neutral" }],
        entities: [
          a1,
          a2,
          cable("l-an", baseOf(a1), baseOf(a2), { tone: "warn" }),
          flow("f-an", [topOf(a1), topOf(a2)], "warn", "연속 스트림(회선 독점)"),
        ],
      },
      {
        title: "디지털: 패킷으로 공유",
        body: "데이터를 잘게 끊어 보내는 패킷(Packet) 개념이 나오면서 한 선로에 여러 통신의 패킷을 섞어 동시에 보낼 수 있게 되었다. 이 방식의 대표가 오늘날의 인터넷이다.",
        key: "데이터를 패킷 단위로 끊어 보내야 회선을 독점하지 않고 여러 통신을 동시에 처리할 수 있다",
        changed: [["+", "패킷 분할(A#1, B#1, A#2...)로 회선 공유"]],
        focus: ["p1", "p2", "pkts", "f-pk"],
        tiles: [{ label: "디지털", value: "패킷 단위 · 동시 공유", tone: "l4" }],
        entities: [
          a1,
          a2,
          cable("l-an", baseOf(a1), baseOf(a2), { style: "dashed" }),
          p1,
          p2,
          pkts,
          cable("l-dg", baseOf(p1), baseOf(p2), { tone: "l4" }),
          flow("f-pk", [topOf(p1), topOf(p2)], "req", "A·B 패킷 교차 전송"),
        ],
      },
    ];
  },
};

/** 4. LAN과 WAN: 집 안과 집 밖 */
const s4: SceneDef = {
  badge: "비교",
  steps: () => {
    const lan1 = plate("p-lan1", [0.4, 0.8, 0], [3.6, 4.4], "l2", "LAN A (집 안)");
    const wan = plate("p-wan", [4.3, 0.8, 0], [2.6, 4.4], "warn", "WAN (집 밖)");
    const lan2 = plate("p-lan2", [7.2, 0.8, 0], [3.0, 4.4], "l3", "LAN B (다른 집)");

    const pc1 = host("pc1", [0.9, 1.3, 0], "내 PC 1", { tone: "l2" });
    const pc2 = host("pc2", [0.9, 3.5, 0], "내 PC 2", { tone: "l2", labelPos: "front" });
    const inet = cloud("inet", [4.4, 2.2, 0], "인터넷(WAN)", { tone: "warn", labelPos: "front" });
    const srv = server("srv", [7.8, 2.2, 0], "외부 서버", { tone: "l3", labelPos: "front" });
    const links: Entity[] = [
      cable("l1", baseOf(pc1), baseOf(pc2), { tone: "l2" }),
      cable("l2", baseOf(pc1), baseOf(inet)),
      cable("l3", baseOf(inet), baseOf(srv)),
    ];
    const base: Entity[] = [lan1, wan, lan2, pc1, pc2, inet, srv, ...links];

    return [
      {
        title: "LAN이 모여 WAN",
        body: "LAN은 소수의 컴퓨터가 모인 작은 네트워크(집 안)이고, 여러 LAN 세그먼트가 이어져 사회를 이루듯 광대역 네트워크인 WAN(집 밖, 인터넷)이 된다.",
        changed: [["+", "LAN(집 안) — WAN(집 밖) — 외부 LAN 배치"]],
        focus: ["pc1", "pc2", "inet", "srv", "f-w"],
        tiles: [{ label: "LAN", value: "집 안 (소규모)", tone: "l2" }, { label: "WAN", value: "집 밖 (인터넷)", tone: "warn" }],
        entities: [...base, flow("f-w", [topOf(pc1), topOf(inet), topOf(srv)], "req", "집 안 → 집 밖")],
      },
      {
        title: "보안 대전제가 다르다",
        body: "집 안(LAN)에서는 편하게 다녀도 되지만 집 밖(WAN)에서는 철저히 방어해야 하듯, LAN과 WAN의 경계에서 보안 대전제가 완전히 달라진다.",
        key: "LAN은 집 안, WAN은 집 밖이며 경계를 기준으로 보안의 대전제가 달라진다",
        changed: [["+", "집 안(신뢰) vs 집 밖(위협·방어 필수) 경계 강조"]],
        focus: ["pc2", "inet", "c-in", "c-out"],
        entities: [
          ...base,
          callout("c-in", topOf(pc2, 0), [0.5, 5.4, 0.9], "LAN(집 안): 내부 신뢰 구역", "l2"),
          callout("c-out", topOf(inet, 0), [4.3, 0.2, 1.8], "WAN(집 밖): 외부 노출 · 방어 필수", "bad"),
        ],
      },
    ];
  },
};

/** 5. Ethernet과 802.11 */
const s5: SceneDef = {
  badge: "비교",
  steps: () => {
    const pc1 = host("pc1", [0.8, 1.2, 0], "유선 PC", { tone: "l2" });
    const ethSw = sw("esw", [4.6, 1.2, 0], "Ethernet 스위치", { tone: "l2" });
    const oldTr = box("tr", [8.0, 1.2, 0], [1.7, 1.2, 0.7], "neutral", "토큰링(구)", { emphasis: "dim" });

    const lap = host("lap", [0.8, 3.7, 0], "무선 노트북", { tone: "l4", labelPos: "front" });
    const ap = sw("ap", [4.6, 3.7, 0], "802.11 AP", { sub: "a/b/g/n/ac/ax", tone: "l4", labelPos: "front" });
    const ieee = box("ieee", [8.0, 3.7, 0], [1.8, 1.3, 0.9], "l3", "IEEE 표준", { sub: "장비 호환성", labelPos: "front" });

    return [
      {
        title: "유선 = Ethernet",
        body: "과거엔 토큰 링 같은 경쟁 규격도 있었지만 오늘날 유선 LAN은 사실상 Ethernet으로 통일됐다. 유선이면 곧 Ethernet이라 생각해도 무방하다.",
        changed: [["+", "유선 Ethernet 통일과 토큰링 도태 대비"]],
        focus: ["pc1", "esw", "f-eth"],
        tiles: [{ label: "유선 표준", value: "Ethernet", tone: "l2" }],
        entities: [
          pc1,
          ethSw,
          oldTr,
          lap,
          ap,
          ieee,
          cable("l1", baseOf(pc1), baseOf(ethSw), { tone: "l2" }),
          cable("l2", baseOf(lap), baseOf(ap), { style: "dashed", tone: "l4" }),
          flow("f-eth", [topOf(pc1), topOf(ethSw)], "l2", "유선 Ethernet"),
        ],
      },
      {
        title: "무선 = IEEE 802.11",
        body: "무선은 IEEE 802.11 위원회 표준을 따르며 뒤 알파벳(a, b, g, n, ac, ax…)이 바뀌며 세대와 속도가 발전한다. 모두가 표준을 따르므로 제조사가 달라도 호환된다.",
        key: "유선 LAN은 Ethernet으로 통일됐고, 무선 LAN은 IEEE 802.11 표준으로 호환된다",
        changed: [["+", "무선 802.11 통신과 IEEE 표준 호환성 연결"]],
        focus: ["lap", "ap", "ieee", "f-wifi"],
        tiles: [{ label: "무선 표준", value: "IEEE 802.11", tone: "l4" }, { label: "표준 효과", value: "장비 간 호환", tone: "l3" }],
        entities: [
          pc1,
          ethSw,
          oldTr,
          lap,
          ap,
          ieee,
          cable("l1", baseOf(pc1), baseOf(ethSw), { tone: "l2" }),
          cable("l2", baseOf(lap), baseOf(ap), { style: "dashed", tone: "l4" }),
          cable("l3", baseOf(ap), baseOf(ieee), { style: "dashed", tone: "l3" }),
          flow("f-wifi", [topOf(lap), topOf(ap)], "l4", "802.11 무선(Wi-Fi)"),
        ],
      },
    ];
  },
};

/** 6. MAC 주소의 구조 */
const s6: SceneDef = {
  badge: "개념",
  steps: () => {
    const macShelf = shelf(
      "mac",
      [1.2, 2.4, 0],
      [
        { text: "00", tone: "l3" },
        { text: "50", tone: "l3" },
        { text: "56", tone: "l3" },
        { text: "C0", tone: "l2" },
        { text: "00", tone: "l2" },
        { text: "08", tone: "l2" },
      ],
      { cell: 1.0, label: "MAC 주소 = 48bit (6바이트) · 예: VMware 어댑터" },
    );

    return [
      {
        title: "48bit = 6바이트",
        body: "MAC 주소는 48비트(6바이트)로 이뤄진 전 세계 유일 식별값이다. 1바이트씩 16진수 두 자리로 표기하며, Windows에서는 ipconfig /all의 '물리적 주소'로 확인한다.",
        changed: [["+", "00-50-56-C0-00-08 6바이트 블록 해부"]],
        focus: ["mac", "t-cmd"],
        tiles: [{ label: "길이", value: "48bit (6Byte)", tone: "l2" }, { label: "확인 명령", value: "ipconfig /all", tone: "l3" }],
        entities: [macShelf, tag("t-cmd", [4.2, 1.0, 1.2], "ipconfig /all → 물리적 주소", "l3")],
      },
      {
        title: "앞 3B = 제조사(OUI)",
        body: "앞 3바이트(00-50-56)는 Intel·Realtek·VMware 같은 제조사 ID(OUI)이고, 뒤 3바이트(C0-00-08)는 제조사가 각 NIC에 부여한 고유 번호다.",
        key: "MAC 주소는 48bit(6바이트)이며 앞 3바이트는 제조사 ID(OUI), 뒤 3바이트는 NIC 고유 번호다",
        changed: [["+", "앞 3바이트(제조사 OUI)와 뒤 3바이트(장치 ID) 범례"]],
        focus: ["mac", "c-oui", "c-dev"],
        tiles: [{ label: "앞 3바이트", value: "제조사 ID (OUI)", tone: "l3" }, { label: "뒤 3바이트", value: "NIC 고유 번호", tone: "l2" }],
        entities: [
          macShelf,
          callout("c-oui", [2.6, 2.4, 0.5], [1.2, 0.6, 1.5], "앞 3B: 제조사 ID (OUI · VMware)", "l3"),
          callout("c-dev", [5.8, 2.4, 0.5], [5.8, 4.4, 1.2], "뒤 3B: NIC 개별 일련번호", "l2"),
        ],
      },
    ];
  },
};

/** 7. MAC 주소와 보안: 공용 Wi-Fi */
const s7: SceneDef = {
  badge: "문제",
  steps: () => {
    const cafe = plate("p-cafe", [0.4, 0.8, 0], [9.4, 4.6], "warn", "카페 공용 Wi-Fi (무선 전파 공간)");
    const me = host("me", [1.0, 2.5, 0], "내 노트북", { sub: "MAC 노출", labelPos: "front" });
    const ap = sw("ap", [5.0, 1.1, 0], "카페 AP", { tone: "l4" });
    const atk = attacker("atk", [7.6, 3.4, 0], "제3자(공격자)", { sub: "MAC 수집·도용", labelPos: "front" });
    const links: Entity[] = [
      cable("l1", baseOf(me), baseOf(ap), { style: "dashed", tone: "l4" }),
      cable("l2", baseOf(ap), baseOf(atk), { style: "bad" }),
    ];

    return [
      {
        title: "무선 공간에 MAC 노출",
        body: "NIC와 통신하려면 상대 MAC 주소를 알아야 한다. 카페 공용 Wi-Fi에 접속하면 무선 전파 공간에 내 노트북의 MAC 주소가 무방비로 드러난다.",
        changed: [["+", "내 노트북 ↔ 카페 AP 무선 통신 중 MAC 노출"]],
        focus: ["me", "ap", "f-wifi", "c-exp"],
        tiles: [{ label: "위험 환경", value: "공용 Wi-Fi", tone: "warn" }, { label: "노출 정보", value: "NIC MAC 주소", tone: "bad" }],
        entities: [
          cafe,
          me,
          ap,
          atk,
          ...links,
          flow("f-wifi", [topOf(me), topOf(ap)], "l4", "무선 프레임(MAC 포함)"),
          callout("c-exp", topOf(me, 0), [0.6, 0.4, 1.9], "무선 공간에 MAC 무방비 노출", "warn"),
        ],
      },
      {
        title: "감청과 통신 방해",
        body: "노출된 MAC 주소를 제3자가 수집·도용하면 무선 신호를 감청하거나 연결을 강제로 끊어 방해할 수 있다. 그래서 카페 같은 공용 Wi-Fi는 함부로 쓰지 않는 편이 안전하다.",
        key: "공용 Wi-Fi에서는 MAC 주소가 노출돼 감청·통신 방해 대상이 되므로 사용을 피한다",
        changed: [["+", "공격자의 무선 감청 및 방해 공격 흐름"]],
        focus: ["atk", "ap", "me", "f-snf", "f-jam"],
        tiles: [{ label: "위협", value: "감청 · 연결 끊기", tone: "bad" }, { label: "대책", value: "공용 Wi-Fi 자제", tone: "res" }],
        entities: [
          cafe,
          me,
          ap,
          atk,
          ...links,
          flow("f-snf", [topOf(ap), topOf(atk)], "bad", "신호 감청·MAC 탈취"),
          flow("f-jam", [topOf(atk), topOf(me)], "bad", "연결 끊기 방해", { fail: true }),
        ],
      },
    ];
  },
};

/** 8. NIC 실물과 Ethernet 헤더 */
const s8: SceneDef = {
  badge: "개념",
  steps: () => {
    const pcie = box("pcie", [1.0, 1.4, 0], [2.4, 1.5, 0.9], "l2", "PCIe LAN 카드", { icon: "nic", sub: "메인보드 장착" });
    const usb = box("usb", [1.0, 3.6, 0], [2.4, 1.5, 0.9], "l4", "USB NIC", { icon: "nic", sub: "노트북·PC 공용", labelPos: "front" });
    const frm = shelf(
      "frm",
      [4.4, 2.3, 0],
      [
        { text: "Dst MAC", tone: "l2" },
        { text: "Src MAC", tone: "l2" },
        { text: "Type", tone: "l3" },
        { text: "Payload (데이터)", tone: "l7" },
      ],
      { cell: 1.15, label: "Ethernet 헤더 + 페이로드 = L2 Frame" },
    );

    return [
      {
        title: "PCIe·USB NIC 형태",
        body: "실물 NIC는 PC 메인보드에 꽂는 PCI Express 카드와, USB 포트만 있으면 노트북·PC 어디나 꽂는 USB 타입이 있다. 모양은 달라도 역할은 같은 NIC다.",
        changed: [["+", "PCIe LAN 카드와 USB NIC 실물 형태 대비"]],
        focus: ["pcie", "usb"],
        tiles: [{ label: "내장형", value: "PCIe 카드", tone: "l2" }, { label: "외장형", value: "USB NIC", tone: "l4" }],
        entities: [pcie, usb, frm],
      },
      {
        title: "헤더+페이로드 = Frame",
        body: "데이터 덩어리는 운송 설명서인 헤더(header)와 실제 알맹이인 페이로드(payload)로 나뉜다. L2 Ethernet 헤더에 페이로드를 붙인 전체가 L2 Frame이며, '프레임'이 나오면 무조건 L2다.",
        key: "Ethernet 헤더 + 페이로드 = L2 Frame이며, '프레임'은 곧 L2 데이터 단위다",
        changed: [["+", "Ethernet 헤더(Dst/Src MAC·Type)와 페이로드 해부"]],
        focus: ["frm", "c-hdr", "c-pay"],
        tiles: [{ label: "공식", value: "Header + Payload = Frame", tone: "l2" }],
        entities: [
          pcie,
          usb,
          frm,
          callout("c-hdr", [5.6, 2.3, 0.5], [4.5, 0.6, 1.4], "Ethernet 헤더 (목적지·출발지 MAC)", "l2"),
          callout("c-pay", [8.3, 2.3, 0.5], [7.2, 4.3, 1.2], "Payload (상위 계층 데이터)", "l7"),
        ],
      },
    ];
  },
};

/** 9. L2 스위치와 MAC 테이블 (인터랙티브 #1) */
const s9: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "dstMac",
      label: "목적지 MAC 주소",
      options: [
        { value: "BB", label: "MAC:BB (포트 2)" },
        { value: "CC", label: "MAC:CC (포트 3)" },
        { value: "DD", label: "MAC:DD (포트 4)" },
      ],
    },
  ],
  defaults: { dstMac: "CC" },
  steps: (p) => {
    const dst = String(p.dstMac ?? "CC") as "BB" | "CC" | "DD";
    const pc1 = host("pc1", [0.6, 2.3, 0], "PC 1", { sub: "포트 1 · MAC:AA", tone: "req", labelPos: "front" });
    const l2sw = sw("l2sw", [3.9, 2.3, 0], "L2 스위치", { sub: "MAC 테이블 조회", labelPos: "front" });
    const pc2 = host("pc2", [7.6, 0.5, 0], "PC 2", {
      sub: "포트 2 · MAC:BB",
      tone: dst === "BB" ? "res" : "paper",
      emphasis: dst === "BB" ? "normal" : "dim",
    });
    const pc3 = host("pc3", [7.6, 2.3, 0], "PC 3", {
      sub: "포트 3 · MAC:CC",
      tone: dst === "CC" ? "res" : "paper",
      emphasis: dst === "CC" ? "normal" : "dim",
    });
    const pc4 = host("pc4", [7.6, 4.1, 0], "PC 4", {
      sub: "포트 4 · MAC:DD",
      tone: dst === "DD" ? "res" : "paper",
      emphasis: dst === "DD" ? "normal" : "dim",
      labelPos: "front",
    });

    const targetMap = { BB: pc2, CC: pc3, DD: pc4 } as const;
    const portMap = { BB: "포트 2", CC: "포트 3", DD: "포트 4" } as const;
    const target = targetMap[dst] ?? pc3;

    const macTbl = shelf(
      "mtbl",
      [2.0, 4.8, 0],
      [
        { text: "1:AA", tone: "req" },
        { text: "2:BB", tone: dst === "BB" ? "res" : "paper" },
        { text: "3:CC", tone: dst === "CC" ? "res" : "paper" },
        { text: "4:DD", tone: dst === "DD" ? "res" : "paper" },
      ],
      { label: "스위치 RAM의 MAC 테이블 (포트:MAC)" },
    );

    const links: Entity[] = [
      cable("l1", baseOf(pc1), baseOf(l2sw)),
      cable("l2", baseOf(l2sw), baseOf(pc2), { tone: dst === "BB" ? "res" : "neutral" }),
      cable("l3", baseOf(l2sw), baseOf(pc3), { tone: dst === "CC" ? "res" : "neutral" }),
      cable("l4", baseOf(l2sw), baseOf(pc4), { tone: dst === "DD" ? "res" : "neutral" }),
    ];

    return [
      {
        title: "단자(포트)와 MAC 테이블",
        body: "L2 스위치는 단자(포트·인터페이스)마다 연결된 NIC의 MAC 주소를 메모리의 MAC 테이블에 기록해 둔다. 24포트 스위치라면 24개 단자가 각 선로에 연결된다.",
        changed: [["+", "포트 1~4 연결과 RAM의 MAC 테이블 구성"]],
        focus: ["l2sw", "mtbl", "pc1"],
        tiles: [{ label: "근거 정보", value: "목적지 MAC 주소", tone: "l2" }, { label: "저장 위치", value: "스위치 메모리(RAM)", tone: "l4" }],
        entities: [pc1, l2sw, pc2, pc3, pc4, macTbl, ...links],
      },
      {
        title: "목적지 MAC로 단일 전달",
        body: `PC 1이 목적지 MAC:${dst} 프레임을 보내면 L2 스위치가 MAC 테이블에서 ${portMap[dst]}를 찾아 그 단자로만 전달한다. 다른 포트로 불필요하게 흘리지 않는다.`,
        key: "L2 스위치는 메모리의 MAC 테이블을 보고 목적지 MAC 주소가 연결된 단자 하나에만 보낸다",
        changed: [["~", `MAC:${dst} 조회 → ${portMap[dst]}(${target.label})로만 스위칭`]],
        focus: ["pc1", "l2sw", target.id, "mtbl", "f-sw"],
        controls: ["dstMac"],
        tiles: [
          { label: "목적지 MAC", value: `MAC:${dst}`, tone: "res" },
          { label: "선택 단자", value: portMap[dst], tone: "res" },
        ],
        entities: [
          pc1,
          l2sw,
          pc2,
          pc3,
          pc4,
          macTbl,
          ...links,
          flow("f-sw", [topOf(pc1), topOf(l2sw), topOf(target)], "res", `Dst:${dst} → ${portMap[dst]}`),
        ],
      },
    ];
  },
};

/** 10. 출발지 MAC 위조와 그 피해 */
const s10: SceneDef = {
  badge: "문제",
  steps: () => {
    const p1 = attacker("p1", [0.6, 1.1, 0], "1번 (위조자)", { sub: "Src를 2번으로 변조" });
    const p2 = host("p2", [0.6, 3.8, 0], "2번 (피해자)", { sub: "MAC:22", tone: "warn", labelPos: "front" });
    const l2sw = sw("sw", [4.3, 2.3, 0], "L2 스위치", { sub: "순진하게 학습", labelPos: "front" });
    const p3 = host("p3", [7.8, 2.3, 0], "3번 (수신자)", { sub: "MAC:33", tone: "paper", labelPos: "front" });
    const links: Entity[] = [
      cable("l1", baseOf(p1), baseOf(l2sw), { style: "bad" }),
      cable("l2", baseOf(p2), baseOf(l2sw)),
      cable("l3", baseOf(l2sw), baseOf(p3)),
    ];

    const tblOk = shelf("tbl", [2.6, 4.8, 0], [{ text: "P1:11", tone: "paper" }, { text: "P2:22", tone: "l2" }, { text: "P3:33", tone: "l2" }], { label: "정상 MAC 테이블" });
    const tblBad = shelf("tbl", [2.6, 4.8, 0], [{ text: "P1:22!", tone: "bad" }, { text: "P2:??", tone: "warn" }, { text: "P3:33", tone: "l2" }], { label: "오염된 MAC 테이블 (2번이 P1로 덮어쓰임!)" });

    return [
      {
        title: "출발지 MAC 위조",
        body: "해킹은 속임에서 출발한다. 1번이 3번에게 프레임을 보내면서 출발지 MAC을 자기 주소(11)가 아닌 2번 주소(22)로 바꿔 보낸다.",
        changed: [["+", "1번이 Src=22(위조) 프레임을 3번에게 송신"]],
        focus: ["p1", "sw", "p3", "tbl", "f-spoof"],
        tiles: [{ label: "위조 필드", value: "Src MAC = 2번", tone: "bad" }],
        entities: [
          p1,
          p2,
          l2sw,
          p3,
          tblOk,
          ...links,
          flow("f-spoof", [topOf(p1), topOf(l2sw), topOf(p3)], "bad", "Src:22(위조) → Dst:33"),
        ],
      },
      {
        title: "순진한 스위치 오염",
        body: "대부분의 기술은 순진해서 조작 가능성을 의심하지 않는다. L2 스위치는 포트 1에서 Src:22가 들어온 것을 보고 MAC 테이블에 '2번 = 포트 1'로 잘못 덮어쓴다.",
        changed: [["~", "MAC 테이블 오염: 22번 주소가 포트 1로 변경"]],
        focus: ["sw", "tbl", "c-poi"],
        entities: [
          p1,
          p2,
          l2sw,
          p3,
          tblBad,
          ...links,
          callout("c-poi", [3.2, 4.8, 0.5], [5.8, 4.4, 1.3], "스위치도 속아 테이블이 오염됨!", "bad"),
        ],
      },
      {
        title: "엉뚱한 응답과 혼란",
        body: "3번은 2번이 보낸 줄 알고 응답(Dst:22)을 보낸다. 2번은 시킨 적 없는 택배를 받거나, 테이블 오염 탓에 응답이 공격자(1번) 쪽으로 새어 네트워크가 혼란에 빠진다.",
        key: "출발지 MAC을 위조하면 응답이 엉뚱한 곳으로 가고 L2 스위치의 MAC 테이블까지 오염된다",
        changed: [["+", "3번의 응답(Dst:22)이 위조 경로/2번으로 어긋남"]],
        focus: ["p3", "sw", "p1", "p2", "tbl", "f-rep"],
        tiles: [{ label: "피해 1", value: "원치 않은 응답/도청", tone: "bad" }, { label: "피해 2", value: "MAC 테이블 혼란", tone: "warn" }],
        entities: [
          p1,
          p2,
          l2sw,
          p3,
          tblBad,
          ...links,
          flow("f-rep", [topOf(p3), topOf(l2sw), topOf(p1)], "bad", "Dst:22 응답 → 1번으로 새거나 혼란"),
          tag("t-v", above(p2, 0.9), "주문 안 한 택배·통신 단절", "warn"),
        ],
      },
    ];
  },
};

/** 11. L2 Access 스위치 */
const s11: SceneDef = {
  badge: "개념",
  steps: () => {
    const ep1 = host("e1", [0.6, 0.9, 0], "PC 1", { tone: "paper" });
    const ep2 = host("e2", [0.6, 3.6, 0], "PC 2..23", { tone: "paper", labelPos: "front" });
    const acc = sw("acc", [4.3, 2.2, 0], "L2 Access 스위치", { sub: "24포트 (사무실 방 1개)", labelPos: "front" });
    const up = sw("up", [8.0, 2.2, 0], "상위 스위치", { sub: "Distribution", tone: "l3", labelPos: "front" });
    const ports = shelf(
      "ports",
      [2.6, 4.7, 0],
      [
        { text: "1~23: End-point", tone: "l2" },
        { text: "24: Uplink", tone: "l3" },
      ],
      { cell: 1.9, label: "24포트 분배 (23개 단말 + 1개 업링크)" },
    );

    const links: Entity[] = [
      cable("l1", baseOf(ep1), baseOf(acc)),
      cable("l2", baseOf(ep2), baseOf(acc)),
      cable("l3", baseOf(acc), baseOf(up), { tone: "l3", label: "Uplink(1포트)" }),
    ];

    return [
      {
        title: "Access = 단말과 맞닿음",
        body: "End-point와 직접 맞닿은 스위치가 L2 Access 스위치다. 네트워크에서 'Access'는 단말과 직접 연결된다는 뜻이며, 무선 AP(Access Point)도 같은 의미다.",
        changed: [["+", "End-point(PC)와 직접 연결된 L2 Access 스위치"]],
        focus: ["e1", "e2", "acc", "c-acc"],
        tiles: [{ label: "Access 의미", value: "End-point 직접 연결", tone: "l2" }, { label: "규모", value: "사무실 방 1개", tone: "paper" }],
        entities: [
          ep1,
          ep2,
          acc,
          up,
          ...links,
          callout("c-acc", topOf(acc, 0), [3.8, 0.3, 1.8], "무선 AP도 Access Point!", "l2"),
        ],
      },
      {
        title: "24포트 = 23 + 1 업링크",
        body: "24포트 Access 스위치에 연결할 수 있는 End-point는 최대 23개다. 나머지 1개 포트는 상위 스위치로 올라가는 업링크(Uplink)로 써야 외부와 이어진다.",
        key: "Access 스위치는 End-point와 직접 닿으며, 24포트 중 1개는 상위 업링크로 쓴다",
        changed: [["+", "23개 단말 포트 + 1개 Uplink 분배 선반 표시"]],
        focus: ["acc", "up", "ports", "f-up"],
        tiles: [{ label: "단말 최대", value: "23대", tone: "l2" }, { label: "상위 연결", value: "Uplink 1포트", tone: "l3" }],
        entities: [
          ep1,
          ep2,
          acc,
          up,
          ports,
          ...links,
          flow("f-up", [topOf(ep1), topOf(acc), topOf(up)], "req", "Uplink로 상위 전달"),
        ],
      },
    ];
  },
};

/** 12. L2 Distribution 스위치와 라우터 */
const s12: SceneDef = {
  badge: "과정",
  steps: () => {
    const a1 = sw("a1", [0.6, 0.9, 0], "Access 1 (방1)", { sub: "10만 원대" });
    const a2 = sw("a2", [0.6, 3.7, 0], "Access 2 (방2)", { sub: "10만 원대", labelPos: "front" });
    const dist = sw("dist", [4.1, 2.3, 0], "Distribution", { sub: "100만 원대 · 집선", tone: "l3", labelPos: "front" });
    const rtr = router("rtr", [7.1, 2.3, 0], "라우터 (GW)", { sub: "LAN/WAN 경계", tone: "l4", labelPos: "front" });
    const wan = cloud("wan", [9.6, 2.3, 0], "WAN", { tone: "warn", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(a1), baseOf(dist)),
      cable("l2", baseOf(a2), baseOf(dist)),
      cable("l3", baseOf(dist), baseOf(rtr), { tone: "l3" }),
      cable("l4", baseOf(rtr), baseOf(wan), { tone: "warn" }),
    ];
    const base: Entity[] = [a1, a2, dist, rtr, wan, ...links];

    return [
      {
        title: "Access → Distribution",
        body: "L2 Distribution 스위치는 End-point가 아니라 각 방의 Access 스위치를 묶어 주는 상위 스위치다. 각 Access의 업링크가 여기로 모여 한 층이나 건물을 연결한다.",
        changed: [["+", "방1·방2 Access 업링크 → Distribution 집선"]],
        focus: ["a1", "a2", "dist", "f-ad"],
        tiles: [{ label: "Access", value: "방 단위 (10만대)", tone: "l2" }, { label: "Distribution", value: "Access 집선 (100만대)", tone: "l3" }],
        entities: [...base, flow("f-ad", [topOf(a1), topOf(dist)], "l2", "업링크 집선")],
      },
      {
        title: "라우터 = LAN/WAN 경계",
        body: "Distribution 위에는 게이트웨이 역할을 하는 라우터가 선다. 라우터가 바로 집 안(LAN)과 집 밖(WAN·인터넷)을 가르는 출입구다.",
        key: "Access(방) → Distribution(집선) → Router(게이트웨이, LAN/WAN 경계) 계층으로 이어진다",
        changed: [["+", "Distribution → 라우터(GW) → WAN 외부 출구 흐름"]],
        focus: ["dist", "rtr", "wan", "f-gw", "c-gw"],
        tiles: [{ label: "라우터 역할", value: "게이트웨이", tone: "l4" }, { label: "위치", value: "LAN ↔ WAN 경계", tone: "warn" }],
        entities: [
          ...base,
          flow("f-gw", [topOf(dist), topOf(rtr), topOf(wan)], "req", "게이트웨이 통과 → WAN"),
          callout("c-gw", topOf(rtr, 0), [5.8, 0.3, 1.9], "LAN과 WAN의 경계 = 게이트웨이", "l4"),
        ],
      },
    ];
  },
};

/** 13. AWS 환경의 특수성 */
const s13: SceneDef = {
  badge: "비교",
  steps: () => {
    const onPrem = plate("p-on", [0.4, 0.8, 0], [3.8, 4.4], "l2", "온프레미스 (물리 L2)");
    const aws = plate("p-aws", [4.8, 0.8, 0], [5.0, 4.4], "l3", "AWS VPC (SDN 추상화)");

    const oSw = sw("osw", [1.2, 2.2, 0], "L2 스위치", { sub: "MAC·ARP·VLAN", labelPos: "front" });
    const sdn = box("sdn", [5.3, 2.2, 0], [3.8, 2.0, 0.9], "l3", "SDN 가상 패브릭", {
      sub: "L2 감춤 · IP 기반 라우팅",
      labelPos: "front",
    });
    const ec1 = server("ec1", [5.3, 2.3, 1.2], "EC2 A", { size: [1.4, 1.4, 1.2], tone: "l7" });
    const ec2 = server("ec2", [7.7, 2.3, 1.2], "EC2 B", { size: [1.4, 1.4, 1.2], tone: "l7" });

    return [
      {
        title: "AWS엔 L2 설정이 없다",
        body: "AWS VPC는 SDN(소프트웨어 정의 네트워크)으로 L2를 완전히 추상화한다. MAC 기반 브로드캐스트나 VLAN 직접 설정이 노출되지 않고 가상 패브릭이 IP 기반으로 라우팅한다.",
        changed: [["+", "온프레미스 물리 L2 vs AWS SDN 추상화 대비"]],
        focus: ["sdn", "ec1", "ec2", "f-sdn"],
        tiles: [{ label: "AWS L2", value: "노출·설정 불가", tone: "bad" }, { label: "구현 방식", value: "SDN 가상 패브릭", tone: "l3" }],
        entities: [
          onPrem,
          aws,
          oSw,
          sdn,
          ec1,
          ec2,
          flow("f-sdn", [topOf(ec1), topOf(ec2)], "l3", "IP 기반 가상 라우팅"),
        ],
      },
      {
        title: "서브넷·보안그룹으로 대체",
        body: "AWS에서는 ARP도 가상화해 처리하고 L2 VLAN을 못 만드는 대신, 서브넷(Subnet)과 보안 그룹(Security Group) 설정으로 네트워크 분리와 접근 제어를 대신한다.",
        key: "AWS VPC는 SDN으로 L2(MAC·브로드캐스트·VLAN)를 숨기고, 서브넷과 보안 그룹으로 대체한다",
        changed: [["+", "서브넷·보안 그룹 대체 수단 범례 추가"]],
        focus: ["sdn", "c-no", "c-alt"],
        tiles: [{ label: "대체 수단", value: "서브넷 · 보안 그룹", tone: "res" }],
        entities: [
          onPrem,
          aws,
          oSw,
          sdn,
          ec1,
          ec2,
          callout("c-no", [5.3, 4.1, 0.5], [1.0, 4.9, 0.9], "브로드캐스트·VLAN 직접 설정 없음", "bad"),
          callout("c-alt", topOf(ec2, 0), [6.4, 0.3, 2.8], "대신 서브넷 + 보안 그룹으로 제어", "res"),
        ],
      },
    ];
  },
};

/** 14. VLAN (인터랙티브 #2) */
const s14: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "vlanMode",
      label: "LAN 구성 방식",
      options: [
        { value: "phys", label: "물리 LAN (방 단위)" },
        { value: "vlan", label: "VLAN (논리 묶음)" },
      ],
    },
  ],
  defaults: { vlanMode: "vlan" },
  steps: (p) => {
    const isVlan = p.vlanMode === "vlan";
    const dist = sw("dist", [4.0, 0.8, 0], "Distribution", {
      sub: isVlan ? "VLAN 10 / 20 설정" : "단순 연결",
      tone: isVlan ? "l4" : "l3",
    });
    const swA = sw("swA", [1.2, 2.4, 0], "방 A Access", { tone: "l2" });
    const swB = sw("swB", [6.8, 2.4, 0], "방 B Access", { tone: "l2" });

    const a1 = host("a1", [0.4, 4.3, 0], "방A PC1", { tone: isVlan ? "l4" : "l2", sub: isVlan ? "VLAN 10" : "방A LAN", labelPos: "front" });
    const a2 = host("a2", [2.6, 4.3, 0], "방A PC2", { tone: isVlan ? "l7" : "l2", sub: isVlan ? "VLAN 20" : "방A LAN", labelPos: "front" });
    const b1 = host("b1", [5.8, 4.3, 0], "방B PC1", { tone: isVlan ? "l4" : "l3", sub: isVlan ? "VLAN 10" : "방B LAN", labelPos: "front" });
    const b2 = host("b2", [8.0, 4.3, 0], "방B PC2", { tone: isVlan ? "l7" : "l3", sub: isVlan ? "VLAN 20" : "방B LAN", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(a1), baseOf(swA)),
      cable("l2", baseOf(a2), baseOf(swA)),
      cable("l3", baseOf(b1), baseOf(swB)),
      cable("l4", baseOf(b2), baseOf(swB)),
      cable("l5", baseOf(swA), baseOf(dist)),
      cable("l6", baseOf(swB), baseOf(dist)),
    ];

    return [
      {
        title: "논리적 = 가상(Virtual)",
        body: "IT에서 '논리적(logical)'은 거의 '가상(virtual)'과 같은 뜻이다. 물리 케이블을 뽑아 옮기지 않고 스위치 소프트웨어 설정만으로 LAN 구획을 바꾸는 기술이 VLAN이다.",
        changed: [["+", "방 A·B 물리 배선 위에 논리(가상) VLAN 개념 도입"]],
        focus: ["dist", "swA", "swB"],
        tiles: [{ label: "치환 요령", value: "논리적 = 가상(Virtual)", tone: "l4" }],
        entities: [dist, swA, swB, a1, a2, b1, b2, ...links],
      },
      {
        title: isVlan ? "VLAN: 방 넘어 묶기" : "물리 LAN: 방 단위 고정",
        body: isVlan
          ? "VLAN을 적용하면 방 A의 PC1과 방 B의 PC1을 같은 VLAN 10(보라)으로, 나머지 둘을 VLAN 20(청록)으로 묶어 물리 위치와 무관하게 논리적 LAN을 구성한다."
          : "물리 LAN에서는 같은 Access 스위치에 꽂힌 방 A PC들끼리, 방 B PC들끼리만 한 LAN이 된다. 'VLAN'으로 전환해 논리 묶음을 비교해 보자.",
        key: "VLAN은 물리 케이블을 바꾸지 않고 스위치 설정으로 논리적(가상) LAN을 나누고 묶는 기술이다",
        changed: [["~", isVlan ? "방A PC1 + 방B PC1 → VLAN 10 논리 묶음" : "물리 스위치 기준 방 A / 방 B 고정"]],
        focus: isVlan ? ["a1", "b1", "dist", "f-v10"] : ["a1", "a2", "swA", "f-ph"],
        controls: ["vlanMode"],
        tiles: [
          { label: "현재 모드", value: isVlan ? "VLAN (논리 묶음)" : "물리 LAN", tone: isVlan ? "l4" : "l2" },
          { label: "배선 변경", value: "불필요 (S/W 설정)", tone: "res" },
        ],
        entities: [
          dist,
          swA,
          swB,
          a1,
          a2,
          b1,
          b2,
          ...links,
          isVlan
            ? flow("f-v10", [topOf(a1), topOf(swA), topOf(dist), topOf(swB), topOf(b1)], "l4", "VLAN 10 (같은 논리 LAN)")
            : flow("f-ph", [topOf(a1), topOf(swA), topOf(a2)], "l2", "방 A 물리 LAN 내부 통신"),
        ],
      },
    ];
  },
};

/** qa. 질의응답: 네트워크 패브릭 */
const sQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const fab = plate("p-fab", [0.8, 0.8, 0], [8.2, 4.2], "l3", "네트워크 패브릭 (Network Fabric)");
    const s1b = sw("s1", [1.6, 1.4, 0], "스위치 1", { tone: "l3" });
    const s2b = sw("s2", [5.6, 1.4, 0], "스위치 2", { tone: "l3" });
    const s3b = sw("s3", [1.6, 3.6, 0], "스위치 3", { tone: "l2", labelPos: "front" });
    const s4b = sw("s4", [5.6, 3.6, 0], "스위치 4", { tone: "l2", labelPos: "front" });
    const links: Entity[] = [
      cable("c1", baseOf(s1b), baseOf(s3b)),
      cable("c2", baseOf(s1b), baseOf(s4b)),
      cable("c3", baseOf(s2b), baseOf(s3b)),
      cable("c4", baseOf(s2b), baseOf(s4b)),
    ];

    return [
      {
        title: "세그먼트와 전체 망",
        body: "강의에서는 네트워크 패브릭을 간단히 쪼개 둔 세그먼트 묶음, 즉 평면 구성도 위의 전체 구조로 이해해도 충분하다고 설명한다.",
        changed: [["+", "촘촘히 교차 연결된 스위치 패브릭 망"]],
        focus: ["s1", "s2", "s3", "s4"],
        tiles: [{ label: "쉬운 이해", value: "세그먼트 · 전체 구조", tone: "l2" }],
        entities: [fab, s1b, s2b, s3b, s4b, ...links],
      },
      {
        title: "하나의 거대한 스위치",
        body: "데이터센터·클라우드 실무에서는 여러 스위치가 직물(fabric)처럼 촘촘히 얽혀 마치 하나의 큰 스위치처럼 동작하는 네트워크 전체를 패브릭이라 부른다.",
        key: "네트워크 패브릭은 여러 스위치가 직물처럼 촘촘히 얽혀 하나의 큰 스위치처럼 동작하는 망 구조다",
        changed: [["+", "패브릭 전체를 통과하는 고속 교차 흐름"]],
        focus: ["s1", "s2", "s3", "s4", "f-fab", "t-fab"],
        tiles: [{ label: "실무 의미", value: "직물형 초고속 스위치망", tone: "l3" }],
        entities: [
          fab,
          s1b,
          s2b,
          s3b,
          s4b,
          ...links,
          flow("f-fab", [topOf(s3b), topOf(s1b), topOf(s4b)], "req", "하나의 큰 스위치처럼 전달"),
          tag("t-fab", [4.8, 0.3, 1.5], "직물(Fabric)처럼 얽힌 데이터센터 망", "l3"),
        ],
      },
    ];
  },
};

export const l2: LessonScenes = {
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
    "10": s10,
    "11": s11,
    "12": s12,
    "13": s13,
    "14": s14,
    "qa": sQa,
  },
  fallback: s9,
};
