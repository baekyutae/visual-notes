// 14강 TCP 연결의 정상·비정상 상황 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, P3, SceneDef, Step, Tone } from "../types";
import { above, attacker, baseOf, box, cable, callout, cloud, flow, host, proc, router, server, shelf, sock, tag, topOf } from "../kit";

// ---- 공통 배역: 왼쪽 클라이언트, 가운데 라우터, 오른쪽 서버 ----
const C = host("client", [-0.9, 5.2], "클라이언트", { labelPos: "front" });
const S = server("server", [5.2, -0.9], "서버", { labelPos: "front" });
const R = router("router", [2.25, 2.25], "라우터");
const cTop = topOf(C, 0.15);
const sTop = topOf(S, 0.15);
const MID: P3 = [3.05, 3.05, 1.45];
const wire = (a: P3, b: P3): P3[] => [a, MID, b];
const cables = [cable("c-r", baseOf(C), baseOf(R)), cable("r-s", baseOf(R), baseOf(S))];
const named = (b: Block, label: string, o: Partial<Block> = {}): Block => ({ ...b, label, ...o });
const stateTag = (who: "c" | "s", text: string, tone: Tone) => tag(`state-${who}`, above(who === "c" ? C : S, 1.05), text, tone);

// =========================================================================== 1절
const spy1 = attacker("spy", [3.8, 7.2], "제3자", { labelPos: "front" });
const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "용어와 본질",
      body: "패킷을 \"보쌈\", 3-way handshaking을 \"세 방향 손 흔들기\"라 불러도 실체는 같다. 두 호스트가 라우터를 거쳐 세그먼트를 주고받는 구조다.",
      changed: [["+", "세그먼트 이동 (용어만 다를 뿐 실체는 동일)"]],
      entities: [
        C, S, R, ...cables,
        flow("seg", wire(cTop, sTop), "req", "세그먼트 (보쌈)"),
      ],
      tiles: [
        { label: "패킷 순화어 예시", value: "보쌈" },
        { label: "실체", value: "양 끝의 신호 교환", tone: "l4" },
      ],
    },
    {
      title: "논리적 약속",
      body: "TCP 연결은 물리 선 위에 세운 가상 회선이다. 그래서 연결을 맺는 절차 역시 \"약속된 신호가 왔다\"는 양 끝의 주관적 판단에 기초한다.",
      changed: [["+", "가상 회선"], ["+", "양 끝의 주관적 판단"]],
      focus: ["vc", "client", "server"],
      entities: [
        C, S, R, ...cables,
        { kind: "link", id: "vc", from: [cTop[0], cTop[1], cTop[2] + 1.1], to: [sTop[0], sTop[1], sTop[2] + 0.25], style: "virtual", tone: "l4", label: "가상 회선" },
        stateTag("c", "근거 확인 → 연결됨", "l4"),
        stateTag("s", "근거 확인 → 연결됨", "l4"),
      ],
      tiles: [
        { label: "연결의 본질", value: "가상 회선 (논리)", tone: "l4" },
        { label: "판단 방식", value: "주관적 판단" },
      ],
    },
    {
      title: "보안까지 관통",
      body: "판단 근거(플래그·순서번호)만 맞으면 상대가 누구든 받아들인다. 정상 절차를 정확히 알면 비정상 장애와 스캐닝·세션 탈취까지 한 번에 보인다.",
      key: "연결 절차도 주관적 판단이다. 이 한 줄이 정상·장애·보안을 모두 설명한다.",
      changed: [["+", "근거를 노리는 제3자"]],
      focus: ["spy", "client", "server"],
      entities: [
        C, S, R, ...cables, spy1,
        cable("spy-r", baseOf(spy1), baseOf(R), { style: "dashed" }),
        flow("probe", [topOf(spy1, 0.15), MID, sTop], "bad", "신호 위조?"),
        stateTag("s", "근거만 맞으면 수락", "warn"),
      ],
      tiles: [
        { label: "확인하는 것", value: "약속된 신호 일치" },
        { label: "보안 쟁점", value: "근거 위조 · 스캐닝", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 2절
const scene2: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "mode",
      label: "절차 보기",
      options: [
        { value: "three", label: "실제 3-way (합쳐서 3번)" },
        { value: "four", label: "개념 분해 (원래 4번)" },
      ],
    },
  ],
  defaults: { mode: "three" },
  steps: ({ mode }) => {
    const base = [named(C, "클라이언트 (Active)"), named(S, "서버 (Passive)"), R, ...cables];
    const flagShelf = (syn: boolean, ack: boolean) =>
      shelf("flags", [0.8, 7.6, 0], [
        { text: syn ? "SYN=1" : "SYN=0", tone: syn ? "req" : "paper" },
        { text: ack ? "ACK=1" : "ACK=0", tone: ack ? "res" : "paper" },
      ], { cell: 1.35, label: "TCP 플래그" });
    const st = (c: [string, Tone], s: [string, Tone], extra: Entity[] = []): Entity[] => [
      ...base, stateTag("c", c[0], c[1]), stateTag("s", s[0], s[1]), ...extra,
    ];
    const tl = (c: string, s: string, count: string) => [
      { label: "클라이언트", value: c },
      { label: "서버", value: s },
      { label: "교환 횟수", value: count, tone: "l4" as Tone },
    ];

    const stepListen: Step = {
      title: "LISTEN 대기",
      body: "대전제는 서버가 소켓을 열어 LISTEN 상태로 기다리고 있어야 한다는 것이다. 서버는 Passive, 먼저 거는 클라이언트가 Active다.",
      changed: [["~", "서버: LISTEN 대기"]],
      controls: ["mode"],
      focus: ["server"],
      entities: st(["CLOSED", "neutral"], ["LISTEN", "l3"], [flagShelf(false, false)]),
      tiles: tl("CLOSED", "LISTEN", "0회"),
    };

    const stepSyn: Step = {
      title: "① SYN",
      body: "클라이언트가 \"연결해 주세요\"라며 SYN 플래그만 1로 켠 세그먼트를 보낸다. 클라이언트는 SYN_SENT 상태가 된다.",
      changed: [["+", "SYN →"], ["~", "클라이언트: SYN_SENT"]],
      controls: ["mode"],
      focus: ["client", "flags"],
      entities: st(["SYN_SENT", "req"], ["LISTEN", "l3"], [
        flow("syn1", wire(cTop, sTop), "req", "① SYN"),
        flagShelf(true, false),
      ]),
      tiles: tl("SYN_SENT", "LISTEN", "1회"),
    };

    if (mode === "four") {
      return [
        stepListen,
        stepSyn,
        {
          title: "② 서버 ACK",
          body: "SYN 하나에는 ACK 하나가 따른다. 분리해서 보면 서버가 먼저 \"네 SYN 잘 받았다\"는 ACK를 보낸다.",
          changed: [["+", "← ACK (분리 1)"]],
          controls: ["mode"],
          focus: ["server", "flags"],
          entities: st(["SYN_SENT", "req"], ["SYN_RCVD", "res"], [
            flow("ack-only", wire(sTop, cTop), "res", "② ACK"),
            flagShelf(false, true),
          ]),
          tiles: tl("SYN_SENT", "SYN_RCVD", "2회 (분리)"),
        },
        {
          title: "③ 서버 SYN",
          body: "이어서 서버도 \"나도 연결하자\"며 자기 SYN을 따로 보낸다. ②와 ③은 같은 방향이므로 플래그 두 개를 켜 한 번에 합칠 수 있다.",
          changed: [["+", "← SYN (분리 2)"]],
          controls: ["mode"],
          focus: ["server", "flags"],
          entities: st(["SYN_SENT", "req"], ["SYN_RCVD", "res"], [
            flow("syn-only", wire(sTop, cTop), "warn", "③ SYN"),
            flagShelf(true, false),
          ]),
          tiles: tl("SYN_SENT", "SYN_RCVD", "3회 (합치기 전)"),
        },
        {
          title: "④ 클라 ACK",
          body: "클라이언트가 마지막 ACK를 보내면 양쪽 모두 ESTABLISHED가 된다. 가운데 두 번을 합쳐 실제로는 4-way가 아닌 3-way로 줄인다.",
          key: "SYN마다 ACK가 붙는 4번을 가운데서 합쳐 3-way가 됐다.",
          changed: [["+", "ACK →"], ["~", "양쪽: ESTABLISHED"]],
          controls: ["mode"],
          entities: st(["ESTABLISHED", "l4"], ["ESTABLISHED", "l4"], [
            flow("ack-last", wire(cTop, sTop), "req", "④ ACK"),
            flagShelf(false, true),
          ]),
          tiles: tl("ESTABLISHED", "ESTABLISHED", "4회 → 3회로 축약"),
        },
      ];
    }

    return [
      stepListen,
      stepSyn,
      {
        title: "② SYN+ACK",
        body: "서버는 \"알았다\"는 ACK와 \"나도 연결하자\"는 SYN을 한 세그먼트에 함께 실어 보낸다. 가운데 두 번을 합쳐 3-way가 되고 왕복 지연(RTT)을 아낀다.",
        changed: [["+", "← SYN + ACK (2개 합침)"], ["~", "서버: SYN_RCVD"]],
        controls: ["mode"],
        focus: ["server", "flags"],
        entities: st(["SYN_SENT", "req"], ["SYN_RCVD", "res"], [
          flow("synack", wire(sTop, cTop), "res", "② SYN + ACK"),
          flagShelf(true, true),
        ]),
        tiles: tl("SYN_SENT", "SYN_RCVD", "2회 · 1 RTT"),
      },
      {
        title: "③ ACK 완료",
        body: "클라이언트가 마지막 ACK를 보내면 양쪽 모두 ESTABLISHED가 된다. 3-way handshaking은 연결 자체가 아니라 논리적 연결을 맺는 절차다.",
        key: "연결 ≠ 3-way handshaking. 3-way는 가상 회선을 맺는 절차일 뿐이다.",
        changed: [["+", "ACK →"], ["~", "양쪽: ESTABLISHED"]],
        controls: ["mode"],
        entities: st(["ESTABLISHED", "l4"], ["ESTABLISHED", "l4"], [
          flow("ack2", wire(cTop, sTop), "req", "③ ACK"),
          flagShelf(false, true),
        ]),
        tiles: tl("ESTABLISHED", "ESTABLISHED", "3회 완료"),
      },
    ];
  },
};

// =========================================================================== 3절
const scene3: SceneDef = {
  badge: "과정",
  steps: () => {
    const cli = named(C, "클라이언트", { sub: "포트 4000 (OS 할당)" });
    const srv = named(S, "서버 (HTTP)", { sub: "포트 80" });
    const base = [cli, srv, R, ...cables];
    const hdr = (src: string, dst: string, seq: string, ack: string, flg: string, tone: Tone) =>
      shelf("tcp-hdr", [-0.6, 7.6, 0], [
        { text: `Src ${src}`, tone: "neutral" },
        { text: `Dst ${dst}`, tone: "neutral" },
        { text: `seq ${seq}`, tone },
        { text: `ack ${ack}`, tone: ack === "—" ? "paper" : "l4" },
        { text: flg, tone },
      ], { cell: 1.35, label: "TCP 헤더 핵심 필드" });

    return [
      {
        title: "포트 · 32비트",
        body: "서버는 TCP 80번을 열고, 클라이언트는 OS가 임의 포트(4000)를 배정한다. 순서번호와 ACK 번호는 각각 32비트(최대 4GB 바이트 단위)다.",
        changed: [["+", "클라 4000 · 서버 80"], ["+", "32비트 seq · ack 필드"]],
        focus: ["tcp-hdr"],
        entities: [...base, hdr("4000", "80", "32bit", "32bit", "대기", "paper"), stateTag("s", "LISTEN :80", "l3")],
        tiles: [
          { label: "순서번호 크기", value: "32비트 (4GB)" },
          { label: "역할", value: "세션 식별자 + 바이트 수", tone: "l4" },
        ],
      },
      {
        title: "① seq=1000",
        body: "클라이언트가 난수로 순서번호 1000을 고르고 SYN=1로 보낸다. \"내 시작 번호는 1000이다\"라고 알리는 단계다.",
        changed: [["+", "SYN seq=1000 (4000 → 80)"]],
        focus: ["client", "tcp-hdr"],
        entities: [
          ...base,
          flow("f1", wire(cTop, sTop), "req", "SYN · seq=1000"),
          hdr("4000", "80", "1000", "—", "SYN", "req"),
          stateTag("c", "ISN = 1000", "req"),
          stateTag("s", "LISTEN", "l3"),
        ],
        tiles: [
          { label: "클라 seq", value: "1000 (난수)", tone: "req" },
          { label: "데이터", value: "0 바이트" },
        ],
      },
      {
        title: "② ack=1001",
        body: "서버도 자기 난수 4000을 뽑아 SYN+ACK로 답한다. 이때 ACK 번호 1001은 \"1000 잘 받았으니 다음엔 1001부터 보내라\"는 뜻이다.",
        changed: [["+", "SYN+ACK seq=4000, ack=1001"]],
        focus: ["server", "tcp-hdr"],
        entities: [
          ...base,
          flow("f2", wire(sTop, cTop), "res", "SYN+ACK · seq=4000, ack=1001"),
          hdr("80", "4000", "4000", "1001", "SYN+ACK", "res"),
          stateTag("c", "ISN = 1000", "req"),
          stateTag("s", "ISN = 4000", "res"),
        ],
        tiles: [
          { label: "서버 seq", value: "4000 (난수)", tone: "res" },
          { label: "서버 ack", value: "1001 (다음 기대값)", tone: "l4" },
        ],
      },
      {
        title: "③ ack=4001",
        body: "클라이언트는 서버 번호가 4000임을 확인하고 \"보낼 게 있으면 4001부터 보내라\"며 ACK=4001을 보낸다. 양쪽 번호 교환이 끝나 ESTABLISHED가 된다.",
        key: "3-way handshaking은 양쪽의 난수 순서번호를 교환하는 절차다.",
        changed: [["+", "ACK seq=1001, ack=4001"], ["~", "번호 교환 완료"]],
        entities: [
          ...base,
          flow("f3", wire(cTop, sTop), "req", "ACK · seq=1001, ack=4001"),
          hdr("4000", "80", "1001", "4001", "ACK", "l4"),
          stateTag("c", "ESTABLISHED", "l4"),
          stateTag("s", "ESTABLISHED", "l4"),
        ],
        tiles: [
          { label: "클라 다음 seq", value: "1001", tone: "req" },
          { label: "서버 다음 seq", value: "4001", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절
const L2 = box("l2", [0, 0, 0], [4.6, 3.2, 0.45], "l2", undefined, { icon: "nic", footprint: false });
const L3 = box("l3", [0, 0, 1.1], [4.6, 3.2, 0.45], "l3", undefined, { footprint: false });
const L4 = box("l4", [0, 0, 2.2], [4.6, 3.2, 0.45], "l4", undefined, { footprint: false });
const L7 = box("l7", [0, 0, 3.3], [4.6, 3.2, 0.45], "l7", undefined, { footprint: false });
const layerAnatomy: Entity[] = [
  L2, L3, L4, L7,
  callout("lg-l7", [4.6, 0.3, 3.55], [6.0, -0.7, 3.55], "소켓 · Stream (유저 모드)", "l7"),
  callout("lg-l4", [4.6, 0.3, 2.45], [6.0, -0.7, 2.45], "L4 · Segment (최대 크기 MSS 1460B)", "l4"),
  callout("lg-l3", [4.6, 0.3, 1.35], [6.0, -0.7, 1.35], "L3 · Packet (최대 크기 MTU 1500B)", "l3"),
  callout("lg-l2", [4.6, 0.3, 0.25], [6.0, -0.7, 0.25], "L2 · Frame (NIC)", "l2"),
];

const scene4: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "srvMss",
      label: "서버 MSS",
      options: [
        { value: "1460", label: "1460 B (기본)" },
        { value: "1400", label: "1400 B (더 작음)" },
      ],
    },
    {
      kind: "toggle",
      id: "vpn",
      label: "중간 경로",
      options: [
        { value: "direct", label: "일반 인터넷 (MTU 1500)" },
        { value: "vpn", label: "VPN 터널 (MSS 클램핑 1360)" },
      ],
    },
  ],
  defaults: { srvMss: "1460", vpn: "direct" },
  steps: ({ srvMss, vpn }) => {
    const sMss = Number(srvMss);
    const isVpn = vpn === "vpn";
    const agreed = isVpn ? Math.min(1360, sMss) : Math.min(1460, sMss);
    const mtuLimit = isVpn ? 1400 : 1500;
    const pktSize = agreed + 40;
    const midBox = router("mid", [2.25, 2.25], isVpn ? "VPN 게이트웨이" : "라우터", {
      tone: isVpn ? "warn" : "l3",
      sub: isVpn ? "MSS 클램핑 1360" : "MTU 1500",
      meter: { value: pktSize, max: mtuLimit, label: `${pktSize}/${mtuLimit}B`, tone: isVpn ? "warn" : "l4" },
    });
    const cli = named(C, "클라이언트", { sub: "MSS 1460" });
    const srv = named(S, "서버", { sub: `MSS ${sMss}` });
    const netBase: Entity[] = [cli, srv, midBox, cable("c-m", baseOf(cli), baseOf(midBox)), cable("m-s", baseOf(midBox), baseOf(srv))];

    return [
      {
        title: "계층별 단위",
        body: "유저 모드는 소켓의 Stream을 보고, L4는 Segment(최대 MSS), L3는 Packet(최대 MTU), L2 NIC는 Frame을 다룬다.",
        changed: [["+", "Stream · Segment(MSS) · Packet(MTU) · Frame"]],
        entities: layerAnatomy,
        tiles: [
          { label: "L4 최대 크기", value: "MSS 1460 B", tone: "l4" },
          { label: "L3 최대 크기", value: "MTU 1500 B", tone: "l3" },
        ],
      },
      {
        title: "1500 - 40",
        body: "MSS가 보통 1460바이트인 이유는 MTU 1500에서 IP 헤더 20바이트와 TCP 헤더 20바이트, 합쳐 40바이트를 빼기 때문이다.",
        changed: [["+", "IP 20B + TCP 20B + MSS 1460B = MTU 1500B"]],
        focus: ["mtu-bar"],
        entities: [
          shelf("mtu-bar", [-0.6, 3.6, 0], [
            { text: "IP 20B", tone: "l3" },
            { text: "TCP 20B", tone: "l4" },
            { text: "MSS 1460B", tone: "l7" },
            { text: "MSS (계속)", tone: "l7" },
            { text: "MSS (계속)", tone: "l7" },
          ], { cell: 1.25, label: "MTU 1500 바이트 구성" }),
          callout("c-ip", [0.05, 3.6, 0.45], [5.8, -0.5, 2.5], "L3 IP 헤더: 20 B", "l3"),
          callout("c-tcp", [1.3, 3.6, 0.45], [5.8, -0.5, 1.4], "L4 TCP 헤더: 20 B", "l4"),
          callout("c-mss", [3.2, 3.6, 0.45], [5.8, -0.5, 0.3], "남은 데이터 영역 = MSS 1460 B", "l7"),
        ],
        tiles: [
          { label: "MTU", value: "1500 B", tone: "l3" },
          { label: "헤더 합계", value: "40 B (IP 20 + TCP 20)" },
          { label: "MSS", value: "1460 B", tone: "l4" },
        ],
      },
      {
        title: "MSS 협상",
        body: isVpn
          ? `중간 VPN이 지나가는 SYN의 MSS를 1360으로 낮춘다(MSS 클램핑). 최종 MSS가 ${agreed}B로 맞춰져 단편화 없이 통과한다.`
          : sMss < 1460
            ? "클라이언트는 1460, 서버는 1400을 제안했다. 단편화를 피하려고 양쪽 중 작은 쪽인 1400B에 맞춘다."
            : "양쪽 모두 MSS 1460을 옵션에 실어 교환한다. 서버 MSS나 VPN 경로를 바꿔 보면 최종 합의값이 바뀐다.",
        changed: [["~", `최종 합의 MSS: ${agreed} B`]],
        controls: ["srvMss", "vpn"],
        focus: isVpn ? ["mid", "client", "server"] : ["client", "server"],
        entities: [
          ...netBase,
          flow("syn-opt", [cTop, topOf(midBox, 0.2), sTop], "req", isVpn ? "SYN (MSS 1460 → 1360)" : "SYN (MSS 1460)"),
          flow("sa-opt", [sTop, topOf(midBox, 0.2), cTop], "res", `SYN+ACK (MSS ${sMss})`),
          tag("agreed", [2.25, 6.2, 0.8], `합의 MSS = ${agreed} B`, isVpn ? "warn" : "l4"),
        ],
        tiles: [
          { label: "클라 / 서버 MSS", value: `1460 / ${sMss} B` },
          { label: "최종 MSS", value: `${agreed} B`, tone: isVpn ? "warn" : "l4" },
          { label: "IP 단편화", value: "회피됨", tone: "res" },
        ],
      },
      {
        title: "정책 정보 교환",
        body: "3-way 중에는 세그먼트 데이터가 없고, 헤더 옵션에 MSS와 SACK(선택적 확인응답) 지원 여부가 실린다. 즉 3-way는 TCP 정책 정보를 교환하는 절차다.",
        key: "3-way handshaking = 순서번호 · MSS · SACK 등 TCP 정책 정보 교환.",
        changed: [["+", "옵션: ISN · MSS · SACK 허용"]],
        focus: ["opts"],
        entities: [
          ...netBase,
          shelf("opts", [0.0, 7.6, 0], [
            { text: "데이터 0B", tone: "neutral" },
            { text: "ISN 난수", tone: "req" },
            { text: `MSS ${agreed}`, tone: "l4" },
            { text: "SACK OK", tone: "res" },
          ], { cell: 1.4, label: "SYN 헤더 옵션 (정책 정보)" }),
        ],
        tiles: [
          { label: "세그먼트 데이터", value: "없음 (0 B)" },
          { label: "교환 항목", value: "ISN · MSS · SACK", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절
const scene5: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "cause",
      label: "무응답 원인",
      options: [
        { value: "fw", label: "방화벽 차단 (drop)" },
        { value: "off", label: "서버 전원 꺼짐" },
        { value: "link", label: "랜선 단절 (링크 다운)" },
      ],
    },
  ],
  defaults: { cause: "fw" },
  steps: ({ cause }) => {
    const isFw = cause === "fw";
    const isOff = cause === "off";
    const isLink = cause === "link";
    const fw = box("fw", [2.2, 2.2, 0], [1.8, 1.8, 1.3], isFw ? "bad" : "neutral", "방화벽", {
      icon: "firewall",
      labelPos: "front",
      sub: isFw ? "조용히 drop (SG/NACL)" : "허용",
      emphasis: isFw ? "alert" : "normal",
    });
    const srv = server("server", [5.2, -0.9], "서버", {
      labelPos: "front",
      tone: isOff ? "neutral" : "l3",
      emphasis: isOff ? "dim" : "normal",
      sub: isOff ? "전원 OFF" : "LISTEN :80",
    });
    const cli = (retries: number) =>
      host("client", [-1.4, 5.7], "클라이언트", {
        labelPos: "front",
        meter: retries > 0 ? { value: retries, max: 6, label: `SYN 재전송 ${retries}/6`, tone: retries >= 6 ? "bad" : "warn" } : undefined,
      });
    const cRef = cli(0);
    const cTop5 = topOf(cRef, 0.15);
    const links = [
      cable("c-fw", baseOf(cRef), baseOf(fw)),
      cable("fw-s", baseOf(fw), baseOf(srv), { style: isLink ? "bad" : "cable" }),
    ];
    const fwTop = topOf(fw, 0.2);
    const srvTop = topOf(srv, 0.15);

    const failFlow = isFw
      ? flow("syn-drop", [cTop5, [3.1, 3.1, 2.55], [3.6, 2.6, 1.5]], "bad", "SYN → drop", { fail: true })
      : isLink
        ? flow("syn-cut", [cTop5, [3.1, 3.1, 2.65], [4.6, 0.8, 1.2]], "bad", "SYN → 링크 끊김", { fail: true })
        : flow("syn-off", [cTop5, [3.1, 3.1, 2.5], srvTop], "bad", "SYN → 응답 없음", { fail: true });

    const causeDesc = isFw
      ? "서버는 LISTEN 중이지만 중간 방화벽(AWS 보안 그룹·NACL 등)이 SYN을 RST 없이 조용히 버린다."
      : isOff
        ? "방화벽은 통과했지만 서버 전원이 꺼져 있어 SYN+ACK를 만들 주체가 없다."
        : "서버 앞 랜선이 빠져 물리적으로 전달되지 못한다. SYN+ACK가 돌아올 수 없다.";

    const cTag = (text: string, tone: Tone) => tag("state-c", above(cRef, 3.0), text, tone);

    return [
      {
        title: "SYN 전송",
        body: "클라이언트가 연결을 시작하며 SYN을 보내고 SYN_SENT 상태에서 응답을 기다린다.",
        changed: [["+", "SYN →"], ["~", "클라이언트: SYN_SENT"]],
        controls: ["cause"],
        focus: ["client"],
        entities: [cli(1), fw, srv, ...links, flow("syn", [cTop5, fwTop], "req", "SYN"), cTag("SYN_SENT", "req")],
        tiles: [
          { label: "클라이언트", value: "SYN_SENT", tone: "req" },
          { label: "수신된 응답", value: "없음" },
        ],
      },
      {
        title: "응답 없음",
        body: causeDesc,
        changed: [["-", "SYN+ACK 돌아오지 않음"]],
        controls: ["cause"],
        focus: isFw ? ["fw"] : isOff ? ["server"] : ["fw-s"],
        entities: [cli(3), fw, srv, ...links, failFlow, cTag("SYN 재전송 중", "warn")],
        tiles: [
          { label: "실제 원인", value: isFw ? "방화벽 drop" : isOff ? "서버 전원 OFF" : "링크 다운", tone: "bad" },
          { label: "클라가 받은 것", value: "아무것도 없음", tone: "warn" },
        ],
      },
      {
        title: "꺼져 있다 인식",
        body: "클라이언트 OS는 간격을 늘려 SYN을 재전송하다 포기한다(connection timed out). 방화벽 차단이든 전원 꺼짐이든 클라이언트 눈에는 똑같이 \"서버가 꺼져 있다\"로 보인다.",
        key: "SYN 무응답 = 방화벽 drop · 전원 OFF · 링크 다운을 클라이언트는 구분할 수 없다.",
        changed: [["~", "재전송 6회 후 포기 (timed out)"]],
        controls: ["cause"],
        focus: ["client"],
        entities: [cli(6), fw, srv, ...links, failFlow, cTag("connection timed out", "bad")],
        tiles: [
          { label: "클라 인식", value: "서버 꺼짐 (timed out)", tone: "bad" },
          { label: "구분 가능 여부", value: "불가능", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절
const C1 = host("c1", [-2.8, 1.8], "클라이언트 1", { labelPos: "front" });
const C2 = host("c2", [-1.4, 5.2], "클라이언트 2", { labelPos: "front" });
const C3 = host("c3", [1.4, 7.2], "클라이언트 3", { labelPos: "front" });

const scene6: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "fault",
      label: "서버 장애 유형",
      options: [
        { value: "kill", label: "프로세스 kill (커널 생존)" },
        { value: "bsod", label: "전원 차단 · BSOD (OS 정지)" },
      ],
    },
  ],
  defaults: { fault: "kill" },
  steps: ({ fault }) => {
    const isKill = fault === "kill";
    const mkKernel = (alive: boolean) =>
      box("kernel", [4.0, 0.4, 0], [3.2, 2.6, 0.9], alive ? "l3" : "neutral", "서버 커널 (OS)", {
        labelPos: "front",
        sub: alive ? "생존" : "정지 · 전원 OFF",
        emphasis: alive ? "normal" : "dim",
      });
    const mkProc = (alive: boolean) =>
      proc("srv-proc", [4.2, 1.1, 0.9], "서버 프로세스", {
        tone: alive ? "l7" : "bad",
        emphasis: alive ? "normal" : "dim",
        sub: alive ? "실행 중" : "종료됨",
      });
    const mkSock = (alive: boolean, label = "소켓") =>
      sock("srv-sock", [5.9, 1.1, 0.9], label, {
        tone: alive ? "l4" : "warn",
        emphasis: alive ? "normal" : "dim",
      });

    const kBase = baseOf(mkKernel(true));
    const links = [
      cable("l1", baseOf(C1), kBase),
      cable("l2", baseOf(C2), kBase),
      cable("l3", baseOf(C3), kBase),
    ];
    const kTop = topOf(mkKernel(true), 0.15);
    const c1Top = topOf(C1, 0.15);
    const c2Top = topOf(C2, 0.15);
    const c3Top = topOf(C3, 0.15);

    return [
      {
        title: "통신 중",
        body: "서버 프로세스가 소켓을 소유하고 클라이언트 1·2·3과 정상 통신 중이다. 커널은 각 소켓이 누구와 연결돼 있는지 알고 있다.",
        entities: [
          C1, C2, C3, mkKernel(true), mkProc(true), mkSock(true), ...links,
          flow("ok1", [c1Top, kTop], "l4", "데이터"),
          flow("ok2", [c2Top, kTop], "l4"),
          flow("ok3", [c3Top, kTop], "l4"),
        ],
        tiles: [
          { label: "프로세스", value: "실행 중", tone: "l7" },
          { label: "커널 (OS)", value: "생존", tone: "l3" },
        ],
      },
      {
        title: isKill ? "프로세스 죽음" : "OS 정지",
        body: isKill
          ? "작업 관리자나 kill로 서버 프로세스가 죽었다. 소켓 주인이 사라져 OS 커널이 소켓을 강제로 회수한다."
          : "블루스크린(BSOD)이나 갑작스러운 전원 차단이 일어났다. 프로세스뿐 아니라 OS 커널 자체가 동작을 멈춘다.",
        changed: isKill
          ? [["-", "서버 프로세스 종료"], ["~", "커널이 소켓 회수"]]
          : [["-", "프로세스 + 커널 모두 정지"]],
        controls: ["fault"],
        focus: isKill ? ["srv-proc", "srv-sock"] : ["kernel", "srv-proc"],
        entities: [
          C1, C2, C3,
          mkKernel(isKill),
          mkProc(false),
          mkSock(false, isKill ? "회수 중" : "소실"),
          ...links,
        ],
        tiles: [
          { label: "프로세스", value: "죽음", tone: "bad" },
          { label: "커널 (OS)", value: isKill ? "생존" : "정지", tone: isKill ? "l3" : "bad" },
        ],
      },
      {
        title: isKill ? "RST 동시 발송" : "RST 못 보냄",
        body: isKill
          ? "살아 있는 커널이 연결돼 있던 세 클라이언트에 RST를 한꺼번에 보낸다. 클라이언트는 즉시 연결이 끊겼다(튕겼다)고 인식한다."
          : "커널 자체가 죽어 있어 RST도 FIN도 보내지 못한다. 클라이언트는 서버가 죽은 줄 모르고 데이터를 재전송하다 실패한다.",
        changed: isKill ? [["+", "서버 → 클라 1·2·3 RST 폭주"]] : [["-", "RST 없음 (조용한 단절)"]],
        controls: ["fault"],
        focus: isKill ? ["kernel", "c1", "c2", "c3"] : ["kernel"],
        entities: isKill
          ? [
              C1, C2, C3, mkKernel(true), mkProc(false), mkSock(false, "회수됨"), ...links,
              flow("rst1", [kTop, c1Top], "bad", "RST"),
              flow("rst2", [kTop, c2Top], "bad", "RST"),
              flow("rst3", [kTop, c3Top], "bad", "RST"),
            ]
          : [
              C1, C2, C3, mkKernel(false), mkProc(false), mkSock(false, "소실"), ...links,
              flow("try1", [c1Top, kTop], "warn", "재전송?", { fail: true }),
              flow("try2", [c2Top, kTop], "warn", "재전송?", { fail: true }),
            ],
        tiles: [
          { label: "패킷 관측", value: isKill ? "RST 다량 폭주" : "RST · FIN 없음", tone: isKill ? "bad" : "warn" },
          { label: "클라이언트", value: isKill ? "즉시 튕김" : "연결된 줄 착각", tone: "bad" },
        ],
      },
      {
        title: "현상 판독",
        body: isKill
          ? "모니터링에서 RST가 한순간에 쏟아지면 프로세스는 죽었지만 커널은 살아 있다는 신호다. 강제 종료 옵션(SO_LINGER=0)도 RST를 보낸다. (Linux는 버퍼가 비면 FIN을 보내기도 한다.)"
          : "반대로 RST조차 오지 않는 조용한 단절은 OS 정지·전원 차단·랜선 분리다. 무엇이든 보내려면 커널이 살아 있어야 한다.",
        key: "RST 폭주 = 프로세스는 죽고 커널은 살아 있음. OS까지 죽으면 RST도 못 보낸다.",
        controls: ["fault"],
        focus: ["kernel"],
        entities: [
          C1, C2, C3, mkKernel(isKill), mkProc(false), ...links,
          tag("verdict", above(mkKernel(isKill), 1.3), isKill ? "프로세스 사망 · 커널 생존" : "커널 정지 · 무응답", isKill ? "warn" : "bad"),
        ],
        tiles: [
          { label: "판독 결과", value: isKill ? "프로세스만 사망" : "호스트/OS 전체 장애", tone: isKill ? "warn" : "bad" },
          { label: "강제 종료 옵션", value: "SO_LINGER (1, 0) → RST" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절
const scene7: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "anom",
      label: "비정상 세그먼트 유형",
      options: [
        { value: "unbind", label: "bind 안 된 포트 (80)" },
        { value: "seq", label: "순서번호 불일치 (4→15)" },
        { value: "flags", label: "잘못된 플래그 (전부 0/1)" },
      ],
    },
  ],
  defaults: { anom: "unbind" },
  steps: ({ anom }) => {
    const isUnbind = anom === "unbind";
    const isSeq = anom === "seq";
    const sender = isUnbind ? host("sender", [-1.2, 5.2], "클라이언트", { labelPos: "front" }) : attacker("sender", [-1.2, 5.2], "공격자 (스캐너)", { labelPos: "front" });
    const fw = box("fw", [2.2, 2.2, 0], [1.7, 1.7, 1.2], "l3", "방화벽", { icon: "firewall", sub: "Stateful Inspection" });
    const srv = server("server", [5.2, -0.9], "서버", { labelPos: "front", sub: "1.1.1.1" });
    const ports = shelf("ports", [5.6, 5.9, 0], [
      { text: "22 · SSH", tone: "l4" },
      { text: "443 · TLS", tone: "l4" },
      { text: "80 · 비어있음", tone: "bad" },
    ], { cell: 1.45, label: "포트 bind" });
    const sTop0 = topOf(sender, 0.15);
    const fwTop = topOf(fw, 0.2);
    const srvTop = topOf(srv, 0.15);
    const links = [cable("s-fw", baseOf(sender), baseOf(fw)), cable("fw-sv", baseOf(fw), baseOf(srv))];

    const pktLabel = isUnbind ? "SYN → 1.1.1.1:80" : isSeq ? "seq=15 (기대값 4)" : "플래그 전부 0 / 전부 1";

    return [
      {
        title: "포트 미개방",
        body: "1.1.1.1:80으로 SYN이 온다. 목적지 IP는 서버 것이 맞으므로 L3는 통과해 L4(TCP)로 올라오지만, 80번을 bind한 소켓이 없다.",
        changed: [["+", "IP 일치 → L3 통과"], ["-", "80번 포트 bind 없음"]],
        focus: ["ports", "server"],
        entities: [
          host("sender", [-1.2, 5.2], "클라이언트", { labelPos: "front" }),
          router("fw", [2.2, 2.2], "라우터"),
          srv, ports, ...links,
          flow("syn80", [sTop0, fwTop, srvTop], "req", "SYN :80"),
        ],
        tiles: [
          { label: "L3 (IP)", value: "1.1.1.1 일치 (통과)", tone: "l3" },
          { label: "L4 (포트 80)", value: "bind된 소켓 없음", tone: "bad" },
        ],
      },
      {
        title: "즉시 RST",
        body: "넘겨줄 소켓과 프로세스가 없으므로 서버 TCP는 \"그 포트를 연 적이 없다\"며 즉시 RST를 보낸다. 클라이언트에는 connection refused로 나타난다.",
        changed: [["+", "← RST (연결 거부)"]],
        focus: ["server"],
        entities: [
          host("sender", [-1.2, 5.2], "클라이언트", { labelPos: "front" }),
          router("fw", [2.2, 2.2], "라우터"),
          srv, ports, ...links,
          flow("rst80", [srvTop, fwTop, sTop0], "bad", "RST (refused)"),
          tag("ref", above(C, 1.0), "connection refused", "bad"),
        ],
        tiles: [
          { label: "응답", value: "즉시 RST", tone: "bad" },
          { label: "클라 에러", value: "connection refused", tone: "bad" },
        ],
      },
      {
        title: "비정상 세그먼트",
        body: isUnbind
          ? "bind 안 된 포트 접근은 서버가 꺼져 있을 때도 나오지만, 순서번호 불일치나 불가능한 플래그 조합으로 바꿔 보면 해킹 스캐닝 정황이 드러난다."
          : isSeq
            ? "1, 2, 3번까지 잘 오다가 4번 대신 갑자기 15번이 오면 비정상이다. 수신 측은 이상 징후로 보고 세션을 끊는다."
            : "플래그가 전부 0이거나 전부 1처럼 정상 TCP에서 나올 수 없는 조합이 도착했다. 해킹 전 사전 스캐닝이나 심각한 장애를 의심한다.",
        changed: [["+", pktLabel], ["~", isUnbind ? "L4 RST" : "해킹 스캐닝 의심"]],
        controls: ["anom"],
        focus: ["sender", "server"],
        entities: [
          sender, router("fw", [2.2, 2.2], "라우터"), srv, ports, ...links,
          flow("anom-in", [sTop0, fwTop, srvTop], "bad", pktLabel),
          flow("anom-rst", [srvTop, fwTop, sTop0], "warn", "RST / 이상 감지"),
        ],
        tiles: [
          { label: "관측 패턴", value: pktLabel, tone: "bad" },
          { label: "추정", value: isUnbind ? "포트 미개방 / 스캔" : "해킹 스캐닝 · 심각 장애", tone: "bad" },
        ],
      },
      {
        title: "상태 기반 검사",
        body: "방화벽이 TCP 상태 전이가 정상인지 따져 비정상 세그먼트를 미리 거르는 기능이 Stateful Inspection이다.",
        key: "bind 없는 포트 → RST. 비정상 플래그·순서번호 → 스캐닝 의심, Stateful Inspection으로 차단.",
        changed: [["+", "Stateful Inspection 차단"]],
        controls: ["anom"],
        focus: ["fw"],
        entities: [
          sender, { ...fw, emphasis: "alert" }, srv, ports, ...links,
          flow("blocked", [sTop0, fwTop], "bad", pktLabel, { fail: true }),
          tag("si", above(fw, 3.6), "비정상 상태 전이 차단", "warn"),
        ],
        tiles: [
          { label: "방어 기능", value: "Stateful Inspection", tone: "l3" },
          { label: "동작", value: "상태표 불일치 즉시 차단", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절
const scene8: SceneDef = {
  badge: "과정",
  steps: () => {
    const cli = host("client", [-1.2, 5.2], "클라이언트 (Active)", { labelPos: "front" });
    const rtr = router("router", [2.0, 2.4], "라우터");
    const srvL4 = box("srv-l4", [4.6, -1.0, 0], [2.4, 2.2, 1.0], "l4", "서버 L4 (TCP)", { labelPos: "front" });
    const srvApp = proc("srv-app", [5.25, -0.45, 1.05], "서버 프로세스");
    const cT = topOf(cli, 0.15);
    const rT = topOf(rtr, 0.2);
    const l4T = topOf(srvL4, 0.1);
    const appT = topOf(srvApp, 0.1);
    const base: Entity[] = [cli, rtr, srvL4, srvApp, cable("c-r", baseOf(cli), baseOf(rtr)), cable("r-s", baseOf(rtr), baseOf(srvL4))];

    return [
      {
        title: "① 클라 FIN",
        body: "연결을 먼저 건 클라이언트(Active)가 끊는 것도 먼저 한다. FIN(+ACK)을 보내며 종료 절차를 시작한다.",
        changed: [["+", "FIN →"], ["~", "클라: FIN_WAIT_1"]],
        focus: ["client"],
        entities: [
          ...base,
          flow("fin1", [cT, rT, l4T], "req", "① FIN (+ACK)"),
          tag("st-c", above(cli, 1.0), "FIN_WAIT_1", "req"),
          tag("st-s", above(srvApp, 0.8), "ESTABLISHED", "l4"),
        ],
        tiles: [{ label: "클라이언트", value: "FIN_WAIT_1", tone: "req" }, { label: "서버", value: "ESTABLISHED", tone: "l4" }],
      },
      {
        title: "② ACK · 확인",
        body: "서버(Passive)는 ACK로 답하고 아직 보낼 데이터가 남았는지 확인한다. 이 확인 과정 때문에 종료는 연결보다 시간이 조금 더 걸린다.",
        changed: [["+", "← ACK"], ["~", "서버: CLOSE_WAIT (잔여 전송 확인)"]],
        focus: ["srv-l4", "srv-app"],
        entities: [
          ...base,
          flow("ack1", [l4T, rT, cT], "res", "② ACK"),
          tag("st-c", above(cli, 1.0), "FIN_WAIT_2", "req"),
          tag("st-s", above(srvApp, 0.8), "CLOSE_WAIT", "res"),
        ],
        tiles: [{ label: "클라이언트", value: "FIN_WAIT_2" }, { label: "서버", value: "CLOSE_WAIT (잔여 확인)", tone: "res" }],
      },
      {
        title: "③ 종료 완료",
        body: "송수신이 모두 끝나면 서버도 FIN을 보내고, 클라이언트가 마지막 ACK를 보내 4-way 종료를 마친다.",
        changed: [["+", "← FIN, ACK →"], ["~", "4-way 종료 완료"]],
        entities: [
          ...base,
          flow("fin2", [l4T, rT, cT], "res", "③ FIN (+ACK)"),
          flow("ack2", [cT, rT, l4T], "req", "④ ACK"),
          tag("st-c", above(cli, 1.0), "TIME_WAIT", "warn"),
          tag("st-s", above(srvApp, 0.8), "LAST_ACK → CLOSED", "neutral"),
        ],
        tiles: [{ label: "클라이언트", value: "TIME_WAIT", tone: "warn" }, { label: "서버", value: "CLOSED" }],
      },
      {
        title: "L4에서 drop",
        body: "말도 안 되는 순서번호가 오면 L4(TCP)가 위로 올리지 않고 그대로 drop(유통하지 않음)한다. 휴지통에 보관하는 게 아니라 자료구조 자체가 사라진다.",
        key: "비정상 세그먼트는 L4에서 위로 올리지 않고 drop(유통하지 않음)한다.",
        changed: [["+", "비정상 seq=99999 도착"], ["-", "L4에서 drop (프로세스 미전달)"]],
        focus: ["srv-l4"],
        entities: [
          ...base,
          flow("bad-seq", [cT, rT, l4T], "bad", "seq=99999 → drop", { fail: true }),
          callout("lg-drop", [7.0, 0.0, 0.5], [8.2, -1.0, 0.5], "L4에서 즉시 drop · 위로 안 올라감", "bad"),
          callout("lg-up", [6.3, 0.0, 1.5], [8.2, -1.0, 1.65], "유저 프로세스: 아무것도 못 받음", "l7"),
        ],
        tiles: [
          { label: "처리 계층", value: "L4 (TCP)", tone: "l4" },
          { label: "동작", value: "drop (자료구조 소멸)", tone: "bad" },
        ],
      },
      {
        title: "윈도 안 버퍼링",
        body: "(보충) 반면 수신 윈도 안에서 4번보다 5번이 먼저 온 것처럼 순서만 살짝 바뀐 정상 세그먼트는 drop하지 않고 L4 버퍼에 보관했다가 4번을 받으면 조립해 위로 올린다.",
        changed: [["+", "수신 버퍼에 5번 보관"], ["+", "조립 후 프로세스 전달"]],
        focus: ["rx-buf", "srv-app"],
        entities: [
          ...base,
          shelf("rx-buf", [4.2, 2.8, 0], [
            { text: "3 · 완료", tone: "l4" },
            { text: "4 · 대기", tone: "warn" },
            { text: "5 · 보관", tone: "res" },
          ], { cell: 1.2, label: "L4 수신 버퍼 (SACK)" }),
          flow("ooo", [cT, rT, l4T], "res", "seq=5 (윈도 안)"),
          flow("up", [l4T, appT], "l7", "조립 후 전달"),
        ],
        tiles: [
          { label: "윈도 밖 번호", value: "drop", tone: "bad" },
          { label: "윈도 안 역전", value: "버퍼 보관 · SACK 재조립", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절
const scene9: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "segs", label: "전송한 세그먼트 수 (각 MSS 1460B)", min: 1, max: 6, step: 1, unit: "개" },
  ],
  defaults: { segs: 3 },
  steps: ({ segs }) => {
    const n = Number(segs);
    const MSS = 1460;
    const START = 1001; // ISN 1000 + SYN(1)
    const sentBytes = n * MSS;
    const curSeq = START + (n - 1) * MSS;
    const nextAck = START + sentBytes;

    const mkCli = (cnt: number) =>
      host("client", [-0.9, 5.2], "클라이언트 A", {
        labelPos: "front",
        sub: "ISN 1000",
        meter: { value: cnt, max: 6, label: `${(cnt * MSS).toLocaleString()}B 전송`, tone: "req" },
      });
    const mkSrv = (cnt: number) =>
      server("server", [5.2, -0.9], "서버 B", {
        labelPos: "front",
        sub: "ISN 4000",
        meter: { value: cnt, max: 6, label: `다음 기대 ${START + cnt * MSS}`, tone: "res" },
      });
    const streamShelf = (cnt: number) =>
      shelf("stream", [-0.6, 7.6, 0], Array.from({ length: 6 }, (_, i) => ({
        text: `${START + i * MSS}`,
        tone: (i < cnt - 1 ? "l4" : i === cnt - 1 ? "req" : "paper") as Tone,
      })), { cell: 1.2, label: "세그먼트별 시작 순서번호 (각 +1460B)" });

    return [
      {
        title: "첫 조각 1460B",
        body: "3-way에서 클라이언트 초기 순서번호가 1000이었다(SYN이 1을 써 첫 데이터는 1001). 파일을 MSS 1460바이트로 잘라 첫 조각을 보낸다.",
        changed: [["+", "데이터 1460B (seq=1001)"], ["+", "ACK 2461"]],
        focus: ["client", "stream"],
        entities: [
          mkCli(1), mkSrv(1), R, ...cables, streamShelf(1),
          flow("d1", wire(cTop, sTop), "req", "1460B · seq=1001"),
          flow("a1", wire(sTop, cTop), "res", "ACK 2461"),
        ],
        tiles: [
          { label: "초기 데이터 seq", value: "1001 (ISN 1000+1)" },
          { label: "전송량", value: "1,460 B", tone: "req" },
          { label: "다음 seq", value: "2461", tone: "l4" },
        ],
      },
      {
        title: "바이트 누적",
        body: `세그먼트를 ${n}개(총 ${sentBytes.toLocaleString()}바이트) 보냈다. 이번 세그먼트는 seq=${curSeq}이고, 서버는 다음 번호 ${nextAck}을 ACK로 요청한다. 슬라이더로 전송량을 늘려 보자.`,
        changed: [["~", `누적 전송량: ${sentBytes.toLocaleString()} B`], ["~", `다음 ACK: ${nextAck}`]],
        controls: ["segs"],
        focus: ["stream", "client", "server"],
        entities: [
          mkCli(n), mkSrv(n), R, ...cables, streamShelf(n),
          flow("dn", wire(cTop, sTop), "req", `1460B · seq=${curSeq}`),
          flow("an", wire(sTop, cTop), "res", `ACK ${nextAck}`),
        ],
        tiles: [
          { label: "전송 세그먼트", value: `${n}개 (×1460B)` },
          { label: "누적 바이트", value: `${sentBytes.toLocaleString()} B`, tone: "req" },
          { label: "다음 ACK 번호", value: `${nextAck}`, tone: "res" },
        ],
      },
      {
        title: "변화량 = 전송량",
        body: `순서번호는 보낸 바이트의 누적 계수기다. 끝 번호(${nextAck})에서 시작 번호(1001)를 빼면 곧 누적 전송량(${sentBytes.toLocaleString()}B)을 알 수 있다.`,
        key: "초기값은 난수, 이후엔 보낸 바이트 수만큼 증가한다. 변화량 = 전송된 데이터 양.",
        controls: ["segs"],
        focus: ["stream"],
        entities: [
          mkCli(n), mkSrv(n), R, ...cables, streamShelf(n),
          tag("diff", [2.25, 4.6, 1.3], `${nextAck} − 1001 = ${sentBytes.toLocaleString()} B`, "l4"),
        ],
        tiles: [
          { label: "변화량 계산", value: `${nextAck} − 1001` },
          { label: "누적 전송량", value: `${sentBytes.toLocaleString()} B`, tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 10절
const scene10: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "isn",
      label: "초기 순서번호 방식",
      options: [
        { value: "predict", label: "예측 가능 (0 · 시계값)" },
        { value: "random", label: "난수 ISN (RFC 6528)" },
      ],
    },
  ],
  defaults: { isn: "predict" },
  steps: ({ isn }) => {
    const isRand = isn === "random";
    const staff = (alive: boolean) =>
      host("staff", [-1.2, 5.2], "직원 PC", {
        labelPos: "front",
        sub: alive ? "1.1.1.1 · 로그인됨" : "1.1.1.1 · BSOD 정지",
        tone: alive ? "paper" : "neutral",
        emphasis: alive ? "normal" : "dim",
      });
    const net = cloud("net", [2.2, 2.0], "인터넷");
    const srv = server("server", [5.2, -0.9], "서버", { labelPos: "front", sub: "2.2.2.2" });
    const hacker = attacker("hacker", [3.6, 6.8], "공격자", { labelPos: "front", sub: "3.3.3.3" });
    const stTop = topOf(staff(true), 0.15);
    const nTop = topOf(net, 0.2);
    const svTop = topOf(srv, 0.15);
    const hkTop = topOf(hacker, 0.15);
    const links = [
      cable("st-n", baseOf(staff(true)), baseOf(net)),
      cable("n-sv", baseOf(net), baseOf(srv)),
      cable("hk-n", baseOf(hacker), baseOf(net), { style: "dashed" }),
    ];

    return [
      {
        title: "인증된 세션",
        body: "직원 PC(1.1.1.1)가 ID와 비밀번호로 서버(2.2.2.2)에 로그인해 세션을 유지 중이다. 공격자(3.3.3.3)는 ID와 비밀번호를 전혀 모른다.",
        entities: [
          staff(true), net, srv, hacker, ...links,
          flow("auth", [stTop, nTop, svTop], "l4", "인증 완료 · seq=100"),
          tag("s-ok", above(srv, 1.0), "직원 인증됨", "l4"),
        ],
        tiles: [
          { label: "직원 상태", value: "로그인 완료", tone: "l4" },
          { label: "공격자", value: "ID/PW 모름", tone: "neutral" },
        ],
      },
      {
        title: "직원 PC 무력화",
        body: "공격자가 직원 PC를 블루스크린이나 전원 차단으로 무력화한다. 직원 PC는 RST도 못 보내고 정지하므로 서버는 여전히 연결된 줄 안다.",
        changed: [["-", "직원 PC 정지 (RST 없음)"], ["~", "서버: 연결 유지 착각"]],
        focus: ["hacker", "staff"],
        entities: [
          staff(false), net, srv, hacker, ...links,
          flow("dos", [hkTop, [1.2, 6.4, 1.1], stTop], "bad", "BSOD / 무력화"),
          tag("s-ok", above(srv, 1.0), "직원 연결 유지 (착각)", "warn"),
        ],
        tiles: [
          { label: "직원 PC", value: "무력화 (RST 못 보냄)", tone: "bad" },
          { label: "서버 상태", value: "ESTABLISHED 유지", tone: "warn" },
        ],
      },
      {
        title: isRand ? "난수로 방어" : "세션 하이재킹",
        body: isRand
          ? "초기 순서번호가 난수(예: 3,841,920,411)이므로 경로 밖 공격자는 번호를 맞힐 수 없다. 위조 세그먼트는 서버 L4에서 즉시 버려진다."
          : "초기 번호가 예측 가능하면 공격자가 출발지 IP를 1.1.1.1, seq=100으로 위조해 보낸다. 서버는 직원으로 착각해 로그인 없이 인증 세션을 내어준다.",
        key: "초기 순서번호를 난수로 시작하는 이유는 세션 하이재킹을 막기 위해서다.",
        changed: isRand ? [["+", "난수 ISN → 위조 패킷 drop"]] : [["+", "IP 1.1.1.1 · seq=100 위조"], ["~", "세션 탈취 성공"]],
        controls: ["isn"],
        focus: ["hacker", "server"],
        entities: [
          staff(false), net, srv, hacker, ...links,
          flow("spoof", [hkTop, nTop, svTop], "bad", isRand ? "위조 seq=100 → 불일치" : "위조 IP 1.1.1.1 · seq=100", { fail: isRand }),
          tag("res", above(srv, 1.0), isRand ? "번호 불일치 → drop" : "직원 착각 → 탈취됨!", isRand ? "res" : "bad"),
        ],
        tiles: [
          { label: "초기 순서번호", value: isRand ? "난수 (예측 불가)" : "0 · 시계값 (예측 가능)", tone: isRand ? "res" : "bad" },
          { label: "하이재킹 결과", value: isRand ? "방어됨 (drop)" : "인증 우회 성공", tone: isRand ? "res" : "bad" },
        ],
      },
      {
        title: "4GB wrap",
        body: "32비트 순서번호가 4GB(4,294,967,295)를 넘으면 어떻게 될까? 전송량이 0이 되는 게 아니라 0으로 한 바퀴 돌아(wrap) 다시 올라가므로 대용량 전송도 문제없다.",
        changed: [["~", "4,294,967,295 → 0 (wrap)"]],
        focus: ["wrap"],
        entities: [
          staff(true), net, srv, cable("st-n", baseOf(staff(true)), baseOf(net)), cable("n-sv", baseOf(net), baseOf(srv)),
          shelf("wrap", [-0.6, 7.6, 0], [
            { text: "…42억9천", tone: "l4" },
            { text: "2³²−1 (끝)", tone: "warn" },
            { text: "0 (wrap)", tone: "req" },
            { text: "1460", tone: "l4" },
            { text: "2920", tone: "l4" },
          ], { cell: 1.35, label: "32비트 순서번호 순환 (wrap)" }),
          flow("big", [stTop, nTop, svTop], "l4", "4GB 초과 → wrap 계속"),
        ],
        tiles: [
          { label: "32비트 최대치", value: "4,294,967,296 B (4GiB)" },
          { label: "초과 시 동작", value: "0으로 wrap (PAWS 보완)", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 11절
type Symptom = "timeout" | "refused" | "storm" | "silent" | "midrst";
const scene11: SceneDef = {
  badge: "정리",
  controls: [
    {
      kind: "toggle",
      id: "symptom",
      label: "관측된 현상 선택",
      options: [
        { value: "timeout", label: "한참 뒤 실패 (timed out)" },
        { value: "refused", label: "즉시 실패 (refused)" },
        { value: "storm", label: "동시 튕김 (RST 폭주)" },
        { value: "silent", label: "조용한 단절" },
        { value: "midrst", label: "통신 중 RST" },
      ],
    },
  ],
  defaults: { symptom: "timeout" },
  steps: ({ symptom }) => {
    const sym = symptom as Symptom;
    const fw = box("mid", [2.2, 2.2, 0], [1.7, 1.7, 1.2], sym === "timeout" || sym === "midrst" ? "warn" : "neutral", sym === "midrst" ? "방화벽 · LB" : "방화벽", {
      icon: sym === "midrst" ? "lb" : "firewall",
      emphasis: sym === "timeout" ? "alert" : "normal",
      labelPos: "front",
    });
    const srv = server("server", [5.2, -0.9], "서버", {
      labelPos: "front",
      tone: sym === "silent" ? "neutral" : "l3",
      emphasis: sym === "silent" ? "dim" : sym === "storm" || sym === "refused" ? "alert" : "normal",
      sub:
        sym === "refused" ? "포트 bind 없음"
          : sym === "storm" ? "프로세스 죽음 · 커널 생존"
            : sym === "silent" ? "BSOD · 전원 OFF"
              : "실행 중",
    });
    const mTop = topOf(fw, 0.2);
    const sT = topOf(srv, 0.15);
    const base: Entity[] = [C, fw, srv, cable("c-m", baseOf(C), baseOf(fw)), cable("m-s", baseOf(fw), baseOf(srv))];

    const meta: Record<Symptom, {
      packet: string;
      cause: string;
      filter: string;
      body1: string;
      body2: string;
      flows: Entity[];
      tagText: string;
      tagTone: Tone;
    }> = {
      timeout: {
        packet: "SYN만 반복, 응답 없음",
        cause: "전원 OFF · 링크 다운 · 방화벽 drop (AWS SG/NACL)",
        filter: "tcp.flags.syn==1 && tcp.flags.ack==0",
        body1: "연결 시도가 한참 걸리다 connection timed out으로 실패한다. 패킷에는 SYN 재전송만 반복되고 아무 응답도 찍히지 않는다.",
        body2: "서버 전원 꺼짐, 링크 다운, 방화벽(AWS 보안 그룹·NACL)의 조용한 drop을 먼저 의심한다.",
        flows: [flow("f1", [cTop, mTop], "bad", "SYN 반복 (무응답)", { fail: true })],
        tagText: "connection timed out",
        tagTone: "bad",
      },
      refused: {
        packet: "SYN → 즉시 RST",
        cause: "해당 포트 bind 없음 · 프로세스 미실행 (또는 방화벽 reject)",
        filter: "tcp.flags.reset == 1",
        body1: "연결을 시도하자마자 connection refused로 즉시 실패한다. 패킷을 보면 SYN 직후 서버에서 RST가 바로 돌아온다.",
        body2: "그 포트를 bind한 소켓·프로세스가 떠 있지 않다는 뜻이다. 서버 프로세스 실행 여부와 포트 번호를 확인한다.",
        flows: [
          flow("f1", [cTop, [2.4, 2.0, 2.55], sT], "req", "SYN"),
          flow("f2", [sT, [3.05, 3.05, 2.15], cTop], "bad", "즉시 RST"),
        ],
        tagText: "connection refused",
        tagTone: "bad",
      },
      storm: {
        packet: "서버발 RST 동시 다량",
        cause: "서버 프로세스 비정상 종료 · 커널은 생존",
        filter: "tcp.flags.reset == 1",
        body1: "연결돼 있던 여러 클라이언트가 한순간에 튕긴다. 네트워크 모니터링에 서버가 쏜 RST가 한꺼번에 쏟아진다.",
        body2: "프로세스는 죽었지만 OS 커널은 살아 있어 소켓을 회수하며 RST를 보낸 것이다. 애플리케이션 크래시 로그를 본다.",
        flows: [
          flow("f1", [sT, [3.05, 3.05, 2.3], cTop], "bad", "RST 폭주 (다수)"),
          flow("f2", [sT, [3.05, 3.05, 1.45], cTop], "bad", undefined, { dur: 1.4 }),
        ],
        tagText: "RST 폭주 (커널 생존)",
        tagTone: "warn",
      },
      silent: {
        packet: "RST·FIN 없음, 재전송만 반복",
        cause: "BSOD · 전원 차단 · 랜선 분리 (OS 정지)",
        filter: "tcp.analysis.retransmission",
        body1: "통신 중 상대가 아무 신호도 없이 조용히 사라진다. RST도 FIN도 오지 않고 클라이언트의 재전송만 반복된다.",
        body2: "상대 OS 자체가 멈췄거나(BSOD·전원 차단) 물리 링크가 끊겨 아무 패킷도 만들지 못한 상태다.",
        flows: [flow("f1", [cTop, mTop, sT], "warn", "데이터 재전송 (무응답)", { fail: true })],
        tagText: "조용한 단절 (OS 정지)",
        tagTone: "warn",
      },
      midrst: {
        packet: "데이터 통신 중 RST",
        cause: "SO_LINGER 강제 종료 · seq 불일치 · LB 유휴 타임아웃 · 위조 RST",
        filter: "tcp.flags.reset == 1",
        body1: "정상 통신 중에 갑자기 connection reset by peer로 끊긴다. 오가던 데이터 사이에 갑자기 RST가 끼어든다.",
        body2: "상대의 SO_LINGER 강제 종료, 순서번호 불일치, 중간 LB·방화벽의 유휴 타임아웃(13강), 위조 RST를 발신자 기준으로 가른다.",
        flows: [flow("f1", [cTop, mTop], "req", "데이터"), flow("f2", [mTop, cTop], "bad", "중간 RST")],
        tagText: "reset by peer",
        tagTone: "bad",
      },
    };
    const m = meta[sym];

    return [
      {
        title: "패킷 현상",
        body: m.body1,
        changed: [["~", `패킷: ${m.packet}`]],
        controls: ["symptom"],
        entities: [...base, ...m.flows, tag("st", above(C, 1.0), m.tagText, m.tagTone)],
        tiles: [
          { label: "보이는 현상", value: m.tagText, tone: m.tagTone },
          { label: "패킷 모양", value: m.packet },
        ],
      },
      {
        title: "원인 역추적",
        body: m.body2,
        key: "\"끊겼다\"가 아니라 RST 유무 · 발신자 · 무응답 여부로 원인을 가른다.",
        changed: [["+", `추정 원인: ${m.cause}`]],
        controls: ["symptom"],
        focus: sym === "timeout" || sym === "midrst" ? ["mid", "server"] : ["server"],
        entities: [
          ...base,
          ...m.flows,
          tag("diag", above(srv, 1.0), m.cause.split("·")[0].trim(), "warn"),
        ],
        tiles: [
          { label: "추정 원인", value: m.cause, tone: "warn" },
          { label: "Wireshark 필터", value: m.filter, tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 12절
const scene12: SceneDef = {
  badge: "보충",
  controls: [
    {
      kind: "toggle",
      id: "pos",
      label: "공격자 위치",
      options: [
        { value: "off", label: "경로 밖 (off-path)" },
        { value: "on", label: "경로 위 (on-path · MITM)" },
      ],
    },
  ],
  defaults: { pos: "off" },
  steps: ({ pos }) => {
    const isOn = pos === "on";
    const cli = host("client", [-1.2, 5.2], "클라이언트", { labelPos: "front" });
    const srv = server("server", [5.2, -0.9], "서버", { labelPos: "front" });
    const rtr = router("router", [2.2, 2.2], "라우터");
    const ips = box("ips", [2.2, 2.2, 0], [1.7, 1.7, 1.2], "l3", "IPS (경로 위)", { icon: "firewall", sub: "inline 차단" });
    const ids = box("ids", [4.8, 4.6, 0], [1.6, 1.5, 1.0], "warn", "IDS (경로 밖)", { icon: "lb", sub: "트래픽 미러링", labelPos: "front" });
    const atkOff = attacker("atk", [4.0, 6.8], "공격자 (경로 밖)", { labelPos: "front" });
    const atkOn = attacker("atk", [2.2, 2.2], "공격자 (MITM)", { sub: "경로 위 가로챔" });

    const cT = topOf(cli, 0.15);
    const sT = topOf(srv, 0.15);
    const rT = topOf(rtr, 0.2);

    return [
      {
        title: "포트 스캔",
        body: "포트 스캐너는 열린 포트(SYN+ACK), 닫힌 포트(RST), 방화벽 drop(무응답)의 응답 차이로 서버 정보를 캐낸다. NULL·Xmas 스캔도 같은 원리다.",
        changed: [["+", "응답 차이(SYN+ACK · RST · 무응답) 악용"]],
        focus: ["atk", "server"],
        entities: [
          atkOff, ips, srv,
          cable("a-i", baseOf(atkOff), baseOf(ips)),
          cable("i-s", baseOf(ips), baseOf(srv)),
          flow("scan", [topOf(atkOff, 0.15), topOf(ips, 0.2), sT], "bad", "SYN / NULL / Xmas 스캔"),
          flow("diff", [sT, topOf(ips, 0.2), topOf(atkOff, 0.15)], "warn", "SYN+ACK · RST · 무응답"),
          shelf("scan-tbl", [-1.4, 5.0, 0], [
            { text: "열림 → SYN+ACK", tone: "l4" },
            { text: "닫힘 → RST", tone: "warn" },
            { text: "차단 → 무응답", tone: "neutral" },
          ], { cell: 1.55, label: "SYN 스캔 응답 차이" }),
        ],
        tiles: [
          { label: "외부 노출면", value: "drop (정보 은닉)" },
          { label: "내부망", value: "reject (빠른 실패)" },
        ],
      },
      {
        title: isOn ? "경로 위 MITM" : "경로 밖 공격",
        body: isOn
          ? "공격자가 경로 위(on-path, MITM)에 있으면 오가는 패킷을 직접 보므로 순서번호를 추측할 필요가 없다. 난수 ISN은 소용없다."
          : "경로 밖(off-path) 공격자는 패킷을 볼 수 없어 순서번호를 추측해야 한다. 난수 ISN(RFC 6528)과 RST 검증(RFC 5961) 덕분에 매우 어렵다.",
        changed: isOn ? [["~", "공격자: 경로 위 → seq 직접 열람"]] : [["~", "공격자: 경로 밖 → 난수 ISN 추측 실패"]],
        controls: ["pos"],
        focus: ["atk", "server"],
        entities: isOn
          ? [
              cli, atkOn, srv,
              cable("c-a", baseOf(cli), baseOf(atkOn), { style: "bad" }),
              cable("a-s", baseOf(atkOn), baseOf(srv), { style: "bad" }),
              flow("peek", [cT, topOf(atkOn, 0.15), sT], "bad", "seq 그대로 노출!"),
              tag("mitm", above(atkOn, 1.0), "난수 ISN 무력화", "bad"),
            ]
          : [
              cli, rtr, srv, atkOff,
              cable("c-r", baseOf(cli), baseOf(rtr)),
              cable("r-s", baseOf(rtr), baseOf(srv)),
              cable("a-r", baseOf(atkOff), baseOf(rtr), { style: "dashed" }),
              flow("norm", [cT, rT, sT], "l4", "정상 통신 (난수 seq)"),
              flow("guess", [topOf(atkOff, 0.15), rT, sT], "bad", "추측 위조 → 실패", { fail: true }),
            ],
        tiles: [
          { label: "공격자 위치", value: isOn ? "경로 위 (MITM)" : "경로 밖 (off-path)", tone: isOn ? "bad" : "warn" },
          { label: "난수 ISN 효과", value: isOn ? "소용없음" : "효과적 방어", tone: isOn ? "bad" : "res" },
        ],
      },
      {
        title: "TLS 암호화",
        body: "경로 위(MITM) 공격자까지 막는 진짜 방어선은 TLS·SSH 같은 암호화와 무결성 검사다. 중간에 데이터를 끼워 넣어도 검증에 실패해 버려진다.",
        key: "TCP 순서번호는 신원 증명이 아니다. 경로 위 공격 방어는 TLS 암호화가 맡는다.",
        changed: [["+", "TLS 암호화 · 무결성 검증"]],
        controls: ["pos"],
        focus: ["client", "server"],
        entities: [
          cli, isOn ? atkOn : rtr, srv,
          cable("c-m", baseOf(cli), baseOf(isOn ? atkOn : rtr)),
          cable("m-s", baseOf(isOn ? atkOn : rtr), baseOf(srv)),
          flow("tls", [cT, rT, sT], "l7", "TLS 암호화 + 무결성"),
          tag("safe", above(srv, 1.0), "위조 시 무결성 실패", "l7"),
        ],
        tiles: [
          { label: "방어 계층", value: "TLS · SSH (상위 계층)", tone: "l7" },
          { label: "보장 내용", value: "기밀성 + 무결성 + 신원", tone: "res" },
        ],
      },
      {
        title: "IDS vs IPS",
        body: "IPS는 경로 위(inline)에서 악성 트래픽을 직접 차단하고, IDS는 경로 밖(out-of-path)에서 트래픽 복사본(AWS VPC Traffic Mirroring 등)을 받아 탐지·경보한다.",
        changed: [["+", "IPS (inline 차단)"], ["+", "IDS (out-of-path 탐지)"]],
        focus: ["ips", "ids"],
        entities: [
          cli, ips, srv, ids,
          cable("c-i", baseOf(cli), baseOf(ips)),
          cable("i-s", baseOf(ips), baseOf(srv)),
          cable("i-ids", baseOf(ips), baseOf(ids), { style: "dashed" }),
          flow("inline", [cT, topOf(ips, 0.2), sT], "l3", "inline 검사 · 차단"),
          flow("mirror", [topOf(ips, 0.2), topOf(ids, 0.2)], "warn", "사본 미러링"),
        ],
        tiles: [
          { label: "IPS (inline)", value: "경로 위 · 직접 차단", tone: "l3" },
          { label: "IDS (out-of-path)", value: "복사본 · 탐지 경보", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const user = host("user", [-1.2, 5.2], "인가된 사용자", { labelPos: "front", sub: "로그인 완료" });
    const ips = box("ips", [1.4, 3.0, 0], [1.7, 1.7, 1.2], "l3", "IPS (1차 대응)", { icon: "firewall", sub: "경로 위 (inline)" });
    const srv = server("server", [5.2, -0.9], "서버", { labelPos: "front" });
    const nids = box("nids", [5.4, 4.2, 0], [1.7, 1.5, 1.0], "l7", "NIDS (Snort)", { icon: "server", sub: "2차 탐지 · DPI", labelPos: "front" });
    const uT = topOf(user, 0.15);
    const iT = topOf(ips, 0.2);
    const sT = topOf(srv, 0.15);
    const nT = topOf(nids, 0.2);
    const base: Entity[] = [
      user, ips, srv, nids,
      cable("u-i", baseOf(user), baseOf(ips)),
      cable("i-s", baseOf(ips), baseOf(srv)),
      cable("i-n", baseOf(ips), baseOf(nids), { style: "dashed" }),
    ];

    return [
      {
        title: "순서번호는 기본",
        body: "순서번호가 예측되면 안 된다는 점은 보안의 기본이지만, Snort 같은 NIDS가 순서번호 추정 자체를 핵심 탐지 지표로 쓰지는 않는다.",
        changed: [["~", "난수 seq = 전제 조건 (주 지표 아님)"]],
        focus: ["user", "server"],
        entities: [
          ...base,
          flow("ok", [uT, iT, sT], "l4", "정상 난수 seq"),
          callout("q-tag", topOf(nids, 0.1), [8.5, 5.2, 0.85], "seq 예측은 주 지표 아님", "neutral"),
        ],
        tiles: [
          { label: "질문", value: "NIDS가 seq를 보나?" },
          { label: "답", value: "핵심 지표 아님", tone: "warn" },
        ],
      },
      {
        title: "1차·2차 분업",
        body: "실무에서는 같은 엔진이라도 설치 구조를 나눠 IPS가 경로 위에서 1차 대응을 하고, NIDS가 트래픽 사본을 받아 2차 탐지를 맡는다.",
        changed: [["+", "IPS 1차 차단"], ["+", "NIDS 2차 탐지"]],
        focus: ["ips", "nids"],
        entities: [
          ...base,
          flow("p1", [uT, iT, sT], "l3", "1차 검사 (IPS)"),
          flow("p2", [iT, nT], "l7", "사본 → 2차 탐지"),
        ],
        tiles: [
          { label: "IPS", value: "1차 대응 (inline)", tone: "l3" },
          { label: "NIDS", value: "2차 탐지 (out-of-path)", tone: "l7" },
        ],
      },
      {
        title: "DPI 페이로드",
        body: "NIDS의 본래 목적은 로그인을 통과한 인가된 사용자라도 세션의 데이터(페이로드)를 DPI(Deep Packet Inspection)로 들여다보고 이상 행위를 잡아내는 것이다.",
        key: "NIDS의 핵심은 순서번호가 아니라 DPI로 세션 페이로드 내용을 들여다보는 것이다.",
        changed: [["+", "DPI → 페이로드 내부 검사"]],
        focus: ["nids", "pkt"],
        entities: [
          ...base,
          flow("dpi-in", [iT, nT], "l7", "DPI 정밀 검사"),
          shelf("pkt", [1.0, 11.4, 0], [
            { text: "IP 헤더", tone: "neutral" },
            { text: "TCP seq", tone: "neutral" },
            { text: "DPI 페이로드", tone: "l7" },
            { text: "이상 탐지", tone: "bad" },
          ], { cell: 1.85, label: "NIDS 검사 영역" }),
        ],
        tiles: [
          { label: "핵심 기술", value: "DPI (심층 패킷 검사)", tone: "l7" },
          { label: "대상", value: "인가 세션의 페이로드", tone: "bad" },
        ],
      },
    ];
  },
};

export const tcpAbnormal: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: scene2,
};
