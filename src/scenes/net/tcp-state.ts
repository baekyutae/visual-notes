// 13강 TCP 세션과 상태 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, P3, SceneDef, Step, Tone } from "../types";
import { above, attacker, baseOf, box, cable, callout, cloud, db, flow, host, proc, router, server, shelf, sock, tag, topOf } from "../kit";

// ---- 공통 배역: 왼쪽 클라이언트, 오른쪽 서버, 가운데 라우터 ----
const C = host("client", [-0.9, 5.2], "클라이언트", { labelPos: "front" });
const S = server("server", [5.2, -0.9], "서버", { labelPos: "front" });
const R = router("router", [2.25, 2.25], "라우터");
const cTop = topOf(C, 0.15);
const sTop = topOf(S, 0.15);
const MID: P3 = [3.05, 3.05, 1.4];
const wire = (a: P3, b: P3): P3[] => [a, MID, b];
const cables = [cable("c-r", baseOf(C), baseOf(R)), cable("r-s", baseOf(R), baseOf(S))];
const named = (b: Block, label: string, o: Partial<Block> = {}): Block => ({ ...b, label, ...o });
const stateTag = (who: "c" | "s", text: string, tone: Tone) => tag(`state-${who}`, above(who === "c" ? C : S, 1.0), text, tone);

// =========================================================================== 1절
const scene1: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "물리적 연결",
      body: "클라이언트와 서버는 케이블과 라우터로 이어져 있다. 전구 회로의 폐회로처럼 전기·자기로 설명되는 물리적 연결이다.",
      changed: [["+", "케이블 · 라우터로 이어진 두 호스트"]],
      entities: [C, S, R, ...cables, flow("bits", wire(cTop, sTop), "neutral", "전기 신호")],
      tiles: [{ label: "물리 연결", value: "케이블 · 라우터" }],
    },
    {
      title: "가상 회선",
      body: "TCP의 연결은 그 위에 두 끝이 논리적으로 만든 회선, 즉 가상 회선(virtual circuit)이다. 케이블이 이어져 있다고 연결이 있는 것은 아니다.",
      key: "TCP의 \"연결\"은 선이 아니라 양 끝의 논리적 약속이다.",
      changed: [["+", "가상 회선 (논리적 연결)"]],
      focus: ["vc", "client", "server"],
      entities: [
        C, S, R, ...cables,
        { kind: "link", id: "vc", from: [cTop[0], cTop[1], cTop[2] + 1.2], to: [sTop[0], sTop[1], sTop[2] + 0.2], style: "virtual", tone: "l4", label: "가상 회선" },
      ],
      tiles: [
        { label: "물리 연결", value: "케이블 · 라우터" },
        { label: "TCP 연결", value: "양 끝의 논리적 판단", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 2절
const fake = attacker("fake", [3.6, 7.6], "순희 (목소리 같음)");
const scene2: SceneDef = {
  badge: "문제",
  steps: () => [
    {
      title: "목소리로 판단",
      body: "길동이가 전화를 걸고 영희가 \"어, 길동아\" 하고 받는다. 길동이는 영희의 목소리를 근거로 영희와 통화 중이라고 판단한다.",
      changed: [["+", "판단 근거: 목소리"]],
      entities: [
        named(C, "길동"), named(S, "영희", { tone: "l7" }), R, ...cables,
        flow("voice", wire(sTop, cTop), "res", "\"어, 길동아\""),
        tag("judge", above(C, 1.0), "영희와 통화 중", "l4"),
      ],
      tiles: [{ label: "판단 근거", value: "목소리" }],
    },
    {
      title: "흉내 낸 목소리",
      body: "목소리가 언니와 똑같은 순희가 대신 받아도 길동이는 영희와 통화 중이라고 믿는다. 판단은 근거가 맞았는지만 본다.",
      changed: [["+", "순희가 대신 받음"], ["~", "판단은 그대로: 영희와 통화 중"]],
      focus: ["fake", "client"],
      entities: [
        named(C, "길동"), named(S, "영희", { tone: "l7", emphasis: "dim" }), R, ...cables, fake,
        cable("c-fake", baseOf(C), baseOf(fake), { style: "dashed" }),
        flow("voice2", [topOf(fake, 0.15), [1.4, 7.4, 1.3], cTop], "warn", "\"어, 길동아\""),
        tag("judge", above(C, 1.0), "영희와 통화 중 (착각)", "warn"),
      ],
      tiles: [
        { label: "판단 근거", value: "목소리" },
        { label: "실제 상대", value: "순희", tone: "warn" },
      ],
    },
    {
      title: "위조된 근거",
      body: "연락처의 영희 번호를 희수가 몰래 자기 번호로 바꾸고 AI로 영희 목소리를 내면 길동이는 알아챌 수 없다. 근거를 위조할 수 있으면 연결에는 보안성이 없다.",
      key: "연결은 \"근거가 맞았다\"는 판단일 뿐 상대가 진짜라는 보증이 아니다.",
      changed: [["~", "연락처 번호 → 희수"], ["+", "딥페이크 목소리"], ["~", "보안성: 없음"]],
      focus: ["fake", "client"],
      entities: [
        named(C, "길동"), named(S, "영희", { tone: "l7", emphasis: "dim" }), R, ...cables,
        { ...fake, label: "희수 (딥페이크)" },
        cable("c-fake", baseOf(C), baseOf(fake), { style: "bad" }),
        flow("voice2", [topOf(fake, 0.15), [1.4, 7.4, 1.3], cTop], "bad", "가짜 영희 목소리"),
        tag("judge", above(C, 1.0), "영희와 통화 중 (착각)", "bad"),
      ],
      tiles: [
        { label: "판단 근거", value: "목소리 (위조 가능)" },
        { label: "보안성", value: "없음", tone: "bad" },
      ],
    },
  ],
};

// =========================================================================== 3절
const scene3: SceneDef = {
  badge: "개념",
  steps: () => {
    const base = [named(C, "거는 쪽"), named(S, "받는 쪽"), R, ...cables];
    return [
      {
        title: "연결 전",
        body: "전화를 걸기 전이다. 양쪽 모두 아무 연결도 없다.",
        entities: [...base, stateTag("c", "연결 전", "neutral"), stateTag("s", "연결 전", "neutral")],
        tiles: [{ label: "거는 쪽", value: "연결 전" }, { label: "받는 쪽", value: "연결 전" }],
      },
      {
        title: "시도 · 대기",
        body: "거는 쪽은 신호를 보내며 연결을 시도하고, 받는 쪽은 전원이 켜져 언제든 받을 수 있는 대기 상태다.",
        changed: [["~", "거는 쪽: 연결 시도 중"], ["~", "받는 쪽: 연결 대기"]],
        entities: [...base, flow("ring", wire(cTop, sTop), "req", "신호"), stateTag("c", "연결 시도 중", "req"), stateTag("s", "연결 대기", "l3")],
        tiles: [{ label: "거는 쪽", value: "연결 시도 중", tone: "req" }, { label: "받는 쪽", value: "연결 대기", tone: "l3" }],
      },
      {
        title: "통화 중",
        body: "받는 쪽이 \"여보세요\" 하면 양쪽 모두 연결 완료, 즉 통화 중이 된다.",
        changed: [["~", "양쪽: 연결 완료"]],
        entities: [...base, flow("hello", wire(sTop, cTop), "res", "여보세요"), stateTag("c", "통화 중", "l4"), stateTag("s", "통화 중", "l4")],
        tiles: [{ label: "거는 쪽", value: "연결 완료", tone: "l4" }, { label: "받는 쪽", value: "연결 완료", tone: "l4" }],
      },
      {
        title: "종료",
        body: "\"안녕\" 하고 끊는 중을 지나 종료된다. TCP의 상태 변화도 이 네 단계와 같다. 어휘가 어려워지는 건 여기에 소켓이 결합되기 때문이다.",
        key: "연결 전 → 시도·대기 → 연결 완료 → 종료",
        changed: [["~", "양쪽: 종료 중 → 종료됨"]],
        entities: [...base, flow("bye", wire(cTop, sTop), "req", "안녕"), stateTag("c", "종료 중", "warn"), stateTag("s", "종료 중", "warn")],
        tiles: [{ label: "거는 쪽", value: "종료 중 → 종료됨", tone: "warn" }, { label: "받는 쪽", value: "종료 중 → 종료됨", tone: "warn" }],
      },
    ];
  },
};

// =========================================================================== 4절
const HW = box("hw", [0, 0, 0], [5, 3.6, 0.5], "neutral", undefined, { footprint: false });
const KER = box("kernel", [0, 0, 1.2], [5, 3.6, 0.5], "l3", undefined, { footprint: false });
const USR = box("user", [0, 0, 2.4], [5, 3.6, 0.35], "l7", undefined, { footprint: false });
const P1 = proc("proc", [0.6, 1.2, 2.75], "프로세스 (나)");
const S1 = sock("sock", [2.6, 1.25, 2.75], "소켓");
const legend = (id: string, z: number, text: string, tone: Tone): Entity => callout(id, [5.0, 0.3, z], [6.4, -0.7, z], text, tone);
const floors: Entity[] = [
  HW, KER, USR,
  legend("lg-user", 2.6, "유저 모드", "l7"),
  legend("lg-kernel", 1.45, "커널 · TCP/IP 프로토콜 스택", "l3"),
  legend("lg-hw", 0.25, "하드웨어 · NIC", "neutral"),
];
const scene4: SceneDef = {
  badge: "개념",
  steps: () => [
    {
      title: "PC는 3층 집",
      body: "PC는 논리적으로 유저 모드, 커널, 하드웨어(NIC)의 3층이다. 커널의 TCP와 IP가 쌓인 것을 프로토콜 스택이라 한다.",
      changed: [["+", "유저 모드 · 커널 · 하드웨어"]],
      entities: floors,
    },
    {
      title: "주체는 프로세스",
      body: "TCP/IP 통신의 주체는 프로세스다. 게임에 로그인하면 캐릭터가 스폰되듯, PC에 로그인한 나는 프로세스 형태로 존재한다.",
      changed: [["+", "프로세스"]],
      focus: ["proc"],
      entities: [...floors, P1],
      tiles: [{ label: "행위의 주체", value: "프로세스", tone: "l7" }],
    },
    {
      title: "사이에 소켓",
      body: "프로세스가 커널의 TCP/IP와 주고받으려면 사이에 소켓이 있어야 한다. 소켓의 본질은 파일이고, 프로토콜을 추상화한 파일을 소켓이라 부른다.",
      changed: [["+", "소켓 (파일)"]],
      focus: ["sock"],
      entities: [...floors, P1, S1],
      tiles: [{ label: "행위의 주체", value: "프로세스", tone: "l7" }, { label: "행위의 대상", value: "소켓 (파일)", tone: "l4" }],
    },
    {
      title: "입출력",
      body: "프로세스가 소켓에 쓰면(write) 커널의 TCP/IP를 거쳐 NIC로 나간다. 주체가 대상에 하는 일은 기본적으로 입출력이다.",
      changed: [["+", "write → 커널 → NIC"]],
      entities: [
        ...floors, P1, S1,
        flow("rw", [topOf(P1, 0.05), topOf(S1, 0.05), [3.1, 1.75, 2.0], [3.1, 1.75, 0.8], [5.0, 1.75, 0.25], [7.4, 1.75, 0.25]], "req", "write()"),
      ],
      tiles: [{ label: "하는 일", value: "입출력 (R/W)" }],
    },
    {
      title: "bind",
      body: "전화하려면 번호를 알아야 하듯, 통신하려면 IP 주소와 포트 번호가 필요하다. 이 정보를 소켓에 묶는 것이 bind다.",
      key: "프로세스 – 소켓 – 프로토콜 스택. 이 구조로 장애 처리까지 설명된다.",
      changed: [["~", "소켓 = 파일 + IP · 포트"]],
      focus: ["sock"],
      entities: [...floors, P1, { ...S1, label: "소켓", sub: "IP 1.1.1.1 · 포트 3000" }],
      tiles: [{ label: "bind", value: "소켓에 IP · 포트를 묶음", tone: "l4" }],
    },
  ],
};

// =========================================================================== 5절
const PORTS = ["22", "80", "443", "3000", "3001", "3002"];
const CELL = 1.1;
const SHELF_AT: P3 = [0, 4.2, 0];
const slotTop = (i: number): P3 => [SHELF_AT[0] + CELL * i + CELL / 2, SHELF_AT[1] + CELL / 2, 0.4];
const PA = proc("proc-a", [2.95, 0.6, 0], "프로세스 A", { footprint: true });
const PB = proc("proc-b", [5.6, 0.0, 0], "프로세스 B", { footprint: true });
const ports = (owner: Record<string, string>) =>
  shelf(
    "ports",
    SHELF_AT,
    PORTS.map((p) => ({ text: owner[p] && owner[p] !== "sys" ? `${p}·${owner[p]}` : p, tone: owner[p] ? (owner[p] === "sys" ? "l4" : "l7") : "paper" })),
    { cell: CELL, label: "TCP 포트" },
  );
const scene5: SceneDef = {
  badge: "실험",
  steps: () => {
    const sys = { "22": "sys", "80": "sys" };
    return [
      {
        title: "유한 자원",
        body: "포트 번호는 16비트라 0~65535다. 이미 다른 소켓이 쓰는 번호는 다시 쓸 수 없다. 지금은 22, 80번이 쓰이고 있다.",
        entities: [ports(sys), PA, PB],
        tiles: [{ label: "포트 범위", value: "16비트 · 0~65535" }],
      },
      {
        title: "A가 3000",
        body: "프로세스 A가 OS에 \"TCP 3000번을 쓰겠다\"고 한다. 아무도 쓰지 않으므로 bind가 성공한다.",
        changed: [["+", "3000 → 프로세스 A"]],
        focus: ["proc-a", "ports"],
        entities: [ports({ ...sys, "3000": "A" }), PA, PB, flow("bind-a", [topOf(PA, 0.1), [3.5, 2.6, 1.2], slotTop(3)], "l7", "bind 3000")],
        tiles: [{ label: "A", value: "bind 성공", tone: "l4" }],
      },
      {
        title: "B도 3000?",
        body: "프로세스 B도 TCP 3000번을 달라고 한다. OS는 A가 이미 쓰고 있다며 거절한다(EADDRINUSE). 정보를 묶는 단계에서 실패하므로 B는 통신할 수 없다.",
        changed: [["+", "B의 bind 실패 (EADDRINUSE)"]],
        focus: ["proc-b", "ports"],
        entities: [
          ports({ ...sys, "3000": "A" }), PA, PB,
          flow("bind-b", [topOf(PB, 0.1), [5.2, 2.4, 1.4], slotTop(3)], "bad", "bind 3000", { fail: true }),
          tag("err", [slotTop(3)[0] - 0.4, slotTop(3)[1] + 1.8, 0], "EADDRINUSE", "bad"),
        ],
        tiles: [{ label: "A", value: "bind 성공", tone: "l4" }, { label: "B", value: "bind 실패", tone: "bad" }],
      },
      {
        title: "B는 3001",
        body: "B가 비어 있는 3001번을 쓰면 bind가 성공한다. 한 프로세스가 소켓을 여러 개 열어 포트를 여러 개 가질 수도 있다.",
        changed: [["+", "3001 → 프로세스 B"]],
        focus: ["proc-b", "ports"],
        entities: [ports({ ...sys, "3000": "A", "3001": "B" }), PA, PB, flow("bind-b2", [topOf(PB, 0.1), [5.4, 2.6, 1.2], slotTop(4)], "l7", "bind 3001")],
        tiles: [{ label: "A", value: "3000", tone: "l4" }, { label: "B", value: "3001", tone: "l4" }],
      },
      {
        title: "역추적",
        body: "포트 번호가 있으면 그 번호를 bind한 소켓이 있고, 그 소켓을 연 프로세스가 있다. 그래서 포트로 프로세스를 찾아낼 수 있다(예: ss -lntp).",
        key: "포트 → 소켓 → 프로세스. 포트는 사실상 프로세스 식별자다.",
        changed: [["+", "3000 → A 역추적"]],
        focus: ["proc-a", "ports"],
        entities: [ports({ ...sys, "3000": "A", "3001": "B" }), PA, PB, flow("trace", [slotTop(3), [3.5, 2.6, 1.2], topOf(PA, 0.1)], "warn", "ss -lntp")],
        tiles: [{ label: "역추적", value: "포트 → 소켓 → 프로세스" }],
      },
    ];
  },
};

// =========================================================================== 6절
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
  steps: ({ bind, lan }) => {
    const pc = host("client", [-1.0, 6.0], "철수 PC", { labelPos: "front" });
    const ktUp = lan === "up";
    const kt = router("kt", [0.1, 1.9], "KT 공유기", { sub: "1.1.1.1", tone: ktUp ? "l3" : "neutral", emphasis: ktUp ? "normal" : "dim" });
    const skt = box("skt", [3.9, 5.9, 0], [1.0, 1.0, 1.2], "l2", "휴대폰 (SKT)", { sub: "2.2.2.2", labelPos: "front" });
    const net = cloud("net", [3.6, 1.0]);
    const naver = server("naver", [6.3, -1.2], "네이버", { labelPos: "front" });
    const pTop = topOf(pc, 0.15);
    const scene = (extra: Entity[]): Entity[] => [
      pc, kt, skt, net, naver,
      cable("pc-kt", baseOf(pc), baseOf(kt), { style: ktUp ? "cable" : "bad" }),
      cable("pc-skt", baseOf(pc), baseOf(skt), { style: "dashed" }),
      cable("kt-net", baseOf(kt), baseOf(net)),
      cable("skt-net", baseOf(skt), baseOf(net), { style: "dashed" }),
      cable("net-naver", baseOf(net), baseOf(naver)),
      ...extra,
    ];
    const go = (via: "kt" | "skt") =>
      flow(`go-${via}`, [pTop, topOf(via === "kt" ? kt : skt, 0.2), topOf(net, 0.2), topOf(naver, 0.15)], "req", via === "kt" ? "출발지 1.1.1.1" : "출발지 2.2.2.2");
    const osVia = ktUp ? "kt" : "skt";
    let via: "kt" | "skt" | null;
    if (bind === "kt") via = ktUp ? "kt" : null;
    else if (bind === "skt") via = "skt";
    else via = osVia;
    const seen = via === "kt" ? "1.1.1.1" : via === "skt" ? "2.2.2.2" : "통신 불가";
    const steps: Step[] = [
      {
        title: "길이 둘",
        body: "철수의 PC에는 NIC가 두 개다. KT 공유기에 붙은 NIC(1.1.1.1)와 USB로 연결한 휴대폰(SKT, 2.2.2.2)이다. 인터넷으로 가는 경로도, IP도 둘이다.",
        changed: [["+", "NIC 2개 · 경로 2개"]],
        entities: scene([]),
      },
      {
        title: "OS가 고름",
        body: "IP를 지정하지 않으면 OS가 메트릭(비용)이 낮은 쪽을 고른다. 보통 유선이 무선보다 비용이 낮아 KT 쪽으로 나간다.",
        changed: [["+", `메트릭으로 ${osVia === "kt" ? "KT" : "SKT"} 선택`]],
        focus: [osVia, "client", "naver"],
        entities: scene([go(osVia)]),
        tiles: [{ label: "네이버에 보이는 IP", value: osVia === "kt" ? "1.1.1.1" : "2.2.2.2", tone: "l3" }, { label: "정한 것", value: "OS (메트릭)" }],
      },
      {
        title: "직접 바꿔 보기",
        body:
          via === null
            ? "출발지 IP를 1.1.1.1로 bind했는데 KT 랜선을 뽑았다. 그 IP로 나갈 경로가 없어 통신하지 못한다."
            : bind === "any"
              ? `IP를 지정하지 않았으므로 OS가 고른다. 지금은 ${via === "kt" ? "KT" : "남은 SKT"} 쪽으로 나가 네이버에는 ${seen}로 보인다.`
              : `bind할 때 출발지 IP를 ${seen}로 콕 집으면 메트릭과 상관없이 그 주소로 나간다. 대신 프로그램 코드를 고쳐야 한다.`,
        key: "랜선을 뽑는 것도 되지만, 정답은 bind할 때 IP를 지정하는 것이다.",
        controls: ["bind", "lan"],
        focus: via ? [via, "client", "naver"] : ["kt", "client"],
        entities: scene([via ? go(via) : flow("go-fail", [pTop, topOf(kt, 0.2)], "bad", "출발지 1.1.1.1", { fail: true })]),
        tiles: [
          { label: "네이버에 보이는 IP", value: seen, tone: via ? "l3" : "bad" },
          { label: "정한 것", value: bind === "any" ? "OS (메트릭)" : "프로그램 (bind)" },
        ],
      },
    ];
    return steps;
  },
};

// =========================================================================== 7절
type Who = "client" | "server" | "rst";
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
  steps: ({ who }) => {
    const w = who as Who;
    const base = [named(C, "클라이언트 (Active)"), named(S, "서버 (Passive)"), R, ...cables];
    const st = (c: [string, Tone], s: [string, Tone], extra: Entity[] = []): Entity[] => [
      ...base, stateTag("c", c[0], c[1]), stateTag("s", s[0], s[1]), ...extra,
    ];
    const tiles = (c: string, s: string) => [{ label: "클라이언트", value: c }, { label: "서버", value: s }];
    const open: Step[] = [
      {
        title: "LISTEN",
        body: "서버는 listen()을 불러 통화 대기 상태인 LISTEN으로 간다. 클라이언트는 아직 CLOSED다.",
        changed: [["~", "서버: CLOSED → LISTEN"]],
        focus: ["server"],
        entities: st(["CLOSED", "neutral"], ["LISTEN", "l3"]),
        tiles: tiles("CLOSED", "LISTEN"),
      },
      {
        title: "SYN",
        body: "클라이언트가 connect()로 연결 신호(SYN)를 보낸다. 거는 쪽이므로 Active이고, 상태는 SYN_SENT가 된다.",
        changed: [["+", "SYN →"], ["~", "클라이언트: SYN_SENT"]],
        focus: ["client"],
        entities: st(["SYN_SENT", "req"], ["LISTEN", "l3"], [flow("syn", wire(cTop, sTop), "req", "SYN")]),
        tiles: tiles("SYN_SENT", "LISTEN"),
      },
      {
        title: "SYN+ACK",
        body: "서버가 요청을 받고 SYN+ACK로 응답한다. 서버는 SYN_RCVD가 된다.",
        changed: [["+", "← SYN + ACK"], ["~", "서버: SYN_RCVD"]],
        focus: ["server"],
        entities: st(["SYN_SENT", "req"], ["SYN_RCVD", "res"], [flow("synack", wire(sTop, cTop), "res", "SYN + ACK")]),
        tiles: tiles("SYN_SENT", "SYN_RCVD"),
      },
      {
        title: "ACK",
        body: "클라이언트가 ACK를 보내면 양쪽 모두 ESTABLISHED, 즉 통화 중이다.",
        changed: [["+", "ACK →"], ["~", "양쪽: ESTABLISHED"]],
        entities: st(["ESTABLISHED", "l4"], ["ESTABLISHED", "l4"], [flow("ack", wire(cTop, sTop), "req", "ACK")]),
        tiles: tiles("ESTABLISHED", "ESTABLISHED"),
      },
    ];
    if (w === "rst") {
      return [
        ...open,
        {
          title: "RST",
          body: "서버가 꼭 끊어야 할 때는 정상 절차 대신 RST로 매몰차게 끊는다. 양쪽 모두 곧바로 CLOSED가 되고 TIME_WAIT는 남지 않는다.",
          key: "진상 손님처럼 서버가 끊어야 하면 RST.",
          changed: [["+", "← RST"], ["~", "양쪽: CLOSED"]],
          controls: ["who"],
          focus: ["server"],
          entities: st(["CLOSED", "neutral"], ["CLOSED", "neutral"], [flow("rst", wire(sTop, cTop), "bad", "RST")]),
          tiles: tiles("CLOSED", "CLOSED"),
        },
      ];
    }
    // 먼저 끊는 쪽 A(Active close), 나중 쪽 P(Passive close)
    const aIsC = w === "client";
    const A = aIsC ? "클라이언트" : "서버";
    const P = aIsC ? "서버" : "클라이언트";
    const aTop = aIsC ? cTop : sTop;
    const pTop = aIsC ? sTop : cTop;
    const pair = (a: [string, Tone], p: [string, Tone], f: Entity) => (aIsC ? st(a, p, [f]) : st(p, a, [f]));
    const tl = (a: string, p: string) => (aIsC ? tiles(a, p) : tiles(p, a));
    const twTone: Tone = aIsC ? "warn" : "bad";
    return [
      ...open,
      {
        title: "FIN",
        body: aIsC
          ? "할 말이 끝나면 클라이언트가 먼저 close()해 FIN(끊자)을 보낸다. 끊는 것도 행위이므로 Active한 클라이언트가 먼저 한다."
          : "서버가 먼저 close()해 FIN을 보낸다. 서버가 Active 트랙을 타게 되는, 잘못 만든 서버의 모습이다.",
        changed: [["+", `FIN (${A} → ${P})`], ["~", `${A}: FIN_WAIT_1`]],
        controls: ["who"],
        focus: [aIsC ? "client" : "server"],
        entities: pair(["FIN_WAIT_1", "req"], ["ESTABLISHED", "l4"], flow("fin1", wire(aTop, pTop), "req", "FIN")),
        tiles: tl("FIN_WAIT_1", "ESTABLISHED"),
      },
      {
        title: "ACK",
        body: `${P}는 "그래, 알았어" 하고 ACK로 답하고 CLOSE_WAIT로 간다. ${A}는 FIN_WAIT_2에서 상대의 FIN을 기다린다.`,
        changed: [["+", `ACK (${P} → ${A})`], ["~", `${P}: CLOSE_WAIT`], ["~", `${A}: FIN_WAIT_2`]],
        controls: ["who"],
        entities: pair(["FIN_WAIT_2", "req"], ["CLOSE_WAIT", "res"], flow("ack2", wire(pTop, aTop), "res", "ACK")),
        tiles: tl("FIN_WAIT_2", "CLOSE_WAIT"),
      },
      {
        title: "FIN",
        body: `${P}도 close()해 FIN을 보내고 LAST_ACK에서 마지막 확인을 기다린다.`,
        changed: [["+", `FIN (${P} → ${A})`], ["~", `${P}: LAST_ACK`]],
        controls: ["who"],
        entities: pair(["FIN_WAIT_2", "req"], ["LAST_ACK", "res"], flow("fin2", wire(pTop, aTop), "res", "FIN")),
        tiles: tl("FIN_WAIT_2", "LAST_ACK"),
      },
      {
        title: "TIME_WAIT",
        body: aIsC
          ? "클라이언트가 마지막 ACK를 보내고 TIME_WAIT에서 2MSL 동안 기다린다. 서버는 ACK를 받고 바로 CLOSED다. 먼저 끊은 쪽이 TIME_WAIT를 거친다."
          : "마지막 ACK를 보낸 서버에 TIME_WAIT가 남는다. 서버 쪽에서 나오지 말아야 할 상태다. 이것을 보면 서버가 규정을 지키지 않았다고 말할 수 있다.",
        key: "먼저 close()한 쪽이 TIME_WAIT를 거친다. 서버에 TIME_WAIT가 보이면 서버가 먼저 끊은 것이다.",
        changed: [["+", `ACK (${A} → ${P})`], ["~", `${A}: TIME_WAIT`], ["~", `${P}: CLOSED`]],
        controls: ["who"],
        focus: [aIsC ? "client" : "server"],
        entities: pair(["TIME_WAIT", twTone], ["CLOSED", "neutral"], flow("ack3", wire(aTop, pTop), "req", "ACK")),
        tiles: tl("TIME_WAIT (2MSL)", "CLOSED"),
      },
    ];
  },
};

// =========================================================================== 8절
const TOTAL = 16;
const LIVE = 3;
const scene8: SceneDef = {
  badge: "문제",
  controls: [{ kind: "range", id: "tw", label: "서버가 먼저 끊은 연결 (2MSL 안에)", min: 0, max: TOTAL - LIVE, step: 1, unit: "개" }],
  defaults: { tw: 13 },
  steps: ({ tw }) => {
    const srv = (n: number) =>
      server("server", [5.4, -0.6], "서버", {
        labelPos: "front",
        emphasis: LIVE + n >= TOTAL ? "alert" : "normal",
        meter: {
          value: LIVE + n,
          max: TOTAL,
          label: `${LIVE + n}/${TOTAL}`,
          tone: LIVE + n >= TOTAL ? "bad" : n > 0 ? "warn" : "l4",
        },
      });
    const newcomer = host("newcomer", [-3.6, 5.2], "새 클라이언트", { labelPos: "front" });
    const target = topOf(srv(0), 0.15);
    const table = (n: number) => {
      const all = Array.from({ length: TOTAL }, (_, i) =>
        i < LIVE ? { tone: "l4" as Tone, text: "E" } : i < LIVE + n ? { tone: "warn" as Tone, text: "TW" } : { tone: "paper" as Tone },
      );
      return [
        shelf("sock-a", [-0.6, 3.0, 0], all.slice(0, 8), { cell: 0.75, label: "서버 소켓" }),
        shelf("sock-b", [-0.6, 3.75, 0], all.slice(8), { cell: 0.75 }),
      ];
    };
    const tiles = (n: number) => {
      const free = TOTAL - LIVE - n;
      return [
        { label: "ESTABLISHED", value: `${LIVE}개`, tone: "l4" as Tone },
        { label: "TIME_WAIT", value: `${n}개`, tone: "warn" as Tone },
        { label: "가용 소켓", value: `${Math.max(free, 0)}개`, tone: (free <= 0 ? "bad" : "neutral") as Tone },
      ];
    };
    const n = Number(tw);
    const full = LIVE + n >= TOTAL;
    const syn = (fail: boolean) =>
      flow(fail ? "syn-fail" : "syn", [topOf(newcomer, 0.15), [2.4, 1.6, 2.2], target], fail ? "bad" : "req", fail ? "SYN → 소켓 없음" : "SYN", { fail });
    return [
      {
        title: "여유 있음",
        body: "서버 소켓 16개 중 3개가 연결 중(E)이고 나머지는 비어 있다. 새 클라이언트도 바로 붙는다. (칸 수는 설명용 축소 모형이다.)",
        entities: [srv(0), newcomer, ...table(0), syn(false)],
        tiles: tiles(0),
      },
      {
        title: "쌓임",
        body: "서버가 먼저 끊는 구조면 끊을 때마다 서버에 TIME_WAIT(TW)가 남는다. TIME_WAIT 소켓은 통신하지 않지만 아직 회수되지 않아 쓸 수 없다.",
        changed: [["+", "TIME_WAIT 6개"], ["~", "가용 소켓 13 → 7"]],
        focus: ["sock-a", "sock-b"],
        entities: [srv(6), newcomer, ...table(6), syn(false)],
        tiles: tiles(6),
      },
      {
        title: "고갈",
        body: full
          ? "접속이 몰려 TIME_WAIT가 가용 소켓을 모두 차지했다. 새 연결은 \"소켓 생성 불가\"로 실패한다. 물리적 부하가 아니라 유한 자원이 고갈된 것이다."
          : `TIME_WAIT ${n}개. 아직 가용 소켓이 ${TOTAL - LIVE - n}개 남아 새 연결을 받는다. 슬라이더를 끝까지 올려 보자.`,
        key: "TIME_WAIT는 가용 소켓이 아니다. 서버에 쌓이면 다른 프로세스까지 소켓을 못 얻는다.",
        changed: full ? [["~", "가용 소켓 0"], ["+", "새 연결 실패"]] : [["~", `TIME_WAIT ${n}개`]],
        controls: ["tw"],
        focus: full ? ["server", "sock-a", "sock-b"] : undefined,
        entities: [srv(n), newcomer, ...table(n), syn(full)],
        tiles: tiles(n),
      },
    ];
  },
};

// =========================================================================== 9절
const FW = box("fw", [2.2, 2.2, 0], [1.8, 1.8, 1.3], "neutral", "방화벽 · NAT", { icon: "firewall", sub: "상태표를 가진 장비" });
const ATK = attacker("attacker", [4.6, 6.4], "공격자");
const scene9: SceneDef = {
  badge: "보충",
  steps: () => {
    const base = [C, S, ...cables];
    return [
      {
        title: "TCP가 보는 것",
        body: "TCP가 상대를 \"그 연결\"로 인정하는 근거는 다섯 값(프로토콜, 양쪽 IP, 양쪽 포트)과 순서번호가 맞는지뿐이다. 상대가 누구인지는 확인하지 않는다.",
        changed: [["+", "근거: 5튜플 + 순서번호"]],
        entities: [...base, R, flow("d", wire(cTop, sTop), "req", "TCP · 3000 → 80 · seq 1001"), stateTag("c", "ESTABLISHED", "l4"), stateTag("s", "ESTABLISHED", "l4")],
        tiles: [{ label: "TCP가 확인하는 것", value: "5튜플 + 순서번호" }],
      },
      {
        title: "위조 RST",
        body: "다섯 값과 순서번호만 맞춘 위조 RST가 오면 클라이언트는 연결을 끊는다. 길동이가 가짜 목소리에 속는 것과 같다.",
        changed: [["+", "공격자의 위조 RST"], ["~", "클라이언트: CLOSED"]],
        focus: ["attacker", "client"],
        entities: [...base, R, ATK, flow("rst", [topOf(ATK, 0.15), [1.6, 7.2, 1.4], cTop], "bad", "위조 RST"), stateTag("c", "CLOSED (속음)", "bad"), stateTag("s", "ESTABLISHED", "l4")],
        tiles: [{ label: "방어", value: "순서번호 무작위화 · RST 검증 (RFC 5961)" }],
      },
      {
        title: "중간 장비",
        body: "상태를 기억하는 방화벽·NAT가 상태표에서 연결을 지우면 다음 패킷은 버려진다. 양 끝은 각자 자기 상태표만 보므로 여전히 연결된 줄 안다.",
        changed: [["+", "방화벽 · NAT"], ["-", "중간 장비의 상태 삭제"]],
        focus: ["fw"],
        entities: [
          C, S, FW, cable("c-fw", baseOf(C), baseOf(FW)), cable("fw-s", baseOf(FW), baseOf(S)),
          flow("drop", [cTop, topOf(FW, 0.2)], "bad", "버려짐", { fail: true }),
          stateTag("c", "ESTABLISHED", "l4"), stateTag("s", "ESTABLISHED", "l4"),
        ],
        tiles: [{ label: "대응", value: "keepalive · heartbeat" }],
      },
      {
        title: "신원은 TLS",
        body: "TCP의 연결 성립은 신원 확인이 아니다. 상대가 진짜인지는 TLS 같은 상위 계층이 인증서로 확인한다. 목소리 대신 위조할 수 없는 신분증을 요구하는 것이다.",
        key: "TCP 연결 ≠ 신원 확인. 신원은 TLS 인증서가 확인한다.",
        changed: [["+", "TLS 인증서 확인"]],
        entities: [...base, R, flow("tls", wire(sTop, cTop), "l7", "인증서"), stateTag("c", "인증서 확인", "l7"), stateTag("s", "ESTABLISHED", "l4")],
        tiles: [{ label: "신원 확인", value: "TLS 인증서 (상위 계층)", tone: "l7" }],
      },
    ];
  },
};

// =========================================================================== 질의응답
const WAS = server("was", [-0.9, 5.2], "WAS", { tone: "l3", labelPos: "front", sub: "커넥션 풀" });
const PX = box("proxy", [2.25, 2.25, 0], [1.6, 1.6, 1.0], "neutral", "프록시 · LB", { icon: "lb" });
const DB = db("db", [5.2, -0.9], "DB", { labelPos: "front" });
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const wTop = topOf(WAS, 0.15);
    const pTop = topOf(PX, 0.2);
    const dTop = topOf(DB, 0.15);
    const base = [WAS, PX, DB, cable("w-p", baseOf(WAS), baseOf(PX)), cable("p-d", baseOf(PX), baseOf(DB))];
    return [
      {
        title: "구조",
        body: "WAS와 DB 사이에는 통신 채널이 여러 개 열려 있다(커넥션 풀). WAS가 연결을 걸므로 WAS가 클라이언트, DB가 서버다. 사이에 프록시나 LB가 있을 수 있다.",
        entities: [...base, flow("q", [wTop, pTop, dTop], "req", "쿼리")],
        tiles: [{ label: "클라이언트", value: "WAS" }, { label: "서버", value: "DB" }],
      },
      {
        title: "소켓 에러",
        body: "로그의 소켓 에러는 TIME_WAIT와 다른 이야기다. 어떤 이유로 통신 채널 자체가 끊어진 것이다. 누가 먼저 끊자고 했는지가 중요하다.",
        changed: [["+", "RST 도착"]],
        focus: ["was"],
        entities: [...base, flow("rst", [pTop, wTop], "bad", "RST (누가?)"), tag("err", above(WAS, 1.0), "socket error", "bad")],
        tiles: [{ label: "TIME_WAIT인가", value: "아니다 · 채널 단절", tone: "bad" }],
      },
      {
        title: "패킷 덤프",
        body: "구간 어디든 패킷 분석기를 두고 RST가 나오는지, 누가 만드는지 본다. 클라우드에서는 TAP으로 덤프를 뜨는 구성을 검토한다. LB는 유휴 시간이 지난 연결에 RST로 답하기도 한다(보충).",
        key: "추측하지 말고 구간에서 패킷을 떠서 RST를 보낸 쪽을 찾는다.",
        changed: [["+", "TAP · 패킷 덤프"], ["~", "RST 발신자: 프록시 · LB"]],
        focus: ["proxy"],
        entities: [WAS, { ...PX, emphasis: "alert" }, DB, base[3], base[4], flow("rst", [pTop, wTop], "bad", "RST"), tag("tap", [1.0, 4.4, 1.6], "TAP · 패킷 덤프", "warn")],
        tiles: [{ label: "확인", value: "구간 패킷 덤프" }, { label: "후보", value: "LB 유휴 시간 초과 (보충)", tone: "warn" }],
      },
    ];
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

