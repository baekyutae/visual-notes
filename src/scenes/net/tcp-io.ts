// 17강 TCP 송수신 구조 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, P3, SceneDef, Slot, Tone } from "../types";
import { above, baseOf, box, cable, callout, cloud, db, flow, host, proc, router, server, shelf, sock, tag, topOf } from "../kit";

// ---- 공통 배역 (양끝 송신·수신 기본 배치) ----
const C = host("sender", [-1.0, 5.2], "송신측", { labelPos: "front" });
const S = server("receiver", [5.2, -1.0], "수신측", { labelPos: "front" });
const R = router("router", [2.2, 2.2], "네트워크");
const cTop = topOf(C, 0.15);
const sTop = topOf(S, 0.15);
const MID: P3 = [3.0, 3.0, 1.4];
const wire = (a: P3, b: P3): P3[] => [a, MID, b];
const baseCables = [cable("c-r", baseOf(C), baseOf(R)), cable("r-s", baseOf(R), baseOf(S))];

// =========================================================================== 1절: 타이머와 SRTT
const scene1: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "rtt", label: "측정 RTT 평균", min: 40, max: 240, step: 40, unit: "ms" },
  ],
  defaults: { rtt: 80 },
  steps: ({ rtt }) => {
    const rttVal = Number(rtt);
    const srtt = rttVal;
    const rttvar = Math.round(rttVal * 0.25);
    const rawRto = srtt + 4 * rttvar;
    const rto = Math.max(200, rawRto);
    const rtoTone: Tone = rto >= 400 ? "bad" : rto > 200 ? "warn" : "l4";
    const dur = Number((1.1 + rttVal / 120).toFixed(2));

    const rttShelf = (vals: string[], tone: Tone) =>
      shelf(
        "rtt-log",
        [4.3, 4.9, 0],
        vals.map((v) => ({ text: v, tone })),
        { cell: 0.9, label: "RTT 기록" },
      );

    const senderWithTimer: Block = {
      ...C,
      meter: { value: rto, max: 500, label: `RTO ${rto}ms`, tone: rtoTone },
    };

    return [
      {
        title: "RTT 측정",
        body: "재전송 타이머를 계산하는 기초 데이터는 RTT(Round Trip Time)다. 세그먼트를 보내고 ACK가 돌아오기까지의 왕복 시간을 잰다.",
        changed: [["+", "세그먼트 송신 · ACK 왕복 시간 측정"]],
        focus: ["sender", "receiver"],
        entities: [
          C, S, R, ...baseCables,
          rttShelf(["38ms", "44ms", "41ms", "39ms"], "l3"),
          flow("seg", wire(cTop, sTop), "req", "세그먼트"),
          flow("ack", wire(sTop, cTop), "res", "ACK"),
        ],
        tiles: [
          { label: "기초 데이터", value: "RTT (왕복 시간)", tone: "l3" },
          { label: "측정 구간", value: "송신 → ACK 수신" },
        ],
      },
      {
        title: "SRTT 다듬기",
        body: "실제 네트워크의 RTT는 매번 출렁인다. TCP는 여러 번 잰 RTT를 지수 평균으로 부드럽게 다듬어 SRTT(Smoothed RTT)를 구한다.",
        changed: [["~", "흔들리는 RTT → 지수 평균 SRTT"]],
        focus: ["rtt-log", "sender"],
        entities: [
          C, S, R, ...baseCables,
          rttShelf(["38ms", "62ms", "46ms", "54ms"], "warn"),
          tag("srtt-tag", above(C, 1.0), "SRTT ≈ 48ms (평활화)", "l4"),
        ],
        tiles: [
          { label: "원본 RTT", value: "매번 변동 (38~62ms)", tone: "warn" },
          { label: "SRTT", value: "지수 평균으로 다듬은 값", tone: "l4" },
        ],
      },
      {
        title: "타이머 계산",
        body:
          rawRto < 200
            ? `SRTT ${srtt}ms와 변동폭(RTTVAR ${rttvar}ms)으로 계산한 값은 ${rawRto}ms지만, Linux 하한이 적용돼 재전송 타이머(RTO)는 ${rto}ms가 된다. 기다림이 짧아 빠르게 반응한다.`
            : `SRTT가 ${srtt}ms로 늘면 변동폭(RTTVAR ${rttvar}ms)도 커져 재전송 타이머(RTO)가 ${rto}ms까지 길어진다. 유실 시 그만큼 오래 기다리므로 성능과 직결된다.`,
        key: "얼마나 기다릴지 정하는 타이머(RTO)는 RTT를 다듬은 SRTT로 계산하며 성능과 직결된다.",
        changed: [["~", `SRTT ${srtt}ms → RTO ${rto}ms`]],
        controls: ["rtt"],
        focus: ["sender", "rtt-log"],
        entities: [
          senderWithTimer, S, R, ...baseCables,
          rttShelf([`${srtt - 8}`, `${srtt + 12}`, `${srtt - 4}`, `${srtt}`], rtoTone),
          flow("probe", wire(cTop, sTop), "req", `왕복 ≈ ${srtt}ms`, { dur }),
        ],
        tiles: [
          { label: "SRTT", value: `${srtt}ms`, tone: "l3" },
          { label: "RTTVAR (예시)", value: `${rttvar}ms` },
          { label: "RTO (SRTT+4×VAR)", value: `${rto}ms`, tone: rtoTone },
        ],
      },
    ];
  },
};

// =========================================================================== 2절: UDP는 수신측을 고려하지 않는다
type Proto = "tcp" | "udp";
const scene2: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "proto",
      label: "전송 프로토콜",
      options: [
        { value: "udp", label: "UDP (유실 무시)" },
        { value: "tcp", label: "TCP (재전송 보장)" },
      ],
    },
  ],
  defaults: { proto: "udp" },
  steps: ({ proto }) => {
    const p = proto as Proto;
    const isUdp = p === "udp";
    const srv = server("srv", [-1.0, 5.2], "게임 서버", { labelPos: "front", tone: "l3" });
    const net = cloud("net", [2.0, 2.0], "인터넷");
    const cli = host("cli", [5.2, -1.0], "게임 클라이언트", { labelPos: "front" });
    const srvTop = topOf(srv, 0.15);
    const netTop = topOf(net, 0.25);
    const cliTop = topOf(cli, 0.15);
    const links = [cable("s-n", baseOf(srv), baseOf(net)), cable("n-c", baseOf(net), baseOf(cli))];

    const appQuic = proc("quic", [5.55, -0.65, 1.2], "유저 모드 제어", { sub: "QUIC · 게임 보정" });
    const srvApp = proc("srv-quic", [-0.65, 5.55, 2.2], "유저 모드 프로토콜", { sub: "필요한 신뢰성만" });

    return [
      {
        title: "유실 시 반응",
        body: isUdp
          ? "UDP는 2번 이동 좌표가 중간에서 사라져도 신경 쓰지 않고 바로 3번을 보낸다. 클라이언트는 빠진 좌표를 보정해 끊김 없이 이어 간다."
          : "TCP는 2번 좌표가 유실되면 재전송을 기다리느라 3번까지 화면에 반영하지 못한다. 다 받겠다고 버티는 순간 게임 전체가 멈춘다.",
        key: "게임처럼 버릴 건 버려야 하는 곳에서는 수신측을 고려하지 않는 UDP가 맞는다.",
        changed: isUdp
          ? [["+", "2번 유실 → 무시"], ["+", "3번 즉시 반영 (보정)"]]
          : [["+", "2번 유실 → 재전송 대기"], ["~", "화면 멈춤 (지연)"]],
        controls: ["proto"],
        focus: isUdp ? ["srv", "cli"] : ["net", "cli"],
        entities: [
          srv, net, { ...cli, emphasis: isUdp ? "normal" : "alert" }, ...links,
          flow("loss", [srvTop, netTop], "bad", "#2 유실", { fail: true }),
          ...(isUdp
            ? [
                flow("next", [srvTop, [3.1, 1.3, 2.0], cliTop], "res", "#3 즉시 전송"),
                tag("cli-st", above(cli, 1.0), "#2 버리고 #3으로 보정", "l4"),
              ]
            : [
                tag("cli-st", above(cli, 1.0), "#2 재전송 대기 (멈춤)", "bad"),
              ]),
        ],
        tiles: [
          { label: "프로토콜", value: isUdp ? "UDP (나쁜 남자)" : "TCP (배려남)", tone: isUdp ? "l4" : "warn" },
          { label: "유실 대응", value: isUdp ? "무시 · 최신 좌표 보정" : "타이머 대기 · 재전송", tone: isUdp ? "l4" : "bad" },
        ],
      },
      {
        title: "단순한 송수신",
        body: "UDP는 타이머·재전송·순서 보정 같은 복잡한 메커니즘을 모두 뺐다. 받는 쪽 사정을 묻지 않고 데이터그램을 계속 밀어 보낸다.",
        changed: [["-", "타이머 · 재전송 · 순서 보정"]],
        focus: ["srv"],
        entities: [
          srv, net, cli, ...links,
          flow("dg1", [srvTop, netTop, cliTop], "req", "UDP 데이터그램 연속 송신", { dur: 1.3 }),
          tag("srv-st", above(srv, 1.0), "타이머 없음 · 계속 송신", "req"),
        ],
        tiles: [
          { label: "타이머 · 재전송", value: "없음" },
          { label: "수신측 고려", value: "하지 않음", tone: "warn" },
        ],
      },
      {
        title: "유저 모드 제어",
        body: "커널에 구현된 TCP는 고치기 어렵다. 그래서 전송은 가벼운 UDP로 두고, 필요한 만큼의 재전송·혼잡 제어만 유저 모드 애플리케이션에 구현한다(예: QUIC).",
        key: "OS를 고치지 않고 UDP 위 유저 모드에서 필요한 TCP 기능만 골라 만든다.",
        changed: [["+", "유저 모드 프로토콜 (QUIC 등)"]],
        focus: ["srv-quic", "quic"],
        entities: [
          srv, net, cli, ...links, srvApp, appQuic,
          flow("quic-flow", [topOf(srvApp, 0.1), [2.4, 2.4, 3.0], topOf(appQuic, 0.1)], "l7", "유저 모드 신뢰성 · 보정"),
          flow("udp-under", [srvTop, netTop, cliTop], "l4", "하부 전송: UDP"),
        ],
        tiles: [
          { label: "커널 계층", value: "UDP (송수신만)", tone: "l4" },
          { label: "유저 모드", value: "맞춤 신뢰성 (예: QUIC)", tone: "l7" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절: "느리다"를 쪼개 보기
const scene3: SceneDef = {
  badge: "문제",
  steps: () => {
    const app = proc("app", [5.55, -0.65, 2.2], "응용 프로그램");
    const recvFull: Block = {
      ...S,
      emphasis: "alert",
      meter: { value: 95, max: 100, label: "수신 버퍼 95%", tone: "bad" },
    };
    const recvOk: Block = {
      ...S,
      meter: { value: 25, max: 100, label: "수신 버퍼 25%", tone: "l4" },
    };

    return [
      {
        title: "구간 나누기",
        body: "\"네트워크 I/O가 느리다\"는 결과일 뿐 원인이 아니다. 송신이 늦은지, 중간 네트워크가 막혔는지, 수신이 늦은지 먼저 쪼개 봐야 한다.",
        changed: [["+", "송신 · 네트워크 · 수신 3구간 분리"]],
        entities: [
          C, recvOk, R, app, ...baseCables,
          flow("seg", wire(cTop, sTop), "neutral", "데이터 흐름"),
          tag("t-send", above(C, 1.0), "1. 송신 문제?", "paper"),
          tag("t-net", above(R, 1.0), "2. 네트워크 혼잡?", "paper"),
          tag("t-recv", above(app, 0.9), "3. 수신 문제?", "paper"),
        ],
        tiles: [
          { label: "진단 순서", value: "송신 · 혼잡 · 수신 분리" },
        ],
      },
      {
        title: "대부분 느린 수신",
        body: "실무에서 느린 I/O의 대다수는 응용 프로그램 문제로 수신이 늦은 경우다. 앱이 데이터를 제때 처리하지 못해 수신 버퍼가 가득 쌓인다.",
        key: "\"느리다\"를 따져 보면 대다수는 응용 프로그램 지연으로 인한 느린 수신이다.",
        changed: [["~", "수신 버퍼 95% 포화"], ["~", "응용 프로그램 처리 지연"]],
        focus: ["receiver", "app"],
        entities: [
          C, recvFull, R, { ...app, emphasis: "alert", tone: "bad" }, ...baseCables,
          flow("seg", wire(cTop, sTop), "warn", "송신 대기 (윈도우 축소)"),
          tag("slow-app", above(app, 0.9), "처리 지연 → 버퍼 적체", "bad"),
        ],
        tiles: [
          { label: "주요 원인", value: "응용 프로그램 수신 지연", tone: "bad" },
          { label: "증상", value: "수신 버퍼 가득 → 송신 속도 저하", tone: "warn" },
        ],
      },
      {
        title: "혼잡 제어",
        body: "중간 경로에서 데이터 손실이나 순서 오류가 생기면 TCP는 네트워크 혼잡으로 판단하고 혼잡 제어(Reno, Compound TCP 등)로 전송 속도를 조절한다.",
        changed: [["+", "네트워크 유실 발생"], ["~", "송신측 혼잡 제어 작동"]],
        focus: ["router", "sender"],
        entities: [
          C, recvOk, { ...R, emphasis: "alert", tone: "bad" }, app, ...baseCables,
          flow("drop", [cTop, MID], "bad", "유실 · 순서 오류", { fail: true }),
          tag("cc", above(C, 1.0), "혼잡 제어 (Reno · Compound 등)", "warn"),
        ],
        tiles: [
          { label: "판단 근거", value: "손실 · 순서 오류 = 혼잡", tone: "bad" },
          { label: "보충", value: "SACK는 빠진 구간을 알리는 TCP 옵션", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절: 하드웨어 TCP와 커널 튜닝
const scene4: SceneDef = {
  badge: "개념",
  steps: () => {
    const iot = box("iot", [-1.5, 4.8, 0], [1.6, 1.6, 0.95], "warn", "IoT 기기", {
      icon: "nic",
      sub: "하드웨어 단순 TCP",
      labelPos: "front",
    });
    const net = cloud("net", [1.3, 2.1], "네트워크");
    const srvHw = box("srv-hw", [4.1, -1.1, 0], [2.4, 2.2, 0.55], "neutral", "서버 NIC", {
      icon: "nic",
      labelPos: "front",
    });
    const srvKer = box("srv-ker", [4.1, -1.1, 1.15], [2.4, 2.2, 0.7], "l3", "Linux 커널", {
      sub: "TCP 스택",
      footprint: false,
    });
    const srvApp = proc("srv-app", [4.75, -0.55, 2.2], "서버 프로세스");
    const links = [
      cable("i-n", baseOf(iot), baseOf(net)),
      cable("n-s", baseOf(net), baseOf(srvHw)),
    ];

    return [
      {
        title: "하드웨어 TCP",
        body: "IoT 같은 임베디드 기기에는 칩(하드웨어)에 고정된 가장 단순한 TCP 구현이 들어갈 수 있다. 서버는 성능이 떨어지는 상대 TCP까지 함께 상대해야 한다.",
        changed: [["+", "IoT 기기 (단순 하드웨어 TCP)"]],
        focus: ["iot"],
        entities: [
          iot, net, srvHw, srvKer, srvApp, ...links,
          flow("iot-req", [topOf(iot, 0.15), topOf(net, 0.25), topOf(srvHw, 0.15)], "warn", "단순 TCP 통신"),
          tag("iot-tag", above(iot, 1.0), "칩 고정 · 기능 제한", "warn"),
        ],
        tiles: [
          { label: "상대 단말", value: "IoT 하드웨어 TCP", tone: "warn" },
          { label: "서버 고려사항", value: "단순한 클라이언트 TCP 대응" },
        ],
      },
      {
        title: "소켓만으로 부족",
        body: "응용 프로그램의 소켓 코드만으로는 커널의 버퍼 크기나 혼잡 제어 동작을 바꾸지 못한다. 서버 역할에 맞는 OS 수준의 전략이 필요하다.",
        changed: [["~", "소켓 경계 너머 커널 스택 확인"]],
        focus: ["srv-app", "srv-ker"],
        entities: [
          iot, net, srvHw, srvKer, srvApp, ...links,
          callout("lg-app", [6.5, -0.8, 2.55], [7.8, -1.7, 2.55], "소켓 API (코드 영역)", "l7"),
          callout("lg-ker", [6.5, -0.8, 1.5], [7.8, -1.7, 1.5], "커널 TCP 동작 (OS 영역)", "l3"),
        ],
        tiles: [
          { label: "한계", value: "소켓 코드만으로 TCP 튜닝 불가", tone: "warn" },
        ],
      },
      {
        title: "커널 튜닝",
        body: "OS 코드를 뜯어고칠 수 없을 때는 TCP 관련 커널 파라미터를 조정해 튜닝한다. Linux는 sysctl로 버퍼 크기, 혼잡 제어, SACK 등을 서버 역할에 맞게 바꿀 수 있다.",
        key: "OS를 고칠 수 없으면 커널 파라미터를 튜닝한다. 서버 역할마다 최적 값이 다르다.",
        changed: [["+", "sysctl 커널 파라미터 튜닝"], ["+", "NIC 오프로드 (TSO·TOE)"]],
        focus: ["srv-ker", "srv-hw"],
        entities: [
          iot, net, srvHw, { ...srvKer, tone: "l4", sub: "sysctl 튜닝 적용" }, srvApp, ...links,
          callout("p1", [6.5, -0.8, 2.1], [7.7, -1.7, 2.3], "tcp_rmem · tcp_wmem (버퍼)", "l4"),
          callout("p2", [6.5, -0.8, 1.4], [7.7, -1.7, 1.3], "tcp_congestion_control (cubic)", "l3"),
          callout("p3", [6.5, -0.8, 0.3], [7.7, -1.7, 0.3], "NIC 오프로드 (TSO · TOE)", "neutral"),
        ],
        tiles: [
          { label: "Linux 도구", value: "sysctl 커널 파라미터", tone: "l4" },
          { label: "주요 항목", value: "버퍼 · 혼잡 제어 · SACK" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절: 송신측: 파일이 세그먼트가 되기까지
const TX_HW = box("hw", [0, 0, 0], [6.6, 3.8, 0.38], "neutral", undefined, { footprint: false });
const TX_KER = box("kernel", [0, 0, 1.3], [6.6, 3.8, 0.38], "l3", undefined, { footprint: false });
const TX_USR = box("user", [0, 0, 2.6], [6.6, 3.8, 0.35], "l7", undefined, { footprint: false });

const TX_SSD = db("ssd", [4.4, 1.6, 0.38], "SSD (1GB)", {
  size: [1.5, 1.5, 0.72],
  tone: "neutral",
  footprint: false,
  labelPos: "front",
});
const TX_NIC = box("nic", [0.4, 1.7, 0.38], [1.6, 1.4, 0.65], "l2", "NIC", {
  icon: "nic",
  footprint: false,
  labelPos: "front",
});
const TX_FS = box("fs", [4.4, 1.7, 1.68], [1.6, 1.4, 0.65], "l3", "파일 시스템", {
  footprint: false,
  labelPos: "front",
});
const TX_TCP = box("tcp", [0.4, 1.7, 1.68], [1.6, 1.4, 0.65], "l4", "TCP · IP", {
  footprint: false,
  labelPos: "front",
});
const TX_BUF1 = box("buf1", [4.3, 1.6, 2.95], [1.8, 1.5, 0.65], "l7", "Buf#1", {
  sub: "파일 I/O 버퍼",
  footprint: false,
  labelPos: "front",
});
const TX_BUF2 = sock("buf2", [0.4, 1.7, 2.95], "Buf#2", {
  size: [1.7, 1.4, 0.65],
  sub: "소켓 버퍼",
  footprint: false,
  labelPos: "front",
});

const txLegend = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [6.6, 0.3, z], [7.9, -0.7, z], text, tone);

const txBase: Entity[] = [
  TX_HW, TX_KER, TX_USR,
  TX_SSD, TX_NIC, TX_FS, TX_TCP, TX_BUF1, TX_BUF2,
  txLegend("lg-usr", 2.78, "유저 모드 · Buf#1 · Buf#2", "l7"),
  txLegend("lg-ker", 1.49, "커널 · 파일 시스템 · TCP/IP", "l3"),
  txLegend("lg-hw", 0.19, "하드웨어 · SSD · NIC", "neutral"),
];

const scene5: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "디스크 파일",
      body: "디스크(SSD)에 1GB짜리 파일이 들어 있다. 송신은 이 큰 직소 퍼즐을 버퍼에 옮기고 네트워크 단위로 분해해 내보내는 과정이다.",
      changed: [["+", "송신측 3층 구조 · SSD 파일"]],
      focus: ["ssd"],
      entities: txBase,
      tiles: [
        { label: "출발점", value: "SSD 1GB 파일 (예시)" },
        { label: "데이터 형태", value: "연속 파일 (스트림)", tone: "l7" },
      ],
    },
    {
      title: "Buf#1 복사",
      body: "프로그램이 파일 시스템을 거쳐 디스크의 데이터를 블록 단위로 읽어 유저 모드의 파일 I/O 버퍼(Buf#1)로 복사한다. 블록 크기는 개발자가 정한다.",
      changed: [["+", "SSD → Buf#1 (블록 Copy)"]],
      focus: ["ssd", "fs", "buf1"],
      entities: [
        ...txBase,
        flow("copy1", [topOf(TX_SSD, 0.05), topOf(TX_FS, 0.05), topOf(TX_BUF1, 0.1)], "req", "① 블록 Copy"),
      ],
      tiles: [
        { label: "1단계", value: "디스크 → Buf#1 (Copy)", tone: "req" },
        { label: "블록 크기", value: "개발자가 지정" },
      ],
    },
    {
      title: "send() → Buf#2",
      body: "Buf#1의 데이터를 소켓 버퍼(Buf#2)로 쓴다. 소켓은 TCP를 추상화한 장치 파일이며, 소켓 파일에 대한 이 write 동작이 send()다.",
      changed: [["+", "Buf#1 → Buf#2 (send)"]],
      focus: ["buf1", "buf2"],
      entities: [
        ...txBase,
        flow("send", [topOf(TX_BUF1, 0.1), [3.1, 2.35, 3.45], topOf(TX_BUF2, 0.1)], "req", "② send() = write"),
      ],
      tiles: [
        { label: "2단계", value: "Buf#1 → Buf#2 (send)", tone: "l4" },
        { label: "블로킹 지점", value: "송신 버퍼가 차면 Block", tone: "warn" },
      ],
    },
    {
      title: "TCP 분해",
      body: "Buf#2에서 커널의 TCP 계층으로 내려간 스트림 데이터는 세그멘테이션(분해)을 거쳐 여러 개의 세그먼트로 잘린다.",
      changed: [["~", "스트림 → 세그먼트 분해"]],
      focus: ["buf2", "tcp"],
      entities: [
        ...txBase,
        flow("seg", [topOf(TX_BUF2, 0.05), [1.2, 2.4, 2.6], topOf(TX_TCP, 0.1)], "l4", "③ 세그멘테이션 (분해)"),
        tag("seg-t", [-1.4, 3.0, 2.0], "세그먼트 1 · 2 · 3 …", "l4"),
      ],
      tiles: [
        { label: "3단계", value: "TCP 세그멘테이션 (분해)", tone: "l4" },
        { label: "형태 변화", value: "스트림 → 세그먼트" },
      ],
    },
    {
      title: "패킷 · 프레임",
      body: "IP에서 세그먼트를 번호 붙은 패킷(택배 박스)에 담고, L2에서 프레임(택배 트럭)에 실어 NIC로 내보낸다. 파일을 그대로 보낼 때는 sendfile()로 유저 복사를 줄인다(보충).",
      key: "디스크 → Buf#1 → Buf#2(send) → TCP 분해(세그먼트) → IP 패킷 → L2 프레임",
      changed: [["+", "IP 패킷 → L2 프레임 → NIC 송출"]],
      focus: ["tcp", "nic"],
      entities: [
        ...txBase,
        flow("out", [topOf(TX_TCP, 0.05), topOf(TX_NIC, 0.05), [-1.6, 2.4, 0.7]], "l2", "④ 패킷 → L2 프레임"),
      ],
      tiles: [
        { label: "4단계", value: "패킷(L3) → 프레임(L2) → NIC", tone: "l2" },
        { label: "최적화 (보충)", value: "sendfile() zero-copy" },
      ],
    },
  ],
};

// =========================================================================== 6절: 수신측: 세그먼트가 스트림이 되기까지
const RX_CAP = 7;
const RX_HW = box("hw", [0, 0, 0], [6.6, 3.8, 0.38], "neutral", undefined, { footprint: false });
const RX_KER = box("kernel", [0, 0, 1.3], [6.6, 3.8, 0.38], "l3", undefined, { footprint: false });
const RX_USR = box("user", [0, 0, 2.6], [6.6, 3.8, 0.35], "l7", undefined, { footprint: false });

const RX_NIC = box("nic", [0.4, 1.7, 0.38], [1.6, 1.4, 0.65], "l2", "NIC", {
  icon: "nic",
  footprint: false,
  labelPos: "front",
});
const RX_PROC = proc("proc", [0.6, 1.7, 2.95], "프로세스", { footprint: false, labelPos: "front" });
const RX_BUF4 = sock("buf4", [4.2, 1.6, 2.95], undefined, {
  size: [1.9, 1.4, 0.65],
  tone: "l7",
  footprint: false,
});

const rxLegend = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [6.6, 0.3, z], [7.9, -0.7, z], text, tone);

const rxStatic: Entity[] = [
  RX_HW, RX_KER, RX_USR, RX_NIC, RX_PROC, RX_BUF4,
  callout("lbl-buf4", [5.6, 2.1, 3.3], [7.9, -0.7, 4.05], "Buf#4 · 소켓 버퍼 (스트림)", "l7"),
  rxLegend("lg-usr", 2.78, "유저 모드 · Buf#4 · 프로세스", "l7"),
  rxLegend("lg-ker", 1.49, "커널 · TCP · Buf#3", "l3"),
  rxLegend("lg-hw", 0.19, "하드웨어 · NIC", "neutral"),
];

const rxTcp = (win: number): Block =>
  box("tcp", [0.4, 1.7, 1.68], [1.6, 1.4, 0.65], "l4", "TCP · IP", {
    sub: win === 0 ? "Zero Win (0)" : `Win ${win}/${RX_CAP}`,
    footprint: false,
    labelPos: "front",
    emphasis: win === 0 ? "alert" : "normal",
  });

const rxWinCallout = (win: number): Entity => {
  const tone: Tone = win === 0 ? "bad" : win <= 2 ? "warn" : "l4";
  const text = win === 0 ? "Zero Window! (여유 0)" : `윈도우 여유 ${win}/${RX_CAP}칸`;
  return callout("win-st", [6.23, 2.54, 1.85], [7.9, 1.8, -0.3], text, tone);
};

const rxBuf3 = (startSeg: number, count: number, alert = false) => {
  const slots: Slot[] = Array.from({ length: RX_CAP }, (_, i) =>
    i < count
      ? { text: `${startSeg + i}`, tone: alert ? "bad" : "l4" }
      : { text: "", tone: "paper" },
  );
  return shelf("buf3", [2.45, 2.0, 1.68], slots, { cell: 0.54, label: "Buf#3 (TCP)" });
};

const scene6: SceneDef = {
  badge: "과정",
  controls: [
    { kind: "range", id: "pulled", label: "앱이 recv()로 퍼 올린 양", min: 0, max: 5, step: 1, unit: "칸" },
  ],
  defaults: { pulled: 3 },
  steps: ({ pulled }) => {
    const p = Number(pulled);
    const remain = RX_CAP - p;
    const win = p;
    const isZero = win === 0;
    const tcp5 = rxTcp(2);
    const tcpAfter = rxTcp(5);
    const tcpExp = rxTcp(win);
    const buf3Center: P3 = [4.3, 2.27, 2.08];

    return [
      {
        title: "디캡슐레이션",
        body: "수신측 NIC에 L2 프레임(택배 트럭)이 도착하면 IP 패킷을 꺼내고, 패킷에서 TCP 세그먼트를 꺼내 위로 올린다(디캡슐레이션).",
        changed: [["+", "NIC → IP → TCP 언팩"]],
        focus: ["nic", "tcp"],
        entities: [
          ...rxStatic, rxTcp(RX_CAP), rxBuf3(1, 0), rxWinCallout(RX_CAP),
          flow("unpack", [[-1.6, 2.4, 0.7], topOf(RX_NIC, 0.05), topOf(tcp5, 0.05)], "res", "① 프레임 → 패킷 → 세그먼트"),
        ],
        tiles: [
          { label: "1단계", value: "디캡슐레이션 (언팩)", tone: "res" },
          { label: "윈도우 사이즈", value: `${RX_CAP}/${RX_CAP} (비어 있음)`, tone: "l4" },
        ],
      },
      {
        title: "Buf#3 · 윈도우",
        body: "꺼낸 세그먼트 1~5번이 커널 TCP 버퍼(Buf#3)에 순서대로 쌓인다. 전체 7칸 중 비어 있는 나머지 2칸이 바로 윈도우 사이즈다.",
        changed: [["+", "Buf#3에 세그먼트 1~5 적재"], ["~", "윈도우 사이즈 7 → 2"]],
        focus: ["buf3", "tcp"],
        entities: [
          ...rxStatic, tcp5, rxBuf3(1, 5), rxWinCallout(2),
          flow("fill", [topOf(tcp5, 0.05), buf3Center], "l4", "세그먼트 1~5 적재"),
        ],
        tiles: [
          { label: "Buf#3 점유", value: "5칸 (1~5번)" },
          { label: "윈도우 사이즈", value: "2칸 (남은 공간)", tone: "warn" },
        ],
      },
      {
        title: "ACK 6 회신",
        body: "5번까지 정상 수신한 TCP는 송신측에 \"5번까지 받았으니 다음은 6번을 보내라\"는 ACK 6과 현재 윈도우 크기를 돌려보낸다.",
        changed: [["+", "ACK 6 · Win=2 송신"]],
        focus: ["tcp", "nic"],
        entities: [
          ...rxStatic, tcp5, rxBuf3(1, 5), rxWinCallout(2),
          flow("ack6", [topOf(tcp5, 0.05), topOf(RX_NIC, 0.05), [-1.6, 2.4, 0.7]], "res", "③ ACK 6 (Win=2)"),
        ],
        tiles: [
          { label: "회신 ACK", value: "ACK 6 (다음 기대 번호)", tone: "res" },
          { label: "알린 윈도우", value: "2칸", tone: "warn" },
        ],
      },
      {
        title: "recv() · 조립",
        body: "애플리케이션이 recv()로 Buf#3의 세그먼트를 Buf#4로 퍼 올린다(Move). 이때 세그먼트가 조립돼 원래 스트림이 되며, Buf#3에 여유 공간이 생긴다.",
        changed: [["+", "Buf#3 → Buf#4 (Move · 조립)"], ["~", "윈도우 사이즈 2 → 5"]],
        focus: ["buf3", "buf4", "proc"],
        entities: [
          ...rxStatic, tcpAfter, rxBuf3(4, 2), rxWinCallout(5),
          flow("move", [buf3Center, topOf(RX_BUF4, 0.05), topOf(RX_PROC, 0.1)], "l7", "④ recv() = Move · 스트림 조립"),
        ],
        tiles: [
          { label: "동작", value: "Move · 세그먼트 → 스트림 조립", tone: "l7" },
          { label: "확보된 윈도우", value: "5칸", tone: "l4" },
        ],
      },
      {
        title: "윈도우 확보 실험",
        body: isZero
          ? "애플리케이션이 recv()로 한 칸도 퍼 올리지 못해 Buf#3이 가득 찼다. 남은 공간이 0인 Zero Window 상태가 되어 송신까지 멈춘다."
          : `애플리케이션이 recv()로 ${p}칸을 Buf#4로 퍼 올렸다. Buf#3에 ${remain}칸만 남고 ${win}칸의 윈도우 사이즈가 확보돼 다음 데이터를 받을 수 있다.`,
        key: "송신은 분해, 수신은 조립이다. 윈도우 사이즈는 앱이 recv()로 퍼 올려야만 생긴다.",
        changed: isZero
          ? [["~", "윈도우 0 (Zero Window)"], ["+", "수신 정체 발생"]]
          : [["~", `recv() ${p}칸 이동`], ["~", `윈도우 사이즈 ${win}/${RX_CAP}`]],
        controls: ["pulled"],
        focus: isZero ? ["buf3", "tcp"] : ["buf3", "buf4"],
        entities: [
          ...rxStatic, tcpExp, rxBuf3(1 + p, remain, isZero), rxWinCallout(win),
          ...(isZero
            ? []
            : [flow("pull", [buf3Center, topOf(RX_BUF4, 0.05)], "l7", `recv() ${p}칸 Move`)]),
        ],
        tiles: [
          { label: "Buf#3 잔여", value: `${remain}칸`, tone: isZero ? "bad" : "neutral" },
          { label: "윈도우 사이즈", value: isZero ? "0 (Zero Window)" : `${win}칸`, tone: isZero ? "bad" : "l4" },
          { label: "Buf#4 조립", value: `${p}칸 (스트림)`, tone: "l7" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절: send와 recv는 짝이 아니다
type RSize = "1024" | "150" | "100";
const scene7: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "rsize",
      label: "수신측 recv() 크기",
      options: [
        { value: "1024", label: "1024B" },
        { value: "150", label: "150B" },
        { value: "100", label: "100B" },
      ],
    },
  ],
  defaults: { rsize: "1024" },
  steps: ({ rsize }) => {
    const rs = rsize as RSize;
    const tx = host("sender", [-1.4, 5.2], "송신측", { labelPos: "front" });
    const rx = server("receiver", [5.4, -1.0], "수신측", { labelPos: "front" });
    const txTop = topOf(tx, 0.15);
    const rxTop = topOf(rx, 0.15);
    const streamMid: P3 = [2.9, 3.15, 0.55];

    const echoShelf = shelf(
      "stream",
      [0.8, 2.8, 0],
      [
        { text: "5B", tone: "l3" },
        { text: "", tone: "paper" },
        { text: "", tone: "paper" },
        { text: "", tone: "paper" },
        { text: "", tone: "paper" },
        { text: "", tone: "paper" },
      ],
      { cell: 0.72, label: "수신 스트림 버퍼" },
    );

    const stream310 = shelf(
      "stream",
      [0.8, 2.8, 0],
      [
        { text: "10", tone: "l3" },
        { text: "100", tone: "l7" },
        { text: "100", tone: "l7" },
        { text: "200", tone: "l2" },
        { text: "200", tone: "l2" },
        { text: "200", tone: "l2" },
      ],
      { cell: 0.72, label: "이어 붙은 스트림 (총 310B)" },
    );

    const framedShelf = shelf(
      "stream",
      [0.8, 2.8, 0],
      [
        { text: "L|10", tone: "l3" },
        { text: "L|100", tone: "l7" },
        { text: "100", tone: "l7" },
        { text: "L|200", tone: "l2" },
        { text: "200", tone: "l2" },
        { text: "200", tone: "l2" },
      ],
      { cell: 0.72, label: "길이 접두어(L)로 경계 표시" },
    );

    const cfg: Record<RSize, { calls: number; seq: string; first: number; max: number; note: string; tagText: string; tone: Tone }> = {
      "1024": {
        calls: 1,
        seq: "310B",
        first: 310,
        max: 1024,
        note: "recv(…, 1024)를 부르면 3번에 나눠 보낸 10·100·200이 한 번에 310바이트로 들어온다. 어디서 나눴는지는 사라진다.",
        tagText: "1회차 → 310B 통째로",
        tone: "warn",
      },
      "150": {
        calls: 3,
        seq: "150 · 150 · 10",
        first: 150,
        max: 150,
        note: "recv(…, 150)은 최대 150바이트씩 잘라 150·150·10으로 3번 끊어 온다. 횟수가 우연히 3번이지만 send(100)과 send(200)가 한가운데서 찢어진다.",
        tagText: "150 · 150 · 10 (경계 찢김)",
        tone: "bad",
      },
      "100": {
        calls: 4,
        seq: "100 · 100 · 100 · 10",
        first: 100,
        max: 100,
        note: "recv(…, 100)이면 100·100·100·10으로 4번 끊어 온다. send 3번이 recv 4번이 되어 횟수도 경계도 전혀 맞지 않는다.",
        tagText: "100 × 3 + 10 (4회 호출)",
        tone: "bad",
      },
    };
    const c = cfg[rs];
    const rxMeter: Block = {
      ...rx,
      meter: { value: c.first, max: c.max, label: `1회 ${c.first}/${c.max}B`, tone: c.tone },
    };

    return [
      {
        title: "에코의 착각",
        body: "첫 예제인 에코 프로그램은 send(\"Hello\", 5)를 recv(…, 128) 한 번으로 받는다. 그릇이 넉넉해 5바이트가 한 번에 들어가니 send와 recv가 짝인 것처럼 착각한다.",
        changed: [["+", "send(5B) → recv(128B) 한 번에 수신"]],
        entities: [
          tx, rx, echoShelf,
          flow("e1", [txTop, streamMid, rxTop], "req", "Hello (5B)"),
          tag("e-tag", above(rx, 1.0), "128B 그릇에 5B → 짝처럼 보임", "paper"),
        ],
        tiles: [
          { label: "send", value: "1회 (5B)" },
          { label: "recv(128)", value: "1회 (5B 반환)" },
        ],
      },
      {
        title: "한 스트림 310B",
        body: "send(10), send(100), send(200)을 세 번 호출해도 TCP는 경계를 지키지 않는다. 네트워크와 수신 버퍼에는 310바이트짜리 하나의 스트림으로 이어 붙는다.",
        changed: [["+", "send 10 · 100 · 200 → 310B 스트림"]],
        focus: ["sender", "stream"],
        entities: [
          tx, rx, stream310,
          flow("s310", [txTop, streamMid], "req", "10 + 100 + 200 → 310B"),
        ],
        tiles: [
          { label: "send 호출", value: "10 · 100 · 200 (3회)", tone: "req" },
          { label: "수신 OS 버퍼", value: "연속 310B 스트림", tone: "l4" },
        ],
      },
      {
        title: "recv 크기 실험",
        body: c.note,
        key: "send와 recv는 짝이 아니다. recv의 크기는 \"최대 이만큼 끊어 온다\"는 뜻이다.",
        changed: [["~", `recv(${rs}) → ${c.calls}회 (${c.seq})`]],
        controls: ["rsize"],
        focus: ["stream", "receiver"],
        entities: [
          tx, rxMeter, stream310,
          flow("pull", [streamMid, rxTop], c.tone, `recv(${rs}) → ${c.seq}`),
          tag("r-res", above(rx, 1.3), c.tagText, c.tone),
        ],
        tiles: [
          { label: "send 횟수", value: "3회 (10·100·200)" },
          { label: "recv 횟수", value: `${c.calls}회 (${c.seq})`, tone: c.tone },
          { label: "메시지 경계", value: "OS가 보존하지 않음", tone: "bad" },
        ],
      },
      {
        title: "경계는 앱 몫",
        body: "스트림에서 원래 메시지를 복원하려면 애플리케이션 프로토콜이 경계를 직접 표시해야 한다. 앞에 길이를 붙이거나(length prefix) 구분자를 넣는다(보충).",
        changed: [["+", "길이 접두어(L) · 구분자 추가"]],
        focus: ["stream", "receiver"],
        entities: [
          tx, rx, framedShelf,
          flow("parse", [streamMid, rxTop], "res", "길이(L) 보고 3개 메시지 복원"),
          tag("ok", above(rx, 1.0), "10B · 100B · 200B 복원", "l4"),
        ],
        tiles: [
          { label: "경계 표시 (보충)", value: "길이 접두어 · 구분자", tone: "l4" },
          { label: "필수 습관", value: "recv 반환 바이트 수 항상 확인" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절: 문자열 수신과 파싱
const scene8: SceneDef = {
  badge: "문제",
  steps: () => {
    const tx = host("sender", [-1.4, 5.2], "송신측", { sub: "10KB 문자열", labelPos: "front" });
    const kbuf = (pct: number, label: string, tone: Tone, alert = false): Block =>
      box("kbuf", [1.9, 2.2, 0], [1.8, 1.8, 1.05], "l4", "커널 버퍼", {
        emphasis: alert ? "alert" : "normal",
        meter: { value: pct, max: 100, label, tone },
      });
    const app = (alert = false): Block =>
      server("app", [5.3, -1.0], "수신 앱", {
        tone: "l7",
        labelPos: "front",
        emphasis: alert ? "alert" : "normal",
      });
    const acc = (filled: number) =>
      shelf(
        "acc",
        [2.0, 5.0, 0],
        [
          { text: filled >= 1 ? "512B" : "", tone: filled >= 1 ? "l7" : "paper" },
          { text: filled >= 2 ? "1KB" : "", tone: filled >= 2 ? "l7" : "paper" },
          { text: filled >= 3 ? "1KB" : "", tone: filled >= 3 ? "l7" : "paper" },
          { text: filled >= 4 ? "…" : "", tone: filled >= 4 ? "l7" : "paper" },
          { text: filled >= 5 ? "끝\\n" : "", tone: filled >= 5 ? "l4" : "paper" },
        ],
        { cell: 0.78, label: "문자열 조립 버퍼" },
      );

    const k50 = kbuf(50, "도착 512B", "warn");
    const kFull = kbuf(100, "Zero Window (100%)", "bad", true);
    const appOk = app(false);
    const appErr = app(true);
    const c1 = cable("t-k", baseOf(tx), baseOf(k50));
    const c2 = cable("k-a", baseOf(k50), baseOf(appOk));
    const accTop: P3 = [3.95, 5.39, 0.45];

    return [
      {
        title: "짧게 온 recv",
        body: "문자열은 가변 길이다. 수신측이 recv(…, 1024)를 호출해도 도착한 데이터가 512바이트뿐이면 recv는 512바이트만 돌려준다.",
        changed: [["+", "recv(1024) → 512B만 반환"]],
        focus: ["kbuf", "app"],
        entities: [
          tx, k50, appOk, acc(1), c1, c2,
          flow("short", [topOf(k50, 0.15), topOf(appOk, 0.15)], "warn", "recv(1024) → 512B"),
        ],
        tiles: [
          { label: "요청 크기", value: "1024B" },
          { label: "실제 반환", value: "512B (도착분만)", tone: "warn" },
        ],
      },
      {
        title: "합치지 않은 파싱",
        body: "10KB 긴 문자열을 1KB 이하 조각으로 받으면서 합치지 않고 바로 파싱하면 오류가 난다. 네트워크 도착 시점마다 조각이 달라 매번 다르게 깨진다.",
        changed: [["+", "조각 그대로 파싱 → 문자열 깨짐"]],
        focus: ["app"],
        entities: [
          tx, k50, appErr, acc(1), c1, c2,
          flow("bad-p", [topOf(k50, 0.15), topOf(appErr, 0.15)], "bad", "512B 조각 바로 파싱", { fail: true }),
          tag("err-t", above(appErr, 1.0), "매번 다르게 깨짐", "bad"),
        ],
        tiles: [
          { label: "원인", value: "조각을 합치지 않고 파싱", tone: "bad" },
          { label: "증상", value: "기대한 결과와 다르게 깨짐" },
        ],
      },
      {
        title: "모아서 조립",
        body: "recv()가 돌려준 조각들을 조립 버퍼에 누적해 원래 문자열로 합친 뒤, 길이 또는 구분자(\\n 등)를 기준으로 끊어 파싱해야 한다.",
        key: "문자열은 가변 길이다. recv 조각을 모아서 조립한 뒤 파싱해야 깨지지 않는다.",
        changed: [["+", "조립 버퍼에 512B · 1KB … 누적"], ["+", "완성 후 파싱"]],
        focus: ["acc", "app"],
        entities: [
          tx, kbuf(20, "여유 80%", "l4"), appOk, acc(5), c1, c2,
          flow("gather", [topOf(k50, 0.15), accTop, topOf(appOk, 0.15)], "l7", "누적 조립 → 경계 파싱"),
          tag("ok-t", above(appOk, 1.0), "완전한 문자열 파싱", "l4"),
        ],
        tiles: [
          { label: "조립 버퍼", value: "끝(\\n)까지 누적 완료", tone: "l4" },
          { label: "파싱", value: "완성된 단위만 처리", tone: "l7" },
        ],
      },
      {
        title: "파싱 지연 주의",
        body: "문자열 파싱에 CPU를 오래 쓰거나 락을 오래 잡으면 그동안 recv()를 못 호출한다. 커널 버퍼가 가득 차 Zero Window로 이어지므로 수신과 처리를 분리해야 한다.",
        changed: [["~", "파싱 락 대기 → 커널 버퍼 100%"]],
        focus: ["kbuf", "app"],
        entities: [
          tx, kFull, appErr, acc(5), c1, c2,
          flow("stall", [topOf(tx, 0.15), topOf(kFull, 0.15)], "bad", "Zero Window (송신 중단)", { fail: true }),
          tag("lock-t", above(appErr, 1.0), "파싱 CPU · 락 지연", "warn"),
        ],
        tiles: [
          { label: "위험", value: "파싱 지연 → recv 중단", tone: "warn" },
          { label: "결과", value: "Zero Window", tone: "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절: Java는 JVM이 대신한다
type Lang = "cpp" | "java";
const scene9: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "lang",
      label: "개발 환경",
      options: [
        { value: "cpp", label: "C/C++ (네이티브)" },
        { value: "java", label: "Java (JVM · 프레임워크)" },
      ],
    },
  ],
  defaults: { lang: "java" },
  steps: ({ lang }) => {
    const isJava = (lang as Lang) === "java";
    const dev = proc("dev", [-1.1, 5.0, 0], isJava ? "Java 코드" : "C/C++ 코드", {
      footprint: true,
      labelPos: "front",
      sub: isJava ? "클래스 단위" : "바이트 버퍼 직접",
    });
    const mid = box("mid", [2.0, 2.0, 0], [1.9, 1.9, 1.35], isJava ? "l7" : "warn", isJava ? "JVM · 프레임 디코더" : "직접 루프 · 조립", {
      sub: isJava ? "크기 · 경계 대행" : "개발자가 직접 작성",
    });
    const osSock = box("os", [5.2, -1.0, 0], [1.8, 1.8, 1.35], "l4", "OS TCP 소켓", {
      icon: "socket",
      sub: "바이트 스트림",
      labelPos: "front",
    });
    const links = [cable("d-m", baseOf(dev), baseOf(mid)), cable("m-o", baseOf(mid), baseOf(osSock))];

    return [
      {
        title: "C/C++ 직접 확인",
        body: "네이티브(C/C++) 개발자는 send로 기대한 만큼 나갔는지, recv(1024) 중 실제로 얼마가 왔는지 반환값을 매번 확인하며 루프로 조립해야 한다.",
        changed: [["+", "C/C++: 반환 바이트 직접 검사"]],
        focus: ["dev", "mid"],
        entities: [
          proc("dev", [-1.1, 5.0, 0], "C/C++ 코드", { footprint: true, labelPos: "front", sub: "직접 크기 확인" }),
          box("mid", [2.0, 2.0, 0], [1.9, 1.9, 1.35], "warn", "직접 루프 · 버퍼", { sub: "512B? 다시 recv()" }),
          osSock, ...links,
          flow("cpp-io", [topOf(osSock, 0.15), topOf(mid, 0.15), topOf(dev, 0.1)], "warn", "반환값 확인 · 반복 recv"),
        ],
        tiles: [
          { label: "C/C++", value: "send/recv 크기 직접 관리", tone: "warn" },
        ],
      },
      {
        title: "대행 계층 비교",
        body: isJava
          ? "Java에서는 클래스(객체) 단위로 사고하고, 세부 크기·경계 관리는 JVM 위의 직렬화 API(readFully 등)나 Netty 프레임 디코더 같은 계층이 대신한다."
          : "C/C++에서는 별도 미들웨어가 없으면 개발자가 직접 바이트 수 확인과 버퍼 조립 루프를 작성해야 한다.",
        changed: isJava
          ? [["~", "JVM · 프레임워크가 크기 확인 대행"]]
          : [["~", "개발자가 직접 바이트 루프 구현"]],
        controls: ["lang"],
        focus: ["mid", "dev"],
        entities: [
          dev, mid, osSock, ...links,
          flow("io", [topOf(osSock, 0.15), topOf(mid, 0.15), topOf(dev, 0.1)], isJava ? "l7" : "warn", isJava ? "클래스 · 프레임 단위로 전달" : "남은 바이트 수동 조립"),
          tag("role", above(mid, 1.0), isJava ? "런타임 · 프레임워크 대행" : "개발자 직접 구현", isJava ? "l7" : "warn"),
        ],
        tiles: [
          { label: "선택 환경", value: isJava ? "Java" : "C/C++", tone: isJava ? "l7" : "warn" },
          { label: "크기 · 경계 처리", value: isJava ? "JVM · 직렬화 · Netty 대행" : "개발자가 직접 작성" },
        ],
      },
      {
        title: "바닥은 같은 스트림",
        body: "Java의 Socket InputStream.read() 역시 요청보다 적게 읽을 수 있는 TCP 스트림이다. 차이는 스트림 경계 조립을 개발자가 직접 하느냐, 위 계층이 대신 하느냐뿐이다(확인 필요 보충).",
        key: "TCP 소켓은 언어와 무관하게 스트림이다. 차이는 조립을 직접 하느냐, 위 계층이 대신 하느냐다.",
        changed: [["+", "OS TCP 소켓 = 항상 바이트 스트림"]],
        focus: ["os"],
        entities: [
          dev, mid, osSock, ...links,
          callout("os-note", [7.0, -0.1, 0.8], [8.2, -1.1, 1.3], "하부 TCP 소켓 = 바이트 스트림", "l4"),
          flow("stream-in", [topOf(osSock, 0.15), topOf(mid, 0.15)], "l4", "바이트 스트림"),
        ],
        tiles: [
          { label: "하부 TCP", value: "언어와 무관하게 바이트 스트림", tone: "l4" },
          { label: "Java 확인 필요", value: "InputStream.read()도 부분 수신 가능", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const jApp = proc("java", [-1.4, 4.9, 0], "Java 앱", { sub: "클래스 단위", footprint: true, labelPos: "front" });
    const jvm = (tone: Tone, sub: string, alert = false): Block =>
      server("jvm", [1.9, 1.9, 0], "JVM / JRE", {
        size: [1.9, 1.9, 1.8],
        tone,
        sub,
        emphasis: alert ? "alert" : "normal",
      });
    const osNet = box("os", [5.2, -1.0, 0], [1.8, 1.8, 1.2], "l3", "OS · 네트워크", {
      icon: "nic",
      labelPos: "front",
    });
    const jni = box("jni", [3.6, 5.2, 0], [1.7, 1.5, 0.9], "warn", "JNI · 네이티브", {
      sub: "C/C++ 모듈",
      labelPos: "front",
    });

    const jvmNorm = jvm("l7", "C++ 구현");
    const jvmCrash = jvm("bad", "런타임 충돌", true);
    const jvmSwap = jvm("l4", "검증된 JRE로 교체");
    const links = [
      cable("j-v", baseOf(jApp), baseOf(jvmNorm)),
      cable("v-o", baseOf(jvmNorm), baseOf(osNet)),
    ];

    return [
      {
        title: "Q1·Q2 요약",
        body: "recv 크기는 프로그래머나 프레임워크가 정하는 \"최대 끊어 올 크기\"다. 긴 문자열이 매번 다르게 깨진다면 끊어 받은 조각을 조립하지 않고 바로 파싱했기 때문이다.",
        changed: [["+", "recv 크기 = 앱·프레임워크 결정"], ["+", "긴 문자열 = 조립 후 파싱"]],
        focus: ["java", "os"],
        entities: [
          jApp, jvmNorm, osNet, ...links,
          flow("q12", [topOf(osNet, 0.15), topOf(jvmNorm, 0.15), topOf(jApp, 0.1)], "res", "스트림 → 조립 후 파싱"),
        ],
        tiles: [
          { label: "Q1. recv 크기", value: "프로그래머 · 프레임워크가 지정" },
          { label: "Q2. 문자열 깨짐", value: "조각 미조립 파싱 원인", tone: "warn" },
        ],
      },
      {
        title: "Q3: JVM 충돌",
        body: "JVM 자체에서 충돌이 나면 Java 언어 수준에서는 처리할 수 없다. C++로 만들어진 JVM 런타임 계층 내부의 문제이기 때문이다.",
        changed: [["+", "JVM 런타임 충돌"], ["~", "Java 코드로 제어 불가"]],
        focus: ["jvm"],
        entities: [
          jApp, jvmCrash, osNet, ...links,
          tag("crash", above(jvmCrash, 1.0), "JVM 충돌 (Java 처리 불가)", "bad"),
        ],
        tiles: [
          { label: "충돌 위치", value: "JVM 내부 (C++ 런타임)", tone: "bad" },
          { label: "Java 코드 대응", value: "불가", tone: "bad" },
        ],
      },
      {
        title: "JNI 우회 한계",
        body: "깊이 들어가려면 JNI로 C/C++ 네이티브 모듈을 붙일 수 있다. 하지만 안정성·보안 위험이 크고, Android 등에서도 샌드박스와 OS 내부 접근 제약이 있어 실무에서는 잘 쓰지 않는다.",
        changed: [["+", "JNI 네이티브 연결 (보안·안정성 부담)"]],
        focus: ["jvm", "jni"],
        entities: [
          jApp, jvmCrash, osNet, jni, ...links,
          cable("v-jni", baseOf(jvmCrash), baseOf(jni), { style: "dashed", tone: "warn" }),
          flow("to-jni", [topOf(jvmCrash, 0.1), topOf(jni, 0.15)], "warn", "JNI 호출 (위험 부담)"),
        ],
        tiles: [
          { label: "JNI 우회", value: "보안 · 안정성 위험으로 기피", tone: "warn" },
          { label: "Android (보충)", value: "NDK 가능하나 샌드박스·내부 제약" },
        ],
      },
      {
        title: "JVM·JRE 교체",
        body: "실무에서 가장 흔한 해법은 서버 환경에서 언어 버전과 맞는 검증된 JVM/JRE로 교체하거나 버전을 바꾸는 것이다. 패킷 분석이 필요하면 내부 압축 해제 옵션도 함께 확인한다.",
        key: "JVM 충돌은 JNI보다 검증된 JVM/JRE 버전 교체로 푸는 것이 실무의 정석이다.",
        changed: [["~", "JVM/JRE 교체 · 버전 변경"], ["+", "통신 정상화"]],
        focus: ["jvm"],
        entities: [
          jApp, jvmSwap, osNet, ...links,
          flow("ok-io", [topOf(jApp, 0.1), topOf(jvmSwap, 0.15), topOf(osNet, 0.15)], "res", "안정화된 통신"),
          tag("swap-ok", above(jvmSwap, 1.0), "검증된 JRE 조합 적용", "l4"),
        ],
        tiles: [
          { label: "실무 해법", value: "JVM / JRE 교체 · 버전 조정", tone: "l4" },
          { label: "패킷 분석 팁", value: "JVM 내부 압축 해제 옵션 확인" },
        ],
      },
    ];
  },
};

export const tcpIo: LessonScenes = {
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
  fallback: scene6,
};
