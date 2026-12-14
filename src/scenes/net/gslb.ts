// 29강 부하분산과 GSLB — 절마다 장면, 장면마다 단계.
// 절마다 세계를 따로 고정한다(1 채팅 서버 · 2 L4 로드 밸런서 · 3 이중화 LB · 4 ISP 다중화 · 5 NLB+ALB · 6 GSLB · 7 Amplify).
// tone: l3 라우터·DB, l4 NLB·L4 분산, l7 ALB·서버·프로세스, req 요청, res 응답, bad 장애, warn 주의.
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, box, cloud, db, host, pipe, router, server, shelf, tag, uv, wire, type Opt } from "../kit";

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });
const num = (v: string | number | undefined, d: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

// =========================================================================== 1절 부하의 기준과 단일 서버 한계
const nlb1 = (): Block => box("nlb", uv(-5, 0), [1.8, 1.8, 1.4], "l4", "NLB", { icon: "lb", sub: "Inline · L4" });
const alb1 = (): Block => box("alb", uv(5, 0), [1.8, 1.8, 1.4], "l7", "ALB", { icon: "lb", sub: "Proxy · L7" });
const snd = (): Block => host("snd", uv(-9, 0), "발신자 1명", { labelPos: "front" });
const chat = (o: Opt = {}): Block => server("srv", uv(-2, 0), "채팅 서버 1대", { tone: "l7", ...o });

const scene1: SceneDef = {
  badge: "개념",
  controls: [{ kind: "range", id: "n", label: "채널 인원 (예시)", min: 100, max: 3000, step: 100, unit: "명" }],
  defaults: { n: 500 },
  steps: (p) => {
    const n = num(p.n, 500);
    const rcv = (m: number) =>
      shelf("rcv", uv(4, 0), [{ text: "#1", tone: "res" }, { text: "#2", tone: "res" }, { text: "…", tone: "res" }, { text: `#${m - 1}`, tone: "res" }], { label: "수신자 (나머지 전원)" });
    const fan = (m: number): Entity[] => [snd(), rcv(m)];
    const s2 = chat({ meter: { value: 500, max: 3000, label: "채널 인원 (예시)", tone: "l7" } });
    const s3 = chat({ meter: { value: n, max: 3000, label: "채널 인원 (예시)", tone: n > 300 ? "warn" : "l7" }, emphasis: n >= 2000 ? "alert" : "normal" });
    return [
      {
        title: "부하의 두 기준",
        body: "부하를 패킷으로 보면 Inline 구조의 L4 부하분산(NLB)이고, 애플리케이션 요청으로 보면 Proxy 구조의 L7 부하분산(ALB)이다.",
        key: "부하를 무엇으로 보느냐에 따라 부하분산의 계층과 구조가 정해진다.",
        changed: [["+", "NLB · ALB"]],
        focus: ["nlb", "alb"],
        entities: [nlb1(), alb1(), tag("t-n", above(nlb1(), 1.0), "패킷 기준", "l4"), tag("t-a", above(alb1(), 1.0), "요청 기준", "l7")],
        tiles: [t("부하 기준", "패킷 / 요청"), t("구조", "Inline / Proxy")],
      },
      {
        title: "한 명이 보내면",
        body: "500명이 있는 채널에서 1명이 글을 쓰면 보낸 사람은 1번만 전송한다. 서버는 나머지 499명에게 모두 뿌려야 한다.",
        changed: [["+", "1 → 499 팬아웃"]],
        focus: ["srv", "f1", "f2"],
        entities: [...fan(500), s2, wire("f1", snd(), s2, "req", "×1"), wire("f2", s2, rcv(500), "res", "×499")],
        tiles: [t("발신 전송", "1번"), t("서버 전송 (예시)", "499번", "warn")],
      },
      {
        title: "인원을 늘려 보기",
        body: "채널 인원이 늘수록 서버가 한 번의 메시지로 뿌려야 할 전송 수가 함께 커진다. 일반 채팅방이 인원을 300명 안팎으로 제한하는 이유다.",
        key: "동시 접속자 수와 채널당 최대 인원이 겹치면 단일 서버로는 버틸 수 없다.",
        changed: [["~", `서버 전송 ${n - 1}번 (예시)`]],
        focus: ["srv", "f2"],
        controls: ["n"],
        entities: [...fan(n), s3, wire("f1", snd(), s3, "req", "×1"), wire("f2", s3, rcv(n), "res", `×${n - 1}`)],
        tiles: [t("발신 전송", "1번"), t("서버 전송 (예시)", `${n - 1}번`, n > 300 ? "warn" : "res")],
      },
    ];
  },
};

// =========================================================================== 2절 L4 부하분산과 Scale-out
const c1 = (o: Opt = {}): Block => host("c1", uv(-10, -4), "클라이언트 1", { sub: "3.3.3.3", labelPos: "front", ...o });
const c2 = (o: Opt = {}): Block => host("c2", uv(-10, 4), "클라이언트 2", { sub: "4.4.4.4", labelPos: "front", ...o });
const lb2 = (o: Opt = {}): Block => box("lb", uv(-2, 0), [1.8, 1.8, 1.6], "l4", "L4 로드 밸런서", { icon: "lb", sub: "VIP 15.15.15.15", ...o });
const sv = (i: number, ip: string, o: Opt = {}): Block => server(`s${i}`, uv(7, -5 + (i - 1) * 5), `서버 #${i}`, { tone: "l7", sub: ip, ...o });

const scene2: SceneDef = {
  badge: "과정",
  controls: [{ kind: "range", id: "cnt", label: "서버 대수 (예시)", min: 3, max: 100, step: 1, unit: "대" }],
  defaults: { cnt: 100 },
  steps: (p) => {
    const cnt = num(p.cnt, 100);
    const servers = (dimAll = false, hit = 0): Block[] => [
      sv(1, "192.168.0.10", { emphasis: dimAll || (hit && hit !== 1) ? "dim" : "normal" }),
      sv(2, "192.168.0.11", { emphasis: dimAll || (hit && hit !== 2) ? "dim" : "normal" }),
      sv(3, "192.168.0.12", { emphasis: dimAll || hit ? "dim" : "normal" }),
    ];
    return [
      {
        title: "대표 주소 하나",
        body: "바깥에는 대표 주소 15.15.15.15 하나만 보인다. 접속하는 사용자는 모두 서버 한 대와 통신한다고 생각한다.",
        changed: [["+", "VIP 15.15.15.15"]],
        focus: ["lb", "in1"],
        entities: [c1(), lb2(), ...servers(true), pipe("p1", lb2(), sv(1, "")), pipe("p2", lb2(), sv(2, "")), pipe("p3", lb2(), sv(3, "")), wire("in1", c1(), lb2(), "req", "dst 15.15.15.15")],
        tiles: [t("사용자가 아는 주소", "15.15.15.15", "l4"), t("뒤쪽 서버 수", "숨김")],
      },
      {
        title: "첫 연결 변환",
        body: "3.3.3.3이 들어오면 로드 밸런서가 목적지를 사설 서버 #1(192.168.0.10)로 바꿔 넘긴다. 응답은 다시 15.15.15.15가 보낸 것처럼 바꿔 돌려보낸다.",
        key: "NAT를 서버 쪽에 거꾸로 적용한 구조다.",
        changed: [["+", "dst → 192.168.0.10"]],
        focus: ["lb", "s1", "to1"],
        entities: [c1(), lb2(), ...servers(false, 1), pipe("p1", lb2(), sv(1, "")), pipe("p2", lb2(), sv(2, "")), pipe("p3", lb2(), sv(3, "")), pipe("in1", c1(), lb2()), wire("to1", lb2(), sv(1, ""), "req", "dst .0.10")],
        tiles: [t("사용자가 아는 주소", "15.15.15.15", "l4"), t("매핑된 서버", "#1")],
      },
      {
        title: "라운드 로빈",
        body: "이어서 4.4.4.4가 같은 15.15.15.15로 접속하면 이번에는 서버 #2(192.168.0.11)로 매핑한다. 순서대로 한 대씩 돌아가며 배분하는 기본 규칙이 라운드 로빈이다.",
        changed: [["+", "dst → 192.168.0.11"]],
        focus: ["lb", "s2", "to2"],
        entities: [c1({ emphasis: "dim" }), c2(), lb2(), ...servers(false, 2), pipe("p1", lb2(), sv(1, "")), pipe("p2", lb2(), sv(2, "")), pipe("p3", lb2(), sv(3, "")), pipe("in1", c1(), lb2()), pipe("in2", c2(), lb2()), wire("to2", lb2(), sv(2, ""), "req", "dst .0.11")],
        tiles: [t("사용자가 아는 주소", "15.15.15.15", "l4"), t("매핑된 서버", "#2")],
      },
      {
        title: "Scale-out",
        body: "외부 주소를 건드리지 않고 뒤쪽 서버 대수만 늘려 용량을 키운다. 서버 1대가 1만 명을 감당한다면(예시) 대수만큼 곱해진다.",
        key: "서버 대수를 수평으로 늘려 용량을 키우는 방식이 Scale-out이다.",
        changed: [["~", `서버 ${cnt}대 (예시)`]],
        focus: ["lb", "more"],
        controls: ["cnt"],
        entities: [lb2(), ...servers(false), pipe("p1", lb2(), sv(1, "")), pipe("p2", lb2(), sv(2, "")), pipe("p3", lb2(), sv(3, "")), tag("more", above(sv(2, ""), 1.1), `… #${cnt} (.250까지)`, "l7")],
        tiles: [t("서버 1대 용량 (예시)", "1만 명"), t("서버 대수 (예시)", `${cnt}대`), t("총 수용 (예시)", `${cnt}만 명`, "res")],
      },
    ];
  },
};

// =========================================================================== 3절 LB 이중화·Health check
const net3 = (): Block => cloud("net", uv(-11, 0), "인터넷");
const lbA = (o: Opt = {}): Block => box("lb1", uv(-4, -3), [1.8, 1.8, 1.6], "l4", "LB #1", { icon: "lb", sub: "Active", ...o });
const lbB = (o: Opt = {}): Block => box("lb2", uv(-4, 3), [1.8, 1.8, 1.6], "l4", "LB #2", { icon: "lb", sub: "Standby", labelPos: "front", ...o });
const sv3 = (i: number, o: Opt = {}): Block => server(`h${i}`, uv(6, -6 + (i - 1) * 6), `서버 #${i}`, { tone: "l7", sub: `192.168.0.${9 + i}`, labelPos: i === 3 ? "front" : "top", ...o });
const sv4 = (o: Opt = {}): Block => server("h4", uv(6, 12), "새 서버", { tone: "l7", labelPos: "front", ...o });

const scene3: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "toggle", id: "lbfail", label: "Active LB", options: [{ value: "ok", label: "정상" }, { value: "down", label: "장애" }] },
    { kind: "toggle", id: "s3", label: "서버 #3", options: [{ value: "ok", label: "정상" }, { value: "down", label: "응답 없음" }] },
  ],
  defaults: { lbfail: "down", s3: "down" },
  steps: (p) => {
    const lbDown = p.lbfail !== "ok";
    const s3Down = p.s3 !== "ok";
    const servers = (s3: Opt = {}): Block[] => [sv3(1), sv3(2), sv3(3, s3)];
    const pairPipes = (): Entity[] => [pipe("lk", lbA(), lbB(), { style: "dashed" })];
    return [
      {
        title: "LB 이중화",
        body: "뒤 서버가 멀쩡해도 로드 밸런서 1대가 죽으면 서비스가 끊긴다. 그래서 LB #1(Active)과 LB #2(Standby)를 나란히 두고 세션 정보를 공유하며 같은 Virtual MAC을 쓴다.",
        key: "로드 밸런서 자신도 Active-Standby로 이중화한다.",
        changed: [["+", "LB #1 Active · LB #2 Standby"]],
        focus: ["lb1", "lb2", "lk"],
        entities: [net3(), lbA(), lbB(), ...servers(), ...pairPipes(), tag("t-vm", above(lbB(), 1.0), "Virtual MAC 공유", "l4"), wire("in", net3(), lbA(), "req", "트래픽")],
        tiles: [t("Active LB", "#1", "res"), t("분배 대상 서버", "3대")],
      },
      {
        title: "Failover",
        body: lbDown
          ? "Active가 멈추면 Standby가 역할을 즉시 넘겨받는다(Failover). 세션은 공유되어 있어 일부 세션을 빼고는 끊김 없이 이어진다."
          : "평소에는 Active LB #1이 트래픽을 처리하고, Standby는 상태를 동기화하며 기다린다.",
        changed: [["~", lbDown ? "Active: #1 → #2" : "Active: #1"]],
        focus: lbDown ? ["lb2", "in"] : ["lb1", "in"],
        controls: ["lbfail"],
        entities: [
          net3(),
          lbA({ emphasis: lbDown ? "down" : "normal" }),
          lbB({ sub: lbDown ? "Active" : "Standby", emphasis: lbDown ? "alert" : "normal" }),
          ...servers(),
          ...pairPipes(),
          wire("in", net3(), lbDown ? lbB() : lbA(), "req", lbDown ? "트래픽 → #2" : "트래픽"),
        ],
        tiles: [t("Active LB", lbDown ? "#2" : "#1", lbDown ? "warn" : "res"), t("분배 대상 서버", "3대")],
      },
      {
        title: "Health check",
        body: s3Down
          ? "로드 밸런서가 서버에 주기적으로 Health check를 보낸다. 응답이 없는 서버 #3은 분배 대상에서 빼고 나머지 서버로 버틴다."
          : "로드 밸런서가 서버에 주기적으로 Health check를 보내고 모두 응답하면 3대 모두에 분배한다.",
        key: "응답 없는 서버는 즉시 분배 대상에서 뺀다.",
        changed: [["~", s3Down ? "서버 #3 제외" : "서버 3대 모두 정상"]],
        focus: ["lb1", "hc3"],
        controls: ["s3"],
        entities: [
          net3(),
          lbA(),
          lbB(),
          ...servers(s3Down ? { emphasis: "down" } : {}),
          ...pairPipes(),
          wire("hc1", lbA(), sv3(1), "req", "Health check?"),
          wire("hc2", lbA(), sv3(2), "req"),
          wire("hc3", lbA(), sv3(3), s3Down ? "bad" : "req", s3Down ? "응답 없음" : undefined, { fail: s3Down }),
        ],
        tiles: [t("Active LB", "#1", "res"), t("분배 대상 서버", s3Down ? "2대" : "3대", s3Down ? "warn" : "res")],
      },
      {
        title: "부분 교체",
        body: "나머지 서버가 잠시 나눠 맡는 동안 새 서버를 추가해 교체한다. 서버 한 대의 고장이 전체 장애로 번지지 않고 부분 장애로 끝난다.",
        key: "Scale-out 구조의 장점은 부분 장애와 부분 교체(고가용성)다.",
        changed: [["+", "새 서버 추가"]],
        focus: ["h4", "nw"],
        entities: [net3(), lbA(), lbB(), sv3(1), sv3(2), sv3(3, { emphasis: "down" }), sv4(), ...pairPipes(), wire("nw", lbA(), sv4(), "res", "새 서버로 분배")],
        tiles: [t("Active LB", "#1", "res"), t("분배 대상 서버", "3대", "res"), t("서비스 중단", "없음", "res")],
      },
    ];
  },
};

// =========================================================================== 4절 통신사 망 장애와 ISP 다중화
const uA = (o: Opt = {}): Block => host("uA", uv(-13, -6), "사용자 A", { sub: "KT 가입자", labelPos: "front", ...o });
const uB = (o: Opt = {}): Block => host("uB", uv(-13, 6), "사용자 B", { sub: "U+ 가입자", labelPos: "front", ...o });
const dns4 = (o: Opt = {}): Block => server("dns", uv(-10, 0), "DNS", { tone: "l7", sub: "GSLB 개입", labelPos: "front", ...o });
const r1 = (o: Opt = {}): Block => router("r1", uv(-1, -5), "라우터 R1", { sub: "KT 망", ...o });
const r2 = (o: Opt = {}): Block => router("r2", uv(-1, 5), "라우터 R2", { sub: "LG U+ 망", labelPos: "front", ...o });
const srv4 = (o: Opt = {}): Block => server("srv", uv(7, 0), "중요 서비스 서버", { tone: "l7", sub: "KT 4.4.4.4 · U+ 3.3.3.3", ...o });

const scene4: SceneDef = {
  badge: "과정",
  controls: [{ kind: "toggle", id: "kt", label: "KT 회선", options: [{ value: "ok", label: "정상" }, { value: "down", label: "장애" }] }],
  defaults: { kt: "down" },
  steps: (p) => {
    const ktDown = p.kt !== "ok";
    const base = (o: { r1?: Opt } = {}): Entity[] => [r1(o.r1), r2(), srv4(), pipe("k1", r1(), srv4()), pipe("k2", r2(), srv4())];
    return [
      {
        title: "회선과 IP 이중화",
        body: "라우터와 회선을 둘 두고 하나는 KT 망에, 하나는 LG U+ 망에 연결한다. 서버는 한 대로 두고 통신사마다 받은 IP를 한 호스트에 함께 부여한다(예시 주소).",
        key: "한 호스트에는 IP 주소를 N개 부여할 수 있다.",
        changed: [["+", "라우터 2개 · IP 2개"]],
        focus: ["r1", "r2", "srv"],
        entities: [...base(), tag("t-kt", above(r1(), 1.0), "KT 회선", "l3"), tag("t-u", above(r2(), 1.0), "U+ 회선", "l3")],
        tiles: [t("회선", "2개"), t("서버 IP (예시)", "2개")],
      },
      {
        title: "DNS가 망별 응답",
        body: "사용자는 IP가 아니라 도메인(예: a.com)으로 접속하므로 먼저 DNS에 묻는다. DNS는 KT 사용자에게 KT 쪽 IP를, U+ 사용자에게 U+ 쪽 IP를 알려 준다.",
        changed: [["+", "망별 DNS 응답"]],
        focus: ["dns", "qA", "aA", "aB"],
        entities: [uA(), uB(), dns4(), ...base(), wire("qA", uA(), dns4(), "req", "a.com?", { lane: -1 }), wire("aA", dns4(), uA(), "res", "→ 4.4.4.4", { lane: 1 }), wire("aB", dns4(), uB(), "res", "→ 3.3.3.3")],
        tiles: [t("A가 받은 IP (예시)", "4.4.4.4", "res"), t("A의 접속 경로", "KT 망")],
      },
      {
        title: "회선 장애 우회",
        body: ktDown
          ? "KT 회선이 끊기면 DNS가 KT IP를 버리고 살아 있는 U+ IP로 안내한다. 캐시된 DNS TTL 동안은 전환이 늦을 수 있다."
          : "KT 회선이 정상이면 사용자 A는 평소처럼 KT 쪽 IP로 접속한다.",
        key: "대규모 부하분산은 L4 스위치만으로 끝나지 않고 DNS가 함께 개입한다.",
        changed: [["~", ktDown ? "A의 IP: 4.4.4.4 → 3.3.3.3" : "A의 IP: 4.4.4.4"]],
        focus: ["dns", "aA", "acc"],
        controls: ["kt"],
        entities: [
          uA(),
          dns4(),
          ...base({ r1: { emphasis: ktDown ? "down" : "normal" } }),
          wire("aA", dns4(), uA(), "res", ktDown ? "→ 3.3.3.3" : "→ 4.4.4.4", { lane: 1 }),
          wire("acc", uA(), ktDown ? r2() : r1(), "req", ktDown ? "U+ 망 경유" : "KT 망 경유"),
          wire("rs", ktDown ? r2() : r1(), srv4(), "req"),
        ],
        tiles: [t("A가 받은 IP (예시)", ktDown ? "3.3.3.3" : "4.4.4.4", ktDown ? "warn" : "res"), t("A의 접속 경로", ktDown ? "U+ 망" : "KT 망", ktDown ? "warn" : "res")],
      },
    ];
  },
};

// =========================================================================== 5절 ALB 무정지와 NLB + ALB
const net5 = (): Block => cloud("net", uv(-12, 0), "인터넷");
const nlb5 = (o: Opt = {}): Block => box("nlb", uv(-6, 0), [1.8, 1.8, 1.6], "l4", "NLB", { icon: "lb", sub: "공인 IP 5.5.5.5 (예시)", ...o });
const alb = (id: string, v: number, label: string, o: Opt = {}): Block => box(id, uv(0, v), [1.8, 1.8, 1.6], "l7", label, { icon: "lb", ...o });
const api = (i: number, o: Opt = {}): Block => server(`a${i}`, uv(7, -5 + (i - 1) * 5), `API 서버 #${i}`, { tone: "l7", labelPos: i === 3 ? "front" : "top", ...o });

const scene5: SceneDef = {
  badge: "과정",
  controls: [
    { kind: "toggle", id: "a2", label: "API 서버 #2", options: [{ value: "ok", label: "정상" }, { value: "reboot", label: "재부팅·교체" }] },
    { kind: "range", id: "sets", label: "ALB 세트 수 (예시)", min: 1, max: 3, step: 1, unit: "세트" },
  ],
  defaults: { a2: "reboot", sets: 3 },
  steps: (p) => {
    const rb = p.a2 !== "ok";
    const sets = Math.max(1, Math.min(3, num(p.sets, 3)));
    const albMid = (o: Opt = {}): Block => alb("alb2", 0, "ALB", { sub: "Reverse Proxy", ...o });
    const albSet = (id: string, v: number, label: string): Block => alb(id, v, label, { sub: "백엔드 서버 1·2·3" });
    const nodes3: Block[] = [albMid({ sub: "백엔드 서버 1·2·3" })];
    if (sets >= 2) nodes3.unshift(albSet("alb1", -6, "ALB #1"));
    if (sets >= 3) nodes3.push(albSet("alb3", 6, "ALB #3"));
    return [
      {
        title: "ALB 뒤 서버",
        body: "ALB는 L7에서 동작하는 Reverse Proxy다. 같은 백엔드 코드를 올린 API 서버 여러 대를 뒤에 붙이고 Health check를 켜 둔다.",
        changed: [["+", "ALB · API 서버 3대"]],
        focus: ["alb2", "w1", "w2", "w3"],
        entities: [net5(), albMid(), api(1), api(2), api(3), pipe("u", net5(), albMid()), wire("w1", albMid(), api(1), "req", "요청"), wire("w2", albMid(), api(2), "req"), wire("w3", albMid(), api(3), "req")],
        tiles: [t("백엔드 서버", "3대"), t("서비스", "정상", "res")],
      },
      {
        title: "무정지 교체",
        body: rb
          ? "2번 서버가 다운되거나 패치로 내려가면 ALB가 1번과 3번으로만 요청을 돌린다. 그사이 2번을 재부팅하거나 새 인스턴스로 갈아 끼운다."
          : "모든 서버가 정상이면 ALB가 세 서버로 요청을 나눈다.",
        key: "서비스를 세우지 않고 운영 중에 장애·배포에 대응하는 것이 무정지 시스템이다.",
        changed: [["~", rb ? "서버 #2 제외 · 서비스 유지" : "서버 3대 모두 정상"]],
        focus: ["alb2", "a2"],
        controls: ["a2"],
        entities: [
          net5(),
          albMid(),
          api(1),
          api(2, { emphasis: rb ? "down" : "normal" }),
          api(3),
          pipe("u", net5(), albMid()),
          wire("w1", albMid(), api(1), "req", "요청"),
          ...(rb ? [] : [wire("w2", albMid(), api(2), "req")]),
          wire("w3", albMid(), api(3), "req"),
        ],
        tiles: [t("백엔드 서버", rb ? "2대 분배" : "3대 분배", rb ? "warn" : "res"), t("서비스", "중단 없음", "res")],
      },
      {
        title: "NLB + ALB 2단",
        body: "ALB 덩어리 하나가 유효 사용자 10만 명을 감당한다고 가정한다(예시). 이 덩어리를 나란히 두고 맨 앞에 L4 NLB 한 대를 세워 TCP 수준에서 ALB들로 나눈다.",
        key: "바깥에 보이는 공인 IP는 NLB의 하나뿐이다.",
        changed: [["~", `ALB ${sets}세트 (예시)`]],
        focus: ["nlb", "f2"],
        controls: ["sets"],
        entities: [
          net5(),
          nlb5(),
          ...nodes3,
          pipe("u", net5(), nlb5()),
          ...(sets >= 2 ? [wire("f1", nlb5(), nodes3[0], "req")] : []),
          wire("f2", nlb5(), albMid({ sub: "백엔드 서버 1·2·3" }), "req", "TCP 분산"),
          ...(sets >= 3 ? [wire("f3", nlb5(), nodes3[nodes3.length - 1], "req")] : []),
        ],
        tiles: [t("공인 IP", "1개", "l4"), t("ALB 1세트 (예시)", "10만 명"), t("총 수용 (예시)", `${sets * 10}만 명`, "res")],
      },
    ];
  },
};

// =========================================================================== 6절 GSLB와 CDN 동기화
const LOCS = [
  { name: "한국 ISP#1", ip: "3.3.3.100", order: [0, 1, 2] },
  { name: "한국 ISP#2", ip: "4.4.4.100", order: [1, 0, 2] },
  { name: "미국 ISP#3", ip: "5.5.5.100", order: [2, 0, 1] },
];
const SRVS = [
  { id: "a", title: "서버 #1 (한국 A)", cname: "a.www.abc.com", ip: "3.3.3.3" },
  { id: "b", title: "서버 #2 (한국 B)", cname: "b.www.abc.com", ip: "4.4.4.4" },
  { id: "c", title: "서버 #3 (미국 C)", cname: "c.www.abc.com", ip: "5.5.5.5" },
];
const g = (i: number, o: Opt = {}): Block =>
  server(`g${i}`, uv(6, -6 + i * 6), SRVS[i].title, { tone: "l7", sub: SRVS[i].ip, labelPos: i === 2 ? "front" : "top", ...o });
const client6 = (loc: number, o: Opt = {}): Block => host("cli", uv(-10, 0), "사용자", { sub: `${LOCS[loc].name} ${LOCS[loc].ip}`, labelPos: "front", ...o });
const dns6 = (o: Opt = {}): Block => server("dns", uv(-4, 6), "GSLB DNS", { tone: "l7", labelPos: "front", ...o });
const cdn6 = (): Block => cloud("cdn", uv(14, 0), "CDN", { sub: "동일 내용 동기화" });

const scene6: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "toggle", id: "loc", label: "클라이언트 위치", options: LOCS.map((l, i) => ({ value: String(i), label: l.name })) },
    {
      kind: "toggle",
      id: "near",
      label: "가장 가까운 서버 상태",
      options: [{ value: "ok", label: "정상" }, { value: "busy", label: "과부하" }, { value: "down", label: "장애" }],
    },
  ],
  defaults: { loc: "0", near: "ok" },
  steps: (p) => {
    const loc = Math.max(0, Math.min(2, num(p.loc, 0)));
    const near = (p.near as "ok" | "busy" | "down") || "ok";
    const order = LOCS[loc].order;
    const first = order[0];
    const pick = near === "ok" ? first : order[1];
    const ps = SRVS[pick];
    const all = (hit: number | null, st: Opt = {}): Block[] =>
      [0, 1, 2].map((i) => g(i, hit === null ? {} : i === hit ? { emphasis: "normal" } : i === first ? st : { emphasis: "dim" }));
    const all4 = (): Block[] =>
      [0, 1, 2].map((i) =>
        g(i, i === first && near === "down" ? { emphasis: "down" } : i === first && near === "busy" ? { emphasis: "alert" } : i === pick ? { emphasis: "normal" } : { emphasis: "dim" }),
      );
    return [
      {
        title: "DNS가 첫 관문",
        body: "글로벌 단계에서는 DNS가 첫 관문에서 트래픽을 가른다. 사용자가 www.abc.com을 물으면 DNS는 고정 IP 하나가 아니라 CNAME 별칭을 돌려준다.",
        changed: [["+", "DNS 질의 · CNAME 응답"]],
        focus: ["dns", "q", "r"],
        controls: ["loc"],
        entities: [client6(loc), dns6(), ...[0, 1, 2].map((i) => g(i, { emphasis: "dim" })), wire("q", client6(loc), dns6(), "req", "www.abc.com?", { lane: -1 }), wire("r", dns6(), client6(loc), "res", `CNAME ${SRVS[first].cname}`, { lane: 1 })],
        tiles: [t("응답 CNAME", SRVS[first].cname, "l7"), t("접속 서버 (IP)", "—")],
      },
      {
        title: "CNAME 분기",
        body: `${LOCS[loc].name} 사용자는 가까운 ${SRVS[first].title}의 별칭 ${SRVS[first].cname}을 받고 실제 IP ${SRVS[first].ip}로 접속한다. 지역이나 통신망마다 다른 서버로 안내된다.`,
        key: "사용자는 같은 도메인에 접속하지만 실제로는 근처 서버가 응답한다.",
        changed: [["~", `${LOCS[loc].name} → ${SRVS[first].title}`]],
        focus: ["cli", `g${first}`, "go"],
        controls: ["loc"],
        entities: [client6(loc), dns6({ emphasis: "dim" }), ...all(first), wire("go", client6(loc), g(first), "req", `접속 ${SRVS[first].ip}`)],
        tiles: [t("응답 CNAME", SRVS[first].cname, "l7"), t("접속 서버 (IP)", SRVS[first].ip, "res")],
      },
      {
        title: "CDN 동기화",
        body: "세 서버의 콘텐츠를 CDN이 똑같이 배송·동기화한다. 개발자가 GitHub에 코드를 올리면 Webhook이 Vercel이나 Amplify를 호출하고, 이 플랫폼이 CDN 엣지 서버에 배포한다.",
        key: "프론트엔드는 CDN 결합이 사실상 필수이고 백엔드는 선택이다.",
        changed: [["+", "CDN → 서버 3곳 동기화"]],
        focus: ["cdn", "d0", "d1", "d2"],
        entities: [cdn6(), g(0), g(1), g(2), tag("t-hook", above(cdn6(), 1.0), "GitHub Hook → Vercel · Amplify", "l7"), wire("d0", cdn6(), g(0), "res", "동일 내용"), wire("d1", cdn6(), g(1), "res"), wire("d2", cdn6(), g(2), "res")],
        tiles: [t("응답 CNAME", "—"), t("서버 콘텐츠", "동일", "res")],
      },
      {
        title: "판단 기준 3가지",
        body:
          near === "ok"
            ? "GSLB는 위치, 부하 상태, Health check 생존 여부를 함께 본다. 가장 가까운 서버가 정상이면 그 서버로 안내한다."
            : near === "busy"
              ? `가장 가까운 ${SRVS[first].title}이 과부하라면 GSLB는 다음으로 가까운 ${ps.title}로 안내한다.`
              : `가장 가까운 ${SRVS[first].title}이 Health check에 실패하면 GSLB는 응답 대상에서 빼고 ${ps.title}로 안내한다.`,
        key: "GSLB는 위치·부하·Health check를 함께 보고 DNS로 응답한다.",
        changed: [["~", `안내: ${ps.title}`]],
        focus: [`g${pick}`, "r", "go"],
        controls: ["loc", "near"],
        entities: [
          client6(loc),
          dns6(),
          ...all4(),
          wire("r", dns6(), client6(loc), "res", `CNAME ${ps.cname}`, { lane: 1 }),
          wire("go", client6(loc), g(pick), "req", `접속 ${ps.ip}`),
        ],
        tiles: [t("응답 CNAME", ps.cname, "l7"), t("접속 서버 (IP)", ps.ip, near === "ok" ? "res" : "warn")],
      },
    ];
  },
};

// =========================================================================== 7절 AWS Amplify
const usr7 = (): Block => host("usr", uv(-11, 0), "사용자", { labelPos: "front" });
const cf7 = (): Block => box("cf", uv(-4, -4), [1.8, 1.8, 1.4], "l7", "CloudFront", { icon: "lb", sub: "CDN" });
const s37 = (): Block => db("s3", uv(3, -4), "S3", { tone: "l3", sub: "정적 호스팅" });
const be7 = (o: Opt = {}): Block => server("be", uv(-4, 4), "서버리스 백엔드", { tone: "l7", sub: "Node.js 런타임", labelPos: "front", ...o });
const st7 = (o: Opt = {}): Block => db("st", uv(3, 4), "DynamoDB", { tone: "l3", sub: "NoSQL", labelPos: "front", ...o });

const scene7: SceneDef = {
  badge: "개념",
  controls: [{ kind: "toggle", id: "be", label: "백엔드", options: [{ value: "amp", label: "Amplify 백엔드" }, { value: "spring", label: "Spring Boot + RDBMS" }] }],
  defaults: { be: "amp" },
  steps: (p) => {
    const sp = p.be === "spring";
    const beNow = sp ? be7({ label: "Spring Boot", sub: "직접 구축", tone: "l7" }) : be7();
    const stNow = sp ? st7({ label: "RDBMS", sub: "SQL · 조인" }) : st7();
    return [
      {
        title: "정적 호스팅",
        body: "Amplify는 정적 웹 호스팅(CloudFront CDN + S3)을 자동 배포와 함께 제공한다. SPA 프론트엔드는 API 응답만 받으면 화면을 그린다.",
        changed: [["+", "CloudFront + S3"]],
        focus: ["cf", "s3", "w1"],
        entities: [usr7(), cf7(), s37(), pipe("p1", cf7(), s37()), wire("w1", usr7(), cf7(), "req", "화면 요청")],
        tiles: [t("프론트 호스팅", "CloudFront + S3", "l7"), t("백엔드", "—")],
      },
      {
        title: "서버리스 백엔드",
        body: "백엔드는 NoSQL DB인 DynamoDB와 서버리스(주로 Node.js 런타임) 조합으로 함께 묶여 제공된다. 단순 CRUD 사이트는 EC2 없이 빠르게 띄울 수 있다.",
        changed: [["+", "서버리스 + DynamoDB"]],
        focus: ["be", "st", "w2"],
        entities: [usr7(), cf7(), s37(), pipe("p1", cf7(), s37()), be7(), st7(), pipe("p2", be7(), st7()), wire("w2", usr7(), be7(), "req", "API 호출")],
        tiles: [t("프론트 호스팅", "CloudFront + S3", "l7"), t("백엔드", "서버리스 + DynamoDB", "l7")],
      },
      {
        title: "한계와 실무 조합",
        body: sp
          ? "Spring Boot + RDBMS로 백엔드를 구축하면 Amplify의 백엔드는 쓰지 않고, 프론트엔드 호스팅과 자동 배포에만 쓴다."
          : "DynamoDB는 NoSQL이라 조인 같은 복잡한 쿼리와 SQL을 쓸 수 없고 비용 예측도 어렵다.",
        key: "복잡한 SQL이 필요하면 Amplify는 프론트 호스팅 용도로만 쓴다.",
        changed: [["~", sp ? "백엔드 = Spring Boot + RDBMS" : "백엔드 = Amplify 서버리스"]],
        focus: ["be", "st"],
        controls: ["be"],
        entities: [usr7(), cf7(), s37(), pipe("p1", cf7(), s37()), beNow, stNow, pipe("p2", beNow, stNow), wire("w2", usr7(), beNow, "req", "API 호출")],
        tiles: [t("프론트 호스팅", "CloudFront + S3", "l7"), t("백엔드", sp ? "Spring Boot + RDBMS" : "서버리스 + DynamoDB", sp ? "res" : "warn")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const dev = (): Block => host("dev", uv(-10, 0), "개발자", { labelPos: "front" });
const vercel = (o: Opt = {}): Block => box("vc", uv(-3, -4), [1.8, 1.8, 1.4], "l7", "Vercel", { icon: "lb", sub: "CDN 기반 프론트 배포", ...o });
const supa = (o: Opt = {}): Block => db("sb", uv(-3, 4), "Supabase", { tone: "l3", sub: "백엔드 추상화", labelPos: "front", ...o });

const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const items = shelf(
      "ask",
      uv(4, 0),
      [
        { text: "NAT", tone: "l3" },
        { text: "L4·L7", tone: "l4" },
        { text: "Health", tone: "l7" },
        { text: "GSLB", tone: "req" },
      ],
      { cell: 1.5, label: "플랫폼 아래의 원리" },
    );
    return [
      {
        title: "플랫폼이 처리",
        body: "Vercel + Supabase 조합에서는 부하분산과 CDN 배포를 플랫폼이 내부에서 처리한다. 사용자는 이를 신경 쓰지 않아도 된다.",
        changed: [["+", "Vercel · Supabase"]],
        focus: ["vc", "sb"],
        entities: [dev(), vercel(), supa(), wire("d1", dev(), vercel(), "req", "배포"), wire("d2", dev(), supa(), "req", "사용")],
        tiles: [t("부하분산·CDN", "플랫폼이 처리", "l7"), t("면접 변별력", "낮음", "warn")],
      },
      {
        title: "면접관의 질문",
        body: "아무 신경 안 써도 된다는 점이 곧 포트폴리오의 약점이다. 백엔드 면접관은 이 플랫폼이 내부에서 CDN과 인프라를 어떻게 추상화하는지 묻는다.",
        changed: [["+", "내부 원리를 묻는 질문"]],
        focus: ["vc", "q1"],
        entities: [dev(), vercel({ emphasis: "alert" }), supa(), tag("q1", above(vercel(), 1.0), "내부 원리는?", "warn")],
        tiles: [t("부하분산·CDN", "플랫폼이 처리", "l7"), t("면접 변별력", "낮음", "warn")],
      },
      {
        title: "직접 구축한다면",
        body: "플랫폼 없이 무정지·부하분산 시스템을 직접 만든다면 어떻게 설계하는지도 묻는다. 답은 NAT, L4·L7 부하분산, Health check, GSLB처럼 플랫폼 아래에서 도는 구조다.",
        key: "플랫폼 아래의 네트워크·시스템 구조를 설명할 수 있어야 한다.",
        changed: [["+", "NAT · L4/L7 · Health check · GSLB"]],
        focus: ["ask", "q2"],
        entities: [dev(), items, tag("q2", above(dev(), 1.0), "직접 구축하면?", "warn")],
        tiles: [t("부하분산·CDN", "직접 설계", "res"), t("면접 변별력", "높음", "res")],
      },
    ];
  },
};

export const gslb: LessonScenes = {
  complete: true,
  sections: {
    "1": scene1,
    "2": scene2,
    "3": scene3,
    "4": scene4,
    "5": scene5,
    "6": scene6,
    "7": scene7,
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "부하분산",
        body: "앞단의 로드 밸런서가 대표 주소 하나로 받아 뒤쪽 서버 여러 대에 나눠 준다.",
        entities: [lb2(), sv(1, "192.168.0.10"), sv(2, "192.168.0.11"), pipe("p1", lb2(), sv(1, "")), pipe("p2", lb2(), sv(2, ""))],
        tiles: [t("대표 주소", "15.15.15.15", "l4")],
      },
    ],
  },
};
