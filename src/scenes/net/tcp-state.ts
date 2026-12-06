// 13강 TCP 세션과 상태 — 절마다 장면을 따로 둔 첫 검증 레슨.
import type { Entity, LessonScenes, P3, SceneDef, Tile, Tone, Window } from "../types";
import {
  attacker, box, cable, cloud, flow, host, proc, router, server, shelf, sock, states, tag, topOf, baseOf,
} from "../kit";

// 공통 배역: 왼쪽 클라이언트, 오른쪽 서버, 가운데 라우터. 장면이 바뀌어도 같은 자리에서 이어진다.
const C = host("client", [0.5, 5.5], "클라이언트", { labelPos: "front" });
const S = server("server", [5.5, 0.5], "서버", { labelPos: "front" });
const R = router("router", [3.1, 3.1], "라우터");
const lift = (p: P3, dz: number): P3 => [p[0], p[1], p[2] + dz];
const cTop = topOf(C, 0.3);
const sTop = topOf(S, 0.3);
const mid: P3 = [3.8, 3.8, 1.6];
const cables = [cable("c-r", baseOf(C), baseOf(R)), cable("r-s", baseOf(R), baseOf(S))];
const wire = (from: P3, to: P3): P3[] => [from, mid, to];

const scene1: SceneDef = {
  badge: "개념",
  build: () => ({
    caption:
      "클라이언트와 서버는 케이블과 라우터로 물리적으로 이어져 있다. TCP의 연결은 그 위에 두 끝이 논리적으로 만든 가상 회선이다.",
    entities: [
      C, S, R, ...cables,
      { kind: "link", id: "vc", from: lift(cTop, 0.9), to: lift(sTop, 0.4), style: "virtual", tone: "l4", label: "가상 회선 (virtual circuit)" },
      flow("p1", wire(cTop, sTop), "req", "데이터", { cycle: 3.2, window: [0, 0.48] }),
      flow("p2", wire(sTop, cTop), "res", "데이터", { cycle: 3.2, window: [0.52, 1] }),
    ],
    tiles: [
      { label: "물리 연결", value: "케이블 · 라우터" },
      { label: "TCP 연결", value: "양 끝의 논리적 판단", tone: "l4" },
    ],
  }),
};

const scene2: SceneDef = {
  badge: "문제",
  build: () => {
    const A = attacker("fake", [5.6, 7.0], "순희 · 희수 (위조)");
    return {
      caption:
        "길동이는 목소리만으로 영희와 통화 중이라고 판단한다. 목소리를 흉내 내는 순희나 딥페이크를 쓰는 희수가 받아도 판단은 같으므로, 이 연결에는 보안성이 없다.",
      entities: [
        { ...C, label: "길동" }, { ...S, label: "영희", tone: "l3" }, R, ...cables, A,
        flow("v1", wire(sTop, cTop), "res", "진짜 목소리", { cycle: 4, window: [0, 0.42] }),
        flow("v2", [topOf(A, 0.3), [2.6, 6.2, 1.4], cTop], "bad", "가짜 목소리", { cycle: 4, window: [0.52, 0.94] }),
        tag("judge", lift(cTop, 1.6), "\"영희와 통화 중\" (길동의 판단)", "l4"),
      ],
      tiles: [
        { label: "판단 근거", value: "목소리 하나" },
        { label: "위조 가능", value: "예 → 보안성 없음", tone: "bad" },
      ],
    };
  },
};

const scene3: SceneDef = {
  badge: "개념",
  build: () => {
    const cy = 7;
    const w = (a: number, b: number): Window => [a, b];
    return {
      caption:
        "전화의 상태는 연결 전, 시도와 대기, 통화 중, 종료 순으로 바뀐다. TCP의 상태 변화도 이와 같다.",
      entities: [
        { ...C, label: "거는 쪽" }, { ...S, label: "받는 쪽" }, R, ...cables,
        flow("ring", wire(cTop, sTop), "req", "신호", { cycle: cy, window: [0.14, 0.32] }),
        flow("hello", wire(sTop, cTop), "res", "여보세요", { cycle: cy, window: [0.33, 0.46] }),
        flow("bye", wire(cTop, sTop), "req", "안녕", { cycle: cy, window: [0.74, 0.86] }),
        states("cs", [cTop[0] - 1.1, cTop[1] + 1.1, cTop[2] + 1.3], cy, [
          [w(0, 0.14), "연결 전", "neutral"],
          [w(0.14, 0.46), "연결 시도 중", "req"],
          [w(0.46, 0.74), "통화 중 (연결 완료)", "l4"],
          [w(0.74, 0.88), "종료 중", "warn"],
          [w(0.88, 1), "종료됨", "neutral"],
        ]),
        states("ss", [sTop[0] + 1.1, sTop[1] - 1.1, sTop[2] + 0.9], cy, [
          [w(0, 0.33), "연결 대기 (통화 대기)", "l3"],
          [w(0.33, 0.46), "받는 중", "res"],
          [w(0.46, 0.74), "통화 중 (연결 완료)", "l4"],
          [w(0.74, 0.88), "종료 중", "warn"],
          [w(0.88, 1), "종료됨", "neutral"],
        ]),
      ],
      tiles: [
        { label: "상태", value: "연결 전 → 시도·대기 → 통화 중 → 종료" },
      ],
    };
  },
};

const scene4: SceneDef = {
  badge: "개념",
  build: () => {
    const hw = box("hw", [0.6, 0.6, 0], [4.4, 3.2, 0.45], "neutral");
    const kernel = box("kernel", [0.6, 0.6, 1.1], [4.4, 3.2, 0.45], "l3");
    const user = box("user", [0.6, 0.6, 2.2], [4.4, 3.2, 0.3], "l7");
    const p1 = proc("proc-a", [1.0, 1.1, 2.5], "프로세스 (나)");
    const s1 = sock("sock-a", [2.7, 1.15, 2.5]);
    const p2 = proc("proc-b", [1.0, 2.6, 2.5]);
    const s2 = sock("sock-b", [2.7, 2.65, 2.5]);
    const out: P3 = [8, 2.2, 0.2];
    return {
      caption:
        "PC는 유저 모드, 커널, 하드웨어의 3층 구조다. 통신의 주체는 유저 모드의 프로세스이고, 프로세스는 소켓이라는 파일에 입출력해 커널의 TCP/IP와 주고받는다.",
      entities: [
        hw, kernel, user, p1, s1, p2, s2,
        tag("user-label", [6.6, -0.6, 3.3], "유저 모드 · 프로세스", "l7", { size: "sm" }),
        tag("sock-label", [6.6, -0.6, 2.4], "소켓 (파일)", "l4", { size: "sm" }),
        tag("kernel-label", [6.6, -0.6, 1.4], "커널 · TCP/IP 스택", "l3", { size: "sm" }),
        tag("hw-label", [6.6, -0.6, 0.3], "하드웨어 · NIC", "neutral", { size: "sm" }),
        cable("out", [5, 2.2, 0.2], out),
        { ...S, at: [8.4, 1.4], size: [1.2, 1.2, 1.6], label: "상대 서버" },
        flow("rw", [topOf(p1, 0.1), topOf(s1, 0.1), [3.1, 1.6, 1.8], [3.1, 1.6, 0.7], [5, 2.2, 0.2], out, [9, 2, 0.4]], "req", "write", { cycle: 3.6, window: [0, 0.6] }),
        flow("rd", [[9, 2, 0.4], out, [5, 2.2, 0.2], [3.1, 1.6, 0.7], [3.1, 1.6, 1.8], topOf(s1, 0.1), topOf(p1, 0.1)], "res", "read", { cycle: 3.6, window: [0.6, 1] }),
      ],
      tiles: [
        { label: "행위의 주체", value: "프로세스", tone: "l7" },
        { label: "행위의 대상", value: "소켓 (파일)", tone: "l4" },
        { label: "하는 일", value: "입출력 (R/W)" },
      ],
    };
  },
};

const PORTS = ["22", "80", "443", "3000", "3001", "3002"];
const slotCenter = (i: number): P3 => [0.5 + 1.0 * i + 0.5, 4.0 + 0.5, 0.4];

const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "port",
      label: "프로세스 B가 bind할 포트",
      options: [
        { value: "3000", label: "TCP 3000" },
        { value: "3001", label: "TCP 3001" },
      ],
    },
  ],
  defaults: { port: "3000" },
  build: ({ port }) => {
    const conflict = port === "3000";
    const A = proc("proc-a", [3.55, 1.05], "프로세스 A");
    const B = proc("proc-b", [5.6, 0.6], "프로세스 B");
    const used: Record<string, [string, Tone]> = { "22": ["sshd", "l4"], "80": ["web", "l4"], "3000": ["A", "l7"] };
    if (!conflict) used["3001"] = ["B", "l7"];
    const target = slotCenter(PORTS.indexOf(String(port)));
    return {
      caption: conflict
        ? "프로세스 A가 이미 TCP 3000번을 bind했다. B가 같은 번호를 bind하면 OS가 거절하고(EADDRINUSE), B는 통신할 수 없다."
        : "B가 비어 있는 3001번을 bind하면 성공한다. 포트에는 그 포트를 bind한 소켓과 그 소켓을 연 프로세스가 있으므로, 포트로 프로세스를 역추적할 수 있다.",
      entities: [
        A, B,
        shelf("ports", [0.5, 4.0, 0], PORTS.map((p) => ({ text: p, tone: used[p]?.[1] ?? "paper" })), { cell: 1.0, label: "TCP 포트" }),
        cable("bind-a", topOf(A, -0.6), slotCenter(3), { style: "dashed", tone: "l7", label: "bind" }),
        flow("bind-b", [topOf(B, 0.2), [target[0] + 1.2, target[1] - 1.6, 1.4], target], conflict ? "bad" : "l7", `bind ${port}`, {
          cycle: 2.6, window: [0, 0.6], fail: conflict,
        }),
        ...(conflict ? [tag("err", [target[0] + 0.4, target[1] + 1.6, 0.2], "EADDRINUSE · 이미 사용 중", "bad")] : []),
      ],
      tiles: [
        { label: "A", value: "TCP 3000 bind 성공", tone: "l4" },
        { label: "B", value: conflict ? "bind 실패" : "TCP 3001 bind 성공", tone: conflict ? "bad" : "l4" },
        { label: "포트 번호 범위", value: "16비트 · 0~65535" },
      ],
    };
  },
};

const scene6: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "bind",
      label: "bind할 때 지정한 출발지 IP",
      options: [
        { value: "any", label: "지정 안 함 (any)" },
        { value: "kt", label: "1.1.1.1 (KT)" },
        { value: "skt", label: "2.2.2.2 (SKT)" },
      ],
    },
    {
      kind: "toggle",
      id: "lan",
      label: "KT 랜선",
      options: [
        { value: "up", label: "연결" },
        { value: "down", label: "뽑음" },
      ],
    },
  ],
  defaults: { bind: "any", lan: "up" },
  build: ({ bind, lan }) => {
    const pc = host("client", [-0.6, 6.4], "철수 PC", { labelPos: "front" });
    const kt = router("kt", [0.1, 2.1], "KT 공유기 · 1.1.1.1", { tone: lan === "down" ? "neutral" : "l3", emphasis: lan === "down" ? "dim" : "normal" });
    const skt = box("skt", [3.95, 5.95, 0], [0.8, 0.8, 1.0], "l2", "휴대폰 (SKT) · 2.2.2.2", { labelPos: "front" });
    const net = cloud("net", [3.65, 1.15]);
    const naver = server("naver", [6.3, -0.7], "네이버", { size: [1.4, 1.4, 1.8] });
    const pcTop = topOf(pc, 0.2);
    const netTop = topOf(net, 0.3);
    const ktUp = lan === "up";
    let via: "kt" | "skt" | null;
    if (bind === "kt") via = ktUp ? "kt" : null;
    else if (bind === "skt") via = "skt";
    else via = ktUp ? "kt" : "skt";
    const pathVia = (r: typeof kt) => [pcTop, topOf(r, 0.3), netTop, topOf(naver, 0.3)];
    const decider = bind === "any" ? "OS (메트릭이 낮은 경로)" : "프로그램 코드 (bind)";
    const seen = via === "kt" ? "1.1.1.1" : via === "skt" ? "2.2.2.2" : "통신 불가";
    const caption =
      via === null
        ? "출발지 IP를 1.1.1.1로 bind했는데 KT 랜선을 뽑았다. 그 IP로 나갈 경로가 없어 통신하지 못한다."
        : bind === "any"
          ? `IP를 지정하지 않으면 OS가 메트릭(비용)을 보고 경로를 고른다. 지금은 ${via === "kt" ? "유선 KT" : "남은 SKT"} 쪽으로 나가므로 네이버에는 ${seen}로 보인다.`
          : `bind할 때 출발지 IP를 ${seen}로 지정하면 메트릭과 상관없이 그 주소로 통신한다. 대신 프로그램 코드를 고쳐야 한다.`;
    return {
      caption,
      entities: [
        pc, kt, skt, net, naver,
        cable("pc-kt", baseOf(pc), baseOf(kt), { style: ktUp ? "cable" : "bad" }),
        cable("pc-skt", baseOf(pc), baseOf(skt), { style: "dashed", label: "USB" }),
        cable("kt-net", baseOf(kt), baseOf(net)),
        cable("skt-net", baseOf(skt), baseOf(net), { style: "dashed" }),
        cable("net-naver", baseOf(net), baseOf(naver)),
        via
          ? flow("go", pathVia(via === "kt" ? kt : skt), "req", seen, { cycle: 3 })
          : flow("go", [pcTop, topOf(kt, 0.3)], "bad", "출발지 1.1.1.1", { cycle: 2.4, window: [0, 0.6], fail: true }),
      ],
      tiles: [
        { label: "네이버에 보이는 IP", value: seen, tone: via ? "l3" : "bad" },
        { label: "경로를 정한 것", value: decider },
        { label: "메트릭", value: "KT(유선) < SKT(무선)" },
      ],
    };
  },
};

// ---- 7절: 상태 변화 ----
type Who = "client" | "server" | "rst";
const st = (a: number, b: number, text: string, tone: Tone = "paper"): [Window, string, Tone] => [[a, b], text, tone];

function stateFrames(who: Who) {
  const cy = 11;
  const open = [
    st(0, 0.08, "CLOSED", "neutral"),
  ];
  const c: [Window, string, Tone][] = [...open, st(0.08, 0.28, "SYN_SENT", "req"), st(0.28, 0.6, "ESTABLISHED", "l4")];
  const s: [Window, string, Tone][] = [st(0, 0.18, "LISTEN", "l3"), st(0.18, 0.38, "SYN_RCVD", "res"), st(0.38, 0.6, "ESTABLISHED", "l4")];
  const flows = [
    flow("syn", wire(cTop, sTop), "req", "SYN", { cycle: cy, window: [0.08, 0.18] }),
    flow("synack", wire(sTop, cTop), "res", "SYN + ACK", { cycle: cy, window: [0.18, 0.28] }),
    flow("ack1", wire(cTop, sTop), "req", "ACK", { cycle: cy, window: [0.28, 0.38] }),
    flow("d1", wire(cTop, sTop), "req", "데이터", { cycle: cy, window: [0.4, 0.48], shape: "dot" as const }),
    flow("d2", wire(sTop, cTop), "res", "데이터", { cycle: cy, window: [0.49, 0.57], shape: "dot" as const }),
  ];
  // 먼저 끊는 쪽(active close)과 나중에 끊는 쪽(passive close)
  if (who === "rst") {
    c.push(st(0.6, 0.7, "ESTABLISHED", "l4"), st(0.7, 1, "CLOSED", "neutral"));
    s.push(st(0.6, 1, "CLOSED", "neutral"));
    flows.push(flow("rst", wire(sTop, cTop), "bad", "RST", { cycle: cy, window: [0.6, 0.7] }));
    return { cy, c, s, flows, timeWait: "없음 (RST로 즉시 종료)" };
  }
  const A = who === "client" ? c : s;
  const P = who === "client" ? s : c;
  const aTop = who === "client" ? cTop : sTop;
  const pTop = who === "client" ? sTop : cTop;
  const twTone: Tone = who === "client" ? "warn" : "bad";
  A.push(st(0.6, 0.68, "FIN_WAIT_1", "req"), st(0.68, 0.82, "FIN_WAIT_2", "req"), st(0.82, 0.97, "TIME_WAIT", twTone), st(0.97, 1, "CLOSED", "neutral"));
  P.push(st(0.6, 0.68, "ESTABLISHED", "l4"), st(0.68, 0.76, "CLOSE_WAIT", "res"), st(0.76, 0.88, "LAST_ACK", "res"), st(0.88, 1, "CLOSED", "neutral"));
  flows.push(
    flow("fin1", wire(aTop, pTop), "req", "FIN", { cycle: cy, window: [0.6, 0.68] }),
    flow("ack2", wire(pTop, aTop), "res", "ACK", { cycle: cy, window: [0.68, 0.76] }),
    flow("fin2", wire(pTop, aTop), "res", "FIN", { cycle: cy, window: [0.76, 0.82] }),
    flow("ack3", wire(aTop, pTop), "req", "ACK", { cycle: cy, window: [0.82, 0.88] }),
  );
  return { cy, c, s, flows, timeWait: who === "client" ? "클라이언트 (정상)" : "서버 (나오면 안 되는 상태)" };
}

const scene7: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "who",
      label: "먼저 끊는 쪽",
      options: [
        { value: "client", label: "클라이언트 (정상)" },
        { value: "server", label: "서버 (잘못 만든 서버)" },
        { value: "rst", label: "서버가 RST" },
      ],
    },
  ],
  defaults: { who: "client" },
  build: ({ who }) => {
    const f = stateFrames(who as Who);
    const caption =
      who === "client"
        ? "클라이언트는 Active로 연결을 걸고 끊는 것도 먼저 한다. 먼저 끊은 클라이언트가 TIME_WAIT를 거쳐 닫히고, 서버는 Passive로 LISTEN에서 기다렸다가 CLOSE_WAIT, LAST_ACK를 지나 닫힌다."
        : who === "server"
          ? "서버가 먼저 close()하면 서버가 Active 트랙을 탄다. 서버에 나오지 말아야 할 TIME_WAIT가 나타나고, 이것으로 잘못 만든 서버를 알아볼 수 있다."
          : "서버가 꼭 끊어야 하면 정상 절차 대신 RST로 매몰차게 끊는다. 양쪽 모두 곧바로 CLOSED가 되고 TIME_WAIT는 남지 않는다.";
    return {
      caption,
      entities: [
        { ...C, label: "클라이언트 (Active)" }, { ...S, label: "서버 (Passive)" }, R, ...cables,
        states(`cs-${who}`, [cTop[0] - 1.1, cTop[1] + 1.1, cTop[2] + 1.3], f.cy, f.c),
        states(`ss-${who}`, [sTop[0] + 1.1, sTop[1] - 1.1, sTop[2] + 0.9], f.cy, f.s),
        ...f.flows.map((x) => ({ ...x, id: `${x.id}-${who}` })),
      ],
      tiles: [
        { label: "연결을 거는 쪽", value: "클라이언트 (Active)" },
        { label: "TIME_WAIT", value: f.timeWait, tone: who === "server" ? "bad" : who === "client" ? "warn" : "neutral" },
      ],
    };
  },
};

const TOTAL = 16;
const LIVE = 3;
const scene8: SceneDef = {
  badge: "문제",
  controls: [
    { kind: "range", id: "tw", label: "서버가 먼저 끊은 연결 (2MSL 안에)", min: 0, max: TOTAL - LIVE, step: 1, unit: "개" },
  ],
  defaults: { tw: 6 },
  build: ({ tw }) => {
    const n = Number(tw);
    const free = TOTAL - LIVE - n;
    const full = free <= 0;
    const srv = server("server", [5.4, 0.6], "서버", { labelPos: "front", emphasis: full ? "alert" : "normal" });
    const all = Array.from({ length: TOTAL }, (_, i) =>
      i < LIVE ? { tone: "l4" as Tone, text: "E" } : i < LIVE + n ? { tone: "warn" as Tone, text: "TW" } : { tone: "paper" as Tone },
    );
    const half = TOTAL / 2;
    const rowA = shelf("sockets-a", [0.6, 3.8, 0], all.slice(0, half), { cell: 0.7, label: "서버 소켓" });
    const rowB = shelf("sockets-b", [0.6, 4.5, 0], all.slice(half), { cell: 0.7 });
    const newcomer = host("newcomer", [-1.6, 6.2], "새 클라이언트", { labelPos: "front", size: [1.2, 1.2, 0.9] });
    const target = topOf(srv, 0.3);
    return {
      caption: full
        ? `TIME_WAIT 소켓 ${n}개가 회수되지 않아 가용 소켓이 0개다. 새 클라이언트의 연결은 "소켓 생성 불가"로 실패한다. 물리적 부하가 아니라 유한 자원이 고갈된 것이다.`
        : `서버가 먼저 끊은 연결 ${n}개가 TIME_WAIT로 남아 있다. TIME_WAIT 소켓은 통신하지 않지만 아직 회수되지 않아 쓸 수 없다. 가용 소켓은 ${free}개다.`,
      entities: [
        srv, rowA, rowB, newcomer,
        cable("nc", baseOf(newcomer), baseOf(srv), { style: "dashed" }),
        flow("syn", [topOf(newcomer, 0.3), [2.6, 3.0, 2.2], target], full ? "bad" : "req", full ? "SYN → 거절" : "SYN", {
          cycle: 2.6, window: [0, 0.7], fail: full,
        }),
        ...(full ? [tag("full", lift(target, 1.1), "소켓 생성 불가", "bad")] : []),
      ],
      tiles: [
        { label: "ESTABLISHED", value: `${LIVE}개`, tone: "l4" },
        { label: "TIME_WAIT", value: `${n}개`, tone: "warn" },
        { label: "가용 소켓", value: `${Math.max(free, 0)}개`, tone: full ? "bad" : "neutral" },
      ],
    };
  },
};

const scene9: SceneDef = {
  badge: "보충",
  build: () => {
    const fw = box("fw", [3.0, 3.0, 0], [1.6, 1.6, 1.3], "neutral", "방화벽 · NAT (상태표)", { icon: "firewall" });
    const A = attacker("attacker", [5.4, 7.0], "공격자");
    return {
      caption:
        "TCP가 상대를 그 연결로 인정하는 근거는 다섯 값과 순서번호뿐이다. 이를 맞춘 위조 RST는 연결을 끊을 수 있고, 상태를 기억하는 중간 장비가 상태를 지워도 양 끝은 연결된 줄 안다.",
      entities: [
        C, S, fw, A,
        cable("c-fw", baseOf(C), baseOf(fw)), cable("fw-s", baseOf(fw), baseOf(S)),
        flow("d1", [cTop, topOf(fw, 0.3), sTop], "req", "데이터", { cycle: 4, window: [0, 0.4] }),
        flow("rst", [topOf(A, 0.3), [3.2, 7.2, 1.4], cTop], "bad", "위조 RST (순서번호 일치)", { cycle: 4, window: [0.48, 0.8] }),
        states("verdict", lift(cTop, 1.5), 4, [
          st(0, 0.8, "ESTABLISHED", "l4"),
          st(0.8, 1, "끊김 (상대가 진짜인지 모름)", "bad"),
        ]),
      ],
      tiles: [
        { label: "TCP가 확인하는 것", value: "5튜플 + 순서번호" },
        { label: "신원 확인", value: "TLS 인증서 (상위 계층)", tone: "l7" },
      ],
    };
  },
};

const sceneQa: SceneDef = {
  badge: "문답",
  build: () => {
    const was = server("was", [0.4, 5.4], "WAS (클라이언트)", { tone: "l3", labelPos: "front", size: [1.4, 1.4, 1.6] });
    const mx = box("proxy", [3.2, 3.2, 0], [1.3, 1.3, 0.9], "neutral", "프록시 · LB", { icon: "lb" });
    const db = server("db", [5.8, 0.6], "DB (서버)", { tone: "l7", labelPos: "front", size: [1.4, 1.4, 1.6] });
    const wTop = topOf(was, 0.3);
    const dTop = topOf(db, 0.3);
    const pTop = topOf(mx, 0.3);
    return {
      caption:
        "WAS–DB 사이의 소켓 에러는 TIME_WAIT와 다른 이야기다. 통신 채널이 끊긴 것이므로, 구간에서 패킷을 떠서 누가 RST를 보냈는지 확인한다. 유휴 시간이 지난 연결에 중간 장비가 RST로 답하는 경우도 있다.",
      entities: [
        was, mx, db,
        cable("w-p", baseOf(was), baseOf(mx)), cable("p-d", baseOf(mx), baseOf(db)),
        flow("q", [wTop, pTop, dTop], "req", "쿼리", { cycle: 4.4, window: [0, 0.35] }),
        flow("rst", [pTop, wTop], "bad", "RST (누가?)", { cycle: 4.4, window: [0.5, 0.75] }),
        tag("tap", [1.2, 5.0, 1.7], "TAP · 패킷 덤프", "warn"),
      ],
      tiles: [
        { label: "증상", value: "소켓 에러" },
        { label: "TIME_WAIT인가", value: "아니다 · 채널 단절", tone: "bad" },
        { label: "확인", value: "구간 패킷 덤프로 RST 발신자" },
      ],
    };
  },
};

export const tcpState: LessonScenes = {
  complete: true,
  sections: {
    "1": scene1, "2": scene2, "3": scene3, "4": scene4, "5": scene5,
    "6": scene6, "7": scene7, "8": scene8, "9": scene9, qa: sceneQa,
  },
  fallback: scene7,
};

export type { Entity, Tile };
