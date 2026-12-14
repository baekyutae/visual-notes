// 26강 NAT와 부하분산 소개 — 절마다 장면, 장면마다 단계.
// 1절 Inline 장비 계열·UTM, 2절 9장 도입(ALB·NLB·NAT), 3절 NAT/NAPT, 4절 공유기 뒤 접속, 5절 방화벽 룰과 Symmetric NAT, 질의응답.
// tone: l3 패킷 장치·IP, l4 L4·세션, l7 애플리케이션·Proxy, req 요청, res 응답·통과, bad 차단·공격, warn 주의.
import type { Block, Entity, LessonScenes, SceneDef, Slot, Tile, Tone } from "../types";
import { above, attacker, box, cloud, host, mod, pipe, proc, router, server, shelf, slots, tag, uv, wire } from "../kit";

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// =========================================================================== 1절 Inline 장비 계열과 UTM
const scene1: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "pkt",
      label: "패킷",
      options: [
        { value: "ok", label: "SYN 뒤의 ACK" },
        { value: "stray", label: "SYN 없는 ACK" },
      ],
    },
    { kind: "range", id: "load", label: "동시 세션 부하", min: 0, max: 100, step: 10, unit: "%" },
    {
      kind: "toggle",
      id: "utm",
      label: "UTM 상태",
      options: [
        { value: "up", label: "정상" },
        { value: "down", label: "장애" },
      ],
    },
  ],
  defaults: { pkt: "ok", load: 40, utm: "up" },
  steps: (p) => {
    const l4 = box("l4", uv(-7, 0), [1.8, 1.8, 1.4], "l4", "L4 스위치", { icon: "lb", sub: "+ 부하분산" });
    const fw = box("fw", uv(0, 0), [1.8, 1.8, 1.4], "l3", "Stateful 방화벽", { icon: "firewall", sub: "+ 정책(룰)" });
    const ips = box("ips", uv(7, 0), [1.8, 1.8, 1.4], "l7", "IPS", { icon: "firewall", sub: "+ DPI" });
    const dim = (b: Block): Block => mod(b, { emphasis: "dim" });
    const client = host("pc", uv(-7, 5), "클라이언트", { labelPos: "front" });
    const srv = server("srv", uv(7, 5), "서버", { labelPos: "front" });

    const utm = box("utm", uv(0, 5), [2.4, 2.0, 1.8], "l7", "UTM", {
      icon: "firewall",
      sub: "WAF · F/W · IPS · VPN",
      emphasis: p.utm === "down" ? "down" : "normal",
      labelPos: "front",
    });
    const stray = p.pkt === "stray";
    const load = Number(p.load);
    const full = load >= 100;
    const utmDown = p.utm === "down";

    return [
      {
        title: "같은 Inline 뼈대",
        body: "방화벽·IPS·L4 스위치는 모두 Inline 구조라서 할 수 있는 일이 엇비슷하다. 무엇에 특화됐느냐와 어떻게 운영하느냐가 다를 뿐이다.",
        key: "구조가 같으니 몇 가지를 더하고 덜하는 데 따라 이름이 바뀐다.",
        changed: [["+", "L4 스위치 · 방화벽 · IPS"]],
        entities: [l4, fw, ips, tag("t-inline", above(fw, 1.1), "Inline 구조: 패킷이 장비를 반드시 통과", "paper")],
        tiles: [t("공통 구조", "Inline", "l3"), t("공통 기능", "Stateful Inspection", "l4")],
      },
      {
        title: "Stateful Inspection",
        body: stray
          ? "SYN 없이 갑자기 온 ACK는 TCP 상태 전이에 맞지 않아 버린다. 이 장비가 하는 일은 전이가 적절한지 따지는 것이다."
          : "SYN으로 시작한 연결 안의 패킷은 TCP 상태 전이에 맞는다. 장비는 전이가 적절한지 따져 세션을 통제한다.",
        key: "TCP 상태 전이가 적절한지 따져 세션을 통제하는 기능이 Stateful Inspection이다.",
        changed: [["~", stray ? "전이에 맞지 않는 패킷 차단" : "전이에 맞는 패킷 통과"]],
        focus: ["fw", "in"],
        controls: ["pkt"],
        entities: [
          dim(l4),
          mod(fw, { meter: { value: 3, max: 10, label: "세션 테이블" } }),
          dim(ips),
          client,
          srv,
          wire("in", client, fw, stray ? "bad" : "req", stray ? "SYN 없는 ACK" : "SYN 뒤의 ACK", { fail: stray }),
          ...(stray ? [] : [wire("out", fw, srv, "req", "통과")]),
        ],
        tiles: [t("판정", stray ? "차단" : "통과", stray ? "bad" : "res"), t("보는 것", "TCP 상태 전이", "l4")],
      },
      {
        title: "세션 수가 스펙",
        body: "Stateful Inspection 장비는 동시에 통제할 수 있는 TCP 세션 수가 장비 스펙에 들어간다. 세션이 한도에 닿으면 새 연결을 받을 수 없다.",
        changed: [["~", "동시 세션 수 = 장비 스펙"]],
        focus: ["fw"],
        controls: ["load"],
        entities: [
          dim(l4),
          mod(fw, { meter: { value: load, max: 100, label: "동시 세션", tone: full ? "bad" : "l4" }, emphasis: full ? "alert" : "normal" }),
          dim(ips),
        ],
        tiles: [t("동시 통제 세션 (예시)", "몇백만 개"), t("세션 부하", `${load}%`, full ? "bad" : "l4")],
      },
      {
        title: "UTM은 All-in-One",
        body: "UTM은 WAF, F/W, IPS, VPN 등 온갖 기능을 한 장비에 넣은 All-in-One 장비다. 중소 규모용이라 고성능과는 거리가 멀다.",
        key: "UTM이 서면 그 네트워크가 통째로 선다.",
        changed: [["+", "UTM"], ["~", utmDown ? "네트워크 전체 중단" : "한 장비가 모든 일을 처리"]],
        focus: ["utm", "u1"],
        controls: ["utm"],
        entities: [
          dim(l4),
          dim(fw),
          dim(ips),
          client,
          srv,
          utm,
          wire("u1", client, utm, utmDown ? "bad" : "req", utmDown ? "접속 불가" : "요청", { fail: utmDown }),
        ],
        tiles: [t("규모", "중소 규모용"), t("고성능", "어렵다", "warn"), t("장애 시", utmDown ? "네트워크 전체 중단" : "—", utmDown ? "bad" : undefined)],
      },
    ];
  },
};

// =========================================================================== 2절 9장 도입
const scene2: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "lbk",
      label: "로드 밸런서",
      options: [
        { value: "alb", label: "ALB" },
        { value: "nlb", label: "NLB" },
      ],
    },
  ],
  defaults: { lbk: "alb" },
  steps: (p) => {
    const isAlb = p.lbk !== "nlb";
    const lb = box("lb", uv(-8, 0), [1.8, 1.8, 1.4], "l4", "부하분산", { icon: "lb", sub: "고성능 · 장애 · 보안" });
    const alb = box("alb", uv(0, -4), [1.8, 1.8, 1.4], "l7", "ALB", { icon: "lb", sub: "Proxy 구조 · 소켓 스트림" });
    const nlb = box("nlb", uv(0, 4), [1.8, 1.8, 1.4], "l4", "NLB", { icon: "lb", sub: "IP(패킷) · L4", labelPos: "front" });
    const nat = router("nat", uv(8, 4), "NAT (공유기)", { labelPos: "front" });
    return [
      {
        title: "부하분산의 이유",
        body: "부하를 분산하는 이유는 고성능을 내기 위해서다. 고성능·고가용성을 따지면 시스템 장애와 연결되고, 장애는 보안과도 함께 생각하게 된다.",
        changed: [["+", "고성능 · 장애 · 보안"]],
        entities: [
          lb,
          tag("g1", [...uv(-4, -3), 0], "고성능", "l4", { align: "left" }),
          tag("g2", [...uv(-4, -0.2), 0], "시스템 장애 극복", "warn", { align: "left" }),
          tag("g3", [...uv(-4, 3), 0], "보안", "bad", { align: "left" }),
        ],
        tiles: [t("부하분산의 목적", "고성능", "l4"), t("함께 따지는 것", "장애 · 보안", "warn")],
      },
      {
        title: "ALB와 NLB",
        body: isAlb
          ? "AWS의 ALB는 Proxy 구조다. 소켓 스트림을 다루고 25강의 Reverse Proxy와 이어진다."
          : "AWS의 NLB는 IP(패킷)를 다루는 L4 구조다. 이쪽이 NAT로 이어진다.",
        key: "ALB는 Proxy 구조, NLB는 IP(패킷)를 다루는 L4 구조다.",
        changed: [["+", "ALB · NLB 두 갈래"]],
        focus: isAlb ? ["alb", "fa"] : ["nlb", "fn"],
        controls: ["lbk"],
        entities: [
          lb,
          alb,
          nlb,
          pipe("pa", lb, alb),
          pipe("pn", lb, nlb),
          isAlb ? wire("fa", lb, alb, "l7", "소켓 스트림") : wire("fn", lb, nlb, "l3", "IP 패킷"),
        ],
        tiles: [t("다루는 단위", isAlb ? "소켓 스트림" : "IP(패킷)", isAlb ? "l7" : "l3"), t("구조", isAlb ? "Proxy" : "L4", isAlb ? "l7" : "l4")],
      },
      {
        title: "NLB는 NAT에 의존",
        body: "네트워크 로드 밸런싱은 NAT 기술에 직접 의존한다. NAT를 모르면 NLB 이야기를 꺼낼 수 없으므로 공유기의 원리부터 본다.",
        key: "NAT는 흔히 공유기로 알려진 기술이다.",
        changed: [["+", "NAT (공유기)"]],
        focus: ["nat", "fnat"],
        entities: [
          mod(lb, { emphasis: "dim" }),
          mod(alb, { emphasis: "dim" }),
          nlb,
          nat,
          pipe("pn", lb, nlb),
          wire("fnat", nlb, nat, "l3", "NAT로 이어진다"),
        ],
        tiles: [t("먼저 알아야 할 것", "NAT (공유기)", "l3"), t("다음 절", "공유기 원리")],
      },
    ];
  },
};

// =========================================================================== 3절 공유기: NAT와 NAPT
const scene3: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "share",
      label: "공유기",
      options: [
        { value: "without", label: "없음" },
        { value: "with", label: "있음" },
      ],
    },
    {
      kind: "toggle",
      id: "first",
      label: "먼저 시작한 쪽",
      options: [
        { value: "inside", label: "안쪽 (Outbound)" },
        { value: "outside", label: "바깥 (Inbound)" },
      ],
    },
  ],
  defaults: { share: "with", first: "inside" },
  steps: (p) => {
    const h1 = host("h1", uv(-8, -3), "호스트 1");
    const h2 = host("h2", uv(-8, 3), "호스트 2", { labelPos: "front" });
    const nat = router("nat", uv(0, 0), "공유기 (NAT)", { sub: "IP + 포트 변경" });
    const net = cloud("net", uv(8, 0), "인터넷");
    const atk = attacker("atk", uv(8, 6), "악성 서버", { labelPos: "front" });
    const withNat = p.share !== "without";
    const inside = p.first !== "outside";
    return [
      {
        title: "IP 주소 부족",
        body: withNat
          ? "공유기는 공인 IP 하나로 여러 호스트가 동시에 인터넷을 쓰게 한다. 인터넷 IP 주소 부족 문제를 해결한다."
          : "IP 주소는 호스트의 식별자라서 호스트마다 하나씩 필요하다. 집에 호스트가 5대면 IP 주소 5개가 필요하다.",
        changed: [["~", withNat ? "공인 IP 하나를 공유" : "호스트마다 공인 IP 필요"]],
        focus: ["ips"],
        controls: ["share"],
        entities: [
          h1,
          h2,
          net,
          ...(withNat ? [nat, pipe("a1", h1, nat), pipe("a2", h2, nat), pipe("a3", nat, net)] : [pipe("b1", h1, net), pipe("b2", h2, net, { lane: 1 })]),
          shelf("ips", uv(3, 6), slots(withNat ? 1 : 5, "l3", (i) => (withNat ? "공인" : `IP ${i + 1}`)), { label: "필요한 공인 IP (호스트 5대 예시)", cell: 0.9 }),
        ],
        tiles: [t("집 호스트 (예시)", "5대"), t("필요한 공인 IP (예시)", withNat ? "1개" : "5개", withNat ? "res" : "warn")],
      },
      {
        title: "주소와 포트를 바꾼다",
        body: "공유기는 패킷 헤더의 IP 주소와 포트 번호를 모두 바꾼다. 그래서 NAPT(Network Address Port Translation)라고도 부른다.",
        key: "방법론으로 보면 변조다. 악의적 조작이 아니라는 점만 다르다.",
        changed: [["+", "출발지 IP · 포트 변경"]],
        focus: ["nat", "o1", "o2"],
        entities: [
          h1,
          mod(h2, { emphasis: "dim" }),
          nat,
          net,
          pipe("a1", h1, nat),
          pipe("a2", h2, nat),
          pipe("a3", nat, net),
          wire("o1", h1, nat, "req", "출발지 = 사설 IP + 포트"),
          wire("o2", nat, net, "req", "출발지 = 공인 IP + 포트로 변경"),
        ],
        tiles: [t("바꾸는 것", "IP 주소 + 포트", "l3"), t("방식 이름", "NAPT")],
      },
      {
        title: "Inbound 차단",
        body: inside
          ? "안에서 먼저 나간 연결의 응답은 변환 정보가 있어 안쪽 호스트로 돌아온다."
          : "바깥에서 먼저 들어오는 패킷은 변환 정보가 없어 어디로 보낼지 몰라 버려진다. Inbound가 기본적으로 모두 차단된다.",
        key: "보안을 노린 기능이 아니라 작동 원리 때문에 결과적으로 방화벽 같은 효과가 생긴다.",
        changed: [["~", inside ? "응답은 통과" : "Inbound 기본 차단"]],
        focus: inside ? ["nat", "i1", "i2"] : ["nat", "i2"],
        controls: ["first"],
        entities: [
          h1,
          nat,
          net,
          pipe("a1", h1, nat),
          pipe("a3", nat, net),
          ...(inside
            ? [wire("i1", nat, net, "req", "Outbound"), wire("i2", net, nat, "res", "응답 (변환 정보 있음)", { lane: 1 })]
            : [wire("i2", net, nat, "bad", "먼저 들어온 패킷 (변환 정보 없음)", { fail: true })]),
        ],
        tiles: [t("Inbound", inside ? "응답만 통과" : "차단", inside ? "res" : "bad"), t("효과", "패킷 필터링 방화벽과 유사", "l3")],
      },
      {
        title: "보안 장비는 아니다",
        body: "NAT의 Inbound 차단은 변환 정보가 없어 생기는 부작용이다. 사용자가 안에서 먼저 내려받은 악성 파일은 응답으로 들어오므로 막지 못한다.",
        key: "공유기가 있어도 PC의 방화벽과 업데이트는 따로 필요하다.",
        changed: [["+", "악성 서버"]],
        focus: ["atk", "x2"],
        entities: [
          h1,
          nat,
          net,
          pipe("a1", h1, nat),
          pipe("a3", nat, net),
          atk,
          wire("x1", nat, atk, "req", "사용자가 먼저 요청"),
          wire("x2", atk, nat, "bad", "악성 파일 응답 (통과)", { lane: 1 }),
        ],
        tiles: [t("막는 것", "먼저 들어오는 Inbound", "l3"), t("못 막는 것", "응답으로 온 악성 파일", "bad")],
      },
    ];
  },
};

// =========================================================================== 4절 공유기 네트워크 구성 예
const scene4: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "pc",
      label: "안쪽 PC",
      options: [
        { value: "10", label: ".10" },
        { value: "11", label: ".11" },
        { value: "12", label: ".12" },
      ],
    },
    {
      kind: "toggle",
      id: "dst",
      label: "목적지",
      options: [
        { value: "A", label: "A 15.15.15.15" },
        { value: "B", label: "B 9.9.9.9" },
      ],
    },
  ],
  defaults: { pc: "10", dst: "A" },
  steps: (p) => {
    const sel = String(p.pc);
    const toB = p.dst === "B";
    const pcs = ["10", "11", "12"].map((n, i) => host(`pc${n}`, uv(-9, -4 + i * 4), `PC .${n}`, { sub: `192.168.0.${n}`, labelPos: i === 2 ? "front" : "top" }));
    const nat = router("nat", uv(-2, 0), "NAT 게이트웨이", { sub: "사설 192.168.0.1 · 공인 3.3.3.3" });
    const sa = server("sa", uv(5, -3), "Web server A", { sub: "15.15.15.15", tone: "l7" });
    const sb = server("sb", uv(5, 3), "Web server B", { sub: "9.9.9.9", tone: "l7", labelPos: "front" });
    const net: Entity[] = [...pcs.map((h) => pipe(`k-${h.id}`, h, nat)), pipe("kA", nat, sa), pipe("kB", nat, sb)];
    const picked = pcs.find((h) => h.id === `pc${sel}`)!;
    const target = toB ? sb : sa;
    const dimOthers = (b: Block): Block => (b.id === picked.id ? b : mod(b, { emphasis: "dim" }));
    return [
      {
        title: "IP가 두 개",
        body: "공유기는 집의 게이트웨이이고 IP 주소를 두 개 갖는다. 안쪽은 사설 IP 192.168.0.1, 바깥은 공인 IP 3.3.3.3이다.",
        changed: [["+", "사설 IP · 공인 IP"]],
        focus: ["nat"],
        entities: [...pcs, nat, sa, sb, ...net, tag("t-priv", above(nat, 1.2), "Private 192.168.0.1", "l3"), tag("t-glob", above(nat, 2.2), "Global 3.3.3.3", "l2")],
        tiles: [t("사설 IP", "192.168.0.1", "l3"), t("공인 IP", "3.3.3.3", "l2")],
      },
      {
        title: "출발지가 바뀐다",
        body: `PC .${sel}이 Web server ${toB ? "B" : "A"}에 접속하면, 패킷이 공유기를 지날 때 출발지 IP가 3.3.3.3으로 바뀐다.`,
        key: "바깥 서버는 안쪽 사설 IP를 모른다.",
        changed: [["~", "출발지 192.168.0." + sel + " → 3.3.3.3"]],
        focus: [picked.id, "nat", target.id, "e1", "e2"],
        controls: ["pc", "dst"],
        entities: [
          ...pcs.map(dimOthers),
          nat,
          mod(sa, { emphasis: toB ? "dim" : "normal" }),
          mod(sb, { emphasis: toB ? "normal" : "dim" }),
          ...net,
          wire("e1", picked, nat, "req", `src 192.168.0.${sel}`),
          wire("e2", nat, target, "req", "src 3.3.3.3"),
        ],
        tiles: [t("서버가 본 출발지", "3.3.3.3", "l2"), t("서버가 본 사설 IP", "0개", "res")],
      },
      {
        title: "접속 횟수",
        body: ".10과 .12가 A에, .11이 B에 접속하면 A는 3.3.3.3이 두 번, B는 한 번 접속했다고 판단한다. 접속자를 구분하지 못한다.",
        changed: [["~", "서버마다 공인 IP 하나로 집계"]],
        focus: ["f1", "f2"],
        entities: [
          ...pcs,
          nat,
          sa,
          sb,
          ...net,
          wire("f1", nat, sa, "req", "src 3.3.3.3 (.10, .12)"),
          wire("f2", nat, sb, "req", "src 3.3.3.3 (.11)"),
        ],
        tiles: [t("A가 본 3.3.3.3 접속", "2번", "l2"), t("B가 본 3.3.3.3 접속", "1번", "l2")],
      },
      {
        title: "Inbound 기본 차단",
        body: "안에서 밖으로 나가는 트래픽이 Outbound이고, 밖에서 안으로 들어오는 트래픽이 Inbound다. NAT 환경에서 Inbound는 작동 원리 때문에 결과적으로 차단된다.",
        key: "차단하려고 차단하는 것이 아니다.",
        changed: [["+", "Inbound 차단"]],
        focus: ["g1", "g2"],
        entities: [
          ...pcs,
          nat,
          sa,
          sb,
          ...net,
          wire("g1", nat, sa, "req", "Outbound"),
          wire("g2", sb, nat, "bad", "Inbound: 먼저 들어옴", { fail: true, lane: 1 }),
        ],
        tiles: [t("Outbound", "통과", "res"), t("바깥에서 먼저 온 Inbound", "차단", "bad")],
      },
    ];
  },
};

// =========================================================================== 5절 Cone NAT와 Symmetric NAT, 방화벽 룰
type Pkt = "p1" | "p2" | "p3" | "p4";
const scene5: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "nat",
      label: "NAT 방식",
      options: [
        { value: "cone", label: "Cone NAT" },
        { value: "sym", label: "Symmetric NAT" },
      ],
    },
    {
      kind: "toggle",
      id: "pkt",
      label: "패킷",
      options: [
        { value: "p1", label: "1 외부→웹:80" },
        { value: "p2", label: "2 외부→웹:22" },
        { value: "p3", label: "3 사내 PC→외부:443" },
        { value: "p4", label: "4 응답 외부:443→사내 PC" },
      ],
    },
    {
      kind: "toggle",
      id: "auto",
      label: "NAT처럼 동작 (보충)",
      options: [
        { value: "off", label: "끔" },
        { value: "on", label: "켬" },
      ],
    },
  ],
  defaults: { nat: "sym", pkt: "p1", auto: "off" },
  steps: (p) => {
    const ext = cloud("ext", uv(-9, 0), "외부");
    const fw = box("fw", uv(-2, 0), [1.8, 1.8, 1.4], "l3", "방화벽", { icon: "firewall" });
    const web = server("web", uv(5, -3), "웹 서버", { tone: "l7" });
    const pc = host("pc", uv(5, 3), "사내 PC", { labelPos: "front" });
    const base: Entity[] = [pipe("k1", ext, fw), pipe("k2", fw, web), pipe("k3", fw, pc)];

    const sym = p.nat !== "cone";
    const auto = p.auto === "on";
    const pk = (p.pkt as Pkt) || "p1";
    const rule = (text: string, tone: Tone = "res"): Slot => ({ text, tone });
    const ruleSlots = (hit: number | null, withAuto: boolean): Slot[] => {
      const rs: Slot[] = [rule("1 웹:80"), rule("2 사내발"), ...(withAuto ? [rule("3 자동", "warn")] : []), rule("기본 Drop", "bad")];
      return rs.map((s, i) => (hit === (i === rs.length - 1 ? -1 : i) ? { ...s, text: `▶ ${s.text}` } : s));
    };
    const tbl = (hit: number | null, withAuto: boolean) =>
      shelf("tbl", uv(-3, 6), ruleSlots(hit, withAuto), { label: "룰 (예시)", cell: 1.25 });

    // 패킷별 판정 (룰 두 줄 + 기본 Drop, NAT처럼 동작 켬이면 3번 자동 룰이 이미 생긴 상태)
    const res: Record<Pkt, { src: Block; dst: Block; hit: number; pass: boolean; lbl: string; text: string }> = {
      p1: { src: ext, dst: web, hit: 0, pass: true, lbl: "외부 → 웹:80", text: "1번 룰과 맞아 Bypass된다." },
      p2: { src: ext, dst: web, hit: -1, pass: false, lbl: "외부 → 웹:22", text: "어느 룰과도 맞지 않아 기본 정책 Drop이 적용된다." },
      p3: { src: pc, dst: ext, hit: 1, pass: true, lbl: "사내 PC → 외부:443", text: "2번 룰과 맞아 Bypass된다. 나가는 연결이다." },
      p4: auto
        ? { src: ext, dst: pc, hit: 2, pass: true, lbl: "외부:443 → 사내 PC", text: "3번 자동 룰과 맞아 Bypass된다. 나간 연결의 응답만 들어온다." }
        : { src: ext, dst: pc, hit: -1, pass: false, lbl: "외부:443 → 사내 PC", text: "어느 룰과도 맞지 않아 Drop된다. 응답까지 손으로 열어야 하는 것이 정적 룰의 한계다." },
    };
    const r = res[pk];
    const showAuto = auto || pk === "p4" ? auto : false;

    return [
      {
        title: "Cone와 Symmetric",
        body: sym
          ? "Symmetric NAT는 TCP 세션마다 외부 포트를 지정한다. 강의는 이 방식만 자세히 다루며 다음 수업에서 이어진다."
          : "Cone NAT는 호스트 단위로 외부 포트를 지정한다. 강의에서는 자세히 다루지 않는다.",
        key: "자기 공유기가 어느 방식인지는 공유기의 스펙 문서를 열어 보면 알 수 있다.",
        changed: [["~", sym ? "세션마다 외부 포트" : "호스트 단위 외부 포트"]],
        focus: ["fw", "tbl"],
        controls: ["nat"],
        entities: [
          ext,
          mod(fw, { label: "공유기 (NAT)", sub: sym ? "Symmetric" : "Cone" }),
          pc,
          pipe("k1", ext, fw),
          pipe("k3", fw, pc),
          shelf("tbl", uv(-3, 6), sym ? [{ text: "세션 1", tone: "l4" }, { text: "세션 2", tone: "l4" }] : [{ text: "호스트", tone: "l3" }], {
            label: sym ? "외부 포트 (세션 2개 예시)" : "외부 포트 (호스트 1개 예시)",
            cell: 1.25,
          }),
        ],
        tiles: [t("외부 포트 지정 단위", sym ? "TCP 세션" : "Host", sym ? "l4" : "l3"), t("강의 범위", sym ? "자세히 다룸" : "다루지 않음")],
      },
      {
        title: "방화벽 룰은 정책",
        body: "방화벽 룰은 출발지·목적지의 IP와 포트에 대해 통과(Bypass)시킬지 버릴지(Drop)를 정하는 단순한 정책이다. 보는 데이터가 적어 고속 처리에 유리하다.",
        key: "IPS·NIDS 룰은 페이로드의 패턴까지 본다. 방화벽 룰과 생김새가 다르다.",
        changed: [["+", "룰: S IP+Port · D IP+Port → Bypass/Drop"]],
        focus: ["fw", "tbl"],
        entities: [
          ext,
          mod(fw, { label: "방화벽", sub: "룰 + 기본 Drop" }),
          web,
          pc,
          ...base,
          tbl(null, false),
        ],
        tiles: [t("룰이 보는 것", "S · D의 IP+Port 한 쌍", "l3"), t("동작", "Bypass / Drop", "res"), t("룰 (예시)", "2줄 + 기본")],
      },
      {
        title: "패킷 매칭",
        body: `${r.lbl}: ${r.text}`,
        key: "위에서부터 차례로 맞는 룰을 찾는다(예시).",
        changed: [["~", r.pass ? "Bypass" : "Drop"]],
        focus: ["fw", "tbl", "m1"],
        controls: ["pkt", "auto"],
        entities: [
          ext,
          mod(fw, { label: "방화벽", sub: "룰 + 기본 Drop" }),
          web,
          pc,
          ...base,
          tbl(r.hit, auto),
          wire("m1", r.src, fw, r.pass ? "req" : "bad", r.lbl, { fail: !r.pass }),
          ...(r.pass ? [wire("m2", fw, r.dst, "res", "통과")] : []),
        ],
        tiles: [t("판정", r.pass ? "Bypass" : "Drop", r.pass ? "res" : "bad"), t("자동 생성 룰", showAuto ? "있음" : "없음", showAuto ? "warn" : undefined)],
      },
      {
        title: "Symmetric NAT는 동적 룰",
        body: "Symmetric NAT는 이런 룰을 스스로 동적으로 만들고 갱신한다. Outbound가 지나가면 변환 정보가 곧 응답 허용 룰 한 줄이 된다.",
        key: "Symmetric NAT의 작동 원리를 알면 방화벽 룰을 설정할 수 있다.",
        changed: [["+", "자동 룰 (변환 정보)"]],
        focus: ["fw", "tbl", "s1", "s2"],
        entities: [
          ext,
          mod(fw, { label: "공유기 (NAT)", sub: "룰을 스스로 생성" }),
          pc,
          pipe("k1", ext, fw),
          pipe("k3", fw, pc),
          tbl(2, true),
          wire("s1", pc, fw, "req", "① Outbound 통과 → 룰 기록"),
          wire("s2", ext, fw, "res", "③ 기록과 맞으면 통과", { lane: 1 }),
        ],
        tiles: [t("룰을 만드는 쪽", "NAT 스스로", "warn"), t("기록과 맞지 않는 패킷", "Drop", "bad")],
      },
    ];
  },
};

// =========================================================================== 질의응답
type Xff = "xff" | "forged" | "none";
const sceneQa: SceneDef = {
  badge: "문답",
  controls: [
    {
      kind: "toggle",
      id: "hdr",
      label: "서버가 받은 요청",
      options: [
        { value: "xff", label: "Proxy가 XFF를 붙임" },
        { value: "forged", label: "클라이언트가 XFF를 직접 넣음" },
        { value: "none", label: "XFF 없음" },
      ],
    },
  ],
  defaults: { hdr: "xff" },
  steps: (p) => {
    const h = (p.hdr as Xff) || "xff";
    const know = box("know", uv(-6, 0), [2.0, 2.0, 1.0], "paper", "지식", { sub: "간접 · \"그렇구나\"", labelPos: "front" });
    const exp = box("exp", uv(-6, 5), [2.0, 2.0, 1.0], "l4", "경험", { sub: "직접 · 현업 환경", labelPos: "front" });
    const ask = box("ask", uv(2, 2.5), [2.2, 2.2, 1.6], "l7", "이해 · 질문", { icon: "process" });

    const client = host("cl", uv(-8, 0), "클라이언트");
    const rp = proc("rp", uv(-1, 0), "Reverse Proxy");
    const web = server("w", uv(6, 0), "웹 서버", { tone: "l7" });
    const proxied = h !== "forged";

    const vm = box("vm", uv(-8, 0), [2.0, 2.0, 1.0], "l3", "가상 머신", { sub: "10 대역" });
    const wifi = box("wifi", uv(0, 0), [2.0, 2.0, 1.0], "l3", "와이파이", { sub: "172 대역" });
    const wired = box("wired", uv(8, 0), [2.0, 2.0, 1.0], "l3", "유선", { sub: "192.168 대역" });

    return [
      {
        title: "질문이 안 생길 때",
        body: "질문을 하려면 시간이 필요하다. 지식은 간접적이라 \"그렇구나\" 하고 아는 데 그친다.",
        changed: [["+", "지식 (간접)"]],
        focus: ["know"],
        entities: [know],
        tiles: [t("지식", "간접적", "l3"), t("질문", "아직 없음")],
      },
      {
        title: "경험과 만나면",
        body: "지식이 경험과 결합하는 순간 이해가 생기고 체화된다. 현업에서 이론을 특수한 환경에 맞춰 보다가 설명이 안 되는 곳에서 의문이 생긴다.",
        key: "직접 경험하는 것 외에는 답이 없다.",
        changed: [["+", "경험"], ["+", "이해 · 질문"]],
        focus: ["exp", "ask", "q1", "q2"],
        entities: [know, exp, ask, wire("q1", know, ask, "req", "지식"), wire("q2", exp, ask, "res", "경험", { lane: 1 })],
        tiles: [t("지식 + 경험", "이해 · 체화", "res"), t("질문", "자연히 늘어남", "l7")],
      },
      {
        title: "XFF로 Proxy 확인",
        body:
          h === "xff"
            ? "서버에서 HTTP 요청 헤더에 XFF(X-Forwarded-For)가 있는지 본다. 있으면 Reverse Proxy를 거쳤을 가능성이 높다."
            : h === "forged"
              ? "클라이언트가 XFF를 직접 넣어 보낼 수 있다. 그래서 XFF가 있어도 Proxy를 거쳤다고 단정할 수 없다."
              : "Proxy가 XFF 대신 다른 헤더를 쓰거나 아무것도 붙이지 않을 수 있다. 헤더가 없어도 Proxy가 없다고 단정할 수 없다.",
        key: "더 확실한 방법은 망 구성도를 확인하는 것이다.",
        changed: [["~", h === "xff" ? "XFF 있음" : h === "forged" ? "XFF 조작 가능" : "XFF 없음"]],
        focus: ["w", "c1"],
        controls: ["hdr"],
        entities: [
          client,
          ...(proxied ? [rp, pipe("pp1", client, rp), pipe("pp2", rp, web)] : [pipe("pp0", client, web)]),
          web,
          tag("xt", above(web, 1.2), h === "none" ? "XFF 없음" : "XFF 있음", h === "xff" ? "res" : h === "forged" ? "bad" : "warn"),
          ...(proxied ? [wire("c1", client, rp, "req", "요청"), wire("c2", rp, web, "req", h === "none" ? "헤더 없이 전달" : "XFF에 원래 IP")] : [wire("c1", client, web, "bad", "XFF를 직접 넣음")]),
        ],
        tiles: [
          t("서버가 본 XFF", h === "none" ? "없음" : "있음", h === "none" ? undefined : "l7"),
          t("Proxy 경유", h === "xff" ? "가능성 높음" : "단정 불가", h === "xff" ? "res" : "warn"),
        ],
      },
      {
        title: "사설 IP 대역",
        body: "가상 머신은 10 대역, 와이파이는 172 대역, 유선은 192 대역이라는 말은 맞다. 셋 다 사설 IP 주소 대역이다.",
        key: "어느 대역을 어디에 쓸지는 망을 설계한 사람의 의도다. 전체 망 구성도를 보는 눈이 필요하다.",
        changed: [["+", "사설 대역 3개"]],
        focus: ["vm", "wifi", "wired"],
        entities: [
          vm,
          wifi,
          wired,
          tag("n1", above(vm, 1.2), "10.0.0.0/8", "l3"),
          tag("n2", above(wifi, 1.2), "172.16.0.0/12 (172.16~172.31)", "l3"),
          tag("n3", above(wired, 1.2), "192.168.0.0/16", "l3"),
        ],
        tiles: [t("사설 IP 대역", "3개", "l3"), t("내부 공인 IP", "줄 이유 없음")],
      },
    ];
  },
};

export const natLb: LessonScenes = {
  complete: true,
  sections: {
    "1": scene1,
    "2": scene2,
    "3": scene3,
    "4": scene4,
    "5": scene5,
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => {
      const nat = router("nat", uv(0, 0), "공유기 (NAT)");
      const h = host("h", uv(-8, 0), "호스트");
      const net = cloud("net", uv(8, 0), "인터넷");
      return [
        {
          title: "공유기",
          body: "공유기는 헤더의 IP와 포트를 바꿔 공인 IP 하나로 여러 호스트가 인터넷을 쓰게 한다.",
          entities: [h, nat, net, pipe("p1", h, nat), pipe("p2", nat, net)],
          tiles: [t("방식", "NAPT")],
        },
      ];
    },
  },
};
