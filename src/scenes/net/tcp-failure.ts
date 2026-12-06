// 16강 TCP 장애 유형과 혼잡 대응 원리 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, P3, SceneDef, Slot, Tone } from "../types";
import { above, baseOf, box, cable, callout, cloud, flow, host, plate, proc, router, server, shelf, sock, sw, tag, topOf } from "../kit";

// ---- 공통 배역: 왼쪽 송신 PC, 가운데 중계 장비, 오른쪽 수신 서버 ----
const PC = host("pc", [-1.4, 5.4], "송신 PC", { labelPos: "front" });
const SRV = server("srv", [5.4, -1.4], "수신 서버", { labelPos: "front" });
const R = router("net", [2.0, 2.0], "라우터");
const pcTop = topOf(PC, 0.15);
const srvTop = topOf(SRV, 0.15);
const rTop = topOf(R, 0.2);
const wire = (a: P3, b: P3): P3[] => [a, [2.8, 2.8, 1.5], b];
const baseCables: Entity[] = [cable("pc-r", baseOf(PC), baseOf(R)), cable("r-srv", baseOf(R), baseOf(SRV))];

// =========================================================================== 1절
// 이상징후와 장애 유형 #1: 유실(장비·보안) · 순서 뒤바뀜(Aggregation 스위치) → 재전송·Dup ACK
const S1_PC = host("pc", [-2.2, 6.2], "송신 PC", { labelPos: "front" });
const S1_FW = box("fw", [0.6, 3.4, 0], [1.6, 1.6, 1.2], "neutral", "패킷 필터링 F/W", { icon: "firewall", sub: "보안 장비" });
const S1_AGG = sw("agg", [3.4, 0.6], "Aggregation 스위치", { sub: "포트 합침" });
const S1_SRV = server("srv", [6.2, -2.2], "수신 서버", { labelPos: "front" });
const s1Cables: Entity[] = [
  cable("c-fw", baseOf(S1_PC), baseOf(S1_FW)),
  cable("fw-agg", baseOf(S1_FW), baseOf(S1_AGG)),
  cable("agg-s", baseOf(S1_AGG), baseOf(S1_SRV)),
];

const scene1: SceneDef = {
  badge: "문제",
  steps: () => {
    const pT = topOf(S1_PC, 0.15);
    const fT = topOf(S1_FW, 0.2);
    const aT = topOf(S1_AGG, 0.2);
    const sT = topOf(S1_SRV, 0.15);
    return [
      {
        title: "이상징후",
        body: "장애와 보안 사고는 증상이 닮아 처음에는 묶어 이상징후라 부른다. 유형 #1은 PC와 서버 사이 네트워크 인프라에서 생기는 문제다.",
        changed: [["+", "경로의 보안 장비 · 스위치"]],
        entities: [
          S1_PC, S1_FW, S1_AGG, S1_SRV, ...s1Cables,
          flow("seg", [pT, fT, aT, sT], "req", "세그먼트 4·5·6·7"),
        ],
        tiles: [{ label: "유형 #1 위치", value: "네트워크 인프라", tone: "l3" }],
      },
      {
        title: "Packet Loss",
        body: "장비가 오동작하거나 패킷 필터링 방화벽이 걸러 내면 패킷이 유실된다. 정상적인 보안 활동이라도 엔드포인트 입장에서는 유실이다.",
        changed: [["+", "방화벽 차단 → 유실"]],
        focus: ["fw", "pc", "srv"],
        entities: [
          S1_PC, { ...S1_FW, tone: "bad", emphasis: "alert" }, S1_AGG, S1_SRV, ...s1Cables,
          flow("drop", [pT, fT], "bad", "6번 차단 · 유실", { fail: true }),
          tag("loss-tag", above(S1_FW, 0.9), "Packet Loss (보안 · 장비)", "bad"),
        ],
        tiles: [
          { label: "증상", value: "Packet Loss", tone: "bad" },
          { label: "원인 후보", value: "장비 오동작 · 보안 장비", tone: "warn" },
        ],
      },
      {
        title: "Out of order",
        body: "여러 포트의 트래픽을 한 줄로 합쳐 올리는 Aggregation 스위치가 삐끗하면 세그먼트 순서가 4·6·5·7처럼 뒤바뀐다.",
        changed: [["~", "스위치 통과 중 5·6 순서 역전"]],
        focus: ["agg", "ooo-buf"],
        entities: [
          S1_PC, S1_FW, { ...S1_AGG, tone: "warn", emphasis: "alert" }, S1_SRV, ...s1Cables,
          flow("ooo", [pT, fT, aT, sT], "warn", "4 · 6 · 5 · 7"),
          shelf("ooo-buf", [3.0, 4.4, 0], [
            { text: "4", tone: "l4" },
            { text: "6", tone: "warn" },
            { text: "5", tone: "warn" },
            { text: "7", tone: "l4" },
          ], { cell: 0.85, label: "도착 순서" }),
        ],
        tiles: [
          { label: "증상", value: "Out of order", tone: "warn" },
          { label: "주된 원인", value: "Aggregation 스위치", tone: "l2" },
        ],
      },
      {
        title: "재전송 · 혼잡",
        body: "유실과 순서 뒤바뀜이 생기면 그 결과로 Dup ACK와 재전송이 뒤따르며 네트워크 혼잡 상황에 들어선다. 장애를 볼 때는 보안도 늘 원인 후보에 넣는다.",
        key: "유실·순서 뒤바뀜은 인프라 원인, 재전송·Dup ACK는 그 결과다.",
        changed: [["+", "Dup ACK ←"], ["+", "재전송 →"]],
        focus: ["pc", "srv"],
        entities: [
          S1_PC, S1_FW, S1_AGG, S1_SRV, ...s1Cables,
          flow("dup", [sT, [2.2, 1.8, 2.2], pT], "warn", "Dup ACK"),
          flow("retx", [pT, [1.8, 2.2, 1.2], sT], "bad", "재전송 (Retransmission)"),
        ],
        tiles: [
          { label: "결과", value: "재전송 · Dup ACK", tone: "warn" },
          { label: "대응 영역", value: "인프라 · 보안 점검" },
        ],
      },
    ];
  },
};

// =========================================================================== 2절
// 장애 유형 #2: Zero window — 3층 해부도 + OS TCP 버퍼 게이지 + callout
const S2_NIC = box("nic", [0, 0, 0], [4.6, 3.2, 0.55], "l2", undefined, { icon: "nic", footprint: false });
const S2_APP_FLOOR = box("app-floor", [0, 0, 2.85], [4.6, 3.2, 0.35], "l7", undefined, { footprint: false });
const S2_PROC = proc("proc", [1.7, 1.0, 3.2], "애플리케이션");
const s2Legend = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.6, 0.3, z], [6.2, -0.7, z], text, tone);

const scene2: SceneDef = {
  badge: "문제",
  steps: () => {
    const osLayer = (used: number, alert = false): Block =>
      box("os", [0, 0, 1.35], [4.6, 3.2, 0.65], alert ? "bad" : "l4", undefined, {
        footprint: false,
        emphasis: alert ? "alert" : "normal",
        meter: { value: used, max: 6, label: `여유 ${6 - used}/6`, tone: used >= 6 ? "bad" : "l4" },
      });
    const bufShelf = (used: number): Entity =>
      shelf(
        "os-buf",
        [0.0, 4.5, 0],
        Array.from({ length: 6 }, (_, i): Slot =>
          i < used ? { text: `${i + 1}`, tone: used >= 6 ? "bad" : "l4" } : { tone: "paper" },
        ),
        { cell: 0.78, label: "수신측 OS TCP 버퍼" },
      );
    const legends: Entity[] = [
      s2Legend("lg-app", 3.05, "유저 · 애플리케이션 (근본 원인)", "l7"),
      s2Legend("lg-os", 1.7, "커널 · OS TCP 버퍼 (현상 발생)", "l4"),
      s2Legend("lg-nic", 0.28, "하드웨어 · NIC", "l2"),
    ];
    return [
      {
        title: "OS TCP 버퍼",
        body: "수신된 세그먼트는 NIC를 거쳐 커널의 OS TCP 버퍼에 담긴다. 애플리케이션이 제때 데이터를 가져가면 버퍼에 여유 공간이 유지된다.",
        changed: [["+", "NIC → OS 버퍼 → 애플리케이션"]],
        entities: [
          S2_NIC, osLayer(2), S2_APP_FLOOR, S2_PROC, ...legends, bufShelf(2),
          flow("in", [topOf(S2_NIC, 0.05), [2.3, 1.6, 1.7], topOf(S2_PROC, 0.05)], "l4", "데이터 전달"),
        ],
        tiles: [
          { label: "버퍼 위치", value: "수신측 OS (커널)", tone: "l4" },
          { label: "여유 공간", value: "4 / 6", tone: "l4" },
        ],
      },
      {
        title: "여유 공간 0",
        body: "애플리케이션이 데이터를 빨리 치워 주지 않으면 OS 버퍼가 꽉 차 여유 공간이 0이 된다. 이것이 장애 유형 #2인 Zero window다.",
        changed: [["~", "애플리케이션 처리 정체"], ["~", "OS 버퍼 여유 공간 → 0"]],
        focus: ["os", "os-buf"],
        entities: [
          S2_NIC, osLayer(6, true), S2_APP_FLOOR, { ...S2_PROC, tone: "warn", sub: "가져가지 않음" }, ...legends, bufShelf(6),
          tag("zw", above(S2_PROC, 0.9), "Zero window!", "bad"),
        ],
        tiles: [
          { label: "여유 공간", value: "0 (Zero window)", tone: "bad" },
          { label: "현상 위치", value: "OS · 네트워크" },
        ],
      },
      {
        title: "대책은 코드",
        body: "현상은 네트워크와 OS에서 보이지만 원인은 거의 항상 애플리케이션의 논리적 오류다. 유형 #1은 인프라를 보지만 유형 #2는 프로그램 코드를 수정해야 한다.",
        key: "유형 #1은 인프라 문제, 유형 #2(Zero window)는 애플리케이션 코드 문제다.",
        changed: [["~", "대책: 네트워크 설정 ✕ → 코드 수정 ○"]],
        focus: ["proc", "lg-app"],
        entities: [
          S2_NIC, osLayer(6, true), S2_APP_FLOOR, { ...S2_PROC, tone: "bad", emphasis: "alert", sub: "코드 수정 필요" }, ...legends, bufShelf(6),
        ],
        tiles: [
          { label: "근본 원인", value: "애플리케이션 논리 오류", tone: "l7" },
          { label: "대책", value: "프로그램 코드 수정", tone: "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절
// 패킷 유통 경로와 순서번호 — PC(NIC) → L2 액세스 → 게이트웨이 → 인터넷(20~30 R) → 서버
const S3_PC = host("pc", [-3.4, 6.4], "PC (NIC)", { icon: "nic", labelPos: "front" });
const S3_L2 = sw("l2", [-0.6, 3.6], "L2 액세스");
const S3_GW = router("gw", [2.2, 1.4], "게이트웨이", { sub: "디스트리뷰션·R" });
const S3_NET = cloud("inet", [5.6, -1.2], "인터넷 (R 20~30개)", { labelPos: "front" });
const S3_SRV = server("srv", [9.0, -2.8], "서버", { labelPos: "front" });
const s3Cables: Entity[] = [
  cable("c1", baseOf(S3_PC), baseOf(S3_L2)),
  cable("c2", baseOf(S3_L2), baseOf(S3_GW)),
  cable("c3", baseOf(S3_GW), baseOf(S3_NET)),
  cable("c4", baseOf(S3_NET), baseOf(S3_SRV)),
];

const scene3: SceneDef = {
  badge: "과정",
  steps: () => {
    const p1 = topOf(S3_PC, 0.15);
    const p2 = topOf(S3_L2, 0.2);
    const p3 = topOf(S3_GW, 0.2);
    const p4 = topOf(S3_NET, 0.25);
    const p5 = topOf(S3_SRV, 0.15);
    const base: Entity[] = [S3_PC, S3_L2, S3_GW, S3_NET, S3_SRV, ...s3Cables];
    return [
      {
        title: "긴 유통 경로",
        body: "PC의 NIC를 떠난 패킷은 L2 액세스·디스트리뷰션 스위치와 게이트웨이 라우터를 지나 인터넷으로 나간다. 모두 넓은 의미의 스위치다.",
        changed: [["+", "PC → L2 → 게이트웨이 → 인터넷 → 서버"]],
        entities: [...base, flow("path", [p1, p2, p3, p4, p5], "req", "트래픽 통과")],
        tiles: [{ label: "중간 라우터", value: "보통 20~30개 (경험치)", tone: "l3" }],
      },
      {
        title: "하나만 삐끗",
        body: "인터넷은 라우터의 거대한 집합이라 보통 20~30개 장비를 거친다. 그중 하나만 오동작해도 패킷이 유실되거나 순서가 바뀐다.",
        changed: [["+", "중간 라우터 1개 오동작"]],
        focus: ["inet"],
        entities: [
          S3_PC, S3_L2, S3_GW, { ...S3_NET, tone: "bad", emphasis: "alert" }, S3_SRV, ...s3Cables,
          flow("fail", [p1, p2, p3, p4], "bad", "중간 장비 오동작", { fail: true }),
          tag("err", above(S3_NET, 3.2), "1개만 잘못해도 유실 · 역전", "bad"),
        ],
        tiles: [
          { label: "위험 요인", value: "경로 장비 중 1개 오동작", tone: "bad" },
          { label: "결과", value: "유실 · 순서 뒤바뀜", tone: "warn" },
        ],
      },
      {
        title: "순서번호 부착",
        body: "TCP는 세그먼트마다 순서번호(Sequence number)를 붙여 보낸다. 실제 번호는 1씩이 아니라 보낸 바이트 수(예: MSS 1460B)만큼 증가한다.",
        changed: [["+", "순서번호 부여 (+바이트 수)"], ["~", "뒤바뀌어 도착 (1·3·2·4)"]],
        focus: ["pc", "asm"],
        entities: [
          ...base,
          flow("seq", [p1, p2, p3, p4, p5], "l4", "Seq (+1460B)"),
          shelf("asm", [4.6, 5.8, 0], [
            { text: "1", tone: "l4" },
            { text: "3", tone: "warn" },
            { text: "2", tone: "warn" },
            { text: "4", tone: "l4" },
          ], { cell: 0.85, label: "서버 도착 (뒤바뀜)" }),
        ],
        tiles: [{ label: "순서번호 증가", value: "보낸 바이트 수만큼", tone: "l4" }],
      },
      {
        title: "번호로 조립",
        body: "중간 경로에서 순서가 바뀌어 들어와도 수신측 서버는 각 세그먼트의 순서번호를 보고 1 → 2 → 3 → 4로 정확히 조립한다.",
        key: "경로 장비가 많아 순서가 바뀔 수 있으므로 TCP는 순서번호로 조립한다.",
        changed: [["~", "순서번호 기준 재조립 완료"]],
        focus: ["srv", "asm"],
        entities: [
          ...base,
          shelf("asm", [4.6, 5.8, 0], [
            { text: "1", tone: "l4" },
            { text: "2", tone: "l4" },
            { text: "3", tone: "l4" },
            { text: "4", tone: "l4" },
          ], { cell: 0.85, label: "순서번호로 조립 완료" }),
          tag("ok", above(S3_SRV, 1.5), "1·2·3·4 조립 완료", "l4"),
        ],
        tiles: [{ label: "조립 기준", value: "TCP 순서번호", tone: "l4" }],
      },
    ];
  },
};

// =========================================================================== 4절
// 전송률이 늘어나는 방식 — 1 → 2 → 4 → 한계 근처(+1씩) · RTT · MSS 1460B
const scene4: SceneDef = {
  badge: "과정",
  steps: () => {
    const sender = (cwnd: number, tone: Tone): Block => ({
      ...PC,
      sub: "MSS 1460B",
      meter: { value: cwnd, max: 8, label: `${cwnd}개/RTT`, tone },
    });
    const batch = (count: number, linear = false): Entity =>
      shelf(
        "batch",
        [1.4, 5.2, 0],
        Array.from({ length: 8 }, (_, i): Slot => {
          if (linear && i === count - 1) return { text: "+1", tone: "req" };
          if (i < count) return { text: `${i + 1}`, tone: linear ? "l4" : "l3" };
          return { tone: "paper" };
        }),
        { cell: 0.68, label: "한 RTT에 보내는 세그먼트 (cwnd)" },
      );
    const netRtt: Block = { ...R, label: "네트워크", sub: "RTT 20ms" };
    return [
      {
        title: "1개 (시작)",
        body: "2MB 파일은 MSS 1460바이트 세그먼트 1,370여 개로 쪼개진다. 처음엔 1개만 보내고 ACK가 올 때까지 RTT(예: 20ms)만큼 기다린다.",
        changed: [["+", "1번 전송 → ACK 2 대기 (1 RTT)"]],
        focus: ["pc", "batch"],
        entities: [
          sender(1, "l3"), netRtt, SRV, ...baseCables, batch(1),
          flow("f1", wire(pcTop, srvTop), "req", "1개 (Seg 1)"),
        ],
        tiles: [
          { label: "한 번에 전송", value: "1개", tone: "l3" },
          { label: "대기 시간", value: "RTT에 묶임" },
        ],
      },
      {
        title: "2개 (×2)",
        body: "ACK 2를 받으면 2·3번 두 개를 한 번에 보낸다. 기다리는 시간(RTT)은 같은데 전송량이 두 배로 뛴다.",
        changed: [["~", "전송량 1개 → 2개"]],
        focus: ["pc", "batch"],
        entities: [
          sender(2, "l3"), netRtt, SRV, ...baseCables, batch(2),
          flow("f2", wire(pcTop, srvTop), "req", "2개 (Seg 2·3)"),
          flow("a2", wire(srvTop, pcTop), "res", "ACK 4"),
        ],
        tiles: [
          { label: "한 번에 전송", value: "2개 (×2)", tone: "l3" },
          { label: "구간", value: "슬로 스타트 (보충)" },
        ],
      },
      {
        title: "4개 (×2)",
        body: "ACK 4가 돌아오면 4·5·6·7번 네 개를 한 번에 보낸다. ACK를 받을 때마다 두 배씩 늘어나므로 처음엔 그래프가 가파르게 오른다.",
        changed: [["~", "전송량 2개 → 4개"]],
        focus: ["pc", "batch"],
        entities: [
          sender(4, "l3"), netRtt, SRV, ...baseCables, batch(4),
          flow("f4", wire(pcTop, srvTop), "req", "4개 (Seg 4~7)"),
          flow("a4", wire(srvTop, pcTop), "res", "ACK 8"),
        ],
        tiles: [
          { label: "한 번에 전송", value: "4개 (×2)", tone: "l3" },
          { label: "구간", value: "슬로 스타트 (보충)" },
        ],
      },
      {
        title: "한계 근처",
        body: "대역폭 한계의 80~90% 근처에 오면 두 배 증가를 멈추고 조금씩(+1)만 올려 본다. 문제가 없으면 그 수준을 유지한다(혼잡 회피).",
        key: "ACK마다 1 → 2 → 4로 두 배씩 늘리다, 한계 근처에서 천천히(+1) 올린다.",
        changed: [["~", "증가 방식: ×2 → +1 (완만)"]],
        focus: ["pc", "batch"],
        entities: [
          sender(8, "l4"), netRtt, SRV, ...baseCables, batch(8, true),
          flow("f8", wire(pcTop, srvTop), "l4", "한계 근처 · +1씩 탐색"),
        ],
        tiles: [
          { label: "한 번에 전송", value: "7 → 8 (+1)", tone: "l4" },
          { label: "구간", value: "혼잡 회피 (보충)", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절
// 유실되면 재전송 — 4·5·X·7 → ACK 6 → 6·7 재전송
const scene5: SceneDef = {
  badge: "과정",
  steps: () => {
    const rbuf = (s: Slot[], label = "수신 버퍼 (4~7)"): Entity =>
      shelf("rbuf", [2.2, 4.8, 0], s, { cell: 0.88, label });
    return [
      {
        title: "6번 유실",
        body: "송신측이 4·5·6·7번을 한 번에 보냈지만 중간 경로에서 6번이 유실됐다. 수신측에는 4·5번과 6 없이 7번이 도착한다.",
        changed: [["-", "6번 유실"], ["+", "4 · 5 · 7 도착"]],
        focus: ["net", "rbuf"],
        entities: [
          PC, { ...R, tone: "bad", emphasis: "alert" }, SRV, ...baseCables,
          flow("ok", wire(pcTop, srvTop), "req", "4 · 5 · 7 도착"),
          flow("lost", [pcTop, rTop], "bad", "6번 유실", { fail: true }),
          rbuf([
            { text: "4", tone: "l4" },
            { text: "5", tone: "l4" },
            { text: "✕", tone: "bad" },
            { text: "7", tone: "warn" },
          ]),
        ],
        tiles: [
          { label: "도착", value: "4, 5, (없음), 7" },
          { label: "유실", value: "6번", tone: "bad" },
        ],
      },
      {
        title: "ACK 6 응답",
        body: "재전송을 요청하는 별도 메시지는 없다. 수신측이 \"5번까지 받았다, 다음은 6번\"이라는 ACK 6을 보내는 것이 곧 6번을 다시 보내라는 신호다.",
        changed: [["+", "ACK 6 ← (Dup ACK)"]],
        focus: ["srv", "rbuf"],
        entities: [
          PC, R, SRV, ...baseCables,
          flow("ack6", wire(srvTop, pcTop), "res", "ACK 6 (5번까지 받음)"),
          rbuf([
            { text: "4", tone: "l4" },
            { text: "5", tone: "l4" },
            { text: "6?", tone: "warn" },
            { text: "7", tone: "warn" },
          ]),
          tag("hint", above(SRV, 0.9), "6번 대기 → ACK 6", "warn"),
        ],
        tiles: [
          { label: "수신측 응답", value: "ACK 6", tone: "res" },
          { label: "의미", value: "5번까지 OK · 6번 필요" },
        ],
      },
      {
        title: "6·7 재전송",
        body: "송신측은 이미 보낸 6번을 요구하는 ACK 6(표준에선 Dup ACK 3개)을 보고 6·7번을 다시 보낸다. 7번은 두 번째 받는 재전송이 된다.",
        changed: [["+", "6 · 7번 재전송 →"]],
        focus: ["pc", "rbuf"],
        entities: [
          PC, R, SRV, ...baseCables,
          flow("retx", wire(pcTop, srvTop), "warn", "재전송: 6 · 7번"),
          rbuf([
            { text: "4", tone: "l4" },
            { text: "5", tone: "l4" },
            { text: "6", tone: "l4" },
            { text: "7×2", tone: "warn" },
          ]),
        ],
        tiles: [
          { label: "재전송", value: "6번 · 7번", tone: "warn" },
          { label: "중복 수신", value: "7번 (2회째)", tone: "warn" },
        ],
      },
      {
        title: "조립 완료",
        body: "빠졌던 6번이 채워져 4~7번이 모두 갖춰진다. 재전송은 주로 패킷 유실 때문에 생기며, ACK 번호만으로 누락을 알린다.",
        key: "재전송 요청 메시지는 따로 없다. ACK 6이 곧 6번을 다시 보내라는 뜻이다.",
        changed: [["~", "4~7 조립 완료 → ACK 8"]],
        focus: ["srv", "rbuf"],
        entities: [
          PC, R, SRV, ...baseCables,
          flow("ack8", wire(srvTop, pcTop), "res", "ACK 8"),
          rbuf([
            { text: "4", tone: "l4" },
            { text: "5", tone: "l4" },
            { text: "6", tone: "l4" },
            { text: "7", tone: "l4" },
          ], "조립 완료 (4~7)"),
        ],
        tiles: [{ label: "다음 응답", value: "ACK 8", tone: "l4" }],
      },
    ];
  },
};

// =========================================================================== 6절
// 순서가 바뀌면 얼마나 기다릴까 — Interactive toggle (즉시 ACK 6 vs 잠깐 기다림)
const S6_SW = sw("sw", [2.0, 2.0], "스위치", { sub: "순서 역전" });
const s6Cables: Entity[] = [cable("pc-sw", baseOf(PC), baseOf(S6_SW)), cable("sw-srv", baseOf(S6_SW), baseOf(SRV))];

const scene6: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "policy",
      label: "7번이 먼저 도착했을 때 대응",
      options: [
        { value: "now", label: "즉시 ACK 6" },
        { value: "wait", label: "잠깐 기다림" },
      ],
    },
  ],
  defaults: { policy: "now" },
  steps: ({ policy }) => {
    const swT = topOf(S6_SW, 0.2);
    const wait = policy === "wait";
    const rbuf = (s: Slot[], label = "수신 버퍼 (4~7)"): Entity =>
      shelf("rbuf", [2.2, 4.8, 0], s, { cell: 0.88, label });
    return [
      {
        title: "순서 뒤바뀜",
        body: "송신측은 6번을 먼저 보냈지만 스위치를 지나며 7번이 먼저 도착한다(4, 5, 7, 6). 6번은 유실된 게 아니라 조금 늦게 오는 중이다.",
        changed: [["+", "7번 먼저 도착"], ["~", "6번 지연 중"]],
        focus: ["sw", "rbuf"],
        entities: [
          PC, { ...S6_SW, tone: "warn" }, SRV, ...s6Cables,
          flow("f7", [pcTop, swT, srvTop], "req", "7번 먼저 도착"),
          flow("f6", [pcTop, swT], "warn", "6번 지연 중", { dur: 2.6 }),
          rbuf([
            { text: "4", tone: "l4" },
            { text: "5", tone: "l4" },
            { text: "…", tone: "warn" },
            { text: "7", tone: "l3" },
          ]),
        ],
        tiles: [{ label: "도착 순서", value: "4 → 5 → 7 → (6 지연)", tone: "warn" }],
      },
      {
        title: wait ? "스스로 보정" : "불필요 재전송",
        body: wait
          ? "잠깐 기다리면 곧 뒤따라온 6번이 도착해 재전송 없이 4·5·6·7로 스스로 보정된다. 표준 TCP에서는 송신측이 Dup ACK 3개를 기다리며 이 여유를 둔다."
          : "7번이 오자마자 ACK 6을 보내 버리면, 6번이 곧 도착하는데도 송신측이 6·7번을 다시 보낸다. 쓸데없는 재전송이 늘어 효율이 떨어진다.",
        changed: wait
          ? [["+", "늦은 6번 도착"], ["~", "재전송 0 · 순서 보정"]]
          : [["+", "즉시 ACK 6"], ["+", "6·7 불필요 재전송"]],
        controls: ["policy"],
        focus: wait ? ["srv", "rbuf"] : ["pc", "rbuf"],
        entities: wait
          ? [
              PC, S6_SW, SRV, ...s6Cables,
              flow("late6", [swT, srvTop], "res", "늦은 6번 도착"),
              rbuf([
                { text: "4", tone: "l4" },
                { text: "5", tone: "l4" },
                { text: "6", tone: "l4" },
                { text: "7", tone: "l4" },
              ], "스스로 순서 보정"),
              tag("ok", above(SRV, 0.9), "재전송 없이 해결", "l4"),
            ]
          : [
              PC, S6_SW, SRV, ...s6Cables,
              flow("ack6", [srvTop, [2.8, 2.8, 2.2], pcTop], "warn", "즉시 ACK 6"),
              flow("retx", [pcTop, [2.8, 2.8, 1.1], srvTop], "bad", "6·7 재전송 (낭비)"),
              rbuf([
                { text: "4", tone: "l4" },
                { text: "5", tone: "l4" },
                { text: "6×2", tone: "bad" },
                { text: "7×2", tone: "bad" },
              ], "중복 재전송 발생"),
            ],
        tiles: [
          { label: "재전송", value: wait ? "0개" : "2개 (6·7 중복)", tone: wait ? "l4" : "bad" },
          { label: "전송 효율", value: wait ? "유지" : "저하", tone: wait ? "l4" : "warn" },
        ],
      },
      {
        title: "대기의 딜레마",
        body: "바로 재요청하면 낭비가 늘고, 너무 오래 기다리면 진짜 유실일 때 회복이 늦어진다. \"얼마나 기다릴까(Wait? Long?)\"의 균형이 TCP가 어려운 이유다.",
        key: "잠깐 기다리면 순서 역전을 스스로 바로잡지만, 너무 길면 유실 회복이 늦어진다.",
        controls: ["policy"],
        focus: ["srv", "pc"],
        entities: [
          PC, S6_SW, SRV, ...s6Cables,
          rbuf(
            wait
              ? [{ text: "4", tone: "l4" }, { text: "5", tone: "l4" }, { text: "6", tone: "l4" }, { text: "7", tone: "l4" }]
              : [{ text: "4", tone: "l4" }, { text: "5", tone: "l4" }, { text: "6×2", tone: "warn" }, { text: "7×2", tone: "warn" }],
          ),
          tag("dilemma", above(S6_SW, 1.1), wait ? "기다림 길면 유실 복구 지연" : "짧으면 쓸데없는 재전송", "warn"),
        ],
        tiles: [
          { label: "선택한 대응", value: wait ? "잠깐 기다림" : "즉시 ACK 6" },
          { label: "표준 (RFC 5681)", value: "송신측이 Dup ACK 3회 대기", tone: "l3" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절
// 누적 ACK와 SACK, 그리고 슬라이딩 윈도우 — Interactive toggle (누적 ACK vs SACK)
const scene7: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "ACK 방식",
      options: [
        { value: "cum", label: "누적 ACK" },
        { value: "sack", label: "SACK (선택적 ACK)" },
      ],
    },
  ],
  defaults: { mode: "cum" },
  steps: ({ mode }) => {
    const isSack = mode === "sack";
    const winShelf = (s: Slot[], label = "슬라이딩 윈도우 (관찰 범위)"): Entity =>
      shelf("win", [1.0, 5.2, 0], s, { cell: 0.72, label });
    return [
      {
        title: "슬라이딩 윈도우",
        body: "한 번에 관찰·관리하는 세그먼트 범위가 1 → 2·3 → 4~7로 커지며 오른쪽으로 미끄러진다. 이 범위가 슬라이딩 윈도우다.",
        changed: [["+", "관찰 창문: 4~7번"]],
        focus: ["win"],
        entities: [
          PC, R, SRV, ...baseCables,
          flow("seg", wire(pcTop, srvTop), "req", "창문 [4·5·6·7]"),
          winShelf([
            { text: "1", tone: "neutral" },
            { text: "2", tone: "neutral" },
            { text: "3", tone: "neutral" },
            { text: "4", tone: "l3" },
            { text: "5", tone: "l3" },
            { text: "6", tone: "l3" },
            { text: "7", tone: "l3" },
          ]),
        ],
        tiles: [{ label: "현재 창문", value: "4 ~ 7번 (4개)", tone: "l3" }],
      },
      {
        title: "6번 유실",
        body: "창문 [4~7] 중 6번이 유실돼 수신측에는 4·5번과 7번만 들어왔다. 6번 자리만 이빨이 빠진 상태다.",
        changed: [["-", "6번 유실"], ["+", "7번은 정상 수신"]],
        focus: ["net", "win"],
        entities: [
          PC, { ...R, tone: "bad", emphasis: "alert" }, SRV, ...baseCables,
          flow("lost6", [pcTop, rTop], "bad", "6번 유실", { fail: true }),
          winShelf([
            { text: "1", tone: "neutral" },
            { text: "2", tone: "neutral" },
            { text: "3", tone: "neutral" },
            { text: "4", tone: "l4" },
            { text: "5", tone: "l4" },
            { text: "✕", tone: "bad" },
            { text: "7", tone: "l4" },
          ], "창문 [4~7]: 6번 누락"),
        ],
        tiles: [
          { label: "빠진 세그먼트", value: "6번", tone: "bad" },
          { label: "이미 받은 것", value: "7번", tone: "l4" },
        ],
      },
      {
        title: isSack ? "SACK (6번만)" : "누적 ACK (6·7)",
        body: isSack
          ? "SACK는 \"7번은 받았고 6번만 빠졌다\"고 알린다. 송신측은 빠진 6번만 콕 집어 다시 보내고, 수신측은 빈자리에 채워 조립한다."
          : "누적 ACK는 \"5번까지 받았다(ACK 6)\"만 알린다. 송신측은 7번 도착 여부를 몰라 6·7번을 둘 다 다시 보낸다.",
        changed: isSack
          ? [["+", "ACK 6 + SACK 7 ←"], ["+", "6번만 재전송 →"]]
          : [["+", "ACK 6 ←"], ["+", "6·7번 모두 재전송 →"]],
        controls: ["mode"],
        focus: ["srv", "pc", "win"],
        entities: isSack
          ? [
              PC, R, SRV, ...baseCables,
              flow("sack", [srvTop, [2.8, 2.8, 2.2], pcTop], "res", "ACK 6 + SACK [7]"),
              flow("re6", [pcTop, [2.8, 2.8, 1.1], srvTop], "l4", "6번만 재전송"),
              winShelf([
                { text: "1", tone: "neutral" },
                { text: "2", tone: "neutral" },
                { text: "3", tone: "neutral" },
                { text: "4", tone: "l4" },
                { text: "5", tone: "l4" },
                { text: "6", tone: "l4" },
                { text: "7", tone: "l4" },
              ], "SACK: 6번만 채움"),
            ]
          : [
              PC, R, SRV, ...baseCables,
              flow("cum", [srvTop, [2.8, 2.8, 2.2], pcTop], "warn", "ACK 6 (누적)"),
              flow("re67", [pcTop, [2.8, 2.8, 1.1], srvTop], "warn", "6 · 7 모두 재전송"),
              winShelf([
                { text: "1", tone: "neutral" },
                { text: "2", tone: "neutral" },
                { text: "3", tone: "neutral" },
                { text: "4", tone: "l4" },
                { text: "5", tone: "l4" },
                { text: "6", tone: "l4" },
                { text: "7×2", tone: "warn" },
              ], "누적 ACK: 7번 중복"),
            ],
        tiles: [
          { label: "재전송 개수", value: isSack ? "1개 (6번만)" : "2개 (6·7번)", tone: isSack ? "l4" : "warn" },
          { label: "7번 중복", value: isSack ? "없음" : "발생", tone: isSack ? "l4" : "bad" },
        ],
      },
      {
        title: "창문 이동",
        body: "빈칸이 채워지면 슬라이딩 윈도우는 다음 구간(8~12번)으로 미끄러진다. SACK는 3-way handshake에서 SACK permitted 옵션을 주고받아야 쓸 수 있다.",
        key: "누적 ACK는 빠진 번호 뒤를 다 다시 받고, SACK는 빠진 세그먼트만 받는다.",
        controls: ["mode"],
        focus: ["win"],
        entities: [
          PC, R, SRV, ...baseCables,
          flow("next", wire(pcTop, srvTop), "req", "다음 창문 [8~12]"),
          winShelf([
            { text: "6", tone: "neutral" },
            { text: "7", tone: "neutral" },
            { text: "8", tone: "l3" },
            { text: "9", tone: "l3" },
            { text: "10", tone: "l3" },
            { text: "11", tone: "l3" },
            { text: "12", tone: "l3" },
          ], "오른쪽으로 미끄러진 윈도우"),
        ],
        tiles: [
          { label: "선택 방식", value: isSack ? "SACK (RFC 2018)" : "누적 ACK", tone: isSack ? "l4" : "warn" },
          { label: "효율", value: isSack ? "높음 (선택 재전송)" : "낮음 (중복 발생)", tone: isSack ? "l4" : "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절
// ACK 시점과 TCP 구현 차이 — Windows(Compound) vs Linux(CUBIC) · Delayed ACK 타이머
const S8_WIN = host("win", [-1.5, 5.4], "송신 (Windows)", { sub: "Compound TCP", labelPos: "front" });
const S8_NET = cloud("net", [1.9, 2.0], "네트워크");
const S8_LIN = server("lin", [5.2, -1.3], "수신 (Linux)", { sub: "CUBIC · Delayed ACK", labelPos: "front" });
const S8_TMR = box("timer", [4.8, 3.8, 0], [1.7, 1.4, 0.7], "warn", "ACK 타이머", { sub: "≤ 0.5초 · 2개마다" });
const s8Cables: Entity[] = [
  cable("w-n", baseOf(S8_WIN), baseOf(S8_NET)),
  cable("n-l", baseOf(S8_NET), baseOf(S8_LIN)),
  cable("l-t", baseOf(S8_LIN), baseOf(S8_TMR), { style: "dashed" }),
];

const scene8: SceneDef = {
  badge: "개념",
  steps: () => {
    const wT = topOf(S8_WIN, 0.15);
    const nT = topOf(S8_NET, 0.25);
    const lT = topOf(S8_LIN, 0.15);
    return [
      {
        title: "다른 ACK 박자",
        body: "송신측은 4·5·6·7번을 한 번에 보냈는데 수신측은 2개(4·5)만 받고 먼저 ACK 6을 보낼 수 있다. 송신측은 이 응답 시점을 스스로 해석해야 한다.",
        changed: [["+", "4개 전송 중 2개 시점에 ACK 6"]],
        entities: [
          S8_WIN, S8_NET, S8_LIN, S8_TMR, ...s8Cables,
          flow("send4", [wT, nT, lT], "req", "4 · 5 · 6 · 7"),
          flow("ack2", [lT, [2.6, 2.6, 2.3], wT], "res", "2개 받고 ACK 6"),
        ],
        tiles: [{ label: "송신 vs 수신", value: "4개 전송 vs 2개마다 ACK", tone: "warn" }],
      },
      {
        title: "타이머와 RFC",
        body: "ACK 주기는 타이머가 좌우한다. RFC 표준은 지연 상한(0.5초), 두 세그먼트마다 응답(SHOULD), 재전송 타이머(RTO) 계산 같은 큰 틀을 정한다.",
        changed: [["~", "표준: ACK 지연 상한 · RTO 계산"]],
        focus: ["timer", "lin"],
        entities: [
          S8_WIN, S8_NET, S8_LIN, { ...S8_TMR, emphasis: "alert" }, ...s8Cables,
          tag("rfc", above(S8_TMR, 0.9), "RFC 1122 · 5681 · 6298", "l3"),
        ],
        tiles: [
          { label: "ACK 지연 표준", value: "≤ 0.5초 · 2개마다 (SHOULD)", tone: "l3" },
          { label: "RTO 계산", value: "RFC 6298" },
        ],
      },
      {
        title: "수십 가지 구현",
        body: "세부 혼잡 제어 알고리즘(Reno, Compound TCP, Linux 기본 CUBIC 등)은 OS 구현마다 수십 가지다. 과거엔 다른 OS끼리 합이 어긋나기도 했지만 지금은 호환성이 보완됐다.",
        key: "표준은 큰 틀을 정하고, 혼잡 제어와 세부 타이밍은 OS별 TCP 구현이 맡는다.",
        changed: [["+", "Compound TCP · Reno · CUBIC"]],
        focus: ["win", "lin"],
        entities: [
          S8_WIN, S8_NET, S8_LIN, S8_TMR, ...s8Cables,
          flow("compat", [wT, nT, lT], "l4", "표준 위 호환 통신"),
          tag("t-w", above(S8_WIN, 0.9), "Compound TCP", "l3"),
          tag("t-l", above(S8_LIN, 0.9), "CUBIC · Reno", "l4"),
        ],
        tiles: [
          { label: "구현 예시", value: "Reno · Compound · CUBIC", tone: "l4" },
          { label: "OS 호환성", value: "현재는 보완됨" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절
// 슬라이딩 윈도우 ≠ 윈도우 사이즈 — 상단 관찰 창문 vs 하단 수신 버퍼 여유 공간 + callout
const S9_NIC = box("nic", [-2.6, 4.1, 0], [1.3, 1.3, 0.7], "l2", "NIC", { icon: "nic", labelPos: "front" });
const S9_SRV = server("srv", [6.4, 1.4], "수신 호스트", { labelPos: "front" });

const scene9: SceneDef = {
  badge: "비교",
  steps: () => {
    const swin = (from: number, to: number): Entity =>
      shelf(
        "swin",
        [-0.5, 0.4, 0],
        Array.from({ length: 8 }, (_, i): Slot => ({
          text: `${i + 1}`,
          tone: i + 1 >= from && i + 1 <= to ? "l3" : "paper",
        })),
        { cell: 0.75, label: "슬라이딩 윈도우 (한 번에 보는 범위)" },
      );
    const rbuf = (used: number): Entity =>
      shelf(
        "rbuf",
        [-0.5, 4.2, 0],
        Array.from({ length: 8 }, (_, i): Slot =>
          i < used ? { text: `${i + 1}`, tone: "l4" } : { text: "빈", tone: "paper" },
        ),
        { cell: 0.75, label: "수신측 OS TCP 버퍼 (빈칸 = 윈도우 사이즈)" },
      );
    const srvWithMeter = (used: number): Block => ({
      ...S9_SRV,
      meter: { value: 8 - used, max: 8, label: `rwnd ${8 - used}/8`, tone: used >= 6 ? "warn" : "l4" },
    });
    const c1 = callout("lg-sw", [5.5, 0.7, 0.4], [6.6, -1.2, 1.2], "슬라이딩 윈도우 = 창문(범위)", "l3");
    const c2 = callout("lg-ws", [5.5, 4.5, 0.4], [6.6, 4.6, 1.2], "윈도우 사이즈 = 버퍼 여유(rwnd)", "l4");
    return [
      {
        title: "이름만 같다",
        body: "둘 다 \"윈도우\"지만 다른 개념이다. 위는 한 번에 관리하는 세그먼트 범위(슬라이딩 윈도우), 아래는 수신측 TCP 버퍼의 여유 공간(윈도우 사이즈)이다.",
        changed: [["+", "슬라이딩 윈도우 vs 윈도우 사이즈"]],
        entities: [S9_NIC, srvWithMeter(3), swin(4, 7), rbuf(3), c1, c2],
        tiles: [
          { label: "슬라이딩 윈도우", value: "관찰 · 관리 범위", tone: "l3" },
          { label: "윈도우 사이즈", value: "버퍼 여유 공간", tone: "l4" },
        ],
      },
      {
        title: "슬라이딩 윈도우",
        body: "전송이 진행되면 한 번에 바라보는 세그먼트 창문이 [1] → [2·3] → [4~7]처럼 커지며 오른쪽으로 미끄러진다. 한 텀의 컨텍스트 크기다.",
        changed: [["~", "창문 범위: 4 ~ 7 (4칸)"]],
        focus: ["swin", "lg-sw"],
        entities: [
          S9_NIC, srvWithMeter(3), swin(4, 7), rbuf(3), c1, c2,
          tag("ctx", [2.5, -0.8, 1.0], "창문 크기 = 4 (오른쪽으로 이동)", "l3"),
        ],
        tiles: [{ label: "슬라이딩 윈도우", value: "4 ~ 7번 (컨텍스트)", tone: "l3" }],
      },
      {
        title: "윈도우 사이즈",
        body: "세그먼트가 NIC를 거쳐 TCP 고유의 커널 버퍼에 쌓일수록 빈칸이 줄어든다. 이 남은 여유 공간이 윈도우 사이즈(rwnd)이며 ACK 헤더로 알린다.",
        changed: [["+", "세그먼트 1~5 적재"], ["~", "여유 공간(rwnd) 5 → 3"]],
        focus: ["nic", "rbuf", "lg-ws", "srv"],
        entities: [
          S9_NIC, srvWithMeter(5), swin(4, 7), rbuf(5), c1, c2,
          flow("arrive", [topOf(S9_NIC, 0.15), [1.2, 4.5, 0.8]], "req", "세그먼트 도착"),
        ],
        tiles: [
          { label: "버퍼 점유", value: "5 / 8칸" },
          { label: "윈도우 사이즈", value: "여유 3칸 (rwnd)", tone: "l4" },
        ],
      },
      {
        title: "둘의 연결",
        body: "창문이 커 한 번에 많이 받으려면 그만큼 버퍼도 커야 한다. 송신측은 혼잡 윈도우(cwnd)와 수신 윈도우(rwnd) 중 작은 값만큼만 보낸다.",
        key: "슬라이딩 윈도우(관찰 범위) ≠ 윈도우 사이즈(수신 버퍼 여유). 전송 상한은 min(cwnd, rwnd).",
        changed: [["~", "실제 전송 상한 = min(cwnd, rwnd)"]],
        focus: ["swin", "rbuf", "srv"],
        entities: [S9_NIC, srvWithMeter(5), swin(4, 7), rbuf(5), c1, c2],
        tiles: [
          { label: "cwnd", value: "네트워크 혼잡 기준", tone: "l3" },
          { label: "rwnd", value: "수신 버퍼 여유 기준", tone: "l4" },
          { label: "전송 상한", value: "min(cwnd, rwnd)", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 10절
// Zero window가 생기는 과정 — 포화 → 100번 담기 실패 → ACK 100 + Win 0 → 송신 멈춤 → Probe/Update
const S10_PC = host("pc", [-2.2, 5.4], "송신 PC", { sub: "파일 업로드", labelPos: "front" });
const S10_NIC = box("nic", [1.8, 2.2, 0], [1.5, 1.5, 0.7], "l2", "서버 NIC", { icon: "nic" });
const S10_SRV = server("srv", [5.2, -1.0], "수신 서버 (OS)", { labelPos: "front" });
const s10Cables: Entity[] = [cable("p-n", baseOf(S10_PC), baseOf(S10_NIC)), cable("n-s", baseOf(S10_NIC), baseOf(S10_SRV))];

const scene10: SceneDef = {
  badge: "과정",
  steps: () => {
    const pT = topOf(S10_PC, 0.15);
    const nT = topOf(S10_NIC, 0.2);
    const sT = topOf(S10_SRV, 0.15);
    const srv = (used: number): Block => ({
      ...S10_SRV,
      emphasis: used >= 6 ? "alert" : "normal",
      meter: { value: used, max: 6, label: `Win ${6 - used}`, tone: used >= 6 ? "bad" : "l4" },
    });
    const buf = (used: number): Entity =>
      shelf(
        "rbuf",
        [2.2, 5.0, 0],
        Array.from({ length: 6 }, (_, i): Slot =>
          i < used ? { text: i === 5 ? "99" : `${i + 1}`, tone: used >= 6 ? "bad" : "l4" } : { tone: "paper" },
        ),
        { cell: 0.78, label: "수신측 OS TCP 버퍼" },
      );
    return [
      {
        title: "버퍼 포화",
        body: "프로세스가 recv로 데이터를 빼 가지 않아 수신측 OS TCP 버퍼가 1~99번으로 가득 찼다. 남은 여유 공간(윈도우 사이즈)은 0이다.",
        changed: [["~", "OS 버퍼 6/6 포화 · Win = 0"]],
        focus: ["srv", "rbuf"],
        entities: [S10_PC, S10_NIC, srv(6), ...s10Cables, buf(6)],
        tiles: [{ label: "윈도우 사이즈", value: "0 (꽉 참)", tone: "bad" }],
      },
      {
        title: "100번 실패",
        body: "세그먼트 100번이 네트워크와 NIC를 거쳐 잘 도착했지만 OS 버퍼에 담을 자리가 없다. 디스크가 꽉 찬 것과 같은 상태다.",
        changed: [["+", "Seg 100 도착"], ["-", "OS 버퍼 적재 실패"]],
        focus: ["nic", "srv", "rbuf"],
        entities: [
          S10_PC, S10_NIC, srv(6), ...s10Cables, buf(6),
          flow("s100", [pT, nT, sT], "bad", "Seg 100 (담을 곳 없음)", { fail: true }),
        ],
        tiles: [{ label: "Seg 100", value: "도착했으나 수용 불가", tone: "bad" }],
      },
      {
        title: "Zero window",
        body: "수신측은 \"다음에 100번을 다시 보내라, 지금 여유 공간은 0이다\"라는 뜻으로 ACK 100에 Window = 0을 실어 보낸다.",
        changed: [["+", "ACK 100 + Window 0 ←"]],
        focus: ["srv", "pc"],
        entities: [
          S10_PC, S10_NIC, srv(6), ...s10Cables, buf(6),
          flow("zw", [sT, [2.2, 2.2, 2.0], pT], "warn", "ACK 100 · Window = 0"),
        ],
        tiles: [
          { label: "응답 헤더", value: "ACK 100 · Win = 0", tone: "warn" },
          { label: "Wireshark", value: "TCP ZeroWindow" },
        ],
      },
      {
        title: "송신 멈춤",
        body: "Zero window를 받은 송신 PC는 상대가 받을 수 없음을 알고 보내기를 즉시 멈춘다. ACK마다 실린 윈도우 값으로 상대를 배려해 속도를 맞추기 때문이다.",
        changed: [["~", "송신 PC: 전송 중단"]],
        focus: ["pc"],
        entities: [
          { ...S10_PC, tone: "warn", sub: "송신 멈춤" }, S10_NIC, srv(6), ...s10Cables, buf(6),
          tag("stop", above(S10_PC, 0.9), "송신 중단 (흐름 제어)", "warn"),
        ],
        tiles: [
          { label: "송신 PC", value: "보내기 멈춤", tone: "warn" },
          { label: "원인", value: "수신 버퍼 여유 0", tone: "bad" },
        ],
      },
      {
        title: "Probe · 재개",
        body: "송신측은 주기적으로 1바이트 Zero Window Probe를 보내 공간이 생겼는지 확인한다(보충). 버퍼가 비워지면 수신측이 Window Update를 보내 전송이 재개된다.",
        key: "여유 공간이 0이면 ACK에 Window 0을 실어 보내고, 송신측은 멈춘 뒤 Probe로 재개를 기다린다.",
        changed: [["+", "Zero Window Probe (1B) →"], ["+", "Window Update (Win > 0) ←"]],
        focus: ["pc", "srv", "rbuf"],
        entities: [
          S10_PC, S10_NIC, srv(2), ...s10Cables, buf(2),
          flow("probe", [pT, nT, sT], "req", "Zero Window Probe (1B)"),
          flow("upd", [sT, [2.2, 2.2, 2.2], pT], "res", "Window Update (Win = 4)"),
        ],
        tiles: [
          { label: "확인 패킷", value: "Zero Window Probe (1B)", tone: "req" },
          { label: "재개 신호", value: "Window Update (Win 4)", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 11절
// recv의 본질: 버퍼 비우기와 블로킹 — 3층 해부도 + callout + 커널 버퍼 선반
const S11_HW = box("hw", [0, 0, 0], [4.8, 3.2, 0.5], "l2", undefined, { icon: "nic", footprint: false });
const S11_USR = box("usr", [0, 0, 2.7], [4.8, 3.2, 0.35], "l7", undefined, { footprint: false });
const S11_SOCK = sock("sock", [0.6, 1.05, 3.05], "소켓");
const S11_PROC = proc("proc", [2.6, 1.0, 3.05], "프로세스");
const s11Legend = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.8, 0.3, z], [6.4, -0.7, z], text, tone);

const scene11: SceneDef = {
  badge: "개념",
  steps: () => {
    const ker = (used: number): Block =>
      box("ker", [0, 0, 1.3], [4.8, 3.2, 0.6], "l4", undefined, {
        footprint: false,
        meter: { value: used, max: 6, label: `여유 ${6 - used}/6`, tone: used >= 5 ? "warn" : "l4" },
      });
    const kbuf = (s: Slot[], label = "커널 OS TCP 버퍼"): Entity =>
      shelf("kbuf", [0.1, 4.4, 0], s, { cell: 0.78, label });
    const legends: Entity[] = [
      s11Legend("lg-u", 2.9, "유저 모드 · 프로세스 버퍼", "l7"),
      s11Legend("lg-k", 1.6, "커널 · OS TCP 버퍼", "l4"),
      s11Legend("lg-h", 0.25, "하드웨어 · NIC", "l2"),
    ];
    return [
      {
        title: "블로킹 대기",
        body: "커널 TCP 버퍼가 비어 있을 때 프로세스가 recv()를 부르면, 데이터가 올 때까지 리턴하지 않고 기다린다. 대표적인 Blocking I/O 함수다.",
        changed: [["+", "recv() 호출 → 대기(Blocked)"]],
        focus: ["proc", "kbuf"],
        entities: [
          S11_HW, ker(0), S11_USR, S11_SOCK, { ...S11_PROC, tone: "neutral", sub: "recv() 대기" }, ...legends,
          kbuf(Array.from({ length: 6 }, () => ({ tone: "paper" as Tone }))),
          tag("blk", above(S11_PROC, 0.9), "Blocking 대기", "neutral"),
        ],
        tiles: [
          { label: "recv 상태", value: "블로킹 대기 (데이터 없음)" },
          { label: "여유 공간", value: "6 / 6", tone: "l4" },
        ],
      },
      {
        title: "커널 적재",
        body: "NIC로 세그먼트 1·2·3·4번이 들어와 커널의 TCP 버퍼에 쌓인다. 데이터가 쌓인 만큼 여유 공간은 6칸에서 2칸으로 줄어든다.",
        changed: [["+", "1~4번 커널 버퍼 도착"], ["~", "여유 공간 6 → 2"]],
        focus: ["hw", "ker", "kbuf"],
        entities: [
          S11_HW, ker(4), S11_USR, S11_SOCK, S11_PROC, ...legends,
          kbuf([
            { text: "1", tone: "l4" },
            { text: "2", tone: "l4" },
            { text: "3", tone: "l4" },
            { text: "4", tone: "l4" },
            { tone: "paper" },
            { tone: "paper" },
          ]),
          flow("in", [topOf(S11_HW, 0.05), [2.4, 1.6, 1.5]], "req", "Seg 1~4 도착"),
        ],
        tiles: [
          { label: "커널 버퍼", value: "4칸 점유 (1~4)" },
          { label: "여유 공간", value: "2 / 6", tone: "warn" },
        ],
      },
      {
        title: "recv로 옮김",
        body: "데이터가 쌓이면 recv()가 깨어나 1·2번을 프로세스로 복사하고 커널 공간을 해제한다. 겉은 읽기(read)지만 본질은 버퍼에서 옮기기(Move)다.",
        changed: [["+", "1·2번 커널 → 프로세스 이동"], ["~", "여유 공간 2 → 4"]],
        focus: ["proc", "sock", "kbuf"],
        entities: [
          S11_HW, ker(2), S11_USR, S11_SOCK, { ...S11_PROC, sub: "1·2번 수신" }, ...legends,
          kbuf([
            { tone: "paper" },
            { tone: "paper" },
            { text: "3", tone: "l4" },
            { text: "4", tone: "l4" },
            { tone: "paper" },
            { tone: "paper" },
          ]),
          flow("mv", [[1.1, 1.55, 1.9], topOf(S11_SOCK, 0.05), topOf(S11_PROC, 0.05)], "l7", "recv() · 1·2 옮김"),
        ],
        tiles: [
          { label: "recv 동작", value: "복사 후 커널 해제 (Move)", tone: "l7" },
          { label: "여유 공간", value: "4 / 6 (확보)", tone: "l4" },
        ],
      },
      {
        title: "여유 공간 확보",
        body: "결국 OS TCP 버퍼에 여유 공간을 만들어 주는 주체는 recv()를 호출하는 애플리케이션이다. 그래서 Zero window의 원인이 애플리케이션이 된다.",
        key: "recv()는 커널 버퍼를 비워 윈도우 사이즈를 회복시키는 블로킹 함수다.",
        changed: [["~", "윈도우 사이즈 회복 → 전송 지속"]],
        focus: ["proc", "ker", "lg-u"],
        entities: [
          S11_HW, ker(2), S11_USR, S11_SOCK, S11_PROC, ...legends,
          kbuf([
            { text: "3", tone: "l4" },
            { text: "4", tone: "l4" },
            { tone: "paper" },
            { tone: "paper" },
            { tone: "paper" },
            { tone: "paper" },
          ], "여유 4칸 확보됨"),
        ],
        tiles: [{ label: "여유 공간 만드는 주체", value: "애플리케이션 (recv)", tone: "l7" }],
      },
    ];
  },
};

// =========================================================================== 12절
// 수신과 처리는 반드시 분리 — Interactive toggle (단일 vs 분리) + range (처리 스레드 N)
const S12_PC = host("pc", [-2.8, 5.4], "클라이언트", { sub: "업로드 유입", labelPos: "front" });
const S12_WORKER_POS: P3[] = [
  [6.6, -2.4, 0],
  [9.6, -3.4, 0],
  [8.4, 1.4, 0],
  [11.4, 0.4, 0],
];

const scene12: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "arch",
      label: "서버 수신 구조",
      options: [
        { value: "single", label: "한 스레드 (recv + 처리)" },
        { value: "split", label: "수신 1 + 큐 + 처리 N" },
      ],
    },
    {
      kind: "range",
      id: "workers",
      label: "처리 스레드 수 (N)",
      min: 1,
      max: 4,
      step: 1,
      unit: "개",
    },
  ],
  defaults: { arch: "single", workers: 3 },
  steps: ({ arch, workers }) => {
    const isSplit = arch === "split";
    const n = Number(workers);
    const pT = topOf(S12_PC, 0.15);
    const osBox = (used: number, alert = false): Block =>
      box("osbuf", [0.4, 3.0, 0], [1.8, 1.8, 1.1], alert ? "bad" : "l4", "OS TCP 버퍼", {
        labelPos: "front",
        emphasis: alert ? "alert" : "normal",
        meter: { value: used, max: 6, label: `여유 ${6 - used}/6`, tone: used >= 6 ? "bad" : "l4" },
      });
    const singleProc = (busy: boolean): Block =>
      proc("t1", [3.6, 0.6, 0], "단일 스레드", {
        sub: busy ? "3초 처리 중 (recv 불가)" : "recv → 처리",
        tone: busy ? "bad" : "l7",
        footprint: true,
        emphasis: busy ? "alert" : "normal",
        labelPos: "front",
      });
    const rxProc = proc("rx", [3.6, 0.6, 0], "수신 스레드 (1)", {
      sub: "recv만 수행",
      tone: "l4",
      footprint: true,
      labelPos: "front",
    });
    const qLoad = n <= 1 ? 5 : n === 2 ? 3 : 1;
    const queueShelf = shelf(
      "queue",
      [4.8, 5.8, 0],
      Array.from({ length: 5 }, (_, i): Slot =>
        i < qLoad ? { text: "Q", tone: qLoad >= 4 ? "warn" : "l7" } : { tone: "paper" },
      ),
      { cell: 0.68, label: `앱 큐 (${qLoad}/5)` },
    );
    const workerBlocks: Block[] = Array.from({ length: n }, (_, i) =>
      proc(`w${i + 1}`, S12_WORKER_POS[i], `처리 T${i + 1}`, {
        tone: "l7",
        footprint: true,
        labelPos: i < 2 ? "top" : "front",
      }),
    );

    const obLow = osBox(1);
    const obFull = osBox(6, true);
    const tCalm = singleProc(false);
    const tBusy = singleProc(true);

    return [
      {
        title: "개발실 (평시)",
        body: "유입량이 적을 때는 스레드 하나로 recv와 처리를 같이 돌려도 OS 버퍼가 비워진다. 개발실에서는 구조적 결함이 드러나지 않는다.",
        changed: [["+", "단일 스레드: ① recv → ② 처리 → ③ recv"]],
        entities: [
          S12_PC, obLow, tCalm,
          cable("c1", baseOf(S12_PC), baseOf(obLow)),
          cable("c2", baseOf(obLow), baseOf(tCalm)),
          flow("f1", [pT, [1.3, 3.9, 3.6], topOf(tCalm, 0.1)], "l4", "유입 ≤ 처리"),
        ],
        tiles: [
          { label: "수신 vs 처리", value: "유입 ≤ 처리", tone: "l4" },
          { label: "OS 버퍼 여유", value: "5 / 6", tone: "l4" },
        ],
      },
      {
        title: "실서버 몰림",
        body: "실서버에서 사용자가 몰려 수신 속도가 처리 속도를 추월하면, 3초 처리하는 동안 recv를 못 해 OS 버퍼가 바닥나고 Zero window가 터진다.",
        changed: [["~", "수신 속도 > 처리 속도"], ["+", "Zero window 발생"]],
        focus: ["osbuf", "t1"],
        entities: [
          { ...S12_PC, sub: "트래픽 몰림 (×3)" }, obFull, tBusy,
          cable("c1", baseOf(S12_PC), baseOf(obFull)),
          cable("c2", baseOf(obFull), baseOf(tBusy), { style: "bad" }),
          flow("f-stop", [pT, [-0.5, 4.6, 3.2], topOf(obFull, 0.15)], "bad", "Zero window · 멈춤", { fail: true }),
        ],
        tiles: [
          { label: "수신 vs 처리", value: "수신 > 처리 (역전)", tone: "bad" },
          { label: "OS 버퍼 여유", value: "0 (Zero window)", tone: "bad" },
        ],
      },
      {
        title: isSplit ? "수신·처리 분리" : "단일 스레드 한계",
        body: !isSplit
          ? "한 스레드가 3초 처리에 묶여 recv를 못 하니 OS 버퍼가 꽉 차 Zero window가 난다. 구조를 \"수신 1 + 큐 + 처리 N\"으로 바꿔 보자."
          : n < 3
            ? `수신 스레드 1개가 쉬지 않고 recv해 OS 버퍼는 비어 있다. 대신 처리 스레드(${n}개)가 부족해 앱 큐가 쌓인다. CPU 개수에 맞춰 처리 스레드를 늘려 보자.`
            : `수신 스레드 1개가 OS 버퍼를 계속 비워 큐에 넣고, 처리 스레드 ${n}개가 꺼내 처리한다. 식당의 입구 1개와 알바생 ${n}명 구조로 Zero window가 사라진다.`,
        key: "수신 스레드 1개(recv 전담) + 큐 + 처리 스레드 N개(CPU 개수 기준)로 반드시 분리한다.",
        changed: !isSplit
          ? [["~", "단일 스레드 → Zero window 지속"]]
          : [["+", "수신 스레드 1 + 큐"], ["+", `처리 스레드 ${n}개`]],
        controls: ["arch", "workers"],
        focus: !isSplit ? ["osbuf", "t1"] : ["rx", "queue", "w1"],
        entities: !isSplit
          ? [
              { ...S12_PC, sub: "트래픽 몰림 (×3)" }, obFull, tBusy,
              cable("c1", baseOf(S12_PC), baseOf(obFull)),
              cable("c2", baseOf(obFull), baseOf(tBusy), { style: "bad" }),
              flow("f-stop", [pT, [-0.5, 4.6, 3.2], topOf(obFull, 0.15)], "bad", "Zero window · 멈춤", { fail: true }),
            ]
          : [
              { ...S12_PC, sub: "트래픽 몰림 (×3)" }, obLow, rxProc, queueShelf, ...workerBlocks,
              cable("c1", baseOf(S12_PC), baseOf(obLow)),
              cable("c2", baseOf(obLow), baseOf(rxProc)),
              cable("c3", baseOf(rxProc), [5.2, 5.8, 0], { style: "dashed" }),
              ...workerBlocks.map((w, i) => cable(`cw${i}`, [7.8, 5.8, 0], baseOf(w), { style: "dashed" })),
              flow("f-rx", [pT, [1.3, 3.9, 3.6], topOf(rxProc, 0.1)], "l4", "연속 recv()"),
              flow("f-q", [topOf(rxProc, 0.1), [6.4, 6.1, 0.6], topOf(workerBlocks[0], 0.1)], "l7", `큐 → 처리 ${n}개`),
            ],
        tiles: !isSplit
          ? [
              { label: "OS 버퍼 여유", value: "0 (Zero window)", tone: "bad" },
              { label: "상태", value: "송신 멈춤", tone: "bad" },
            ]
          : [
              { label: "OS 버퍼 여유", value: "5 / 6 (안정)", tone: "l4" },
              { label: "앱 큐 적체", value: n < 3 ? `높음 (${qLoad}/5)` : `낮음 (${qLoad}/5)`, tone: n < 3 ? "warn" : "l7" },
              { label: "처리 스레드", value: `${n}개 (CPU 기준)`, tone: "l7" },
            ],
      },
    ];
  },
};

// =========================================================================== 13절
// 장애 뒤 전송률 — 2.5D cwnd 기둥 그래프 · Interactive toggle (Reno vs Tahoe) + range (경로 한계)
const scene13: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "algo",
      label: "삐끗(유실) 뒤 대응",
      options: [
        { value: "reno", label: "절반 감속 (Reno)" },
        { value: "tahoe", label: "1부터 재출발 (Tahoe)" },
      ],
    },
    {
      kind: "range",
      id: "limit",
      label: "경로 대역폭 한계",
      min: 8,
      max: 16,
      step: 2,
      unit: "개",
    },
  ],
  defaults: { algo: "reno", limit: 12 },
  steps: ({ algo, limit }) => {
    const lim = Number(limit);
    const isReno = algo === "reno";
    const ssth = Math.max(2, Math.floor(lim / 2));
    const r1 = Math.max(2, Math.round(lim * 0.25));
    const r2 = Math.round(lim * 0.5);
    const r3 = Math.round(lim * 0.85);
    const r4 = lim + 1; // 한계 초과 유실

    const after: { val: number; tone: Tone }[] = isReno
      ? [
          { val: ssth, tone: "warn" },
          { val: Math.min(lim, ssth + 1), tone: "l4" },
          { val: Math.min(lim, ssth + 2), tone: "l4" },
          { val: Math.min(lim, ssth + 3), tone: "l4" },
        ]
      : [
          { val: 1, tone: "warn" },
          { val: 2, tone: "l3" },
          { val: Math.min(ssth, 4), tone: "l3" },
          { val: Math.min(ssth, 8), tone: "l3" },
        ];

    const rounds: { val: number; tone: Tone; loss?: boolean }[] = [
      { val: r1, tone: "l3" },
      { val: r2, tone: "l3" },
      { val: r3, tone: "l4" },
      { val: r4, tone: "bad", loss: true },
      ...after,
    ];

    const limZ = lim * 0.22;
    const basePlate = plate("axis", [-0.5, 1.3, 0], [9.6, 2.2], "neutral", "라운드 (RTT) →");
    const limitLine: Entity = {
      kind: "link",
      id: "lim-line",
      from: [-0.3, 1.8, limZ],
      to: [8.8, 1.8, limZ],
      style: "dashed",
      tone: "warn",
      label: `경로 한계 ${lim}`,
    };

    const bars = (count: number): Block[] =>
      rounds.slice(0, count).map((r, i) =>
        box(`b${i + 1}`, [i * 1.1, 2.0, 0], [0.72, 0.85, Math.max(0.28, r.val * 0.22)], r.tone, `${r.val}`, {
          footprint: false,
          emphasis: r.loss ? "alert" : "normal",
          labelPos: "top",
        }),
      );

    const avgAfter = (after.reduce((a, b) => a + b.val, 0) / after.length).toFixed(1);

    return [
      {
        title: "한계 초과",
        body: `전송량이 두 배씩 오르다 한계(${lim}개) 근처에서 완만해진다. 4라운드에서 한계를 넘는 순간(${r4}개) 유실이 발생한다.`,
        changed: [["+", `R1~R3 상승 → R4(${r4}개) 유실`]],
        focus: ["b4", "lim-line"],
        entities: [
          basePlate, limitLine, ...bars(4),
          tag("loss", [3.65, 2.4, r4 * 0.22 + 0.9], "유실 (삐끗!)", "bad"),
        ],
        tiles: [
          { label: "경로 한계", value: `${lim}개`, tone: "warn" },
          { label: "R4 전송량", value: `${r4}개 (유실)`, tone: "bad" },
        ],
      },
      {
        title: isReno ? "절반 감속" : "1부터 재출발",
        body: isReno
          ? `유실 뒤 전송량을 절반(${ssth}개)으로 살짝 내리고 거기서 1개씩 천천히 다시 올린다(Reno 방식).`
          : `유실 뒤 전송량을 1개(0 근처)로 확 내렸다가 전환점(${ssth}개)까지 다시 두 배씩 올린다(Tahoe 방식).`,
        changed: isReno
          ? [["~", `R5: ${r4} → ${ssth} (절반 감속)`], ["+", "R6~R8: +1씩 완만 회복"]]
          : [["~", `R5: ${r4} → 1 (재출발)`], ["+", "R6~R8: ×2 재상승"]],
        controls: ["algo", "limit"],
        focus: ["b5", "b6", "b7", "b8"],
        entities: [basePlate, limitLine, ...bars(8)],
        tiles: [
          { label: "대응 방식", value: isReno ? "절반 감속 (Reno)" : "1부터 재출발 (Tahoe)", tone: isReno ? "l4" : "warn" },
          { label: "감속 직후 (R5)", value: `${after[0].val}개`, tone: "warn" },
        ],
      },
      {
        title: "톱니 모양",
        body: `평평해 보이는 전송률 그래프도 확대하면 한계(${lim}개) 아래를 오르내리는 톱니(Sawtooth) 모양이다. 구현 선택에 따라 회복 구간 평균 전송량이 달라진다.`,
        key: "유실 뒤 전송량을 낮췄다가 다시 올려 안정 지점을 찾으며, 확대하면 톱니 모양이다.",
        controls: ["algo", "limit"],
        entities: [
          basePlate, limitLine, ...bars(8),
          callout("saw", [6.6, 2.4, after[2].val * 0.22 + 0.2], [8.8, 0.2, limZ + 0.6], isReno ? "톱니 모양 (안정화)" : "깊은 낙차 후 재상승", isReno ? "l4" : "warn"),
        ],
        tiles: [
          { label: "회복 구간 평균", value: `${avgAfter}개/RTT`, tone: isReno ? "l4" : "warn" },
          { label: "경로 한계", value: `${lim}개` },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
// Q1: SACK 가능? / Q2: 윈도우 공유 여부 (cwnd 비공개 vs rwnd 헤더 전달) / Q3: 넘치면 Zero window
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const rbuf = (s: Slot[], label = "수신 서버 TCP 버퍼"): Entity =>
      shelf("rbuf", [2.0, 5.0, 0], s, { cell: 0.78, label });
    const srvMeter = (used: number): Block => ({
      ...SRV,
      sub: "rwnd (버퍼 여유)",
      emphasis: used >= 6 ? "alert" : "normal",
      meter: { value: used, max: 6, label: `Win ${6 - used}`, tone: used >= 6 ? "bad" : "l4" },
    });
    const pcSub: Block = { ...PC, sub: "cwnd (내부 계산)" };
    return [
      {
        title: "Q1. SACK?",
        body: "수신측이 패킷을 재정렬하고 빠진 특정 패킷만 요청할 수 있을까? 예, 정답이다. 7번은 받고 6번만 콕 집어 다시 받는 것이 SACK다.",
        changed: [["+", "ACK 6 + SACK [7] ←"], ["+", "6번만 재전송 →"]],
        focus: ["srv", "rbuf"],
        entities: [
          pcSub, R, srvMeter(4), ...baseCables,
          flow("q1-a", [srvTop, [2.8, 2.8, 2.2], pcTop], "res", "ACK 6 + SACK [7]"),
          flow("q1-b", [pcTop, [2.8, 2.8, 1.1], srvTop], "l4", "6번만 재전송"),
          rbuf([
            { text: "4", tone: "l4" },
            { text: "5", tone: "l4" },
            { text: "6", tone: "l4" },
            { text: "7", tone: "l4" },
            { tone: "paper" },
            { tone: "paper" },
          ]),
        ],
        tiles: [{ label: "Q1 답", value: "가능 · SACK (7절)", tone: "l4" }],
      },
      {
        title: "Q2. 공유 여부",
        body: "윈도우 크기는 공유될까? 어떤 윈도우냐에 따라 다르다. 송신측 혼잡 윈도우(cwnd)는 공유하지 않지만, 수신측 윈도우 사이즈(rwnd)는 매 ACK 헤더로 전달한다.",
        changed: [["~", "cwnd: 비공개"], ["+", "rwnd: TCP 헤더로 매번 전달"]],
        focus: ["pc", "srv"],
        entities: [
          pcSub, R, srvMeter(3), ...baseCables,
          flow("q2", wire(srvTop, pcTop), "res", "ACK + Window (rwnd = 3)"),
          tag("cw", above(PC, 0.9), "cwnd: 공유 안 함", "l3"),
          tag("rw", above(SRV, 0.9), "rwnd: 헤더로 알림", "l4"),
          rbuf([
            { text: "1", tone: "l4" },
            { text: "2", tone: "l4" },
            { text: "3", tone: "l4" },
            { tone: "paper" },
            { tone: "paper" },
            { tone: "paper" },
          ]),
        ],
        tiles: [
          { label: "cwnd (혼잡)", value: "공유 안 함 (내부)", tone: "l3" },
          { label: "rwnd (여유)", value: "ACK 헤더로 전달", tone: "l4" },
        ],
      },
      {
        title: "Q3. 넘치면?",
        body: "수신측 버퍼보다 크게 보내 여유 공간이 바닥나면 어떻게 될까? 바로 Zero window 장애가 나며 수신측은 Window 0을 보내 송신을 멈추게 한다.",
        key: "cwnd는 내부 계산, rwnd는 헤더로 전달되며, rwnd가 0이 되면 Zero window다.",
        changed: [["~", "수신 버퍼 포화 → Zero window"]],
        focus: ["srv", "rbuf"],
        entities: [
          { ...pcSub, tone: "warn", sub: "송신 멈춤" }, R, srvMeter(6), ...baseCables,
          flow("q3", wire(srvTop, pcTop), "bad", "ACK + Window = 0"),
          rbuf(
            Array.from({ length: 6 }, (_, i) => ({ text: `${i + 1}`, tone: "bad" as Tone })),
            "여유 공간 0 (Zero window)",
          ),
        ],
        tiles: [
          { label: "Q3 답", value: "Zero window (10절)", tone: "bad" },
          { label: "결과", value: "송신측 전송 중단", tone: "warn" },
        ],
      },
    ];
  },
};

export const tcpFailure: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: scene7,
};
