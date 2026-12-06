// 15강 연결이라는 착각 — 절마다 장면, 장면마다 단계.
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
  proc,
  router,
  server,
  shelf,
  sock,
  sw,
  tag,
  topOf,
} from "../kit";

const named = (b: Block, label: string, o: Partial<Block> = {}): Block => ({ ...b, label, ...o });

// =========================================================================== 1절: 지금까지의 정리
const HW1 = box("hw", [-1.4, 3.8, 0], [3.2, 2.4, 0.55], "neutral", "NIC", {
  icon: "nic",
  footprint: false,
  labelPos: "front",
});
const KER1 = box("kernel", [-1.4, 3.8, 1.15], [3.2, 2.4, 0.55], "l3", undefined, { footprint: false });
const USR1 = box("user", [-1.4, 3.8, 2.3], [3.2, 2.4, 0.35], "l7", undefined, { footprint: false });
const P1 = proc("proc", [-1.0, 4.4, 2.65], "프로세스");
const SK1 = sock("sock", [0.45, 4.45, 2.65], "소켓", { sub: "포트 4000" });
const S1 = server("server", [5.6, -1.0], "서버", { sub: "포트 80", labelPos: "front" });
const stack1: Entity[] = [HW1, KER1, USR1, P1, SK1];
const lg1 = (id: string, z: number, text: string, tone: Tone): Entity =>
  callout(id, [1.8, 3.9, z], [2.9, 2.7, z], text, tone);

const scene1: SceneDef = {
  badge: "정리",
  steps: () => [
    {
      title: "주체는 프로세스",
      body: "통신 주체는 엔드포인트 안에서 실행 중인 프로세스다. L4 TCP는 포트 번호를 보고 어느 소켓과 프로세스에 데이터를 넘길지 정한다.",
      changed: [["+", "3계층 구조 · 프로세스 · 소켓"]],
      focus: ["proc", "sock", "kernel", "hw"],
      entities: [
        ...stack1,
        { ...S1, emphasis: "dim" },
        lg1("lg-u", 2.55, "유저 모드 · 프로세스", "l7"),
        lg1("lg-k", 1.45, "커널 · TCP 포트 분기", "l3"),
        lg1("lg-h", 0.3, "하드웨어 · NIC", "neutral"),
      ],
      tiles: [
        { label: "통신 주체", value: "프로세스", tone: "l7" },
        { label: "분기 기준", value: "TCP 포트 번호", tone: "l4" },
      ],
    },
    {
      title: "정책 교환 절차",
      body: "TCP 연결은 3-way handshaking으로 정책 정보를 교환하는 절차다. 이때 MSS와 SACK 같은 옵션이 양 끝 사이에 합의된다.",
      changed: [["+", "3-way · MSS · SACK 옵션 교환"]],
      focus: ["sock", "server", "opts"],
      entities: [
        ...stack1,
        S1,
        cable("c-s", baseOf(HW1), baseOf(S1)),
        flow("syn", [topOf(SK1, 0.15), [3.2, 2.2, 3.2], topOf(S1, 0.15)], "req", "SYN · MSS 1460 · SACK"),
        shelf(
          "opts",
          [2.0, 5.4, 0],
          [
            { text: "MSS", tone: "l4" },
            { text: "SACK", tone: "l4" },
            { text: "Win", tone: "l3" },
          ],
          { cell: 1.0, label: "합의된 정책 옵션" },
        ),
      ],
      tiles: [
        { label: "연결의 실체", value: "3-way 정책 교환", tone: "l4" },
        { label: "교환 옵션", value: "MSS · SACK 등", tone: "l3" },
      ],
    },
    {
      title: "난수 순서번호",
      body: "기본 헤더의 순서번호는 보안 때문에 난수로 시작한다. 제3자가 순서번호를 쉽게 맞혀 연결을 가로채거나 끊지 못하게 하려는 장치다.",
      key: "TCP 연결(가상 회선)은 물리선이 아니라 양 끝이 합의한 논리적 착각이다.",
      changed: [["+", "난수 ISN · 가상 회선"]],
      focus: ["vc", "isn", "server"],
      entities: [
        ...stack1,
        S1,
        cable("c-s", baseOf(HW1), baseOf(S1)),
        {
          kind: "link",
          id: "vc",
          from: [topOf(SK1, 0.3)[0], topOf(SK1, 0.3)[1], topOf(SK1, 0.3)[2] + 0.4],
          to: [topOf(S1, 0.3)[0], topOf(S1, 0.3)[1], topOf(S1, 0.3)[2] + 0.4],
          style: "virtual",
          tone: "l4",
          label: "가상 회선 (논리적 약속)",
        },
        flow("ack", [topOf(S1, 0.15), [3.2, 2.2, 2.6], topOf(SK1, 0.15)], "res", "SYN+ACK · seq=난수"),
        shelf(
          "isn",
          [2.0, 5.4, 0],
          [
            { text: "ISN", tone: "warn" },
            { text: "2841…", tone: "warn" },
            { text: "보안", tone: "l4" },
          ],
          { cell: 1.0, label: "난수 초기 순서번호" },
        ),
      ],
      tiles: [
        { label: "순서번호 시작", value: "난수 (보안)", tone: "warn" },
        { label: "가상 회선", value: "양 끝의 논리적 판단", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 2절: listen 소켓과 accept
const PC1 = host("pc1", [-2.4, 2.0], "PC 1", { labelPos: "front" });
const PC2 = host("pc2", [-1.0, 5.2], "PC 2", { labelPos: "front" });
const PC3 = host("pc3", [1.8, 7.2], "PC 3", { labelPos: "front" });
const LS2 = sock("listen", [2.4, -0.8, 0], "listen 소켓", { tone: "l3", sub: "LISTEN" });
const SRV2 = (load: number, tone: Tone, alert = false) =>
  server("srv", [5.6, -2.0], "서버 프로세스", {
    labelPos: "front",
    emphasis: alert ? "alert" : "normal",
    meter: { value: load, max: 100, label: `부하 ${load}%`, tone },
  });
const Z2 = plate("srv-zone", [1.9, -2.5], [5.9, 6.2], "l7", "서버 프로세스 영역");
const pool2 = (items: Slot[]) =>
  shelf("socks", [2.6, 1.8, 0], items, { cell: 0.9, label: "accept 통신 소켓" });
const slotPos2 = (i: number): P3 => [2.6 + 0.9 * i + 0.45, 1.8 + 0.45, 0.5];

const scene2: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "listen 대기",
      body: "서버 프로세스 하나가 listen 소켓을 열어 LISTEN 상태로 둔다. 이 소켓은 실제 데이터를 주고받지 않고 접속 요청만 받는다.",
      changed: [["+", "listen 소켓 (LISTEN)"]],
      focus: ["listen", "srv"],
      entities: [
        Z2,
        SRV2(5, "l4"),
        LS2,
        pool2([
          { text: "빈칸", tone: "paper" },
          { text: "빈칸", tone: "paper" },
          { text: "빈칸", tone: "paper" },
          { text: "…", tone: "paper" },
        ]),
        PC1,
        PC2,
        PC3,
      ],
      tiles: [
        { label: "listen 소켓", value: "접속 요청 수신 전용", tone: "l3" },
        { label: "통신 소켓", value: "0개" },
      ],
    },
    {
      title: "accept 새 소켓",
      body: "PC 1이 접속을 요청하면 서버는 accept로 PC 1 전용 소켓을 새로 만든다. listen 소켓은 계속 다음 접속을 기다리고, 새 소켓도 같은 서버 프로세스 소유다.",
      changed: [["+", "PC 1 → listen 접속"], ["+", "accept → 소켓 1 생성"]],
      focus: ["pc1", "listen", "socks"],
      entities: [
        Z2,
        SRV2(15, "l4"),
        LS2,
        pool2([
          { text: "S1", tone: "l4" },
          { text: "빈칸", tone: "paper" },
          { text: "빈칸", tone: "paper" },
          { text: "…", tone: "paper" },
        ]),
        PC1,
        PC2,
        PC3,
        cable("p1-s1", baseOf(PC1), [slotPos2(0)[0], slotPos2(0)[1], 0], { style: "dashed" }),
        flow("req1", [topOf(PC1, 0.15), [0.4, 0.8, 1.8], topOf(LS2, 0.15)], "req", "접속 요청"),
        flow("acc1", [topOf(LS2, 0.1), [3.0, 0.6, 1.1], slotPos2(0)], "l4", "accept → S1"),
      ],
      tiles: [
        { label: "PC 1 통신", value: "전용 소켓 S1", tone: "l4" },
        { label: "listen 소켓", value: "계속 LISTEN 유지", tone: "l3" },
      ],
    },
    {
      title: "100명 = 100번 send",
      body: "클라이언트가 100명이면 통신 소켓도 100개다. PC 1이 채팅 \"Hi\"를 한 번 보내면 서버는 소켓 100개에 100번 send해야 해 과부하가 쉽게 걸린다.",
      changed: [["+", "통신 소켓 100개"], ["~", "채팅 1줄 → send 100회 (+α)"]],
      focus: ["srv", "socks", "pc1", "pc2"],
      entities: [
        Z2,
        SRV2(95, "bad", true),
        LS2,
        pool2([
          { text: "S1", tone: "l4" },
          { text: "S2", tone: "l4" },
          { text: "S3", tone: "l4" },
          { text: "S100", tone: "warn" },
        ]),
        PC1,
        PC2,
        PC3,
        cable("p1-s", baseOf(PC1), [slotPos2(0)[0], slotPos2(0)[1], 0]),
        cable("p2-s", baseOf(PC2), [slotPos2(1)[0], slotPos2(1)[1], 0]),
        cable("p3-s", baseOf(PC3), [slotPos2(2)[0], slotPos2(2)[1], 0]),
        flow("hi", [topOf(PC1, 0.15), slotPos2(0), topOf(SRV2(95, "bad"), 0.15)], "req", "\"Hi\" 1회"),
        flow("fanout", [slotPos2(1), [1.2, 4.2, 1.5], topOf(PC2, 0.15)], "warn", "×100 send (+α)"),
      ],
      tiles: [
        { label: "소켓 수", value: "100개 + listen 1개", tone: "l4" },
        { label: "도배 1건 부하", value: "100배 이상", tone: "bad" },
      ],
    },
    {
      title: "느린 1명과 UDP",
      body: "PC 3 하나가 느리다고 나머지 99명을 같이 늦출 수는 없다. 그래서 게임 서버는 UDP를 써서 느린 쪽은 늦게 받게 두고 사양 좋은 쪽에 우선순위를 먼저 준다.",
      key: "클라이언트 N명이면 소켓 N개, 브로드캐스트 1건은 send N번이다.",
      changed: [["~", "PC 3 지연"], ["+", "게임 서버: UDP · 우선순위 분리"]],
      focus: ["pc3", "srv", "pc1"],
      entities: [
        Z2,
        SRV2(65, "warn"),
        LS2,
        pool2([
          { text: "S1", tone: "l4" },
          { text: "S2", tone: "l4" },
          { text: "S3!", tone: "bad" },
          { text: "S100", tone: "l4" },
        ]),
        PC1,
        PC2,
        named(PC3, "PC 3 (느림)", { tone: "warn", emphasis: "alert" }),
        cable("p1-s", baseOf(PC1), [slotPos2(0)[0], slotPos2(0)[1], 0]),
        cable("p2-s", baseOf(PC2), [slotPos2(1)[0], slotPos2(1)[1], 0]),
        cable("p3-s", baseOf(PC3), [slotPos2(2)[0], slotPos2(2)[1], 0], { style: "dashed" }),
        flow("fast", [slotPos2(0), [0.4, 2.2, 1.4], topOf(PC1, 0.15)], "res", "우선 전송"),
        flow("slow", [slotPos2(2), [3.0, 5.2, 1.4], topOf(PC3, 0.15)], "warn", "늦게 수신 (분리)"),
      ],
      tiles: [
        { label: "문제", value: "1명 지연 → 전체 하향 평준화", tone: "warn" },
        { label: "게임 서버 해법", value: "UDP + 우선순위", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 3절: 우선순위와 비동기 I/O
const scene3: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "io",
      label: "I/O 처리 방식",
      options: [
        { value: "sync", label: "직접 순차 send" },
        { value: "async", label: "OS 위임 (IOCP · epoll)" },
      ],
    },
    {
      kind: "toggle",
      id: "slow",
      label: "3번 소켓 상태",
      options: [
        { value: "normal", label: "정상 (1ms 가정)" },
        { value: "lag", label: "3번 지체 (+20ms)" },
      ],
    },
  ],
  defaults: { io: "sync", slow: "normal" },
  steps: ({ io, slow }) => {
    const isAsync = io === "async";
    const isLag = slow === "lag";
    const makeProc = (busy: number, tone: Tone, sub: string) =>
      proc("srv-proc", [-3.0, 6.2, 0], "서버 프로세스", {
        sub,
        footprint: true,
        labelPos: "front",
        meter: { value: busy, max: 100, label: `대기 ${busy}%`, tone },
      });
    const makeKernel = (sub: string, tone: Tone = "l3") =>
      box("kernel", [2.6, 1.4, 0], [2.2, 2.2, 1.1], tone, "OS 커널", { sub });
    const nic = box("nic", [7.0, -1.6, 0], [1.8, 1.8, 0.9], "l2", "NIC → 100명", {
      icon: "nic",
      labelPos: "front",
    });
    const qSlots = (lagOn: boolean, asyncOn: boolean): Slot[] => [
      { text: "0번", tone: "l4" },
      { text: "1번", tone: "l4" },
      { text: "2번", tone: "l4" },
      { text: lagOn ? "3번!" : "3번", tone: lagOn ? "bad" : "l4" },
      { text: "4번", tone: lagOn && !asyncOn ? "warn" : "l4" },
      { text: "99번", tone: lagOn && !asyncOn ? "bad" : asyncOn ? "l4" : "warn" },
    ];
    const qShelf = (lagOn: boolean, asyncOn: boolean) =>
      shelf("queue", [3.0, 7.0, 0], qSlots(lagOn, asyncOn), {
        cell: 0.9,
        label: asyncOn ? "커널 비동기 스케줄링" : "소켓 0~99 순차 send 대기열",
      });
    const links = (p: Block, k: Block) => [
      cable("p-k", baseOf(p), baseOf(k)),
      cable("k-n", baseOf(k), baseOf(nic)),
    ];

    const pStep1 = makeProc(75, "warn", "유저 모드 · 차례로 send");
    const kStep1 = makeKernel("송신 버퍼");
    const pStep2 = makeProc(95, "bad", "3번 지체로 전부 밀림");
    const kStep2 = makeKernel("송신 버퍼", "warn");

    const lastMs = isAsync ? (isLag ? "3번만 별도 지연" : "병렬 처리") : isLag ? "119ms (예시)" : "99ms (예시)";
    const pStep3 = makeProc(
      isAsync ? 18 : isLag ? 95 : 75,
      isAsync ? "l4" : isLag ? "bad" : "warn",
      isAsync ? "요청 위임 · 통지만 수신" : "유저 모드 · 차례로 send",
    );
    const kStep3 = makeKernel(isAsync ? "IOCP · epoll 스케줄링" : "직접 호출 대기", isAsync ? "l4" : "l3");

    return [
      {
        title: "차례로 send",
        body: "소켓 100개에 동시에 데이터를 보낼 방법은 없다. 프로세스가 0번부터 99번까지 차례로 send해야 하므로, 1회 1ms 가정 시 99번은 99ms 뒤에 전송된다.",
        changed: [["+", "0번 → 99번 순차 send"]],
        focus: ["srv-proc", "queue"],
        entities: [
          pStep1,
          kStep1,
          nic,
          ...links(pStep1, kStep1),
          qShelf(false, false),
          flow("seq", [topOf(pStep1, 0.15), [-0.8, 4.8, 0.2], topOf(kStep1, 0.2)], "req", "send(0)→…→send(99)"),
          flow("seq-out", [topOf(kStep1, 0.2), topOf(nic, 0.15)], "req"),
        ],
        tiles: [
          { label: "동시 send", value: "불가능 (순차 호출)", tone: "warn" },
          { label: "99번 대기(가정)", value: "99ms", tone: "warn" },
        ],
      },
      {
        title: "앞이 느리면 밀림",
        body: "3번 소켓에서 20ms가 지체되면 뒤쪽 4~99번 소켓이 전부 밀린다. 그래서 클라이언트별 스케줄링과 우선순위는 매우 예민한 주제가 된다.",
        changed: [["~", "3번 +20ms 지체"], ["~", "뒤쪽 96개 전부 밀림"]],
        focus: ["queue", "srv-proc"],
        entities: [
          pStep2,
          kStep2,
          nic,
          ...links(pStep2, kStep2),
          qShelf(true, false),
          flow("stall", [topOf(pStep2, 0.15), [-0.4, 4.4, 0.4], topOf(kStep2, 0.2)], "bad", "3번 지체 (+20ms)"),
        ],
        tiles: [
          { label: "지체 지점", value: "3번 소켓 (+20ms)", tone: "bad" },
          { label: "99번 대기(가정)", value: "119ms", tone: "bad" },
        ],
      },
      {
        title: "OS 위임 비교",
        body: isAsync
          ? "전송을 OS 커널에 위임하고 프로세스는 완료·준비 통지만 받는다. Windows IOCP는 완료 통지형, Linux epoll은 준비 통지형(완료형은 io_uring)으로 동작한다."
          : isLag
            ? "프로세스가 직접 순차 send를 호출하는 중 3번이 지체돼 뒤쪽 96개가 모두 밀렸다. I/O 방식을 OS 위임으로 바꿔 차이를 확인해 보자."
            : "프로세스가 직접 0~99번을 차례로 send하면 마지막 소켓은 99ms를 기다린다. 3번 지체를 켜거나 OS 위임으로 전환해 비교해 보자.",
        key: "고성능 I/O는 프로세스가 직접 send를 붙잡지 않고 OS 커널(IOCP·epoll)에 위임한다.",
        controls: ["io", "slow"],
        changed: isAsync
          ? [["+", "OS 비동기 위임 · 통지 수신"]]
          : [["~", isLag ? "순차 send + 3번 지체" : "순차 send"]],
        focus: isAsync ? ["kernel", "srv-proc", "nic"] : ["srv-proc", "queue"],
        entities: [
          pStep3,
          kStep3,
          nic,
          ...links(pStep3, kStep3),
          qShelf(isLag, isAsync),
          ...(isAsync
            ? [
                flow("req", [topOf(pStep3, 0.15), [-0.6, 4.0, 0.6], topOf(kStep3, 0.2)], "req", "I/O 요청 위임"),
                flow("notify", [topOf(kStep3, 0.2), [0.8, 5.7, 0.1], topOf(pStep3, 0.15)], "res", "완료 · 준비 통지"),
              ]
            : [
                flow(
                  "direct",
                  [topOf(pStep3, 0.15), [-0.8, 4.8, 0.2], topOf(kStep3, 0.2)],
                  isLag ? "bad" : "req",
                  isLag ? "3번 지체 → 전체 밀림" : "send(0)→…→send(99)",
                ),
                flow("direct-out", [topOf(kStep3, 0.2), topOf(nic, 0.15)], isLag ? "bad" : "req"),
              ]),
        ],
        tiles: [
          { label: "처리 방식", value: isAsync ? "OS 위임 (IOCP · epoll)" : "프로세스 직접 순차", tone: isAsync ? "l4" : "warn" },
          { label: "99번 도달", value: lastMs, tone: isAsync ? "l4" : isLag ? "bad" : "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절: 서버는 끊긴 줄 모른다
const C4 = host("client", [-1.2, 5.2], "철수 PC", { sub: "5.5.5.50", labelPos: "front" });
const N4 = cloud("net", [2.1, 2.1], "인터넷", { sub: "RTT 50ms" });
const S4 = server("server", [5.4, -1.2], "서버", { sub: "7.7.7.7", labelPos: "front" });
const ATK4 = attacker("fake", [3.6, 7.0], "공격자 (가정)", { labelPos: "front" });
const path4 = (a: P3, b: P3): P3[] => [a, topOf(N4, 0.25), b];

const scene4: SceneDef = {
  badge: "문제",
  steps: () => [
    {
      title: "정상 로그인",
      body: "철수 PC(5.5.5.50)가 인터넷 너머 서버(7.7.7.7)에 TCP 연결을 맺고 로그인했다. 양쪽 모두 ESTABLISHED 상태이며 서버는 철수를 로그인 중으로 기록한다.",
      changed: [["+", "ESTABLISHED · 철수 로그인"]],
      entities: [
        C4,
        N4,
        S4,
        cable("c-n", baseOf(C4), baseOf(N4)),
        cable("n-s", baseOf(N4), baseOf(S4)),
        flow("login", path4(topOf(C4, 0.15), topOf(S4, 0.15)), "req", "연결 + 로그인"),
        tag("st-c", above(C4, 1.0), "ESTABLISHED", "l4"),
        tag("st-s", above(S4, 1.0), "철수: 로그인 중", "l4"),
      ],
      tiles: [
        { label: "철수 PC", value: "ESTABLISHED", tone: "l4" },
        { label: "서버 판단", value: "철수 로그인 중", tone: "l4" },
      ],
    },
    {
      title: "블루스크린 ✕",
      body: "철수 PC가 블루스크린으로 죽거나 랜선이 뽑히면 RST조차 보낼 수 없다. 현실에서는 끊겼지만 서버는 아무 신호도 못 받아 여전히 연결돼 있다고 믿는다.",
      changed: [["-", "물리 단절 · RST 전송 불가"], ["~", "서버 판단: 그대로 ESTABLISHED"]],
      focus: ["client", "server"],
      entities: [
        named(C4, "철수 PC (다운)", { tone: "bad", emphasis: "alert" }),
        N4,
        S4,
        cable("c-n", baseOf(C4), baseOf(N4), { style: "bad" }),
        cable("n-s", baseOf(N4), baseOf(S4)),
        flow("no-rst", [topOf(C4, 0.15), [0.8, 3.6, 1.3]], "bad", "RST도 못 보냄", { fail: true }),
        tag("st-c", above(C4, 1.0), "커널 다운 · 끊김", "bad"),
        tag("st-s", above(S4, 1.0), "여전히 로그인 중 (착각)", "warn"),
      ],
      tiles: [
        { label: "현실 (철수)", value: "단절 · RST 없음", tone: "bad" },
        { label: "서버 판단", value: "여전히 ESTABLISHED", tone: "warn" },
      ],
    },
    {
      title: "재부팅 재로그인",
      body: "철수가 PC를 재부팅한 뒤 새 연결을 맺어 다시 로그인을 시도한다. 철수에게는 끊긴 뒤 다시 들어오는 지극히 정상적인 행동이다.",
      changed: [["+", "재부팅 · 새 연결 로그인"]],
      focus: ["client", "server"],
      entities: [
        named(C4, "철수 PC (재부팅)"),
        N4,
        S4,
        cable("c-n", baseOf(C4), baseOf(N4)),
        cable("n-s", baseOf(N4), baseOf(S4)),
        flow("relogin", path4(topOf(C4, 0.15), topOf(S4, 0.15)), "req", "새 연결 + 다시 로그인"),
        tag("st-c", above(C4, 1.0), "새 연결 시도", "req"),
        tag("st-s", above(S4, 1.0), "기존 철수 아직 로그인 중!", "warn"),
      ],
      tiles: [
        { label: "철수 의도", value: "정상 재로그인", tone: "req" },
        { label: "서버 상태", value: "기존 세션 잔존", tone: "warn" },
      ],
    },
    {
      title: "재로그인? 해킹?",
      body: "서버 눈에는 이미 로그인된 철수가 또 로그인하는 것처럼 보인다. 정상 사용자의 재로그인인지 공격자의 계정 탈취인지 서버는 구별할 방법이 없다.",
      key: "랜선 분리·커널 다운에는 RST가 없다. 서버는 재로그인과 해킹을 구별하지 못한다.",
      changed: [["~", "재로그인 vs 해킹 판별 불가"]],
      focus: ["server", "fake", "client"],
      entities: [
        named(C4, "철수 PC (재부팅)"),
        N4,
        { ...S4, emphasis: "alert" },
        ATK4,
        cable("c-n", baseOf(C4), baseOf(N4)),
        cable("n-s", baseOf(N4), baseOf(S4)),
        cable("a-n", baseOf(ATK4), baseOf(N4), { style: "dashed" }),
        flow("who1", path4(topOf(C4, 0.15), topOf(S4, 0.15)), "warn", "재로그인?"),
        flow("who2", [topOf(ATK4, 0.15), topOf(N4, 0.25), topOf(S4, 0.15)], "bad", "해킹?"),
        tag("st-s", above(S4, 1.0), "구별 불가 (!)", "bad"),
      ],
      tiles: [
        { label: "서버 판별", value: "재로그인 vs 해킹 불가", tone: "bad" },
        { label: "필요한 것", value: "주기적 검증 (하트비트)", tone: "l4" },
      ],
    },
  ],
};

// =========================================================================== 5절: health check와 heartbeat
const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "env",
      label: "통신 경로",
      options: [
        { value: "wan", label: "인터넷 너머 (RTT 50ms)" },
        { value: "lan", label: "같은 LAN (< 1ms)" },
      ],
    },
    {
      kind: "range",
      id: "period",
      label: "하트비트 주기",
      min: 2,
      max: 30,
      step: 2,
      unit: "초",
    },
  ],
  defaults: { env: "wan", period: 16 },
  steps: ({ env, period }) => {
    const isLan = env === "lan";
    const p = Number(period);
    const blindGap = p * 2; // 2회 연속 무응답 기준 최대 공백 예시
    const noisePct = Math.min(100, Math.round((30 / p) * (isLan ? 14 : 34)));
    const noiseTone: Tone = noisePct >= 75 ? "bad" : noisePct >= 40 ? "warn" : "l4";

    const lanZone = plate("lan-zone", [-3.8, 2.2], [12.8, 6.4], "l2", "LAN (5.5.5.x)");
    const pc = host("client", [-1.8, 4.4], "PC 5.5.5.50", { labelPos: "front" });
    const sw5 = sw("sw", [0.4, 3.0], "스위치", { labelPos: "front" });
    const r5 = router("router", [2.8, -0.8], "라우터 .1");
    const srvLan = server("srv-lan", [6.8, 5.0], "LAN 서버 .100", {
      sub: "RTT < 1ms",
      labelPos: "front",
      meter: isLan ? { value: noisePct, max: 100, label: `트래픽 ${noisePct}%`, tone: noiseTone } : undefined,
      emphasis: isLan ? "normal" : "dim",
    });
    const srvWan = server("srv-wan", [6.4, -2.6], "외부 서버 7.7.7.7", {
      sub: "RTT 50ms",
      labelPos: "front",
      meter: !isLan ? { value: noisePct, max: 100, label: `트래픽 ${noisePct}%`, tone: noiseTone } : undefined,
      emphasis: !isLan ? "normal" : "dim",
    });

    const baseLinks = (cut: boolean): Entity[] => [
      cable("pc-sw", baseOf(pc), baseOf(sw5), { style: cut ? "bad" : "cable" }),
      cable("sw-lan", baseOf(sw5), baseOf(srvLan)),
      cable("sw-r", baseOf(sw5), baseOf(r5)),
      cable("r-wan", baseOf(r5), baseOf(srvWan)),
    ];

    const hbSlots = (mode: "ok" | "cut" | "exp"): Slot[] => {
      if (mode === "ok") {
        return [
          { text: "Hi", tone: "l4" },
          { text: "OK", tone: "l4" },
          { text: "Hi", tone: "l4" },
          { text: "OK", tone: "l4" },
          { text: "Hi", tone: "l4" },
        ];
      }
      if (mode === "cut") {
        return [
          { text: "OK", tone: "l4" },
          { text: "단절", tone: "bad" },
          { text: "무응답", tone: "warn" },
          { text: "무응답", tone: "bad" },
          { text: "감지!", tone: "bad" },
        ];
      }
      const gapTone: Tone = p >= 20 ? "bad" : p >= 10 ? "warn" : "l4";
      return [
        { text: `${p}초`, tone: "l4" },
        { text: `${p * 2}초`, tone: gapTone },
        { text: "공백", tone: gapTone },
        { text: isLan ? "<1ms" : "50ms", tone: isLan ? "l4" : "warn" },
        { text: noisePct >= 75 ? "시끄럼" : "적정", tone: noiseTone },
      ];
    };

    const hbShelf = (mode: "ok" | "cut" | "exp") =>
      shelf("hb-ticks", [2.4, 9.4, 0], hbSlots(mode), {
        cell: 0.85,
        label: mode === "exp" ? `주기 ${p}초 · 트레이드오프` : "하트비트 기록",
      });

    const pathToTarget: P3[] = isLan
      ? [topOf(pc, 0.15), topOf(sw5, 0.2), topOf(srvLan, 0.15)]
      : [topOf(pc, 0.15), topOf(sw5, 0.2), topOf(r5, 0.2), topOf(srvWan, 0.15)];
    const pathBack: P3[] = isLan
      ? [topOf(srvLan, 0.15), [3.8, 6.6, 0.6], topOf(pc, 0.15)]
      : [topOf(srvWan, 0.15), [4.6, 2.2, 1.0], [1.6, 4.6, 1.0], topOf(pc, 0.15)];
    const pathTagPos: P3 = isLan ? [9.6, 4.8, 1.8] : above(srvWan, 2.8);

    return [
      {
        title: "살아 있니?",
        body: "판단과 현실이 어긋날 수 있으므로 연결 중에도 \"살아 있니?(Hi)\"를 주기적으로 주고받는다. 보안 쪽은 헬스 체크, 앱·게임 쪽은 하트비트라고 부른다.",
        changed: [["+", "주기적 하트비트(Hi ↔ OK)"]],
        focus: ["client", "srv-wan", "hb-ticks"],
        entities: [
          lanZone,
          pc,
          sw5,
          r5,
          { ...srvLan, emphasis: "dim", meter: undefined },
          { ...srvWan, emphasis: "normal", meter: undefined },
          ...baseLinks(false),
          hbShelf("ok"),
          flow("hi", [topOf(pc, 0.15), topOf(sw5, 0.2), topOf(r5, 0.2), topOf(srvWan, 0.15)], "req", "Hi? (하트비트)"),
          flow("ok", [topOf(srvWan, 0.15), [4.6, 2.2, 1.0], [1.6, 4.6, 1.0], topOf(pc, 0.15)], "res", "살아 있음 OK"),
        ],
        tiles: [
          { label: "보안 용어", value: "헬스 체크 (Health check)", tone: "l3" },
          { label: "앱 · 게임 용어", value: "하트비트 (Heartbeat)", tone: "l4" },
        ],
      },
      {
        title: "주기만큼 공백",
        body: "랜선이 뽑혀도 다음 하트비트 주기가 돌아와 무응답을 확인할 때까지 서버는 끊김을 알지 못한다. 주기를 15·30초로 길게 잡으면 그만큼 착각 공백이 생긴다.",
        changed: [["-", "랜선 단절"], ["~", "무응답 확인까지 감지 지연"]],
        focus: ["client", "srv-wan", "hb-ticks"],
        entities: [
          lanZone,
          named(pc, "PC (단절)", { tone: "bad", emphasis: "alert" }),
          sw5,
          r5,
          { ...srvLan, emphasis: "dim", meter: undefined },
          { ...srvWan, emphasis: "normal", meter: undefined },
          ...baseLinks(true),
          hbShelf("cut"),
          flow("probe", [topOf(srvWan, 0.15), topOf(r5, 0.2), topOf(sw5, 0.2)], "bad", "Hi? → 무응답", { fail: true }),
          tag("gap", above(srvWan, 1.0), "주기만큼 인지 공백", "warn"),
        ],
        tiles: [
          { label: "긴 주기 (15·30초)", value: "끊김 감지 공백 증가", tone: "warn" },
          { label: "TCP keepalive 기본", value: "Linux 2시간 (보충)", tone: "neutral" },
        ],
      },
      {
        title: "주기·환경 조절",
        body: isLan
          ? `같은 LAN은 RTT 1ms 미만이고 대역폭이 넉넉해 주기 ${p}초(최대 공백 약 ${blindGap}초)도 부담이 적다. 인터넷 경로로 바꿔 같은 주기의 차이를 비교해 보자.`
          : p <= 6
            ? `인터넷 너머(RTT 50ms)에서 주기를 ${p}초로 짧게 잡으면 끊김은 빨리 알지만, 실제 데이터보다 하트비트가 네트워크를 시끄럽게 만든다.`
            : p >= 20
              ? `주기 ${p}초는 하트비트 부담은 적지만 끊김 감지까지 최대 약 ${blindGap}초 공백이 생긴다. 그사이 재로그인과 해킹을 구별하기 어렵다.`
              : `인터넷 너머(RTT 50ms)에서 주기 ${p}초다. 감지 공백(약 ${blindGap}초)과 하트비트 트래픽 사이의 균형을 환경에 맞춰 정해야 한다.`,
        key: "주기가 길면 공백이 늘고 짧으면 네트워크가 시끄럽다. LAN과 인터넷은 전략이 다르다.",
        controls: ["env", "period"],
        changed: [["~", `${isLan ? "LAN (<1ms)" : "인터넷 (50ms)"} · 주기 ${p}초`]],
        focus: ["client", isLan ? "srv-lan" : "srv-wan", "hb-ticks"],
        entities: [
          lanZone,
          pc,
          sw5,
          r5,
          srvLan,
          srvWan,
          ...baseLinks(false),
          hbShelf("exp"),
          flow("hb-go", pathToTarget, "req", `Hi? (${p}초마다)`, { dur: Math.max(0.8, Math.min(2.6, p / 8)) }),
          flow("hb-re", pathBack, "res", "OK", { dur: Math.max(0.8, Math.min(2.6, p / 8)) }),
          tag("path-t", pathTagPos, isLan ? "LAN · 자주 보내도 여유" : noisePct >= 75 ? "하트비트 과다!" : "인터넷 · 적정량 필요", noiseTone),
        ],
        tiles: [
          { label: "최대 감지 공백(2회)", value: `약 ${blindGap}초`, tone: blindGap >= 30 ? "bad" : blindGap >= 16 ? "warn" : "l4" },
          { label: "하트비트 부담", value: noisePct >= 75 ? "높음 (시끄러움)" : noisePct >= 40 ? "보통" : "낮음", tone: noiseTone },
        ],
      },
    ];
  },
};

// =========================================================================== 6절: 다운로드 중 랜선을 뽑으면
const TRY6 = [1, 3, 7, 15, 31];
const scene6: SceneDef = {
  badge: "실험",
  controls: [{ kind: "range", id: "cut", label: "랜선 분리 시간", min: 1, max: 35, step: 1, unit: "초" }],
  defaults: { cut: 9 },
  steps: ({ cut }) => {
    const d = Number(cut);
    const idx = TRY6.findIndex((t) => t >= d);
    const alive = idx !== -1;
    const resumeAt = alive ? TRY6[idx] : 0;
    const extraWait = alive ? resumeAt - d : 0;

    const makeClient = (buf: number, tone: Tone, sub?: string, alert = false) =>
      host("client", [-1.4, 5.2], "클라이언트", {
        sub,
        labelPos: "front",
        emphasis: alert ? "alert" : "normal",
        meter: { value: buf, max: 100, label: `버퍼 ${buf}%`, tone },
      });
    const r6 = (label = "공유기") => router("router", [2.2, 2.2], label);
    const s6 = server("server", [5.4, -1.0], "다운로드 서버", { labelPos: "front" });
    const wire6 = (a: P3, b: P3): P3[] => [a, topOf(r6(), 0.25), b];

    const rtoShelf = (slots: Slot[], label = "재전송 시점 (RTO 1→2→4→8→16초)") =>
      shelf("rto", [4.2, 7.0, 0], slots, { cell: 0.92, label });

    const expSlots: Slot[] = TRY6.map((t, i) => ({
      text: `${t}초`,
      tone: !alive || i < idx ? "bad" : i === idx ? "l4" : "paper",
    }));

    const c1 = makeClient(85, "l4", "다운로드 중");
    const c2 = makeClient(55, "warn", "랜선 뽑힘 (진행 멈춤)");
    const c3 = makeClient(
      alive ? Math.max(15, 80 - resumeAt * 3) : 0,
      !alive ? "bad" : idx <= 1 ? "l4" : "warn",
      alive ? `${d}초 뒤 재연결` : `${d}초 분리 → 끊김`,
      !alive,
    );
    const c4 = makeClient(65, "l4", "버퍼링으로 보정");
    const rMob = r6("기지국 A → B");

    return [
      {
        title: "다운로드 중",
        body: "서버가 데이터를 보내고 클라이언트가 ACK를 돌려주며 파일 다운로드가 정상 진행된다. 수신 버퍼에도 데이터가 차곡차곡 쌓인다.",
        changed: [["+", "DATA ↔ ACK 정상 교환"]],
        entities: [
          c1,
          r6(),
          s6,
          cable("c-r", baseOf(c1), baseOf(r6())),
          cable("r-s", baseOf(r6()), baseOf(s6)),
          rtoShelf(TRY6.map((t) => ({ text: `${t}초`, tone: "paper" }))),
          flow("data", wire6(topOf(s6, 0.15), topOf(c1, 0.15)), "res", "DATA"),
          flow("ack", wire6(topOf(c1, 0.15), topOf(s6, 0.15)), "req", "ACK"),
        ],
        tiles: [
          { label: "TCP 연결", value: "ESTABLISHED", tone: "l4" },
          { label: "재전송 타이머", value: "대기 중" },
        ],
      },
      {
        title: "랜선 뽑아도 유지",
        body: "다운로드 중 랜선을 뽑아도 TCP 연결은 바로 끊기지 않는다. ACK가 끊기면 재전송 타이머(RTO)가 두 배씩(1→2→4→8→16초) 늘며 재전송으로 버틴다.",
        changed: [["-", "랜선 분리"], ["+", "RTO 2배씩 증가하며 재전송"]],
        focus: ["rto", "server", "router"],
        entities: [
          c2,
          r6(),
          s6,
          cable("c-r", baseOf(c2), baseOf(r6()), { style: "bad" }),
          cable("r-s", baseOf(r6()), baseOf(s6)),
          rtoShelf([
            { text: "1초", tone: "bad" },
            { text: "3초", tone: "warn" },
            { text: "7초", tone: "warn" },
            { text: "15초", tone: "paper" },
            { text: "31초", tone: "paper" },
          ]),
          flow("retx", [topOf(s6, 0.15), topOf(r6(), 0.25)], "warn", "재전송 (ACK 없음)", { fail: true }),
          tag("st-s", above(s6, 1.0), "RTO ×2 버티는 중", "warn"),
        ],
        tiles: [
          { label: "TCP 연결", value: "바로 끊기지 않음", tone: "warn" },
          { label: "RTO 증가", value: "1 → 2 → 4 → 8 → 16초", tone: "warn" },
        ],
      },
      {
        title: "분리 시간 실험",
        body: alive
          ? `${d}초 만에 다시 꽂으면 ${idx + 1}번째 재전송(${resumeAt}초) 때 전송이 재개된다.${extraWait > 0 ? ` 꽂은 뒤에도 ${extraWait}초 더 멈춘다.` : ""} ${idx <= 1 ? "TCP 연결은 그대로 유지된다." : "연결은 살았지만 멈춤이 길어 앱 타임아웃이 먼저 끊을 수 있다."}`
          : `${d}초 동안 분리돼 31초까지 다섯 번의 재전송이 모두 실패했다. 이 예시에서는 여기서 연결 오류로 판정된다(실제 횟수는 Windows 5회, Linux 15회).`,
        key: "중요한 건 랜선을 뽑았느냐가 아니라 얼마나 오래 뽑았느냐다. RTO 간격만큼 멈춤이 길어진다.",
        controls: ["cut"],
        changed: alive
          ? [["~", `${d}초 분리 → ${resumeAt}초 재개`]]
          : [["-", "5회 재전송 실패 → 연결 끊김"]],
        focus: ["rto", "client", "server"],
        entities: [
          c3,
          r6(),
          alive ? s6 : { ...s6, emphasis: "alert" },
          cable("c-r", baseOf(c3), baseOf(r6()), { style: alive ? "cable" : "bad" }),
          cable("r-s", baseOf(r6()), baseOf(s6)),
          rtoShelf(expSlots),
          alive
            ? flow("resume", [topOf(s6, 0.15), [4.2, 1.2, 2.0], topOf(c3, 0.15)], "l4", `${idx + 1}차 재전송 성공 (${resumeAt}초)`)
            : flow("dead", [topOf(s6, 0.15), topOf(r6(), 0.25)], "bad", "5회 실패 → 오류 판정", { fail: true }),
          tag("res-t", above(s6, 1.0), alive ? `연결 유지 (${resumeAt}초 재개)` : "연결 오류 (CLOSED)", alive ? (idx <= 1 ? "l4" : "warn") : "bad"),
        ],
        tiles: [
          { label: "랜선 분리", value: `${d}초` },
          { label: "실제 멈춤", value: alive ? `${resumeAt}초` : "끊김 (31초 초과)", tone: !alive ? "bad" : idx <= 1 ? "l4" : "warn" },
          { label: "성공한 재전송", value: alive ? `${idx + 1}번째` : "없음", tone: alive ? "l4" : "bad" },
        ],
      },
      {
        title: "모바일과 버퍼링",
        body: "지하철·버스로 이동하며 기지국을 옮겨 탈 때마다 물리적 충격은 일상이다. TCP는 논리적 연결을 유지해 버티고, 앱은 버퍼링으로 사용자가 끊김을 못 느끼게 보정한다.",
        changed: [["+", "무선 기지국 전환 · 버퍼링 보정"]],
        focus: ["router", "client"],
        entities: [
          c4,
          rMob,
          s6,
          cable("c-r", baseOf(c4), baseOf(rMob), { style: "dashed" }),
          cable("r-s", baseOf(rMob), baseOf(s6)),
          rtoShelf([
            { text: "1초", tone: "l4" },
            { text: "버퍼", tone: "l4" },
            { text: "유지", tone: "l4" },
            { text: "보정", tone: "l7" },
            { text: "재생", tone: "l7" },
          ], "물리 충격 → 버퍼링 보정"),
          flow("stream", [topOf(s6, 0.15), [3.8, 3.4, 1.3], topOf(c4, 0.15)], "l4", "연결 유지 · 재생 지속"),
          tag("mob", above(rMob, 1.4), "기지국 전환 (일상)", "l3"),
        ],
        tiles: [
          { label: "물리적 충격", value: "무선 이동 중 일상", tone: "l3" },
          { label: "체감 보정", value: "버퍼링 (소프트웨어)", tone: "l7" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절: TCP 연결 강제 종료 (위조 RST)
const C7 = host("client", [-1.4, 5.2], "클라이언트", { sub: "5.5.5.50:4000", labelPos: "front" });
const R7 = router("router", [2.2, 2.2], "라우터");
const S7 = server("server", [5.4, -1.0], "서버", { sub: "7.7.7.7:80", labelPos: "front" });
const ATK7 = attacker("atk", [4.0, 6.4], "제3의 호스트", { labelPos: "front" });

const scene7: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "seq",
      label: "위조 패킷의 순서번호",
      options: [
        { value: "match", label: "일치 (경로 위 도청)" },
        { value: "wrong", label: "불일치 (추측 실패)" },
      ],
    },
  ],
  defaults: { seq: "match" },
  steps: ({ seq }) => {
    const ok = seq === "match";
    const baseLinks = [cable("c-r", baseOf(C7), baseOf(R7)), cable("r-s", baseOf(R7), baseOf(S7))];
    const fields = (matched: boolean) =>
      shelf(
        "fields",
        [-3.0, 0.8, 0],
        [
          { text: "출발IP", tone: "warn" },
          { text: "출발포트", tone: "warn" },
          { text: "목적IP·포트", tone: "warn" },
          { text: "RST", tone: "bad" },
          { text: matched ? "seq 일치" : "seq 틀림", tone: matched ? "bad" : "l4" },
        ],
        { cell: 0.92, label: "위조 RST 패킷 조건" },
      );

    return [
      {
        title: "정상 연결 중",
        body: "클라이언트(5.5.5.50:4000)와 서버(7.7.7.7:80)가 ESTABLISHED 상태로 통신 중이다. 양쪽 모두 상대와 정상 연결돼 있다고 판단한다.",
        entities: [
          C7,
          R7,
          S7,
          ...baseLinks,
          flow("norm", [topOf(C7, 0.15), topOf(R7, 0.2), topOf(S7, 0.15)], "req", "정상 통신"),
          tag("st-c", above(C7, 1.0), "ESTABLISHED", "l4"),
          tag("st-s", above(S7, 1.0), "ESTABLISHED", "l4"),
        ],
        tiles: [
          { label: "클라이언트", value: "ESTABLISHED", tone: "l4" },
          { label: "서버", value: "ESTABLISHED", tone: "l4" },
        ],
      },
      {
        title: "위조 RST 주입",
        body: ok
          ? "제3의 호스트가 세션 정보(IP·포트)와 순서번호를 맞춘 위조 RST를 서버로 보내면 서버는 연결을 끊는다. 클라이언트는 아무것도 받지 못해 끊긴 줄도 모른다."
          : "출발지·목적지 IP와 포트를 다 맞춰도 순서번호가 틀리면 서버는 위조 RST를 무시한다. 순서번호를 난수로 시작하는 이유(1절)가 바로 이것이다.",
        key: "세션 정보 + 순서번호 + RST 하나면 제3자도 연결을 끊는다. 끊긴 쪽은 상황을 모른다.",
        controls: ["seq"],
        changed: ok
          ? [["+", "위조 RST (seq 일치)"], ["~", "서버: CLOSED · 클라이언트: 모름"]]
          : [["+", "위조 RST (seq 불일치)"], ["~", "서버: 무시 (연결 유지)"]],
        focus: ["atk", "server", "fields"],
        entities: [
          C7,
          R7,
          ok ? { ...S7, emphasis: "alert" } : S7,
          ATK7,
          ...baseLinks,
          cable("a-s", baseOf(ATK7), baseOf(S7), { style: ok ? "bad" : "dashed" }),
          fields(ok),
          flow(
            "rst-inj",
            [topOf(ATK7, 0.15), [5.2, 3.0, 1.8], topOf(S7, 0.15)],
            ok ? "bad" : "warn",
            ok ? "위조 RST (seq 일치)" : "위조 RST (seq 불일치)",
            { fail: !ok },
          ),
          tag("st-c", above(C7, 1.0), ok ? "ESTABLISHED (모름!)" : "ESTABLISHED", ok ? "warn" : "l4"),
          tag("st-s", above(S7, 1.0), ok ? "CLOSED (속아서 끊음)" : "ESTABLISHED (무시)", ok ? "bad" : "l4"),
        ],
        tiles: [
          { label: "순서번호", value: ok ? "일치 → 공격 성공" : "불일치 → 무시", tone: ok ? "bad" : "l4" },
          { label: "클라이언트 인지", value: ok ? "못 함 (착각)" : "정상 유지", tone: ok ? "warn" : "l4" },
        ],
      },
      {
        title: "DoS · DDoS",
        body: "이렇게 위조 RST로 남의 서버의 정상 통신을 방해하면 DoS 공격이고, 여러 호스트가 동시에 퍼부으면 DDoS 공격이 된다.",
        changed: [["+", "단독 방해 → DoS · 다수 → DDoS"]],
        focus: ["atk", "server"],
        entities: [
          C7,
          R7,
          { ...S7, emphasis: "alert" },
          named(ATK7, "공격자 (다수 → DDoS)"),
          ...baseLinks,
          cable("a-s", baseOf(ATK7), baseOf(S7), { style: "bad" }),
          flow("dos", [topOf(ATK7, 0.15), [5.2, 3.0, 1.8], topOf(S7, 0.15)], "bad", "반복 RST 주입"),
          tag("st-s", above(S7, 1.0), "정상 통신 마비", "bad"),
        ],
        tiles: [
          { label: "단독 방해", value: "DoS 공격", tone: "warn" },
          { label: "동시 다수", value: "DDoS 공격", tone: "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절: 아이템 복사 버그
const CH8 = host("chulsoo", [-2.2, 5.2], "철수 PC", { labelPos: "front" });
const GD8 = host("gildong", [2.8, 6.8], "길동 PC", { labelPos: "front" });
const SRV8 = server("server", [2.4, 0.8], "게임 서버", { sub: "인메모리 캐시 (RAM)", labelPos: "front" });
const DB8 = db("db", [6.2, -1.6], "DB", { sub: "2차 메모리 (느림)", labelPos: "front" });

const scene8: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "guard",
      label: "서버 정합성 처리",
      options: [
        { value: "naive", label: "검증 없음 (강의 사례)" },
        { value: "atomic", label: "원자적 판정 (서버가 정답)" },
      ],
    },
  ],
  defaults: { guard: "naive" },
  steps: ({ guard }) => {
    const atomic = guard === "atomic";
    const links8 = (cutC: boolean) => [
      cable("c-s", baseOf(CH8), baseOf(SRV8), { style: cutC ? "bad" : "cable" }),
      cable("g-s", baseOf(GD8), baseOf(SRV8)),
      cable("s-d", baseOf(SRV8), baseOf(DB8), { style: "dashed" }),
    ];

    return [
      {
        title: "캐싱과 칼 드롭",
        body: "서버는 느린 DB 대신 빠른 인메모리 캐시(RAM)로 응답한다. 철수가 좋은 칼을 땅에 떨어뜨리자(drop) 서버 캐시와 길동 화면에도 칼이 땅에 놓인다.",
        changed: [["+", "철수 drop → 캐시 · 길동 화면 반영"]],
        focus: ["chulsoo", "server", "gildong"],
        entities: [
          CH8,
          GD8,
          SRV8,
          DB8,
          ...links8(false),
          flow("drop", [topOf(CH8, 0.15), topOf(SRV8, 0.15)], "req", "칼 drop"),
          flow("sync", [topOf(SRV8, 0.15), topOf(GD8, 0.15)], "res", "칼이 땅에 있음"),
          tag("tc", above(CH8, 1.0), "칼: 땅", "neutral"),
          tag("ts", above(SRV8, 1.0), "캐시: 땅", "l3"),
          tag("tg", above(GD8, 1.0), "칼: 땅", "neutral"),
        ],
        tiles: [
          { label: "철수 화면", value: "칼이 땅에" },
          { label: "서버 캐시", value: "땅", tone: "l3" },
          { label: "길동 화면", value: "칼이 땅에" },
        ],
      },
      {
        title: "랜선 뽑고 줍기",
        body: "떨어뜨림과 동시에 철수가 랜선을 뽑는다. 철수 화면에는 칼이 아직 땅에 있어 다시 줍지만, 선이 빠져 서버에는 전달되지 않는다.",
        changed: [["-", "철수 랜선 분리"], ["~", "철수 화면에서만 칼 보유"]],
        focus: ["chulsoo"],
        entities: [
          named(CH8, "철수 PC (랜선 뽑음)", { tone: "warn", emphasis: "alert" }),
          GD8,
          SRV8,
          DB8,
          ...links8(true),
          flow("miss", [topOf(CH8, 0.15), [0.4, 3.4, 1.4]], "bad", "줍기 (서버 못 감)", { fail: true }),
          tag("tc", above(CH8, 1.0), "칼 보유 (화면만)", "warn"),
          tag("ts", above(SRV8, 1.0), "캐시: 땅 (모름)", "l3"),
          tag("tg", above(GD8, 1.0), "칼: 땅", "neutral"),
        ],
        tiles: [
          { label: "철수 화면", value: "칼 보유 (오프라인)", tone: "warn" },
          { label: "서버 캐시", value: "땅", tone: "l3" },
          { label: "길동 화면", value: "칼이 땅에" },
        ],
      },
      {
        title: "길동이 칼 주움",
        body: "인메모리 캐시에는 칼이 여전히 땅에 남아 있다. 그 시간차를 이용해 길동이가 잽싸게 칼을 줍고, 서버는 칼의 주인을 길동으로 기록한다.",
        changed: [["+", "길동 줍기 → 캐시: 길동 소유"]],
        focus: ["gildong", "server"],
        entities: [
          named(CH8, "철수 PC (오프라인)", { tone: "warn", emphasis: "dim" }),
          GD8,
          SRV8,
          DB8,
          ...links8(true),
          flow("pick-g", [topOf(GD8, 0.15), topOf(SRV8, 0.15)], "req", "길동 칼 줍기"),
          tag("tc", above(CH8, 1.0), "칼 보유 (화면만)", "warn"),
          tag("ts", above(SRV8, 1.0), "캐시: 길동 소유", "l4"),
          tag("tg", above(GD8, 1.0), "칼 보유", "l4"),
        ],
        tiles: [
          { label: "철수 화면", value: "칼 보유 (화면만)", tone: "warn" },
          { label: "서버 캐시", value: "길동 소유", tone: "l4" },
          { label: "길동 화면", value: "칼 보유", tone: "l4" },
        ],
      },
      {
        title: "재연결 결과",
        body: atomic
          ? "철수가 랜선을 다시 꽂고 줍기를 보내도 서버는 자기 상태(이미 길동 소유)만 정답으로 보고 거절한다. DB·캐시 원자적 검증으로 칼은 하나만 남는다."
          : "철수가 랜선을 다시 꽂자 정합성 검증이 없던 서버가 철수 쪽 상태도 받아들인다. 철수도 칼, 길동도 칼을 갖는 아이템 복사 버그가 일어난다.",
        key: "연결 판단에는 언제나 시간차(갭)가 있다. 캐시 정합성과 원자적 판정은 개발자의 몫이다.",
        controls: ["guard"],
        changed: atomic
          ? [["+", "서버 원자적 거절 → 칼 1개 유지"]]
          : [["+", "정합성 붕괴 → 칼 2개 복사 (!)"]],
        focus: atomic ? ["server", "db", "chulsoo"] : ["server", "chulsoo", "gildong"],
        entities: [
          named(CH8, "철수 PC (재연결)"),
          GD8,
          atomic ? SRV8 : { ...SRV8, emphasis: "alert" },
          DB8,
          ...links8(false),
          ...(atomic
            ? [
                flow("rej", [topOf(CH8, 0.15), topOf(SRV8, 0.15)], "bad", "늦은 줍기 → 거절", { fail: true }),
                flow("commit", [topOf(SRV8, 0.15), topOf(DB8, 0.15)], "l7", "원자적 확정 (길동)"),
              ]
            : [flow("dup", [topOf(CH8, 0.15), topOf(SRV8, 0.15)], "bad", "검증 없이 상태 반영")]),
          tag("tc", above(CH8, 1.0), atomic ? "칼 없음 (복구)" : "칼 보유 (!)", atomic ? "neutral" : "bad"),
          tag("ts", above(SRV8, 1.0), atomic ? "정답: 길동 1개" : "철수+길동 복사 (!)", atomic ? "l4" : "bad"),
          tag("tg", above(GD8, 1.0), atomic ? "칼 보유" : "칼 보유 (!)", atomic ? "l4" : "bad"),
        ],
        tiles: [
          { label: "철수", value: atomic ? "칼 없음 (복구)" : "칼 보유 (!)", tone: atomic ? "neutral" : "bad" },
          { label: "서버 판정", value: atomic ? "길동만 소유" : "중복 복사 사고", tone: atomic ? "l4" : "bad" },
          { label: "길동", value: "칼 보유", tone: atomic ? "l4" : "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절: 보안 관점으로 다시 보기
const C9 = host("client", [-1.6, 5.2], "클라이언트", { labelPos: "front" });
const S9 = server("server", [4.4, -0.8], "서버", { labelPos: "front" });
const D9 = db("db", [6.6, 2.4], "DB · 세션 저장소", { labelPos: "front" });

const scene9: SceneDef = {
  badge: "보충",
  steps: () => {
    const midFw = box("mid", [1.4, 2.2, 0], [1.8, 1.8, 1.1], "bad", "경로 위 장비", {
      icon: "firewall",
      sub: "ISP · 검열 시스템",
      labelPos: "front",
    });
    const midAuth = box("mid", [1.4, 2.2, 0], [1.8, 1.8, 1.1], "l7", "인증 · 정책 게이트", {
      icon: "firewall",
      sub: "토큰 · MFA",
      labelPos: "front",
    });
    const midLb = box("mid", [1.4, 2.2, 0], [1.8, 1.8, 1.1], "l3", "AWS 로드밸런서", {
      icon: "lb",
      sub: "ALB · NLB",
      labelPos: "front",
    });
    const links9 = (m: Block) => [
      cable("c-m", baseOf(C9), baseOf(m)),
      cable("m-s", baseOf(m), baseOf(S9)),
      cable("s-d", baseOf(S9), baseOf(D9), { style: "dashed" }),
    ];

    return [
      {
        title: "경로 위 RST 주입",
        body: "통신사 트래픽 제어(2007년 Comcast)나 국가 검열처럼 경로 위에 있으면 순서번호를 보고 양쪽에 위조 RST를 꽂아 끊는다. 전송 계층까지 암호화하는 QUIC이 방어에 유리하다.",
        changed: [["+", "경로 위 양방향 위조 RST"]],
        focus: ["mid", "client", "server"],
        entities: [
          C9,
          midFw,
          S9,
          { ...D9, emphasis: "dim" },
          ...links9(midFw),
          flow("rst-c", [topOf(midFw, 0.2), topOf(C9, 0.15)], "bad", "위조 RST"),
          flow("rst-s", [topOf(midFw, 0.2), topOf(S9, 0.15)], "bad", "위조 RST"),
          tag("t-m", above(midFw, 1.0), "순서번호 열람 가능", "bad"),
        ],
        tiles: [
          { label: "실제 사례", value: "Comcast · 국가 검열", tone: "bad" },
          { label: "대응 방향", value: "상위 암호화 · QUIC", tone: "l4" },
        ],
      },
      {
        title: "중복 로그인 정책",
        body: "재로그인과 해킹의 혼동은 서비스 정책(새 로그인 거부 / 기존 세션 종료+알림 / 동시 세션 관리)으로 푼다. 연결 판단 대신 세션 토큰·하트비트·MFA를 근거로 삼는다.",
        changed: [["+", "세션 토큰 · MFA 정책 적용"]],
        focus: ["mid", "server", "db"],
        entities: [
          C9,
          midAuth,
          S9,
          D9,
          ...links9(midAuth),
          flow("tok", [topOf(C9, 0.15), topOf(midAuth, 0.2), topOf(S9, 0.15)], "l7", "토큰 · MFA 검증"),
          flow("sess", [topOf(S9, 0.15), topOf(D9, 0.15)], "l3", "세션 정책 확인"),
          tag("t-s", above(S9, 1.0), "기존 끊기 / 거부 / 기기 목록", "l7"),
        ],
        tiles: [
          { label: "근거 전환", value: "TCP 연결 → 토큰 · 타임아웃", tone: "l7" },
          { label: "추가 방어", value: "낯선 기기 MFA · 알림", tone: "l4" },
        ],
      },
      {
        title: "경쟁 조건과 원자성",
        body: "아이템 복사는 확인과 사용 사이의 틈(TOCTOU)을 노린 경쟁 조건(race condition)이다. 서버가 유일한 정답을 갖고 DB 트랜잭션·락과 멱등성 키로 중복 반영을 막는다.",
        changed: [["+", "DB 트랜잭션 · 멱등성 키"]],
        focus: ["server", "db"],
        entities: [
          { ...C9, emphasis: "dim" },
          { ...midAuth, emphasis: "dim" },
          S9,
          D9,
          ...links9(midAuth),
          flow("tx", [topOf(S9, 0.15), topOf(D9, 0.15)], "l4", "원자적 갱신 · 멱등성 키"),
          tag("t-d", above(D9, 1.0), "1명만 성공 (서버 정답)", "l4"),
        ],
        tiles: [
          { label: "취약점 유형", value: "경쟁 조건 (TOCTOU)", tone: "warn" },
          { label: "핵심 방어", value: "트랜잭션 · 멱등성 키", tone: "l4" },
        ],
      },
      {
        title: "AWS 헬스 체크",
        body: "AWS 로드밸런서도 정해진 주기로 각 서버에 대상 헬스 체크를 보내 응답 없는 서버를 트래픽에서 뺀다. 인프라 헬스 체크·유휴 타임아웃과 앱 하트비트 주기를 함께 맞춰야 한다.",
        key: "RST 주입·중복 로그인·경쟁 조건·헬스 체크 모두 '연결은 착각'이라는 원리에서 출발한다.",
        changed: [["+", "AWS LB 대상 헬스 체크"]],
        focus: ["mid", "server"],
        entities: [
          C9,
          midLb,
          S9,
          { ...D9, emphasis: "dim" },
          ...links9(midLb),
          flow("hc-go", [topOf(midLb, 0.2), topOf(S9, 0.15)], "req", "대상 헬스 체크"),
          flow("hc-ok", [topOf(S9, 0.15), [3.8, 2.4, 1.2], topOf(midLb, 0.2)], "res", "200 OK"),
          tag("t-lb", above(midLb, 1.0), "주기 × 실패 횟수 = 감지 공백", "l3"),
        ],
        tiles: [
          { label: "인프라 검증", value: "AWS 대상 헬스 체크", tone: "l3" },
          { label: "주의점", value: "LB 유휴 ↔ 하트비트", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const CQA = host("client", [-1.2, 5.2], "에코 클라이언트", { labelPos: "front" });
const RQA = router("router", [2.2, 2.2], "라우터");
const SQA = server("server", [5.4, -1.0], "에코 서버", { labelPos: "front" });
const wireQa = (a: P3, b: P3): P3[] => [a, topOf(RQA, 0.25), b];

const sceneQa: SceneDef = {
  badge: "문답",
  controls: [
    {
      kind: "toggle",
      id: "traffic",
      label: "랜선 분리 시 상태",
      options: [
        { value: "idle", label: "유휴 (전송 없음)" },
        { value: "sending", label: "데이터 전송 중" },
      ],
    },
  ],
  defaults: { traffic: "idle" },
  steps: ({ traffic }) => {
    const sending = traffic === "sending";
    return [
      {
        title: "조용해도 유지",
        body: "에코 서버·클라이언트를 연결해 두고 1바이트도 보내지 않은 채 다음 날 와도 TCP 연결은 유지된다. TCP 세션 유지는 데이터 송수신 여부와 무관하다.",
        changed: [["+", "유휴 TCP 연결 유지"]],
        entities: [
          CQA,
          RQA,
          SQA,
          cable("c-r", baseOf(CQA), baseOf(RQA)),
          cable("r-s", baseOf(RQA), baseOf(SQA)),
          {
            kind: "link",
            id: "vc",
            from: [topOf(CQA, 0.2)[0], topOf(CQA, 0.2)[1], topOf(CQA, 0.2)[2] + 1.0],
            to: [topOf(SQA, 0.2)[0], topOf(SQA, 0.2)[1], topOf(SQA, 0.2)[2] + 0.3],
            style: "virtual",
            tone: "l4",
            label: "0바이트 · 다음 날도 ESTABLISHED",
          },
          tag("st-c", above(CQA, 1.0), "ESTABLISHED", "l4"),
          tag("st-s", above(SQA, 1.0), "ESTABLISHED", "l4"),
        ],
        tiles: [
          { label: "송수신 데이터", value: "0바이트 (유휴)" },
          { label: "TCP 연결", value: "계속 유지됨", tone: "l4" },
        ],
      },
      {
        title: "단절 감지 차이",
        body: sending
          ? "보내고 아직 ACK를 못 받은 데이터가 있는 쪽은 재전송 타이머가 돌아 모두 실패하면 오류로 끊김을 안다(보충). 반면 받기만 하는 쪽은 여전히 모른다."
          : "아무것도 보내지 않는 유휴 연결에서 랜선이 뽑히면 재전송 타이머가 돌지 않는다. keepalive(Linux 기본 2시간)를 켜지 않는 한 서버는 영원히 모른다.",
        controls: ["traffic"],
        changed: sending
          ? [["~", "전송 중: 재전송 실패 후 오류 감지"]]
          : [["~", "유휴: 타이머 미작동 → 계속 착각"]],
        focus: ["server", "client"],
        entities: [
          named(CQA, "에코 클라이언트 (단절)", { tone: "bad", emphasis: "alert" }),
          RQA,
          sending ? { ...SQA, emphasis: "alert" } : SQA,
          cable("c-r", baseOf(CQA), baseOf(RQA), { style: "bad" }),
          cable("r-s", baseOf(RQA), baseOf(SQA)),
          ...(sending
            ? [flow("retx", [topOf(SQA, 0.15), topOf(RQA, 0.25)], "bad", "재전송 모두 실패 → 오류", { fail: true })]
            : []),
          tag("st-c", above(CQA, 1.0), "랜선 분리됨", "bad"),
          tag("st-s", above(SQA, 1.0), sending ? "오류 감지 (보낸 쪽)" : "ESTABLISHED (영원히 모름)", sending ? "bad" : "warn"),
        ],
        tiles: [
          { label: "재전송 타이머", value: sending ? "작동 → 한계 후 오류" : "돌지 않음 (유휴)", tone: sending ? "bad" : "warn" },
          { label: "받기만 하는 쪽", value: "알아채지 못함", tone: "warn" },
        ],
      },
      {
        title: "답은 앱 하트비트",
        body: "데이터를 주고받든 유휴 상태이든, 끊김을 빠르고 확실하게 감지하는 일은 TCP가 아니라 애플리케이션 수준 하트비트의 몫이다.",
        key: "TCP 세션 유지는 송수신과 무관하다. 끊김 감지는 애플리케이션 하트비트로 설계한다.",
        changed: [["+", "애플리케이션 하트비트 적용"]],
        focus: ["server", "client"],
        entities: [
          CQA,
          RQA,
          SQA,
          cable("c-r", baseOf(CQA), baseOf(RQA)),
          cable("r-s", baseOf(RQA), baseOf(SQA)),
          flow("hb1", wireQa(topOf(SQA, 0.15), topOf(CQA, 0.15)), "req", "앱 하트비트 (Hi?)"),
          flow("hb2", wireQa(topOf(CQA, 0.15), topOf(SQA, 0.15)), "res", "응답 (OK)"),
          tag("st-s", above(SQA, 1.0), "주기적 생존 확인", "l4"),
        ],
        tiles: [
          { label: "TCP의 역할", value: "전송 · 재전송 관리", tone: "l3" },
          { label: "끊김 감지 주체", value: "애플리케이션 하트비트", tone: "l4" },
        ],
      },
    ];
  },
};

export const connectionIllusion: LessonScenes = {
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
