// 8강 패킷과 계층별 데이터 단위 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, P3, SceneDef, Slot, Tone } from "../types";
import { above, baseOf, box, cable, callout, cloud, db, flow, host, plate, proc, router, server, shelf, sock, sw, tag, topOf } from "../kit";

// =========================================================================== 1절: 패킷은 끊어진 데이터 단위
const s1Src = host("src", [-1.3, 5.2], "송신 호스트", { labelPos: "front" });
const s1Net = cloud("net", [2.0, 2.0], "네트워크");
const s1Dst = server("dst", [5.3, -1.2], "수신 호스트", { labelPos: "front" });
const s1Links: Entity[] = [
  cable("src-net", baseOf(s1Src), baseOf(s1Net)),
  cable("net-dst", baseOf(s1Net), baseOf(s1Dst)),
];
const s1Path: P3[] = [topOf(s1Src, 0.15), topOf(s1Net, 0.25), topOf(s1Dst, 0.15)];

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "연속 신호",
      body: "아날로그 통신은 정보를 끊지 않고 연속된 파형 그대로 보냈다. 중간에 끊어 처리할 단위가 없어 다루기 까다로웠다.",
      changed: [["+", "연속된 아날로그 신호"]],
      entities: [
        s1Src, s1Net, s1Dst, ...s1Links,
        shelf("signal", [1.0, 5.5, 0], [{ text: "연속 신호 (아날로그)", tone: "neutral" }], { cell: 4.2, label: "전송 형태" }),
        flow("analog", s1Path, "neutral", "연속 파형"),
      ],
      tiles: [{ label: "신호 방식", value: "연속 (아날로그)" }],
    },
    {
      title: "비트 탄생",
      body: "클로드 섀넌이 비트(bit) 개념을 세우면서 정보를 0과 1의 끊어진 신호 체계로 다루는 길이 열렸다. 컴퓨터가 데이터를 끊어 처리하며 큰 이점이 생겼다.",
      changed: [["~", "연속 신호 → 0·1 비트 단위"]],
      focus: ["signal"],
      entities: [
        s1Src, s1Net, s1Dst, ...s1Links,
        shelf(
          "signal",
          [1.0, 5.5, 0],
          [
            { text: "0", tone: "l3" },
            { text: "1", tone: "paper" },
            { text: "1", tone: "l3" },
            { text: "0", tone: "paper" },
            { text: "1", tone: "l3" },
            { text: "0", tone: "paper" },
          ],
          { cell: 0.72, label: "비트 (Bit)" },
        ),
        flow("bits", s1Path, "l3", "011010..."),
      ],
      tiles: [
        { label: "정보 단위", value: "비트 (0 · 1)", tone: "l3" },
        { label: "이론 기초", value: "클로드 섀넌 (1948, 보충)" },
      ],
    },
    {
      title: "패킷 분할",
      body: "네트워크도 데이터를 한 번에 보내지 않고 일정 크기로 잘라 보낸다. 이렇게 끊어서 보내는 데이터 단위가 패킷(Packet)이다.",
      key: "패킷은 네트워크에서 정보를 일정 단위로 끊어 보내는 조각이다.",
      changed: [["~", "일정 단위 분할 → 패킷"]],
      focus: ["signal", "net"],
      entities: [
        s1Src, s1Net, s1Dst, ...s1Links,
        shelf(
          "signal",
          [1.0, 5.5, 0],
          [
            { text: "P1", tone: "l3" },
            { text: "P2", tone: "l3" },
            { text: "P3", tone: "l3" },
            { text: "P4", tone: "l3" },
          ],
          { cell: 1.05, label: "끊어진 단위 · 패킷" },
        ),
        flow("pkts", s1Path, "req", "패킷 #1 · #2 · #3"),
      ],
      tiles: [
        { label: "전송 단위", value: "패킷 (끊어진 단위)", tone: "l3" },
        { label: "핵심 원리", value: "일정 크기로 분할 전송" },
      ],
    },
  ],
};

// =========================================================================== 2절: 택배와 닮은 패킷
const s2Chul = host("chulsu", [-2.2, 5.8], "철수 PC", { labelPos: "front", sub: "유저 · 커널" });
const s2PChul = proc("p-chul", [-1.85, 6.15, 1.2], "철수 (프로세스)");
const s2Gw = router("gw", [0.8, 3.0], "게이트웨이", { sub: "집 앞 택배 기사" });
const s2Isp = cloud("isp", [3.4, 0.4], "ISP", { sub: "택배 회사 · 물류센터" });
const s2Young = host("younghee", [6.2, -2.0], "영희 PC", { labelPos: "front", sub: "유저 · 커널" });
const s2PYoung = proc("p-young", [6.55, -1.65, 1.2], "영희 (프로세스)");
const s2Links: Entity[] = [
  cable("c-gw", baseOf(s2Chul), baseOf(s2Gw)),
  cable("gw-isp", baseOf(s2Gw), baseOf(s2Isp)),
  cable("isp-y", baseOf(s2Isp), baseOf(s2Young)),
];

const scene2: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "주체와 경계",
      body: "철수와 영희는 패킷을 만들고 소비하는 프로세스(유저 모드)다. 프로세스가 보낼 물건(데이터)을 경계선 아래 운영체제(커널)에 넘기면 배송 준비가 시작된다.",
      changed: [["+", "프로세스(철수·영희) · OS 커널 경계"]],
      focus: ["p-chul", "chulsu"],
      entities: [
        s2Chul, s2PChul, s2Gw, s2Isp, s2Young, s2PYoung, ...s2Links,
        tag("boundary", above(s2PChul, 0.8), "유저(프로세스) / 커널(OS)", "l7"),
      ],
      tiles: [
        { label: "철수 · 영희", value: "프로세스 (유저 모드)", tone: "l7" },
        { label: "보낼 물건", value: "데이터" },
      ],
    },
    {
      title: "박스와 송장",
      body: "운영체제가 데이터를 택배 박스에 넣고 주소가 적힌 송장(헤더)을 붙인다. 이렇게 만든 택배 박스가 패킷이고, 포장하는 과정이 캡슐화다.",
      changed: [["+", "헤더(송장) + 데이터(물건) = 패킷"]],
      focus: ["chulsu", "pkg"],
      entities: [
        s2Chul, s2PChul, s2Gw, s2Isp, s2Young, s2PYoung, ...s2Links,
        shelf(
          "pkg",
          [0.8, 6.4, 0],
          [
            { text: "송장 (헤더)", tone: "l3" },
            { text: "물건 (데이터)", tone: "l7" },
          ],
          { cell: 1.75, label: "택배 박스 = 패킷" },
        ),
        flow("pack", [topOf(s2PChul, 0.05), topOf(s2Chul, 0.05), [1.6, 6.9, 0.45]], "l3", "캡슐화"),
      ],
      tiles: [
        { label: "택배 박스", value: "패킷 (OS가 생성)", tone: "l3" },
        { label: "송장", value: "헤더 (주소 필수)" },
      ],
    },
    {
      title: "기사와 트럭",
      body: "집 앞 택배 기사(게이트웨이)가 박스를 수거해 트럭(L2 프레임)에 싣고 ISP 물류센터로 보낸다. 트럭은 다음 물류센터까지만 책임지며 구간마다 갈아탄다.",
      changed: [["+", "게이트웨이 수거"], ["+", "트럭(L2 프레임) 갈아타기"]],
      focus: ["gw", "isp"],
      entities: [
        s2Chul, s2PChul, s2Gw, s2Isp, s2Young, s2PYoung, ...s2Links,
        flow("truck1", [topOf(s2Chul, 0.15), topOf(s2Gw, 0.2)], "l2", "트럭 #1 (L2 프레임)"),
        flow("truck2", [topOf(s2Gw, 0.2), topOf(s2Isp, 0.25)], "req", "트럭 #2 (갈아탐)"),
      ],
      tiles: [
        { label: "집 앞 기사", value: "게이트웨이", tone: "l3" },
        { label: "트럭", value: "L2 프레임 (구간 담당)", tone: "l2" },
        { label: "택배 회사", value: "ISP" },
      ],
    },
    {
      title: "수령과 개봉",
      body: "영희 쪽 운영체제가 박스를 뜯어 송장(헤더)을 벗기고 물건(데이터)을 꺼낸다. 이 디캡슐화가 끝나면 영희 프로세스가 데이터를 받는다.",
      key: "패킷은 택배 박스, 헤더는 송장, 프레임은 트럭, 게이트웨이는 택배 기사, 프로세스는 철수와 영희다.",
      changed: [["+", "디캡슐화 → 영희 프로세스 전달"]],
      focus: ["younghee", "p-young"],
      entities: [
        s2Chul, s2PChul, s2Gw, s2Isp, s2Young, s2PYoung, ...s2Links,
        flow("deliver", [topOf(s2Isp, 0.25), topOf(s2Young, 0.15), topOf(s2PYoung, 0.1)], "res", "디캡슐화 · 수령"),
        tag("done", above(s2PYoung, 0.8), "데이터 수신 완료", "res"),
      ],
      tiles: [
        { label: "박스 개봉", value: "디캡슐화 (OS)", tone: "res" },
        { label: "최종 수령", value: "영희 프로세스", tone: "l7" },
      ],
    },
  ],
};

// =========================================================================== 3절: L3 Packet과 MTU
const s3Eth = box("eth", [-1.4, 1.0, 0], [1.1, 1.7, 0.85], "l2", "Ethernet", { sub: "14B", labelPos: "front" });
const s3Ip = box("ip", [-0.1, 1.0, 0], [1.2, 1.7, 0.85], "l3", "IP 헤더", { sub: "20B", labelPos: "front" });
const s3Tcp = box("tcp", [1.3, 1.0, 0], [1.2, 1.7, 0.85], "l4", "TCP 헤더", { sub: "20B", labelPos: "front" });
const s3Data = box("data", [2.7, 1.0, 0], [3.5, 1.7, 0.85], "l7", "데이터 (Payload)", { sub: "최대 1460B", labelPos: "front" });
const s3PktPlate = plate("mtu-plate", [-0.25, 0.65, 0], [6.65, 2.35], "l3", "L3 패킷 · MTU 1500B");
const s3FramePlate = plate("frame-plate", [-1.6, 0.45, 0], [8.15, 2.75], "l2");

const scene3: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "fileMb", label: "보낼 파일 크기", min: 1, max: 10, step: 1, unit: "MB" },
  ],
  defaults: { fileMb: 1 },
  steps: ({ fileMb }) => {
    const mb = Number(fileMb);
    const exactPkts = Math.ceil((mb * 1024 * 1024) / 1460);
    const approxPkts = mb * 1024;
    const sliceSlots: Slot[] = Array.from({ length: 5 }, (_, i) => ({
      text: i < 4 ? `#${i + 1} 1460B` : `… #${exactPkts}`,
      tone: i < 4 ? "l3" : "l7",
    }));
    const fileBox: Block = box("file", [-1.6, 4.9, 0], [2.0, 1.6, 1.15], "l7", `파일 ${mb}MB`, {
      labelPos: "front",
      sub: "1460B씩 분할",
      meter: { value: mb, max: 10, label: `${exactPkts.toLocaleString()}개`, tone: mb >= 8 ? "warn" : "l3" },
    });

    return [
      {
        title: "L3 IP 패킷",
        body: "네트워크에서 패킷이라는 말이 나오면 L3, 즉 IP 패킷을 떠올린다. 패킷 하나의 최대 크기인 MTU(Maximum Transmission Unit)는 보통 1500바이트다.",
        changed: [["+", "L3 패킷 범위 (MTU 1500B)"]],
        focus: ["ip", "tcp", "data"],
        entities: [
          s3PktPlate, s3Eth, s3Ip, s3Tcp, s3Data,
          callout("cg-mtu", [3.0, 1.0, 0.85], [4.6, -1.6, 1.6], "패킷 · MTU 1500B (1.5KB 미만)", "l3"),
        ],
        tiles: [
          { label: "계층 · 프로토콜", value: "L3 · IP", tone: "l3" },
          { label: "MTU", value: "1500바이트" },
        ],
      },
      {
        title: "상대적 구분",
        body: "패킷은 헤더와 페이로드로 나뉘며 이 구분은 계층마다 상대적이다. IP 입장에서는 뒤에 붙은 L4(TCP) 헤더 20바이트까지 모두 페이로드다.",
        changed: [["~", "IP 관점 페이로드 = TCP(20B) + 데이터(1460B)"]],
        focus: ["ip", "tcp", "data"],
        entities: [
          s3PktPlate, s3Eth, s3Ip, s3Tcp, s3Data,
          callout("cg-hdr", [0.5, 1.0, 0.85], [1.4, -1.5, 2.2], "IP 헤더 (20B)", "l3"),
          callout("cg-pay", [3.6, 1.0, 0.85], [4.9, -1.5, 1.1], "IP 페이로드 (1480B = TCP + 데이터)", "l4"),
        ],
        tiles: [
          { label: "IP 헤더", value: "20바이트", tone: "l3" },
          { label: "IP 페이로드", value: "1480바이트 (TCP 포함)", tone: "l4" },
        ],
      },
      {
        title: "1460B와 1514B",
        body: "MTU 1500에서 IP 헤더 20과 TCP 헤더 20을 빼면 실제 데이터(MSS)는 최대 1460바이트다. 바깥에 유선 이더넷 헤더 14바이트가 붙으면 프레임은 1514바이트가 된다.",
        changed: [["+", "MSS 1460B · 이더넷 프레임 1514B"]],
        focus: ["eth", "data"],
        entities: [
          s3FramePlate, s3PktPlate, s3Eth, s3Ip, s3Tcp, s3Data,
          callout("cg-eth", [-0.85, 1.0, 0.85], [0.4, -1.6, 2.3], "Ethernet 14B → 프레임 1514B", "l2"),
          callout("cg-mss", [4.45, 1.0, 0.85], [5.4, -1.4, 1.1], "실제 데이터 · MSS 1460B", "l7"),
        ],
        tiles: [
          { label: "프레임 (유선)", value: "1514B", tone: "l2" },
          { label: "패킷 (MTU)", value: "1500B", tone: "l3" },
          { label: "데이터 (MSS)", value: "1460B", tone: "l7" },
        ],
      },
      {
        title: "파일 분할",
        body: `패킷 하나에 담기는 데이터가 1460바이트뿐이므로 ${mb}MB 파일도 약 ${exactPkts.toLocaleString()}개의 패킷으로 잘게 쪼개져 날아간다(1KB 어림 시 약 ${approxPkts.toLocaleString()}개). 슬라이더로 크기를 바꿔 보자.`,
        key: "MTU 1500 = IP 20 + TCP 20 + 데이터 1460. 파일 하나가 수많은 패킷으로 잘린다.",
        changed: [["+", `${mb}MB → 약 ${exactPkts.toLocaleString()}개 패킷 분할`]],
        controls: ["fileMb"],
        focus: ["file", "slices", "data"],
        entities: [
          s3PktPlate, s3Eth, s3Ip, s3Tcp, s3Data,
          fileBox,
          shelf("slices", [1.3, 5.1, 0], sliceSlots, { cell: 1.05, label: "잘게 잘린 패킷" }),
          flow("slice-go", [topOf(fileBox, 0.1), [0.8, 5.4, 1.5], [1.9, 5.6, 0.5]], "req", "1460B 단위 분할"),
        ],
        tiles: [
          { label: "파일 크기", value: `${mb}MB`, tone: "l7" },
          { label: "1460B 기준", value: `약 ${exactPkts.toLocaleString()}개`, tone: "l3" },
          { label: "강의 어림 (1KB)", value: `약 ${approxPkts.toLocaleString()}개` },
        ],
      },
    ];
  },
};

// =========================================================================== 4절: 왜 잘게 자르나: 기차와 자동차
type CrossMode = "train" | "car";
const s4AIn = host("a-in", [-1.6, 1.8], "흐름 A 출발", { tone: "req", labelPos: "front" });
const s4AOut = server("a-out", [5.4, 1.8], "흐름 A 도착", { tone: "paper", labelPos: "front" });
const s4BIn = host("b-in", [1.9, 5.4], "흐름 B 출발", { tone: "l3", labelPos: "front" });
const s4BOut = server("b-out", [1.9, -1.8], "흐름 B 도착", { tone: "paper" });
const s4Cross = sw("cross", [1.7, 2.05], "교차로 · 전자 스위치");
const s4Links: Entity[] = [
  cable("a1", baseOf(s4AIn), baseOf(s4Cross)),
  cable("a2", baseOf(s4Cross), baseOf(s4AOut)),
  cable("b1", baseOf(s4BIn), baseOf(s4Cross)),
  cable("b2", baseOf(s4Cross), baseOf(s4BOut)),
];
const s4PathA: P3[] = [topOf(s4AIn, 0.15), topOf(s4Cross, 0.25), topOf(s4AOut, 0.15)];
const s4PathB: P3[] = [topOf(s4BIn, 0.15), topOf(s4Cross, 0.25), topOf(s4BOut, 0.15)];

const scene4: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "교차로 통과 방식",
      options: [
        { value: "train", label: "기차 (회선 교환)" },
        { value: "car", label: "자동차 (패킷 교환)" },
      ],
    },
  ],
  defaults: { mode: "train" },
  steps: ({ mode }) => {
    const m = mode as CrossMode;
    const isTrain = m === "train";
    const bWait: Block = {
      ...s4BIn,
      emphasis: isTrain ? "alert" : "normal",
      meter: isTrain
        ? { value: 100, max: 100, label: "대기 100초", tone: "bad" }
        : { value: 1, max: 100, label: "최대 1초", tone: "l4" },
    };

    return [
      {
        title: "교차로 대치",
        body: "한쪽에서는 흐름 A(100명), 반대쪽에서는 흐름 B가 하나의 교차로를 지나야 한다. 아날로그 시절에는 큰 덩어리를 통째로 보냈다.",
        changed: [["+", "두 흐름이 공유하는 교차로"]],
        focus: ["cross"],
        entities: [s4AIn, s4AOut, s4BIn, s4BOut, s4Cross, ...s4Links],
        tiles: [
          { label: "흐름 A", value: "100명 (1명당 1초)" },
          { label: "흐름 B", value: "교차 대기" },
        ],
      },
      {
        title: "기차 vs 자동차",
        body: isTrain
          ? "기차(회선 교환)처럼 100명을 한 번에 묶어 보내면 A가 지나는 100초 동안 반대편 B는 통째로 멈춰 기다려야 한다."
          : "자동차(패킷 교환)처럼 1명씩 잘게 자르면 차 사이 간격으로 A와 B가 섞여 지나간다. 한 번 엇갈릴 때 대기 시간은 최대 1초다.",
        changed: isTrain
          ? [["+", "기차 A 교차로 독점 (100초)"], ["-", "흐름 B 통째로 대기"]]
          : [["+", "자동차 단위 분할"], ["~", "A·B 교차 통과 (최대 대기 1초)"]],
        controls: ["mode"],
        focus: isTrain ? ["a-in", "b-in", "cross"] : ["cross", "a-out", "b-out"],
        entities: [
          s4AIn, s4AOut, bWait, s4BOut, s4Cross, ...s4Links,
          ...(isTrain
            ? [
                flow("train-a", s4PathA, "req", "기차 A (100초 점유)", { dur: 2.8 }),
                flow("wait-b", [topOf(s4BIn, 0.15), topOf(s4Cross, 0.25)], "bad", "B 통째로 대기", { fail: true }),
              ]
            : [
                flow("car-a", s4PathA, "req", "자동차 A (1초)", { dur: 1.3 }),
                flow("car-b", s4PathB, "l3", "자동차 B (섞여 통과)", { dur: 1.5 }),
              ]),
        ],
        tiles: [
          { label: "방식", value: isTrain ? "기차 (회선 교환)" : "자동차 (패킷 교환)", tone: isTrain ? "warn" : "l4" },
          { label: "반대편 대기", value: isTrain ? "100초 (통째로 대기)" : "최대 1초", tone: isTrain ? "bad" : "l4" },
        ],
      },
      {
        title: "전자 스위치",
        body: "자동차가 엇갈리는 일을 전자 스위치가 아주 빠르게 처리하면 두 흐름이 동시에 통과하는 것처럼 보인다. 이렇게 정한 적정 단위가 MTU 1500이다.",
        key: "잘게 잘라야(패킷 교환) 교차로에서 통째로 기다리지 않고 섞여 지나갈 수 있다.",
        changed: [["+", "전자 스위치 고속 교차 + 단위화(MTU 1500)"]],
        focus: ["cross"],
        entities: [
          s4AIn, s4AOut, s4BIn, s4BOut, s4Cross, ...s4Links,
          flow("fast-a", s4PathA, "req", "패킷 A", { dur: 1.0 }),
          flow("fast-b", s4PathB, "l3", "패킷 B", { dur: 1.0 }),
          tag("mtu-note", above(s4Cross, 1.3), "적정 단위 = MTU 1500B", "l3"),
        ],
        tiles: [
          { label: "핵심 장비", value: "전자 스위치", tone: "l2" },
          { label: "적정 단위", value: "MTU 1500B", tone: "l3" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절: 캡슐화와 디캡슐화
const s5L2 = box("l2-shell", [0.0, 0.0, 0.0], [5.4, 4.4, 0.7], "l2", undefined, { footprint: false });
const s5L3 = box("l3-shell", [0.6, 0.5, 0.7], [4.2, 3.4, 0.7], "l3", undefined, { footprint: false });
const s5L4 = box("l4-shell", [1.2, 1.0, 1.4], [3.0, 2.4, 0.7], "l4", undefined, { footprint: false });
const s5L7 = box("l7-core", [1.8, 1.5, 2.1], [1.8, 1.4, 0.7], "l7", "데이터", { footprint: false });
const s5Cg = (id: string, anchor: P3, z: number, text: string, tone: Tone): Entity =>
  callout(id, anchor, [6.4, -0.5, z], text, tone);

const scene5: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "스트림 자르기",
      body: "기차처럼 끊김 없이 이어지는 연속 데이터가 스트림(Stream)이다. L4 TCP가 이를 MSS 단위로 잘라 세그먼트(UDP는 데이터그램)로 만든다.",
      changed: [["+", "L5+ 데이터 → L4 세그먼트(TCP) / 데이터그램(UDP)"]],
      focus: ["l7-core", "l4-shell"],
      entities: [
        s5L4, s5L7,
        s5Cg("cg-l7", [3.6, 1.7, 2.45], 3.1, "L5+ Stream (연속 데이터)", "l7"),
        s5Cg("cg-l4", [4.2, 1.3, 1.75], 2.0, "L4 Segment (TCP · MSS) / Datagram (UDP)", "l4"),
      ],
      tiles: [
        { label: "TCP 단위", value: "Segment (MSS)", tone: "l4" },
        { label: "UDP 단위", value: "Datagram", tone: "warn" },
      ],
    },
    {
      title: "L3 캡슐화",
      body: "러시아 전통 인형 마트료시카처럼 L4 세그먼트를 L3 IP 계층이 감싸 IP 헤더를 붙이면 패킷(MTU)이 된다. 안에 넣는 과정이 캡슐화(Encapsulation)다.",
      changed: [["+", "L3 IP 헤더 감싸기 → 패킷"]],
      focus: ["l3-shell"],
      entities: [
        s5L3, s5L4, s5L7,
        s5Cg("cg-l7", [3.6, 1.7, 2.45], 3.1, "L5+ 데이터", "l7"),
        s5Cg("cg-l4", [4.2, 1.3, 1.75], 2.0, "L4 Segment (안쪽)", "l4"),
        s5Cg("cg-l3", [4.8, 0.8, 1.05], 0.9, "L3 Packet (IP 헤더 감쌈)", "l3"),
      ],
      tiles: [
        { label: "과정", value: "Encapsulation (감싸기)", tone: "l3" },
        { label: "최대 크기", value: "MTU (패킷) vs MSS (세그먼트)" },
      ],
    },
    {
      title: "L2 캡슐화",
      body: "L3 패킷을 L2 계층이 한 번 더 감싸 프레임 헤더를 붙인다. L2에서 데이터가 유통될 때는 항상 가장 바깥에 L2 프레임 헤더가 있는 상태다.",
      key: "바깥부터 L2 프레임 → L3 패킷 → L4 세그먼트 순으로 감싸는 것이 캡슐화다.",
      changed: [["+", "L2 프레임 헤더 감싸기 (가장 바깥)"]],
      focus: ["l2-shell"],
      entities: [
        s5L2, s5L3, s5L4, s5L7,
        s5Cg("cg-l7", [3.6, 1.7, 2.45], 3.2, "L5+ 데이터", "l7"),
        s5Cg("cg-l4", [4.2, 1.3, 1.75], 2.1, "L4 Segment", "l4"),
        s5Cg("cg-l3", [4.8, 0.8, 1.05], 1.0, "L3 Packet", "l3"),
        s5Cg("cg-l2", [5.4, 0.3, 0.35], -0.1, "L2 Frame 헤더 (가장 바깥)", "l2"),
      ],
      tiles: [
        { label: "헤더 순서", value: "바깥 L2 → L3 → L4", tone: "l2" },
        { label: "사용자 체감", value: "패킷 분할을 느끼지 못함" },
      ],
    },
    {
      title: "디캡슐화",
      body: "받는 쪽에서는 반대로 바깥 껍질부터 L2 → L3 → L4 헤더를 차례로 벗겨 데이터만 꺼낸다. 이렇게 끄집어내는 과정이 디캡슐화(Decapsulation)다.",
      changed: [["-", "L2 · L3 · L4 헤더 순차 제거"], ["+", "원본 데이터 추출"]],
      focus: ["l7-core"],
      entities: [
        s5L2, s5L3, s5L4, s5L7,
        flow("decap", [[2.7, 2.2, 0.4], [2.7, 2.2, 2.8], [2.7, 2.2, 3.8]], "res", "디캡슐화 (꺼내기)"),
        s5Cg("cg-l7", [3.6, 1.7, 2.45], 3.2, "데이터 추출 완료", "res"),
        s5Cg("cg-l4", [4.2, 1.3, 1.75], 2.1, "L4 헤더 제거", "l4"),
        s5Cg("cg-l3", [4.8, 0.8, 1.05], 1.0, "L3 헤더 제거", "l3"),
        s5Cg("cg-l2", [5.4, 0.3, 0.35], -0.1, "L2 헤더 제거", "l2"),
      ],
      tiles: [
        { label: "넣기", value: "Encapsulation (송신)", tone: "req" },
        { label: "꺼내기", value: "Decapsulation (수신)", tone: "res" },
      ],
    },
  ],
};

// =========================================================================== 6절: 계층별 데이터 단위
const s6L2 = box("u-l2", [0, 0, 0.0], [4.4, 3.0, 0.55], "l2", "L2 · Frame", { footprint: false });
const s6L3 = box("u-l3", [0, 0, 1.1], [4.4, 3.0, 0.55], "l3", "L3 · Packet", { footprint: false });
const s6L4 = box("u-l4", [0, 0, 2.2], [4.4, 3.0, 0.55], "l4", "L4 · Segment", { footprint: false });
const s6L7 = box("u-l7", [0, 0, 3.3], [4.4, 3.0, 0.55], "l7", "L5+ · Stream", { footprint: false });
const s6Cg = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.4, 0.3, z], [6.0, -0.7, z], text, tone);
const s6Stack: Entity[] = [
  s6L2, s6L3, s6L4, s6L7,
  s6Cg("cg-l7", 3.58, "L5+ Stream · 크기: 프로세스가 결정", "l7"),
  s6Cg("cg-l4", 2.48, "L4 Segment (TCP · MSS 1460) / Datagram (UDP)", "l4"),
  s6Cg("cg-l3", 1.38, "L3 Packet · IP (MTU 1500)", "l3"),
  s6Cg("cg-l2", 0.28, "L2 Frame · 1514B (1500+14, FCS 포함 1518B)", "l2"),
];

const scene6: SceneDef = {
  badge: "정리",
  steps: () => [
    {
      title: "L2 프레임",
      body: "L2의 데이터 단위는 프레임(Frame)이다. 유선 이더넷 기준 MTU 1500에 이더넷 헤더 14바이트(목적 MAC 6 + 출발 MAC 6 + 타입 2)를 더해 1514바이트다(FCS 4B 포함 1518B).",
      changed: [["+", "L2 → Frame (1514B)"]],
      focus: ["u-l2"],
      entities: s6Stack,
      tiles: [
        { label: "연관어", value: "L2 → 프레임", tone: "l2" },
        { label: "유선 크기", value: "1514B (FCS 포함 1518B)" },
      ],
    },
    {
      title: "L3 패킷",
      body: "L3의 데이터 단위는 패킷(Packet)이다. 세그먼트를 마트료시카처럼 감싼 IP 패킷이 L3 네트워크(인터넷)에서 유통되며 최대 크기 MTU는 1500바이트다.",
      changed: [["+", "L3 → Packet (MTU 1500B)"]],
      focus: ["u-l3"],
      entities: s6Stack,
      tiles: [
        { label: "연관어", value: "L3 → 패킷", tone: "l3" },
        { label: "최대 크기", value: "MTU 1500B" },
      ],
    },
    {
      title: "L4 세그먼트",
      body: "L4에서는 TCP일 때 세그먼트(Segment, MSS 1460), UDP일 때 데이터그램(Datagram)이라 부른다. 스트림(기차)을 잘게 자른 자동차 한 대가 세그먼트다.",
      changed: [["+", "L4 → Segment (TCP) / Datagram (UDP)"]],
      focus: ["u-l4"],
      entities: s6Stack,
      tiles: [
        { label: "TCP", value: "Segment · MSS 1460B", tone: "l4" },
        { label: "UDP", value: "Datagram", tone: "warn" },
      ],
    },
    {
      title: "L5+ 스트림",
      body: "L5 이상은 소켓 스트림(Stream)이다. 끝과 크기가 정해져 있지 않고 애플리케이션 프로세스가 정한다. 데이터 단위 용어는 항상 계층 번호를 붙여 연관어로 외운다.",
      key: "L2 프레임(1514) – L3 패킷(1500) – L4 세그먼트(1460)/데이터그램 – L5+ 스트림.",
      changed: [["+", "소켓 ↔ 스트림 (크기는 프로세스 결정)"]],
      focus: ["u-l7"],
      entities: s6Stack,
      tiles: [
        { label: "연관어", value: "소켓 ↔ 스트림", tone: "l7" },
        { label: "크기", value: "정해지지 않음 (프로세스 결정)" },
      ],
    },
  ],
};

// =========================================================================== 7절: MTU 늘리기: 점보 프레임
const s7PcBase = host("pc", [-1.4, 5.2], "편집 PC", { labelPos: "front", icon: "nic" });
const s7Inet = cloud("inet", [2.0, 2.0], "인터넷 라우터들", { sub: "MTU 1500 고정" });
const s7SwBase = sw("l2sw", [1.9, 2.2], "내부 L2 스위치");
const s7Nas = db("nas", [5.2, -1.0], "영상 NAS (100TB)", { labelPos: "front", tone: "l3", sub: "점보 9000B 지원" });

const scene7: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "nic",
      label: "편집 PC NIC (점보 패킷)",
      options: [
        { value: "1500", label: "비활성 (1500B)" },
        { value: "9000", label: "활성화 (9000B)" },
      ],
    },
    {
      kind: "toggle",
      id: "swJumbo",
      label: "내부 L2 스위치",
      options: [
        { value: "1500", label: "일반 (1500B)" },
        { value: "9000", label: "점보 지원 (9000B)" },
      ],
    },
  ],
  defaults: { nic: "9000", swJumbo: "9000" },
  steps: ({ nic, swJumbo }) => {
    const nicOn = nic === "9000";
    const swOn = swJumbo === "9000";
    const jumboOk = nicOn && swOn;
    const mismatch = nicOn && !swOn;

    const pcNode: Block = {
      ...s7PcBase,
      sub: nicOn ? "NIC 9000B" : "NIC 1500B",
      meter: jumboOk
        ? { value: 95, max: 100, label: "2초대 (예시)", tone: "l4" }
        : mismatch
          ? { value: 0, max: 100, label: "경로 불일치", tone: "bad" }
          : { value: 25, max: 100, label: "10초대 (예시)", tone: "warn" },
    };
    const swNode: Block = {
      ...s7SwBase,
      sub: swOn ? "점보 9000B 지원" : "일반 1500B",
      emphasis: mismatch ? "alert" : "normal",
    };

    const lanLinks: Entity[] = [
      cable("pc-sw", baseOf(pcNode), baseOf(swNode), { style: mismatch ? "bad" : "cable" }),
      cable("sw-nas", baseOf(swNode), baseOf(s7Nas)),
    ];

    return [
      {
        title: "인터넷의 한계",
        body: "MTU는 설정으로 늘릴 수 있지만 엔드포인트 A, B와 중간 경로가 모두 함께 커져야 한다. 인터넷의 모든 라우터를 한 번에 바꾸기는 사실상 불가능하다.",
        changed: [["+", "중간 라우터 MTU 1500에서 차단"]],
        focus: ["inet"],
        entities: [
          { ...s7PcBase, sub: "MTU 3000 시도" },
          s7Inet,
          { ...s7Nas, label: "원격 서버", sub: "MTU 3000" },
          cable("p-i", baseOf(s7PcBase), baseOf(s7Inet)),
          cable("i-n", baseOf(s7Inet), baseOf(s7Nas)),
          flow("big-fail", [topOf(s7PcBase, 0.15), topOf(s7Inet, 0.25)], "bad", "3000B 패킷 → 초과", { fail: true }),
        ],
        tiles: [
          { label: "필요 조건", value: "양 끝 + 중간 경로 전부", tone: "warn" },
          { label: "인터넷 전체", value: "변경 불가", tone: "bad" },
        ],
      },
      {
        title: "내부망 점보",
        body: "대신 영상 회사의 100TB NAS와 편집 PC 같은 소규모 내부망에서는 장비를 모두 통제할 수 있다. 프레임을 9KB(9000B)까지 키운 것이 점보 프레임(Jumbo Frame)이다.",
        changed: [["+", "소규모 내부망 · 점보 프레임 (9KB)"]],
        focus: ["l2sw", "nas"],
        entities: [
          { ...s7PcBase, sub: "500GB 소스 복사" },
          { ...s7SwBase, sub: "점보 지원 스위치" },
          s7Nas,
          ...lanLinks,
          flow("nas-copy", [topOf(s7Nas, 0.15), topOf(s7SwBase, 0.25), topOf(s7PcBase, 0.15)], "l2", "9KB 점보 프레임", { dur: 1.2 }),
        ],
        tiles: [
          { label: "일반 프레임", value: "1514B" },
          { label: "점보 프레임", value: "약 9KB (9000B)", tone: "l2" },
        ],
      },
      {
        title: "둘 다 지원해야",
        body: jumboOk
          ? "PC의 NIC와 L2 스위치, NAS가 모두 9000B를 지원해 점보 프레임 통신이 성립한다. 대용량 복사 시간이 크게 줄어든다(강사 설명용 예시: 10초 → 2초대)."
          : mismatch
            ? "PC NIC만 9000B로 올렸는데 L2 스위치가 1500B까지만 지원한다. 중간 스위치가 9000B 프레임을 통과시키지 못해 점보 통신이 실패한다."
            : swOn
              ? "고급 L2 스위치가 점보 프레임을 지원해도 PC NIC가 기본(1500B)이면 일반 크기로만 통신한다. 양쪽 설정이 모두 맞아야 한다."
              : "PC NIC와 L2 스위치 모두 기본(1500B)이다. 일반 이더넷 프레임(1514B)으로 복사한다. 둘 다 9000B로 켜서 비교해 보자.",
        key: "점보 프레임은 내부망에서 PC NIC와 L2 스위치가 모두 지원해야 동작한다.",
        changed: jumboOk
          ? [["+", "NIC + 스위치 9000B → 고속 복사"]]
          : mismatch
            ? [["+", "스위치 1500B 제한으로 9000B 실패"]]
            : [["~", "일반 1500B 통신 유지"]],
        controls: ["nic", "swJumbo"],
        focus: mismatch ? ["l2sw", "pc"] : ["pc", "l2sw", "nas"],
        entities: [
          pcNode, swNode, s7Nas, ...lanLinks,
          ...(jumboOk
            ? [flow("j-ok", [topOf(s7Nas, 0.15), topOf(swNode, 0.25), topOf(pcNode, 0.15)], "l4", "9000B 점보 전송", { dur: 1.0 })]
            : mismatch
              ? [flow("j-fail", [topOf(pcNode, 0.15), topOf(swNode, 0.25)], "bad", "9000B 초과 (스위치 1500B)", { fail: true })]
              : [flow("j-std", [topOf(s7Nas, 0.15), topOf(swNode, 0.25), topOf(pcNode, 0.15)], "l3", "1500B 일반 전송", { dur: 2.3 })]),
        ],
        tiles: [
          { label: "PC NIC", value: nicOn ? "9000B" : "1500B", tone: nicOn ? "l4" : "neutral" },
          { label: "L2 스위치", value: swOn ? "9000B" : "1500B", tone: mismatch ? "bad" : swOn ? "l4" : "neutral" },
          { label: "통신 결과", value: jumboOk ? "점보 성공 (고속)" : mismatch ? "점보 실패 (불일치)" : "일반 1500B", tone: jumboOk ? "l4" : mismatch ? "bad" : "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절: LSO와 점보 프레임의 차이
type Feat = "none" | "jumbo" | "lso";
const s8Sw = sw("sw", [5.6, -1.2], "네트워크", { labelPos: "front" });

const scene8: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "feat",
      label: "적용 기능",
      options: [
        { value: "none", label: "기본 (CPU 분할 · 1500B)" },
        { value: "jumbo", label: "점보 프레임 (단위 9000B)" },
        { value: "lso", label: "LSO (NIC 분할 · 1500B)" },
      ],
    },
  ],
  defaults: { feat: "lso" },
  steps: ({ feat }) => {
    const f = feat as Feat;
    const mkCpu = (load: number, sub: string, tone: Tone): Block =>
      box("cpu", [-1.2, 4.6, 0], [2.2, 1.9, 1.6], "l4", "CPU (커널 TCP)", {
        labelPos: "front",
        sub,
        meter: { value: load, max: 100, label: `CPU ${load}%`, tone },
      });
    const mkNic = (load: number, sub: string, tone: Tone): Block =>
      box("nic", [2.2, 1.8, 0], [2.2, 1.9, 1.1], "l2", "고성능 NIC", {
        icon: "nic",
        labelPos: "front",
        sub,
        meter: { value: load, max: 100, label: `NIC ${load}%`, tone },
      });

    const cpu0 = mkCpu(85, "MSS 1460 분할 담당", "warn");
    const nic0 = mkNic(20, "단순 송출", "l2");
    const links = (c: Block, n: Block): Entity[] => [
      cable("c-n", baseOf(c), baseOf(n)),
      cable("n-s", baseOf(n), baseOf(s8Sw)),
    ];

    const cpuFeat =
      f === "none" ? cpu0 : f === "jumbo" ? mkCpu(45, "8960B 단위 분할", "l4") : mkCpu(20, "큰 덩어리만 전달", "l4");
    const nicFeat =
      f === "none" ? nic0 : f === "jumbo" ? mkNic(30, "9014B 점보 송출", "l2") : mkNic(80, "내장 프로세서가 분할", "l2");

    const outSlots: Slot[] =
      f === "jumbo"
        ? [{ text: "9014B", tone: "l2" }, { text: "9014B", tone: "l2" }]
        : [
            { text: "1514B", tone: "l3" },
            { text: "1514B", tone: "l3" },
            { text: "1514B", tone: "l3" },
            { text: "1514B", tone: "l3" },
          ];

    return [
      {
        title: "기본 동작",
        body: "기본 상태에서는 CPU가 커널 TCP에서 큰 데이터를 MSS(1460B) 단위로 일일이 잘라 NIC에 넘긴다. 분할 연산이 많아 CPU 부담이 크다.",
        changed: [["+", "CPU가 세그먼트 분할 수행"]],
        focus: ["cpu"],
        entities: [
          cpu0, nic0, s8Sw, ...links(cpu0, nic0),
          flow("f1", [topOf(cpu0, 0.15), topOf(nic0, 0.2)], "warn", "1460B × 4"),
          flow("f2", [topOf(nic0, 0.2), topOf(s8Sw, 0.2)], "l3", "1514B 프레임 × 4"),
        ],
        tiles: [
          { label: "분할 주체", value: "CPU (커널)", tone: "warn" },
          { label: "프레임 크기", value: "1514B" },
        ],
      },
      {
        title: "별개의 기능",
        body:
          f === "lso"
            ? "LSO(Large Send Offload, TCP는 TSO)는 CPU가 하던 세그먼트 분할을 NIC에 떠넘긴다. 회선 위 프레임은 여전히 1514B지만 CPU 부하가 크게 줄어든다."
            : f === "jumbo"
              ? "점보 프레임은 송수신 단위 크기 자체를 9KB 수준으로 키운다. LSO 없이도 동작하는 별개 기능이며 회선 위 프레임이 커진다."
              : "기본 모드에서는 CPU가 1460B로 자르고 1514B 프레임으로 나간다. 토글로 점보 프레임과 LSO의 차이를 비교해 보자.",
        changed:
          f === "lso"
            ? [["~", "분할 주체: CPU → NIC"], ["~", "회선 프레임: 1514B 유지"]]
            : f === "jumbo"
              ? [["~", "프레임 크기: 1514B → 9014B"]]
              : [["~", "기본: CPU 분할 · 1514B"]],
        controls: ["feat"],
        focus: f === "lso" ? ["nic", "cpu"] : f === "jumbo" ? ["out-frames", "sw"] : ["cpu"],
        entities: [
          cpuFeat, nicFeat, s8Sw, ...links(cpuFeat, nicFeat),
          shelf("out-frames", [1.6, 5.4, 0], outSlots, { cell: f === "jumbo" ? 1.8 : 0.95, label: "회선 위 프레임" }),
          flow(
            "to-nic",
            [topOf(cpuFeat, 0.15), topOf(nicFeat, 0.2)],
            f === "lso" ? "l7" : "req",
            f === "lso" ? "큰 덩어리 (예: 64KB)" : f === "jumbo" ? "8960B 세그먼트" : "1460B × 4",
          ),
          flow(
            "to-sw",
            [topOf(nicFeat, 0.2), topOf(s8Sw, 0.2)],
            f === "jumbo" ? "l2" : "l3",
            f === "lso" ? "NIC 분할 → 1514B × N" : f === "jumbo" ? "9014B 점보 프레임" : "1514B × 4",
          ),
        ],
        tiles: [
          { label: "분할 주체", value: f === "lso" ? "NIC 프로세서" : "CPU (커널)", tone: f === "lso" ? "l2" : "l4" },
          { label: "회선 단위", value: f === "jumbo" ? "9014B (점보)" : "1514B (표준)", tone: f === "jumbo" ? "l2" : "l3" },
        ],
      },
      {
        title: "함께 탑재",
        body: "점보 프레임은 단위 크기를 키우고, LSO는 분할 연산을 CPU에서 NIC로 옮긴다. 서로 필수 조건은 아니지만 고성능 서버용 NIC에는 보통 함께 들어 있다.",
        key: "점보 프레임은 단위 크기 확대, LSO는 세그먼트 분할을 CPU에서 NIC로 위임. 둘은 별개다.",
        changed: [["+", "고성능 NIC: 점보 + LSO 모두 지원"]],
        focus: ["nic"],
        entities: [
          mkCpu(25, "부하 감소", "l4"),
          mkNic(65, "점보 · LSO(TSO) 탑재", "l2"),
          s8Sw,
          ...links(cpu0, nic0),
          tag("both", above(nic0, 1.1), "둘 다 효율이 목적 · 별개 기능", "l2"),
        ],
        tiles: [
          { label: "점보 프레임", value: "단위 크기 확대", tone: "l2" },
          { label: "LSO (TSO)", value: "분할 주체 CPU → NIC", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절: NIC 타임스탬프
type TsMode = "copy" | "arrive";
const s9Wire = host("wire", [-1.6, 5.2], "주문 트래픽", { labelPos: "front", sub: "1번 큰 A · 2번 작은 B" });
const s9Nic = box("nic", [1.6, 2.2, 0], [2.2, 2.0, 1.05], "l2", "서버용 NIC", { icon: "nic", sub: "NIC RAM · HW 시계" });
const s9Ram = server("ram", [5.2, -1.0], "호스트 RAM", { labelPos: "front", tone: "l3", sub: "메인보드 경유 복사" });
const s9Links: Entity[] = [
  cable("w-n", baseOf(s9Wire), baseOf(s9Nic)),
  cable("n-r", baseOf(s9Nic), baseOf(s9Ram)),
];

const scene9: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "ts",
      label: "타임스탬프 기록 시점",
      options: [
        { value: "copy", label: "RAM 복사 완료 기준 (오류)" },
        { value: "arrive", label: "NIC 도착 기준 (나노초)" },
      ],
    },
  ],
  defaults: { ts: "copy" },
  steps: ({ ts }) => {
    const isArrive = (ts as TsMode) === "arrive";
    const logSlots: Slot[] = isArrive
      ? [
          { text: "1위 A (0ns)", tone: "l4" },
          { text: "2위 B (+40ns)", tone: "l4" },
        ]
      : [
          { text: "1위 B (역전!)", tone: "bad" },
          { text: "2위 A", tone: "warn" },
        ];

    return [
      {
        title: "순차 도착",
        body: "유선으로 덩치가 큰 패킷 A가 먼저 NIC에 도착하고, 곧이어 작은 패킷 B가 도착한다. NIC에 들어온 데이터는 메인보드를 거쳐 호스트 RAM까지 복사돼야 한다.",
        changed: [["+", "큰 A 먼저 도착 → 작은 B 나중 도착"]],
        focus: ["wire", "nic"],
        entities: [
          s9Wire, s9Nic, s9Ram, ...s9Links,
          flow("arr-a", [topOf(s9Wire, 0.15), topOf(s9Nic, 0.2)], "req", "1. 큰 패킷 A", { dur: 1.4 }),
          flow("arr-b", [topOf(s9Wire, 0.15), [0.3, 4.4, 1.7], topOf(s9Nic, 0.2)], "l3", "2. 작은 패킷 B", { dur: 2.0 }),
        ],
        tiles: [
          { label: "실제 도착 순서", value: "A → B", tone: "l4" },
          { label: "패킷 크기", value: "A 큼 · B 작음" },
        ],
      },
      {
        title: "복사 역전",
        body: "큰 A가 호스트 RAM으로 복사되는 도중에 작은 B가 함께 처리된다. 크기가 작은 B가 A보다 먼저 복사를 끝낼 수 있다.",
        changed: [["~", "복사 완료 순서: B가 A를 앞지름"]],
        focus: ["nic", "ram"],
        entities: [
          s9Wire, s9Nic, s9Ram, ...s9Links,
          flow("cp-a", [topOf(s9Nic, 0.2), topOf(s9Ram, 0.15)], "warn", "큰 A 복사 중 (느림)", { dur: 2.8 }),
          flow("cp-b", [topOf(s9Nic, 0.2), [3.8, 1.5, 2.0], topOf(s9Ram, 0.15)], "l3", "작은 B 복사 완료 (빠름)", { dur: 1.1 }),
        ],
        tiles: [
          { label: "실제 도착", value: "A → B" },
          { label: "RAM 복사 완료", value: "B → A (역전)", tone: "warn" },
        ],
      },
      {
        title: "시각 기준",
        body: isArrive
          ? "도착 순간에 NIC 하드웨어가 나노초(ns) 단위로 타임스탬프를 찍으면 복사 속도와 무관하게 A → B 실제 도착 순서가 정확히 보존된다."
          : "RAM 복사 완료 기준으로 타임스탬프를 찍으면 나중에 도착한 B가 먼저 기록돼 순서가 뒤바뀐다. 금융·증권 주문 시스템에서는 치명적이다.",
        key: "순서가 생명인 금융·증권에서는 NIC 도착 기준으로 나노초 단위 타임스탬프를 찍는다.",
        changed: isArrive
          ? [["+", "NIC 도착 시점 나노초 기록 → A → B 보존"]]
          : [["+", "복사 완료 시점 기록 → B → A 순서 역전"]],
        controls: ["ts"],
        focus: isArrive ? ["nic", "ts-log"] : ["ram", "ts-log"],
        entities: [
          s9Wire,
          { ...s9Nic, emphasis: isArrive ? "normal" : "dim" },
          { ...s9Ram, emphasis: isArrive ? "normal" : "alert" },
          ...s9Links,
          shelf("ts-log", [1.4, 5.5, 0], logSlots, { cell: 1.85, label: "기록된 타임스탬프" }),
          tag(
            "ts-mark",
            above(isArrive ? s9Nic : s9Ram, 1.0),
            isArrive ? "HW 타임스탬프 (도착 · ns)" : "복사 완료 시점 기록 (순서 오류)",
            isArrive ? "l4" : "bad",
          ),
        ],
        tiles: [
          { label: "기록 기준", value: isArrive ? "NIC 도착 (나노초)" : "RAM 복사 완료", tone: isArrive ? "l4" : "bad" },
          { label: "기록 순서", value: isArrive ? "A → B (정확)" : "B → A (뒤바뀜)", tone: isArrive ? "l4" : "bad" },
          { label: "주요 분야", value: "금융 · 증권 (PTP, 보충)" },
        ],
      },
    ];
  },
};

// =========================================================================== 10절: Q. CDN도 비슷한가
const s10Kr = server("kr-srv", [-1.2, 0.8], "한국 원본 서버", { sub: "네이버 (서울)" });
const s10Gil = host("gildong", [-1.4, 5.2], "길동 (한국)", {
  labelPos: "front",
  sub: "가까움",
  meter: { value: 30, max: 200, label: "30ms (예시)", tone: "l4" },
});
const s10UsCdn = server("us-cdn", [5.2, -1.2], "미국 CDN 클론", { tone: "l7", sub: "동네 슈퍼 (복제본)" });
const s10DavidBase = host("david", [5.4, 3.8], "데이비드 (미국)", { labelPos: "front" });

const scene10: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "cdn",
      label: "미국 CDN 복제본",
      options: [
        { value: "off", label: "없음 (한국 원본 접속)" },
        { value: "on", label: "있음 (미국 클론 접속)" },
      ],
    },
  ],
  defaults: { cdn: "off" },
  steps: ({ cdn }) => {
    const cdnOn = cdn === "on";
    const david: Block = {
      ...s10DavidBase,
      sub: cdnOn ? "미국 클론 접속" : "한국 원본 접속",
      emphasis: cdnOn ? "normal" : "alert",
      meter: cdnOn
        ? { value: 30, max: 200, label: "30ms (예시)", tone: "l4" }
        : { value: 200, max: 200, label: "200ms (예시)", tone: "bad" },
    };

    return [
      {
        title: "거리의 지연",
        body: "한국 원본 서버에 한국 길동은 30ms, 미국 데이비드는 200ms(강사 설명용 예시)가 걸린다. 물리적 거리가 멀어 데이비드는 느리게 느낀다.",
        changed: [["+", "길동 30ms · 데이비드 200ms (예시)"]],
        focus: ["david", "kr-srv"],
        entities: [
          s10Kr, s10Gil, david,
          cable("g-kr", baseOf(s10Gil), baseOf(s10Kr)),
          cable("d-kr", baseOf(david), baseOf(s10Kr), { style: "dashed" }),
          flow("gil-go", [topOf(s10Gil, 0.15), topOf(s10Kr, 0.15)], "res", "30ms (예시)", { dur: 1.0 }),
          flow("dav-far", [topOf(david, 0.15), [2.2, 2.5, 2.2], topOf(s10Kr, 0.15)], "bad", "200ms (예시)", { dur: 2.8 }),
        ],
        tiles: [
          { label: "길동 (한국)", value: "30ms (예시)", tone: "l4" },
          { label: "데이비드 (미국)", value: "200ms (예시)", tone: "bad" },
        ],
      },
      {
        title: "가까운 복제본",
        body: cdnOn
          ? "미국에 서버 복제본(클론)을 두면 데이비드는 가까운 미국 CDN에 접속해 30ms 안에 통신한다. 대형마트까지 가지 않고 동네 슈퍼에서 사는 원리다."
          : "CDN이 없으면 데이비드는 태평양을 건너 한국 원본 서버까지 왕복해야 한다(예시 200ms). 미국 CDN 복제본을 켜 보자.",
        changed: cdnOn
          ? [["+", "미국 CDN 복제본 배치"], ["~", "데이비드 RTT 200ms → 30ms (예시)"]]
          : [["~", "원본 서버 직접 접속 (200ms 예시)"]],
        controls: ["cdn"],
        focus: cdnOn ? ["us-cdn", "david"] : ["kr-srv", "david"],
        entities: [
          s10Kr, s10Gil, david,
          ...(cdnOn ? [s10UsCdn] : []),
          cable("g-kr", baseOf(s10Gil), baseOf(s10Kr)),
          ...(cdnOn
            ? [
                cable("kr-us", baseOf(s10Kr), baseOf(s10UsCdn), { style: "dashed" }),
                cable("d-us", baseOf(david), baseOf(s10UsCdn)),
                flow("dav-cdn", [topOf(david, 0.15), topOf(s10UsCdn, 0.15)], "l7", "클론 접속 30ms", { dur: 1.0 }),
              ]
            : [
                cable("d-kr", baseOf(david), baseOf(s10Kr), { style: "dashed" }),
                flow("dav-far", [topOf(david, 0.15), [2.2, 2.5, 2.2], topOf(s10Kr, 0.15)], "bad", "원본 접속 200ms", { dur: 2.8 }),
              ]),
        ],
        tiles: [
          { label: "접속 서버", value: cdnOn ? "미국 CDN 클론" : "한국 원본 서버", tone: cdnOn ? "l7" : "warn" },
          { label: "데이비드 RTT", value: cdnOn ? "30ms (예시)" : "200ms (예시)", tone: cdnOn ? "l4" : "bad" },
        ],
      },
      {
        title: "세 방법의 차이",
        body: "CDN은 점보 프레임·LSO와 관련이 없다. 점보 프레임은 단위 크기, LSO는 연산 주체(CPU→NIC), CDN은 콘텐츠 배치 거리를 바꾼다. 효율이라는 목적만 같고 방법은 완전히 다르다.",
        key: "점보 프레임(단위 크기) · LSO(연산 주체) · CDN(거리)은 목적만 같고 전혀 다른 방식이다.",
        changed: [["+", "3가지 효율화 방식 구분 정리"]],
        focus: ["kr-srv", "us-cdn"],
        entities: [
          s10Kr, s10Gil, { ...s10DavidBase, sub: "가까운 곳에서 수신" }, s10UsCdn,
          cable("g-kr", baseOf(s10Gil), baseOf(s10Kr)),
          cable("kr-us", baseOf(s10Kr), baseOf(s10UsCdn), { style: "dashed" }),
          cable("d-us", baseOf(s10DavidBase), baseOf(s10UsCdn)),
          flow("sync", [topOf(s10Kr, 0.15), topOf(s10UsCdn, 0.15)], "l7", "콘텐츠 분배 (CDN)"),
        ],
        tiles: [
          { label: "점보 프레임", value: "전송 단위 크기 확대", tone: "l2" },
          { label: "LSO", value: "연산 주체 (CPU → NIC)", tone: "l4" },
          { label: "CDN", value: "사용자 가까운 곳에 배치", tone: "l7" },
        ],
      },
    ];
  },
};

// =========================================================================== 11절: 소켓에서 프레임까지
const s11Nic = box("t-nic", [0, 0, 0.0], [4.6, 3.2, 0.55], "l2", "NIC · 드라이버", { icon: "nic", footprint: false });
const s11Ip = box("t-ip", [0, 0, 1.1], [4.6, 3.2, 0.55], "l3", "IP (L3)", { footprint: false });
const s11Tcp = box("t-tcp", [0, 0, 2.2], [4.6, 3.2, 0.55], "l4", "TCP (L4)", { footprint: false });
const s11Usr = box("t-usr", [0, 0, 3.3], [4.6, 3.2, 0.35], "l7", undefined, { footprint: false });
const s11Chrome = proc("chrome", [0.55, 1.0, 3.65], "크롬 (HTTP)");
const s11Sock = sock("socket", [2.65, 1.05, 3.65], "소켓 (파일)");
const s11Cg = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.6, 0.3, z], [6.2, -0.7, z], text, tone);
const s11Base: Entity[] = [
  s11Nic, s11Ip, s11Tcp, s11Usr, s11Chrome, s11Sock,
  s11Cg("cg-str", 3.65, "Stream · 끝은 프로세스가 결정", "l7"),
  s11Cg("cg-seg", 2.48, "Segment · MSS 1460B", "l4"),
  s11Cg("cg-pkt", 1.38, "Packet · MTU 1500B", "l3"),
  s11Cg("cg-frm", 0.28, "Frame · 1514B (유선)", "l2"),
];

const scene11: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "소켓 스트림",
      body: "브라우저(크롬)가 TCP를 추상화한 파일인 소켓을 연다. 소켓에 오가는 데이터 단위는 가래떡처럼 길게 이어진 스트림(Stream)이며, 끝은 프로세스가 정한다.",
      changed: [["+", "크롬 → 소켓 열기 (Stream)"]],
      focus: ["chrome", "socket", "t-usr"],
      entities: s11Base,
      tiles: [
        { label: "단위", value: "Stream (연속 데이터)", tone: "l7" },
        { label: "끝 결정", value: "유저 모드 프로세스" },
      ],
    },
    {
      title: "세그멘테이션",
      body: "크롬이 소켓에 write()하는 순간 커널의 TCP가 스트림을 MSS(1460B) 단위로 자른다. 이 분해 과정이 세그멘테이션이고, 잘린 조각 하나가 세그먼트다.",
      changed: [["+", "write() → TCP 세그멘테이션 (1460B)"]],
      focus: ["socket", "t-tcp"],
      entities: [
        ...s11Base,
        flow("f-seg", [topOf(s11Chrome, 0.05), topOf(s11Sock, 0.05), [3.15, 1.55, 2.65]], "l4", "write() → 세그먼트 1460B"),
      ],
      tiles: [
        { label: "과정", value: "세그멘테이션 (분해)", tone: "l4" },
        { label: "단위 · 크기", value: "Segment · 1460B" },
      ],
    },
    {
      title: "패킷화",
      body: "세그먼트가 한 층 내려가 IP 계층을 만나면 택배 박스에 쏙 넣어 IP 헤더를 붙인다. 이 단계에서 데이터 단위의 이름이 패킷(Packet, MTU 1500B)으로 바뀐다.",
      changed: [["~", "Segment → Packet (IP 헤더 추가)"]],
      focus: ["t-ip"],
      entities: [
        ...s11Base,
        flow("f-pkt", [[3.15, 1.55, 2.45], [3.15, 1.55, 1.45]], "l3", "패킷 1500B"),
      ],
      tiles: [
        { label: "단위 · 크기", value: "Packet · MTU 1500B", tone: "l3" },
      ],
    },
    {
      title: "프레임화",
      body: "패킷이 드라이버를 거쳐 하드웨어 NIC로 내려가면 트럭에 실어 보내는 프레임(Frame, 1514B)이 된다. 위에서 아래로 내려올수록 단위 이름이 바뀐다.",
      key: "소켓 스트림 → 세그먼트(1460) → 패킷(1500) → 프레임(1514). 내려가며 이름이 바뀐다.",
      changed: [["~", "Packet → Frame (NIC 송출)"]],
      focus: ["t-nic"],
      entities: [
        ...s11Base,
        flow("f-frm", [[3.15, 1.55, 1.25], [3.15, 1.55, 0.3], [6.6, 1.55, 0.3]], "l2", "프레임 1514B 송출"),
      ],
      tiles: [
        { label: "단위 · 크기", value: "Frame · 1514B", tone: "l2" },
        { label: "흐름", value: "Stream → Segment → Packet → Frame" },
      ],
    },
  ],
};

// =========================================================================== 12절: OSI 7 layer 요약표
const s12L2 = box("o-l2", [0, 0, 0.0], [4.6, 3.0, 0.55], "l2", "L1~2 · Ethernet", { footprint: false });
const s12L3 = box("o-l3", [0, 0, 1.1], [4.6, 3.0, 0.55], "l3", "L3 · IP / ICMP", { footprint: false });
const s12L4 = box("o-l4", [0, 0, 2.2], [4.6, 3.0, 0.55], "l4", "L4 · TCP / UDP", { footprint: false });
const s12Bnd = box("o-bnd", [-0.25, -0.2, 2.92], [5.1, 3.4, 0.14], "warn", undefined, { footprint: false });
const s12L7 = box("o-l7", [0, 0, 3.35], [4.6, 3.0, 0.55], "l7", "L5~7 · HTTP / TLS", { footprint: false });
const s12Cg = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.6, 0.3, z], [6.2, -0.7, z], text, tone);
const s12Base: Entity[] = [
  s12L2, s12L3, s12L4, s12Bnd, s12L7,
  s12Cg("cg-7", 3.65, "Application · HTTP/TLS · Stream", "l7"),
  s12Cg("cg-4", 2.48, "Transport · Port · Segment / Datagram", "l4"),
  s12Cg("cg-3", 1.38, "Network · IP 주소 · Packet (1500)", "l3"),
  s12Cg("cg-2", 0.28, "Network Access · MAC · Frame (1514)", "l2"),
];

const scene12: SceneDef = {
  badge: "정리",
  steps: () => [
    {
      title: "연관어 4줄",
      body: "요약표는 계층마다 프로토콜·식별자·데이터 단위를 연관어로 묶어 외운다. L2(MAC·프레임), L3(IP·패킷), L4(포트·세그먼트), L5~7(애플리케이션·스트림)이 바로 나와야 한다.",
      changed: [["+", "계층별 프로토콜 · 식별자 · 데이터 단위"]],
      entities: s12Base,
      tiles: [
        { label: "L2", value: "MAC · Frame", tone: "l2" },
        { label: "L3", value: "IP · Packet", tone: "l3" },
        { label: "L4", value: "Port · Segment", tone: "l4" },
      ],
    },
    {
      title: "DoD 묶기",
      body: "Presentation과 Session(TLS)은 애플리케이션 구현이나 프레임워크(예: 스프링)에 녹아 있다. 그래서 DoD 모델은 위 세 계층(L5~7)을 묶어 Application 하나로 부른다.",
      changed: [["~", "OSI L5~7 → DoD Application"]],
      focus: ["o-l7"],
      entities: s12Base,
      tiles: [
        { label: "OSI L5~7", value: "Session · Presentation · App", tone: "l7" },
        { label: "DoD 모델", value: "Application 하나로 통합" },
      ],
    },
    {
      title: "유저·커널 선",
      body: "표에서 가장 중요한 기준은 가운데 가로선, 즉 유저 모드와 커널 모드의 경계다. 선 위는 우리가 직접 코드를 구현하는 영역이고, 선 아래는 운영체제 수준이다.",
      changed: [["+", "유저 모드 / 커널 모드 경계 강조"]],
      focus: ["o-bnd", "o-l7", "o-l4"],
      entities: [
        ...s12Base,
        tag("bnd-lbl", [2.3, 3.7, 3.05], "유저 모드 / 커널 모드 경계", "warn"),
      ],
      tiles: [
        { label: "경계 위 (유저)", value: "직접 구현 가능", tone: "l7" },
        { label: "경계 아래 (커널)", value: "운영체제 담당", tone: "l3" },
      ],
    },
    {
      title: "커널 튜닝",
      body: "OS 커널 수준(L3~L4)의 로직은 바꿀 수 없지만 TCP 전송 정책 같은 파라미터는 조정할 수 있다. 이것이 커널 파라미터 튜닝이다.",
      key: "계층별 프로토콜·식별자·단위를 연관어로 외우고, 유저/커널 경계에서 할 수 있는 일을 구분한다.",
      changed: [["+", "커널(L3~L4) 파라미터 튜닝 영역"]],
      focus: ["o-l4", "o-l3"],
      entities: [
        ...s12Base,
        tag("tune", [2.3, 3.6, 1.9], "로직 수정 불가 · 파라미터 튜닝", "l4"),
      ],
      tiles: [
        { label: "유저 영역", value: "코드 직접 수정", tone: "l7" },
        { label: "커널 영역", value: "커널 파라미터 튜닝", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 13절: 다시 보는 패킷의 생성과 소멸
type HopId = "h1" | "h2" | "h3" | "h4";
const s13Pc = host("pc", [-2.9, 4.9], "PC (크롬)", { labelPos: "front", sub: "192.168.0.10" });
const s13R1 = router("r1", [-0.3, 4.1], "R1 (GW)", { sub: "PC 게이트웨이" });
const s13R2 = router("r2", [2.0, 2.3], "R2", { sub: "중간 라우터" });
const s13R3 = router("r3", [3.9, 0.1], "R3 (GW)", { sub: "10.10.10.1" });
const s13Srv = server("srv", [5.7, -2.1], "API 서버", { labelPos: "front", sub: "10.10.10.10" });
const s13Links: Entity[] = [
  cable("l-1", baseOf(s13Pc), baseOf(s13R1)),
  cable("l-2", baseOf(s13R1), baseOf(s13R2)),
  cable("l-3", baseOf(s13R2), baseOf(s13R3)),
  cable("l-4", baseOf(s13R3), baseOf(s13Srv)),
];
const s13Nodes: Entity[] = [s13Pc, s13R1, s13R2, s13R3, s13Srv, ...s13Links];

const hdrShelf = (l2Text: string, l2Tone: Tone = "l2", showIp = true, showTcp = true): Entity =>
  shelf(
    "pkt-hdr",
    [0.5, 6.2, 0],
    [
      ...(l2Text ? [{ text: l2Text, tone: l2Tone }] : []),
      ...(showIp ? [{ text: "IP 0.10→10.10", tone: "l3" as Tone }] : []),
      ...(showTcp ? [{ text: "TCP", tone: "l4" as Tone }] : []),
      { text: "1460B", tone: "l7" },
    ],
    { cell: 1.35, label: "유통 중인 프레임 구조" },
  );

const HOPS: Record<HopId, { name: string; mac: string; from: Block; to: Block; focus: string[]; desc: string }> = {
  h1: {
    name: "PC → R1",
    mac: "MAC PC→R1",
    from: s13Pc,
    to: s13R1,
    focus: ["pc", "r1", "pkt-hdr"],
    desc: "PC NIC가 만든 첫 프레임의 목적지 MAC은 서버가 아니라 PC의 게이트웨이 R1이다.",
  },
  h2: {
    name: "구간 A · R1 → R2",
    mac: "MAC R1→R2",
    from: s13R1,
    to: s13R2,
    focus: ["r1", "r2", "pkt-hdr"],
    desc: "R1을 지나 구간 A(독립 LAN)로 나가며 L2 헤더가 R1→R2 MAC으로 새로 바뀐다. IP 주소는 그대로다.",
  },
  h3: {
    name: "구간 B · R2 → R3",
    mac: "MAC R2→R3",
    from: s13R2,
    to: s13R3,
    focus: ["r2", "r3", "pkt-hdr"],
    desc: "R2를 지나 구간 B로 나가며 L2 헤더가 R2→R3 MAC으로 다시 바뀐다. IP 주소는 끝까지 유지된다.",
  },
  h4: {
    name: "구간 C · R3 → 서버",
    mac: "MAC R3→서버",
    from: s13R3,
    to: s13Srv,
    focus: ["r3", "srv", "pkt-hdr"],
    desc: "마지막 게이트웨이 R3가 목적지 MAC을 서버 NIC로 바꿔 구간 C로 보낸다. IP 주소는 처음과 같다.",
  },
};

const scene13: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "hop",
      label: "유통 구간 확인",
      options: [
        { value: "h1", label: "PC → R1" },
        { value: "h2", label: "A · R1 → R2" },
        { value: "h3", label: "B · R2 → R3" },
        { value: "h4", label: "C · R3 → 서버" },
      ],
    },
  ],
  defaults: { hop: "h1" },
  steps: ({ hop }) => {
    const h = HOPS[hop as HopId];
    return [
      {
        title: "소켓 · connect",
        body: "PC(192.168.0.10)의 크롬이 HTTP 스트림 데이터를 준비하고 소켓을 열어 API 서버(10.10.10.10)에 TCP 연결(connect)을 요청한다.",
        changed: [["+", "HTTP 스트림 준비 · 소켓 열기 · connect"]],
        focus: ["pc", "srv"],
        entities: [
          ...s13Nodes,
          {
            kind: "link",
            id: "vc",
            from: [topOf(s13Pc, 0.2)[0], topOf(s13Pc, 0.2)[1], topOf(s13Pc, 0.2)[2] + 1.4],
            to: [topOf(s13Srv, 0.2)[0], topOf(s13Srv, 0.2)[1], topOf(s13Srv, 0.2)[2] + 0.5],
            style: "virtual",
            tone: "l4",
            label: "connect (TCP 연결)",
          },
        ],
        tiles: [
          { label: "출발지 IP", value: "192.168.0.10", tone: "l3" },
          { label: "목적지 IP", value: "10.10.10.10", tone: "l3" },
        ],
      },
      {
        title: "캡슐화 (4~6)",
        body: "TCP가 스트림을 1460B 세그먼트로 자르고, IP가 출발지·목적지 IP 헤더를 붙인다. 이어 NIC가 L2 헤더를 붙이는데, 첫 목적지 MAC은 서버가 아니라 게이트웨이 R1이다.",
        changed: [["+", "세그먼트 → 패킷 → 프레임 (목적 MAC = R1)"]],
        focus: ["pc", "r1", "pkt-hdr"],
        entities: [
          ...s13Nodes,
          hdrShelf("MAC PC→R1", "l2"),
          tag("first-mac", above(s13Pc, 1.0), "첫 목적지 MAC = 게이트웨이 R1", "l2"),
        ],
        tiles: [
          { label: "첫 L2 헤더", value: "PC NIC → R1 MAC", tone: "l2" },
          { label: "IP 헤더", value: "192.168.0.10 → 10.10.10.10", tone: "l3" },
        ],
      },
      {
        title: "게이트웨이 도착",
        body: "완성된 프레임이 랜선과 L2 액세스 스위치를 지나 첫 번째 목적지인 게이트웨이 R1에 도착한다. 프레임은 다음 구간까지만 책임진다.",
        changed: [["+", "PC → R1 프레임 전달"]],
        focus: ["pc", "r1"],
        entities: [
          ...s13Nodes,
          hdrShelf("MAC PC→R1", "l2"),
          flow("f-gw", [topOf(s13Pc, 0.15), topOf(s13R1, 0.2)], "req", "S:PC / D:R1"),
        ],
        tiles: [
          { label: "현재 구간", value: "PC → R1 (LAN)", tone: "l2" },
        ],
      },
      {
        title: "구간별 유통",
        body: `${h.desc} 라우터 사이 구간은 각각 독립된 LAN이므로 L2 헤더(MAC)만 구간마다 바뀌고 IP 주소는 그대로 유지된다(보충: TTL만 1씩 감소).`,
        key: "유통 중 L2 헤더(MAC)는 라우터를 지날 때마다 바뀌고, IP 주소는 끝까지 그대로다.",
        changed: [["~", `구간 ${h.name}: ${h.mac}`], ["~", "IP 주소: 192.168.0.10 → 10.10.10.10 유지"]],
        controls: ["hop"],
        focus: h.focus,
        entities: [
          ...s13Nodes,
          hdrShelf(h.mac, "warn"),
          flow(`hop-${hop}`, [topOf(h.from, 0.2), topOf(h.to, 0.2)], "l2", h.mac),
        ],
        tiles: [
          { label: "선택 구간", value: h.name },
          { label: "L2 헤더 (변경)", value: h.mac, tone: "warn" },
          { label: "IP 주소 (유지)", value: "192.168.0.10 → 10.10.10.10", tone: "l3" },
        ],
      },
      {
        title: "디캡슐화 (9~13)",
        body: "구간 C의 프레임이 서버 NIC에 도착하면 위로 올라가며 드라이버가 L2 헤더를, IP가 IP 헤더를, TCP가 TCP 헤더를 차례로 잘라 1460B 데이터를 추출한다.",
        changed: [["-", "L2 → IP → TCP 헤더 순차 제거"]],
        focus: ["srv", "pkt-hdr"],
        entities: [
          ...s13Nodes,
          hdrShelf("", "l2", false, false),
          flow("f-decap", [topOf(s13R3, 0.2), topOf(s13Srv, 0.15)], "res", "헤더 제거 · 1460B 추출"),
        ],
        tiles: [
          { label: "수신 계층", value: "NIC → 드라이버 → IP → TCP", tone: "res" },
          { label: "추출 데이터", value: "1460B 조각", tone: "l7" },
        ],
      },
      {
        title: "재조립 · 전달",
        body: "보낼 때 소켓 아래에서 분해(세그멘테이션)했으므로 받을 때는 같은 지점에서 재조립(reassembly)해 스트림으로 복원한다. 복원된 HTTP 요청이 소켓을 타고 API 서버 프로세스에 전달된다.",
        changed: [["+", "세그먼트 재조립 → 스트림 복원 → API 서버"]],
        focus: ["srv"],
        entities: [
          ...s13Nodes,
          tag("done-srv", above(s13Srv, 1.0), "스트림 복원 → 스프링 부트 API", "l7"),
        ],
        tiles: [
          { label: "수신 마무리", value: "재조립 → 스트림 복원", tone: "l4" },
          { label: "도착 프로세스", value: "REST API 서버 (L7)", tone: "l7" },
        ],
      },
    ];
  },
};

// =========================================================================== 14절: 질의응답
const s14PcA = host("pc-a", [-2.2, 5.6], "내부 PC A", { labelPos: "front", sub: "192.168.45.10" });
const s14PcB = host("pc-b", [0.8, 6.6], "이웃 PC B", { labelPos: "front", sub: "192.168.45.11" });
const s14Nat2 = router("nat-inner", [0.4, 2.8], "내부 공유기", { sub: "LAN 192.168.45.1" });
const s14Nat1 = router("nat-outer", [3.0, 0.4], "상위 공유기 · NAT", { sub: "공인 1.2.3.4" });
const s14Srv = server("game", [5.8, -2.0], "게임 서버 · ISP", { labelPos: "front" });
const s14Links: Entity[] = [
  cable("a-n2", baseOf(s14PcA), baseOf(s14Nat2)),
  cable("b-n2", baseOf(s14PcB), baseOf(s14Nat2)),
  cable("n2-n1", baseOf(s14Nat2), baseOf(s14Nat1)),
  cable("n1-g", baseOf(s14Nat1), baseOf(s14Srv)),
];
const s14Base: Entity[] = [s14PcA, s14PcB, s14Nat2, s14Nat1, s14Srv, ...s14Links];

const scene14: SceneDef = {
  badge: "문답",
  steps: () => [
    {
      title: "라우팅 테이블",
      body: "라우터는 들어온 패킷의 목적지 IP를 근거로 라우팅 테이블을 조회해 메트릭(비용)이 낮은 인터페이스를 고른다. 선택된 다음 라우터의 MAC(보충: ARP 조회)으로 L2 헤더를 바꾼다.",
      changed: [["+", "목적지 IP → 라우팅 테이블 · 메트릭 조회"]],
      focus: ["nat-outer"],
      entities: [
        ...s14Base,
        shelf(
          "rt-tbl",
          [3.6, 5.2, 0],
          [
            { text: "목적지 IP", tone: "l3" },
            { text: "최저 메트릭", tone: "l4" },
            { text: "다음 MAC", tone: "l2" },
          ],
          { cell: 1.3, label: "라우팅 테이블 조회" },
        ),
        flow("rt-go", [topOf(s14Nat2, 0.2), topOf(s14Nat1, 0.2), topOf(s14Srv, 0.15)], "l3", "목적지 IP로 경로 선택"),
      ],
      tiles: [
        { label: "조회 기준", value: "목적지 IP + 메트릭", tone: "l3" },
        { label: "L2 교체", value: "다음 라우터 MAC (ARP, 보충)", tone: "l2" },
      ],
    },
    {
      title: "이중 공유기·NAT",
      body: "공유기의 WAN 게이트웨이까지 사설 대역(192.168.x.x)이면 공유기 앞에 공유기가 또 있는 이중 사설망이다. 공유기는 나갈 때 출발지 사설 IP를 공인 IP로 바꾸는 NAT를 수행한다.",
      changed: [["+", "이중 사설망 확인"], ["~", "NAT: 사설 IP → 공인 1.2.3.4"]],
      focus: ["nat-inner", "nat-outer"],
      entities: [
        ...s14Base,
        flow("priv", [topOf(s14PcA, 0.15), topOf(s14Nat2, 0.2), topOf(s14Nat1, 0.2)], "l3", "사설 192.168.45.10"),
        flow("pub", [topOf(s14Nat1, 0.2), topOf(s14Srv, 0.15)], "req", "NAT → 공인 1.2.3.4"),
      ],
      tiles: [
        { label: "이중 공유기", value: "WAN도 192.168 대역", tone: "warn" },
        { label: "NAT", value: "사설 IP ↔ 공인 IP 변환", tone: "l3" },
      ],
    },
    {
      title: "IP 차단의 위험",
      body: "공인 IP 하나를 여러 집이 공유하는 환경에서 서버가 공인 IP(1.2.3.4)를 차단하면 같은 망의 무고한 이웃(PC B)까지 접속이 막힌다. 차단은 IP가 아니라 계정 기준으로 해야 한다.",
      key: "NAT 공유 환경에서 IP 차단은 무고한 세그먼트 전체를 막는다. 차단은 계정 기준이 원칙이다.",
      changed: [["+", "공인 IP 1.2.3.4 차단 → PC A · B 모두 단절"]],
      focus: ["pc-a", "pc-b", "game"],
      entities: [
        s14PcA, s14PcB, s14Nat2,
        { ...s14Nat1, emphasis: "alert" },
        { ...s14Srv, emphasis: "alert" },
        ...s14Links,
        flow("ban-a", [topOf(s14PcA, 0.15), topOf(s14Nat2, 0.2), topOf(s14Nat1, 0.2), topOf(s14Srv, 0.15)], "bad", "1.2.3.4 차단", { fail: true }),
        flow("ban-b", [topOf(s14PcB, 0.15), topOf(s14Nat2, 0.2), topOf(s14Nat1, 0.2), topOf(s14Srv, 0.15)], "bad", "이웃까지 차단!", { fail: true }),
        tag("ban-rule", above(s14Srv, 1.0), "원칙: IP 아닌 계정 차단", "bad"),
      ],
      tiles: [
        { label: "IP 차단 결과", value: "세그먼트 전체 피해", tone: "bad" },
        { label: "운영 원칙", value: "계정 기준 차단", tone: "l4" },
      ],
    },
    {
      title: "L3 스위치·중첩",
      body: "라우터와 L3 스위치는 모두 L3(IP)를 보고 인터페이스를 결정해 요즘은 경계가 흐려졌다(보충: L3 스위치는 LAN 고속 라우팅, 라우터는 WAN·NAT 중심). 공유기 수직 중첩은 호스트가 분산돼 한 대에 200대를 묶는 것보다 부담이 적다.",
      changed: [["~", "L3 스위치·라우터 개념 및 계층 부하 분산"]],
      focus: ["nat-inner", "nat-outer"],
      entities: [
        ...s14Base,
        tag("l3sw", above(s14Nat1, 1.1), "L3(IP) 기반 스위칭 · 부하 분산", "l3"),
      ],
      tiles: [
        { label: "L3 스위치 · 라우터", value: "모두 IP 기반 경로 결정", tone: "l3" },
        { label: "공유기 중첩", value: "호스트 분산으로 성능 저하 적음" },
      ],
    },
    {
      title: "동적 IP와 MAC",
      body: "공인 IP가 동적이라도 재접속 시 ISP DHCP에 기존 IP를 다시 요청하므로 가만히 두면 안 바뀔 수 있다. IP를 바꾸려면 할당을 릴리스하고 NIC의 MAC 주소를 바꾼 뒤 재요청해야 한다.",
      changed: [["~", "IP 릴리스 + MAC 변경 → 새 공인 IP 할당"]],
      focus: ["nat-outer", "game"],
      entities: [
        ...s14Base,
        flow("dhcp-new", [topOf(s14Nat1, 0.2), topOf(s14Srv, 0.15)], "warn", "MAC 변경 후 DHCP 재요청"),
        tag("mac-chg", above(s14Nat1, 1.1), "릴리스 + MAC 변경 → 새 IP", "warn"),
      ],
      tiles: [
        { label: "재접속 기본", value: "기존 IP 연장 요청 (유지 가능)" },
        { label: "IP 변경 방법", value: "릴리스 + NIC MAC 변경", tone: "warn" },
      ],
    },
  ],
};

export const packet: LessonScenes = {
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
    "12": scene12,
    "13": scene13,
    "14": scene14,
  },
  fallback: scene13,
};
