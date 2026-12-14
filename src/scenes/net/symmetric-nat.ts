// 27강 Symmetric NAT와 포트 포워드 — 절마다 장면, 장면마다 단계.
// 월드: 안쪽 PC · 공유기(NAT) · 바깥 서버/상대를 한 줄(v=0)에 두고, NAT table은 공유기 앞쪽 선반으로 둔다.
// tone: l3 IP 주소, l4 포트·NAT table, l7 서버·프로세스, req 요청, res 응답, bad 차단·Drop, warn 변환·수동 규칙·주의.
import type { Block, Entity, LessonScenes, SceneDef, Shelf, Slot, Tile, Tone, P3 } from "../types";
import { above, attacker, box, cellTop, cloud, host, pipe, router, server, shelf, tag, uv, wire, type Opt } from "../kit";

// =========================================================================== WORLD
const P = {
  a: uv(-9, 0),
  rt: uv(-2, 0),
  web: uv(5, 0),
  tb: uv(-5, 5),
};

const pcB = (o: Opt = {}): Block => host("pc", P.a, "PC", { sub: "192.168.0.10", labelPos: "front", ...o });
const rtB = (o: Opt = {}): Block => router("rt", P.rt, "공유기", { tone: "l4", sub: "3.3.3.3", ...o });
const webB = (o: Opt = {}): Block => server("web", P.web, "웹 서버", { tone: "l7", sub: "15.15.15.15:80", ...o });

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });
const sl = (text: string, tone: Tone): Slot => ({ text, tone });
const over = (s: Shelf, i: number, dz = 1.0): P3 => {
  const c = cellTop(s, i);
  return [c[0], c[1], c[2] + dz];
};
const nat = (slots: Slot[], label = "NAT table (External Port)"): Shelf => shelf("nt", P.tb, slots, { label, cell: 1.2 });
const rows3 = (hi?: number): Slot[] => ["23000", "23001", "23002"].map((x, i) => sl(x, hi === i ? "res" : "l4"));

// =========================================================================== 1절 공인 IP의 여러 이름과 사설 IP
const scene1: SceneDef = {
  badge: "개념",
  steps: () => {
    const pc = pcB();
    const rt = rtB({ sub: "192.168.0.1 / 3.3.3.3" });
    const net = cloud("net", P.web, "인터넷");
    const base: Entity[] = [pc, rt, net, pipe("p1", pc, rt), pipe("p2", rt, net)];
    return [
      {
        title: "공유기의 두 주소",
        body: "공유기는 IP 주소를 두 개 갖는다. 안쪽에는 사설 네트워크가 만들어지고, 안에서 밖으로 나가는 방향이 Outbound, 밖에서 안으로 들어오는 방향이 Inbound다.",
        changed: [["+", "사설 네트워크 · Outbound · Inbound"]],
        focus: ["rt", "o", "i"],
        entities: [...base, wire("o", pc, rt, "req", "Outbound", { lane: -1 }), wire("i", rt, pc, "res", "Inbound", { lane: 1 })],
        tiles: [t("공유기가 가진 IP", "2개"), t("공인 IP의 이름", "—")],
      },
      {
        title: "공인 IP의 이름",
        body: "인터넷에 연결된 모든 호스트는 유일한 공인 IP를 하나 가진다. 공인 IP, 글로벌 IP, 퍼블릭 IP, AWS의 Elastic IP를 강사는 같은 말로 정리했다.",
        key: "AWS에서 EC2 자동 Public IP와 Elastic IP는 구분해 쓴다(확인 필요).",
        changed: [["+", "공인 = 글로벌 = 퍼블릭 = 엘라스틱"]],
        focus: ["rt", "t-names"],
        entities: [...base, tag("t-names", above(rt, 1.2), "Public = Global = Elastic IP", "l3")],
        tiles: [t("공유기가 가진 IP", "2개"), t("공인 IP의 이름", "4개", "l3")],
      },
      {
        title: "사설 IP는 유통 불가",
        body: "사설 IP는 글로벌 인터넷망에서 유통이 허용되지 않는다. 출발지가 사설 IP인 패킷은 인터넷으로 나갈 수 없어서 공인 IP로 변환해야 한다.",
        key: "사설 IP는 인터넷에서 유통되지 않으므로 변환이 필요하다.",
        changed: [["+", "사설 IP 출발지 → 차단"]],
        focus: ["pc", "x"],
        entities: [...base, wire("x", pc, net, "bad", "출발지 192.168.0.10", { fail: true, lane: 1 }), tag("t-conv", above(rt, 1.2), "변환 필요", "warn")],
        tiles: [t("공유기가 가진 IP", "2개"), t("인터넷에서 유통되는 사설 IP", "0개", "bad")],
      },
    ];
  },
};

// =========================================================================== 2절 #1·#2 최초 패킷과 헤더 변환
const scene2: SceneDef = {
  badge: "과정",
  steps: () => {
    const pc = pcB();
    const rt = rtB();
    const web = webB();
    const hdr = (ip: Tone, tcp: Tone): Shelf =>
      shelf("pk", uv(-6, 5), [sl("L2", "l2"), sl("IP", ip), sl("TCP", tcp)], { label: "패킷 헤더", cell: 1.2 });
    const base: Entity[] = [pc, rt, web, pipe("p1", pc, rt), pipe("p2", rt, web)];
    return [
      {
        title: "#1 최초 패킷",
        body: "PC가 웹 서버 15.15.15.15의 TCP 80번으로 HTTP 접속한다. 출발지는 192.168.0.10:3000이고 L2 목적지 MAC은 웹 서버가 아니라 공유기다.",
        key: "L2 구간은 PC에서 공유기까지다.",
        changed: [["+", "최초 패킷"]],
        focus: ["pc", "f1", "pk"],
        entities: [...base, hdr("l3", "l4"), wire("f1", pc, rt, "req", "3000 → 80")],
        tiles: [t("출발지 IP", "192.168.0.10"), t("출발지 포트 (예시)", "3000"), t("목적지", "15.15.15.15:80")],
      },
      {
        title: "#2 헤더 변환",
        body: "공유기는 L3 출발지를 자기 공인 IP 3.3.3.3으로, L4 출발지 포트를 23000번으로 바꾼다. 바뀌는 것은 출발지 IP와 출발지 포트 두 개다.",
        changed: [["~", "출발지 IP · 포트"]],
        focus: ["rt", "pk"],
        entities: [...base.map((e) => (e.id === "rt" ? { ...rt, emphasis: "alert" as const } : e)), hdr("warn", "warn"), wire("f1", pc, rt, "req", "3000 → 80")],
        tiles: [t("출발지 IP", "3.3.3.3", "warn"), t("출발지 포트 (예시)", "23000", "warn"), t("목적지", "15.15.15.15:80")],
      },
      {
        title: "서버로 나감",
        body: "바뀐 패킷이 인터넷으로 나간다. 목적지 15.15.15.15:80과 내용은 그대로다. 주소와 포트를 모두 바꾸므로 NAPT라고도 부른다.",
        key: "NAT는 출발지 IP와 출발지 포트를 바꾼다.",
        changed: [["+", "바뀐 패킷"]],
        focus: ["rt", "f2", "pk"],
        entities: [...base, hdr("warn", "warn"), wire("f2", rt, web, "req", "3.3.3.3:23000 → :80")],
        tiles: [t("출발지 IP", "3.3.3.3", "warn"), t("출발지 포트 (예시)", "23000", "warn"), t("목적지", "15.15.15.15:80")],
      },
    ];
  },
};

// =========================================================================== 3절 #3 NAT table과 연결이라는 착각
const scene3: SceneDef = {
  badge: "개념",
  steps: () => {
    const pc = pcB();
    const rt = rtB();
    const web = webB();
    const base: Entity[] = [pc, rt, web, pipe("p1", pc, rt), pipe("p2", rt, web)];
    const one = nat([sl("23000", "l4")]);
    const three = nat(rows3());
    return [
      {
        title: "#3 한 줄 기록",
        body: "공유기는 바꾼 내용을 NAT table에 한 줄(엔트리)로 적는다. Local IP·Port, External Port, Remote IP·Port, Protocol이 한 줄이다.",
        changed: [["+", "NAT table 엔트리"]],
        focus: ["nt", "f1"],
        entities: [...base, one, wire("f1", pc, rt, "req", "변환 + 기록")],
        tiles: [t("NAT table 줄 수", "1개", "l4"), t("서버가 본 상대", "—")],
      },
      {
        title: "줄이 늘어남",
        body: "변환할 때마다 엔트리가 하나씩 추가된다. 192.168.0.10, .12, .11이 같은 서버 15.15.15.15:80에 접속하면 External Port 23000, 23001, 23002 세 줄이 생긴다.",
        changed: [["+", "엔트리 2줄"]],
        focus: ["nt"],
        entities: [...base, three],
        tiles: [t("NAT table 줄 수", "3개", "l4"), t("서버가 본 상대", "—")],
      },
      {
        title: "서버의 착각",
        body: "서버는 Src 3.3.3.3:23000 패킷을 받고 3.3.3.3과 연결됐다고 믿는다. 하지만 공유기 안에서 23000번을 연 프로세스는 없다.",
        key: "연결·세션은 정보가 맞아떨어지면 그렇다고 판단하는 약속일 뿐이다.",
        changed: [["+", "서버는 3.3.3.3과 연결됐다고 착각"]],
        focus: ["web", "rt", "f2", "t-ill"],
        entities: [
          ...base,
          three,
          wire("f2", rt, web, "req", "3.3.3.3:23000"),
          tag("t-ill", above(web, 1.2), "3.3.3.3과 연결됐다고 믿음", "warn"),
          tag("t-np", above(rt, 1.2), "23000번을 연 프로세스 없음", "bad"),
        ],
        tiles: [t("NAT table 줄 수", "3개", "l4"), t("서버가 본 상대", "3.3.3.3", "warn"), t("23000번을 연 프로세스", "0개", "bad")],
      },
    ];
  },
};

// =========================================================================== 4절 #4 NAT table로 Inbound 처리
const scene4: SceneDef = {
  badge: "과정",
  steps: () => {
    const pc = pcB();
    const rt = rtB();
    const web = webB();
    const base: Entity[] = [pc, rt, web, pipe("p1", pc, rt), pipe("p2", rt, web)];
    const miss = nat(rows3());
    const hit = nat(rows3(0));
    return [
      {
        title: "응답이 도착",
        body: "서버는 연결된 줄 알고 3.3.3.3:23000으로 응답한다. 공유기는 리모트 IP, 리모트 포트, External Port 세 가지로 NAT table을 검색한다.",
        changed: [["+", "응답 패킷"]],
        focus: ["web", "rt", "f1"],
        entities: [...base, miss, wire("f1", web, rt, "res", ":80 → 3.3.3.3:23000")],
        tiles: [t("검색에 쓰는 정보", "3가지", "l4"), t("일치한 줄", "—")],
      },
      {
        title: "표에서 찾음",
        body: "리모트가 15.15.15.15:80이고 External Port가 23000인 줄이 하나 나온다(Found). 그 줄에 원래 Local 192.168.0.10:3000이 적혀 있다.",
        changed: [["~", "23000 줄 Found"]],
        focus: ["nt", "t-found"],
        entities: [...base, hit, wire("f1", web, rt, "res", ":80 → 3.3.3.3:23000"), tag("t-found", over(hit, 0, 1.0), "Found → Local .10:3000", "res")],
        tiles: [t("검색에 쓰는 정보", "3가지", "l4"), t("일치한 줄", "1개", "res")],
      },
      {
        title: "목적지를 되돌림",
        body: "공유기는 목적지를 192.168.0.10:3000으로 되돌려 안쪽으로 보낸다. PC도 서버와 잘 통신한다고 착각한다.",
        key: "양쪽 모두 착각 속에서 통신한다.",
        changed: [["+", "Dst 192.168.0.10:3000"]],
        focus: ["pc", "f2"],
        entities: [...base, hit, wire("f2", rt, pc, "res", ":80 → 192.168.0.10:3000")],
        tiles: [t("검색에 쓰는 정보", "3가지", "l4"), t("일치한 줄", "1개", "res")],
      },
    ];
  },
};

// =========================================================================== 5절 여러 호스트는 구별할 수 없다
const scene5: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "case",
      label: "공유기 뒤",
      options: [
        { value: "one", label: "호스트 1대가 3번" },
        { value: "three", label: "호스트 3대가 1번씩" },
      ],
    },
    {
      kind: "toggle",
      id: "rule",
      label: "서버의 대응",
      options: [
        { value: "block", label: "IP로 일부 차단" },
        { value: "rate", label: "발생량 기반 룰" },
      ],
    },
  ],
  defaults: { case: "three", rule: "rate" },
  steps: (p) => {
    const three = p.case !== "one";
    const rule = p.rule === "block" ? "block" : "rate";
    const h1 = pcB({ label: "PC", sub: ".10" });
    const h2 = host("pc2", uv(-9, 4.5), "노트북", { sub: ".12", labelPos: "front" });
    const h3 = host("pc3", uv(-9, -4.5), "폰", { sub: ".11" });
    const rt = rtB();
    const web = webB({ label: "네이버(서버)" });
    const sess = shelf("sess", uv(2, 5), rows3().map((s) => ({ ...s, text: s.text })), { label: "서버가 본 세션", cell: 1.2 });
    const pipes = (hosts: Block[]): Entity[] => [...hosts.map((h) => pipe(`pp-${h.id}`, h, rt)), pipe("p2", rt, web)];
    const hostsOne = [h1];
    const hostsAll = [h1, h2, h3];
    const hs = three ? hostsAll : hostsOne;
    return [
      {
        title: "공유기 뒤",
        body: three
          ? "PC, 노트북, 폰 세 대가 네이버에 한 번씩 접속한다. 공유기는 각각 다른 External Port를 붙여 내보낸다."
          : "PC 한 대가 네이버에 세 번 접속한다. 공유기는 접속마다 다른 External Port를 붙여 내보낸다.",
        changed: [["+", three ? "호스트 3대 · 1번씩" : "호스트 1대 · 3번"]],
        focus: ["rt"],
        controls: ["case"],
        entities: three
          ? [...hs, rt, web, ...pipes(hs), wire("f1", h1, rt, "req", "1번"), wire("f2", h2, rt, "req", "1번"), wire("f3", h3, rt, "req", "1번")]
          : [...hs, rt, web, ...pipes(hs), wire("f1", h1, rt, "req", "3번 접속")],
        tiles: [t("접속한 호스트 수", three ? "3대" : "1대"), t("만들어진 세션", "3개", "l4")],
      },
      {
        title: "서버가 본 것",
        body: "서버에는 출발지가 모두 3.3.3.3인 세션 3개(포트 23000~23002)만 보인다. 한 호스트가 3번 접속했는지 세 호스트가 1번씩 접속했는지 구별할 수 없다.",
        key: "서버는 공유기 뒤의 호스트 수를 알 수 없다.",
        changed: [["+", "세션 3개 · 출발지 IP 1개"]],
        focus: ["web", "sess", "f4"],
        controls: ["case"],
        entities: [...hs, rt, web, ...pipes(hs), sess, wire("f4", rt, web, "req", "3.3.3.3:23000~23002"), tag("t-nd", above(web, 1.2), "구별 불가", "bad")],
        tiles: [t("접속한 호스트 수", "알 수 없음", "bad"), t("서버가 본 출발지 IP", "1개", "l3"), t("만들어진 세션", "3개", "l4")],
      },
      {
        title: "DoS로 오인",
        body:
          rule === "block"
            ? "회사나 학교처럼 공유기 하나 뒤에 몇십 명이 있으면 같은 IP로 연결이 쏟아져 서버가 DoS로 오판할 수 있다. IP로 연결 일부를 막으면 누구는 들어가고 누구는 못 들어간다."
            : "허용하더라도 발생량 기반 규칙(1초에 이만큼 넘으면 DoS로 판단)을 서버 앞 방화벽에 추가로 둘 수 있다. 그래서 방화벽 규칙은 생각보다 복잡하다.",
        key: "같은 공인 IP 뒤의 정상 사용자도 IP 기준 차단에 함께 걸린다.",
        changed: [["~", rule === "block" ? "일부 호스트 차단" : "발생량 기반 룰"]],
        focus: ["web", "g1", "g2", "g3"],
        controls: ["rule"],
        entities: [
          ...hostsAll,
          rt,
          { ...web, emphasis: rule === "block" ? ("alert" as const) : ("normal" as const) },
          ...pipes(hostsAll),
          wire("g1", rt, web, "req", "호스트 1", { lane: -1 }),
          wire("g2", rt, web, rule === "block" ? "bad" : "req", "호스트 2", { fail: rule === "block" }),
          wire("g3", rt, web, rule === "block" ? "bad" : "req", "호스트 3", { lane: 1, fail: rule === "block" }),
        ],
        tiles: [t("서버가 본 출발지 IP", "1개", "l3"), t("통과한 호스트 (예시)", rule === "block" ? "1대" : "3대", rule === "block" ? "bad" : "res")],
      },
    ];
  },
};

// =========================================================================== 6절 밖에서 먼저 오면 Drop
const scene6: SceneDef = {
  badge: "과정",
  steps: () => {
    const gil = pcB({ label: "길동 PC", sub: "192.168.0.10:80 웹" });
    const rt = rtB();
    const chul = host("chul", P.web, "철수 PC", { sub: "4.4.4.4", labelPos: "front" });
    const base: Entity[] = [gil, rt, chul, pipe("p1", gil, rt), pipe("p2", rt, chul)];
    const tb = nat([sl("23000", "l4")], "NAT table (길동이 Outbound 줄)");
    return [
      {
        title: "공인 IP로 접속",
        body: "철수는 사설 IP 192.168.0.10으로는 접속할 수 없으므로 공유기의 공인 IP 3.3.3.3을 주소창에 넣는다. 패킷은 Src 4.4.4.4:4000 → Dst 3.3.3.3:80이다.",
        changed: [["+", "철수의 Inbound 패킷"]],
        focus: ["chul", "f1"],
        entities: [...base, tb, wire("f1", chul, rt, "req", "4.4.4.4:4000 → 3.3.3.3:80")],
        tiles: [t("철수가 접속한 주소", "3.3.3.3:80"), t("일치한 줄", "—")],
      },
      {
        title: "표에 없음",
        body: "공유기는 리모트 4.4.4.4:4000과 External Port 80으로 NAT table을 검색한다. 길동이가 Outbound로 만든 줄 말고는 없어서 Not found다.",
        changed: [["~", "검색 결과 Not found"]],
        focus: ["rt", "nt", "t-nf"],
        entities: [...base.map((e) => (e.id === "rt" ? { ...rt, emphasis: "alert" as const } : e)), tb, wire("f1", chul, rt, "req", "4.4.4.4:4000 → 3.3.3.3:80"), tag("t-nf", over(tb, 0, 1.0), "Remote 4.4.4.4:4000 + Ext 80 → 없음", "bad")],
        tiles: [t("철수가 접속한 주소", "3.3.3.3:80"), t("일치한 줄", "0개", "bad")],
      },
      {
        title: "Drop",
        body: "안쪽 누구에게 넘길지 정보가 없어 변환할 수 없고, 패킷은 Drop된다. 안에 서버가 있어도 밖에서는 접속하지 못한다.",
        key: "막으려고 막은 게 아니라 원리 때문에 막힌다. 공유기는 저절로 방화벽이 된다.",
        changed: [["+", "Drop"]],
        focus: ["f1", "rt"],
        entities: [{ ...gil, emphasis: "dim" }, rt, chul, pipe("p1", gil, rt), pipe("p2", rt, chul), tb, wire("f1", chul, rt, "bad", "Not found → Drop", { fail: true })],
        tiles: [t("철수가 접속한 주소", "3.3.3.3:80"), t("일치한 줄", "0개", "bad"), t("새 줄이 생기는 경우", "1가지 (Outbound)", "l4")],
      },
    ];
  },
};

// =========================================================================== 7절 포트 포워딩 설정
type Rule = "none" | "any" | "only";
const scene7: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "rule",
      label: "포트 포워딩 규칙",
      options: [
        { value: "none", label: "규칙 없음" },
        { value: "any", label: "Remote Any" },
        { value: "only", label: "Remote 4.4.4.4만" },
      ],
    },
    {
      kind: "toggle",
      id: "who",
      label: "접속하는 사람",
      options: [
        { value: "friend", label: "철수 4.4.4.4" },
        { value: "stranger", label: "낯선 사람 5.5.5.5" },
      ],
    },
  ],
  defaults: { rule: "any", who: "friend" },
  steps: (p) => {
    const rule = (p.rule as Rule) || "any";
    const friend = p.who !== "stranger";
    const gil = pcB({ label: "길동 PC", sub: "192.168.0.10:80 웹" });
    const rt = rtB();
    const v = host("v", P.web, friend ? "철수" : "낯선 사람", { sub: friend ? "4.4.4.4:4000" : "5.5.5.5", labelPos: "front" });
    const base: Entity[] = [gil, rt, v, pipe("p1", gil, rt), pipe("p2", rt, v)];
    const auto = sl("자동 줄", "l4");
    const manual = rule === "none" ? [] : [sl("Ext 80", "warn")];
    const tb0 = nat([auto]);
    const tb1 = nat([auto, ...manual]);
    const match = rule === "any" || (rule === "only" && friend);
    const ruleText = rule === "any" ? "Ext 80 → .10:80 · Remote Any" : "Ext 80 → .10:80 · Remote 4.4.4.4";
    return [
      {
        title: "기본은 막힘",
        body: "자동으로 생기는 줄은 길동이가 먼저 밖으로 나갈 때 만든 것뿐이다. 밖에서 먼저 오는 패킷은 맞는 줄이 없어 막힌다.",
        changed: [["+", "자동 줄만 있음"]],
        focus: ["nt", "f1"],
        entities: [...base, tb0, wire("f1", v, rt, "bad", "맞는 줄 없음", { fail: true })],
        tiles: [t("수동으로 넣은 줄", "0개"), t("일치한 줄", "0개", "bad")],
      },
      {
        title: "규칙 넣기",
        body:
          rule === "none"
            ? "규칙을 넣지 않으면 NAT table은 그대로다. 위 조작으로 규칙을 골라 보자."
            : rule === "any"
              ? "NAT table에 손으로 줄을 넣는다. Local 192.168.0.10:80, External 80, Remote는 Any다. Any는 *로 쓰기도 하고 0.0.0.0 · 0으로 쓰기도 한다."
              : "Remote를 4.4.4.4로 좁히고 포트는 Any로 둔다. 그러면 철수의 IP만 이 줄에 걸린다.",
        key: "NAT table 한 줄이 방화벽 룰 한 줄과 같은 모양이다.",
        changed: [["+", rule === "none" ? "규칙 없음" : "수동 규칙 1줄"]],
        focus: rule === "none" ? ["nt"] : ["nt", "t-rule"],
        controls: ["rule"],
        entities: [...base, tb1, ...(rule === "none" ? [] : [tag("t-rule", over(tb1, 1, 1.0), ruleText, "warn")])],
        tiles: [t("수동으로 넣은 줄", rule === "none" ? "0개" : "1개", rule === "none" ? undefined : "warn"), t("일치한 줄", "—")],
      },
      {
        title: "접속 시도",
        body: match
          ? "접속한 사람의 패킷이 수동 줄의 조건에 걸린다. 공유기가 192.168.0.10:80으로 보내 주고 응답이 나가 홈페이지가 보인다."
          : rule === "none"
            ? "규칙이 없으므로 맞는 줄이 없다. 패킷은 Drop된다."
            : "Remote 4.4.4.4 조건에 걸리지 않는 낯선 사람의 패킷은 Drop된다. Remote를 좁히면 친구만 접속하게 할 수 있다.",
        key: "Remote를 Any로 둘지 특정 IP로 좁힐지가 보안 수준을 가른다.",
        changed: [["~", match ? "일치 → 전달" : "불일치 → Drop"]],
        focus: ["v", "rt", "f1"],
        controls: ["rule", "who"],
        entities: match
          ? [...base, tb1, wire("f1", v, rt, "req", "Ext 80으로 접속"), wire("f2", rt, gil, "res", "→ 192.168.0.10:80")]
          : [...base, tb1, wire("f1", v, rt, "bad", "맞는 줄 없음 → Drop", { fail: true })],
        tiles: [t("수동으로 넣은 줄", rule === "none" ? "0개" : "1개", rule === "none" ? undefined : "warn"), t("일치한 줄", match ? "1개" : "0개", match ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 8절 가상화 환경의 NAT
const scene8: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "hostfw",
      label: "호스트 NAT 포워딩",
      options: [
        { value: "off", label: "없음" },
        { value: "on", label: "있음" },
      ],
    },
    {
      kind: "toggle",
      id: "homefw",
      label: "집 공유기 포워딩",
      options: [
        { value: "off", label: "없음" },
        { value: "on", label: "있음" },
      ],
    },
  ],
  defaults: { hostfw: "on", homefw: "on" },
  steps: (p) => {
    const hostfw = p.hostfw === "on";
    const homefw = p.homefw === "on";
    const v = host("v", uv(-10, 0), "바깥 접속자", { labelPos: "front" });
    const home = router("home", uv(-5, 0), "집 공유기", { tone: "l4" });
    const hostPc = box("hostpc", uv(0, 0), [1.8, 1.8, 1.2], "l4", "호스트 PC", { icon: "host", sub: "VMware · VirtualBox NAT" });
    const guest = (o: Opt = {}): Block => server("guest", uv(5, 0), "Guest OS", { tone: "l7", sub: "HTTP 80", ...o });
    const base = (g: Block): Entity[] => [v, home, hostPc, g, pipe("p1", v, home), pipe("p2", home, hostPc), pipe("p3", hostPc, g)];
    const reachHost = homefw;
    const reachGuest = homefw && hostfw;
    return [
      {
        title: "가상화도 NAT",
        body: "VMware, VirtualBox, Docker 같은 가상화 환경의 NAT도 원리가 같다. 호스트의 NAT가 Guest OS를 사설망처럼 감싼다.",
        changed: [["+", "호스트 NAT · Guest OS"]],
        focus: ["hostpc", "guest"],
        entities: [...base(guest()), tag("t-nat", above(hostPc, 1.2), "NAT 제공", "l4")],
        tiles: [t("NAT가 있는 곳", "2곳 (집 공유기 · 호스트)", "l4"), t("밖에서 Guest 접속", "—")],
      },
      {
        title: "포트 포워딩",
        body: reachGuest
          ? "호스트 NAT와 집 공유기 둘 다 포트 포워딩이 있으면 밖에서 들어온 80번 접속이 Guest OS까지 전달된다."
          : "호스트 NAT에 포트 포워딩을 해도 호스트 PC가 집 공유기 뒤에 있으면 공유기에도 포트 포워딩이 필요하다(NAT 두 겹). 하나라도 빠지면 중간에서 Drop된다.",
        key: "VirtualBox의 포트 포워딩은 호스트 PC까지만 열어 준다.",
        changed: [["~", reachGuest ? "Guest까지 도달" : "중간에서 Drop"]],
        focus: ["v", "guest", "f1", ...(reachHost ? ["f2"] : []), ...(reachGuest ? ["f3"] : [])],
        controls: ["hostfw", "homefw"],
        entities: [
          ...base(guest()),
          wire("f1", v, home, homefw ? "req" : "bad", homefw ? "공유기 포워딩" : "포워딩 없음", { fail: !homefw }),
          ...(reachHost ? [wire("f2", home, hostPc, hostfw ? "req" : "bad", hostfw ? "호스트 포워딩" : "포워딩 없음", { fail: !hostfw })] : []),
          ...(reachGuest ? [wire("f3", hostPc, guest(), "res", "→ Guest 80")] : []),
        ],
        tiles: [t("포트 포워딩한 곳", `${(hostfw ? 1 : 0) + (homefw ? 1 : 0)}곳`, reachGuest ? "res" : "warn"), t("밖에서 Guest 접속", reachGuest ? "1개 성공" : "0개 성공", reachGuest ? "res" : "bad")],
      },
      {
        title: "Docker도 같음",
        body: "Docker의 -p 8080:80도 같은 원리다. 호스트의 8080번으로 온 것을 컨테이너의 80번으로 넘기는 규칙을 호스트 방화벽(iptables 등)에 넣는다.",
        key: "NAT 개념을 알면 가상화·컨테이너 설정도 읽힌다.",
        changed: [["~", "Guest OS → 컨테이너"]],
        focus: ["hostpc", "guest", "t-dk"],
        entities: [...base(guest({ label: "컨테이너", sub: "80" })), tag("t-dk", above(hostPc, 1.2), "-p 8080:80", "warn"), wire("f3", hostPc, guest({ label: "컨테이너", sub: "80" }), "res", "8080 → 80")],
        tiles: [t("호스트 포트 → 컨테이너 포트", "8080 → 80", "l4"), t("NAT가 있는 곳", "2곳 (집 공유기 · 호스트)", "l4")],
      },
    ];
  },
};

// =========================================================================== 9절 상대에게 알려 줄 IP는 공인 IP
const scene9: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "ip",
      label: "Remote에 넣은 값",
      options: [
        { value: "private", label: "ipconfig 값 192.168.0.10" },
        { value: "public", label: "공인 IP 4.4.4.4" },
      ],
    },
  ],
  defaults: { ip: "public" },
  steps: (p) => {
    const ok = p.ip !== "private";
    const gpc = host("gpc", uv(-9, 0), "길동 PC", { sub: "192.168.0.10", labelPos: "front" });
    const grt = router("grt", uv(-4, 0), "길동 공유기", { tone: "l4", sub: "3.3.3.3" });
    const crt = router("crt", uv(1, 0), "철수 공유기", { tone: "l4", sub: "4.4.4.4" });
    const cpc = host("cpc", uv(6, 0), "철수 PC", { sub: "192.168.0.10", labelPos: "front" });
    const base: Entity[] = [gpc, grt, crt, cpc, pipe("p1", gpc, grt), pipe("p2", grt, crt), pipe("p3", crt, cpc)];
    return [
      {
        title: "ipconfig는 사설",
        body: "철수도 공유기 뒤에 있으면 철수 PC의 ipconfig는 사설 IP를 보여 준다. 길동이 PC와 똑같은 192.168.0.10일 수도 있다. 이 값은 바깥에서 쓸모가 없다.",
        changed: [["+", "ipconfig → 192.168.0.10"]],
        focus: ["cpc", "t-ipc"],
        entities: [...base, tag("t-ipc", above(cpc, 1.2), "ipconfig → 192.168.0.10", "bad")],
        tiles: [t("철수 PC의 ipconfig", "192.168.0.10", "bad"), t("바깥에서 보이는 주소", "—")],
      },
      {
        title: "공인 IP 확인",
        body: "공유기 관리자 화면이나 내 IP를 알려 주는 사이트의 Your IP가 공유기에 할당된 공인 IP다. 철수의 공인 IP는 4.4.4.4다.",
        changed: [["+", "공인 IP = 4.4.4.4"]],
        focus: ["crt", "t-pub"],
        entities: [...base, tag("t-ipc", above(cpc, 1.2), "ipconfig → 192.168.0.10", "bad"), tag("t-pub", above(crt, 1.2), "내 IP 사이트 → 4.4.4.4", "res")],
        tiles: [t("철수 PC의 ipconfig", "192.168.0.10", "bad"), t("바깥에서 보이는 주소", "4.4.4.4", "res")],
      },
      {
        title: "Remote 입력",
        body: ok
          ? "길동 공유기에 Remote 4.4.4.4로 규칙을 넣으면 철수의 패킷(출발지 4.4.4.4)이 규칙에 걸려 통과한다."
          : "Remote에 사설 IP 192.168.0.10을 넣으면 바깥에서 오는 철수의 패킷은 출발지가 4.4.4.4라 규칙에 걸리지 않고 Drop된다.",
        key: "사설 주소는 집마다 겹칠 수 있다. 바깥에서 보이는 주소는 공유기의 공인 IP뿐이다.",
        changed: [["~", ok ? "Remote = 4.4.4.4 일치" : "Remote = 192.168.0.10 불일치"]],
        focus: ok ? ["grt", "t-rm", "f1", "f2"] : ["grt", "t-rm", "f1"],
        controls: ["ip"],
        entities: [
          ...base,
          tag("t-rm", above(grt, 1.2), `Remote = ${ok ? "4.4.4.4" : "192.168.0.10"}`, ok ? "res" : "bad"),
          wire("f1", crt, grt, ok ? "req" : "bad", "4.4.4.4:4000 → 3.3.3.3:80", { fail: !ok }),
          ...(ok ? [wire("f2", grt, gpc, "res", "→ 192.168.0.10:80")] : []),
        ],
        tiles: [t("규칙의 Remote 값", ok ? "4.4.4.4" : "192.168.0.10", ok ? "res" : "bad"), t("일치한 줄", ok ? "1개" : "0개", ok ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 10절 P2P와 UPnP
const scene10: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "upnp",
      label: "공유기 UPnP",
      options: [
        { value: "off", label: "끔" },
        { value: "on", label: "켬" },
      ],
    },
    {
      kind: "toggle",
      id: "prog",
      label: "요청하는 프로그램",
      options: [
        { value: "torrent", label: "토렌트" },
        { value: "malware", label: "악성 코드" },
      ],
    },
  ],
  defaults: { upnp: "on", prog: "torrent" },
  steps: (p) => {
    const on = p.upnp !== "off";
    const mal = p.prog === "malware";
    const pc = host("pc", P.a, mal ? "악성 코드" : "토렌트", { sub: "안쪽 PC", labelPos: "front", emphasis: mal ? "alert" : "normal" });
    const rt = rtB({ sub: on ? "UPnP 켬" : "UPnP 끔" });
    const out = mal ? attacker("out", P.web, "해커", { labelPos: "front" }) : host("out", P.web, "바깥 피어", { labelPos: "front" });
    const base: Entity[] = [pc, rt, out, pipe("p1", pc, rt), pipe("p2", rt, out)];
    const tb0 = nat([sl("자동 줄", "l4")]);
    const tb1 = nat([sl("자동 줄", "l4"), ...(on ? [sl("UPnP 줄", "warn")] : [])]);
    return [
      {
        title: "P2P는 막힘",
        body: "공유기는 P2P 통신을 막는다. 바깥 피어가 먼저 접속하면 NAT table에 맞는 줄이 없어 Drop된다. 포트 포워딩은 설정하기 어려워 일반 사용자에게는 부담이다.",
        changed: [["+", "바깥 → 안쪽 Drop"]],
        focus: ["out", "f1"],
        entities: [...base, tb0, wire("f1", out, rt, "bad", "맞는 줄 없음", { fail: true })],
        tiles: [t("UPnP로 생긴 줄", "0개"), t("바깥에서 들어온 연결", "0개", "bad")],
      },
      {
        title: "UPnP 요청",
        body: on
          ? `안쪽 ${mal ? "악성 코드" : "토렌트"}가 "나는 로컬 PC니까 포트 포워딩을 해 줘"라고 요청한다. 공유기는 안쪽 요청을 믿고 규칙을 자동으로 추가한다.`
          : "UPnP를 꺼 두면 공유기는 포트 포워딩 요청을 받아 주지 않는다. UPnP를 켜고 끄는 기능이 필요한 이유다.",
        changed: [["+", on ? "UPnP 규칙 자동 추가" : "요청 거절"]],
        focus: ["pc", "rt", "nt", "f2"],
        controls: ["upnp", "prog"],
        entities: [...base, tb1, wire("f2", pc, rt, on ? "req" : "bad", "포워딩 해 줘", { fail: !on })],
        tiles: [t("UPnP로 생긴 줄", on ? "1개" : "0개", on ? "warn" : undefined), t("바깥에서 들어온 연결", "0개")],
      },
      {
        title: "누구든 들어옴",
        body: on
          ? mal
            ? "UPnP는 리모트를 알아서 잡지 않고 전부 Any로 연다. 내부 악성 코드가 요청하면 공유기가 있어도 바깥 해커가 내부에 직접 접속할 수 있다."
            : "UPnP는 리모트를 알아서 잡지 않고 전부 Any로 연다. 그래서 설정을 몰라도 P2P가 되지만 누구든 이 포트로 들어올 수 있다."
          : "규칙이 생기지 않았으니 바깥에서 들어오는 연결은 다시 Drop된다.",
        key: "UPnP는 편리하지만 리모트를 Any로 열어 악성 코드가 쓰면 내부가 뚫린다.",
        changed: [["~", on ? "Remote Any로 열림" : "계속 Drop"]],
        focus: ["out", "rt", "f3"],
        controls: ["upnp", "prog"],
        entities: on
          ? [...base, tb1, wire("f3", out, rt, mal ? "bad" : "req", mal ? "해커가 접속" : "피어가 접속"), wire("f4", rt, pc, mal ? "bad" : "res", "→ 안쪽 PC")]
          : [...base, tb1, wire("f3", out, rt, "bad", "맞는 줄 없음", { fail: true })],
        tiles: [t("UPnP로 생긴 줄", on ? "1개" : "0개", on ? "warn" : undefined), t("열린 리모트 범위", on ? "전체 (Any)" : "0곳", on ? "bad" : "res")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const pc1 = host("pc1", uv(-9, -4), "PC1", { sub: "192.168.0.10" });
    const pc2 = host("pc2", uv(-9, 4), "PC2", { sub: "192.168.0.20", labelPos: "front" });
    const rt = rtB({ sub: "NAT" });
    const sa = server("sa", uv(5, -4), "서버", { tone: "l7", sub: "3.3.3.3" });
    const sb = server("sb", uv(5, 4), "서버", { tone: "l7", sub: "4.4.4.4", labelPos: "front" });
    const net = cloud("net", uv(5, 0), "인터넷", { emphasis: "down" });
    const atk = attacker("atk", uv(-9, 4), "스캐너", { labelPos: "front" });
    return [
      {
        title: "세션 수 한계",
        body: "NAT 세션이 65,535개를 넘어도 문제없다. 세션은 포트 하나로 식별하지 않고 리모트 IP·포트와 함께 맵핑하기 때문이다. PC1은 서버 3.3.3.3에, PC2는 서버 4.4.4.4에 붙으면 둘 다 External 30000이어도 리모트가 달라 구별된다.",
        key: "남는 문제는 표를 얼마나 빨리 검색하느냐, 즉 공유기 하드웨어 스펙이다.",
        changed: [["+", "External Port 재사용"]],
        focus: ["rt", "f1", "f2"],
        entities: [pc1, pc2, rt, sa, sb, pipe("p1", pc1, rt), pipe("p2", pc2, rt), pipe("p3", rt, sa), pipe("p4", rt, sb), wire("f1", rt, sa, "req", "Ext 30000"), wire("f2", rt, sb, "req", "Ext 30000")],
        tiles: [t("같은 External Port를 쓴 줄 (예시)", "2개", "l4"), t("세션 식별에 쓰는 정보", "리모트 포함", "l4")],
      },
      {
        title: "포트 바꾸기",
        body: "well-known 포트 대신 다른 번호로 서비스하면 번호를 아는 사람만 접속한다. 완벽한 보안은 아니다. 해커는 네트워크 스캐너로 열린 웹 서비스를 훑어 찾는다.",
        key: "포트 번호 변경은 숨기는 것이지 막는 것이 아니다.",
        changed: [["~", "웹 서버 포트 변경"]],
        focus: ["sa", "atk", "f3"],
        entities: [pc1, sa, atk, tag("t-pt", above(sa, 1.2), "TCP 31000", "l4"), pipe("p5", pc1, sa), wire("f3", atk, sa, "bad", "포트 스캔")],
        tiles: [t("웹 서버 포트 (예시)", "31000", "l4"), t("기본 HTTP 포트", "80")],
      },
      {
        title: "폐쇄망은 NAT 없음",
        body: "폐쇄망에서는 NAT를 설정하지 않는다. 외부에 나가지 못하게 만든 망이라 주소 변환기가 필요 없고, 내부는 사설 IP만 쓴다.",
        changed: [["+", "인터넷 경로 없음"]],
        focus: ["net", "pc1", "f4"],
        entities: [pc1, net, wire("f4", pc1, net, "bad", "외부 접속 안 함", { fail: true }), tag("t-cl", above(pc1, 1.2), "주소 변환기 없음", "warn")],
        tiles: [t("폐쇄망의 NAT 설정", "0개", "warn"), t("내부 주소", "사설 IP만")],
      },
    ];
  },
};

export const symmetricNat: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "Symmetric NAT",
        body: "공유기는 나가는 패킷의 출발지 IP·포트를 바꾸고 NAT table에 적어 둔다. 돌아오는 패킷은 이 표로 원래 주소를 찾는다.",
        entities: [pcB(), rtB(), webB(), pipe("p1", pcB(), rtB()), pipe("p2", rtB(), webB())],
        tiles: [t("NAT table 줄 수", "1개", "l4")],
      },
    ],
  },
};
