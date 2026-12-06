// 12강 TCP와 UDP, 포트 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Entity, LessonScenes, P3, SceneDef, Slot, Step, Tone } from "../types";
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
  proc,
  router,
  server,
  shelf,
  sock,
  sw,
  tag,
  topOf,
} from "../kit";

// =========================================================================== 1절: L4와 TCP/IP라는 표기
const s1Nic = box("hw-nic", [0, 0, 0], [4.6, 3.2, 0.55], "l2", undefined, { icon: "nic", footprint: false });
const s1Ip = box("l3-ip", [0, 0, 1.05], [4.6, 3.2, 0.55], "l3", undefined, { footprint: false });
const s1Tcp = box("l4-tcp", [0, 0, 2.1], [2.15, 3.2, 0.55], "l4", "TCP", { footprint: false });
const s1Udp = box("l4-udp", [2.45, 0, 2.1], [2.15, 3.2, 0.55], "l4", "UDP", { footprint: false });
const s1Http = box("l7-http", [0, 0, 3.2], [4.6, 3.2, 0.45], "l7", "HTTP", { footprint: false });
const s1Legend = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.6, 0.3, z], [6.1, -0.7, z], text, tone);

const s1Stack: Entity[] = [
  s1Nic,
  s1Ip,
  s1Tcp,
  s1Udp,
  s1Http,
  s1Legend("lg-l7", 3.42, "유저 모드 · HTTP (L7)", "l7"),
  s1Legend("lg-l4", 2.38, "커널 · L4 TCP / UDP", "l4"),
  s1Legend("lg-l3", 1.32, "커널 · L3 IP (베이스)", "l3"),
  s1Legend("lg-l2", 0.28, "하드웨어 · NIC (L1~L2)", "l2"),
];

const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "구현 3층",
      body: "컴퓨터 구현 관점에서 L1~L2는 하드웨어(NIC), L3~L4는 커널, 그 위는 유저 모드다. L2까지는 물리적 특성이고 L3 IP부터 논리 영역으로 넘어간다.",
      changed: [["+", "하드웨어(L1~L2) · 커널(L3~L4) · 유저 모드(L7)"]],
      entities: s1Stack,
      tiles: [
        { label: "L1~L2", value: "하드웨어 · NIC", tone: "l2" },
        { label: "L3~L4", value: "커널 (IP · TCP/UDP)", tone: "l4" },
      ],
    },
    {
      title: "TCP/IP 표기",
      body: "TCP/IP는 \"L4 TCP / L3 IP\"를 분수처럼 한 줄로 적은 표기다. TCP가 IP를 베이스 프로토콜로 삼아 그 위에서 동작한다는 뜻이다.",
      key: "TCP/IP = IP를 베이스 프로토콜로 쓰는 TCP.",
      changed: [["+", "TCP → IP 의존 흐름"]],
      focus: ["l4-tcp", "l3-ip"],
      entities: [
        ...s1Stack,
        flow("tcp-ip", [[1.1, 1.6, 2.65], [1.1, 1.6, 1.6]], "l4", "TCP / IP"),
      ],
      tiles: [
        { label: "상위 (L4)", value: "TCP", tone: "l4" },
        { label: "베이스 (L3)", value: "IP", tone: "l3" },
      ],
    },
    {
      title: "HTTP의 베이스",
      body: "L7의 대표인 HTTP는 특별한 이유가 없는 한 TCP/IP를 베이스 프로토콜로 쓴다. 애플리케이션 성격을 가장 가까이서 대변하는 계층이 L4다.",
      changed: [["+", "HTTP → TCP → IP"]],
      focus: ["l7-http", "l4-tcp", "l3-ip"],
      entities: [
        ...s1Stack,
        flow("http-tcp", [[1.1, 1.6, 3.65], [1.1, 1.6, 2.65], [1.1, 1.6, 1.6]], "l7", "HTTP over TCP/IP"),
      ],
      tiles: [
        { label: "HTTP/1.1 · 2", value: "베이스: TCP/IP", tone: "l4" },
      ],
    },
    {
      title: "UDP · HTTP/3",
      body: "L4의 또 다른 대표인 UDP를 베이스로 쓰는 HTTP/3(QUIC)도 등장했다. 그래도 당분간 기본은 TCP이므로 TCP의 작동 원리를 먼저 익힌다.",
      changed: [["~", "HTTP/3 → UDP/IP (QUIC)"]],
      focus: ["l7-http", "l4-udp", "l3-ip"],
      entities: [
        ...s1Stack,
        flow("http-udp", [[3.5, 1.6, 3.65], [3.5, 1.6, 2.65], [3.5, 1.6, 1.6]], "warn", "HTTP/3 (QUIC · UDP/IP)"),
      ],
      tiles: [
        { label: "HTTP/3", value: "UDP 기반 QUIC (보충)", tone: "warn" },
        { label: "기본 학습", value: "TCP 우선", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 2절: TCP: 연결 지향 전송 제어
type TcpCond = "ok" | "loss" | "full";
const s2Tx = host("tx", [-1.3, 5.2], "송신자", { labelPos: "front" });
const s2Fw = box("fw", [2.0, 2.1, 0], [1.7, 1.7, 1.2], "neutral", "방화벽 · 라우터", {
  icon: "firewall",
  sub: "Stateful Inspection",
});
const s2RxBase = server("rx", [5.3, -1.0], "수신자", { labelPos: "front" });
const s2TxTop = topOf(s2Tx, 0.15);
const s2FwTop = topOf(s2Fw, 0.25);
const s2RxTop = topOf(s2RxBase, 0.15);
const s2Path: P3[] = [s2TxTop, s2FwTop, s2RxTop];
const s2Cables: Entity[] = [
  cable("tx-fw", baseOf(s2Tx), baseOf(s2Fw)),
  cable("fw-rx", baseOf(s2Fw), baseOf(s2RxBase)),
];

const scene2: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "cond",
      label: "수신자 · 구간 상황",
      options: [
        { value: "ok", label: "정상 (여유 있음)" },
        { value: "loss", label: "2번 유실 (재전송)" },
        { value: "full", label: "버퍼 가득 (Window 0)" },
      ],
    },
  ],
  defaults: { cond: "ok" },
  steps: ({ cond }) => {
    const c = cond as TcpCond;
    const mkRx = (val: number, label: string, tone: Tone, alert = false) => ({
      ...s2RxBase,
      emphasis: alert ? ("alert" as const) : ("normal" as const),
      meter: { value: val, max: 8, label, tone },
    });

    const seqShelf = (slots: Slot[]) =>
      shelf("seq-buf", [1.5, 5.6, 0], slots, { cell: 0.9, label: "수신 순서" });

    const condStep = (): Step => {
      if (c === "full") {
        return {
          title: "수신자 상황",
          body: "수신자 버퍼가 가득 차 Window size가 0이면 송신자는 보내고 싶어도 못 보낸다. \"느리다\"의 원인이 송신자가 아니라 수신자 준비 부족일 수 있다.",
          key: "느리게 오는 건지, 안 보내는 건지, 못 보내는 건지 구별해야 한다.",
          changed: [["~", "수신 버퍼 8/8 (Window 0)"], ["-", "송신 중단"]],
          controls: ["cond"],
          focus: ["rx", "tx"],
          entities: [
            s2Tx,
            s2Fw,
            mkRx(8, "Window 0", "bad", true),
            ...s2Cables,
            flow("blocked", [s2TxTop, s2FwTop], "bad", "전송 불가 (대기)", { fail: true }),
            tag("win0", above(s2RxBase, 1.0), "Window = 0", "bad"),
          ],
          tiles: [
            { label: "흐름 제어", value: "Window 0 (포화)", tone: "bad" },
            { label: "송신 상태", value: "못 보냄 (대기)", tone: "warn" },
          ],
        };
      }
      if (c === "loss") {
        return {
          title: "수신자 상황",
          body: "중간에서 2번 세그먼트가 유실되면 TCP가 이를 알아채고 재전송 절차를 밟는다. 다만 순서·유실은 무한정이 아니라 \"일정 수준까지\"만 보장한다.",
          key: "순서 변경·유실은 재전송으로 일정 수준까지 보장한다.",
          changed: [["-", "seq 2 유실"], ["+", "seq 2 재전송"]],
          controls: ["cond"],
          focus: ["fw", "tx", "seq-buf"],
          entities: [
            s2Tx,
            s2Fw,
            mkRx(4, "재전송 대기", "warn"),
            ...s2Cables,
            seqShelf([
              { text: "1", tone: "l4" },
              { text: "?", tone: "bad" },
              { text: "3", tone: "warn" },
            ]),
            flow("drop", [s2TxTop, s2FwTop], "bad", "seq 2 유실", { fail: true }),
            flow("retrans", [s2TxTop, [2.0, 2.1, 2.5], s2RxTop], "warn", "재전송 seq 2"),
          ],
          tiles: [
            { label: "구간 상태", value: "혼잡 · 유실", tone: "warn" },
            { label: "TCP 대응", value: "재전송 (일정 수준)", tone: "l4" },
          ],
        };
      }
      return {
        title: "수신자 상황",
        body: "수신자 버퍼에 여유(Window > 0)가 있고 구간이 정상이라면 송신자는 받을 수 있는 양만큼 차례대로 세그먼트를 보낸다.",
        key: "TCP는 수신자 상황을 고려해 받을 수 있는 만큼만 보낸다.",
        changed: [["+", "Window 여유 확인 → 정상 전송"]],
        controls: ["cond"],
        focus: ["tx", "rx"],
        entities: [
          s2Tx,
          s2Fw,
          mkRx(3, "버퍼 3/8", "l4"),
          ...s2Cables,
          seqShelf([
            { text: "1", tone: "l4" },
            { text: "2", tone: "l4" },
            { text: "3", tone: "l4" },
          ]),
          flow("ok", s2Path, "l4", "seq 1 · 2 · 3"),
        ],
        tiles: [
          { label: "흐름 제어", value: "Window 여유 (3/8)", tone: "l4" },
          { label: "송신 상태", value: "정상 전송", tone: "res" },
        ],
      };
    };

    return [
      {
        title: "가상 회선",
        body: "TCP의 연결은 가상 회선(virtual circuit)이라는 논리적 세션이다. 연결에는 상태가 따라오며, 방화벽은 상태 변화가 정상인지 검사(Stateful Inspection)한다.",
        changed: [["+", "가상 회선 · 상태 추적 방화벽"]],
        focus: ["vc", "fw"],
        entities: [
          s2Tx,
          s2Fw,
          s2RxBase,
          ...s2Cables,
          {
            kind: "link",
            id: "vc",
            from: [s2TxTop[0], s2TxTop[1], s2TxTop[2] + 0.9],
            to: [s2RxTop[0], s2RxTop[1], s2RxTop[2] + 0.2],
            style: "virtual",
            tone: "l4",
            label: "가상 회선 (상태 있음)",
          },
          tag("st-tx", above(s2Tx, 1.0), "연결 완료", "l4"),
          tag("st-rx", above(s2RxBase, 1.0), "연결 완료", "l4"),
        ],
        tiles: [
          { label: "연결 구현", value: "순서번호 + 상태", tone: "l4" },
          { label: "보안 검사", value: "Stateful Inspection" },
        ],
      },
      {
        title: "순서번호 전송",
        body: "가상 회선은 순서번호(sequence number)로 구현된다. 실제 순서번호는 보낸 세그먼트의 바이트 크기만큼 증가하며, 수신 측은 이 번호로 순서를 맞춘다.",
        changed: [["+", "세그먼트 seq 1, 2, 3"]],
        focus: ["tx", "seq-buf"],
        entities: [
          s2Tx,
          s2Fw,
          mkRx(3, "버퍼 3/8", "l4"),
          ...s2Cables,
          seqShelf([
            { text: "1", tone: "l4" },
            { text: "2", tone: "l4" },
            { text: "3", tone: "l4" },
          ]),
          flow("seq-go", s2Path, "req", "seq 1 → 2 → 3"),
        ],
        tiles: [
          { label: "증가 단위", value: "보낸 바이트 크기" },
          { label: "순서 보장", value: "일정 수준까지", tone: "l4" },
        ],
      },
      condStep(),
    ];
  },
};

// =========================================================================== 3절: UDP: 배려 없는 대신 빠르다
const s3Srv = server("srv", [-1.5, 5.0], "생중계 · 게임 서버", { labelPos: "front" });
const s3Net = cloud("net", [1.9, 2.0], "네트워크");
const s3Fast = host("fast", [5.3, -1.6], "플레이어 A", { sub: "정상 구간", labelPos: "front" });
const s3Slow = host("slow", [5.8, 2.4], "플레이어 B", { sub: "손실 · 지연 구간", labelPos: "front" });
const s3SrvTop = topOf(s3Srv, 0.15);
const s3NetTop = topOf(s3Net, 0.2);
const s3FastTop = topOf(s3Fast, 0.15);
const s3SlowTop = topOf(s3Slow, 0.15);

const scene3: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "proto",
      label: "전송 방식 비교",
      options: [
        { value: "udp", label: "UDP (배려 없음 · 빠름)" },
        { value: "tcp", label: "TCP (재전송 · 대기)" },
      ],
    },
  ],
  defaults: { proto: "udp" },
  steps: ({ proto }) => {
    const isUdp = proto === "udp";
    const c1 = [cable("s-n", baseOf(s3Srv), baseOf(s3Net)), cable("n-f", baseOf(s3Net), baseOf(s3Fast))];
    const c2 = [...c1, cable("n-s", baseOf(s3Net), baseOf(s3Slow), { style: "dashed" })];

    const streamShelf = shelf(
      "frames",
      [1.2, 5.4, 0],
      isUdp
        ? [
            { text: "F1", tone: "res" },
            { text: "유실", tone: "bad" },
            { text: "F3", tone: "res" },
            { text: "F4", tone: "res" },
          ]
        : [
            { text: "F1", tone: "l4" },
            { text: "재전송", tone: "warn" },
            { text: "대기", tone: "neutral" },
            { text: "대기", tone: "neutral" },
          ],
      { cell: 0.95, label: "수신 화면" },
    );

    return [
      {
        title: "대기 없는 전송",
        body: "UDP는 비연결형 프로토콜이다. 수신자가 받을 수 있는지 따지지 않고 기다림(wait) 없이 무조건 보내므로 TCP보다 기본적으로 빠르다.",
        changed: [["+", "연결 절차·수신 확인 생략"]],
        entities: [
          s3Srv,
          s3Net,
          s3Fast,
          ...c1,
          flow("udp-go", [s3SrvTop, s3NetTop, s3FastTop], "req", "F1 · F2 · F3 (즉시 전송)", { dur: 1.2 }),
          tag("no-wait", above(s3Srv, 1.0), "wait 없음", "l4"),
        ],
        tiles: [
          { label: "연결", value: "비연결형" },
          { label: "전송 제어", value: "없음 (빠름)", tone: "res" },
        ],
      },
      {
        title: "생중계 유실",
        body: isUdp
          ? "야구 생중계 중 2번 조각이 빠져도 UDP는 찾으러 가지 않고 3·4번을 바로 재생한다. 잠깐 깍두기가 생겨도 실시간 화면이 멈추지 않는다."
          : "같은 손실이 TCP에서 나면 2번을 다시 받아올 때까지 3·4번을 붙잡고 기다린다. 완벽히 맞추려다 생중계 화면이 멈춘다.",
        key: isUdp ? "조금 잃더라도 멈추지 않는 실시간이 중요하면 UDP." : "TCP는 순서·유실 보정 때문에 대기(wait)가 생긴다.",
        changed: isUdp
          ? [["-", "F2 유실 무시"], ["+", "F3 · F4 즉시 재생"]]
          : [["-", "F2 유실"], ["~", "F3 · F4 대기 (화면 멈춤)"]],
        controls: ["proto"],
        focus: ["frames", "fast"],
        entities: [
          s3Srv,
          s3Net,
          s3Fast,
          ...c1,
          streamShelf,
          flow("loss-f2", [s3SrvTop, s3NetTop], "bad", "F2 유실", { fail: true }),
          flow(
            "after-f2",
            [s3NetTop, s3FastTop],
            isUdp ? "res" : "warn",
            isUdp ? "F3 · F4 계속 재생" : "F2 재전송 대기",
          ),
        ],
        tiles: [
          { label: "프로토콜", value: isUdp ? "UDP" : "TCP", tone: isUdp ? "res" : "warn" },
          { label: "실시간 화면", value: isUdp ? "유지 (잠깐 깨짐)" : "멈춤 (대기)", tone: isUdp ? "res" : "bad" },
        ],
      },
      {
        title: "하향 평준화",
        body: isUdp
          ? "게임 이동 데이터를 UDP로 보내면 플레이어 B의 이동 패킷 일부가 빠져도 B만 툭툭 끊길 뿐, 서버와 플레이어 A는 지연 없이 반응한다."
          : "이동 데이터를 TCP로 보정하려 들면 느린 플레이어 B를 기다리느라 서버 반응이 처지고, 멀쩡한 플레이어 A까지 함께 느려지는 하향 평준화가 일어난다.",
        key: "게임 서버는 TCP와 UDP를 섞어 써서 느린 한 명에 의한 하향 평준화를 막는다.",
        changed: isUdp
          ? [["+", "A 정상 유지 · B 손실 무시"]]
          : [["~", "B 재전송 대기 → 서버 · A 동반 지연"]],
        controls: ["proto"],
        focus: isUdp ? ["fast", "slow"] : ["srv", "slow", "fast"],
        entities: [
          { ...s3Srv, emphasis: isUdp ? "normal" : "alert" },
          s3Net,
          s3Fast,
          s3Slow,
          ...c2,
          flow("to-a", [s3SrvTop, s3NetTop, s3FastTop], isUdp ? "res" : "warn", isUdp ? "즉시 반응" : "반응 지연"),
          flow("to-b", [s3SrvTop, s3NetTop, s3SlowTop], isUdp ? "warn" : "bad", isUdp ? "일부 손실 무시" : "보정 대기"),
          tag("res-a", above(s3Fast, 1.0), isUdp ? "쾌적" : "하향 평준화", isUdp ? "res" : "bad"),
        ],
        tiles: [
          { label: "플레이어 A", value: isUdp ? "정상 속도" : "함께 느려짐", tone: isUdp ? "res" : "bad" },
          { label: "플레이어 B", value: isUdp ? "순간이동 (손실)" : "재전송 대기", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절: 포트 번호는 무엇의 식별자인가
const s4Fw = box("fw", [-1.6, 4.9, 0], [1.6, 1.6, 1.3], "warn", "방화벽", { icon: "firewall", labelPos: "front" });
const s4Rt = router("rt", [1.1, 2.7], "라우터", { labelPos: "front" });
const s4Sw = sw("sw", [3.7, 0.5], "L2 스위치", { labelPos: "front" });
const s4Web = server("web", [6.4, -1.8], "웹 서버", { sub: "IP · 호스트", labelPos: "front" });
const s4Proc = proc("web-proc", [6.75, -1.45, 2.2], "웹 프로세스", { sub: ":80" });
const s4Nic = box("web-nic", [5.2, -0.4, 0], [0.95, 0.95, 0.45], "l2", "NIC", { icon: "nic", labelPos: "front" });
const s4Cables: Entity[] = [
  cable("fw-rt", baseOf(s4Fw), baseOf(s4Rt)),
  cable("rt-sw", baseOf(s4Rt), baseOf(s4Sw)),
  cable("sw-nic", baseOf(s4Sw), baseOf(s4Nic)),
  cable("nic-web", baseOf(s4Nic), baseOf(s4Web)),
];

const scene4: SceneDef = {
  badge: "비교",
  steps: () => [
    {
      title: "계층별 식별자",
      body: "L2 MAC 주소는 NIC에, L3 IP 주소는 호스트에 부여한다. 그렇다면 L4 포트 번호는 무엇의 식별자인가? 답에 따라 그 사람의 직무가 드러난다.",
      changed: [["+", "MAC → NIC · IP → 호스트 · Port → ?"]],
      focus: ["web-nic", "web", "web-proc"],
      entities: [
        s4Fw,
        s4Rt,
        s4Sw,
        s4Nic,
        s4Web,
        { ...s4Proc, label: "?", sub: "L4 포트" },
        ...s4Cables,
        tag("id-l2", above(s4Nic, 0.9), "L2 MAC", "l2"),
        tag("id-l3", above(s4Web, 1.2), "L3 IP", "l3"),
      ],
      tiles: [
        { label: "L2 MAC", value: "NIC", tone: "l2" },
        { label: "L3 IP", value: "호스트", tone: "l3" },
        { label: "L4 포트", value: "직무마다 다름", tone: "l4" },
      ],
    },
    {
      title: "서비스 관점",
      body: "네트워크 인프라 관리자는 포트를 \"서비스\"로 본다. 방화벽에서 웹 서비스를 열려면 TCP 80, 8080, 443처럼 여러 포트를 서비스 단위로 묶어 열기 때문이다.",
      changed: [["~", "방화벽 관점: 포트 = 서비스"]],
      focus: ["fw"],
      entities: [
        s4Fw,
        s4Rt,
        s4Sw,
        s4Nic,
        s4Web,
        s4Proc,
        ...s4Cables,
        flow("fw-allow", [topOf(s4Fw, 0.2), topOf(s4Rt, 0.2)], "res", "TCP 80 · 8080 · 443 허용"),
        tag("fw-role", above(s4Fw, 1.0), "포트 = 서비스", "warn"),
      ],
      tiles: [
        { label: "답변자", value: "네트워크 인프라 관리자" },
        { label: "포트의 의미", value: "서비스 (80 · 8080 · 443)", tone: "warn" },
      ],
    },
    {
      title: "인터페이스",
      body: "LAN 케이블을 시공하는 포설 작업자에게 포트는 L2 스위치의 물리 \"인터페이스\" 번호다. 스위치 구멍에 선을 꽂고 1번, 2번 라벨을 붙인다.",
      changed: [["~", "L2 스위치 관점: 포트 = 물리 인터페이스"]],
      focus: ["sw", "phy-ports"],
      entities: [
        s4Fw,
        s4Rt,
        s4Sw,
        s4Nic,
        s4Web,
        s4Proc,
        ...s4Cables,
        shelf(
          "phy-ports",
          [3.6, 2.8, 0],
          [
            { text: "1", tone: "l2" },
            { text: "2", tone: "l2" },
            { text: "3", tone: "paper" },
            { text: "4", tone: "paper" },
          ],
          { cell: 0.78, label: "스위치 포트" },
        ),
        tag("sw-role", above(s4Sw, 1.0), "포트 = 인터페이스", "l2"),
      ],
      tiles: [
        { label: "답변자", value: "포설 작업자 · H/W" },
        { label: "포트의 의미", value: "물리 인터페이스 번호", tone: "l2" },
      ],
    },
    {
      title: "프로세스",
      body: "엔드포인트 호스트 안으로 들어오면 포트 번호는 소켓을 소유한 \"프로세스\" 식별자다. 세 답 모두 자기 자리에서는 맞지만, 엔드포인트 기준 정답은 프로세스다.",
      key: "엔드포인트 호스트에서 포트 번호는 프로세스 식별자다.",
      changed: [["~", "엔드포인트 관점: 포트 = 프로세스"]],
      focus: ["web", "web-proc"],
      entities: [
        s4Fw,
        s4Rt,
        s4Sw,
        s4Nic,
        s4Web,
        s4Proc,
        ...s4Cables,
        flow("to-proc", [topOf(s4Sw, 0.2), topOf(s4Nic, 0.2), topOf(s4Proc, 0.1)], "l4", "포트 80 → 프로세스"),
        tag("dev-role", above(s4Proc, 0.9), "포트 = 프로세스", "l7"),
      ],
      tiles: [
        { label: "답변자", value: "개발자 (엔드포인트)" },
        { label: "결론", value: "포트 = 프로세스 식별자", tone: "l7" },
      ],
    },
  ],
};

// =========================================================================== 5절: TCP·UDP 헤더와 플래그
const s5TcpPort = box("tcp-port", [0, 0, 2.55], [4.6, 2.2, 0.45], "l4", undefined, { footprint: false });
const s5TcpSeq = box("tcp-seq", [0, 0, 1.7], [4.6, 2.2, 0.45], "l3", undefined, { footprint: false });
const s5TcpFlg = box("tcp-flg", [0, 0, 0.85], [2.2, 2.2, 0.45], "warn", undefined, { footprint: false });
const s5TcpWin = box("tcp-win", [2.4, 0, 0.85], [2.2, 2.2, 0.45], "bad", undefined, { footprint: false });
const s5TcpOpt = box("tcp-opt", [0, 0, 0], [4.6, 2.2, 0.45], "neutral", undefined, { footprint: false });

const s5UdpPort = box("udp-port", [0, 0, 1.7], [4.6, 2.2, 0.45], "l4", undefined, { footprint: false });
const s5UdpMeta = box("udp-meta", [0, 0, 0.85], [4.6, 2.2, 0.45], "neutral", undefined, { footprint: false });
const s5UdpData = box("udp-data", [0, 0, 0], [4.6, 2.2, 0.45], "l7", undefined, { footprint: false });

const s5Call = (id: string, anchorZ: number, labelZ: number, text: string, tone: Tone): Entity =>
  callout(id, [4.6, 0.3, anchorZ], [6.0, -0.7, labelZ], text, tone);

const s5TcpAll: Entity[] = [
  s5TcpOpt,
  s5TcpFlg,
  s5TcpWin,
  s5TcpSeq,
  s5TcpPort,
  s5Call("c-port", 2.78, 3.25, "Src / Dst Port (각 16비트)", "l4"),
  s5Call("c-seq", 1.92, 2.05, "Seq / Ack Number (쌍)", "l3"),
  s5Call("c-fw", 1.08, 0.85, "Flags(좌) · Window size(우)", "bad"),
  s5Call("c-opt", 0.22, -0.35, "Checksum · Urgent · Options", "neutral"),
];

const s5UdpAll: Entity[] = [
  s5UdpData,
  s5UdpMeta,
  s5UdpPort,
  s5Call("u-port", 1.92, 2.25, "Src / Dst Port (각 16비트)", "l4"),
  s5Call("u-meta", 1.08, 1.05, "Length · Checksum (분석용)", "neutral"),
  s5Call("u-data", 0.22, -0.15, "데이터 (전송 제어 없음)", "l7"),
];

const mkFlagsShelf = (highlightRst: boolean) =>
  shelf(
    "flags",
    [-1.1, 3.6, 0],
    [
      { text: "CWR", tone: highlightRst ? "neutral" : "l3" },
      { text: "ECE", tone: highlightRst ? "neutral" : "l3" },
      { text: "URG", tone: highlightRst ? "neutral" : "l7" },
      { text: "ACK", tone: highlightRst ? "neutral" : "l4" },
      { text: "PSH", tone: highlightRst ? "neutral" : "l7" },
      { text: "RST", tone: highlightRst ? "bad" : "l4" },
      { text: "SYN", tone: highlightRst ? "neutral" : "l4" },
      { text: "FIN", tone: highlightRst ? "neutral" : "l4" },
    ],
    { cell: 0.85, label: "TCP 플래그 8개" },
  );

const scene5: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "hdr",
      label: "헤더 구조 비교",
      options: [
        { value: "tcp", label: "TCP 헤더 (전송 제어)" },
        { value: "udp", label: "UDP 헤더 (4칸)" },
      ],
    },
  ],
  defaults: { hdr: "tcp" },
  steps: ({ hdr }) => {
    const isTcp = hdr === "tcp";
    return [
      {
        title: "헤더 비교",
        body: isTcp
          ? "TCP는 전송 제어를 하므로 헤더가 복잡하다. 일련번호(Seq/Ack), 8개 플래그, Window size가 핵심이다."
          : "UDP 헤더는 Source/Destination Port, Length, Checksum 네 칸뿐이다. 전송 제어 필드가 없어 단순하다.",
        changed: [[isTcp ? "+" : "~", isTcp ? "TCP 헤더: 일련번호 · 플래그 · Window" : "UDP 헤더: 4개 필드"]],
        controls: ["hdr"],
        entities: isTcp ? s5TcpAll : s5UdpAll,
        tiles: [
          { label: "헤더", value: isTcp ? "TCP (20B+)" : "UDP (8B · 4칸)", tone: isTcp ? "l4" : "l7" },
          { label: "핵심", value: isTcp ? "일련번호 + 플래그" : "포트 번호만 핵심" },
        ],
      },
      {
        title: "포트 16비트",
        body: "Source/Destination Port는 각 16비트로 2¹⁶ = 65,536가지(0~65,535) 번호를 표현한다. 64KB 용량이 아니라 번호의 개수이며, 0은 예약이지만 65,535는 사용할 수 있다.",
        changed: [["~", "포트 범위: 0~65,535 (16비트)"]],
        controls: ["hdr"],
        focus: [isTcp ? "tcp-port" : "udp-port"],
        entities: isTcp ? s5TcpAll : s5UdpAll,
        tiles: [
          { label: "비트 수", value: "16비트 (65,536개)", tone: "l4" },
          { label: "주의 (보충)", value: "0 예약 · 65,535 사용 가능" },
        ],
      },
      {
        title: "플래그 8개",
        body: "TCP의 8개 플래그가 상태와 데이터 처리를 결정한다. 혼잡 제어(CWR·ECE), 세션 제어(ACK·RST·SYN·FIN), 데이터 처리(URG·PSH) 세 그룹으로 나뉜다.",
        changed: [["+", "혼잡(2) · 세션(4) · 데이터(2)"]],
        focus: ["flags", "tcp-flg"],
        entities: [...s5TcpAll, mkFlagsShelf(false)],
        tiles: [
          { label: "혼잡 제어", value: "CWR · ECE", tone: "l3" },
          { label: "세션 제어", value: "ACK · RST · SYN · FIN", tone: "l4" },
          { label: "데이터 처리", value: "URG · PSH", tone: "l7" },
        ],
      },
      {
        title: "장애 핵심 둘",
        body: "실무 장애 대응에서 TCP 헤더 중 가장 중요한 두 요소는 RST 플래그와 Window size다. 강제 단절은 RST에서, 수신 버퍼 포화는 Window size에서 드러난다.",
        key: "장애 대응에서 TCP 헤더의 핵심은 RST와 Window size다.",
        changed: [["~", "RST · Window size 강조"]],
        focus: ["tcp-win", "flags"],
        entities: [
          s5TcpOpt,
          s5TcpFlg,
          { ...s5TcpWin, emphasis: "alert" },
          s5TcpSeq,
          s5TcpPort,
          s5Call("c-port", 2.78, 3.25, "Src / Dst Port (각 16비트)", "l4"),
          s5Call("c-seq", 1.92, 2.05, "Seq / Ack Number (쌍)", "l3"),
          s5Call("c-fw", 1.08, 0.85, "장애 핵심: RST · Window size", "bad"),
          s5Call("c-opt", 0.22, -0.35, "Checksum · Urgent · Options", "neutral"),
          mkFlagsShelf(true),
        ],
        tiles: [
          { label: "강제 단절", value: "RST 플래그", tone: "bad" },
          { label: "수신 여유", value: "Window size", tone: "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절: 소켓, bind, 그리고 포트
const s6Nic = box("nic", [0, 0, 0], [4.4, 3.0, 0.5], "l2", undefined, { icon: "nic", footprint: false });
const s6Ip = box("ip-l", [0, 0, 0.85], [4.4, 3.0, 0.45], "l3", undefined, { footprint: false });
const s6Tcp = box("tcp-l", [0, 0, 1.55], [4.4, 3.0, 0.45], "l4", undefined, { footprint: false });
const s6Usr = box("usr-l", [0, 0, 2.45], [4.4, 3.0, 0.35], "l7", undefined, { footprint: false });
const s6Proc = proc("proc", [0.45, 0.95, 2.8], "프로세스", { sub: "행위 주체" });
const s6Sock = sock("sock", [2.65, 0.95, 2.8], "소켓", { sub: "파일 · 대상체" });
const s6Remote = server("remote", [6.2, 3.2, 0], "원격 서버", { sub: "2.2.2.2 : 80", labelPos: "front" });

const s6Call = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [4.4, 0.3, z], [5.8, -0.8, z], text, tone);

const s6Base: Entity[] = [
  s6Nic,
  s6Ip,
  s6Tcp,
  s6Usr,
  s6Call("lg-u", 2.62, "유저 모드", "l7"),
  s6Call("lg-k", 1.55, "커널 · TCP / IP", "l4"),
  s6Call("lg-h", 0.25, "하드웨어 · Driver · NIC", "l2"),
];

const scene6: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "주체와 대상체",
      body: "프로세스는 행위 주체이고, 소켓은 커널의 TCP를 추상화한 파일(대상체)이다. 프로세스가 통신을 시작하려면 먼저 소켓 파일을 개방한다.",
      changed: [["+", "프로세스(주체) · 소켓(파일)"]],
      focus: ["proc", "sock"],
      entities: [...s6Base, s6Proc, s6Sock],
      tiles: [
        { label: "행위 주체", value: "프로세스", tone: "l7" },
        { label: "대상체", value: "소켓 (파일)", tone: "l4" },
      ],
    },
    {
      title: "bind로 묶기",
      body: "입출력을 하려면 통신에 필요한 IP 주소와 포트 번호(+α)가 있어야 한다. 이 부가 정보를 소켓 파일에 붙여 묶어 주는 작업이 bind다.",
      key: "소켓 = 파일 + (IP, 포트). 이 정보를 묶는 일이 bind다.",
      changed: [["~", "소켓에 1.1.1.1 : 3000 결합"]],
      focus: ["sock"],
      entities: [
        ...s6Base,
        s6Proc,
        { ...s6Sock, label: "소켓 (bind)", sub: "1.1.1.1 : 3000" },
        tag("bind-t", above(s6Sock, 1.0), "bind(1.1.1.1, 3000)", "l4"),
      ],
      tiles: [
        { label: "bind", value: "IP · 포트를 소켓에 묶음", tone: "l4" },
        { label: "소켓 주소", value: "1.1.1.1 : 3000" },
      ],
    },
    {
      title: "send와 recv",
      body: "주체가 파일에 하는 일은 읽기와 쓰기다. 소켓에서 write는 send, read는 recv이며, 이 입출력의 약속된 형식이 프로토콜이다.",
      changed: [["+", "write = send"], ["+", "read = recv"]],
      focus: ["proc", "sock"],
      entities: [
        ...s6Base,
        s6Proc,
        { ...s6Sock, sub: "1.1.1.1 : 3000" },
        flow("f-send", [topOf(s6Proc, 0.1), [2.05, 1.45, 4.15], topOf(s6Sock, 0.1)], "req", "write = send"),
        flow("f-recv", [topOf(s6Sock, 0.05), [2.05, 1.45, 3.25], topOf(s6Proc, 0.05)], "res", "read = recv"),
      ],
      tiles: [
        { label: "쓰기", value: "write = send", tone: "req" },
        { label: "읽기", value: "read = recv", tone: "res" },
      ],
    },
    {
      title: "스택과 역추적",
      body: "소켓에 쓴 데이터는 커널의 TCP·IP와 Driver·NIC를 거쳐 원격 서버(2.2.2.2:80)로 나간다. 소켓의 주인이 프로세스이므로 엔드포인트에서 포트 3000은 프로세스 식별자다.",
      key: "포트 → 소켓 → 프로세스. 이 구조를 알아야 장애 대응이 가능하다.",
      changed: [["+", "소켓 → TCP → IP → NIC → 원격 서버"]],
      focus: ["sock", "nic", "remote"],
      entities: [
        ...s6Base,
        s6Proc,
        { ...s6Sock, sub: "1.1.1.1 : 3000" },
        s6Remote,
        cable("nic-rem", [4.4, 2.4, 0], baseOf(s6Remote)),
        flow(
          "down",
          [topOf(s6Sock, 0.05), [3.15, 1.45, 1.8], [3.15, 1.45, 0.25], [4.6, 2.4, 0.3], topOf(s6Remote, 0.15)],
          "req",
          "1.1.1.1:3000 → 2.2.2.2:80",
        ),
      ],
      tiles: [
        { label: "출발지", value: "1.1.1.1 : 3000", tone: "l4" },
        { label: "목적지", value: "2.2.2.2 : 80", tone: "l3" },
      ],
    },
  ],
};

// =========================================================================== 7절: Buffered I/O와 PSH
const s7PcBase = host("pc", [-1.6, 5.2], "터미널 PC", { sub: "1.1.1.1 : 3000", labelPos: "front" });
const s7Ec2 = server("ec2", [5.6, -1.0], "EC2 서버", { sub: "2.2.2.2 : 80", labelPos: "front" });
const s7Cable = cable("pc-ec2", baseOf(s7PcBase), baseOf(s7Ec2));
const s7PcTop = topOf(s7PcBase, 0.15);
const s7Ec2Top = topOf(s7Ec2, 0.15);

const scene7: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "입출력 방식",
      options: [
        { value: "buffered", label: "Buffered I/O (기본 · 효율)" },
        { value: "psh", label: "즉시 전송 / PSH (응답성)" },
      ],
    },
  ],
  defaults: { mode: "buffered" },
  steps: ({ mode }) => {
    const isBuf = mode === "buffered";
    const mkPc = (val: number, max: number, label: string, tone: Tone) => ({
      ...s7PcBase,
      meter: { value: val, max, label, tone },
    });

    return [
      {
        title: "MSS 분할",
        body: "소켓도 파일이므로 기본값이 Buffered I/O다. 애플리케이션이 데이터를 send하면 TCP는 MTU 한계에 맞춰 MSS 단위로 세그먼트 1, 2, 3, 4를 잘라 송신 버퍼에 쌓는다.",
        changed: [["+", "MSS 단위 세그먼트 → 송신 버퍼"]],
        focus: ["sbuf", "pc"],
        entities: [
          mkPc(3, 4, "버퍼 3/4", "l4"),
          s7Ec2,
          s7Cable,
          shelf(
            "sbuf",
            [1.1, 3.9, 0],
            [
              { text: "S1", tone: "l4" },
              { text: "S2", tone: "l4" },
              { text: "S3", tone: "l4" },
              { text: "", tone: "paper" },
            ],
            { cell: 0.9, label: "송신 버퍼" },
          ),
        ],
        tiles: [
          { label: "분할 단위", value: "MSS (MTU 기반)" },
          { label: "기본 방식", value: "Buffered I/O", tone: "l4" },
        ],
      },
      {
        title: "모으기 vs 즉시",
        body: isBuf
          ? "광역 버스가 승객이 더 탈 때까지 기다렸다 출발하듯, Buffered I/O는 버퍼에 모아 보낸다. 응답성은 떨어지지만 효율이 올라간다."
          : "터미널(PuTTY)에서 글자를 칠 때는 즉시 서버에 갔다 와야 화면에 찍힌다. 강의에서는 버퍼를 기다리지 않고 바로 보내는 동작을 PSH로 설명했다.",
        key: isBuf
          ? "Buffered I/O: 응답성은 떨어지고 효율은 올라간다."
          : "즉시 전송: 응답성은 올라가고 효율은 떨어진다.",
        changed: isBuf
          ? [["~", "버퍼 대기 → 묶음 전송 (효율 우선)"]]
          : [["~", "대기 없이 1바이트 즉시 전송 (응답성 우선)"]],
        controls: ["mode"],
        focus: ["sbuf", "pc"],
        entities: [
          mkPc(isBuf ? 4 : 1, 4, isBuf ? "가득 참 4/4" : "1B 즉시", isBuf ? "l4" : "warn"),
          s7Ec2,
          s7Cable,
          shelf(
            "sbuf",
            [1.1, 3.9, 0],
            isBuf
              ? [
                  { text: "l", tone: "l7" },
                  { text: "s", tone: "l7" },
                  { text: "-", tone: "l7" },
                  { text: "a", tone: "l7" },
                ]
              : [
                  { text: "l", tone: "warn" },
                  { text: "", tone: "paper" },
                  { text: "", tone: "paper" },
                  { text: "", tone: "paper" },
                ],
            { cell: 0.9, label: "송신 버퍼" },
          ),
          flow(
            "tx",
            [s7PcTop, [2.0, 2.1, 1.9], s7Ec2Top],
            isBuf ? "l4" : "req",
            isBuf ? "모아 보내기 (효율)" : "PSH · 1B 즉시 전송",
            { dur: isBuf ? 2.1 : 1.1 },
          ),
        ],
        tiles: [
          { label: "응답성", value: isBuf ? "낮음 (기다림)" : "높음 (즉시)", tone: isBuf ? "warn" : "res" },
          { label: "전송 효율", value: isBuf ? "높음" : "낮음", tone: isBuf ? "res" : "bad" },
        ],
      },
      {
        title: "40B vs 1B",
        body: isBuf
          ? "데이터를 버퍼에 모아 한 번에 보내면 IP 20B + TCP 20B 헤더를 한 번만 붙인다. 데이터가 커질수록 헤더 비율이 줄어 효율이 좋아진다."
          : "소문자 'l' 1바이트를 바로 보내려고 IP 20B + TCP 20B, 합쳐 40바이트 헤더를 붙인다. 100원짜리 물건에 배송비 3,000원을 내는 비효율이지만 터미널에서는 어쩔 수 없다.",
        changed: isBuf
          ? [["+", "헤더 40B + 묶음 데이터"]]
          : [["+", "헤더 40B + 데이터 1B (40배 오버헤드)"]],
        controls: ["mode"],
        focus: ["pkt"],
        entities: [
          mkPc(isBuf ? 4 : 1, 4, isBuf ? "효율 높음" : "오버헤드 큼", isBuf ? "res" : "bad"),
          s7Ec2,
          s7Cable,
          shelf(
            "pkt",
            [0.6, 3.8, 0],
            isBuf
              ? [
                  { text: "IP 20", tone: "l3" },
                  { text: "TCP 20", tone: "l4" },
                  { text: "ls -al", tone: "l7" },
                  { text: "...", tone: "l7" },
                ]
              : [
                  { text: "IP 20", tone: "l3" },
                  { text: "TCP 20", tone: "l4" },
                  { text: "l(1B)", tone: "bad" },
                ],
            { cell: 1.15, label: "전송 패킷" },
          ),
          flow(
            "echo",
            [s7Ec2Top, [2.2, 2.0, 2.1], s7PcTop],
            "res",
            isBuf ? "묶음 응답" : "'l' 화면 에코 응답",
          ),
        ],
        tiles: [
          { label: "헤더 크기", value: "IP 20B + TCP 20B = 40B" },
          { label: "데이터", value: isBuf ? "모아서 전송" : "1B ('l')", tone: isBuf ? "res" : "bad" },
        ],
      },
      {
        title: "Nagle · PSH",
        body: "실제 TCP에서 작은 데이터를 모아 보내는 송신 측 제어는 Nagle 알고리즘이며 TCP_NODELAY로 끈다. PSH 플래그는 수신 측 TCP에 데이터를 앱으로 바로 넘기라고 알리는 표시다.",
        changed: [["~", "송신: TCP_NODELAY · 수신: PSH"]],
        focus: ["ec2"],
        entities: [
          s7PcBase,
          s7Ec2,
          s7Cable,
          flow("psh-in", [s7PcTop, [2.0, 2.1, 1.8], s7Ec2Top], "l4", "PSH 세그먼트"),
          tag("rx-note", above(s7Ec2, 1.0), "수신 앱에 즉시 전달", "l7"),
        ],
        tiles: [
          { label: "송신 모으기 해제", value: "TCP_NODELAY (보충)" },
          { label: "PSH 표준 의미", value: "수신 앱 즉시 전달", tone: "l7" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절: send와 recv에 대한 착각
const s8Tx = proc("tx-app", [-2.2, 5.2, 0], "송신 앱", { sub: "send(10) · send(100)", footprint: true, labelPos: "front" });
const s8Rx = proc("rx-app", [6.2, -1.6, 0], "수신 앱", { sub: "recv(N)", footprint: true, labelPos: "front" });
const s8TxTop = topOf(s8Tx, 0.15);
const s8RxTop = topOf(s8Rx, 0.15);

const scene8: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "buf",
      label: "송신 OS 버퍼링",
      options: [
        { value: "on", label: "Buffered I/O (1개 묶임)" },
        { value: "off", label: "버퍼링 해제 (2개 분리)" },
      ],
    },
    {
      kind: "range",
      id: "rn",
      label: "첫 recv(N) 요청 크기",
      min: 20,
      max: 110,
      step: 10,
      unit: "B",
    },
  ],
  defaults: { buf: "on", rn: 100 },
  steps: ({ buf, rn }) => {
    const isMerged = buf === "on";
    const reqBytes = Number(rn);
    const takenSlots = Math.round(reqBytes / 10); // 11 slots = 110B (slot 0 = A 10B, slots 1..10 = B 100B)
    const remainBytes = 110 - reqBytes;

    const txBuf = shelf(
      "tx-buf",
      [-0.2, 4.4, 0],
      [
        { text: "A·10", tone: "req" },
        { text: "B·100", tone: "l4" },
      ],
      { cell: 1.15, label: "송신 버퍼" },
    );

    const rxSlots = (cut: number | null): Slot[] =>
      Array.from({ length: 11 }, (_, i) => {
        const label = i === 0 ? "A" : "B";
        if (cut === null) return { text: label, tone: i === 0 ? "req" : "l4" };
        return i < cut ? { text: label, tone: "res" } : { text: label, tone: "warn" };
      });

    const rxStream = (cut: number | null) => {
      const all = rxSlots(cut);
      return [
        shelf("rx-a", [1.8, 0.6, 0], all.slice(0, 6), { cell: 0.72, label: "수신 스트림 (1칸=10B)" }),
        shelf("rx-b", [1.8, 1.38, 0], all.slice(6), { cell: 0.72 }),
      ];
    };

    const rxAppCur = { ...s8Rx, sub: `recv(${reqBytes})` };

    return [
      {
        title: "send 두 번",
        body: "송신 앱이 send(10)(A)과 send(100)(B)을 연달아 호출한다. 초보자는 \"두 번 잘라 보냈으니 받을 때도 10B, 100B 둘로 오겠지\"라고 착각한다.",
        changed: [["+", "send(10) + send(100) 호출"]],
        focus: ["tx-app", "tx-buf"],
        entities: [
          s8Tx,
          txBuf,
          s8Rx,
          flow("app-buf", [s8TxTop, [0.8, 4.9, 1.1]], "req", "send(10) · send(100)"),
        ],
        tiles: [
          { label: "앱 호출", value: "send(10), send(100)" },
          { label: "흔한 착각", value: "패킷 2개로 도착?", tone: "warn" },
        ],
      },
      {
        title: "OS가 전송",
        body: isMerged
          ? "실제 전송은 앱이 아니라 OS가 한다. 기본 Buffered I/O에서는 간발의 차로 들어온 10B와 100B가 송신 버퍼에서 합쳐져 110B 패킷 1개로 날아갈 수 있다."
          : "버퍼링을 끄면(또는 Nagle과 ACK 타이밍에 따라) 10B와 100B가 패킷 2개로 따로 나간다. 패킷 수는 앱 호출 횟수가 아니라 OS 구현과 설정에 달렸다.",
        changed: isMerged
          ? [["~", "10B + 100B → 110B 패킷 1개"]]
          : [["~", "10B · 100B 패킷 2개 분리"]],
        controls: ["buf"],
        focus: ["tx-buf", "rx-a", "rx-b"],
        entities: [
          s8Tx,
          txBuf,
          ...rxStream(null),
          s8Rx,
          ...(isMerged
            ? [flow("p-one", [[1.0, 4.9, 0.5], [2.4, 2.8, 1.6], [3.6, 1.1, 0.5]], "req", "110B 패킷 1개")]
            : [
                flow("p-1", [[0.4, 4.9, 0.5], [1.9, 2.9, 1.6], [2.2, 1.0, 0.5]], "req", "10B (A)"),
                flow("p-2", [[1.5, 4.9, 0.5], [3.1, 2.7, 1.6], [4.0, 1.2, 0.5]], "l4", "100B (B)"),
              ]),
        ],
        tiles: [
          { label: "패킷 수", value: isMerged ? "1개 (110B)" : "2개 (10B + 100B)", tone: isMerged ? "warn" : "l4" },
          { label: "결정 주체", value: "OS TCP/IP 구현" },
        ],
      },
      {
        title: "경계 없음",
        body: "패킷이 1개로 왔든 2개로 왔든 수신 OS 버퍼에는 구분선 없는 110바이트 스트림으로 이어져 쌓인다. 송신 측 send의 경계는 수신 측에 남지 않는다.",
        changed: [["+", "수신 버퍼: 110B 연속 스트림"]],
        focus: ["rx-a", "rx-b"],
        entities: [
          s8Tx,
          txBuf,
          ...rxStream(null),
          s8Rx,
          tag("stream-t", [3.9, 0.2, 1.6], "110B 스트림 (경계 없음)", "l4"),
        ],
        tiles: [
          { label: "수신 버퍼", value: "110B 스트림", tone: "l4" },
          { label: "send 경계", value: "유지 안 됨", tone: "bad" },
        ],
      },
      {
        title: "recv 끊어오기",
        body:
          remainBytes === 0
            ? `recv(${reqBytes})을 호출하면 OS 스트림에서 110B 전체(A 10B + B 100B)를 한 번에 끊어온다. send를 두 번 했어도 recv 한 번에 다 읽힌다.`
            : `recv(${reqBytes})은 스트림에서 최대 ${reqBytes}B를 끊어오라는 뜻이다. A(10B)와 B의 앞 ${reqBytes - 10}B가 섞여 반환되고, 남은 ${remainBytes}B는 다음 recv를 기다린다.`,
        key: "recv는 보낸 단위를 받는 함수가 아니라, 스트림에서 N바이트까지 끊어오는 함수다.",
        changed: [
          ["~", `recv(${reqBytes}) → ${reqBytes}B 반환`],
          [remainBytes === 0 ? "-" : "~", `버퍼 잔여 ${remainBytes}B`],
        ],
        controls: ["rn"],
        focus: ["rx-a", "rx-b", "rx-app"],
        entities: [
          s8Tx,
          txBuf,
          ...rxStream(takenSlots),
          rxAppCur,
          flow("cut", [[4.2, 0.9, 0.5], [5.4, -0.3, 1.3], s8RxTop], "res", `recv(${reqBytes}) → ${reqBytes}B`),
        ],
        tiles: [
          { label: `recv(${reqBytes}) 반환`, value: `${reqBytes}B`, tone: "res" },
          { label: "버퍼 잔여", value: `${remainBytes}B`, tone: remainBytes > 0 ? "warn" : "neutral" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const qaCli = host("cli", [-2.0, 5.2], "클라이언트", { labelPos: "front" });
const qaPx = box("px", [0.8, 2.6, 0], [1.6, 1.6, 1.0], "neutral", "프록시 · AWS", { icon: "lb" });
const qaWasBase = server("was", [3.6, 0.2], "WAS", { sub: "while(recv) 프로토콜", labelPos: "front" });
const qaDb = db("db", [6.6, -2.0], "DB", { sub: "락킹 · 쿼리", labelPos: "front" });
const qaAtk = attacker("atk", [3.2, 5.4], "비정상 요청", { labelPos: "front" });
const qaCables: Entity[] = [
  cable("c-p", baseOf(qaCli), baseOf(qaPx)),
  cable("p-w", baseOf(qaPx), baseOf(qaWasBase)),
  cable("w-d", baseOf(qaWasBase), baseOf(qaDb)),
];

const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => [
    {
      title: "recv 루프",
      body: "recv(100)이 90B만 돌려주면 10B가 모자란다. 서버는 while 루프로 바이트를 조립하는 애플리케이션 프로토콜을 두며, 바로 끊기(단절 불만)와 마냥 기다리기(전체 지연) 사이에서 균형을 잡는다.",
      key: "바이트 스트림을 규칙대로 끊어 해석하는 구조가 유저 모드 애플리케이션 프로토콜이다.",
      changed: [["+", "WAS: 90/100B 수신 (10B 부족)"]],
      focus: ["was"],
      entities: [
        qaCli,
        qaPx,
        { ...qaWasBase, meter: { value: 90, max: 100, label: "90/100B", tone: "warn" } },
        qaDb,
        ...qaCables,
        flow("part", [topOf(qaCli, 0.15), topOf(qaPx, 0.2), topOf(qaWasBase, 0.15)], "warn", "90B 도착 (10B 대기)"),
      ],
      tiles: [
        { label: "recv(100) 반환", value: "90B (10B 모자람)", tone: "warn" },
        { label: "해법", value: "while 루프 · 앱 프로토콜", tone: "l7" },
      ],
    },
    {
      title: "보안과 장애",
      body: "장애 대응 능력을 키우려면 보안을 공부한다. 대부분의 해킹 기법은 비정상적인 프로토콜 행위라서 기묘한 장애 현상을 일으키며, 이를 추적하며 장애 대응과 보안 실력이 함께 는다.",
      changed: [["+", "비정상 행위 → 이상 장애"]],
      focus: ["atk", "was"],
      entities: [
        qaCli,
        qaPx,
        { ...qaWasBase, emphasis: "alert" },
        qaDb,
        qaAtk,
        ...qaCables,
        cable("a-p", baseOf(qaAtk), baseOf(qaPx), { style: "bad" }),
        flow("abn", [topOf(qaAtk, 0.15), topOf(qaPx, 0.2), topOf(qaWasBase, 0.15)], "bad", "비정상 패턴"),
        tag("sec-t", above(qaWasBase, 1.0), "이상 장애 발생", "bad"),
      ],
      tiles: [
        { label: "추천 공부", value: "보안 (해킹 기법)", tone: "bad" },
        { label: "이유", value: "비정상 행위 = 장애 유발" },
      ],
    },
    {
      title: "WAS·DB 분석",
      body: "AWS 같은 클라우드가 인프라 문제를 대신 처리해 주므로 요즘 장애는 WAS와 DB(락킹 등)에서 자주 나타난다. 전체 구성도에서 모니터링이나 직접 만든 분석기로 원인 지점을 짚어낸다.",
      key: "전체 구성도에서 어느 구간의 현상인지 파악하고 분석기로 원인을 찾는다.",
      changed: [["~", "장애 초점: WAS · DB 락킹"], ["+", "모니터링 · 분석기"]],
      focus: ["was", "db"],
      entities: [
        qaCli,
        qaPx,
        qaWasBase,
        { ...qaDb, emphasis: "alert" },
        ...qaCables,
        flow("lock", [topOf(qaWasBase, 0.15), topOf(qaDb, 0.15)], "warn", "쿼리 · DB 락킹 지연"),
        tag("an", [5.2, 0.8, 2.2], "모니터링 · 분석기", "l4"),
      ],
      tiles: [
        { label: "인프라 구간", value: "클라우드(AWS) 관리" },
        { label: "주요 장애 지점", value: "WAS · DB 락킹", tone: "warn" },
      ],
    },
  ],
};

export const tcpUdp: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: scene2,
};
