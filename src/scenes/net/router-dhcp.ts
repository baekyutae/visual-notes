// 10강 라우터, 단편화, DHCP — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, P3, SceneDef, Slot, Tone } from "../types";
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

const named = (b: Block, label: string, o: Partial<Block> = {}): Block => ({ ...b, label, ...o });

// =========================================================================== 1절: 라우터, 게이트웨이, 인바운드·아웃바운드
const S1_PC = host("pc", [-2.4, 6.8], "PC", { sub: "NIC · 엔드포인트", labelPos: "front" });
const S1_L2 = sw("l2", [0.4, 4.2], "L2 스위치", { sub: "액세스 · 디스트리뷰션", labelPos: "front" });
const S1_R = router("r", [3.0, 1.4], "라우터", { sub: "게이트웨이 · 현관" });
const S1_NAVER = server("naver", [5.6, -1.2], "네이버", { labelPos: "front" });
const S1_ALT = cloud("alt", [2.6, -2.6], "우회 경로 (ISP 2)");
const S1_LAN = plate("lan", [-3.0, 2.8], [5.8, 6.2], "l2", "내부 (LAN)");
const S1_WAN = plate("wan", [4.8, -2.0], [3.6, 3.2], "neutral", "외부 (인터넷)");
const s1Base: Entity[] = [
  S1_LAN,
  S1_WAN,
  S1_PC,
  S1_L2,
  S1_R,
  S1_NAVER,
  cable("pc-l2", baseOf(S1_PC), baseOf(S1_L2)),
  cable("l2-r", baseOf(S1_L2), baseOf(S1_R)),
  cable("r-naver", baseOf(S1_R), baseOf(S1_NAVER)),
];

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "내부와 외부의 현관",
      body: "라우터는 내부(LAN)와 외부(인터넷)를 가르는 현관이다. 서로 다른 네트워크 세그먼트를 구분하고 연결하므로 보통 게이트웨이로 설정되며, 병목을 피하려고 인터페이스를 두 개 이상 둔다.",
      changed: [["+", "내부 LAN · 외부 인터넷 경계"], ["+", "라우터 = 게이트웨이"]],
      focus: ["r"],
      entities: [...s1Base, tag("gw", above(S1_R, 1.1), "LAN ↔ WAN 경계", "l3")],
      tiles: [
        { label: "경계 장비", value: "라우터 (게이트웨이)", tone: "l3" },
        { label: "인터페이스", value: "보통 2개 이상" },
      ],
    },
    {
      title: "아웃바운드",
      body: "내부 PC가 네이버에 접속하면 PC의 NIC → L2 스위치 → 라우터를 거쳐 밖으로 나간다. 내부에서 외부로 나가는 트래픽을 아웃바운드(outbound)라 한다.",
      changed: [["+", "내부 → 외부 트래픽 (아웃바운드)"]],
      focus: ["pc", "l2", "r", "naver"],
      entities: [
        ...s1Base,
        flow("out", [topOf(S1_PC, 0.15), topOf(S1_L2, 0.2), topOf(S1_R, 0.2), topOf(S1_NAVER, 0.15)], "req", "아웃바운드 (내부 → 외부)"),
      ],
      tiles: [{ label: "방향", value: "내부 → 외부 = 아웃바운드", tone: "req" }],
    },
    {
      title: "인바운드",
      body: "외부에서 라우터를 넘어 내부로 들어오는 트래픽은 인바운드(inbound)다. 방향은 항상 라우터(내부·외부 경계)를 기준으로 구분한다.",
      changed: [["+", "외부 → 내부 트래픽 (인바운드)"]],
      focus: ["naver", "r", "l2", "pc"],
      entities: [
        ...s1Base,
        flow("in", [topOf(S1_NAVER, 0.15), topOf(S1_R, 0.2), topOf(S1_L2, 0.2), topOf(S1_PC, 0.15)], "res", "인바운드 (외부 → 내부)"),
      ],
      tiles: [{ label: "방향", value: "외부 → 내부 = 인바운드", tone: "res" }],
    },
    {
      title: "최적 경로 선택",
      body: "외부로 나가는 경로가 둘 이상이면 라우터가 목적지 IP 주소와 라우팅 테이블을 근거로 더 빠른 길을 고른다. 인터넷은 이런 라우터의 거대한 집합체다.",
      key: "라우터는 내부와 외부를 가르는 현관이다. 나가면 아웃바운드, 들어오면 인바운드다.",
      changed: [["+", "우회 경로 (경로 2개)"], ["~", "라우팅 테이블로 최적 경로 선택"]],
      focus: ["r", "naver"],
      entities: [
        ...s1Base,
        S1_ALT,
        cable("r-alt", baseOf(S1_R), baseOf(S1_ALT), { style: "dashed" }),
        cable("alt-naver", baseOf(S1_ALT), baseOf(S1_NAVER), { style: "dashed" }),
        flow("best", [topOf(S1_PC, 0.15), topOf(S1_L2, 0.2), topOf(S1_R, 0.2), topOf(S1_NAVER, 0.15)], "l3", "최적 경로 선택"),
        tag("tbl", above(S1_R, 1.1), "목적지 IP + 라우팅 테이블", "l3"),
      ],
      tiles: [
        { label: "경로 판단 근거", value: "목적지 IP · 라우팅 테이블", tone: "l3" },
        { label: "인터넷", value: "라우터의 거대한 집합체" },
      ],
    },
  ],
};

// =========================================================================== 2절: route print와 tracert
const S2_PC = host("pc", [-2.8, 7.4], "내 PC", { sub: "route print · tracert", labelPos: "front" });
const S2_GW = router("gw", [-0.2, 4.8], "1홉 · 공유기", { sub: "게이트웨이", labelPos: "front" });
const S2_ISP = router("isp", [2.4, 2.2], "2홉 · ISP", { labelPos: "front" });
const S2_MID = router("mid", [5.0, -0.4], "중간 라우터", { sub: "응답 차단", labelPos: "front" });
const S2_GGL = server("google", [7.6, -3.0], "구글 (21홉)", { sub: "142.250.23.94", labelPos: "front" });
const s2Links: Entity[] = [
  cable("pc-gw", baseOf(S2_PC), baseOf(S2_GW)),
  cable("gw-isp", baseOf(S2_GW), baseOf(S2_ISP)),
  cable("isp-mid", baseOf(S2_ISP), baseOf(S2_MID)),
  cable("mid-ggl", baseOf(S2_MID), baseOf(S2_GGL), { style: "dashed" }),
];
const s2Base: Entity[] = [S2_PC, S2_GW, S2_ISP, S2_MID, S2_GGL, ...s2Links];
const S2_RT = shelf(
  "rt",
  [-2.6, 2.2, 0],
  [
    { text: "0.0.0.0", tone: "l3" },
    { text: "GW", tone: "l3" },
    { text: "메트릭 25", tone: "warn" },
  ],
  { cell: 1.25, label: "route print" },
);

const scene2: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "route print",
      body: "route print는 내 PC의 라우팅 테이블(대상·마스크·게이트웨이·인터페이스·메트릭)을 보여 준다. 메트릭은 경로에 드는 비용이며, OS는 비용이 적은 쪽으로 패킷을 보낸다.",
      changed: [["+", "PC 라우팅 테이블 조회"], ["+", "메트릭 = 비용"]],
      focus: ["pc", "rt"],
      entities: [...s2Base, S2_RT],
      tiles: [
        { label: "명령", value: "route print", tone: "l3" },
        { label: "메트릭", value: "경로 비용 (낮을수록 우선)", tone: "warn" },
      ],
    },
    {
      title: "tracert TTL=1",
      body: "tracert는 목적지까지 거치는 라우터(홉)를 최대 30홉까지 보여 준다. TTL을 1로 보내면 첫 홉인 공유기에서 TTL이 0이 되어 ICMP Time Exceeded를 돌려보낸다. 공유기도 홉 하나로 센다.",
      changed: [["+", "TTL=1 전송"], ["+", "1홉(공유기) 응답 수신"]],
      focus: ["pc", "gw"],
      entities: [
        ...s2Base,
        flow("p1", [topOf(S2_PC, 0.15), topOf(S2_GW, 0.25)], "req", "TTL = 1"),
        flow("r1", [topOf(S2_GW, 0.05), topOf(S2_PC, 0.05)], "res", "1홉 Time Exceeded"),
      ],
      tiles: [
        { label: "전송 TTL", value: "1", tone: "req" },
        { label: "확인된 홉", value: "1홉 · 공유기 (게이트웨이)", tone: "res" },
      ],
    },
    {
      title: "TTL=2 확장",
      body: "TTL을 2로 늘려 보내면 공유기를 통과해 ISP 첫 라우터에서 TTL이 0이 된다. 이렇게 TTL을 1씩 늘려 가며 경로에 있는 라우터 주소와 응답 시간을 하나씩 알아낸다.",
      changed: [["~", "TTL 1 → 2"], ["+", "2홉(ISP 라우터) 응답 수신"]],
      focus: ["pc", "gw", "isp"],
      entities: [
        ...s2Base,
        flow("p2", [topOf(S2_PC, 0.15), topOf(S2_GW, 0.25), topOf(S2_ISP, 0.25)], "req", "TTL = 2"),
        flow("r2", [topOf(S2_ISP, 0.05), topOf(S2_GW, 0.05), topOf(S2_PC, 0.05)], "res", "2홉 Time Exceeded"),
      ],
      tiles: [
        { label: "전송 TTL", value: "2", tone: "req" },
        { label: "확인된 홉", value: "2홉 · ISP 첫 라우터", tone: "res" },
      ],
    },
    {
      title: "응답 없음 * * *",
      body: "경로 중간의 라우터가 ICMP 응답을 돌려보내지 않도록 막아 두면 요청 시간이 만료돼 '* * *'로 표시된다. 패킷 전달이 막힌 것이 아니라 응답만 안 주는 경우다.",
      changed: [["+", "중간 라우터 ICMP 미응답 → * * *"]],
      focus: ["mid"],
      entities: [
        ...s2Base,
        flow("p3", [topOf(S2_PC, 0.15), topOf(S2_GW, 0.2), topOf(S2_ISP, 0.2), topOf(S2_MID, 0.2)], "warn", "TTL = n", { fail: true }),
        tag("star", above(S2_MID, 1.0), "* * * 요청 시간 만료", "warn"),
      ],
      tiles: [
        { label: "표시", value: "* * * (시간 만료)", tone: "warn" },
        { label: "원인", value: "라우터의 ICMP 응답 차단" },
      ],
    },
    {
      title: "목적지 도착",
      body: "계속 TTL을 늘려 마침내 21번째 줄에서 목적지 구글(142.250.23.94)에 도착한다. route print는 내 테이블을, tracert는 실제 지나간 홉 목록을 보여 준다.",
      key: "route print는 내 PC의 라우팅 테이블, tracert는 목적지까지 거치는 라우터(홉)를 본다.",
      changed: [["+", "21홉 만에 목적지 도착"]],
      focus: ["pc", "google"],
      entities: [
        ...s2Base,
        flow("p4", [topOf(S2_PC, 0.15), topOf(S2_GW, 0.2), topOf(S2_ISP, 0.2), topOf(S2_MID, 0.2), topOf(S2_GGL, 0.15)], "res", "21홉 도착 (구글)"),
      ],
      tiles: [
        { label: "목적지", value: "142.250.23.94 (21홉)", tone: "res" },
        { label: "최대 추적", value: "기본 30홉" },
      ],
    },
  ],
};

// =========================================================================== 3절: 가정용 공유기와 정적·동적 라우팅
const scene3: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "라우팅 방식",
      options: [
        { value: "static", label: "정적 라우팅 (고정)" },
        { value: "dynamic", label: "동적 라우팅 (OSPF)" },
      ],
    },
    {
      kind: "toggle",
      id: "r2",
      label: "R2 상태",
      options: [
        { value: "up", label: "정상" },
        { value: "down", label: "다운 (장애)" },
      ],
    },
  ],
  defaults: { mode: "dynamic", r2: "down" },
  steps: ({ mode, r2 }) => {
    const isDynamic = mode === "dynamic";
    const r2Down = r2 === "down";
    const pc = host("pc", [-2.6, 6.6], "PC", { labelPos: "front" });
    const homeGw = box("r1", [0.4, 3.6, 0], [2.0, 2.0, 1.0], "l3", "공유기 (올인원)", {
      icon: "router",
      sub: "게이트웨이 · NAT",
      labelPos: "front",
    });
    const r1 = router("r1", [0.4, 3.6], "R1", { labelPos: "front" });
    const r2Node = router("r2", [2.4, -0.2], "R2", {
      sub: r2Down ? "다운!" : "비용 10",
      tone: r2Down ? "bad" : "l3",
      emphasis: r2Down ? "alert" : "normal",
    });
    const r2Ok = router("r2", [2.4, -0.2], "R2", { sub: "비용 10" });
    const r3 = router("r3", [4.6, 3.2], "R3", { sub: "비용 20", labelPos: "front" });
    const naver = server("naver", [6.4, -2.0], "네이버", { labelPos: "front" });

    const diamondLinks = (brokenR2: boolean): Entity[] => [
      cable("pc-r1", baseOf(pc), baseOf(r1)),
      cable("r1-r2", baseOf(r1), baseOf(r2Node), { style: brokenR2 ? "bad" : "cable" }),
      cable("r2-n", baseOf(r2Node), baseOf(naver), { style: brokenR2 ? "bad" : "cable" }),
      cable("r1-r3", baseOf(r1), baseOf(r3), { style: "dashed" }),
      cable("r3-n", baseOf(r3), baseOf(naver), { style: "dashed" }),
    ];

    let step3Body: string;
    let step3Flow: Entity;
    let step3Focus: string[];
    let step3Changed: ["+" | "~" | "-", string][];
    if (!r2Down) {
      step3Body = "R2가 정상이므로 비용이 적은 R2(비용 10) 경로로 전달된다. R2 상태를 '다운'으로 바꿔 정적·동적 라우팅의 차이를 확인하자.";
      step3Flow = flow("go", [topOf(pc, 0.15), topOf(r1, 0.2), topOf(r2Node, 0.2), topOf(naver, 0.15)], "req", "비용 10 경로 (R2)");
      step3Focus = ["r1", "r2", "naver"];
      step3Changed = [["~", "R2 정상 · 최단 경로 사용"]];
    } else if (!isDynamic) {
      step3Body = "R2가 다운됐지만 정적 라우팅은 고정된 경로만 고집한다. 테이블을 스스로 갱신하지 못해 패킷이 R2 앞에서 끊어지고 R3로 우회하지 못한다.";
      step3Flow = flow("go-fail", [topOf(pc, 0.15), topOf(r1, 0.2), topOf(r2Node, 0.2)], "bad", "R2 다운 · 우회 불가", { fail: true });
      step3Focus = ["r1", "r2"];
      step3Changed = [["-", "R2 다운"], ["~", "정적 라우팅: 통신 단절"]];
    } else {
      step3Body = "동적 라우팅(OSPF)은 라우터끼리 운영 중(런타임)에 상태를 주고받아 테이블을 갱신한다. R1이 R2 다운을 감지하고 비용이 더 들더라도 R3(비용 20)로 자동 우회한다.";
      step3Flow = flow("go-r3", [topOf(pc, 0.15), topOf(r1, 0.2), topOf(r3, 0.2), topOf(naver, 0.15)], "res", "OSPF 우회 (R3 · 비용 20)");
      step3Focus = ["r1", "r3", "naver"];
      step3Changed = [["-", "R2 다운"], ["~", "OSPF 테이블 갱신 → R3 우회"]];
    }

    return [
      {
        title: "올인원 공유기",
        body: "가정용 공유기는 LAN 스위치·무선·임베디드 OS·웹 관리(.cgi)·DHCP를 한 몸에 담은 올인원 게이트웨이다. 바깥에는 ISP 라우터 하나뿐이라 동적 라우팅 없이 정적 경로만 써도 충분하다.",
        changed: [["+", "공유기 = 게이트웨이 + 올인원 기능"]],
        focus: ["r1"],
        entities: [
          pc,
          homeGw,
          named(r2Ok, "ISP 라우터", { sub: "유일한 바깥 길" }),
          naver,
          cable("pc-gw", baseOf(pc), baseOf(homeGw)),
          cable("gw-isp", baseOf(homeGw), baseOf(r2Ok)),
          cable("isp-n", baseOf(r2Ok), baseOf(naver)),
          callout("co-sw", [2.4, 4.4, 0.85], [3.9, 5.2, 1.2], "포트 5개 (WAN 1 · LAN 4) · 무선", "l2"),
          callout("co-os", [2.4, 5.2, 0.35], [3.9, 5.2, -0.05], "임베디드 OS · 웹 관리(.cgi) · DHCP", "l7"),
        ],
        tiles: [
          { label: "가정용 공유기", value: "올인원 게이트웨이 (NAT)", tone: "l3" },
          { label: "바깥 연결", value: "ISP 라우터 1개 (선택지 고정)" },
        ],
      },
      {
        title: "평소 최적 경로",
        body: "라우터 여러 대가 얽힌 네트워크에서는 목적지까지 길이 여럿이다. 평소에는 비용이 적은 R2(비용 10) 쪽으로 패킷을 보낸다.",
        changed: [["+", "R2(비용 10) · R3(비용 20) 두 경로"]],
        focus: ["r1", "r2", "naver"],
        entities: [
          pc,
          r1,
          r2Ok,
          r3,
          naver,
          ...diamondLinks(false),
          flow("norm", [topOf(pc, 0.15), topOf(r1, 0.2), topOf(r2Ok, 0.2), topOf(naver, 0.15)], "req", "비용 10 (R2)"),
        ],
        tiles: [
          { label: "R2 경로", value: "비용 10 (선택)", tone: "l3" },
          { label: "R3 경로", value: "비용 20 (대기)" },
        ],
      },
      {
        title: "정적 vs 동적 실험",
        body: step3Body,
        key: "진짜 라우터라면 OSPF 같은 동적 라우팅으로 런타임에 테이블을 갱신해 장애를 우회해야 한다.",
        changed: step3Changed,
        controls: ["mode", "r2"],
        focus: step3Focus,
        entities: [pc, r1, r2Node, r3, naver, ...diamondLinks(r2Down), step3Flow],
        tiles: [
          { label: "방식", value: isDynamic ? "동적 라우팅 (OSPF)" : "정적 라우팅 (고정)", tone: isDynamic ? "res" : "warn" },
          { label: "결과", value: !r2Down ? "R2 통과" : isDynamic ? "R3 자동 우회" : "통신 단절", tone: !r2Down ? "l3" : isDynamic ? "res" : "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절: 라우팅 예시: 홉마다 바뀌는 MAC
const S4_PC = host("pc", [-3.2, 6.8], "PC", { sub: "3.3.3.10", labelPos: "front" });
const S4_R1 = router("r1", [-0.6, 4.2], "R1 · R2", { sub: "3.3.3.1 → 4.4.4.1", labelPos: "front" });
const S4_R3 = router("r3", [2.0, 1.6], "R3", { sub: "5.5.5.1 · 분기" });
const S4_R4 = router("r4", [3.4, -2.2], "R4", { sub: "6.6.6.1" });
const S4_R5 = router("r5", [5.2, 1.8], "R5", { sub: "7.7.7.1", labelPos: "front" });
const S4_DST = host("dst", [7.8, -0.8], "호스트", { sub: "7.7.7.100", labelPos: "front" });
const s4Base: Entity[] = [
  S4_PC,
  S4_R1,
  S4_R3,
  S4_R4,
  S4_R5,
  S4_DST,
  cable("pc-r1", baseOf(S4_PC), baseOf(S4_R1)),
  cable("r1-r3", baseOf(S4_R1), baseOf(S4_R3)),
  cable("r3-r4", baseOf(S4_R3), baseOf(S4_R4), { style: "dashed" }),
  cable("r3-r5", baseOf(S4_R3), baseOf(S4_R5)),
  cable("r5-dst", baseOf(S4_R5), baseOf(S4_DST)),
];
const frameShelf = (macLabel: string) =>
  shelf(
    "frame",
    [-1.2, 8.8, 0],
    [
      { text: macLabel, tone: "l2" },
      { text: "3.3.3.10→7.7.7.100", tone: "l3" },
      { text: "TCP", tone: "l4" },
      { text: "데이터", tone: "l7" },
    ],
    { cell: 1.55, label: "현재 프레임" },
  );

const scene4: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "PC → 게이트웨이 R1",
      body: "3.3.3.10 PC가 7.7.7.100 호스트로 보낼 때, 처음 만드는 프레임의 목적지 MAC은 최종 호스트가 아니라 게이트웨이 R1이다. L3 IP 헤더는 3.3.3.10 → 7.7.7.100으로 고정된다.",
      changed: [["+", "L2 MAC: PC → R1"], ["+", "L3 IP: 3.3.3.10 → 7.7.7.100"]],
      focus: ["pc", "r1", "frame"],
      entities: [...s4Base, frameShelf("PC→R1"), flow("h1", [topOf(S4_PC, 0.15), topOf(S4_R1, 0.2)], "req", "MAC(PC → R1)")],
      tiles: [
        { label: "L2 MAC (바뀜)", value: "PC → R1", tone: "l2" },
        { label: "L3 IP (고정)", value: "3.3.3.10 → 7.7.7.100", tone: "l3" },
      ],
    },
    {
      title: "R1 · R2 → R3",
      body: "R1과 R2는 인접한 다음 라우터가 하나뿐이라 선택지 없이 R3로 넘긴다. 다음 LAN 구간으로 넘어갈 때마다 L2 헤더의 출발·목적 MAC이 새로 씌워지지만 IP는 그대로다.",
      changed: [["~", "L2 MAC: R2 → R3 (교체)"]],
      focus: ["r1", "r3", "frame"],
      entities: [...s4Base, frameShelf("R2→R3"), flow("h2", [topOf(S4_R1, 0.2), topOf(S4_R3, 0.2)], "req", "MAC(R2 → R3)")],
      tiles: [
        { label: "L2 MAC (바뀜)", value: "R2 → R3", tone: "l2" },
        { label: "L3 IP (고정)", value: "3.3.3.10 → 7.7.7.100", tone: "l3" },
      ],
    },
    {
      title: "R3의 네트워크 ID 판단",
      body: "R3이 분기점이다. 목적지 IP 7.7.7.100에서 네트워크 ID 7.7.7을 보고, 6.6.6 쪽(R4) 대신 비용이 적은 R5 인터페이스를 골라 새 L2 헤더(R3 → R5)를 붙여 보낸다.",
      changed: [["+", "네트워크 ID 7.7.7 확인"], ["~", "L2 MAC: R3 → R5"]],
      focus: ["r3", "r5", "frame"],
      entities: [
        ...s4Base,
        frameShelf("R3→R5"),
        flow("h3", [topOf(S4_R3, 0.2), topOf(S4_R5, 0.2)], "req", "MAC(R3 → R5)"),
        tag("netid", above(S4_R3, 1.0), "네트워크 ID 7.7.7 → R5", "l3"),
      ],
      tiles: [
        { label: "R3 판단", value: "7.7.7 → R5 인터페이스", tone: "l3" },
        { label: "L2 MAC (바뀜)", value: "R3 → R5", tone: "l2" },
      ],
    },
    {
      title: "R5 → 7.7.7.100",
      body: "R5는 우리 네트워크(7.7.7)로 온 패킷임을 확인하고 최종 호스트의 MAC으로 L2 헤더를 다시 바꿔 전달한다. 끝까지 IP는 한 번도 바뀌지 않았고 MAC만 홉마다 바뀌었다.",
      key: "라우터는 목적지 IP의 네트워크 ID로 경로를 고른다. MAC은 홉마다 바뀌고 IP는 그대로다.",
      changed: [["~", "L2 MAC: R5 → 호스트"], ["+", "목적지 7.7.7.100 도착"]],
      focus: ["r5", "dst", "frame"],
      entities: [...s4Base, frameShelf("R5→호스트"), flow("h4", [topOf(S4_R5, 0.2), topOf(S4_DST, 0.15)], "res", "MAC(R5 → 호스트)")],
      tiles: [
        { label: "L2 MAC (바뀜)", value: "R5 → 7.7.7.100", tone: "l2" },
        { label: "L3 IP (고정)", value: "3.3.3.10 → 7.7.7.100", tone: "l3" },
      ],
    },
  ],
};

// =========================================================================== 5절: TTL, MTU와 단편화
const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "pathMtu",
      label: "R5 구간 MTU",
      options: [
        { value: "1500", label: "MTU 1500 (정상)" },
        { value: "1400", label: "MTU 1400 (단편화 발생)" },
      ],
    },
  ],
  defaults: { pathMtu: "1400" },
  steps: ({ pathMtu }) => {
    const is1400 = pathMtu === "1400";
    const c = host("c", [-2.4, 6.8], "보내는 PC (C)", { sub: "1500 B 전송", labelPos: "front" });
    const r4 = router("r4", [0.4, 4.0], "R4", { sub: "MTU 1500", labelPos: "front" });
    const r5 = router("r5", [3.2, 1.2], "R5", {
      sub: is1400 ? "MTU 1400" : "MTU 1500",
      tone: is1400 ? "warn" : "l3",
      emphasis: is1400 ? "alert" : "normal",
      labelPos: "front",
    });
    const d = host("d", [6.0, -1.6], "받는 PC (D)", { sub: "엔드포인트", labelPos: "front" });
    const base: Entity[] = [
      c,
      r4,
      r5,
      d,
      cable("c-r4", baseOf(c), baseOf(r4)),
      cable("r4-r5", baseOf(r4), baseOf(r5), { tone: is1400 ? "warn" : undefined }),
      cable("r5-d", baseOf(r5), baseOf(d)),
    ];

    const fragShelves: Entity[] = is1400
      ? [
          shelf(
            "frag1",
            [-0.4, 7.6, 0],
            [
              { text: "IP 복사 20B", tone: "l3" },
              { text: "데이터 a · 1376B", tone: "l7" },
              { text: "MF=1 · off 0", tone: "warn" },
            ],
            { cell: 1.55, label: "조각 1 (1396B)" },
          ),
          shelf(
            "frag2",
            [-0.4, 9.2, 0],
            [
              { text: "IP 복사 20B", tone: "l3" },
              { text: "데이터 b · 104B", tone: "l7" },
              { text: "MF=0 · off 172", tone: "warn" },
            ],
            { cell: 1.55, label: "조각 2 (124B)" },
          ),
        ]
      : [
          shelf(
            "orig",
            [-0.4, 8.2, 0],
            [
              { text: "IP 헤더 20B", tone: "l3" },
              { text: "데이터 1480B (분할 없음)", tone: "l7" },
              { text: "1500 B", tone: "res" },
            ],
            { cell: 1.65, label: "원래 패킷" },
          ),
        ];

    return [
      {
        title: "TTL과 MTU 1500",
        body: "TTL은 패킷이 루핑에 빠져 영원히 돌지 않게 홉마다 줄어드는 수명(텔로미어 역할)이다. 크기 한계인 MTU는 기본 1500바이트, TCP 데이터 최대 크기인 MSS는 보통 1460바이트다.",
        changed: [["+", "MTU 1500B · MSS 1460B · TTL"]],
        entities: [
          ...base,
          flow("f0", [topOf(c, 0.15), topOf(r4, 0.2), topOf(r5, 0.2), topOf(d, 0.15)], "req", "1500 B · TTL 감소"),
        ],
        tiles: [
          { label: "기본 MTU", value: "1500 B", tone: "l3" },
          { label: "기본 MSS", value: "1460 B", tone: "l4" },
        ],
      },
      {
        title: "Path MTU 비교",
        body: is1400
          ? "C가 보낸 1500B 패킷이 R4까지는 잘 오지만, 다음 구간 R5의 MTU가 1400이다. 그대로 넘길 수 없어 R4가 패킷을 둘로 잘라(단편화) 보낸다."
          : "경로 전체의 MTU가 모두 1500이면 Path MTU 1500이다. 1500B 패킷이 단편화 없이 한 번에 통과한다. R5 MTU를 1400으로 바꿔 보자.",
        changed: is1400 ? [["~", "Path MTU 1500 → 1400"], ["+", "R4에서 단편화 발생"]] : [["~", "Path MTU 1500 · 단편화 없음"]],
        controls: ["pathMtu"],
        focus: is1400 ? ["r4", "r5"] : ["c", "d"],
        entities: is1400
          ? [
              ...base,
              flow("before", [topOf(c, 0.15), topOf(r4, 0.2)], "req", "1500 B"),
              flow("after", [topOf(r4, 0.2), topOf(r5, 0.2)], "warn", "1396 B + 124 B"),
              tag("cut", above(r4, 1.0), "R4에서 단편화!", "warn"),
            ]
          : [
              ...base,
              flow("pass", [topOf(c, 0.15), topOf(r4, 0.2), topOf(r5, 0.2), topOf(d, 0.15)], "res", "1500 B 그대로 통과"),
            ],
        tiles: [
          { label: "Path MTU", value: is1400 ? "1400 B" : "1500 B", tone: is1400 ? "warn" : "res" },
          { label: "단편화", value: is1400 ? "R4에서 2조각 분할" : "없음", tone: is1400 ? "warn" : "res" },
        ],
      },
      {
        title: "ID와 offset 계산",
        body: is1400
          ? "R4는 데이터 1480B를 8바이트 배수인 1376B(a)와 104B(b)로 자르고 원래 IP 헤더를 복사해 붙인다. 두 조각은 같은 ID를 가지며, 조각 2에는 시작 위치 offset = 172(1376 ÷ 8)가 적힌다."
          : "Path MTU가 1500이므로 패킷을 자르지 않는다. IP 헤더 20B + 데이터 1480B = 1500B 한 덩어리 그대로 목적지까지 간다.",
        changed: is1400 ? [["+", "조각 1 (1396B · off 0)"], ["+", "조각 2 (124B · off 172)"]] : [["~", "단일 1500B 패킷 유지"]],
        controls: ["pathMtu"],
        focus: is1400 ? ["r4", "frag1", "frag2"] : ["orig"],
        entities: [...base, ...fragShelves],
        tiles: is1400
          ? [
              { label: "조각 1", value: "20 + 1376 = 1396 B (off 0)", tone: "warn" },
              { label: "조각 2", value: "20 + 104 = 124 B (off 172)", tone: "warn" },
            ]
          : [{ label: "패킷 구성", value: "IP 20B + 데이터 1480B", tone: "res" }],
      },
      {
        title: "조립은 받는 쪽이",
        body: "조각으로 나뉜 패킷은 중간 라우터가 다시 합치지 않고 끝까지 따로 이동한다. 조립은 최종 수신 엔드포인트(D)가 같은 ID와 offset을 보고 수행한다.",
        key: "자르는(단편화) 것은 경로 중간의 라우터, 조립하는 것은 받는 엔드포인트다.",
        changed: [["+", "엔드포인트 D에서 조각 조립"]],
        focus: ["d"],
        entities: [
          ...base,
          flow("arrive", [topOf(r5, 0.2), topOf(d, 0.15)], is1400 ? "warn" : "res", is1400 ? "조각 1 · 조각 2 도착" : "1500 B 도착"),
          tag("reasm", above(d, 1.0), is1400 ? "ID · offset으로 조립" : "바로 수신", is1400 ? "l4" : "res"),
        ],
        tiles: [
          { label: "자르는 쪽", value: "라우터 (R4)", tone: "l3" },
          { label: "조립하는 쪽", value: "받는 엔드포인트 (D)", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절: 조립 부하와 DoS·DDoS
const scene6: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "공격 형태",
      options: [
        { value: "dos", label: "DoS (단일 공격자)" },
        { value: "ddos", label: "DDoS (분산 공격)" },
      ],
    },
    {
      kind: "range",
      id: "frags",
      label: "패킷 1개당 조각 수",
      min: 2,
      max: 30,
      step: 2,
      unit: "조각",
    },
  ],
  defaults: { mode: "ddos", frags: 30 },
  steps: ({ mode, frags }) => {
    const isDdos = mode === "ddos";
    const n = Number(frags);
    const cpu = Math.min(100, Math.round((isDdos ? 40 : 12) + n * (isDdos ? 2.6 : 2.9)));
    const overloaded = cpu >= 85;

    const user = host("user", [-2.2, 2.2], "정상 사용자", { labelPos: "front" });
    const atk1 = attacker("atk1", [-2.0, 6.6], "공격자 1", { labelPos: "front" });
    const atk2 = attacker("atk2", [1.4, 7.8], "공격자 2", { labelPos: "front" });
    const atk3 = attacker("atk3", [4.4, 6.0], "공격자 3", { labelPos: "front" });

    const makeSrv = (load: number) =>
      server("srv", [5.2, -0.8], "웹 서버", {
        labelPos: "front",
        emphasis: load >= 85 ? "alert" : "normal",
        meter: {
          value: load,
          max: 100,
          label: `CPU ${load}%`,
          tone: load >= 85 ? "bad" : load >= 50 ? "warn" : "l4",
        },
      });

    const queue = (filled: number) => {
      const total = 8;
      const slots: Slot[] = Array.from({ length: total }, (_, i) => ({
        text: i < filled ? `f${i + 1}` : undefined,
        tone: i < filled ? (filled >= 7 ? "bad" : filled >= 4 ? "warn" : "l3") : "paper",
      }));
      return shelf("q", [0.6, 2.2, 0], slots, { cell: 0.72, label: "조립 버퍼" });
    };

    const srv1 = makeSrv(18);
    const srv2 = makeSrv(95);
    const srv3 = makeSrv(cpu);
    const sTop = topOf(srv3, 0.15);

    const step3Entities: Entity[] = [
      user,
      atk1,
      srv3,
      queue(Math.min(8, Math.max(1, Math.round((cpu / 100) * 8)))),
      cable("u-s", baseOf(user), baseOf(srv3)),
      cable("a1-s", baseOf(atk1), baseOf(srv3), { style: "bad" }),
      flow("atk-f1", [topOf(atk1, 0.15), [1.8, 3.4, 1.5], sTop], "bad", `${n}조각 패킷 폭주`, { dur: 1.1 }),
      flow(
        "user-f",
        [topOf(user, 0.15), [1.6, 0.6, 1.4], sTop],
        overloaded ? "bad" : "res",
        overloaded ? "서비스 마비 (응답 불가)" : "정상 응답",
        { fail: overloaded },
      ),
    ];
    if (isDdos) {
      step3Entities.push(
        atk2,
        atk3,
        cable("a2-s", baseOf(atk2), baseOf(srv3), { style: "bad" }),
        cable("a3-s", baseOf(atk3), baseOf(srv3), { style: "bad" }),
        flow("atk-f2", [topOf(atk2, 0.15), [3.8, 3.8, 1.6], sTop], "bad", "동시다발 조각", { dur: 1.0 }),
      );
    }

    return [
      {
        title: "조립도 CPU 비용",
        body: "조각난 패킷을 다시 합치는 일은 받는 서버의 CPU를 쓴다. 2조각 수준이면 부하가 작아 정상 사용자의 요청도 무리 없이 처리한다.",
        entities: [
          user,
          srv1,
          queue(2),
          cable("u-s", baseOf(user), baseOf(srv1)),
          flow("ok", [topOf(user, 0.15), [1.6, 0.6, 1.4], topOf(srv1, 0.15)], "res", "정상 요청 · 2조각"),
        ],
        tiles: [
          { label: "서버 CPU", value: "18% (여유)", tone: "l4" },
          { label: "서비스 상태", value: "정상" },
        ],
      },
      {
        title: "30조각 DoS 공격",
        body: "공격자가 1500B 패킷을 일부러 30조각 이상으로 잘게 쪼개 보내면 서버는 급여를 동전으로 세듯 조립에 CPU를 모두 소진한다. 이것이 서비스 거부(DoS) 공격이다.",
        changed: [["+", "공격자 1명의 30조각 폭주"], ["~", "서버 CPU 95% · 정상 요청 지연"]],
        focus: ["atk1", "srv", "q"],
        entities: [
          user,
          atk1,
          srv2,
          queue(8),
          cable("u-s", baseOf(user), baseOf(srv2)),
          cable("a1-s", baseOf(atk1), baseOf(srv2), { style: "bad" }),
          flow("dos-f", [topOf(atk1, 0.15), [1.8, 3.4, 1.5], topOf(srv2, 0.15)], "bad", "30조각 이상으로 분해", { dur: 1.1 }),
          flow("u-fail", [topOf(user, 0.15), [1.6, 0.6, 1.4], topOf(srv2, 0.15)], "bad", "응답 불가", { fail: true }),
        ],
        tiles: [
          { label: "공격 유형", value: "DoS (공격자 1명)", tone: "bad" },
          { label: "서버 CPU", value: "95% (마비)", tone: "bad" },
        ],
      },
      {
        title: "DoS · DDoS 실험",
        body: overloaded
          ? `${isDdos ? "분산된 여러 공격자(DDoS)" : "공격자"}가 패킷당 ${n}조각씩 퍼부어 서버 CPU가 ${cpu}%에 달했다. 서버 혼자서는 막을 수 없으므로 앞단에서 거절해 줄 장치가 필요하다.`
          : `패킷당 ${n}조각 · CPU ${cpu}%로 아직 정상 요청이 통과한다. 조각 수를 늘리거나 DDoS로 전환해 서버가 마비되는 지점을 확인하자.`,
        key: "조립은 CPU를 쓴다. 여러 곳에서 동시에 치는 DDoS는 서버 혼자 못 막고 앞단 장비가 막는다.",
        changed: [
          ["~", `${isDdos ? "DDoS (분산)" : "DoS (단일)"} · 패킷당 ${n}조각`],
          ["~", `서버 CPU ${cpu}%`],
        ],
        controls: ["mode", "frags"],
        focus: overloaded ? ["srv", "q"] : undefined,
        entities: step3Entities,
        tiles: [
          { label: "공격 형태", value: isDdos ? "DDoS (분산)" : "DoS (단일)", tone: isDdos ? "bad" : "warn" },
          { label: "서버 CPU", value: `${cpu}%`, tone: overloaded ? "bad" : cpu >= 50 ? "warn" : "l4" },
          { label: "정상 서비스", value: overloaded ? "거부됨 (마비)" : "동작 중", tone: overloaded ? "bad" : "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절: 방화벽·IPS·WAF와 장비 배치 구조
const scene7: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "arch",
      label: "네트워크 장비 구조",
      options: [
        { value: "inline", label: "① 인라인 (방화벽·IPS)" },
        { value: "oop", label: "② 아웃 오브 패스 (NIDS)" },
        { value: "proxy", label: "③ 프록시 (WAF·Cloudflare)" },
      ],
    },
  ],
  defaults: { arch: "inline" },
  steps: ({ arch }) => {
    // 1단계: 앞단 배치
    const net = cloud("net", [-2.8, 7.2], "인터넷");
    const fw = box("fw", [-0.2, 4.6, 0], [1.8, 1.8, 1.3], "bad", "방화벽", {
      icon: "firewall",
      sub: "도어락 · L4까지",
      labelPos: "front",
    });
    const r = router("r", [2.4, 2.0], "라우터", { sub: "현관", labelPos: "front" });
    const l2 = sw("l2", [5.0, -0.6], "L2 스위치", { labelPos: "front" });
    const srv1 = server("srv", [7.6, -3.2], "서버", { labelPos: "front" });

    // 2단계: 3가지 구조 비교
    const cl = host("client", [-1.4, 5.6], "클라이언트", { labelPos: "front" });
    const sv = server("server", [5.6, -1.4], "서버", { labelPos: "front" });
    const midPt: P3 = [2.9, 2.9, 0];

    let s2Body: string;
    let s2Entities: Entity[];
    let s2Tiles: { label: string; value: string; tone?: Tone }[];
    if (arch === "inline") {
      const ips = box("sec", [2.1, 2.1, 0], [1.8, 1.8, 1.3], "warn", "방화벽 · IPS", {
        icon: "firewall",
        sub: "인라인 (트래픽 통과)",
        labelPos: "front",
      });
      s2Body = "인라인(in-line) 구조는 모든 트래픽이 보안 장비를 직접 통과한다. 방화벽과 IPS가 대표적이며, 공격 패킷을 그 자리에서 바로 차단할 수 있다.";
      s2Entities = [
        cl,
        ips,
        sv,
        cable("c-s", baseOf(cl), baseOf(ips)),
        cable("s-v", baseOf(ips), baseOf(sv)),
        flow("pass", [topOf(cl, 0.15), topOf(ips, 0.2), topOf(sv, 0.15)], "req", "통과 · 실시간 차단"),
      ];
      s2Tiles = [
        { label: "구조", value: "① 인라인", tone: "warn" },
        { label: "장비 예", value: "패킷 필터링 방화벽 · IPS" },
      ];
    } else if (arch === "oop") {
      const nids = box("sec", [4.6, 4.6, 0], [1.8, 1.8, 1.1], "l3", "NIDS", {
        icon: "server",
        sub: "아웃 오브 패스 (복사본 탐지)",
        labelPos: "front",
      });
      s2Body = "아웃 오브 패스(out-of-path) 구조는 본선 트래픽은 그대로 흐르고 복사본(미러링)만 옆 장비로 보낸다. NIDS처럼 트래픽에 지연을 주지 않고 침입을 탐지할 때 쓴다.";
      s2Entities = [
        cl,
        nids,
        sv,
        cable("direct", baseOf(cl), baseOf(sv)),
        cable("tap", midPt, baseOf(nids), { style: "dashed" }),
        flow("main", [topOf(cl, 0.15), topOf(sv, 0.15)], "res", "본선 트래픽 통과"),
        flow("copy", [[2.9, 2.9, 1.5], topOf(nids, 0.2)], "l3", "복사본 탐지"),
      ];
      s2Tiles = [
        { label: "구조", value: "② 아웃 오브 패스", tone: "l3" },
        { label: "장비 예", value: "NIDS (탐지 전용)" },
      ];
    } else {
      const waf = box("sec", [2.1, 2.1, 0], [1.8, 1.8, 1.3], "l7", "WAF · 프록시", {
        icon: "lb",
        sub: "L7 HTTP 분석 · 연결 대행",
        labelPos: "front",
      });
      s2Body = "프록시(proxy) 구조는 중간 장비가 클라이언트와 연결 1을 맺고, 내용을 L7(HTTP 스트림)까지 검사한 뒤 서버와 연결 2를 대신 맺는다. WAF와 Cloudflare가 이 방식이다.";
      s2Entities = [
        cl,
        waf,
        sv,
        cable("c-w", baseOf(cl), baseOf(waf)),
        cable("w-s", baseOf(waf), baseOf(sv)),
        flow("conn1", [topOf(cl, 0.15), topOf(waf, 0.2)], "req", "연결 1 (HTTP)"),
        flow("conn2", [topOf(waf, 0.2), topOf(sv, 0.15)], "l7", "연결 2 (검증 후 전달)"),
      ];
      s2Tiles = [
        { label: "구조", value: "③ 프록시 (연결 2개)", tone: "l7" },
        { label: "장비 예", value: "WAF · Cloudflare (L7)" },
      ];
    }

    // 3단계: 계층별 해부
    const l3Slab = box("sl-l3", [0, 0, 0], [4.6, 3.2, 0.55], "l3", undefined, { footprint: false });
    const l4Slab = box("sl-l4", [0, 0, 1.2], [4.6, 3.2, 0.55], "warn", undefined, { footprint: false });
    const l7Slab = box("sl-l7", [0, 0, 2.4], [4.6, 3.2, 0.55], "l7", undefined, { footprint: false });

    return [
      {
        title: "서버 앞단 수문장",
        body: "라우터가 집 현관이라면 방화벽은 1차 필터링을 맡는 도어락이다. 인터넷과 라우터 앞단에 패킷 필터링 방화벽을 두어 악성 트래픽이 서버까지 닿기 전에 거절한다.",
        changed: [["+", "인터넷 → 방화벽 → 라우터 → L2 → 서버"]],
        focus: ["fw"],
        entities: [
          net,
          fw,
          r,
          l2,
          srv1,
          cable("n-fw", baseOf(net), baseOf(fw)),
          cable("fw-r", baseOf(fw), baseOf(r)),
          cable("r-l2", baseOf(r), baseOf(l2)),
          cable("l2-s", baseOf(l2), baseOf(srv1)),
          flow("atk", [topOf(net, 0.15), topOf(fw, 0.2)], "bad", "DDoS 패킷 차단", { fail: true }),
          flow("ok", [topOf(fw, 0.2), topOf(r, 0.2), topOf(l2, 0.2), topOf(srv1, 0.15)], "res", "정상 트래픽 통과"),
        ],
        tiles: [
          { label: "라우터", value: "현관 (경로 연결)", tone: "l3" },
          { label: "방화벽", value: "도어락 (1차 필터링)", tone: "bad" },
        ],
      },
      {
        title: "세 가지 배치 구조",
        body: s2Body,
        changed: [["~", `구조 전환: ${arch === "inline" ? "인라인" : arch === "oop" ? "아웃 오브 패스" : "프록시"}`]],
        controls: ["arch"],
        focus: ["sec"],
        entities: s2Entities,
        tiles: s2Tiles,
      },
      {
        title: "보는 계층이 다르다",
        body: "패킷 필터링 방화벽은 L4(IP·포트)까지, IPS는 패킷과 행위까지 인라인으로 검사한다. HTTP는 L7 소켓 스트림이므로 WAF는 프록시 형태로 올라가 애플리케이션 내용을 분석한다.",
        key: "방화벽(L4 · 인라인), IPS(지능형 · 인라인), NIDS(아웃 오브 패스), WAF(L7 · 프록시).",
        changed: [["+", "계층별 보안 장비 역할 정리"]],
        entities: [
          l3Slab,
          l4Slab,
          l7Slab,
          callout("co-l7", [4.6, 0.3, 2.65], [6.0, -0.7, 2.65], "L7 · WAF / Cloudflare (프록시 · HTTP 분석)", "l7"),
          callout("co-l4", [4.6, 0.3, 1.45], [6.0, -0.7, 1.45], "L3~L4 · 방화벽 / IPS (인라인 · IP·포트·행위)", "warn"),
          callout("co-l3", [4.6, 0.3, 0.25], [6.0, -0.7, 0.25], "경계 · 라우터(현관) · NIDS(아웃 오브 패스)", "l3"),
        ],
        tiles: [
          { label: "L4까지", value: "패킷 필터링 방화벽", tone: "warn" },
          { label: "L7 HTTP", value: "WAF (프록시형)", tone: "l7" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절: MTU를 줄이는 IPsec VPN
const scene8: SceneDef = {
  badge: "개념",
  steps: () => {
    const normShelf = shelf(
      "pkt-norm",
      [-0.6, 2.4, 0],
      [
        { text: "IP 20B", tone: "l3" },
        { text: "TCP 20B", tone: "l4" },
        { text: "데이터", tone: "l7" },
        { text: "최대", tone: "l7" },
        { text: "1460 B", tone: "l7" },
      ],
      { cell: 1.25, label: "일반 (1500B)" },
    );

    const vpnShelf = shelf(
      "pkt-vpn",
      [-0.6, 4.6, 0],
      [
        { text: "Outer IP", tone: "l3" },
        { text: "ESP 헤더", tone: "warn" },
        { text: "Inner IP", tone: "l3" },
        { text: "TCP", tone: "l4" },
        { text: "줄어든 데이터", tone: "l7" },
        { text: "ESP 꼬리", tone: "warn" },
      ],
      { cell: 1.15, label: "IPsec 터널" },
    );

    const pc = host("pc", [-2.6, 6.8], "사내 PC", { labelPos: "front" });
    const sg1 = box("sg1", [0.2, 4.0, 0], [1.8, 1.8, 1.2], "warn", "Secure Gateway", {
      icon: "firewall",
      sub: "S.G · 암호화",
      labelPos: "front",
    });
    const net = cloud("net", [3.0, 1.2], "인터넷");
    const sg2 = box("sg2", [5.8, -1.6, 0], [1.8, 1.8, 1.2], "warn", "Secure Gateway", {
      icon: "firewall",
      sub: "S.G · 복호화",
      labelPos: "front",
    });

    return [
      {
        title: "일반 패킷 1500B",
        body: "일반 이더넷 구간에서는 IP 헤더(20B)와 TCP 헤더(20B)를 뺀 최대 1460B까지 데이터를 실을 수 있다. 전체 크기가 물리 MTU 1500B 안에 딱 맞는다.",
        entities: [
          normShelf,
          callout("co-n1", [0.0, 2.4, 0.35], [0.4, -0.4, 1.8], "IP 헤더 20B + TCP 헤더 20B", "l3"),
          callout("co-n2", [3.6, 2.4, 0.35], [4.4, -0.4, 0.6], "데이터 최대 1460B (총 1500B)", "l7"),
        ],
        tiles: [
          { label: "물리 MTU", value: "1500 B" },
          { label: "데이터 공간", value: "최대 1460 B", tone: "l7" },
        ],
      },
      {
        title: "Secure Gateway 구간",
        body: "요즘 MTU가 1500 미만으로 떨어지는 구간은 대부분 IPsec VPN 때문이다. 양 끝에 라우터 대신 Secure Gateway(S.G)가 서서 트래픽을 암호화해 터널로 보낸다.",
        changed: [["+", "Secure Gateway (S.G) · 암호화 터널"]],
        focus: ["sg1", "sg2"],
        entities: [
          pc,
          sg1,
          net,
          sg2,
          cable("p-s1", baseOf(pc), baseOf(sg1)),
          cable("s1-n", baseOf(sg1), baseOf(net), { style: "virtual", tone: "warn" }),
          cable("n-s2", baseOf(net), baseOf(sg2), { style: "virtual", tone: "warn" }),
          flow("vpn", [topOf(pc, 0.15), topOf(sg1, 0.2), topOf(net, 0.2), topOf(sg2, 0.2)], "warn", "IPsec 암호화 터널"),
        ],
        tiles: [
          { label: "VPN 게이트웨이", value: "Secure Gateway (S.G)", tone: "warn" },
          { label: "효과", value: "트래픽 암호화 · 보안 강화" },
        ],
      },
      {
        title: "추가 헤더로 공간 감소",
        body: "L3 IPsec 터널 모드에서는 새 IP 헤더(Outer)와 ESP 헤더·꼬리가 원래 패킷(Inner)을 감싼다. 전체가 MTU 1500 안에 들어가야 하므로 실을 데이터 공간이 약 50~70바이트 줄어들어 단편화 원인이 된다.",
        key: "IPsec VPN은 Outer IP와 ESP 헤더·꼬리가 덧붙어 유효 MTU가 1500 아래로 줄어든다.",
        changed: [["+", "Outer IP + ESP 헤더·꼬리 (+50~70B)"], ["~", "데이터 칸 축소 → 유효 MTU 1400대"]],
        focus: ["pkt-vpn"],
        entities: [
          normShelf,
          vpnShelf,
          callout("co-out", [0.6, 4.6, 0.35], [6.8, 1.8, 2.2], "Outer IP + ESP 헤더 (덧붙는 부분)", "warn"),
          callout("co-enc", [3.2, 4.6, 0.35], [6.8, 1.8, 1.1], "Inner IP · TCP · 데이터 (암호화 구간)", "l7"),
          callout("co-tail", [5.8, 4.6, 0.35], [6.8, 1.8, 0.0], "ESP 꼬리 · 유효 MTU 감소 → 단편화", "bad"),
        ],
        tiles: [
          { label: "오버헤드", value: "약 50~70 B (ESP 터널)", tone: "warn" },
          { label: "결과", value: "유효 MTU 1400대 이하", tone: "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절: 단편화를 피하는 법과 Path MTU
const scene9: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "icmp",
      label: "중간 방화벽의 ICMP 정책",
      options: [
        { value: "allow", label: "ICMP 허용 (PMTUD 정상)" },
        { value: "block", label: "ICMP 차단 (PMTUD 실패)" },
      ],
    },
  ],
  defaults: { icmp: "allow" },
  steps: ({ icmp }) => {
    const blocked = icmp === "block";
    const c = host("c", [-2.4, 6.8], "보내는 PC", { sub: "DF=1 설정", labelPos: "front" });
    const fw = box("fw", [0.4, 4.0, 0], [1.6, 1.6, 1.2], blocked ? "bad" : "neutral", "방화벽", {
      icon: "firewall",
      sub: blocked ? "ICMP 차단" : "ICMP 허용",
      labelPos: "front",
      emphasis: blocked ? "alert" : "normal",
    });
    const r4 = router("r4", [3.2, 1.2], "R4", { sub: "다음 구간 MTU 1400", tone: "warn", labelPos: "front" });
    const d = host("d", [6.0, -1.6], "받는 호스트", { sub: "MTU 1400 구간", labelPos: "front" });
    const base: Entity[] = [
      c,
      fw,
      r4,
      d,
      cable("c-fw", baseOf(c), baseOf(fw)),
      cable("fw-r4", baseOf(fw), baseOf(r4)),
      cable("r4-d", baseOf(r4), baseOf(d), { tone: "warn" }),
    ];

    // 4단계: 세그멘테이션 vs 단편화 해부
    const l4Box = box("seg", [0, 0, 1.6], [4.8, 3.2, 0.6], "l4", undefined, { footprint: false });
    const l3Box = box("frag", [0, 0, 0.1], [4.8, 3.2, 0.6], "l3", undefined, { footprint: false });

    return [
      {
        title: "DF 켜고 전송",
        body: "단편화는 조각 하나만 잃어도 TCP 전체를 다시 보내야 해 효율이 떨어진다. PMTUD는 먼저 DF(자르지 마라) 플래그를 켜고 1500B 패킷을 보내며, R4는 다음 구간이 1400이라 자르지 못하고 버린다.",
        changed: [["+", "1500B · DF=1 전송"], ["-", "R4에서 드롭 (MTU 1400 초과)"]],
        focus: ["c", "r4"],
        entities: [
          ...base,
          flow("df1", [topOf(c, 0.15), topOf(fw, 0.2), topOf(r4, 0.2)], "req", "1500B · DF=1 (드롭)", { fail: true }),
        ],
        tiles: [
          { label: "전송 크기", value: "1500 B (DF=1)" },
          { label: "R4 처리", value: "자르지 않고 폐기", tone: "warn" },
        ],
      },
      {
        title: "ICMP 통보 실험",
        body: blocked
          ? "중간 방화벽이 ICMP 오류 메시지를 막아 버렸다. 보내는 PC는 이유를 모른 채 Path MTU를 알아내지 못한다. IPsec VPN에서 PMTUD가 깨지는 전형적인 장애다."
          : "R4가 'Fragmentation Needed (MTU 1400)' ICMP 메시지를 돌려보낸다. 방화벽을 통과해 PC에 도착하면 PC는 Path MTU가 1400임을 기억한다.",
        changed: blocked ? [["-", "방화벽이 ICMP 차단 → PMTUD 실패"]] : [["+", "ICMP (MTU 1400) 도착 → Path MTU 학습"]],
        controls: ["icmp"],
        focus: blocked ? ["fw", "r4"] : ["r4", "c"],
        entities: blocked
          ? [
              ...base,
              flow("icmp-fail", [topOf(r4, 0.2), topOf(fw, 0.2)], "bad", "ICMP 차단됨!", { fail: true }),
              tag("blk", above(fw, 1.0), "ICMP 막힘 · 블랙홀", "bad"),
            ]
          : [
              ...base,
              flow("icmp-ok", [topOf(r4, 0.2), topOf(fw, 0.2), topOf(c, 0.15)], "res", "ICMP: 다음 MTU 1400"),
              tag("learn", above(c, 1.0), "Path MTU = 1400 학습", "res"),
            ],
        tiles: [
          { label: "방화벽 ICMP", value: blocked ? "차단" : "허용", tone: blocked ? "bad" : "res" },
          { label: "PMTUD", value: blocked ? "동작 실패" : "Path MTU 1400 확인", tone: blocked ? "bad" : "res" },
        ],
      },
      {
        title: "처음부터 작게 전송",
        body: blocked
          ? "Path MTU를 모르므로 PC는 계속 1500B를 보내고 R4에서 매번 버려진다. 실무에서는 VPN 장비가 TCP MSS를 낮춰 주는 MSS 클램핑을 함께 쓴다."
          : "PC가 Path MTU에 맞춰 처음부터 1400B(TCP MSS도 축소)로 보내면 R4에서 단편화 없이 한 번에 통과한다. 오늘날 네트워크에서는 단편화가 보이면 비정상이다.",
        key: "보내는 쪽이 Path MTU에 맞춰 처음부터 작게 보내는 것이 최선이다. 지금은 단편화가 나면 비정상이다.",
        changed: blocked ? [["-", "1500B 계속 유실 (MSS 클램핑 필요)"]] : [["~", "전송 크기 1500 → 1400B"], ["+", "단편화 없이 통과"]],
        controls: ["icmp"],
        focus: blocked ? ["c", "r4"] : ["c", "d"],
        entities: blocked
          ? [...base, flow("retry-fail", [topOf(c, 0.15), topOf(fw, 0.2), topOf(r4, 0.2)], "bad", "1500B 계속 유실", { fail: true })]
          : [...base, flow("small-ok", [topOf(c, 0.15), topOf(fw, 0.2), topOf(r4, 0.2), topOf(d, 0.15)], "res", "1400B · 단편화 없음")],
        tiles: [
          { label: "전송 결과", value: blocked ? "패킷 유실 (장애)" : "단편화 없이 성공", tone: blocked ? "bad" : "res" },
          { label: "실무 보완", value: "MSS 클램핑 (VPN)" },
        ],
      },
      {
        title: "세그멘테이션 vs 단편화",
        body: "세그멘테이션(L4 TCP)은 보내는 쪽이 스트림을 MSS 단위로 자르는 것이고, 단편화(L3 IP)는 경로 중간 라우터가 MTU에 맞춰 자르는 것이다. MSS는 MTU에 종속되므로(1500 → 1460) 둘을 구별해야 한다.",
        changed: [["+", "L4 세그멘테이션(MSS) ≠ L3 단편화(MTU)"]],
        entities: [
          l4Box,
          l3Box,
          callout("co-l4", [4.8, 0.3, 1.9], [6.2, -0.7, 1.9], "L4 TCP 세그멘테이션 · 송신자가 MSS(1460) 단위로 분할", "l4"),
          callout("co-l3", [4.8, 0.3, 0.4], [6.2, -0.7, 0.4], "L3 IP 단편화 · 중간 라우터가 MTU에 맞춰 분할", "l3"),
        ],
        tiles: [
          { label: "세그멘테이션", value: "L4 TCP · 송신자 · MSS", tone: "l4" },
          { label: "단편화", value: "L3 IP · 라우터 · MTU", tone: "l3" },
        ],
      },
    ];
  },
};

// =========================================================================== 10절: 인터넷 설정 4가지와 주소 충돌
const scene10: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "pc3Ip",
      label: "새 PC3에 수동 입력한 IP",
      options: [
        { value: "ok", label: "3.3.3.12 (정상)" },
        { value: "dup", label: "3.3.3.10 (PC1과 중복)" },
        { value: "wrong", label: "5.5.6.11 (다른 대역)" },
      ],
    },
  ],
  defaults: { pc3Ip: "dup" },
  steps: ({ pc3Ip }) => {
    const isOk = pc3Ip === "ok";
    const isDup = pc3Ip === "dup";
    const pc3LabelIp = isOk ? "3.3.3.12" : isDup ? "3.3.3.10 (중복!)" : "5.5.6.11 (다른 대역)";

    const lan = plate("lan", [-3.0, 2.4], [6.8, 6.8], "l2", "LAN 3.3.3.x");
    const pc1 = host("pc1", [-2.4, 3.2], "PC1", {
      sub: "3.3.3.10",
      tone: isDup ? "warn" : "paper",
      emphasis: isDup ? "alert" : "normal",
      labelPos: "front",
    });
    const pc1Ok = host("pc1", [-2.4, 3.2], "PC1", { sub: "3.3.3.10", labelPos: "front" });
    const nic = box("nic", [0.4, 4.4, 0], [1.3, 1.3, 0.55], "l2", "NIC", {
      icon: "nic",
      sub: "4가지 설정",
      labelPos: "front",
    });
    const pc3 = host("pc3", [-1.0, 7.2], "새 PC3", {
      sub: pc3LabelIp,
      tone: isOk ? "paper" : "bad",
      emphasis: isOk ? "normal" : "alert",
      labelPos: "front",
    });
    const l2 = sw("l2", [1.6, 4.4], "L2 스위치", { labelPos: "front" });
    const gw = router("gw", [4.4, 1.6], "게이트웨이", { sub: "3.3.3.1", labelPos: "front" });
    const dns = server("dns", [7.0, -1.0], "DNS · 인터넷", { sub: "8.8.8.8", labelPos: "front" });

    const cfgShelf = shelf(
      "cfg",
      [-1.8, 7.8, 0],
      [
        { text: "IP 3.3.3.10", tone: "l3" },
        { text: "마스크 /24", tone: "l3" },
        { text: "GW 3.3.3.1", tone: "l3" },
        { text: "DNS 8.8.8.8", tone: "l7" },
      ],
      { cell: 1.55, label: "필수 설정 4가지" },
    );

    const lanBase = (p1: Block, p3: Block): Entity[] => [
      lan,
      p1,
      p3,
      l2,
      gw,
      dns,
      cable("p1-l2", baseOf(p1), baseOf(l2)),
      cable("p3-l2", baseOf(p3), baseOf(l2), { style: isOk ? "cable" : "bad" }),
      cable("l2-gw", baseOf(l2), baseOf(gw)),
      cable("gw-dns", baseOf(gw), baseOf(dns)),
    ];

    let s2Body: string;
    let s2Extra: Entity[];
    let s2Focus: string[];
    if (isOk) {
      s2Body = "같은 3.3.3.x 대역에서 비어 있는 3.3.3.12를 넣으면 PC1과 겹치지 않고 게이트웨이를 통해 정상 통신한다. 중복이나 대역 실수로 바꿔 보자.";
      s2Extra = [flow("ok-f", [topOf(pc3, 0.15), topOf(l2, 0.2), topOf(gw, 0.2), topOf(dns, 0.15)], "res", "3.3.3.12 정상 통신")];
      s2Focus = ["pc3", "gw", "dns"];
    } else if (isDup) {
      s2Body = "PC1이 이미 쓰는 3.3.3.10을 PC3에 중복 입력했다. 게이트웨이가 ARP로 3.3.3.10의 MAC을 찾을 때 두 PC가 번갈아 응답해 둘 다 통신이 되다 말다 하거나 끊긴다.";
      s2Extra = [
        flow("dup1", [topOf(gw, 0.2), topOf(l2, 0.2), topOf(pc1, 0.15)], "bad", "ARP 혼선 · 충돌", { fail: true }),
        flow("dup2", [topOf(gw, 0.2), topOf(l2, 0.2), topOf(pc3, 0.15)], "bad", "3.3.3.10 중복!", { fail: true }),
        tag("arp", above(l2, 1.1), "주소 충돌 (PC1 · PC3 동시 장애)", "bad"),
      ];
      s2Focus = ["pc1", "pc3", "l2"];
    } else {
      s2Body = "LAN은 3.3.3.x 대역인데 5.5.6.11처럼 다른 대역 주소를 넣었다. 네트워크 대역 자체가 달라 게이트웨이(3.3.3.1)를 벗어날 방법이 없어 통신이 불가능하다.";
      s2Extra = [
        flow("wrong-f", [topOf(pc3, 0.15), topOf(l2, 0.2)], "bad", "대역 불일치 · 이탈 불가", { fail: true }),
        tag("neterr", above(pc3, 1.0), "3.3.3.x 아님 → 통신 불가", "bad"),
      ];
      s2Focus = ["pc3"];
    }

    return [
      {
        title: "인터넷 설정 4가지",
        body: "인터넷을 쓰려면 PC의 NIC에 네 가지를 설정해야 한다. IP 주소, 서브넷 마스크, 게이트웨이 IP는 L3 설정이고, 웹 도메인을 IP로 바꿔 줄 DNS 서버(예: 8.8.8.8, KT 168.126.63.1)까지 정한다.",
        changed: [["+", "L3 설정 3가지 + DNS 주소"]],
        focus: ["nic", "cfg"],
        entities: [
          pc1Ok,
          nic,
          gw,
          dns,
          cfgShelf,
          cable("p1-nic", baseOf(pc1Ok), baseOf(nic)),
          cable("nic-gw", baseOf(nic), baseOf(gw)),
          cable("gw-dns", baseOf(gw), baseOf(dns)),
          flow("init", [topOf(pc1Ok, 0.15), topOf(nic, 0.2), topOf(gw, 0.2), topOf(dns, 0.15)], "req", "DNS 질의 · 인터넷"),
        ],
        tiles: [
          { label: "L3 설정 (3)", value: "IP · 마스크 · 게이트웨이", tone: "l3" },
          { label: "웹용 설정 (1)", value: "DNS (8.8.8.8 등)", tone: "l7" },
        ],
      },
      {
        title: "수동 설정의 함정",
        body: s2Body,
        changed: isOk
          ? [["+", "PC3 = 3.3.3.12 (정상)"]]
          : isDup
            ? [["+", "PC3 = 3.3.3.10 → PC1과 충돌"]]
            : [["+", "PC3 = 5.5.6.11 → 대역 실수"]],
        controls: ["pc3Ip"],
        focus: s2Focus,
        entities: [...lanBase(pc1, pc3), ...s2Extra],
        tiles: [
          { label: "PC3 설정", value: pc3LabelIp, tone: isOk ? "res" : "bad" },
          { label: "통신 결과", value: isOk ? "정상" : isDup ? "충돌 (둘 다 불안정)" : "게이트웨이 이탈 불가", tone: isOk ? "res" : "bad" },
        ],
      },
      {
        title: "자동화의 필요 (DHCP)",
        body: "수많은 PC에 사람이 일일이 네 값을 입력하면 주소 충돌과 대역 실수를 막기 어렵다. 주소를 중앙에서 관리하며 중복 없이 자동으로 나눠 주는 DHCP가 필요한 이유다.",
        key: "IP·서브넷 마스크·게이트웨이·DNS를 손으로 넣으면 주소 충돌과 대역 실수가 생긴다.",
        changed: [["+", "DHCP로 자동 설정 전환"]],
        focus: ["gw", "pc3"],
        entities: [
          ...lanBase(pc1Ok, named(pc3, "새 PC3", { sub: "3.3.3.12 (자동)", tone: "paper", emphasis: "normal" })),
          flow("auto", [topOf(gw, 0.2), topOf(l2, 0.2), topOf(pc3, 0.15)], "res", "DHCP 자동 할당"),
        ],
        tiles: [{ label: "해결책", value: "DHCP 서버 자동 할당", tone: "res" }],
      },
    ];
  },
};

// =========================================================================== 11절: DHCP
const S11_LAN = plate("lan", [-3.0, 1.4], [8.2, 7.2], "l2", "같은 LAN (브로드캐스트 도메인)");
const S11_PC = host("pc", [-2.4, 6.4], "새 PC", { sub: "방금 켬 · IP 없음", labelPos: "front" });
const S11_OTHER = host("other", [-0.8, 2.0], "옆 PC", { sub: "3.3.3.11", labelPos: "front" });
const S11_L2 = sw("l2", [1.4, 4.4], "L2 스위치", { labelPos: "front" });
const S11_DHCP = router("dhcp", [4.2, 1.6], "공유기 (DHCP)", { sub: "3.3.3.1 · 서버 기능" });
const S11_ISP = server("isp", [7.0, -1.2], "ISP DHCP", { sub: "공인 IP · 임대 1일", labelPos: "front" });

const s11Base = (pcSub: string, showIsp = false): Entity[] => {
  const pcNode = named(S11_PC, "새 PC", { sub: pcSub });
  const list: Entity[] = [
    S11_LAN,
    pcNode,
    S11_OTHER,
    S11_L2,
    S11_DHCP,
    cable("pc-l2", baseOf(pcNode), baseOf(S11_L2)),
    cable("o-l2", baseOf(S11_OTHER), baseOf(S11_L2)),
    cable("l2-d", baseOf(S11_L2), baseOf(S11_DHCP)),
  ];
  if (showIsp) {
    list.push(S11_ISP, cable("d-isp", baseOf(S11_DHCP), baseOf(S11_ISP)));
  }
  return list;
};

const scene11: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "① Discover",
      body: "방금 켠 PC는 자기 IP도, DHCP 서버 주소도 모른다. 그래서 목적지 MAC FF:FF:FF:FF:FF:FF로 LAN 전체에 'DHCP 서버 있니?' 하고 브로드캐스트(Discover)를 뿌린다.",
      changed: [["+", "LAN 전체 브로드캐스트 (Discover)"]],
      focus: ["pc", "l2", "dhcp", "other"],
      entities: [
        ...s11Base("IP 없음"),
        flow("d1", [topOf(S11_PC, 0.15), topOf(S11_L2, 0.2), topOf(S11_DHCP, 0.2)], "req", "Discover (브로드캐스트)"),
        flow("d2", [topOf(S11_L2, 0.2), topOf(S11_OTHER, 0.15)], "warn", "옆 PC에도 전달"),
      ],
      tiles: [
        { label: "1단계", value: "Discover (브로드캐스트)", tone: "req" },
        { label: "목적지 MAC", value: "FF:FF:FF:FF:FF:FF", tone: "l2" },
      ],
    },
    {
      title: "② Offer",
      body: "옆 PC는 무시하고, 같은 LAN에 있는 DHCP 서버(요즘은 공유기 안)가 '나 여기 있어, 3.3.3.12를 써 볼래?' 하고 응답(Offer)한다.",
      changed: [["+", "DHCP 서버 → PC 응답 (Offer)"]],
      focus: ["dhcp", "pc"],
      entities: [
        ...s11Base("IP 없음"),
        flow("off", [topOf(S11_DHCP, 0.2), topOf(S11_L2, 0.2), topOf(S11_PC, 0.15)], "res", "Offer · 3.3.3.12 제안"),
      ],
      tiles: [
        { label: "2단계", value: "Offer (주소 제안)", tone: "res" },
        { label: "서버 위치", value: "같은 LAN (공유기 내장)" },
      ],
    },
    {
      title: "③ Request",
      body: "PC가 '나 IP가 없는데 제안한 3.3.3.12 주소를 쓰겠다'고 정식으로 요청(Request)한다. 이 과정은 UDP 68 → 67 포트를 사용한다.",
      changed: [["+", "PC → 서버 주소 요청 (Request)"]],
      focus: ["pc", "dhcp"],
      entities: [
        ...s11Base("3.3.3.12 요청 중"),
        flow("req", [topOf(S11_PC, 0.15), topOf(S11_L2, 0.2), topOf(S11_DHCP, 0.2)], "req", "Request · 주소 주세요"),
      ],
      tiles: [
        { label: "3단계", value: "Request (요청)", tone: "req" },
        { label: "전송 계층", value: "UDP (68 → 67)", tone: "l4" },
      ],
    },
    {
      title: "④ ACK (유니캐스트)",
      body: "서버는 같은 LAN이라 PC의 MAC 주소를 알고 있으므로 유니캐스트로 IP·서브넷 마스크·게이트웨이·DNS·임대 시간을 내려준다(ACK). 효율이 떨어져도 브로드캐스트는 IP 네트워크에서 없앨 수 없다.",
      key: "브로드캐스트는 효율이 떨어져도 없앨 수 없다. 없으면 IP가 없는 PC가 DHCP를 시작하지 못한다.",
      changed: [["+", "유니캐스트 ACK (4가지 설정 + 임대 시간)"], ["~", "PC IP = 3.3.3.12 확정"]],
      focus: ["dhcp", "pc"],
      entities: [
        ...s11Base("3.3.3.12 설정 완료"),
        flow("ack", [topOf(S11_DHCP, 0.2), topOf(S11_L2, 0.2), topOf(S11_PC, 0.15)], "res", "ACK (유니캐스트 · 4설정)"),
        tag("done", above(S11_PC, 1.0), "3.3.3.12 · GW · DNS 완료", "res"),
      ],
      tiles: [
        { label: "4단계", value: "ACK (MAC 유니캐스트)", tone: "res" },
        { label: "핵심", value: "브로드캐스트는 필수 불가결", tone: "warn" },
      ],
    },
    {
      title: "공유기 ↔ ISP DHCP",
      body: "공유기는 안쪽 PC에는 DHCP 서버지만, 바깥 ISP에는 DHCP 클라이언트다. 켜질 때 ISP에서 공인 IP와 임대 시간(예: 1일)을 받고, 임대 시간의 절반(T1)마다 갱신을 요청해 거의 같은 공인 IP를 유지한다.",
      changed: [["+", "공유기 ↔ ISP 공인 IP 임대 · 갱신"]],
      focus: ["dhcp", "isp"],
      entities: [
        ...s11Base("사설 IP (공유기 할당)", true),
        flow("renew", [topOf(S11_DHCP, 0.25), topOf(S11_ISP, 0.2)], "req", "임대 갱신 (T1=50%)"),
        flow("grant", [topOf(S11_ISP, 0.05), topOf(S11_DHCP, 0.05)], "res", "공인 IP 유지 (1일)"),
      ],
      tiles: [
        { label: "공유기 역할", value: "안쪽: 서버 · 바깥: 클라이언트", tone: "l3" },
        { label: "공인 IP 갱신", value: "임대 시간 절반(T1)마다", tone: "res" },
      ],
    },
  ],
};

// =========================================================================== 12절(qa): 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  controls: [
    {
      kind: "toggle",
      id: "input",
      label: "URL 파라미터 (사용자 입력)",
      options: [
        { value: "normal", label: "정상 입력 (?id=10)" },
        { value: "attack", label: "악성 입력 (인젝션 · XSS)" },
      ],
    },
  ],
  defaults: { input: "attack" },
  steps: ({ input }) => {
    const isAttack = input === "attack";
    const user = host("user", [-2.4, 6.4], "사용자", {
      sub: isAttack ? "?id=' OR 1=1" : "?id=10&sort=asc",
      tone: isAttack ? "bad" : "paper",
      labelPos: "front",
    });
    const userNorm = host("user", [-2.4, 6.4], "사용자", { sub: "GET /api/items?id=10", labelPos: "front" });
    const waf = box("waf", [0.4, 3.6, 0], [1.8, 1.8, 1.3], "warn", "WAF", {
      icon: "firewall",
      sub: "L7 입력 검증 · 룰",
      labelPos: "front",
    });
    const api = server("api", [3.2, 0.8], "API 서버", {
      sub: "f(x) → y · 코드 검증",
      labelPos: "front",
    });
    const apiSpec = server("api", [3.2, 0.8], "API 서버", {
      sub: "스펙 산정 대상",
      labelPos: "front",
      meter: { value: 75, max: 100, label: "500 TPS", tone: "l4" },
    });
    const database = db("db", [6.0, -2.0], "DB", { labelPos: "front" });

    const chain = (u: Block, a: Block): Entity[] => [
      u,
      waf,
      a,
      database,
      cable("u-w", baseOf(u), baseOf(waf)),
      cable("w-a", baseOf(waf), baseOf(a)),
      cable("a-d", baseOf(a), baseOf(database)),
    ];

    const urlShelf = shelf(
      "url",
      [-1.4, 8.6, 0],
      [
        { text: "GET /api/items", tone: "l7" },
        { text: "?id=10 (실인수)", tone: "warn" },
        { text: "&sort=asc (입력)", tone: "warn" },
      ],
      { cell: 1.75, label: "요청 URL" },
    );

    return [
      {
        title: "회의는 수치 근거로",
        body: "인프라 팀과 스펙을 정하는 회의에서는 개발과 운영의 용어 차이를 감안해 TPS 같은 수치화된 근거를 들고 가야 한다. '이 정도 TPS에 이만큼 자원이 필요하다'는 근거가 있어야 설득된다.",
        changed: [["+", "목표 TPS · 전산 자원 산정 근거"]],
        focus: ["api", "db"],
        entities: [
          ...chain(userNorm, apiSpec),
          callout("co-tps", [5.0, 1.2, 2.2], [6.4, 2.4, 2.2], "수치 근거: 목표 TPS · 자원 요구량", "l4"),
        ],
        tiles: [
          { label: "인프라 회의 준비", value: "TPS 등 수치화된 근거", tone: "l4" },
          { label: "주의점", value: "개발·운영 용어 차이 정리" },
        ],
      },
      {
        title: "사용자 입력 = 실인수",
        body: "REST API를 함수 f(x) → y로 보면 URL의 '?' 뒤에 오는 파라미터 값(실인수)이 곧 사용자 입력이다. XSS·CSRF·인젝션을 막으려면 이상 징후를 엄격히 거르고 입력을 절대 신뢰하지 말아야 한다.",
        changed: [["+", "URL 파라미터 = 함수의 실인수(사용자 입력)"]],
        focus: ["user", "url", "api"],
        entities: [
          ...chain(userNorm, api),
          urlShelf,
          flow("req-u", [topOf(userNorm, 0.15), topOf(waf, 0.2), topOf(api, 0.15)], "req", "실인수(x) 전달"),
        ],
        tiles: [
          { label: "API 관점", value: "f(x) → y (x = 파라미터)", tone: "l7" },
          { label: "보안 원칙", value: "사용자 입력 불신 · 검증", tone: "warn" },
        ],
      },
      {
        title: "WAF + 코드 검증",
        body: isAttack
          ? "악성 입력이 들어오면 앞단의 WAF가 기본 룰로 먼저 차단하고, 서버 코드도 경계·유효성 검사로 DB를 지킨다. 정부 「소프트웨어 개발보안 가이드」의 핵심도 '입력을 믿지 말고 검증하라'다."
          : "정상 입력(?id=10)은 WAF 룰과 API 서버의 경계·유효성 검사를 통과해 DB에서 안전하게 결과를 돌려준다. 악성 입력으로 바꿔 WAF의 차단을 확인해 보자.",
        key: "보안 가이드의 핵심 한 문장: 사용자의 입력을 절대 신뢰하지 말고, 반드시 검증하라.",
        changed: isAttack ? [["+", "악성 입력 감지"], ["-", "WAF에서 차단 (DB 보호)"]] : [["+", "WAF · 코드 검증 통과 → DB 응답"]],
        controls: ["input"],
        focus: isAttack ? ["user", "waf"] : ["waf", "api", "db"],
        entities: isAttack
          ? [
              ...chain(user, api),
              flow("blk", [topOf(user, 0.15), topOf(waf, 0.2)], "bad", "악성 실인수 → WAF 차단", { fail: true }),
              tag("w-ok", above(waf, 1.0), "입력 검증 · 차단!", "bad"),
            ]
          : [
              ...chain(user, api),
              flow("pass-q", [topOf(user, 0.15), topOf(waf, 0.2), topOf(api, 0.15), topOf(database, 0.15)], "res", "검증 통과 → DB 조회"),
            ],
        tiles: [
          { label: "WAF 처리", value: isAttack ? "차단 (기본 룰)" : "통과", tone: isAttack ? "bad" : "res" },
          { label: "이중 방어", value: "WAF + 코드 유효성 검사", tone: "l7" },
        ],
      },
    ];
  },
};

export const routerDhcp: LessonScenes = {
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
  fallback: scene5,
};
