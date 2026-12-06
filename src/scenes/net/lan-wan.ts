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

/** 1. 스푸핑과 LAN 침투 */
const s1: SceneDef = {
  badge: "문제",
  steps: () => {
    const lan = plate("p-lan", [3.0, 0.8, 0], [6.6, 4.4], "l2", "LAN (집 안)");
    const outAtk = attacker("out", [0.6, 2.3, 0], "외부 공격자", { labelPos: "front" });
    const inAtk = attacker("in", [4.0, 1.2, 0], "침투 공격자", { sub: "MAC 변조(스푸핑)" });
    const l2sw = sw("sw", [4.6, 3.6, 0], "L2 스위치", { labelPos: "front" });
    const vic = host("vic", [7.6, 2.3, 0], "내부 PC", { sub: "피해 대상", labelPos: "front" });

    return [
      {
        title: "스푸핑 = 주소 속이기",
        body: "MAC 주소를 조작·위조·변조하는 행위를 모두 묶어 스푸핑(Spoofing)이라 부른다. 같은 기술이라도 목적이 해킹이면 곧바로 MAC 스푸핑 공격이 된다.",
        changed: [["+", "공격자의 MAC 주소 변조(스푸핑) 개념"]],
        focus: ["in", "sw", "vic", "f-sp"],
        tiles: [{ label: "스푸핑", value: "주소 조작·위조", tone: "bad" }, { label: "해킹 목적", value: "MAC 스푸핑 어택", tone: "bad" }],
        entities: [
          lan,
          inAtk,
          l2sw,
          vic,
          cable("l1", baseOf(inAtk), baseOf(l2sw), { style: "bad" }),
          cable("l2", baseOf(l2sw), baseOf(vic)),
          flow("f-sp", [topOf(inAtk), topOf(l2sw), topOf(vic)], "bad", "위조된 MAC 프레임"),
        ],
      },
      {
        title: "대전제: LAN 침투",
        body: "L2 MAC 스푸핑은 집 안(LAN) 내부에서만 통하는 공격이다. 따라서 이 공격이 성립하려면 공격자가 먼저 내부 LAN 안까지 침투해야 한다는 대전제가 깔린다.",
        key: "주소를 속이는 것이 스푸핑이며, L2 MAC 스푸핑 공격의 대전제는 내부 LAN 침투다",
        changed: [["+", "외부 공격자 → 집 안(LAN) 침투 선행 조건 표시"]],
        focus: ["out", "in", "f-ent", "c-pre"],
        entities: [
          lan,
          outAtk,
          inAtk,
          l2sw,
          vic,
          cable("l0", baseOf(outAtk), baseOf(inAtk), { style: "dashed", tone: "bad" }),
          cable("l1", baseOf(inAtk), baseOf(l2sw), { style: "bad" }),
          cable("l2", baseOf(l2sw), baseOf(vic)),
          flow("f-ent", [topOf(outAtk), topOf(inAtk)], "bad", "LAN(집 안) 침투 선행"),
          callout("c-pre", [3.0, 4.9, 0.2], [0.5, 5.2, 0.8], "대전제: 집 안(LAN) 경계 돌파", "warn"),
        ],
      },
    ];
  },
};

/** 2. 신뢰할 수 없는 LAN: 게임방과 카페 */
const s2: SceneDef = {
  badge: "문제",
  steps: () => {
    const pubLan = plate("p-pl", [0.4, 0.8, 0], [9.2, 4.5], "warn", "신뢰할 수 없는 LAN (게임방 · 카페)");
    const me = host("me", [1.0, 1.3, 0], "내 자리 PC", { tone: "paper" });
    const stranger = attacker("st", [1.0, 3.7, 0], "옆자리 남남", { sub: "같은 L2 스위치", labelPos: "front" });
    const l2sw = sw("sw", [4.8, 2.4, 0], "L2 Access 스위치", { sub: "보안 기능 탑재", tone: "l2", labelPos: "front" });
    const sec = box("sec", [7.6, 2.4, 0], [1.7, 1.6, 1.2], "res", "보안 모듈", { icon: "firewall", sub: "스푸핑 탐지·차단", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(me), baseOf(l2sw)),
      cable("l2", baseOf(stranger), baseOf(l2sw), { style: "bad" }),
      cable("l3", baseOf(l2sw), baseOf(sec), { tone: "res" }),
    ];

    return [
      {
        title: "남남이 묶인 한 LAN",
        body: "집 안은 가족이라 믿지만, 게임방과 카페는 모르는 남남이 같은 L2 Access 스위치 하나에 함께 묶여 있다. 그래서 카페는 해커들의 놀이터가 되기 쉽다.",
        changed: [["+", "같은 L2 스위치에 묶인 내 PC와 옆자리 공격자"]],
        focus: ["me", "st", "sw", "f-atk"],
        tiles: [{ label: "위험 LAN", value: "게임방 · 카페", tone: "warn" }, { label: "원인", value: "남남과 같은 L2 망", tone: "bad" }],
        entities: [
          pubLan,
          me,
          stranger,
          l2sw,
          ...links.slice(0, 2),
          flow("f-atk", [topOf(stranger), topOf(l2sw), topOf(me)], "bad", "옆자리 MAC 스푸핑"),
        ],
      },
      {
        title: "보안 스위치의 등장",
        body: "게임방 등에서 같은 LAN 안의 스푸핑 사고가 잇따르자, L2 스위치 자체에 MAC 스푸핑을 탐지하고 포트를 차단하는 보안 기능이 들어가게 되었다.",
        key: "게임방·카페처럼 남남이 모인 신뢰 불가 LAN 때문에 보안 기능을 갖춘 L2 스위치가 생겼다",
        changed: [["+", "L2 스위치 내 MAC 스푸핑 탐지·차단 보안 모듈 추가"]],
        focus: ["st", "sw", "sec", "f-blk"],
        tiles: [{ label: "대응 장비", value: "보안 L2 스위치", tone: "res" }],
        entities: [
          pubLan,
          me,
          stranger,
          l2sw,
          sec,
          ...links,
          flow("f-blk", [topOf(stranger), topOf(l2sw)], "bad", "스푸핑 탐지 → 차단", { fail: true }),
          tag("t-ok", above(sec, 0.9), "비정상 MAC 변경 즉시 차단", "res"),
        ],
      },
    ];
  },
};

/** 3. LAN과 WAN의 경계는 라우터 */
const s3: SceneDef = {
  badge: "개념",
  steps: () => {
    const lan = plate("p-lan", [0.4, 0.9, 0], [4.0, 4.2], "l2", "프라이빗 로컬 LAN");
    const wan = plate("p-wan", [6.6, 0.9, 0], [3.2, 4.2], "warn", "WAN (외부 인터넷)");
    const pc = host("pc", [1.0, 2.3, 0], "내부 PC", { tone: "l2", labelPos: "front" });
    const rtr = router("rtr", [4.8, 2.3, 0], "라우터", { sub: "LAN ↔ WAN 경계", tone: "l3", labelPos: "front" });
    const inet = cloud("inet", [7.1, 2.2, 0], "WAN 인터넷", { tone: "warn", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(pc), baseOf(rtr), { tone: "l2" }),
      cable("l2", baseOf(rtr), baseOf(inet), { tone: "warn" }),
    ];

    return [
      {
        title: "경계면엔 항상 라우터",
        body: "LAN과 WAN의 경계면에는 언제나 라우터가 서 있다. 라우터 안쪽은 프라이빗한 로컬 LAN이고, 라우터를 한 걸음 넘어가면 곧장 WAN이 시작된다.",
        key: "LAN(안쪽)과 WAN(바깥)을 가르는 경계면에는 항상 라우터가 있다",
        changed: [["+", "로컬 LAN — 라우터(경계) — WAN 인터넷 구분"]],
        focus: ["pc", "rtr", "inet", "c-bd"],
        tiles: [{ label: "안쪽", value: "프라이빗 LAN", tone: "l2" }, { label: "경계 장비", value: "라우터", tone: "l3" }],
        entities: [
          lan,
          wan,
          pc,
          rtr,
          inet,
          ...links,
          callout("c-bd", topOf(rtr, 0), [3.8, 0.2, 1.9], "LAN과 WAN의 경계 = 라우터", "l3"),
        ],
      },
      {
        title: "라우터를 넘어 외부로",
        body: "내부 LAN에서 나가는 외부 트래픽은 반드시 경계 라우터를 거쳐 WAN으로 나간다. 반대로 외부에서 들어올 때도 라우터가 첫 관문이 된다.",
        changed: [["+", "내부 PC → 경계 라우터 → WAN 외부 이동 흐름"]],
        focus: ["pc", "rtr", "inet", "f-out"],
        entities: [
          lan,
          wan,
          pc,
          rtr,
          inet,
          ...links,
          flow("f-out", [topOf(pc), topOf(rtr), topOf(inet)], "req", "라우터 통과 → WAN"),
        ],
      },
    ];
  },
};

/** 4. Broadcast: 방송 주소 */
const s4: SceneDef = {
  badge: "개념",
  steps: () => {
    const office = box("off", [0.8, 2.3, 0], [1.9, 1.6, 1.1], "warn", "관리사무소", { sub: "Broadcast 송신", labelPos: "front" });
    const b10 = box("b10", [4.4, 0.9, 0], [1.9, 1.4, 1.2], "req", "10동 (대상)", { sub: "문제 발생 동" });
    const b11 = box("b11", [4.4, 3.6, 0], [1.9, 1.4, 1.2], "bad", "11동 (무관)", { sub: "일요일 낮잠 방해", labelPos: "front" });
    const b12 = box("b12", [7.6, 2.3, 0], [1.9, 1.4, 1.2], "bad", "12동 (무관)", {
      sub: "불필요한 수신",
      meter: { value: 9, max: 10, label: "비효율↑", tone: "bad" },
      labelPos: "front",
    });

    const links: Entity[] = [
      cable("l1", baseOf(office), baseOf(b10), { tone: "warn" }),
      cable("l2", baseOf(office), baseOf(b11), { style: "bad" }),
      cable("l3", baseOf(office), baseOf(b12), { style: "bad" }),
    ];

    return [
      {
        title: "방송 주소 = 모두에게",
        body: "Broadcast는 L2 MAC과 L3 IP 모두에 따로 존재하는 특수 방송 주소다. 꼭 필요할 때 쓰지만 아파트 전체 방송처럼 무관한 집까지 깨워 대단히 비효율적이다.",
        changed: [["+", "관리사무소 전체 방송이 10·11·12동 모두를 깨움"]],
        focus: ["off", "b10", "b11", "b12", "f-b1", "f-b2"],
        tiles: [{ label: "성격", value: "필수지만 비효율적", tone: "warn" }, { label: "존재 계층", value: "L2 MAC · L3 IP", tone: "l3" }],
        entities: [
          office,
          b10,
          b11,
          b12,
          ...links,
          flow("f-b1", [topOf(office), topOf(b10)], "warn", "전체 방송"),
          flow("f-b2", [topOf(office), topOf(b11)], "bad", "무관한 동도 수신!"),
        ],
      },
      {
        title: "범위를 줄여야 한다",
        body: "10동 문제라면 10동에만 방송하면 되듯, 방송 없이 보낼 수 있으면 안 쓰는 게 낫고 꼭 써야 하면 브로드캐스트 도달 범위를 작게 쪼개야 한다.",
        key: "브로드캐스트는 필수적이지만 매우 비효율적이므로 반드시 도달 범위를 줄여야 한다",
        changed: [["~", "10동 범위로 방송을 축소해 11·12동 방해 차단"]],
        focus: ["off", "b10", "f-narrow", "c-lim"],
        tiles: [{ label: "설계 원칙", value: "방송 범위 최소화", tone: "res" }],
        entities: [
          office,
          b10,
          box("b11", [4.4, 3.6, 0], [1.9, 1.4, 1.2], "neutral", "11동 (평온)", { emphasis: "dim", labelPos: "front" }),
          box("b12", [7.6, 2.3, 0], [1.9, 1.4, 1.2], "neutral", "12동 (평온)", { emphasis: "dim", labelPos: "front" }),
          cable("l1", baseOf(office), baseOf(b10), { tone: "res" }),
          flow("f-narrow", [topOf(office), topOf(b10)], "res", "10동 한정 방송"),
          callout("c-lim", topOf(b10, 0), [6.4, 0.5, 1.9], "필요한 구역에만 닿도록 범위 축소", "res"),
        ],
      },
    ];
  },
};

/** 5. Unicast와 Broadcast (인터랙티브 #1) */
const s5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "cast",
      label: "전송 방식 (목적지 MAC)",
      options: [
        { value: "uni", label: "Unicast (MAC:22)" },
        { value: "bcast", label: "Broadcast (FF×6)" },
      ],
    },
  ],
  defaults: { cast: "bcast" },
  steps: (p) => {
    const isBcast = p.cast === "bcast";
    const pc1 = host("pc1", [0.6, 2.3, 0], "PC 1 (송신)", { tone: "req", labelPos: "front" });
    const l2sw = sw("sw", [4.0, 2.3, 0], "L2 스위치", {
      sub: isBcast ? "전체 복제 (부담↑)" : "단일 포트 전달",
      tone: isBcast ? "warn" : "l2",
      meter: { value: isBcast ? 9 : 2, max: 10, label: isBcast ? "부하 높음" : "부하 낮음", tone: isBcast ? "bad" : "res" },
      labelPos: "front",
    });
    const pc2 = host("pc2", [7.6, 0.6, 0], "PC 2", { sub: "MAC:22", tone: "res" });
    const pc3 = host("pc3", [7.6, 2.3, 0], "PC 3", {
      sub: "MAC:33",
      tone: isBcast ? "warn" : "paper",
      emphasis: isBcast ? "normal" : "dim",
    });
    const pc4 = host("pc4", [7.6, 4.0, 0], "PC 4", {
      sub: "MAC:44",
      tone: isBcast ? "warn" : "paper",
      emphasis: isBcast ? "normal" : "dim",
      labelPos: "front",
    });

    const dstHdr = shelf(
      "hdr",
      [1.8, 4.8, 0],
      isBcast
        ? [{ text: "FF", tone: "warn" }, { text: "FF", tone: "warn" }, { text: "FF", tone: "warn" }, { text: "FF", tone: "warn" }, { text: "FF", tone: "warn" }, { text: "FF", tone: "warn" }]
        : [{ text: "00", tone: "l2" }, { text: "11", tone: "l2" }, { text: "22", tone: "res" }, { text: "22", tone: "res" }, { text: "22", tone: "res" }, { text: "22", tone: "res" }],
      { label: isBcast ? "Dst MAC = FF-FF-FF-FF-FF-FF (48bit 모두 1)" : "Dst MAC = PC 2 특정 MAC 주소" },
    );

    const links: Entity[] = [
      cable("l1", baseOf(pc1), baseOf(l2sw)),
      cable("l2", baseOf(l2sw), baseOf(pc2), { tone: "res" }),
      cable("l3", baseOf(l2sw), baseOf(pc3), { tone: isBcast ? "warn" : "neutral" }),
      cable("l4", baseOf(l2sw), baseOf(pc4), { tone: isBcast ? "warn" : "neutral" }),
    ];

    return [
      {
        title: "목적지 MAC 확인",
        body: "유니캐스트는 특정 NIC의 MAC 주소를 적고, 브로드캐스트는 48비트가 모두 1인 FF-FF-FF-FF-FF-FF를 적는다. 스위치는 이 목적지 MAC을 보고 전달 대상을 정한다.",
        changed: [["+", isBcast ? "목적지 MAC = FF×6 (Broadcast)" : "목적지 MAC = PC 2 (Unicast)"]],
        focus: ["pc1", "sw", "hdr"],
        controls: ["cast"],
        tiles: [{ label: "목적지 MAC", value: isBcast ? "FF-FF-FF-FF-FF-FF" : "특정 NIC MAC", tone: isBcast ? "warn" : "l2" }],
        entities: [pc1, l2sw, pc2, pc3, pc4, dstHdr, ...links],
      },
      {
        title: isBcast ? "Broadcast: 모두에게" : "Unicast: 둘만 속닥속닥",
        body: isBcast
          ? "목적지가 FF×6이면 스위치가 연결된 모든 포트(PC 2·3·4)로 프레임을 복제해 뿌린다. 24포트 스위치라면 한 번의 브로드캐스트에도 스위치 부담이 크게 늘어난다."
          : "목적지 MAC을 PC 2로 특정하면 스위치는 PC 2 단자로만 프레임을 보낸다. PC 3·4에는 가지 않으며 둘만 조용히 속닥속닥 통신한다.",
        key: "특정 MAC은 Unicast(단일 포트), FF-FF-FF-FF-FF-FF는 Broadcast(전체 포트 전달)다",
        changed: [["~", isBcast ? "전 포트(PC 2·3·4) 일괄 복제 전송" : "PC 2 단자 하나로만 조용히 전송"]],
        focus: isBcast ? ["pc1", "sw", "pc2", "pc3", "pc4", "hdr", "f1", "f2"] : ["pc1", "sw", "pc2", "hdr", "f1"],
        controls: ["cast"],
        tiles: [
          { label: "전송 방식", value: isBcast ? "Broadcast (1:전체)" : "Unicast (1:1)", tone: isBcast ? "warn" : "res" },
          { label: "스위치 부하", value: isBcast ? "높음 (전 포트 복제)" : "낮음", tone: isBcast ? "bad" : "res" },
        ],
        entities: [
          pc1,
          l2sw,
          pc2,
          pc3,
          pc4,
          dstHdr,
          ...links,
          flow("f1", [topOf(pc1), topOf(l2sw), topOf(pc2)], isBcast ? "warn" : "res", isBcast ? "전 포트 복제 (PC2)" : "1:1 유니캐스트"),
          ...(isBcast
            ? [
                flow("f2", [topOf(l2sw), topOf(pc4)], "warn", "PC3·PC4까지 모두 수신"),
                tag("t-all", above(pc3, 0.9), "모든 단말이 강제 수신!", "warn"),
              ]
            : []),
        ],
      },
    ];
  },
};

/** 6. 브로드캐스트 도달 범위와 LAN 구분 (인터랙티브 #2) */
const s6: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "distPolicy",
      label: "Distribution 정책",
      options: [
        { value: "isolate", label: "다른 방 차단 (기본)" },
        { value: "open", label: "다른 방까지 허용" },
      ],
    },
  ],
  defaults: { distPolicy: "isolate" },
  steps: (p) => {
    const isOpen = p.distPolicy === "open";
    const pc1 = host("pc1", [0.4, 0.9, 0], "방1 PC", { sub: "Broadcast 송신", tone: "warn" });
    const acc1 = sw("a1", [3.0, 0.9, 0], "방1 Access", { sub: "방1 전체 전파", tone: "warn" });
    const acc2 = sw("a2", [3.0, 3.8, 0], "방2 Access", {
      sub: isOpen ? "방송 도달!" : "차단됨",
      tone: isOpen ? "warn" : "neutral",
      emphasis: isOpen ? "normal" : "dim",
      labelPos: "front",
    });
    const dist = sw("dist", [5.9, 2.3, 0], "Distribution", { sub: "전달 범위 결정", tone: "l3", labelPos: "front" });
    const rtr = router("rtr", [8.6, 2.3, 0], "라우터", { sub: "방송 절대 차단!", tone: "bad", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(pc1), baseOf(acc1), { tone: "warn" }),
      cable("l2", baseOf(acc1), baseOf(dist), { tone: "warn" }),
      cable("l3", baseOf(dist), baseOf(acc2), { style: isOpen ? "cable" : "dashed", tone: isOpen ? "warn" : "neutral" }),
      cable("l4", baseOf(dist), baseOf(rtr), { style: "bad" }),
    ];

    return [
      {
        title: "Access는 하나로 묶임",
        body: "L2 Access 스위치 수준에서는 브로드캐스트가 방 전체에 그대로 퍼진다. 이어 업링크를 타고 상위 Distribution 스위치까지 올라간다.",
        changed: [["+", "방1 PC → 방1 Access(전체) → Distribution 상승"]],
        focus: ["pc1", "a1", "dist", "f-up"],
        tiles: [{ label: "Access 범위", value: "방 전체 일괄 전파", tone: "warn" }],
        entities: [
          pc1,
          acc1,
          acc2,
          dist,
          rtr,
          ...links,
          flow("f-up", [topOf(pc1), topOf(acc1), topOf(dist)], "warn", "방1 전체 + 업링크 상승"),
        ],
      },
      {
        title: "라우터는 못 넘는다",
        body: isOpen
          ? "Distribution이 다른 방까지 허용하면 방2 Access까지 방송이 번지지만, 어느 경우에도 라우터는 절대 통과하지 못한다. 브로드캐스트가 닿는 끝이 곧 LAN이다."
          : "보통 Distribution 스위치는 라우터 쪽으로는 보내되 다른 방(방2)으로는 차단해 범위를 줄인다. 그리고 라우터는 브로드캐스트를 절대 넘기지 않으므로 그 안쪽이 곧 LAN이다.",
        key: "브로드캐스트는 라우터를 통과하지 못하므로, 브로드캐스트가 닿는 범위가 곧 하나의 LAN이다",
        changed: [["~", isOpen ? "방2까지 확산 · 라우터에서 차단" : "Distribution이 방2 차단 · 라우터에서 완전 차단"]],
        focus: isOpen ? ["dist", "a2", "rtr", "f-rtr", "f-a2"] : ["dist", "rtr", "f-rtr", "c-lan"],
        controls: ["distPolicy"],
        tiles: [
          { label: "Distribution", value: isOpen ? "방2까지 전달" : "방2 차단(권장)", tone: isOpen ? "warn" : "res" },
          { label: "라우터 통과", value: "불가 (= LAN 경계)", tone: "bad" },
        ],
        entities: [
          pc1,
          acc1,
          acc2,
          dist,
          rtr,
          ...links,
          flow("f-rtr", [topOf(dist), topOf(rtr)], "bad", "라우터 통과 불가!", { fail: true }),
          ...(isOpen
            ? [flow("f-a2", [topOf(dist), topOf(acc2)], "warn", "방2까지 방송 확산")]
            : [callout("c-lan", topOf(rtr, 0), [6.2, 0.3, 1.9], "방송이 닿는 최대 범위 = LAN", "l3")]),
        ],
      },
    ];
  },
};

/** 7. OSI 7 Layer와 DoD 4계층 */
const s7: SceneDef = {
  badge: "정리",
  steps: () => {
    const nic = box("nic", [0.8, 2.2, 0], [1.9, 1.5, 0.9], "l2", "PC NIC", { icon: "nic", sub: "LAN 선 연결", labelPos: "front" });
    const acc = sw("acc", [4.2, 2.2, 0], "L2 Access 스위치", { sub: "물리 연결 구간", labelPos: "front" });
    const naZone = plate("p-na", [0.4, 1.3, 0], [6.6, 2.9], "l2", "DoD: Network Access 계층");

    const stack = [
      { id: "l12", label: "L1~L2 물리·링크", tone: "l2" as const, note: "Network Access" },
      { id: "l3", label: "L3 IP", tone: "l3" as const, note: "논리 주소·라우팅" },
      { id: "l4", label: "L4 TCP · UDP", tone: "l4" as const, note: "전송 계층 핵심" },
      { id: "l5", label: "L5 SSL (강사 강조)", tone: "warn" as const, note: "SSL 보안 · L6 생략" },
      { id: "l7", label: "L7 HTTP", tone: "l7" as const, note: "응용 계층 핵심" },
    ];
    const blocks = stack.map((it, i) =>
      box(it.id, [1.4, 1.9, i * 1.02], [2.9, 1.9, 0.66], it.tone, it.label, { labelPos: i === 0 ? "front" : "top" }),
    );
    const notes = stack.map((it, i) => {
      const z = i * 1.02 + 0.33;
      const zNote = z + (i - 2) * 0.42;
      return callout(`${it.id}-n`, [4.3, 2.85, z], [5.8, 2.2, zNote], it.note, it.tone);
    });

    return [
      {
        title: "Network Access 구간",
        body: "DoD 4계층 모델에서 PC의 NIC와 L2 Access 스위치가 LAN 선으로 연결되는 물리 구간이 바로 Network Access 계층이다. 이 토대 위에서 IP·TCP가 동작한다.",
        changed: [["+", "NIC ↔ L2 Access 스위치 = DoD Network Access 계층"]],
        focus: ["nic", "acc", "f-na"],
        tiles: [{ label: "DoD 1층", value: "Network Access", tone: "l2" }, { label: "물리 의미", value: "NIC ↔ Access 연결", tone: "l2" }],
        entities: [
          naZone,
          nic,
          acc,
          cable("l-na", baseOf(nic), baseOf(acc), { tone: "l2", label: "LAN 케이블" }),
          flow("f-na", [topOf(nic), topOf(acc)], "l2", "Network Access 구간"),
        ],
      },
      {
        title: "핵심 OSI 계층 지도",
        body: "강의에서 집중할 핵심 계층은 L2(Data Link), L3(IP), L4(TCP/UDP), L5(SSL), L7(HTTP)이다. L6는 실무에서 신경 쓰지 않아도 되며, L7 HTTP와 L5 SSL이 매우 중요하다.",
        key: "NIC↔L2 Access 구간이 DoD Network Access이며, 위로는 L3(IP)·L4(TCP/UDP)·L5(SSL)·L7(HTTP)가 핵심이다",
        changed: [["+", "강의 핵심 계층 5단 해부도와 범례"]],
        focus: ["l12", "l3", "l4", "l5", "l7"],
        entities: [...blocks, ...notes],
      },
    ];
  },
};

/** 8. MAC 주소는 바꿀 수 있다 */
const s8: SceneDef = {
  badge: "개념",
  steps: () => {
    const hwNic = box("hw", [2.0, 2.2, 0.0], [3.0, 2.0, 0.85], "neutral", "H/W NIC 기본 MAC", {
      icon: "nic",
      sub: "00-50-56-C0-00-08",
      labelPos: "front",
    });
    const drv = box("drv", [2.0, 2.2, 1.35], [3.0, 2.0, 0.85], "l4", "OS 드라이버 설정", {
      sub: "로컬 관리 주소 (우선!)",
    });
    const out = server("out", [7.8, 2.2, 0.4], "외부 통신", { sub: "드라이버 MAC 사용", tone: "l4", labelPos: "front" });

    return [
      {
        title: "MAC은 두 곳에 있다",
        body: "MAC 주소는 하드웨어 NIC에 기본값이 박혀 있지만, OS의 네트워크 어댑터 드라이버(고급 → 로컬 관리 주소)에서도 바꿀 수 있다. '없음'일 때만 하드웨어 값을 쓴다.",
        changed: [["+", "H/W NIC 기본 MAC 위에 OS 드라이버 MAC 레이어"]],
        focus: ["hw", "drv", "c-hw", "c-drv"],
        tiles: [{ label: "기본 위치", value: "H/W NIC", tone: "neutral" }, { label: "변경 위치", value: "OS 드라이버(고급 탭)", tone: "l4" }],
        entities: [
          hwNic,
          drv,
          out,
          cable("l-hd", topOf(hwNic, 0), baseOf(drv), { style: "dashed" }),
          callout("c-hw", [5.0, 3.2, 0.4], [6.2, 3.8, 0.5], "'없음'이면 H/W 기본값 사용", "neutral"),
          callout("c-drv", [5.0, 3.2, 1.75], [6.2, 0.8, 2.1], "16진수 입력 시 드라이버 값 우선!", "l4"),
        ],
      },
      {
        title: "드라이버 설정이 우선",
        body: "드라이버의 로컬 관리 주소에 새 16진수 값을 입력하면 하드웨어 MAC 대신 드라이버 설정값이 네트워크로 나간다. 이것이 스푸핑과 가상 MAC이 가능한 기술적 이유다.",
        key: "MAC 주소는 H/W에 기본값이 있지만 OS 드라이버에서 바꿀 수 있고, 드라이버 설정이 우선한다",
        changed: [["+", "드라이버 설정 MAC이 우선 적용되어 외부 송신"]],
        focus: ["drv", "out", "f-ov"],
        entities: [
          hwNic,
          drv,
          out,
          cable("l-do", baseOf(drv), baseOf(out), { tone: "l4" }),
          flow("f-ov", [topOf(drv), topOf(out)], "l4", "드라이버 MAC으로 송신"),
        ],
      },
    ];
  },
};

/** 9. Virtual MAC: 진짜 MAC 숨기기 */
const s9: SceneDef = {
  badge: "과정",
  steps: () => {
    const phone = host("ph", [0.8, 2.2, 0], "휴대폰", { sub: "진짜 MAC 보유", tone: "l7", labelPos: "front" });
    const vmac = box("vmac", [3.6, 2.2, 0], [1.9, 1.5, 0.9], "res", "Virtual MAC", {
      icon: "nic",
      sub: "한시적 가상 주소",
      labelPos: "front",
    });
    const ap = sw("ap", [6.8, 1.2, 0], "카페 공용 AP", { tone: "warn" });
    const atk = attacker("atk", [7.0, 3.8, 0], "도청자", { sub: "가짜 MAC만 보임", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(phone), baseOf(vmac), { tone: "res" }),
      cable("l2", baseOf(vmac), baseOf(ap), { style: "dashed", tone: "res" }),
      cable("l3", baseOf(ap), baseOf(atk), { style: "dashed", tone: "warn" }),
    ];

    return [
      {
        title: "S/W → 논리 → Virtual",
        body: "소프트웨어로 정하는 MAC은 논리적이고, 논리적은 가상(Virtual)으로 바꿔 부를 수 있다. 휴대폰은 공용 Wi-Fi에 붙을 때 임시 Virtual MAC을 생성한다.",
        changed: [["+", "휴대폰(진짜 MAC) 앞에 한시적 Virtual MAC 생성"]],
        focus: ["ph", "vmac", "c-v"],
        tiles: [{ label: "변환 논리", value: "S/W → 논리 → Virtual", tone: "res" }],
        entities: [
          phone,
          vmac,
          ap,
          atk,
          ...links,
          callout("c-v", topOf(vmac, 0), [2.4, 0.3, 1.8], "이 카페에서만 쓰는 임시 가상 MAC", "res"),
        ],
      },
      {
        title: "진짜 MAC을 감추다",
        body: "카페 공용 Wi-Fi는 신뢰할 수 없는 L2 망이다. Virtual MAC으로 통신하면 무선 공간에 진짜 MAC이 평문으로 노출되지 않아 장치 도용·추적을 막아 준다.",
        key: "휴대폰은 공용 Wi-Fi에서 한시적 Virtual MAC을 써서 진짜 MAC 노출과 도용을 막는다",
        changed: [["+", "Virtual MAC으로 AP 통신 → 도청자는 진짜 MAC 미확인"]],
        focus: ["ph", "vmac", "ap", "atk", "f-safe"],
        tiles: [{ label: "보호 효과", value: "진짜 MAC 은닉", tone: "res" }],
        entities: [
          phone,
          vmac,
          ap,
          atk,
          ...links,
          flow("f-safe", [topOf(phone), topOf(vmac), topOf(ap)], "res", "Virtual MAC으로 안전 통신"),
          tag("t-hide", above(atk, 0.9), "진짜 MAC 추적 불가!", "res"),
        ],
      },
    ];
  },
};

/** qa. 질의응답: MAC 중복, 이중화, NAC·EDR */
const sQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const chul = host("ch", [0.6, 1.0, 0], "A구간 철수", { sub: "MAC:AA (중복)", tone: "bad" });
    const young = host("yg", [0.6, 3.8, 0], "B구간 영희", { sub: "MAC:AA (중복)", tone: "bad", labelPos: "front" });
    const dist = sw("dist", [4.4, 2.3, 0], "Distribution", { sub: "MAC 테이블 혼란!", tone: "warn", emphasis: "alert", labelPos: "front" });
    const nac = box("nac", [7.6, 1.1, 0], [1.9, 1.4, 1.1], "res", "NAC", { icon: "firewall", sub: "망 접근 제어" });
    const edr = box("edr", [7.6, 3.6, 0], [1.9, 1.4, 1.1], "l7", "EDR", { sub: "단말 행위 탐지", labelPos: "front" });

    const dupTbl = shelf(
      "dtbl",
      [2.6, 4.9, 0],
      [
        { text: "AA→A구간?", tone: "bad" },
        { text: "AA→B구간?", tone: "bad" },
      ],
      { cell: 1.5, label: "중복 MAC으로 뒤집히는 테이블" },
    );

    const links: Entity[] = [
      cable("l1", baseOf(chul), baseOf(dist), { style: "bad" }),
      cable("l2", baseOf(young), baseOf(dist), { style: "bad" }),
      cable("l3", baseOf(dist), baseOf(nac), { tone: "res" }),
    ];

    return [
      {
        title: "같은 LAN의 MAC 중복",
        body: "MAC은 바꿀 수 있어 같은 LAN에 중복 MAC이 생길 수 있다. A구간 철수와 B구간 영희가 같은 MAC을 쓰면, 정합성을 따지지 않는 Distribution 스위치가 경로를 오가며 혼란에 빠진다.",
        changed: [["+", "A·B 구간 중복 MAC:AA → Distribution 테이블 혼란"]],
        focus: ["ch", "yg", "dist", "dtbl", "f-d1", "f-d2"],
        tiles: [{ label: "원인", value: "MAC 변경 가능", tone: "warn" }, { label: "결과", value: "스위치 혼란·감청 위험", tone: "bad" }],
        entities: [
          chul,
          young,
          dist,
          dupTbl,
          ...links.slice(0, 2),
          flow("f-d1", [topOf(chul), topOf(dist)], "bad", "AA = A구간!"),
          flow("f-d2", [topOf(young), topOf(dist)], "bad", "아니 AA = B구간!"),
        ],
      },
      {
        title: "이중화·NAC·EDR 방어",
        body: "이중화(Failover) 환경에서는 의도적으로 가상 MAC을 이어받기도 하지만, 악의적 중복·침입을 막으려면 망 입구를 통제하는 NAC와 단말 이상 행위를 잡는 EDR이 함께 필요하다.",
        key: "중복 MAC은 스위치를 혼란에 빠뜨리며, 사내망은 NAC(망 접근 제어)와 EDR(단말 탐지)로 방어한다",
        changed: [["+", "NAC(망 접근 제어) · EDR(단말 보안) 방어 계층 배치"]],
        focus: ["dist", "nac", "edr", "c-sec"],
        tiles: [{ label: "NAC", value: "네트워크 접근 제어", tone: "res" }, { label: "EDR", value: "단말 이상 행위 탐지", tone: "l7" }],
        entities: [
          chul,
          young,
          dist,
          nac,
          edr,
          ...links,
          callout("c-sec", topOf(nac, 0), [5.2, 0.2, 2.0], "비인가 단말 차단(NAC) + 단말 감시(EDR)", "res"),
        ],
      },
    ];
  },
};

export const lanWan: LessonScenes = {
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
