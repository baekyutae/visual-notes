import type { Entity, LessonScenes, SceneDef } from "../types";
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
  midOf,
  plate,
  proc,
  server,
  shelf,
  slots,
  sock,
  tag,
  topOf,
} from "../kit";

/** 수직 계층 블록을 쌓아 해부도를 만드는 헬퍼 */
function stackLayers(
  items: { id: string; label: string; sub?: string; tone: Parameters<typeof box>[3]; note?: string }[],
  x = 2.0,
  y = 2.0,
  w = 3.0,
  d = 2.0,
  h = 0.72,
  gap = 0.32,
) {
  const blocks = items.map((it, i) =>
    box(it.id, [x, y, i * (h + gap)], [w, d, h], it.tone, it.label, {
      sub: it.sub,
      labelPos: i === 0 ? "front" : "top",
    }),
  );
  const mid = (items.length - 1) / 2;
  const notes = items.flatMap((it, i) => {
    if (!it.note) return [];
    const z = i * (h + gap) + h * 0.5;
    const zNote = z + (i - mid) * 0.36;
    return [callout(`${it.id}-note`, [x + w, y + d * 0.5, z], [x + w + 1.5, y + d * 0.25, zNote], it.note, it.tone)];
  });
  return { blocks, notes };
}

/** 1.1 첫 라이브 수업 안내 */
const s1_1: SceneDef = {
  badge: "과정",
  steps: () => {
    const teacher = host("teacher", [0.5, 2.5, 0], "강사 PC", { sub: "자체 판서·방송", tone: "l7", labelPos: "front" });
    const live = server("live", [4.2, 1.0, 0], "자체 라이브", { sub: "영상 송출", tone: "l3" });
    const yt = cloud("yt", [4.2, 4.5, 0], "유튜브 채팅", { tone: "warn", labelPos: "front" });
    const student = host("student", [8.0, 2.5, 0], "수강생", { sub: "시청·채팅", tone: "paper", labelPos: "front" });
    const links: Entity[] = [
      cable("l-tl", baseOf(teacher), baseOf(live)),
      cable("l-ls", baseOf(live), baseOf(student)),
      cable("l-sy", baseOf(student), baseOf(yt), { style: "dashed", tone: "warn" }),
      cable("l-yt", baseOf(yt), baseOf(teacher), { style: "dashed", tone: "warn" }),
    ];
    const base: Entity[] = [teacher, live, yt, student, ...links];

    return [
      {
        title: "자체 라이브",
        body: "강사는 자체 제작 라이브 페이지로 영상과 Excalidraw 판서를 직접 송출한다. 수업 URL은 라이브 중에만 열고, 끝나면 인코딩해 구매자 전용 다시 보기로 올린다.",
        changed: [["+", "강사 PC → 자체 라이브 → 수강생 영상 경로"]],
        focus: ["teacher", "live", "student", "l-tl", "l-ls", "f-video"],
        tiles: [{ label: "판서 도구", value: "자체 Excalidraw", tone: "l7" }, { label: "다시 보기", value: "구매자 한정", tone: "l3" }],
        entities: [
          ...base,
          flow("f-video", [topOf(teacher), topOf(live), topOf(student)], "req", "실시간 영상·판서", { dur: 1.6 }),
        ],
      },
      {
        title: "채팅 7~8초 지연",
        body: "채팅은 유튜브 라이브에서만 입력하므로 강사 말과 수강생 채팅 사이에 7~8초 지연이 생긴다. 이 지연을 감안해 질문을 바로 올려야 흐름을 놓치지 않는다.",
        key: "영상은 자체 라이브, 채팅은 유튜브(7~8초 지연)",
        changed: [["~", "유튜브 채팅 왕복 지연 7~8초 표시"]],
        focus: ["student", "yt", "teacher", "l-sy", "l-yt", "f-chat", "t-delay"],
        tiles: [{ label: "채팅 채널", value: "유튜브 라이브", tone: "warn" }, { label: "체감 지연", value: "7~8초", tone: "warn" }],
        entities: [
          ...base,
          flow("f-chat", [topOf(student), topOf(yt), topOf(teacher)], "warn", "채팅 (+7~8초)", { dur: 2.6 }),
          tag("t-delay", above(yt, 1.1), "7~8초 지연", "warn"),
        ],
      },
    ];
  },
};

/** 1.2 수업의 방향: AWS 가상 환경 */
const s1_2: SceneDef = {
  badge: "개념",
  steps: () => {
    const awsPlate = plate("p-aws", [0.8, 0.8, 0], [8.4, 4.4], "neutral", "AWS 가상화 경계");
    const { blocks, notes } = stackLayers(
      [
        { id: "l1", label: "L1 물리", sub: "케이블·전파", tone: "neutral", note: "AWS 완전 캡슐화" },
        { id: "l2", label: "L2 데이터링크", sub: "MAC·스위치", tone: "l2", note: "L2 보안 책임 = AWS" },
        { id: "l3", label: "L3 네트워크", sub: "IP·VPC 라우팅", tone: "l3", note: "일부만 직접 설정" },
        { id: "l47", label: "L4~L7 앱·서비스", sub: "TCP·HTTP·설정", tone: "l7", note: "사용자 설계 영역" },
      ],
      1.6,
      1.6,
      3.0,
      2.2,
    );
    return [
      {
        title: "하위 계층 캡슐화",
        body: "AWS 같은 클라우드는 가상화로 L1~L2를 사용자 손에서 떼어 놓고 L3 일부도 감춘다. 물리·L2 보안 사고 책임이 AWS로 넘어가는 대신, 사용자가 직접 만질 일도 줄어든다.",
        changed: [["+", "L1~L2 캡슐화 영역과 AWS 책임 경계"]],
        focus: ["l1", "l2", "l1-note", "l2-note"],
        tiles: [{ label: "감춰지는 층", value: "L1~L2", tone: "l2" }, { label: "책임 주체", value: "AWS", tone: "neutral" }],
        entities: [awsPlate, ...blocks, ...notes],
      },
      {
        title: "전제된 기초 지식",
        body: "클라우드는 하위 계층을 감추는 동시에 '그 정도는 이미 안다'고 전제한다. L1~L4 원리를 알아야 VPC·보안그룹 같은 상위 설정이 막히지 않는다.",
        key: "AWS는 L1~L2를 숨기지만, 이해는 사용자에게 전제한다",
        changed: [["~", "L3~L7 사용자 설정과 하위 지식 의존 강조"]],
        focus: ["l3", "l47", "l3-note", "l47-note"],
        tiles: [{ label: "수업 목적지", value: "AWS 인프라", tone: "l3" }, { label: "선행 조건", value: "L1~L4 원리", tone: "l4" }],
        entities: [awsPlate, ...blocks, ...notes],
      },
    ];
  },
};

/** 1.3 강의소개와 운영 방식 */
const s1_3: SceneDef = {
  badge: "정리",
  steps: () => {
    const step1 = box("st1", [0.8, 2.2, 0], [2.2, 1.8, 1.1], "l2", "1. 용어·프로토콜", { sub: "기초 원리", labelPos: "front" });
    const step2 = box("st2", [4.2, 2.2, 0], [2.2, 1.8, 1.4], "l3", "2. 가상 환경 비교", { sub: "무엇이 다른가", labelPos: "front" });
    const step3 = box("st3", [7.6, 2.2, 0], [2.2, 1.8, 1.8], "l7", "3. AWS 실전", { sub: "VPC·보안 설정", labelPos: "front" });
    const links: Entity[] = [
      cable("c12", baseOf(step1), baseOf(step2)),
      cable("c23", baseOf(step2), baseOf(step3)),
    ];
    return [
      {
        title: "단계별 커리큘럼",
        body: "먼저 네트워크 용어와 핵심 프로토콜에 집중하고, 그다음 AWS 가상 환경에서 무엇이 달라지는지 비교한다. 그래서 AWS 이야기는 기초를 다진 뒤 후반부에 등장한다.",
        changed: [["+", "용어·프로토콜 → 가상 환경 → AWS 3단계 로드맵"]],
        focus: ["st1", "st2", "st3", "f-road"],
        tiles: [{ label: "핵심 초점", value: "용어·프로토콜", tone: "l2" }, { label: "후속 단계", value: "AWS 적용", tone: "l7" }],
        entities: [step1, step2, step3, ...links, flow("f-road", [topOf(step1), topOf(step2), topOf(step3)], "req", "진도 흐름")],
      },
      {
        title: "토·일 라이브 운영",
        body: "토·일 오전 9~12시(주 6시간+α) 라이브로 진행하며, 정해진 주차 대신 진도가 끝날 때까지 매주 이어진다. 시스템 관리자와 AWS 인프라 구축 대상자를 겨냥한다.",
        key: "용어와 프로토콜을 먼저 다지고, 진도가 끝날 때까지 이어 간다",
        changed: [["~", "주말 라이브 운영 일정과 대상 정리"]],
        focus: ["st1", "st3", "t-sched"],
        tiles: [{ label: "일정", value: "토·일 09~12시", tone: "l3" }, { label: "종료", value: "진도 완료 시", tone: "l7" }],
        entities: [step1, step2, step3, ...links, tag("t-sched", above(step2, 1.0), "토+일 6시간+α · 끝날 때까지", "l3")],
      },
    ];
  },
};

/** 1.4 학습목표: 이 사이트의 AWS 구성 */
const s1_4: SceneDef = {
  badge: "과정",
  steps: () => {
    const pubZone = plate("p-pub", [0.4, 0.8, 0], [3.1, 4.6], "warn", "퍼블릭");
    const vpcZone = plate("p-vpc", [4.2, 0.8, 0], [6.2, 4.6], "l3", "VPC (사설망)");
    const user = host("u", [0.8, 1.5, 0], "사용자", { sub: "브라우저" });
    const alb = box("alb", [4.6, 2.3, 0], [1.7, 1.7, 1.4], "l4", "ALB", { icon: "lb", sub: "HTTPS 종단", labelPos: "front" });
    const fw = box("fw", [4.6, 0.9, 0], [1.7, 0.9, 0.8], "bad", "방화벽·NIDS", { icon: "firewall" });
    const app = server("app", [8.0, 1.3, 0], "강의 서버", { sub: "프라이빗 EC2", tone: "l7" });
    const rds = db("rds", [8.0, 3.8, 0], "DB", { sub: "프라이빗", labelPos: "front" });

    const links: Entity[] = [
      cable("l-ua", baseOf(user), baseOf(alb), { tone: "l4" }),
      cable("l-aa", baseOf(alb), baseOf(app), { tone: "l7" }),
      cable("l-ad", baseOf(app), baseOf(rds), { tone: "neutral" }),
    ];
    const base: Entity[] = [pubZone, vpcZone, user, alb, fw, app, rds, ...links];

    return [
      {
        title: "퍼블릭과 VPC 경계",
        body: "VPC는 공유기 안쪽과 같은 사설(프라이빗) 네트워크다. 외부 퍼블릭 영역과 VPC 경계에서 어떤 트래픽을 통과시킬지 정하는 것이 AWS 구성의 출발점이다.",
        changed: [["+", "퍼블릭 영역과 프라이빗 VPC 경계 분리"]],
        focus: ["u", "alb", "fw", "c-vpc"],
        tiles: [{ label: "VPC 본질", value: "사설 네트워크", tone: "l3" }, { label: "비유", value: "공유기 안쪽", tone: "paper" }],
        entities: [
          ...base,
          callout("c-vpc", [4.2, 4.7, 0.2], [1.0, 5.2, 0.6], "퍼블릭 / VPC 경계", "l3"),
        ],
      },
      {
        title: "HTTPS→HTTP 전환",
        body: "외부 사용자는 ALB로 HTTPS 암호화 요청을 보내고, ALB가 복호화한 뒤 VPC 내부 서버로는 HTTP로 전달한다. 경계 앞쪽에서만 인증서·암호화를 끝내는 전형적 구조다.",
        changed: [["+", "외부 HTTPS, VPC 내부 HTTP 구간 분리"]],
        focus: ["u", "alb", "app", "f-https", "f-http"],
        tiles: [{ label: "외부 구간", value: "HTTPS", tone: "l4" }, { label: "내부 구간", value: "HTTP", tone: "l7" }],
        entities: [
          ...base,
          flow("f-https", [topOf(user), topOf(alb)], "l4", "HTTPS"),
          flow("f-http", [topOf(alb), topOf(app)], "req", "HTTP"),
        ],
      },
      {
        title: "설정의 7~8할은 네트워크",
        body: "서버와 DB를 올리는 일보다 방화벽 룰, NIDS 연동, 서브넷 경로 같은 네트워크 설정이 전체의 7~8할을 차지한다. 이것이 네트워크 기초를 배우는 이유다.",
        key: "AWS 인프라 설정의 7~8할은 VPC·방화벽·경로 같은 네트워크 설정이다",
        changed: [["~", "방화벽·NIDS 룰이 전체 구성의 핵심임을 강조"]],
        focus: ["fw", "alb", "app", "rds", "c-rule"],
        tiles: [{ label: "네트워크 비중", value: "70~80%", tone: "bad" }, { label: "핵심 제어", value: "방화벽·NIDS 룰", tone: "warn" }],
        entities: [
          ...base,
          callout("c-rule", topOf(fw, 0), [6.2, 0.4, 1.5], "룰·NIDS가 트래픽 허용/차단 결정", "bad"),
          flow("f-db", [topOf(app), topOf(rds)], "res", "내부 쿼리"),
        ],
      },
    ];
  },
};

/** 1.5 질문은 즉시 한다 */
const s1_5: SceneDef = {
  badge: "개념",
  steps: () => {
    const aShelf = shelf("s-a", [1.0, 1.2, 0], [
      { text: "기초", tone: "l2" },
      { text: "?", tone: "bad" },
      { text: "프로토콜", tone: "l3" },
      { text: "이해", tone: "res" },
    ], { label: "학생 A 지식 경로" });
    const bShelf = shelf("s-b", [1.0, 3.6, 0], [
      { text: "기초", tone: "l2" },
      { text: "진법", tone: "l3" },
      { text: "?", tone: "bad" },
      { text: "이해", tone: "res" },
    ], { label: "학생 B 지식 경로" });
    const teacher = host("t", [7.6, 2.2, 0], "강사", { sub: "즉시 답변", tone: "l7", labelPos: "front" });

    return [
      {
        title: "제각각인 지식의 구멍",
        body: "'이해했다'는 결론은 같아도, 거기에 이르는 지식의 구멍 위치는 사람마다 다르다. 누군가는 2번 칸이 비어 있고 누군가는 3번 칸이 비어 있다.",
        changed: [["+", "학생 A·B의 서로 다른 빈칸(?) 위치"]],
        focus: ["s-a", "s-b"],
        tiles: [{ label: "이해", value: "같은 결론", tone: "res" }, { label: "지식 구멍", value: "사람마다 다름", tone: "bad" }],
        entities: [aShelf, bShelf, teacher],
      },
      {
        title: "즉시 질문으로 메우기",
        body: "수업 흐름은 강사가 관리하므로 질문을 미루지 않고 바로 던져야 빈칸이 메워진다. 창피함은 순간이지만 구멍을 방치하면 뒷내용까지 연쇄로 막힌다.",
        key: "지식의 구멍 위치는 사람마다 다르니, 막힌 순간 즉시 질문한다",
        changed: [["~", "질문→즉시 답변으로 빈칸을 초록(이해)으로 채움"]],
        focus: ["s-a", "s-b", "t", "f-q", "f-a"],
        entities: [
          shelf("s-a", [1.0, 1.2, 0], [
            { text: "기초", tone: "l2" },
            { text: "질문!", tone: "res" },
            { text: "프로토콜", tone: "l3" },
            { text: "이해", tone: "res" },
          ], { label: "학생 A (구멍 해결)" }),
          shelf("s-b", [1.0, 3.6, 0], [
            { text: "기초", tone: "l2" },
            { text: "진법", tone: "l3" },
            { text: "질문!", tone: "res" },
            { text: "이해", tone: "res" },
          ], { label: "학생 B (구멍 해결)" }),
          teacher,
          flow("f-q", [[3.8, 2.8, 0.6], topOf(teacher)], "warn", "즉시 질문"),
          flow("f-a", [topOf(teacher), [2.4, 1.8, 0.6]], "res", "바로 해소"),
        ],
      },
    ];
  },
};

/** 1.6 알고 있다고 가정하는 것 */
const s1_6: SceneDef = {
  badge: "개념",
  steps: () => {
    const bits = shelf("bits", [1.0, 1.6, 0], [
      { text: "1", tone: "l4" },
      { text: "0", tone: "paper" },
      { text: "1", tone: "l4" },
      { text: "0", tone: "paper" },
    ], { label: "4비트 (2진수 1010)" });
    const hex = box("hex", [6.4, 1.4, 0], [1.8, 1.5, 1.1], "l3", "0xA", { sub: "16진수 1자리", labelPos: "front" });

    const prog = box("prog", [0.8, 1.4, 0], [1.9, 1.5, 1.0], "neutral", "프로그램", { sub: "디스크 파일", labelPos: "front" });
    const p1 = proc("p1", [4.2, 1.4, 0], "프로세스", { sub: "행위의 주체", labelPos: "front" });
    const target = box("tgt", [7.4, 1.4, 0], [1.8, 1.5, 1.1], "l2", "파일·자원", { sub: "대상체 (RWX)", labelPos: "front" });

    return [
      {
        title: "2진수 ↔ 16진수",
        body: "디지털은 on(1)/off(0) 2진법이 기본이며 1024는 2¹⁰이다. 2진수 4비트가 딱 16진수 1자리(0~F)로 대응하므로 덤프·주소를 읽을 때 즉시 변환할 수 있어야 한다.",
        changed: [["+", "4비트 2진수(1010) ↔ 16진수(0xA) 대응"]],
        focus: ["bits", "hex", "f-conv"],
        tiles: [{ label: "1024", value: "2¹⁰ (1KB)", tone: "l2" }, { label: "변환 단위", value: "4bit = 1 Hex", tone: "l3" }],
        entities: [
          bits,
          hex,
          flow("f-conv", [[4.4, 2.0, 0.5], topOf(hex)], "req", "4비트 → 1자리"),
          callout("c-bin", [2.6, 1.6, 0.5], [2.4, 3.8, 0.6], "8+0+2+0 = 10 = 0xA", "l4"),
        ],
      },
      {
        title: "주체·대상체·RWX",
        body: "디스크에 놓인 프로그램이 실행되면 행위의 주체인 프로세스가 된다. 프로세스는 파일 같은 대상체에 대해 읽기(R)·쓰기(W)·실행(X) 권한 범위 안에서만 행동한다.",
        key: "프로그램(정적) → 프로세스(주체)가 대상체에 RWX 권한으로 접근한다",
        changed: [["+", "프로그램 → 프로세스(주체) → 대상체(RWX) 관계"]],
        focus: ["prog", "p1", "tgt", "f-run", "f-rwx"],
        tiles: [{ label: "주체", value: "프로세스", tone: "l7" }, { label: "권한", value: "R · W · X", tone: "l2" }],
        entities: [
          prog,
          p1,
          target,
          cable("l-pp", baseOf(prog), baseOf(p1), { style: "dashed" }),
          cable("l-pt", baseOf(p1), baseOf(target)),
          flow("f-run", [topOf(prog), topOf(p1)], "neutral", "실행(로드)"),
          flow("f-rwx", [topOf(p1), topOf(target)], "req", "R / W / X"),
        ],
      },
    ];
  },
};

/** 1.7 버퍼: 충격을 흡수하는 메모리 (인터랙티브 #1) */
const s1_7: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "bufSec", label: "버퍼 선적재", min: 2, max: 10, step: 2, unit: "초" },
    {
      kind: "toggle",
      id: "cut",
      label: "이동 중 끊김",
      options: [
        { value: "ok", label: "정상 수신" },
        { value: "drop5", label: "5초 끊김" },
      ],
    },
  ],
  defaults: { bufSec: 8, cut: "drop5" },
  steps: (p) => {
    const bufSec = Number(p.bufSec ?? 8);
    const isDrop = p.cut === "drop5";
    const dropSec = isDrop ? 5 : 0;
    const remain = Math.max(0, bufSec - dropSec);
    const survived = remain > 0;

    const yt = server("yt", [0.6, 2.2, 0], "유튜브 서버", { sub: "영상 송신", tone: "l3", labelPos: "front" });
    const net = cloud("net", [3.9, 2.2, 0], isDrop ? "중계기 끊김" : "무선망", {
      tone: isDrop ? "bad" : "neutral",
      emphasis: isDrop ? "alert" : "normal",
      labelPos: "front",
    });
    const pc = host("pc", [7.6, 2.2, 0], "단말 (재생기)", {
      sub: "RAM 버퍼 보유",
      tone: survived ? "res" : "bad",
      meter: { value: remain, max: 10, label: `잔여 ${remain}초`, tone: survived ? "res" : "bad" },
      labelPos: "front",
    });

    const totalSlots = 5; // 각 칸 = 2초
    const filled = Math.round(bufSec / 2);
    const remainSlots = Math.ceil(remain / 2);
    const bufBefore = shelf(
      "buf",
      [5.4, 4.6, 0],
      slots(totalSlots, "paper", (i) => (i < filled ? `${(i + 1) * 2}s` : "")).map((s, i) => ({
        ...s,
        tone: i < filled ? "l4" : "paper",
      })),
      { label: `메모리 버퍼 (${bufSec}초 선적재)` },
    );
    const bufAfter = shelf(
      "buf",
      [5.4, 4.6, 0],
      slots(totalSlots, "paper", (i) => (i < remainSlots ? `${(i + 1) * 2}s` : "")).map((s, i) => ({
        ...s,
        tone: i < remainSlots ? (survived ? "res" : "bad") : i < filled ? "warn" : "paper",
      })),
      { label: survived ? `충격 흡수 완료 (남은 ${remain}초)` : "버퍼 고갈 → 재생 멈춤!" },
    );

    const links: Entity[] = [
      cable("l1", baseOf(yt), baseOf(net), { style: isDrop ? "bad" : "cable" }),
      cable("l2", baseOf(net), baseOf(pc), { style: isDrop ? "bad" : "cable" }),
    ];

    return [
      {
        title: "버퍼링: 선적재",
        body: "버퍼는 기능이고 구현은 메모리다. 재생 위치보다 앞쪽에 영상을 미리 RAM에 쌓아 두는 것이 버퍼링이며, 채워 두는 데 메모리와 시간이 든다.",
        changed: [["+", `RAM 버퍼에 ${bufSec}초 분량 선적재`]],
        focus: ["yt", "pc", "buf", "f-fill"],
        controls: ["bufSec"],
        tiles: [{ label: "구현 수단", value: "메모리(RAM)", tone: "l4" }, { label: "선적재량", value: `${bufSec}초`, tone: "l3" }],
        entities: [
          yt,
          cloud("net", [3.9, 2.2, 0], "무선망", { labelPos: "front" }),
          host("pc", [7.6, 2.2, 0], "단말 (재생기)", {
            sub: "RAM 버퍼",
            meter: { value: bufSec, max: 10, label: `적재 ${bufSec}초`, tone: "l4" },
            labelPos: "front",
          }),
          bufBefore,
          cable("l1", baseOf(yt), baseOf(net)),
          cable("l2", baseOf(net), baseOf(pc)),
          flow("f-fill", [topOf(yt), topOf(net), topOf(pc)], "req", "영상 스트림"),
        ],
      },
      {
        title: "끊김 충격 흡수",
        body: isDrop
          ? survived
            ? `중계기 전환으로 5초 끊겨도 버퍼(${bufSec}초)를 소모하며 재생이 이어진다. 잔여 ${remain}초 덕분에 사용자는 끊김을 느끼지 못한다.`
            : `5초 끊김 동안 버퍼(${bufSec}초)가 바닥나 재생이 멈춘다. 슬라이더로 버퍼를 6초 이상으로 늘리면 충격을 흡수할 수 있다.`
          : "연결이 정상일 때는 수신과 재생이 동시에 이어져 버퍼가 안정적으로 유지된다. '5초 끊김'으로 전환해 충격 흡수를 시험해 보자.",
        key: "버퍼는 연결 끊김이라는 충격을 메모리로 흡수하는 장치다",
        changed: [[isDrop ? "~" : "+", isDrop ? (survived ? `5초 끊김 흡수(잔여 ${remain}초)` : "버퍼 고갈로 멈춤") : "정상 수신 유지"]],
        focus: ["net", "pc", "buf", "f-cut"],
        controls: ["bufSec", "cut"],
        tiles: [
          { label: "끊김 시간", value: `${dropSec}초`, tone: isDrop ? "bad" : "neutral" },
          { label: "재생 상태", value: survived ? "매끄럽게 유지" : "멈춤(버퍼링)", tone: survived ? "res" : "bad" },
        ],
        entities: [
          yt,
          net,
          pc,
          bufAfter,
          ...links,
          flow("f-cut", [topOf(yt), topOf(net)], isDrop ? "bad" : "req", isDrop ? "연결 끊김!" : "정상 수신", { fail: isDrop }),
        ],
      },
    ];
  },
};

/** 1.8 1.3 OSI 7 Layer와 의존성 */
const s1_8: SceneDef = {
  badge: "개념",
  steps: () => {
    const modA = box("modA", [1.4, 2.4, 0], [2.2, 1.8, 1.1], "l2", "모듈 A", { sub: "라이브러리", labelPos: "front" });
    const app = box("app", [5.8, 2.4, 0], [2.4, 1.8, 1.4], "l7", "내 프로그램", { sub: "Spring 앱", labelPos: "front" });
    return [
      {
        title: "모듈과 의존성",
        body: "이미 만들어진 모듈 A를 가져다 쓰는 순간 내 프로그램은 A에 의존(dependency)하게 된다. OSI 7 Layer를 이해하려면 먼저 이 의존 관계부터 봐야 한다.",
        changed: [["+", "내 프로그램 → 모듈 A 의존 연결"]],
        focus: ["modA", "app", "l-dep", "f-use"],
        tiles: [{ label: "원인", value: "코드·기능 재사용", tone: "l2" }, { label: "결과", value: "의존성 발생", tone: "l7" }],
        entities: [
          modA,
          app,
          cable("l-dep", baseOf(app), baseOf(modA), { style: "dashed", tone: "l7" }),
          flow("f-use", [topOf(app), topOf(modA)], "req", "가져다 씀"),
        ],
      },
      {
        title: "존립 vs 행위 의존",
        body: "의존에는 상대가 없으면 아예 존재할 수 없는 '존립 의존'과, 특정 동작을 할 때만 기대는 '행위 의존'이 있다. 네트워크 계층을 세우는 바탕은 바로 존립 의존이다.",
        key: "레이어의 바탕은 '아래가 없으면 위가 존재 못 하는' 존립 의존이다",
        changed: [["+", "존립 의존(필수 토대)과 행위 의존(호출) 구분"]],
        focus: ["modA", "app", "c-ex", "c-act"],
        tiles: [{ label: "존립 의존", value: "없으면 존재 불가", tone: "bad" }, { label: "행위 의존", value: "동작 시 호출", tone: "l3" }],
        entities: [
          modA,
          app,
          cable("l-dep", baseOf(app), baseOf(modA), { tone: "bad" }),
          callout("c-ex", topOf(modA, 0), [0.4, 0.5, 2.0], "존립 의존: A 없으면 앱 성립 불가", "bad"),
          callout("c-act", topOf(app, 0), [5.4, 0.5, 2.2], "행위 의존: 실행 중 A 기능 호출", "l3"),
        ],
      },
    ];
  },
};

/** 1.9 의존성이 부르는 사고 */
const s1_9: SceneDef = {
  badge: "문제",
  steps: () => {
    const modA = box("modA", [4.2, 2.3, 0], [2.0, 1.8, 1.0], "l2", "공용 모듈 A", { sub: "오픈소스", labelPos: "front" });
    const modB = box("modB", [4.2, 2.3, 0], [2.0, 1.8, 1.0], "warn", "새 모듈 B", { sub: "철수가 교체", labelPos: "front" });
    const modBug = box("modA", [4.2, 2.3, 0], [2.0, 1.8, 1.0], "bad", "오염된 모듈 A", { sub: "버그·해킹", emphasis: "alert", labelPos: "front" });
    const chul = host("chul", [0.8, 1.0, 0], "철수 서버", { tone: "paper" });
    const tom = host("tom", [0.8, 4.0, 0], "미국 톰", { tone: "paper", labelPos: "front" });
    const ind = host("ind", [7.8, 2.3, 0], "인도 팀", { tone: "paper", labelPos: "front" });
    const atk = attacker("atk", [4.4, 0.1, 0], "공급망 공격자");

    const baseLinks = (style: "cable" | "bad" = "cable"): Entity[] => [
      cable("l1", baseOf(chul), baseOf(modA), { style }),
      cable("l2", baseOf(tom), baseOf(modA), { style }),
      cable("l3", baseOf(ind), baseOf(modA), { style }),
    ];

    return [
      {
        title: "교체 사고",
        body: "철수가 공용 모듈 A를 B로 바꿔 배포하면, A를 전제로 연동하던 톰의 시스템에서 로딩 오류가 터진다. 의존성이 걸린 조각을 임의로 바꾸면 연동 상대가 깨진다.",
        changed: [["~", "모듈 A → B 교체로 톰 연동 실패"]],
        focus: ["chul", "modB", "tom", "f-brk"],
        tiles: [{ label: "사고 유형", value: "교체 사고", tone: "warn" }, { label: "증상", value: "연동 로딩 오류", tone: "bad" }],
        entities: [
          chul,
          tom,
          ind,
          modB,
          ...baseLinks("cable"),
          flow("f-brk", [topOf(tom), topOf(modB)], "bad", "A 기대 → B 충돌", { fail: true }),
        ],
      },
      {
        title: "버그·공급망 공격",
        body: "모두가 쓰는 모듈 A에 버그가 생기거나 GitHub 라이브러리가 해킹당하면 철수·톰·전 세계 사용자가 동시에 피해를 본다. 이 파급력을 노린 것이 공급망 공격이다.",
        key: "공용 모듈의 의존성은 교체 충돌과 전 세계 동시 피해(공급망 공격)를 부른다",
        changed: [["+", "공격자 → 모듈 A 오염 → 전 세계 전파"]],
        focus: ["atk", "modA", "chul", "tom", "ind", "f-atk", "f-spread"],
        tiles: [{ label: "사고 유형", value: "공급망 공격", tone: "bad" }, { label: "피해 범위", value: "모든 의존 시스템", tone: "bad" }],
        entities: [
          chul,
          tom,
          ind,
          modBug,
          atk,
          ...baseLinks("bad"),
          flow("f-atk", [topOf(atk), topOf(modBug)], "bad", "악성 코드 주입"),
          flow("f-spread", [topOf(modBug), topOf(tom)], "bad", "전 세계 동시 전파"),
          tag("t-all", above(ind, 0.9), "모든 사용자 야근!", "bad"),
        ],
      },
    ];
  },
};

/** 1.10 의존성이 직렬화되면 계층 */
const s1_10: SceneDef = {
  badge: "개념",
  steps: () => {
    const aFlat = box("a", [0.8, 2.3, 0], [1.9, 1.6, 0.8], "l2", "블록 A", { labelPos: "front" });
    const bFlat = box("b", [4.1, 2.3, 0], [1.9, 1.6, 0.8], "l3", "블록 B", { labelPos: "front" });
    const cFlat = box("c", [7.4, 2.3, 0], [1.9, 1.6, 0.8], "l4", "블록 C", { labelPos: "front" });

    const { blocks, notes } = stackLayers(
      [
        { id: "f1", label: "1층 (블록 A)", tone: "l2", note: "기초 토대" },
        { id: "f2", label: "2층 (블록 B)", tone: "l3", note: "1층에 존립 의존" },
        { id: "f3", label: "3층 (블록 C)", tone: "l4", note: "2층에 존립 의존" },
        { id: "f4", label: "4층 (블록 D)", tone: "l7", note: "아래층 없으면 붕괴" },
      ],
      2.2,
      1.8,
      2.8,
      2.0,
    );

    return [
      {
        title: "직렬화된 존립 의존",
        body: "B는 A 없이는 존재 못 하고 C는 B 없이는 존재 못 한다면, 존립 의존이 한 줄로 직렬화된다. 이 한 줄짜리 의존 사슬을 세워 그리면 바로 계층 구조가 된다.",
        changed: [["+", "C → B → A 직렬 의존 사슬"]],
        focus: ["a", "b", "c", "f-chain"],
        entities: [
          aFlat,
          bFlat,
          cFlat,
          cable("c1", baseOf(aFlat), baseOf(bFlat)),
          cable("c2", baseOf(bFlat), baseOf(cFlat)),
          flow("f-chain", [topOf(cFlat), topOf(bFlat), topOf(aFlat)], "req", "존립 의존"),
        ],
      },
      {
        title: "4층 건물 = 레이어",
        body: "1층 없이 2~4층이 떠 있을 수 없듯, 직렬화된 의존은 층층이 쌓인 건물(layered) 모양이 된다. 각 요소가 층이 되므로 이름도 레이어(Layer)다.",
        key: "존립 의존이 한 줄로 이어지면 계층(Layer) 구조가 된다",
        changed: [["~", "직렬 의존을 4층 수직 레이어로 재배치"]],
        focus: ["f1", "f2", "f3", "f4"],
        tiles: [{ label: "성립 조건", value: "아래층 존재", tone: "l2" }, { label: "이름", value: "Layer(계층)", tone: "l7" }],
        entities: [...blocks, ...notes],
      },
    ];
  },
};

/** 1.11 개념과 실체 */
const s1_11: SceneDef = {
  badge: "비교",
  steps: () => {
    const concept = box("con", [1.4, 2.2, 1.8], [2.6, 1.8, 0.9], "neutral", "개념 (추상)", { sub: "이상형 / 전송 계층" });
    const real = box("real", [1.4, 2.2, 0.0], [2.6, 1.8, 1.0], "l4", "실체 (구현)", { sub: "영희 / TCP 코드", labelPos: "front" });
    const osi = box("osi", [5.8, 2.2, 1.8], [2.6, 1.8, 0.9], "neutral", "OSI 전송 계층", { sub: "학술적 개념" });
    const tcp = box("tcp", [5.8, 2.2, 0.0], [2.6, 1.8, 1.0], "l4", "TCP 구현", { sub: "실제 프로토콜", labelPos: "front" });

    return [
      {
        title: "이상형보다 영희",
        body: "개념은 추상적이라 실체보다 이해하기 어렵다. 머릿속 이상형(개념)을 백날 분석하는 것보다 눈앞의 영희(실체)를 아는 편이 훨씬 빠르고 정확하다.",
        changed: [["+", "위(개념) ◁— 아래(실체) 구체화 관계"]],
        focus: ["con", "real", "l-cr", "c-uml"],
        entities: [
          concept,
          real,
          cable("l-cr", topOf(real, 0), baseOf(concept), { style: "dashed" }),
          callout("c-uml", [4.0, 3.1, 1.4], [5.4, 2.6, 1.6], "UML: 개념 ◁— 구체화(상속)", "neutral"),
        ],
      },
      {
        title: "OSI보다 TCP 자체",
        body: "네트워크에서도 '전송 계층'이라는 추상 개념을 파고들기보다 실체인 TCP 프로토콜과 구현을 깊이 공부하는 것이 훨씬 실용적이다.",
        key: "추상 개념(OSI 7계층)에 매달리지 말고 실체(TCP·IP 구현)를 공부한다",
        changed: [["+", "OSI 전송 계층(개념) vs TCP 구현(실체) 대비"]],
        focus: ["osi", "tcp", "l-ot", "f-focus"],
        tiles: [{ label: "추상 개념", value: "전송 계층", tone: "neutral" }, { label: "핵심 학습", value: "TCP 실체", tone: "l4" }],
        entities: [
          concept,
          real,
          osi,
          tcp,
          cable("l-cr", topOf(real, 0), baseOf(concept), { style: "dashed" }),
          cable("l-ot", topOf(tcp, 0), baseOf(osi), { style: "dashed", tone: "l4" }),
          flow("f-focus", [topOf(osi), topOf(tcp)], "l4", "실체에 집중"),
        ],
      },
    ];
  },
};

/** 1.qa 질의응답 */
const s1_qa: SceneDef = {
  badge: "문답",
  steps: () => {
    const cli = host("cli", [0.8, 2.3, 0], "사용자", { labelPos: "front" });
    const cf = box("cf", [4.2, 2.3, 0], [2.0, 1.8, 1.3], "l4", "Cloudflare", { icon: "lb", sub: "프록시 서비스", labelPos: "front" });
    const ori = server("ori", [7.8, 2.3, 0], "원본 서버", { tone: "l3", labelPos: "front" });
    const links: Entity[] = [
      cable("l1", baseOf(cli), baseOf(cf)),
      cable("l2", baseOf(cf), baseOf(ori)),
    ];
    return [
      {
        title: "Cloudflare = 프록시",
        body: "Cloudflare는 사용자와 원본 서버 사이에 서서 요청을 대신 받고 전달하는 프록시 서비스다. 앞단에서 캐싱·보안·트래픽 제어를 대신 맡는다.",
        changed: [["+", "사용자 ↔ Cloudflare(프록시) ↔ 원본 서버"]],
        focus: ["cli", "cf", "ori", "f-req"],
        tiles: [{ label: "Cloudflare", value: "프록시 서비스", tone: "l4" }],
        entities: [
          cli,
          cf,
          ori,
          ...links,
          flow("f-req", [topOf(cli), topOf(cf), topOf(ori)], "req", "대리 전달"),
        ],
      },
      {
        title: "패치 오류와 TCP 예고",
        body: "패치 후 터지는 오류의 상당수는 모듈 간 의존성이 어긋나서 생긴다. 이 강의에서는 개념 암기보다 실체인 TCP를 매우 깊이 파고들 예정이다.",
        key: "Cloudflare는 프록시, 패치 오류는 의존성 문제, 본론의 핵심은 TCP다",
        changed: [["~", "의존성 오류·TCP 심화 예고 정리"]],
        focus: ["cf", "t-qa"],
        tiles: [{ label: "패치 오류 원인", value: "의존성 충돌", tone: "warn" }, { label: "강의 비중", value: "TCP 심화", tone: "l4" }],
        entities: [
          cli,
          cf,
          ori,
          ...links,
          tag("t-qa", above(cf, 1.1), "의존성 이해 + TCP 집중 학습", "l4"),
        ],
      },
    ];
  },
};

/** 1 (2강 1절) 버퍼와 메모리 복사 */
const s1: SceneDef = {
  badge: "비교",
  steps: () => {
    const src = box("src", [0.6, 2.4, 0], [1.7, 1.5, 1.0], "l7", "메모리 A", { sub: "원본 데이터", labelPos: "front" });
    const mid1 = box("m1", [3.4, 2.4, 0], [1.7, 1.5, 1.0], "warn", "중간 버퍼 1", { sub: "복사 1회", labelPos: "front" });
    const mid2 = box("m2", [6.1, 2.4, 0], [1.7, 1.5, 1.0], "warn", "중간 버퍼 2", { sub: "복사 2회", labelPos: "front" });
    const dst = box("dst", [8.8, 2.4, 0], [1.7, 1.5, 1.0], "l2", "목적지 B", { sub: "최종 도착", labelPos: "front" });

    const bufSmall = shelf("bs", [1.0, 1.2, 0], [{ text: "2s", tone: "warn" }, { text: "", tone: "paper" }, { text: "", tone: "paper" }, { text: "", tone: "paper" }], { label: "작은 버퍼: RAM 절약 · 충격 취약" });
    const bufLarge = shelf("bl", [1.0, 3.6, 0], [{ text: "2s", tone: "l4" }, { text: "4s", tone: "l4" }, { text: "6s", tone: "l4" }, { text: "8s", tone: "l4" }], { label: "큰 버퍼: 충격 강함 · RAM 많이 사용" });

    return [
      {
        title: "버퍼 크기는 튜닝",
        body: "버퍼는 메모리이므로 크기를 얼마로 잡을지가 성능 튜닝 대상이다. 크게 잡으면 끊김엔 강하지만 메모리를 많이 먹고, 작게 잡으면 메모리는 아끼지만 충격 여유가 줄어든다.",
        changed: [["+", "작은 버퍼 vs 큰 버퍼 트레이드오프 비교"]],
        focus: ["bs", "bl"],
        tiles: [{ label: "크게 잡으면", value: "안전↑ 메모리↑", tone: "l4" }, { label: "작게 잡으면", value: "메모리↓ 여유↓", tone: "warn" }],
        entities: [bufSmall, bufLarge],
      },
      {
        title: "중간 복사가 느리다",
        body: "A에서 B로 옮길 때 중간 메모리 버퍼를 여러 번 거치면 매번 데이터 복사가 반복돼 성능이 떨어진다. 꼭 필요한 경계에만 버퍼를 두고 불필요한 복사를 줄여야 한다.",
        key: "버퍼 크기는 튜닝 대상이며, 중간 메모리를 거칠수록 복사 비용이 쌓인다",
        changed: [["+", "A → 중간 버퍼 1 → 중간 버퍼 2 → B 반복 복사"]],
        focus: ["src", "m1", "m2", "dst", "f-cp"],
        tiles: [{ label: "성능 병목", value: "반복 메모리 복사", tone: "bad" }],
        entities: [
          src,
          mid1,
          mid2,
          dst,
          cable("c1", baseOf(src), baseOf(mid1)),
          cable("c2", baseOf(mid1), baseOf(mid2)),
          cable("c3", baseOf(mid2), baseOf(dst)),
          flow("f-cp", [topOf(src), topOf(mid1), topOf(mid2), topOf(dst)], "warn", "복사×3 (지연 누적)", { dur: 2.4 }),
        ],
      },
    ];
  },
};

/** 2 네트워크와 네트워킹, OSI 7 Layer가 생긴 이유 */
const s2: SceneDef = {
  badge: "개념",
  steps: () => {
    const chul = host("chul", [0.8, 2.4, 0], "철수 (한국)", { tone: "l7", labelPos: "front" });
    const oli = host("oli", [7.6, 2.4, 0], "Olivia (미국)", { tone: "l4", labelPos: "front" });
    const { blocks, notes } = stackLayers(
      [
        { id: "c1", label: "물리적 조건", sub: "공기·2m 거리", tone: "neutral", note: "L1 물리 비유" },
        { id: "c2", label: "대면·연결", sub: "서로 마주봄", tone: "l2", note: "L2~L3 연결·경로" },
        { id: "c3", label: "대화 규칙", sub: "언어·턴 교환", tone: "l4", note: "L4~L6 전송·표현" },
        { id: "c4", label: "대화 내용", sub: "목적·메시지", tone: "l7", note: "L7 응용 계층" },
      ],
      2.2,
      1.7,
      3.0,
      2.0,
    );

    return [
      {
        title: "관계와 상호작용",
        body: "네트워크(network)는 연결된 관계이고, 네트워킹(networking)은 그 관계 위에서 일어나는 상호작용이다. 사람 사이에서 가장 보편적인 상호작용은 대화다.",
        changed: [["+", "철수—Olivia 관계(네트워크) 위 대화(네트워킹)"]],
        focus: ["chul", "oli", "l-rel", "f-talk"],
        tiles: [{ label: "네트워크", value: "관계(연결)", tone: "l2" }, { label: "네트워킹", value: "상호작용(대화)", tone: "l7" }],
        entities: [
          chul,
          oli,
          cable("l-rel", baseOf(chul), baseOf(oli), { label: "관계(Network)" }),
          flow("f-talk", [topOf(chul), topOf(oli)], "req", "대화(Networking)"),
        ],
      },
      {
        title: "대화 조건 = OSI 7층",
        body: "철수와 Olivia가 대화하려면 공기·거리 같은 물리 조건부터 대면, 언어·규칙, 내용까지 아래 조건이 차례로 성립해야 한다. 이 의존 조건을 층으로 나눈 것이 OSI 7 Layer다.",
        key: "네트워크는 관계, 네트워킹은 상호작용이며, 대화 성립 조건을 층으로 나눈 것이 OSI 7 Layer다",
        changed: [["~", "대화 성립 조건을 아래부터 4단계 층으로 쌓아 표현"]],
        focus: ["c1", "c2", "c3", "c4"],
        entities: [...blocks, ...notes],
      },
    ];
  },
};

/** 3 OSI 7 Layer와 DoD 4계층 */
const s3: SceneDef = {
  badge: "정리",
  steps: () => {
    const { blocks: osiBlocks } = stackLayers(
      [
        { id: "o1", label: "L1~L2 물리·데이터링크", sub: "MAC / 프레임", tone: "l2" },
        { id: "o3", label: "L3 네트워크", sub: "IP / 패킷", tone: "l3" },
        { id: "o4", label: "L4 전송", sub: "Port / 세그먼트", tone: "l4" },
        { id: "o7", label: "L5~L7 세션·표현·응용", sub: "HTTP / 데이터", tone: "l7" },
      ],
      1.0,
      1.8,
      3.1,
      2.0,
    );
    const { blocks: dodBlocks, notes: dodNotes } = stackLayers(
      [
        { id: "d1", label: "Network Access", sub: "Ethernet · MAC", tone: "l2", note: "MAC · Frame" },
        { id: "d2", label: "Internet (Network)", sub: "IP · 라우팅", tone: "l3", note: "IP · Packet" },
        { id: "d3", label: "Transport", sub: "TCP · UDP", tone: "l4", note: "Port · Segment" },
        { id: "d4", label: "Application", sub: "HTTP · DNS", tone: "l7", note: "서비스 계층" },
      ],
      5.2,
      1.8,
      2.8,
      2.0,
    );
    const links: Entity[] = [
      cable("m1", [4.1, 2.8, 0.36], [5.2, 2.8, 0.36], { style: "dashed", tone: "l2" }),
      cable("m2", [4.1, 2.8, 1.4], [5.2, 2.8, 1.4], { style: "dashed", tone: "l3" }),
      cable("m3", [4.1, 2.8, 2.44], [5.2, 2.8, 2.44], { style: "dashed", tone: "l4" }),
      cable("m4", [4.1, 2.8, 3.48], [5.2, 2.8, 3.48], { style: "dashed", tone: "l7" }),
    ];

    return [
      {
        title: "OSI 7 ↔ DoD 4",
        body: "OSI 7계층과 미국 국방부(DoD) 4계층은 같은 스택을 묶는 단위만 다르다. L1~L2는 Network Access로, L5~L7은 Application으로 합쳐진다.",
        changed: [["+", "OSI 7계층과 DoD 4계층 1:1 매핑"]],
        focus: ["o1", "o3", "o4", "o7", "d1", "d2", "d3", "d4"],
        tiles: [{ label: "인프라 층", value: "L1~L4", tone: "l3" }, { label: "서비스 층", value: "Application", tone: "l7" }],
        entities: [...osiBlocks, ...dodBlocks, ...links],
      },
      {
        title: "식별자·단위 암기",
        body: "계층별 대표 프로토콜·식별자·데이터 단위 표는 이해해서 설명할 대상이 아니라, 앞으로 문장을 읽고 말하기 위해 외워 두는 기본 어휘다.",
        key: "L2(MAC·프레임) → L3(IP·패킷) → L4(Port·세그먼트) → L7(HTTP·데이터)",
        changed: [["+", "계층별 식별자·데이터 단위 범례 추가"]],
        focus: ["d1", "d2", "d3", "d4", "d1-note", "d2-note", "d3-note", "d4-note"],
        entities: [...osiBlocks, ...dodBlocks, ...links, ...dodNotes],
      },
    ];
  },
};

/** 4 컴퓨터의 3층 구조 */
const s4: SceneDef = {
  badge: "개념",
  steps: () => {
    const { blocks, notes } = stackLayers(
      [
        { id: "hw", label: "H/W (하드웨어)", sub: "CPU · RAM · SSD", tone: "neutral", note: "물리 토대 (없으면 OS 불가)" },
        { id: "os", label: "System S/W (OS)", sub: "Windows 11 / Linux", tone: "l3", note: "H/W 관리 · TCP/IP 포함" },
        { id: "app", label: "Application (앱)", sub: "Excel · 브라우저", tone: "l7", note: "OS 위에서 실행되는 프로그램" },
      ],
      2.2,
      2.0,
      3.2,
      2.2,
      0.8,
      0.18,
    );

    return [
      {
        title: "Computer 3층 구조",
        body: "컴퓨터는 H/W와 S/W로 나뉘고, S/W는 다시 운영체제(System)와 응용 프로그램(App)으로 나뉜다. 하드웨어가 있어야 OS가, OS가 있어야 앱이 존재한다.",
        changed: [["+", "H/W → System S/W(OS) → App 3층 스택"]],
        focus: ["hw", "os", "app"],
        tiles: [{ label: "공식", value: "H/W + OS + App", tone: "l3" }],
        entities: [...blocks, ...notes],
      },
      {
        title: "TCP/IP는 OS 속 S/W",
        body: "우리가 다룰 TCP/IP 역시 추상 이론이 아니라 운영체제(System S/W) 안에 들어 있는 실제 소프트웨어다. 그래서 OS 구조를 알아야 네트워크가 보인다.",
        key: "하드웨어 → 운영체제(System S/W) → 앱 순서로 존립 의존하며, TCP/IP는 OS 내부 S/W다",
        changed: [["~", "System S/W(OS) 층이 TCP/IP의 자리임을 강조"]],
        focus: ["os", "os-note", "t-os"],
        entities: [...blocks, ...notes, tag("t-os", above(blocks[2], 0.6), "TCP/IP = OS 안의 소프트웨어", "l4")],
      },
    ];
  },
};

/** 5 User 모드와 Kernel 모드, 인터페이스는 파일 */
const s5: SceneDef = {
  badge: "개념",
  steps: () => {
    const userPlate = plate("p-u", [0.8, 1.0, 2.7], [7.6, 3.6], "l7", "User mode");
    const kernPlate = plate("p-k", [0.8, 1.0, 0.0], [7.6, 3.6], "l3", "Kernel mode (OS) + H/W");

    const p = proc("p", [2.6, 2.2, 2.8], "프로세스", { sub: "행위의 주체" });
    const fileIf = box("file", [5.2, 2.2, 2.0], [1.8, 1.4, 0.6], "warn", "파일(I/F)", { sub: "추상화 창구" });
    const kmod = box("kmod", [2.2, 2.2, 1.1], [2.4, 1.6, 0.7], "l3", "커널 모듈", { sub: "OS 구성 요소" });
    const drv = box("drv", [2.2, 2.2, 0.1], [2.4, 1.6, 0.7], "l2", "디바이스 드라이버", { sub: "장치 제어", labelPos: "front" });
    const hw = box("hw", [5.8, 2.2, 0.1], [1.8, 1.6, 0.8], "neutral", "하드웨어", { sub: "장치", labelPos: "front" });

    return [
      {
        title: "User / Kernel 경계",
        body: "범용 OS에서 프로세스는 User 모드에서만 행동하고 하드웨어를 직접 만지지 못한다. 실제 장치 제어는 Kernel 모드의 커널 모듈과 드라이버가 전담한다.",
        changed: [["+", "User 모드(프로세스)와 Kernel 모드(모듈·드라이버) 분리"]],
        focus: ["p", "kmod", "drv", "hw"],
        tiles: [{ label: "User 모드", value: "프로세스", tone: "l7" }, { label: "Kernel 모드", value: "모듈·드라이버", tone: "l3" }],
        entities: [userPlate, kernPlate, p, kmod, drv, hw, cable("l-dh", baseOf(drv), baseOf(hw))],
      },
      {
        title: "인터페이스는 파일",
        body: "프로세스가 Kernel에 일을 시킬 때는 OS가 정해 준 단일 인터페이스인 '파일'에 읽기·쓰기를 요청한다. 모든 장치 제어가 파일 인터페이스로 통일된다.",
        key: "프로세스는 User 모드에서 '파일' 인터페이스에 read/write하여 Kernel에 요청한다",
        changed: [["+", "경계 창구 '파일(I/F)'과 read/write 요청 흐름"]],
        focus: ["p", "file", "kmod", "f-rw", "c-if"],
        tiles: [{ label: "통일 창구", value: "파일 (read/write)", tone: "warn" }],
        entities: [
          userPlate,
          kernPlate,
          p,
          fileIf,
          kmod,
          drv,
          hw,
          cable("l-dh", baseOf(drv), baseOf(hw)),
          flow("f-rw", [topOf(p), topOf(fileIf), midOf(kmod, 0.8)], "req", "read / write"),
          callout("c-if", topOf(fileIf, 0), [7.6, 1.2, 2.6], "OS가 제공하는 유일한 창구 = 파일", "warn"),
        ],
      },
    ];
  },
};

/** 6 장치 파일로 장치 다루기 */
const s6: SceneDef = {
  badge: "과정",
  steps: () => {
    const p = proc("p", [0.8, 2.3, 0], "프로세스", { labelPos: "front" });
    const devf = box("df", [3.2, 2.3, 0], [1.6, 1.4, 0.9], "warn", "장치 파일", { sub: "/dev/...", labelPos: "front" });
    const kmod = box("km", [5.7, 2.3, 0], [1.7, 1.5, 1.0], "l3", "커널 모듈", { sub: "드라이버 호출", labelPos: "front" });
    const gpu = box("gpu", [8.4, 1.0, 0], [1.8, 1.4, 0.9], "l2", "RTX 5090", { sub: "모니터 출력" });
    const kbd = box("kbd", [8.4, 3.6, 0], [1.8, 1.4, 0.9], "neutral", "키보드", { sub: "입력 장치", labelPos: "front" });

    const links: Entity[] = [
      cable("l1", baseOf(p), baseOf(devf)),
      cable("l2", baseOf(devf), baseOf(kmod)),
      cable("l3", baseOf(kmod), baseOf(gpu)),
      cable("l4", baseOf(kmod), baseOf(kbd)),
    ];

    return [
      {
        title: "출력: 파일에 write",
        body: "화면을 그릴 때 프로세스는 그래픽 장치 파일에 데이터를 write한다. 그러면 그래픽 커널 모듈과 드라이버가 순서대로 RTX 5090을 움직여 모니터에 출력한다.",
        changed: [["+", "프로세스 → 장치 파일(write) → 커널 → GPU 출력"]],
        focus: ["p", "df", "km", "gpu", "f-out"],
        tiles: [{ label: "출력 방향", value: "프로세스 → 장치", tone: "req" }, { label: "연산", value: "write()", tone: "warn" }],
        entities: [
          p,
          devf,
          kmod,
          gpu,
          kbd,
          ...links,
          flow("f-out", [topOf(p), topOf(devf), topOf(kmod), topOf(gpu)], "req", "write() → 화면 출력"),
        ],
      },
      {
        title: "입력: 반대 경로 read",
        body: "키보드로 글자를 치면 전기 신호가 드라이버와 커널 모듈을 거쳐 장치 파일로 올라오고, 프로세스가 이를 read한다. 입력과 출력은 같은 길을 반대 방향으로 지난다.",
        key: "출력은 프로세스→장치 파일→커널→장치, 입력은 같은 길을 반대로 올라온다",
        changed: [["~", "키보드 → 커널 → 장치 파일 → 프로세스 입력 흐름"]],
        focus: ["kbd", "km", "df", "p", "f-in"],
        tiles: [{ label: "입력 방향", value: "장치 → 프로세스", tone: "res" }, { label: "연산", value: "read()", tone: "res" }],
        entities: [
          p,
          devf,
          kmod,
          gpu,
          kbd,
          ...links,
          flow("f-in", [topOf(kbd), topOf(kmod), topOf(devf), topOf(p)], "res", "키 입력 → read()"),
        ],
      },
    ];
  },
};

/** 7 소켓의 본질 */
const s7: SceneDef = {
  badge: "과정",
  steps: () => {
    const p = proc("p", [2.6, 2.1, 3.6], "프로세스", { sub: "User 모드" });
    const sk = sock("sk", [2.65, 2.15, 2.75], "소켓(Socket)", { sub: "장치 파일" });
    const tcp = box("tcp", [2.0, 1.9, 1.9], [2.4, 1.7, 0.65], "l4", "TCP", { sub: "프로토콜 스택" });
    const ip = box("ip", [2.0, 1.9, 1.05], [2.4, 1.7, 0.65], "l3", "IP", { sub: "프로토콜 스택" });
    const nic = box("nic", [2.0, 1.9, 0.0], [2.4, 1.7, 0.8], "l2", "NIC (LAN 카드)", {
      icon: "nic",
      sub: "드라이버 + H/W",
      labelPos: "front",
    });
    const peer = server("peer", [7.8, 2.1, 0], "원격 서버", { sub: "네트워크 상대", tone: "neutral", labelPos: "front" });

    const notes: Entity[] = [
      callout("c-sk", [3.7, 2.6, 3.0], [5.4, 1.2, 3.3], "소켓 = 프로토콜 스택 추상화 파일", "l4"),
      callout("c-st", [4.4, 2.7, 1.8], [5.4, 1.2, 2.1], "층층이 쌓여 '스택(Stack)'", "l3"),
      callout("c-nic", [4.4, 2.7, 0.4], [5.4, 1.2, 0.8], "물리 네트워크 장치(NIC)", "l2"),
    ];
    const base: Entity[] = [p, sk, tcp, ip, nic, peer, cable("l-wire", baseOf(nic), baseOf(peer))];

    return [
      {
        title: "소켓 = 장치 파일",
        body: "장치가 NIC(LAN 카드)일 때 드라이버 위의 커널 모듈이 바로 TCP/IP 프로토콜 스택이다. 이 프로토콜 스택을 추상화한 장치 파일이 소켓(Socket)이다.",
        changed: [["+", "프로세스 → 소켓 → TCP/IP 스택 → NIC 수직 구조"]],
        focus: ["sk", "tcp", "ip", "nic", "c-sk", "c-st", "c-nic"],
        tiles: [{ label: "소켓 본질", value: "장치 파일", tone: "l4" }, { label: "스택 의미", value: "층층이 쌓임", tone: "l3" }],
        entities: [...base, ...notes],
      },
      {
        title: "송신: 소켓에 쓰기",
        body: "데이터를 보낼 때 프로세스는 소켓 파일에 데이터를 넘기기만 하면 된다. 그러면 TCP → IP → 드라이버 → NIC를 거쳐 전선 밖 원격 서버로 나간다.",
        changed: [["+", "프로세스 → 소켓 → TCP → IP → NIC → 원격 서버 송신"]],
        focus: ["p", "sk", "tcp", "ip", "nic", "peer", "f-tx"],
        entities: [
          ...base,
          flow("f-tx", [topOf(p), midOf(sk), midOf(tcp), midOf(ip), midOf(nic), topOf(peer)], "req", "송신(send/write)", { dur: 2.2 }),
        ],
      },
      {
        title: "수신: 소켓에서 읽기",
        body: "원격에서 들어온 패킷은 NIC → 드라이버 → IP → TCP를 거슬러 올라 소켓에 도착한다. 프로세스는 그저 소켓에서 read()하면 네트워크 데이터를 얻는다.",
        key: "소켓의 본질은 NIC 위 TCP/IP 프로토콜 스택을 추상화한 장치 파일이다",
        changed: [["~", "원격 서버 → NIC → IP → TCP → 소켓 → 프로세스 수신"]],
        focus: ["peer", "nic", "ip", "tcp", "sk", "p", "f-rx"],
        entities: [
          ...base,
          flow("f-rx", [topOf(peer), midOf(nic), midOf(ip), midOf(tcp), midOf(sk), topOf(p)], "res", "수신(recv/read)", { dur: 2.2 }),
        ],
      },
    ];
  },
};

/** 8 동기와 비동기 입출력, 이벤트 루프 (인터랙티브 #2) */
const s8: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "ioMode",
      label: "입출력 방식",
      options: [
        { value: "sync", label: "동기 (Sync)" },
        { value: "async", label: "비동기 (Async)" },
      ],
    },
  ],
  defaults: { ioMode: "sync" },
  steps: (p) => {
    const isAsync = p.ioMode === "async";
    const evQ = shelf(
      "evq",
      [0.6, 4.4, 0],
      [
        { text: "1GB 쓰기", tone: "warn" },
        { text: "UI 갱신", tone: isAsync ? "res" : "bad" },
        { text: "클릭 처리", tone: isAsync ? "res" : "bad" },
      ],
      { label: isAsync ? "이벤트 큐 (계속 처리됨)" : "이벤트 큐 (5초 정체!)" },
    );
    const loop = proc("loop", [1.4, 1.8, 0], "이벤트 루프", {
      sub: isAsync ? "다음 일 계속 처리" : "5초간 멈춤(대기)",
      tone: isAsync ? "res" : "bad",
      emphasis: isAsync ? "normal" : "alert",
      labelPos: "front",
    });
    const os = box("os", [5.0, 1.8, 0], [2.0, 1.7, 1.2], "l3", "운영체제(OS)", {
      sub: "실제 I/O 수행",
      labelPos: "front",
    });
    const usb = box("usb", [8.4, 1.8, 0], [1.7, 1.5, 0.9], "neutral", "느린 USB", {
      sub: "1GB 쓰기 = 5초",
      meter: { value: 5, max: 5, label: "5초 소요", tone: "warn" },
      labelPos: "front",
    });
    const links: Entity[] = [
      cable("l1", baseOf(loop), baseOf(os)),
      cable("l2", baseOf(os), baseOf(usb)),
    ];

    return [
      {
        title: "실제 I/O는 OS 몫",
        body: "범용 운영체제에서 프로세스는 입출력을 '요청'만 하고, 실제 USB 쓰기는 운영체제가 수행한다. 이벤트 루프는 큐에서 할 일을 하나씩 꺼내 처리한다.",
        changed: [["+", "이벤트 큐 → 프로세스(요청) → OS → USB 구조"]],
        focus: ["evq", "loop", "os", "usb", "f-req"],
        tiles: [{ label: "요청 주체", value: "프로세스", tone: "l7" }, { label: "실제 I/O", value: "운영체제", tone: "l3" }],
        entities: [
          shelf("evq", [0.6, 4.4, 0], [{ text: "1GB 쓰기", tone: "warn" }, { text: "UI 갱신", tone: "paper" }, { text: "클릭 처리", tone: "paper" }], { label: "이벤트 큐" }),
          proc("loop", [1.4, 1.8, 0], "이벤트 루프", { sub: "큐 순회", labelPos: "front" }),
          os,
          usb,
          ...links,
          flow("f-req", [topOf(loop), topOf(os), topOf(usb)], "req", "1GB 쓰기 요청"),
        ],
      },
      {
        title: isAsync ? "비동기: 맡기고 계속" : "동기: 끝까지 대기",
        body: isAsync
          ? "비동기 방식은 OS에 쓰기를 맡기고 곧바로 이벤트 루프로 돌아와 UI·클릭을 계속 처리한다. 5초 뒤 OS가 완료 알림을 보내면 그때 후처리를 실행한다."
          : "동기 방식은 느린 USB 쓰기 5초가 끝날 때까지 이벤트 루프가 멈춰 기다린다. 그사이 큐에 쌓인 UI 갱신과 클릭이 모두 응답 불가 상태가 된다.",
        key: "실제 I/O는 OS가 하며, 끝날 때까지 멈추면 동기, 맡기고 알림을 받으면 비동기다",
        changed: [["~", isAsync ? "비동기: 루프 계속 가동 + OS 완료 알림" : "동기: 5초 블로킹으로 이벤트 큐 정체"]],
        focus: ["evq", "loop", "os", "usb", "f-io", "f-cb"],
        controls: ["ioMode"],
        tiles: [
          { label: "현재 모드", value: isAsync ? "비동기 (Async)" : "동기 (Sync)", tone: isAsync ? "res" : "bad" },
          { label: "루프 상태", value: isAsync ? "응답 유지" : "5초 멈춤", tone: isAsync ? "res" : "bad" },
        ],
        entities: [
          evQ,
          loop,
          os,
          usb,
          ...links,
          flow("f-io", [topOf(os), topOf(usb)], "warn", "OS가 5초 쓰기 중"),
          isAsync
            ? flow("f-cb", [topOf(os), topOf(loop)], "res", "완료 알림(Callback)")
            : tag("f-cb", above(loop, 1.0), "5초간 블로킹 대기!", "bad"),
        ],
      },
    ];
  },
};

/** 9 파일 입출력 버퍼와 서버 소켓의 accept() */
const s9: SceneDef = {
  badge: "과정",
  steps: () => {
    const umem = box("umem", [0.7, 2.2, 0], [1.9, 1.5, 1.0], "l7", "유저 메모리", { sub: "프로세스 버퍼", labelPos: "front" });
    const kbuf = box("kbuf", [4.1, 2.2, 0], [2.1, 1.5, 1.1], "l4", "커널 파일 버퍼", { sub: "RAM (Buffered I/O)", labelPos: "front" });
    const disk = db("disk", [7.8, 2.2, 0], "디스크 (2차)", { sub: "느린 물리 저장", tone: "neutral", labelPos: "front" });

    const cli = host("cli", [0.8, 2.3, 0], "클라이언트", { sub: "connect()", labelPos: "front" });
    const lq = shelf("lq", [3.8, 2.5, 0], [{ text: "연결 1", tone: "l4" }, { text: "대기", tone: "paper" }, { text: "대기", tone: "paper" }], { label: "listen 대기열" });
    const srv = server("srv", [7.6, 2.1, 0], "서버 소켓", { sub: "accept() 대기", tone: "l3", labelPos: "front" });

    return [
      {
        title: "파일 쓰기 2~3회 복사",
        body: "파일에 write하면 프로세스 메모리 → 커널의 파일 버퍼(RAM) → 느린 디스크까지 최소 2~3회 메모리 복사가 일어난다. 느린 2차 메모리를 보완하려 RAM 버퍼를 두기 때문이다.",
        changed: [["+", "유저 메모리 → 커널 버퍼(RAM) → 디스크 다중 복사"]],
        focus: ["umem", "kbuf", "disk", "f-cp"],
        tiles: [{ label: "복사 횟수", value: "최소 2~3회", tone: "warn" }, { label: "완충 장치", value: "Buffered I/O", tone: "l4" }],
        entities: [
          umem,
          kbuf,
          disk,
          cable("c1", baseOf(umem), baseOf(kbuf)),
          cable("c2", baseOf(kbuf), baseOf(disk)),
          flow("f-cp", [topOf(umem), topOf(kbuf), topOf(disk)], "warn", "복사×2~3"),
        ],
      },
      {
        title: "accept() 블로킹 대기",
        body: "서버 소켓은 listen() 상태로 문을 열어 두고 accept()를 호출해 연결이 올 때까지 멈춰 기다린다. 클라이언트가 접속해 대기열에 들어오면 그제야 깨어나 통신을 시작한다.",
        key: "파일 쓰기는 RAM 버퍼를 거쳐 2~3회 복사되고, 서버의 accept()는 연결이 올 때까지 블로킹 대기한다",
        changed: [["+", "클라이언트 connect → listen 대기열 → 서버 accept() 깨어남"]],
        focus: ["cli", "lq", "srv", "f-conn"],
        tiles: [{ label: "대기 함수", value: "accept()", tone: "l3" }, { label: "동작 방식", value: "연결까지 블로킹", tone: "l4" }],
        entities: [
          cli,
          lq,
          srv,
          cable("l-cs", baseOf(cli), baseOf(srv)),
          flow("f-conn", [topOf(cli), [4.8, 2.9, 0.6], topOf(srv)], "req", "연결 도착 → 깨어남"),
        ],
      },
    ];
  },
};

/** qa (2강 10절) 질의응답 */
const sQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const ui = box("ui", [1.6, 2.2, 1.4], [2.4, 1.7, 0.9], "l7", "UI 계층", { sub: "웹·바이브 코딩" });
    const core = box("core", [1.6, 2.2, 0.0], [2.4, 1.7, 1.0], "l4", "네이티브 코어", { sub: "C / C++ / Rust", labelPos: "front" });
    const os = box("os", [5.6, 2.2, 0.0], [2.4, 1.7, 1.4], "l3", "OS 서비스", { sub: "시스템 콜(System Call)", labelPos: "front" });

    return [
      {
        title: "UI와 코어의 분리",
        body: "요즘 데스크톱 앱은 UI와 코어 기능을 분리한다. OS 서비스를 직접 호출해야 하는 코어는 C/C++/Rust 네이티브 코드로 두고, UI만 가볍게 얹어 바이브 코딩으로도 빠르게 만든다.",
        changed: [["+", "UI ↔ 네이티브 코어 → OS(시스템 콜) 분리 구조"]],
        focus: ["ui", "core", "os", "f-sys"],
        tiles: [{ label: "UI", value: "빠른 제작", tone: "l7" }, { label: "코어", value: "네이티브 + 시스템 콜", tone: "l4" }],
        entities: [
          ui,
          core,
          os,
          cable("l-uc", baseOf(ui), topOf(core, 0)),
          cable("l-co", baseOf(core), baseOf(os)),
          flow("f-sys", [topOf(core), topOf(os)], "req", "시스템 콜"),
        ],
      },
      {
        title: "AI 시대의 CS 기초",
        body: "AI가 코드를 대신 짜 주는 시대일수록 시스템 콜, 비동기 I/O, 계층 구조 같은 CS 기초를 알아야 올바른 설계를 지시하고 문제를 진단할 수 있다.",
        key: "코드는 AI가 쓰더라도 OS·소켓·비동기 같은 CS 기초가 설계와 진단의 기준이다",
        changed: [["~", "CS 기초가 설계·진단의 토대임을 정리"]],
        focus: ["core", "os", "t-cs"],
        entities: [
          ui,
          core,
          os,
          cable("l-uc", baseOf(ui), topOf(core, 0)),
          cable("l-co", baseOf(core), baseOf(os)),
          tag("t-cs", above(os, 0.9), "AI 코딩일수록 CS 기초가 핵심", "l3"),
        ],
      },
    ];
  },
};

export const basics: LessonScenes = {
  complete: true,
  sections: {
    "1.1": s1_1,
    "1.2": s1_2,
    "1.3": s1_3,
    "1.4": s1_4,
    "1.5": s1_5,
    "1.6": s1_6,
    "1.7": s1_7,
    "1.8": s1_8,
    "1.9": s1_9,
    "1.10": s1_10,
    "1.11": s1_11,
    "1.qa": s1_qa,
    "1": s1,
    "2": s2,
    "3": s3,
    "4": s4,
    "5": s5,
    "6": s6,
    "7": s7,
    "8": s8,
    "9": s9,
    "qa": sQa,
  },
  fallback: s7,
};
