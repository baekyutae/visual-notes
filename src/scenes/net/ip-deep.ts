// 9강 IP 헤더, Loopback, East-West — 절마다 장면, 장면마다 단계.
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
  proc,
  router,
  server,
  shelf,
  sock,
  sw,
  tag,
  topOf,
} from "../kit";

// =========================================================================== 1절: 왜 '더 깊은 이해'를 다루나
const fRadix = box("f-radix", [-1.6, 4.4, 0], [1.9, 1.9, 0.85], "l2", "진법 변환", {
  sub: "2진수 · 16진수",
  labelPos: "front",
});
const fBit = box("f-bit", [1.5, 1.3, 0], [1.9, 1.9, 0.85], "l3", "1비트의 의미", {
  sub: "0과 1의 자리값",
  labelPos: "front",
});
const fLogic = box("f-logic", [4.6, -1.8, 0], [1.9, 1.9, 0.85], "l4", "논리회로 연산", {
  sub: "비트 · 논리 연산",
  labelPos: "front",
});
const deepTop = box("deep-top", [1.0, 0.9, 2.35], [2.9, 2.3, 0.95], "l7", "IP 헤더 · 루프백", {
  sub: "깊은 이론 결합",
});
const previewBytes = shelf(
  "preview-hex",
  [0.2, 6.2, 0],
  [
    { text: "08 00", tone: "l2" },
    { text: "45", tone: "l3" },
    { text: "80", tone: "warn" },
    { text: "06", tone: "l4" },
  ],
  { cell: 1.15, label: "프레임 일부" },
);

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "세 가지 전제",
      body: "헤더 분석을 이해하려면 진법 변환(2진수·16진수), 1비트의 의미, 디지털 논리회로 연산이라는 세 가지 기초가 깔려 있어야 한다.",
      changed: [["+", "진법 변환 · 1비트 · 논리회로"]],
      entities: [
        plate("base-pad", [-2.2, -2.4, 0], [9.4, 9.4], "neutral", "기초 전제"),
        fRadix,
        fBit,
        fLogic,
      ],
      tiles: [
        { label: "전제 1", value: "2진수 · 16진수", tone: "l2" },
        { label: "전제 2", value: "1비트의 의미", tone: "l3" },
        { label: "전제 3", value: "논리회로 연산", tone: "l4" },
      ],
    },
    {
      title: "깊은 이론 결합",
      body: "기초 이론을 어느 정도 익힌 뒤 헤더 구조 같은 깊은 이론을 섞어 주면 오히려 전체 그림이 선명해진다.",
      changed: [["+", "Ethernet · IP 헤더 · 루프백 이론"]],
      focus: ["deep-top", "f-radix", "f-bit", "f-logic"],
      entities: [
        plate("base-pad", [-2.2, -2.4, 0], [9.4, 9.4], "neutral", "기초 전제"),
        fRadix,
        fBit,
        fLogic,
        deepTop,
        cable("l-radix", topOf(fRadix, 0), baseOf(deepTop), { style: "dashed", tone: "l2" }),
        cable("l-bit", topOf(fBit, 0), baseOf(deepTop), { style: "dashed", tone: "l3" }),
        cable("l-logic", topOf(fLogic, 0), baseOf(deepTop), { style: "dashed", tone: "l4" }),
        flow("combine", [topOf(fBit, 0.05), baseOf(deepTop)], "l7", "기초 위에 결합"),
      ],
      tiles: [{ label: "학습 전략", value: "기초 암기 + 깊은 이론 결합", tone: "l7" }],
    },
    {
      title: "바이트가 읽힌다",
      body: "세 가지 전제만 갖추면 16진수 바이트 열을 끊어 IPv4·TTL·TCP를 읽어 낼 수 있다. 이번 강에서는 헤더 분석부터 루프백과 East-West 트래픽까지 이어서 본다.",
      key: "진법 변환·1비트·논리연산을 알면 16진수 프레임에서 헤더 정보를 직접 읽어 낼 수 있다.",
      changed: [["+", "16진수 바이트 해석 연결"]],
      focus: ["preview-hex", "deep-top"],
      entities: [
        plate("base-pad", [-2.2, -2.4, 0], [9.4, 9.4], "neutral", "기초 전제"),
        fRadix,
        fBit,
        fLogic,
        deepTop,
        previewBytes,
        flow("decode-preview", [[2.5, 6.7, 0.5], baseOf(deepTop)], "l3", "바이트 → 헤더 해석"),
      ],
      tiles: [
        { label: "08 00", value: "IPv4", tone: "l2" },
        { label: "45 · 80", value: "20B · TTL 128", tone: "l3" },
        { label: "06", value: "TCP", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 2절: 송장과 헤더, 홉마다 바뀌는 L2 헤더
const hPC = host("pc", [-2.4, 5.4], "PC", { sub: "MAC A · IP 1", labelPos: "front" });
const hR1 = router("r1", [0.6, 2.4], "라우터 1", { sub: "MAC B / C" });
const hR2 = router("r2", [3.6, -0.6], "라우터 2", { sub: "MAC D / E" });
const hSrv = server("srv", [6.6, -3.6], "목적지 서버", { sub: "MAC F · IP 2", labelPos: "front" });
const hopCables: Entity[] = [
  cable("c-pc-r1", baseOf(hPC), baseOf(hR1), { label: "LAN 1" }),
  cable("c-r1-r2", baseOf(hR1), baseOf(hR2), { label: "LAN 2" }),
  cable("c-r2-srv", baseOf(hR2), baseOf(hSrv), { label: "LAN 3" }),
];
const frameShelf = (mac: string, ttl: number, macTone: Tone = "l2") =>
  shelf(
    "frame",
    [1.6, 6.6, 0],
    [
      { text: mac, tone: macTone },
      { text: `IP 1→2`, tone: "l3" },
      { text: `TTL ${ttl}`, tone: ttl < 128 ? "warn" : "l3" },
      { text: "TCP", tone: "l4" },
      { text: "데이터", tone: "paper" },
    ],
    { cell: 1.15, label: "전송 프레임" },
  );

const scene2: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "송장과 캡슐화",
      body: "헤더는 택배 박스에 붙은 송장과 같다. L3 IP 패킷(주소·TTL 등)은 LAN 구간을 건널 때 L2 프레임 헤더로 감싸여(캡슐화) 전송된다.",
      changed: [["+", "L2 프레임(MAC) + L3 패킷(IP)"]],
      focus: ["frame", "pc"],
      entities: [hPC, hR1, hR2, hSrv, ...hopCables, frameShelf("A→B", 128)],
      tiles: [
        { label: "L2 헤더", value: "MAC A → B", tone: "l2" },
        { label: "L3 IP 주소", value: "IP 1 → IP 2", tone: "l3" },
      ],
    },
    {
      title: "1홉: PC → R1",
      body: "PC가 첫 LAN 구간의 다음 정류장인 라우터 1의 MAC 주소(B)를 L2 헤더에 적어 보낸다. 라우터에서 라우터로 건너뛰는 한 구간이 홉(hop)이다.",
      changed: [["+", "1홉 이동 (PC → R1)"]],
      focus: ["pc", "r1", "frame"],
      entities: [
        hPC,
        hR1,
        hR2,
        hSrv,
        ...hopCables,
        frameShelf("A→B", 128),
        flow("hop1", [topOf(hPC, 0.15), topOf(hR1, 0.2)], "l2", "MAC A→B · TTL 128"),
      ],
      tiles: [
        { label: "구간", value: "PC → R1 (1홉)" },
        { label: "L2 MAC", value: "A → B", tone: "l2" },
        { label: "IP · TTL", value: "1→2 · 128", tone: "l3" },
      ],
    },
    {
      title: "2홉: L2 교체",
      body: "라우터 1에 도착하면 기존 L2 헤더는 떨어져 나가고, 다음 구간(LAN 2)용 새 L2 헤더(C→D)가 붙는다. IP 주소는 그대로 두고 TTL만 1 줄인다.",
      changed: [["~", "L2 헤더 교체: A→B ⇒ C→D"], ["~", "TTL 128 → 127"]],
      focus: ["r1", "r2", "frame"],
      entities: [
        hPC,
        hR1,
        hR2,
        hSrv,
        ...hopCables,
        frameShelf("C→D", 127, "req"),
        flow("hop2", [topOf(hR1, 0.2), topOf(hR2, 0.2)], "req", "새 L2: C→D · TTL 127"),
        tag("strip1", above(hR1, 0.9), "L2 분리 후 재부착", "warn"),
      ],
      tiles: [
        { label: "구간", value: "R1 → R2 (2홉)" },
        { label: "L2 MAC", value: "C → D (교체됨)", tone: "req" },
        { label: "IP · TTL", value: "1→2 · 127", tone: "l3" },
      ],
    },
    {
      title: "3홉: 끝까지 가는 IP",
      body: "라우터 2에서도 L2 헤더가 E→F로 다시 갈아입고 목적지 서버에 도착한다. 택배가 트럭을 갈아타도 최종 주소 송장은 끝까지 가는 것과 같다.",
      key: "L2 헤더는 홉마다 떨어지고 새로 붙는다. IP 출발·목적지 주소는 끝까지 유지된다(TTL과 Checksum만 갱신).",
      changed: [["~", "L2 헤더 교체: C→D ⇒ E→F"], ["~", "TTL 127 → 126"]],
      focus: ["r2", "srv", "frame"],
      entities: [
        hPC,
        hR1,
        hR2,
        hSrv,
        ...hopCables,
        frameShelf("E→F", 126, "req"),
        flow("hop3", [topOf(hR2, 0.2), topOf(hSrv, 0.15)], "res", "새 L2: E→F · TTL 126"),
        tag("strip2", above(hR2, 0.9), "L2 분리 후 재부착", "warn"),
      ],
      tiles: [
        { label: "구간", value: "R2 → 서버 (3홉)" },
        { label: "L2 MAC", value: "E → F (교체됨)", tone: "req" },
        { label: "IP 주소", value: "IP 1 → IP 2 (불변)", tone: "l3" },
      ],
    },
  ],
};

// =========================================================================== 3절: Ethernet 헤더 14바이트와 next header
const bEth = box("b-eth", [-2.4, 4.6, 0], [1.7, 1.8, 1.1], "l2", "Ethernet", {
  sub: "14 B",
  labelPos: "front",
});
const bIp = box("b-ip", [0.4, 1.8, 0], [1.8, 1.8, 1.1], "l3", "IP 헤더", {
  sub: "20 B",
  labelPos: "front",
});
const bTcp = box("b-tcp", [3.2, -1.0, 0], [1.8, 1.8, 1.1], "l4", "TCP 헤더", {
  sub: "20 B",
  labelPos: "front",
});
const bData = box("b-data", [6.0, -3.8, 0], [2.2, 1.8, 1.1], "l7", "HTTP 데이터", {
  sub: "최대 1460 B",
  labelPos: "front",
});
const ethSubShelf = shelf(
  "eth-sub",
  [-2.6, 7.6, 0],
  [
    { text: "Dst 6B", tone: "l2" },
    { text: "Src 6B", tone: "l2" },
    { text: "Type 2B", tone: "warn" },
  ],
  { cell: 1.35, label: "14B 구성" },
);

const scene3: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "Ethernet 14B",
      body: "Ethernet 헤더는 목적지 MAC 6바이트(48비트), 출발지 MAC 6바이트(48비트), Type 2바이트(16비트)를 더해 14바이트다.",
      changed: [["+", "MAC 6B + MAC 6B + Type 2B = 14B"]],
      focus: ["b-eth", "eth-sub"],
      entities: [
        bEth,
        bIp,
        bTcp,
        bData,
        ethSubShelf,
        callout("co-eth", [-0.7, 4.8, 0.8], [-3.8, 1.8, 2.2], "목적지 6 + 출발지 6 + Type 2 = 14B", "l2"),
      ],
      tiles: [
        { label: "목적지 · 출발지 MAC", value: "6B + 6B", tone: "l2" },
        { label: "Type", value: "2B (16비트)", tone: "warn" },
        { label: "Ethernet 헤더", value: "총 14바이트", tone: "l2" },
      ],
    },
    {
      title: "1514 · MTU · MSS",
      body: "표준 Ethernet 프레임 최대 길이는 헤더 14바이트와 MTU 1500바이트를 더한 1514바이트다(FCS 4B 제외). MTU에서 IP 20B와 TCP 20B를 빼면 최대 데이터 크기 MSS 1460B가 나온다.",
      changed: [["+", "프레임 1514B · MTU 1500B · MSS 1460B"]],
      entities: [
        bEth,
        bIp,
        bTcp,
        bData,
        cable("l-1", baseOf(bEth), baseOf(bIp), { style: "dashed" }),
        cable("l-2", baseOf(bIp), baseOf(bTcp), { style: "dashed" }),
        cable("l-3", baseOf(bTcp), baseOf(bData), { style: "dashed" }),
        callout("co-mtu", topOf(bIp, 0.1), [0.8, -1.6, 2.6], "MTU 1500B = IP 20 + TCP 20 + 데이터 1460", "l3"),
        callout("co-mss", topOf(bData, 0.1), [6.4, -5.2, 2.5], "MSS 1460B (TCP 최대 데이터)", "l7"),
      ],
      tiles: [
        { label: "프레임 (FCS 제외)", value: "1514 B", tone: "l2" },
        { label: "MTU (L3 패킷)", value: "1500 B", tone: "l3" },
        { label: "MSS (L4 페이로드)", value: "1460 B", tone: "l4" },
      ],
    },
    {
      title: "Type 0x0800",
      body: "Ethernet 헤더 끝의 Type 값이 0x0800이면 바로 오른쪽에 오는 다음 헤더(next header)가 IPv4라는 뜻이다.",
      changed: [["+", "Type 0x0800 → IPv4 지정"]],
      focus: ["b-eth", "b-ip"],
      entities: [
        bEth,
        bIp,
        bTcp,
        bData,
        flow("nh-ip", [topOf(bEth, 0.15), topOf(bIp, 0.15)], "l2", "Type = 0x0800 (IPv4)"),
      ],
      tiles: [
        { label: "Type 값", value: "0x0800", tone: "l2" },
        { label: "다음 헤더", value: "IPv4 (L3)", tone: "l3" },
      ],
    },
    {
      title: "위로 해석 올라감",
      body: "IP 헤더의 Protocol 값 6은 다음이 TCP임을 알리고, TCP는 목적지 포트 80 같은 관례로 HTTP(L7)를 연결한다. 수신 측은 L2부터 next header를 따라 위로 해석해 올라간다.",
      key: "Type 0x0800 → IPv4, Protocol 6 → TCP, 포트 80 → HTTP. 헤더마다 다음 형식을 가리킨다.",
      changed: [["+", "Protocol 6 → TCP"], ["+", "포트 80 → HTTP"]],
      focus: ["b-ip", "b-tcp", "b-data"],
      entities: [
        bEth,
        bIp,
        bTcp,
        bData,
        flow("nh-tcp", [topOf(bIp, 0.15), topOf(bTcp, 0.15)], "l3", "Protocol = 6 (TCP)"),
        flow("nh-http", [topOf(bTcp, 0.15), topOf(bData, 0.15)], "l4", "포트 80 (HTTP 관례)"),
      ],
      tiles: [
        { label: "L2 → L3", value: "Type 0x0800", tone: "l2" },
        { label: "L3 → L4", value: "Protocol 6", tone: "l3" },
        { label: "L4 → L7", value: "포트 80 (관례)", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 4절: IP 헤더 형식과 TTL (INTERACTIVE #1)
const ROW_W = 4.6;
const ROW_D = 2.6;
const ROW_H = 0.52;
const ipRow = (id: string, z: number, tone: Tone, sub?: string) =>
  box(id, [0, 0, z], [ROW_W, ROW_D, ROW_H], tone, undefined, { footprint: false, sub });
const ipCall = (id: string, z: number, text: string, tone: Tone) =>
  callout(id, [ROW_W, 0.25, z + ROW_H / 2], [6.2, -0.8, z + ROW_H / 2], text, tone);

const ipStackBase = (highlightCore: boolean): Entity[] => [
  ipRow("row-5", 0, "l3"),
  ipRow("row-4", 1.15, "l3"),
  ipRow("row-3", 2.3, highlightCore ? "warn" : "l3"),
  ipRow("row-2", 3.45, "neutral"),
  ipRow("row-1", 4.6, "paper"),
  ipCall("co-r1", 4.6, "1행: Ver(4) · IHL(5) · ToS · Total Length", "paper"),
  ipCall("co-r2", 3.45, "2행: ID · Flags · Fragment Offset (단편화)", "neutral"),
  ipCall("co-r3", 2.3, "3행: TTL(8b) · Protocol(6=TCP) · Checksum", highlightCore ? "warn" : "l3"),
  ipCall("co-r4", 1.15, "4행: Source IP (출발지 32비트)", "l3"),
  ipCall("co-r5", 0, "5행: Destination IP (목적지 32비트)", "l3"),
];

const tPC = host("ttl-pc", [-3.0, 5.8], "PC", { labelPos: "front" });
const tR1 = router("ttl-r1", [-0.4, 3.2], "R1");
const tR2 = router("ttl-r2", [2.2, 0.6], "R2");
const tR3 = router("ttl-r3", [4.8, -2.0], "R3");
const tDst = server("ttl-dst", [7.4, -4.6], "목적지", { labelPos: "front" });

// 루핑 토폴로지용 추가 라우터 R4 (R2-R3-R4 삼각 고리)
const tR4 = router("ttl-r4", [5.2, 3.0], "R4", { labelPos: "front" });

const scene4: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "라우팅 상태",
      options: [
        { value: "normal", label: "정상 경로 (라우터 3대)" },
        { value: "loop", label: "라우터 루핑 발생" },
      ],
    },
    {
      kind: "range",
      id: "ttl",
      label: "출발 TTL",
      min: 1,
      max: 6,
      step: 1,
      unit: "홉",
    },
  ],
  defaults: { mode: "normal", ttl: 4 },
  steps: ({ mode, ttl }) => {
    const startTtl = Number(ttl);
    const isLoop = mode === "loop";

    const normalCables = [
      cable("tc-0", baseOf(tPC), baseOf(tR1)),
      cable("tc-1", baseOf(tR1), baseOf(tR2)),
      cable("tc-2", baseOf(tR2), baseOf(tR3)),
      cable("tc-3", baseOf(tR3), baseOf(tDst)),
    ];

    // Step 4 interactive calculation
    let step4Entities: Entity[];
    let step4Focus: string[];
    let step4Body: string;
    let step4Changed: Step["changed"];
    let step4Tiles: Step["tiles"];

    if (!isLoop) {
      const routers = [tR1, tR2, tR3];
      const died = startTtl <= 3;
      const dropIdx = startTtl - 1; // 0->R1, 1->R2, 2->R3
      const rBlocks = routers.map((r, i) => {
        if (died && i === dropIdx) {
          return {
            ...r,
            emphasis: "alert" as const,
            meter: { value: 0, max: 6, label: "TTL 0 폐기", tone: "bad" as Tone },
          };
        }
        if (!died || i < dropIdx) {
          const rem = startTtl - (i + 1);
          return {
            ...r,
            meter: { value: rem, max: 6, label: `TTL ${rem}`, tone: (rem <= 1 ? "warn" : "l3") as Tone },
          };
        }
        return r;
      });
      const dstBlock = died
        ? { ...tDst, emphasis: "dim" as const }
        : {
            ...tDst,
            meter: { value: startTtl - 3, max: 6, label: `도착 TTL ${startTtl - 3}`, tone: "l4" as Tone },
          };

      const pathPts: P3[] = [topOf(tPC, 0.15)];
      for (let i = 0; i <= (died ? dropIdx : 2); i++) {
        pathPts.push(topOf(routers[i], 0.2));
      }
      if (!died) pathPts.push(topOf(tDst, 0.15));

      const dropName = died ? `R${dropIdx + 1}` : "없음";
      const pktFlow = died
        ? flow("ttl-exp", pathPts, "bad", `출발 ${startTtl} → ${dropName}에서 TTL 0 폐기`, { fail: true })
        : flow("ttl-exp", pathPts, "res", `출발 ${startTtl} → 도착 (남은 TTL ${startTtl - 3})`);

      step4Entities = [tPC, ...rBlocks, dstBlock, ...normalCables, pktFlow];
      step4Focus = died ? ["ttl-pc", `ttl-r${dropIdx + 1}`] : ["ttl-pc", "ttl-dst"];
      step4Body = died
        ? `출발 TTL이 ${startTtl}이면 ${dropName}을 지날 때 TTL이 0이 되어 그 라우터가 패킷을 폐기한다. 목적지에 닿으려면 라우터 수보다 큰 TTL(4 이상)이 필요하다.`
        : `출발 TTL ${startTtl}로 라우터 3대를 모두 통과해 목적지에 도착했다(남은 TTL ${startTtl - 3}). 출발 TTL을 3 이하로 낮추면 중간에 폐기되는 모습을 볼 수 있다.`;
      step4Changed = died
        ? [["~", `${dropName}: TTL → 0`], ["-", "패킷 폐기 (전송 실패)"]]
        : [["~", `목적지 도착 (남은 TTL ${startTtl - 3})`]];
      step4Tiles = [
        { label: "출발 TTL", value: `${startTtl}`, tone: "l3" },
        { label: "결과", value: died ? `${dropName}에서 폐기` : "목적지 도착", tone: died ? "bad" : "l4" },
        { label: "남은 TTL", value: died ? "0" : `${startTtl - 3}`, tone: died ? "bad" : "l4" },
      ];
    } else {
      const cpuLoad = Math.min(100, 40 + startTtl * 10);
      const loopR2 = {
        ...tR2,
        emphasis: "alert" as const,
        meter: { value: cpuLoad, max: 100, label: `CPU ${cpuLoad}%`, tone: (startTtl >= 4 ? "bad" : "warn") as Tone },
      };
      const loopR3 = {
        ...tR3,
        emphasis: "alert" as const,
        meter: { value: cpuLoad, max: 100, label: `CPU ${cpuLoad}%`, tone: (startTtl >= 4 ? "bad" : "warn") as Tone },
      };
      const loopR4 = {
        ...tR4,
        emphasis: "alert" as const,
        meter: { value: 0, max: 6, label: "TTL 0 폐기", tone: "bad" as Tone },
      };
      step4Entities = [
        tPC,
        tR1,
        loopR2,
        loopR3,
        loopR4,
        { ...tDst, emphasis: "dim" },
        cable("lc-0", baseOf(tPC), baseOf(tR1)),
        cable("lc-1", baseOf(tR1), baseOf(tR2)),
        cable("lc-2", baseOf(tR2), baseOf(tR3), { style: "bad" }),
        cable("lc-3", baseOf(tR3), baseOf(tR4), { style: "bad" }),
        cable("lc-4", baseOf(tR4), baseOf(tR2), { style: "bad" }),
        cable("lc-5", baseOf(tR3), baseOf(tDst), { style: "dashed" }),
        flow(
          "loop-flow",
          [topOf(tR2, 0.2), topOf(tR3, 0.2), topOf(tR4, 0.2), topOf(tR2, 0.2)],
          "bad",
          `루프 순환 (${startTtl}홉 후 TTL 0 폐기)`,
          { fail: true },
        ),
        tag("loop-note", above(tR4, 1.0), "고리에 갇혀도 0이면 소멸", "bad"),
      ];
      step4Focus = ["ttl-r2", "ttl-r3", "ttl-r4"];
      step4Body = `라우터 사이에 고리가 생기면 패킷이 목적지에 가지 못하고 빙글빙글 돈다. 출발 TTL(${startTtl})이 클수록 CPU 부하가 늘지만, 결국 TTL이 0이 되는 순간 라우터가 패킷을 폐기해 장비 다운을 막는다.`;
      step4Changed = [["+", "R2→R3→R4 루핑 발생"], ["-", `${startTtl}홉 후 TTL 0 폐기`]];
      step4Tiles = [
        { label: "출발 TTL", value: `${startTtl} (최대 255)`, tone: "warn" },
        { label: "루프 결과", value: "TTL 0 → 자동 폐기", tone: "bad" },
        { label: "TTL의 목적", value: "무한 순환·CPU 100% 방지", tone: "l3" },
      ];
    }

    return [
      {
        title: "기본 20바이트",
        body: "IPv4 헤더는 한 행 32비트(4바이트)씩 기본 다섯 행, 총 20바이트다. 그래서 헤더 길이를 4바이트 단위로 적는 IHL 값이 보통 5다(Options는 보통 없음).",
        changed: [["+", "4바이트 × 5행 = 20바이트 (IHL 5)"]],
        entities: ipStackBase(false),
        tiles: [
          { label: "한 행 크기", value: "32비트 (4B)" },
          { label: "기본 헤더", value: "20바이트 (5행)", tone: "l3" },
          { label: "IHL 기본값", value: "5", tone: "l3" },
        ],
      },
      {
        title: "핵심 필드",
        body: "가장 중요한 필드는 출발지·목적지 IP 주소 두 개와 수명을 제한하는 TTL(8비트, 최대 255)이다. Protocol(6=TCP)은 다음 계층을 알리고, Header Checksum은 IP 헤더의 오류를 검출한다.",
        changed: [["~", "3행(TTL · Protocol · Checksum) · 4~5행(IP) 강조"]],
        focus: ["row-3", "row-4", "row-5"],
        entities: ipStackBase(true),
        tiles: [
          { label: "TTL", value: "8비트 (최대 255)", tone: "warn" },
          { label: "Protocol", value: "6 = TCP", tone: "l4" },
          { label: "Checksum 범위", value: "IP 헤더만 검사", tone: "l3" },
        ],
      },
      {
        title: "홉마다 TTL −1",
        body: "패킷이 라우터를 하나 통과할 때마다 TTL은 1씩 줄고, 바뀐 헤더에 맞춰 Checksum도 다시 계산된다. Windows 기본값 128로 출발하면 세 홉 뒤 125가 된다.",
        changed: [["~", "128 → 127 → 126 → 125"]],
        entities: [
          tPC,
          { ...tR1, meter: { value: 127, max: 128, label: "127", tone: "l3" } },
          { ...tR2, meter: { value: 126, max: 128, label: "126", tone: "l3" } },
          { ...tR3, meter: { value: 125, max: 128, label: "125", tone: "l3" } },
          tDst,
          ...normalCables,
          flow("ttl-norm", [topOf(tPC, 0.15), topOf(tR1, 0.2), topOf(tR2, 0.2), topOf(tR3, 0.2), topOf(tDst, 0.15)], "l3", "TTL 128 → 125"),
        ],
        tiles: [
          { label: "출발 TTL", value: "128 (Windows 기본)", tone: "l3" },
          { label: "홉당 변화", value: "TTL −1 · Checksum 재계산", tone: "warn" },
        ],
      },
      {
        title: "TTL · 루핑 실험",
        body: step4Body,
        key: "TTL은 홉마다 1씩 줄어 0이 되면 라우터가 버린다. 라우팅 루프에서 패킷이 영원히 돌지 못하게 막는 수명 장치다.",
        changed: step4Changed,
        controls: ["mode", "ttl"],
        focus: step4Focus,
        entities: step4Entities,
        tiles: step4Tiles,
      },
    ];
  },
};

// =========================================================================== 5절: 수작업 패킷 분석
const decoderBox = box("decoder", [6.2, 2.2, 0], [2.2, 2.2, 1.3], "l7", "수작업 해석", {
  sub: "16진수 → 필드",
  labelPos: "front",
});

const hexShelves = (active: "none" | "l2" | "l3-meta" | "l3-ip" | "l4") => {
  const c2: Tone = active === "none" ? "paper" : active === "l2" ? "l2" : "neutral";
  const c3m: Tone = active === "l3-meta" ? "l3" : active === "l3-ip" ? "neutral" : active === "none" ? "paper" : "neutral";
  const c3i: Tone = active === "l3-ip" ? "l3" : active === "l3-meta" ? "neutral" : active === "none" ? "paper" : "neutral";
  const c4: Tone = active === "l4" ? "l4" : active === "none" ? "paper" : "neutral";

  return [
    shelf(
      "sh-l2",
      [-1.4, -0.4, 0],
      [
        { text: "00:04..", tone: c2 },
        { text: "00:d0..", tone: c2 },
        { text: "08 00", tone: active === "l2" ? "warn" : c2 },
      ],
      { cell: 1.2, label: "Ethernet 14B" },
    ),
    shelf(
      "sh-l3",
      [-1.4, 2.1, 0],
      [
        { text: "45", tone: active === "l3-meta" ? "warn" : c3m },
        { text: "00 30", tone: c3m },
        { text: "80", tone: active === "l3-meta" ? "warn" : c3m },
        { text: "06", tone: active === "l3-meta" ? "l4" : c3m },
        { text: "c0.a8", tone: active === "l3-ip" ? "req" : c3i },
        { text: "a1.3a", tone: active === "l3-ip" ? "l3" : c3i },
      ],
      { cell: 1.05, label: "IP 헤더 20B" },
    ),
    shelf(
      "sh-l4",
      [-1.4, 4.6, 0],
      [
        { text: "04 40", tone: c4 },
        { text: "00 50", tone: active === "l4" ? "warn" : c4 },
        { text: "70 02", tone: c4 },
        { text: "05 b4", tone: c4 },
      ],
      { cell: 1.15, label: "TCP 헤더 28B" },
    ),
  ];
};

const scene5: SceneDef = {
  badge: "실험",
  steps: () => [
    {
      title: "62B 비트 스트림",
      body: "16진수 두 자리가 1바이트(8비트)다. 62바이트 로 데이터(비트 스트림)를 맨 앞부터 Ethernet 14B, IP 20B, 나머지 28B로 규칙대로 끊어 읽는다.",
      changed: [["+", "62바이트 원시 16진수 덤프"]],
      entities: [...hexShelves("none"), decoderBox],
      tiles: [
        { label: "전체 크기", value: "62바이트" },
        { label: "16진수 2자리", value: "1바이트 = 8비트" },
      ],
    },
    {
      title: "앞 14B: Ethernet",
      body: "0~5번 바이트가 목적지 MAC, 6~11번이 출발지 MAC이다. 12~13번 바이트가 08 00이므로 바로 뒤 20바이트를 IPv4 헤더로 해석한다.",
      changed: [["+", "08 00 → 다음은 IPv4"]],
      focus: ["sh-l2", "decoder"],
      entities: [
        ...hexShelves("l2"),
        { ...decoderBox, sub: "Type 0x0800 = IPv4" },
        flow("read-l2", [[1.6, 0.2, 0.5], topOf(decoderBox, 0.15)], "l2", "08 00 → IPv4"),
        callout("co-mac", [1.0, -0.4, 0.45], [2.4, -2.6, 1.8], "Dst 00:04:5a.. · Src 00:d0:59..", "l2"),
      ],
      tiles: [
        { label: "구간", value: "0~13번 (14B)", tone: "l2" },
        { label: "Type", value: "0x0800 (IPv4)", tone: "warn" },
      ],
    },
    {
      title: "IP 속성 해석",
      body: "14번 바이트 45는 IPv4(4)와 20바이트 헤더(5×4)를 뜻한다. Total Length 00 30은 48바이트(IP 20 + TCP 28), TTL 80은 128(Windows 추정), Protocol 06은 TCP다.",
      changed: [["+", "45(IPv4·20B) · 00 30(48B)"], ["+", "80(TTL 128) · 06(TCP)"]],
      focus: ["sh-l3", "decoder"],
      entities: [
        ...hexShelves("l3-meta"),
        { ...decoderBox, sub: "48B · TTL 128 · TCP" },
        flow("read-l3m", [[2.2, 2.6, 0.5], topOf(decoderBox, 0.15)], "l3", "80=128 · 06=TCP"),
        callout("co-ttl", [1.2, 2.1, 0.45], [0.4, -1.8, 2.4], "0x80 = 128 → Windows 가능성 높음", "warn"),
      ],
      tiles: [
        { label: "Total Length", value: "0x30 = 48B (20+28)", tone: "l3" },
        { label: "TTL", value: "0x80 = 128 (Windows)", tone: "warn" },
        { label: "Protocol", value: "0x06 = TCP", tone: "l4" },
      ],
    },
    {
      title: "출발·목적지 IP",
      body: "26~29번 바이트 c0 a8 01 b6을 10진수로 바꾸면 192.168.1.182(가정 공유기 사설 IP)가 된다. 30~33번 a1 3a 49 aa는 목적지 161.58.73.170이다.",
      changed: [["+", "c0 a8 01 b6 → 192.168.1.182"], ["+", "a1 3a 49 aa → 161.58.73.170"]],
      focus: ["sh-l3", "decoder"],
      entities: [
        ...hexShelves("l3-ip"),
        { ...decoderBox, sub: "192.168.1.182 → 161.58.." },
        flow("read-ip", [[4.2, 2.6, 0.5], topOf(decoderBox, 0.15)], "req", "c0 a8 01 b6 = 192.168.1.182"),
      ],
      tiles: [
        { label: "출발지 IP", value: "192.168.1.182 (사설)", tone: "req" },
        { label: "목적지 IP", value: "161.58.73.170", tone: "l3" },
      ],
    },
    {
      title: "TCP 28B (보충)",
      body: "남은 28바이트를 TCP 형식으로 끊으면 출발지 포트 1088(04 40), 목적지 포트 80(00 50, HTTP), SYN 플래그(70 02), 옵션 MSS 1460(05 b4)이 드러난다.",
      key: "62B = Ethernet 14B + IP 20B + TCP 28B. Windows PC가 웹 서버 80번에 연결을 거는 SYN 패킷이다.",
      changed: [["+", "포트 80(HTTP) · SYN · MSS 1460"]],
      focus: ["sh-l4", "decoder"],
      entities: [
        ...hexShelves("l4"),
        { ...decoderBox, sub: "HTTP(80) SYN · MSS 1460" },
        flow("read-l4", [[1.6, 5.2, 0.5], topOf(decoderBox, 0.15)], "l4", "00 50=80 · 05 b4=1460"),
      ],
      tiles: [
        { label: "목적지 포트", value: "0x0050 = 80 (HTTP)", tone: "l4" },
        { label: "플래그", value: "SYN (연결 시작)", tone: "req" },
        { label: "MSS 옵션", value: "0x05b4 = 1460 B", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 6절: Wireshark와 VoIP 패킷 (INTERACTIVE #2)
const phoneA = host("phone-a", [-2.2, 5.2], "IP 전화기 A", { sub: "발신 · 음성 패킷화", labelPos: "front" });
const netSw = sw("net-sw", [1.6, 1.8], "네트워크 구간", { sub: "패킷 통과 지점" });
const phoneB = host("phone-b", [5.2, -1.6], "IP 전화기 B", { sub: "수신 · 음성 조립", labelPos: "front" });
const wsBox = box("wireshark", [4.6, 5.2, 0], [1.9, 1.8, 1.15], "l3", "Wireshark", {
  sub: "프로토콜 분석기",
  labelPos: "front",
});
const eaves = attacker("eaves", [4.6, 5.2], "도청자", { labelPos: "front" });
const voiceChunks = shelf(
  "voip-pkts",
  [-2.0, 2.2, 0],
  [
    { text: "음성1", tone: "l7" },
    { text: "음성2", tone: "l7" },
    { text: "음성3", tone: "l7" },
  ],
  { cell: 0.95, label: "VoIP 패킷" },
);
const voipCables = [
  cable("vc-1", baseOf(phoneA), baseOf(netSw)),
  cable("vc-2", baseOf(netSw), baseOf(phoneB)),
];

const scene6: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "enc",
      label: "VoIP 암호화 여부",
      options: [
        { value: "plain", label: "평문 (암호화 없음)" },
        { value: "encrypted", label: "암호화 적용" },
      ],
    },
  ],
  defaults: { enc: "plain" },
  steps: ({ enc }) => {
    const encrypted = enc === "encrypted";
    return [
      {
        title: "Wireshark 자동 해석",
        body: "실무에서는 수작업 대신 Wireshark 같은 프로토콜 분석기가 62바이트를 자동 해석해 준다. MAC 앞부분으로 제조사를, TTL 128로 Windows OS까지 추정한다.",
        changed: [["+", "Wireshark 자동 분석"]],
        focus: ["wireshark", "net-sw"],
        entities: [
          phoneA,
          netSw,
          phoneB,
          wsBox,
          ...voipCables,
          cable("vc-ws", baseOf(netSw), baseOf(wsBox), { style: "dashed", tone: "l3" }),
          flow("cap-ws", [topOf(netSw, 0.15), topOf(wsBox, 0.15)], "l3", "헤더 자동 해석"),
          tag("ws-info", above(wsBox, 0.9), "제조사 ID · TTL 128 · TCP", "l3"),
        ],
        tiles: [
          { label: "자동 분석", value: "Ethernet · IP · TCP", tone: "l3" },
          { label: "추가 정보", value: "MAC 제조사 · OS(TTL)", tone: "l4" },
        ],
      },
      {
        title: "VoIP 음성 패킷화",
        body: "IP 전화(VoIP)는 아날로그 통화 음성을 패킷으로 잘라 IP 망으로 보내고, 받는 쪽이 패킷을 다시 조립해 스피커로 재생한다.",
        changed: [["+", "음성 → IP 패킷 분할 전송"]],
        focus: ["phone-a", "voip-pkts", "phone-b"],
        entities: [
          phoneA,
          netSw,
          phoneB,
          voiceChunks,
          ...voipCables,
          flow("voip-go", [topOf(phoneA, 0.15), topOf(netSw, 0.2), topOf(phoneB, 0.15)], "l7", "음성 패킷 1 · 2 · 3"),
        ],
        tiles: [
          { label: "전송 방식", value: "음성 분할 → IP 패킷", tone: "l7" },
          { label: "수신 동작", value: "패킷 조립 → 음성 복원", tone: "res" },
        ],
      },
      {
        title: "도청 vs 암호화",
        body: encrypted
          ? "음성 패킷을 암호화하면 중간에서 트래픽을 수집해도 알 수 없는 비트열일 뿐 통화 음성을 복원할 수 없다."
          : "암호화되지 않은 VoIP 패킷을 중간에서 수집해 조립하면 통화 음성이 그대로 복원된다. 무단 감청은 불법(통신비밀보호법 위반)이며, 콜센터는 합법적 녹취에 이 구조를 쓴다.",
        key: "암호화 없는 VoIP 패킷은 수집·조립만으로 음성이 복원된다.",
        changed: encrypted
          ? [["+", "암호화 적용"], ["-", "음성 복원 차단"]]
          : [["+", "평문 음성 패킷 복제"], ["~", "통화 음성 그대로 복원"]],
        controls: ["enc"],
        focus: encrypted ? ["phone-a", "phone-b", "eaves"] : ["eaves", "net-sw"],
        entities: [
          phoneA,
          netSw,
          phoneB,
          eaves,
          ...voipCables,
          cable("vc-tap", baseOf(netSw), baseOf(eaves), { style: encrypted ? "dashed" : "bad" }),
          flow(
            "voip-main",
            [topOf(phoneA, 0.15), topOf(netSw, 0.2), topOf(phoneB, 0.15)],
            encrypted ? "l4" : "l7",
            encrypted ? "암호화 음성 패킷" : "평문 음성 패킷",
          ),
          flow(
            "voip-tap",
            [topOf(netSw, 0.2), topOf(eaves, 0.15)],
            encrypted ? "neutral" : "bad",
            encrypted ? "복호화 불가" : "패킷 수집 · 조립",
            { fail: encrypted },
          ),
          tag("eaves-res", above(eaves, 0.9), encrypted ? "해독 불가 (안전)" : "통화 음성 복원됨!", encrypted ? "l4" : "bad"),
        ],
        tiles: [
          { label: "암호화", value: encrypted ? "적용됨" : "없음 (평문)", tone: encrypted ? "l4" : "bad" },
          { label: "도청 결과", value: encrypted ? "복원 실패" : "음성 그대로 복원", tone: encrypted ? "l4" : "bad" },
        ],
      },
      {
        title: "위조 발신 위협",
        body: "반대로 발신 정보를 위조한 패킷을 만들어 남의 전화기인 척 국제전화를 거는 공격도 가능했다. 패킷 분석은 성능뿐 아니라 보안 점검의 출발점이다.",
        changed: [["+", "위조 발신 패킷 주입"]],
        focus: ["eaves", "phone-b"],
        entities: [
          { ...phoneA, emphasis: "dim" },
          netSw,
          { ...phoneB, label: "국제전화 게이트웨이", sub: "요금 폭탄 피해" },
          { ...eaves, label: "공격자 (위조 발신)" },
          ...voipCables,
          cable("vc-atk", baseOf(eaves), baseOf(netSw), { style: "bad" }),
          flow("spoof-call", [topOf(eaves, 0.15), topOf(netSw, 0.2), topOf(phoneB, 0.15)], "bad", "남의 전화기 사칭 발신"),
        ],
        tiles: [
          { label: "공격 방식", value: "발신 패킷 위조", tone: "bad" },
          { label: "피해 사례", value: "24시간 무단 국제전화", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절: 루프백 주소 127.0.0.1 (INTERACTIVE #3)
const LO_W = 6.6;
const LO_D = 3.0;
const loDrv = box("lo-drv", [0, 0, 1.15], [LO_W, LO_D, 0.35], "neutral", undefined, { footprint: false });
const loIp = box("lo-ip", [0, 0, 2.25], [LO_W, LO_D, 0.42], "l3", undefined, { footprint: false });
const loTcp = box("lo-tcp", [0, 0, 3.35], [LO_W, LO_D, 0.42], "l4", undefined, { footprint: false });
const loUsr = box("lo-usr", [0, 0, 4.45], [LO_W, LO_D, 0.28], "l7", undefined, { footprint: false });
const loChrome = proc("lo-chrome", [0.4, 0.95, 4.73], "Chrome", { sub: "클라이언트" });
const loSock = sock("lo-sock", [2.75, 1.0, 4.73], "소켓 :3000", { sub: "bind · LISTEN" });
const loNode = proc("lo-node", [5.0, 0.95, 4.73], "Node.js", { sub: "로컬 서버", tone: "l4" });
const loCloud = cloud("lo-net", [-4.6, 4.6, 0], "외부 인터넷", { sub: "스위치 → 네이버", labelPos: "front" });

const loNic = (active: boolean) =>
  box("lo-nic", [0.4, 0.6, 0], [2.4, 1.8, 0.55], active ? "req" : "l2", "NIC", {
    icon: "nic",
    labelPos: "front",
    meter: {
      value: active ? 80 : 0,
      max: 100,
      label: active ? "송출 중" : "트래픽 0",
      tone: active ? "req" : "l4",
    },
  });

const loLegends: Entity[] = [
  callout("lg-u", [LO_W, 0.2, 4.6], [8.0, -0.8, 4.6], "유저 모드 (Chrome · Node.js · Spring)", "l7"),
  callout("lg-t", [LO_W, 0.2, 3.55], [8.0, -0.8, 3.55], "커널 · TCP (L4)", "l4"),
  callout("lg-i", [LO_W, 0.2, 2.45], [8.0, -0.8, 2.45], "커널 · IP (127.0.0.1 유턴 판단)", "l3"),
  callout("lg-d", [LO_W, 0.2, 1.32], [8.0, -0.8, 1.32], "커널 · Driver", "neutral"),
  callout("lg-n", [2.8, 0.8, 0.28], [8.0, -0.8, 0.28], "하드웨어 · NIC", "l2"),
];

const loStack = (nicActive: boolean): Entity[] => [
  loNic(nicActive),
  loDrv,
  loIp,
  loTcp,
  loUsr,
  loChrome,
  loSock,
  loNode,
  loCloud,
  cable("nic-net", baseOf(loNic(nicActive)), baseOf(loCloud), { style: nicActive ? "cable" : "dashed" }),
  ...loLegends,
];

const loUturnFlow = flow(
  "lo-uturn",
  [
    topOf(loChrome, 0.05),
    [0.95, 1.5, 3.55],
    [0.95, 1.5, 2.45],
    [3.25, 1.5, 2.45],
    [3.25, 1.5, 3.55],
    topOf(loSock, 0.05),
    topOf(loNode, 0.05),
  ],
  "res",
  "127.0.0.1 → IP에서 유턴",
);

const loExtFlow = flow(
  "lo-ext",
  [
    topOf(loChrome, 0.05),
    [0.95, 1.5, 3.55],
    [0.95, 1.5, 2.45],
    [0.95, 1.5, 1.32],
    [1.6, 1.5, 0.55],
    topOf(loCloud, 0.2),
  ],
  "req",
  "외부 IP → Driver · NIC 통과",
);

const scene7: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "dest",
      label: "접속할 목적지",
      options: [
        { value: "loopback", label: "localhost:3000 (127.0.0.1)" },
        { value: "external", label: "외부 주소 (네이버)" },
      ],
    },
  ],
  defaults: { dest: "loopback" },
  steps: ({ dest }) => {
    const isExt = dest === "external";
    return [
      {
        title: "로컬 서버 · LISTEN",
        body: "로컬 개발 환경의 Node.js(:3000)나 Spring Boot(:8080)는 소켓(파일)에 IP와 포트를 묶고(bind) 접속 대기(LISTEN) 상태로 기다린다.",
        changed: [["+", "프로세스 · 소켓(bind · LISTEN)"]],
        focus: ["lo-chrome", "lo-sock", "lo-node"],
        entities: loStack(false),
        tiles: [
          { label: "루프백 대역", value: "127.0.0.0/8 (0111 1111)", tone: "l3" },
          { label: "대표 주소", value: "127.0.0.1 (localhost)", tone: "l4" },
        ],
      },
      {
        title: "IP 계층에서 유턴",
        body: "Chrome이 localhost:3000으로 요청을 보내면 IP 계층이 목적지 127.0.0.1(자기 자신)을 확인하고 아래로 내려보내지 않는다. 곧바로 유턴해 위로 올려 Node.js 소켓에 전달한다.",
        changed: [["+", "IP 계층 유턴 → Node.js"], ["~", "NIC 트래픽: 0"]],
        focus: ["lo-chrome", "lo-ip", "lo-sock", "lo-node"],
        entities: [...loStack(false), loUturnFlow],
        tiles: [
          { label: "유턴 지점", value: "커널 IP 계층 (L3)", tone: "l3" },
          { label: "NIC 트래픽", value: "0 (신호 송출 없음)", tone: "l4" },
        ],
      },
      {
        title: "외부 목적지 비교",
        body: "반면 네이버 같은 외부 IP로 접속하면 요청이 IP 아래 Driver와 하드웨어 NIC까지 내려가 전기 신호로 스위치와 인터넷으로 나간다.",
        changed: [["+", "Driver → NIC → 외부 인터넷"]],
        focus: ["lo-chrome", "lo-nic", "lo-net"],
        entities: [...loStack(true), loExtFlow],
        tiles: [
          { label: "경로", value: "TCP → IP → Driver → NIC", tone: "req" },
          { label: "NIC 트래픽", value: "실제 네트워크 송출", tone: "req" },
        ],
      },
      {
        title: "목적지 바꿔 보기",
        body: isExt
          ? "외부 주소를 선택했다. 패킷이 Driver와 NIC를 거쳐 실제 케이블로 나간다. 루프백으로 바꾸면 NIC 게이지가 0으로 떨어지는 차이를 볼 수 있다."
          : "localhost:3000(127.0.0.1)을 선택했다. IP 계층에서 되돌아오므로 NIC와 외부 망에는 실제 트래픽이 전혀 생기지 않는다.",
        key: "127.0.0.0/8 루프백 통신은 IP 계층에서 유턴하므로 NIC로 트래픽이 나가지 않는다.",
        changed: isExt
          ? [["~", "목적지: 외부 IP"], ["+", "NIC 송출 활성"]]
          : [["~", "목적지: 127.0.0.1"], ["-", "NIC 경유 생략"]],
        controls: ["dest"],
        focus: isExt ? ["lo-chrome", "lo-nic", "lo-net"] : ["lo-chrome", "lo-ip", "lo-sock", "lo-node"],
        entities: [...loStack(isExt), isExt ? loExtFlow : loUturnFlow],
        tiles: [
          { label: "목적지", value: isExt ? "외부 서버" : "127.0.0.1:3000", tone: isExt ? "req" : "l3" },
          { label: "NIC 경유", value: isExt ? "예 (전기 신호)" : "아니오 (트래픽 0)", tone: isExt ? "req" : "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절: IPC와 루프백의 속도 (INTERACTIVE #4)
const ipcPlate = plate("ipc-host", [-0.6, 0.8, 0], [6.8, 4.0], "neutral", "호스트 A (한 대의 PC)");
const ipcPa = proc("ipc-a", [0.4, 2.2, 0], "프로세스 A", { sub: "전용 메모리", footprint: true });
const ipcPb = proc("ipc-b", [4.4, 2.2, 0], "프로세스 B", { sub: "전용 메모리", footprint: true, tone: "l4" });
const ipcShm = box("ipc-shm", [2.3, 2.3, 0], [1.3, 1.3, 0.5], "l3", "커널 · 공유 메모리", {
  labelPos: "front",
});

// 원격 호출 경로 (호스트 A → L2 → 라우터 → L2 → 호스트 B)
const rHostA = host("r-ha", [-3.2, 6.0], "호스트 A", { sub: "Chrome", labelPos: "front" });
const rSw1 = sw("r-sw1", [-0.5, 3.3], "L2 액세스");
const rRtr = router("r-rtr", [2.2, 0.6], "라우터");
const rSw2 = sw("r-sw2", [4.8, -2.0], "L2 스위치");
const rHostB = server("r-hb", [7.4, -4.6], "호스트 B", {
  sub: "API 서버",
  labelPos: "front",
  meter: { value: 5, max: 5, label: "장비 3대 경유", tone: "warn" },
});

const scene8: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "path",
      label: "API 서버 위치",
      options: [
        { value: "remote", label: "다른 호스트 (LAN · 스위치)" },
        { value: "loopback", label: "같은 호스트 (루프백)" },
      ],
    },
  ],
  defaults: { path: "loopback" },
  steps: ({ path }) => {
    const isRemote = path === "remote";
    return [
      {
        title: "메모리 독립성",
        body: "운영체제 커널은 프로세스마다 전용 메모리 공간을 분리한다. 프로세스 A가 잘못되어 죽어도 B를 끌고 들어가지 않지만, 대신 서로의 메모리를 직접 볼 수 없다.",
        changed: [["+", "프로세스별 메모리 격리"]],
        entities: [
          ipcPlate,
          ipcPa,
          ipcPb,
          cable("wall", [2.9, 1.0, 0.1], [2.9, 4.6, 0.1], { style: "bad", label: "메모리 격리" }),
        ],
        tiles: [
          { label: "안정성", value: "한쪽 오류 격리", tone: "l4" },
          { label: "제약", value: "직접 메모리 접근 불가", tone: "warn" },
        ],
      },
      {
        title: "IPC · 복사·붙여넣기",
        body: "한 컴퓨터 안의 유저 모드 프로세스끼리 데이터를 주고받는 것이 IPC(프로세스 간 통신)다. Ctrl+C · Ctrl+V 복붙이 대표적이고, 빠른 기법으로 공유 메모리가 있다.",
        changed: [["+", "프로세스 A → B 데이터 전달 (IPC)"]],
        focus: ["ipc-a", "ipc-shm", "ipc-b"],
        entities: [
          ipcPlate,
          { ...ipcPa, sub: "Ctrl+C" },
          { ...ipcPb, sub: "Ctrl+V" },
          ipcShm,
          flow("ipc-copy", [topOf(ipcPa, 0.1), topOf(ipcShm, 0.15), topOf(ipcPb, 0.1)], "l7", "IPC (메모리 복사)"),
        ],
        tiles: [
          { label: "대표 예시", value: "복사 · 붙여넣기", tone: "l7" },
          { label: "빠른 기법", value: "공유 메모리 (Shared Mem)", tone: "l4" },
        ],
      },
      {
        title: "루프백 vs LAN 속도",
        body: isRemote
          ? "다른 호스트의 API 서버를 호출하면 같은 LAN 안이라도 NIC가 전기 신호를 보내고 여러 스위치와 라우터가 프레임을 받아 다시 보내야 한다."
          : "같은 API 서버를 호스트 A 안에서 루프백(127.0.0.1)으로 호출하면 물리 스위치를 하나도 거치지 않아 거의 IPC급으로 압도적으로 빠르다.",
        key: "루프백 통신은 물리 네트워크 장비를 쓰지 않으므로 같은 LAN 통신보다도 압도적으로 빠르다.",
        changed: isRemote
          ? [["~", "경로: NIC → 스위치 → 라우터 → 스위치"]]
          : [["~", "경로: 커널 IP 유턴 (스위치 0대)"]],
        controls: ["path"],
        focus: isRemote ? ["r-ha", "r-sw1", "r-rtr", "r-sw2", "r-hb"] : ["ipc-a", "ipc-b"],
        entities: isRemote
          ? [
              rHostA,
              rSw1,
              rRtr,
              rSw2,
              rHostB,
              cable("rc-1", baseOf(rHostA), baseOf(rSw1)),
              cable("rc-2", baseOf(rSw1), baseOf(rRtr)),
              cable("rc-3", baseOf(rRtr), baseOf(rSw2)),
              cable("rc-4", baseOf(rSw2), baseOf(rHostB)),
              flow(
                "lan-go",
                [topOf(rHostA, 0.15), topOf(rSw1, 0.2), topOf(rRtr, 0.2), topOf(rSw2, 0.2), topOf(rHostB, 0.15)],
                "req",
                "물리 NIC · 스위치 · 라우터 통과",
              ),
            ]
          : [
              plate("ipc-host", [-0.6, 0.8, 0], [6.8, 4.0], "l3", "호스트 A (루프백 통신)"),
              { ...ipcPa, label: "Chrome", sub: "클라이언트" },
              {
                ...ipcPb,
                label: "API 서버",
                sub: "127.0.0.1:8080",
                meter: { value: 1, max: 5, label: "IPC급 속도", tone: "l4" },
              },
              flow(
                "lo-fast",
                [topOf(ipcPa, 0.1), [2.9, 3.8, 0.6], topOf(ipcPb, 0.1)],
                "res",
                "커널 IP 유턴 · 스위치 0대",
              ),
            ],
        tiles: [
          { label: "경유 장비", value: isRemote ? "스위치 · 라우터 다수" : "물리 장비 0대", tone: isRemote ? "warn" : "l4" },
          { label: "상대 속도", value: isRemote ? "물리 망 지연 발생" : "IPC급 (압도적 빠름)", tone: isRemote ? "warn" : "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절: 컨테이너와 East-West 트래픽 (INTERACTIVE #5)
const ewUser = host("ew-user", [-3.4, 5.2], "외부 사용자", { labelPos: "front" });
const ewPlate = plate("ew-hw", [0.2, -2.6, 0], [6.0, 7.6], "l3", "물리 서버 1대 (Docker)");
const ewFront = server("ew-f", [0.8, 2.8], "프론트 (F)", { tone: "l7", size: [1.6, 1.6, 1.5], labelPos: "front" });
const ewBack = server("ew-b", [2.6, 0.2], "백엔드 (B)", { tone: "l4", size: [1.6, 1.6, 1.7], labelPos: "front" });
const ewDb = db("ew-db", [4.2, -2.2], "DB", { size: [1.6, 1.6, 1.6], labelPos: "front" });
const ewSw = sw("ew-sw", [4.4, 3.4], "L2 액세스 스위치", { sub: "물리 장비" });

const scene9: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "arch",
      label: "서버 배치 방식",
      options: [
        { value: "container", label: "컨테이너 (한 물리 서버 안)" },
        { value: "onprem", label: "온프레미스 (물리 분리)" },
      ],
    },
  ],
  defaults: { arch: "container" },
  steps: ({ arch }) => {
    const isCont = arch === "container";
    return [
      {
        title: "North-South · East-West",
        body: "외부 사용자와 서비스 사이의 트래픽을 North-South, 프론트·백엔드·DB처럼 서버끼리 주고받는 내부 트래픽을 East-West 트래픽이라 부른다.",
        changed: [["+", "North-South(외부↔서비스)"], ["+", "East-West(서버↔서버)"]],
        entities: [
          ewUser,
          ewPlate,
          ewFront,
          ewBack,
          ewDb,
          cable("ew-u-f", baseOf(ewUser), baseOf(ewFront)),
          cable("ew-f-b", baseOf(ewFront), baseOf(ewBack), { style: "virtual", tone: "l4" }),
          cable("ew-b-d", baseOf(ewBack), baseOf(ewDb), { style: "virtual", tone: "l4" }),
          flow("ns-flow", [topOf(ewUser, 0.15), topOf(ewFront, 0.15)], "req", "North-South"),
          flow("ew-flow", [topOf(ewFront, 0.15), topOf(ewBack, 0.15), topOf(ewDb, 0.15)], "res", "East-West"),
        ],
        tiles: [
          { label: "North-South", value: "사용자 ↔ 서비스", tone: "req" },
          { label: "East-West", value: "서버 ↔ 서버 (내부)", tone: "res" },
        ],
      },
      {
        title: "온프레미스 L2 장애",
        body: "서버를 물리적으로 분리한 온프레미스에서는 사이의 L2 액세스 스위치 하나만 다운돼도 백엔드와 DB가 끊겨 서비스가 멈춘다. 전력과 장비 관리 부담도 크다.",
        changed: [["+", "물리 L2 스위치 다운"], ["-", "백엔드 ↔ DB 통신 단절"]],
        focus: ["ew-sw", "ew-b", "ew-db"],
        entities: [
          ewUser,
          ewFront,
          ewBack,
          ewDb,
          { ...ewSw, emphasis: "alert", sub: "스위치 다운!" },
          cable("op-uf", baseOf(ewUser), baseOf(ewFront)),
          cable("op-fs", baseOf(ewFront), baseOf(ewSw), { style: "bad" }),
          cable("op-bs", baseOf(ewBack), baseOf(ewSw), { style: "bad" }),
          cable("op-ds", baseOf(ewDb), baseOf(ewSw), { style: "bad" }),
          flow("sw-drop", [topOf(ewBack, 0.15), topOf(ewSw, 0.2)], "bad", "L2 다운 → 서비스 중단", { fail: true }),
        ],
        tiles: [
          { label: "장애 지점", value: "L2 액세스 스위치", tone: "bad" },
          { label: "운영 부담", value: "전력 · 케이블 · 장비 관리", tone: "warn" },
        ],
      },
      {
        title: "배치 방식 비교",
        body: isCont
          ? "프론트·백엔드·DB를 도커 컨테이너로 한 하드웨어 안에 묶으면 East-West 트래픽이 물리 NIC·스위치를 거치지 않아 빠르고 관리가 단순해진다(커널 가상 네트워크 veth·브리지는 거친다)."
          : "물리 서버로 분리하면 서버끼리 통신할 때마다 물리 NIC와 L2 스위치를 지나야 한다. 참고로 클라우드에서도 서로 다른 물리 호스트에 놓이면 실제 물리 망을 지난다.",
        key: "East-West 트래픽을 한 하드웨어 안 컨테이너로 가두면 물리 스위치를 거치지 않아 빠르고 운영이 쉬워진다.",
        changed: isCont
          ? [["~", "단일 HW 안 Docker 컨테이너"], ["-", "물리 L2 스위치 제거"]]
          : [["~", "물리 서버 분리 + L2 스위치 경유"]],
        controls: ["arch"],
        focus: isCont ? ["ew-f", "ew-b", "ew-db"] : ["ew-sw", "ew-f", "ew-b", "ew-db"],
        entities: isCont
          ? [
              ewUser,
              ewPlate,
              ewFront,
              ewBack,
              { ...ewDb, meter: { value: 1, max: 5, label: "물리 홉 0", tone: "l4" } },
              cable("c-uf", baseOf(ewUser), baseOf(ewFront)),
              cable("c-fb", baseOf(ewFront), baseOf(ewBack), { style: "virtual", tone: "l4" }),
              cable("c-bd", baseOf(ewBack), baseOf(ewDb), { style: "virtual", tone: "l4" }),
              flow("c-ns", [topOf(ewUser, 0.15), topOf(ewFront, 0.15)], "req", "North-South"),
              flow("c-ew", [topOf(ewFront, 0.15), topOf(ewBack, 0.15), topOf(ewDb, 0.15)], "res", "가상 망 (veth · docker0)"),
            ]
          : [
              ewUser,
              ewFront,
              ewBack,
              { ...ewDb, meter: { value: 4, max: 5, label: "물리 L2 경유", tone: "warn" } },
              ewSw,
              cable("o-uf", baseOf(ewUser), baseOf(ewFront)),
              cable("o-fs", baseOf(ewFront), baseOf(ewSw)),
              cable("o-bs", baseOf(ewBack), baseOf(ewSw)),
              cable("o-ds", baseOf(ewDb), baseOf(ewSw)),
              flow("o-ns", [topOf(ewUser, 0.15), topOf(ewFront, 0.15)], "req", "North-South"),
              flow("o-ew", [topOf(ewBack, 0.15), topOf(ewSw, 0.2), topOf(ewDb, 0.15)], "warn", "물리 NIC · L2 스위치 경유"),
            ],
        tiles: [
          { label: "East-West 경로", value: isCont ? "커널 가상 망 (물리 L2 없음)" : "물리 NIC · L2 스위치", tone: isCont ? "l4" : "warn" },
          { label: "장점 · 유의", value: isCont ? "빠름 · 다른 HW 간은 물리 망" : "L2 장애 · 전력 부담", tone: isCont ? "l3" : "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const qaUser = host("qa-user", [-3.0, 5.4], "사용자", { labelPos: "front" });
const qaFe = server("qa-fe", [-0.2, 2.6], "프론트", { tone: "l7", size: [1.6, 1.6, 1.5], labelPos: "front" });
const qaApi = server("qa-api", [2.6, -0.2], "API 서버", { tone: "l3", size: [1.6, 1.6, 1.8], labelPos: "front" });
const qaDbHot = db("qa-db", [5.6, -3.0], "Primary DB", {
  sub: "RAM · SSD 핵심",
  labelPos: "front",
  emphasis: "alert",
  meter: { value: 92, max: 100, label: "부하 92%", tone: "bad" },
});
const qaDbCool = db("qa-db", [5.6, -3.0], "Primary DB", {
  sub: "쓰기 집중",
  labelPos: "front",
  meter: { value: 35, max: 100, label: "부하 35%", tone: "l4" },
});
const qaRedis = box("qa-redis", [2.8, 3.2, 0], [1.6, 1.6, 1.1], "l4", "Redis 캐시", {
  sub: "자주 쓰는 데이터",
  labelPos: "front",
});
const qaRep = db("qa-rep", [6.2, 0.4], "Read Replica", {
  tone: "l3",
  sub: "읽기 전용 분리",
  labelPos: "front",
});

// MSA 전환 단계용 배역
const msaA = server("msa-a", [-1.6, 4.4], "서비스 A", { tone: "l3", size: [1.6, 1.6, 1.8], labelPos: "front" });
const msaB = server("msa-b", [1.6, 1.2], "서비스 B", { tone: "l3", size: [1.6, 1.6, 1.8], labelPos: "front" });
const msaSess = box("msa-sess", [4.6, 2.4, 0], [1.8, 1.8, 1.1], "l4", "세션 스토어", {
  sub: "분산 세션 (Redis)",
  labelPos: "front",
});
const msaDb = db("msa-db", [5.0, -2.0], "기존 DB", {
  sub: "DB 프로시저 내장",
  labelPos: "front",
});

const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => [
    {
      title: "스펙 기준: TPS",
      body: "인프라 스펙은 사용자 수와 기능에서 나오는 TPS(초당 트랜잭션 수), 즉 최종적으로 DB 부하가 얼마인지로 정한다. DB는 RAM과 SSD(디스크 I/O)가 핵심이며 가장 먼저 병목이 된다.",
      changed: [["+", "사용자 → 프론트 → API → DB 병목"]],
      focus: ["qa-db"],
      entities: [
        qaUser,
        qaFe,
        qaApi,
        qaDbHot,
        cable("q-1", baseOf(qaUser), baseOf(qaFe)),
        cable("q-2", baseOf(qaFe), baseOf(qaApi)),
        cable("q-3", baseOf(qaApi), baseOf(qaDbHot), { style: "bad" }),
        flow("q-tps", [topOf(qaUser, 0.15), topOf(qaFe, 0.15), topOf(qaApi, 0.15), topOf(qaDbHot, 0.15)], "bad", "TPS 집중 → DB 병목"),
      ],
      tiles: [
        { label: "핵심 숫자", value: "사용자 수 · TPS", tone: "req" },
        { label: "DB 핵심 자원", value: "RAM 용량 · SSD I/O", tone: "bad" },
      ],
    },
    {
      title: "DB 부하 완화",
      body: "읽기 요청이 훨씬 많으므로 Read Replica로 읽기를 분리하고, 자주 쓰는 데이터는 Redis 캐시로 뺀다. 인덱스·파티셔닝·샤딩도 쓰지만 잘못 설계하면 테이블 락이 걸릴 수 있다.",
      changed: [["+", "Read Replica (읽기 분리)"], ["+", "Redis 인메모리 캐시"], ["~", "Primary DB 부하 92% → 35%"]],
      focus: ["qa-redis", "qa-rep", "qa-db"],
      entities: [
        qaUser,
        qaFe,
        qaApi,
        qaDbCool,
        qaRedis,
        qaRep,
        cable("q-1", baseOf(qaUser), baseOf(qaFe)),
        cable("q-2", baseOf(qaFe), baseOf(qaApi)),
        cable("q-3", baseOf(qaApi), baseOf(qaDbCool)),
        cable("q-4", baseOf(qaApi), baseOf(qaRedis), { style: "virtual", tone: "l4" }),
        cable("q-5", baseOf(qaApi), baseOf(qaRep), { style: "dashed", tone: "l3" }),
        flow("q-cache", [topOf(qaApi, 0.15), topOf(qaRedis, 0.15)], "l4", "자주 쓰는 조회 (캐시)"),
        flow("q-read", [topOf(qaApi, 0.15), topOf(qaRep, 0.15)], "l3", "읽기 분리 (Replica)"),
      ],
      tiles: [
        { label: "완화 기법", value: "Read Replica · Redis 캐싱", tone: "l4" },
        { label: "비기능 요구", value: "성능 · 보안 우선순위", tone: "l3" },
      ],
    },
    {
      title: "MSA ① 세션 분산",
      body: "모노리식에서 MSA로 전환할 때 가장 먼저 풀어야 할 것은 세션 관리다. 단일 WAS에 묶여 있던 세션 객체를 외부 세션 스토어 등으로 분산하고, 서비스 일부씩 점진적으로 옮긴다.",
      changed: [["+", "WAS 세션 → 분산 세션 스토어"]],
      focus: ["msa-a", "msa-b", "msa-sess"],
      entities: [
        msaA,
        msaB,
        msaSess,
        msaDb,
        cable("m-as", baseOf(msaA), baseOf(msaSess), { style: "virtual", tone: "l4" }),
        cable("m-bs", baseOf(msaB), baseOf(msaSess), { style: "virtual", tone: "l4" }),
        cable("m-bd", baseOf(msaB), baseOf(msaDb), { style: "dashed" }),
        flow("m-sess-f", [topOf(msaA, 0.15), topOf(msaSess, 0.15)], "l4", "세션 분리 · 공유"),
      ],
      tiles: [
        { label: "MSA 1순위", value: "세션 객체 분산", tone: "l4" },
        { label: "전환 전략", value: "한 번에 X · 단계적 이관", tone: "l3" },
      ],
    },
    {
      title: "MSA ② DB 프로시저",
      body: "두 번째로 기존 DB 안에 프로시저 형태로 로직이 얼마나 들어가 있는지 확인해야 한다. 레거시나 DB 보안 솔루션 때문에 묶여 있으면 이관 자체가 실패할 수 있다.",
      key: "인프라 스펙은 사용자 수·TPS(DB 부하)로, MSA 전환은 세션 분산과 DB 프로시저 파악부터 시작한다.",
      changed: [["~", "DB 내장 프로시저 결합도 경고"]],
      focus: ["msa-db"],
      entities: [
        msaA,
        msaB,
        msaSess,
        {
          ...msaDb,
          emphasis: "alert",
          meter: { value: 85, max: 100, label: "프로시저 결합", tone: "bad" },
        },
        cable("m-as", baseOf(msaA), baseOf(msaSess), { style: "dashed" }),
        cable("m-ad", baseOf(msaA), baseOf(msaDb), { style: "bad" }),
        cable("m-bd", baseOf(msaB), baseOf(msaDb), { style: "bad" }),
        flow("m-proc-blk", [topOf(msaB, 0.15), topOf(msaDb, 0.15)], "bad", "DB 프로시저 로직 묶임", { fail: true }),
      ],
      tiles: [
        { label: "MSA 2순위", value: "DB 프로시저 로직 파악", tone: "bad" },
        { label: "리스크", value: "미파악 시 이관 실패", tone: "warn" },
      ],
    },
  ],
};

export const ipDeep: LessonScenes = {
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
  fallback: scene4,
};
