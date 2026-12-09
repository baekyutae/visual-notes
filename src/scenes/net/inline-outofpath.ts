// 24강 네트워크 장치 구조: Inline과 Out of path — 절마다 장면, 장면마다 단계.
// 2·4·5·6절은 P에 고정한 세계(외부 사용자 · 방화벽(Inline) · 스위치 · 웹 서버 · NIDS 센서(Out of path))를 쓴다.
// 1·3·7·8·9절과 질의응답은 설명에 맞춘 절 전용 배치를 쓴다.
// tone: l3 패킷 장치(방화벽·센서·라우터), l2 스위치·NIC, l7 웹 서버·Proxy·프로세스, req 요청, res 응답, bad 공격·차단, warn 주의.
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, box, callout, cellTop, cloud, host, pipe, proc, router, server, shelf, sw, tag, uv, wire, type Opt } from "../kit";

// =========================================================================== WORLD
const P = {
  user: uv(-9, 0),
  fw: uv(-4, 0),
  sw: uv(1, 0),
  web: uv(6, 0),
  nids: uv(1, 5),
};

const user = (o: Opt = {}): Block => host("user", P.user, "외부 사용자", { labelPos: "front", ...o });
const fw = (o: Opt = {}): Block =>
  box("fw", P.fw, [1.8, 1.8, 1.4], "l3", "방화벽", { icon: "firewall", sub: "Inline", ...o });
const swb = (o: Opt = {}): Block => sw("sw", P.sw, "스위치", o);
const web = (o: Opt = {}): Block => server("web", P.web, "웹 서버", { tone: "l7", sub: "1.1.1.10:80", ...o });
const nids = (o: Opt = {}): Block =>
  box("nids", P.nids, [1.8, 1.8, 1.2], "l3", "NIDS 센서", { icon: "server", sub: "Out of path", labelPos: "front", ...o });

/** 사용자 → 방화벽 → 스위치 → 웹 서버 고정 배선 */
const line = (): Entity[] => [pipe("p-uf", user(), fw()), pipe("p-fs", fw(), swb()), pipe("p-sw", swb(), web())];
const world = (o: { fw?: Opt; web?: Opt; nids?: Opt | false } = {}): Entity[] => [
  user(),
  fw(o.fw),
  swb(),
  web(o.web),
  ...line(),
  ...(o.nids === false ? [] : [nids(o.nids || {}), pipe("p-sn", swb(), nids(o.nids || {}), { style: "dashed" })]),
];

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// =========================================================================== 1절 구조를 알아야 하는 이유
const scene1: SceneDef = {
  badge: "개념",
  steps: () => {
    const dev = box("dev", uv(0, 0), [2.2, 2.2, 1.4], "l3", "네트워크 장치", { icon: "firewall", sub: "어플라이언스" });
    const a = box("st-in", uv(-6, 0), [1.8, 1.8, 1.2], "l3", "Inline", { labelPos: "front" });
    const b = box("st-oop", uv(0, 5), [1.8, 1.8, 1.2], "l3", "Out of path", { labelPos: "front" });
    const c = box("st-px", uv(6, 0), [1.8, 1.8, 1.2], "l7", "Proxy", { labelPos: "front" });
    return [
      {
        title: "PC + 가속기",
        body: "네트워크 장치(어플라이언스)는 대단한 것이 아니다. PC 같은 컴퓨터에 가속기라 부를 만한 하드웨어를 결합해 운영하는 것이다.",
        changed: [["+", "장치 = 컴퓨터 + 가속기"]],
        focus: ["dev"],
        entities: [dev, tag("t-dev", above(dev, 1.0), "컴퓨터 + 가속기", "l3")],
        tiles: [t("장치의 정체", "컴퓨터 + 가속기", "l3"), t("장치 구조", "3가지")],
      },
      {
        title: "구조가 일을 정함",
        body: "장치는 구조에 따라 참조하는 데이터가 다르고, 할 수 있는 일과 없는 일이 나뉜다. 구조를 모르면 자전거로 시속 200km를 내자는 요구를 하게 된다.",
        key: "원하는 일에 맞춰 구조부터 고른다.",
        changed: [["+", "Inline · Out of path · Proxy"]],
        focus: ["st-in", "st-oop", "st-px"],
        entities: [
          { ...dev, emphasis: "dim" },
          a,
          b,
          c,
          tag("t-a", above(a, 0.9), "통과 · 필터링", "l3"),
          tag("t-b", above(b, 0.9), "옆에서 보기만", "l3"),
          tag("t-c", above(c, 0.9), "소켓 스트림", "l7"),
        ],
        tiles: [t("장치 구조", "3가지", "l3"), t("구분 기준", "데이터 단위 × 차단 여부")],
      },
    ];
  },
};

// =========================================================================== 2절 세 가지 구조
type Kind = "inline" | "oop" | "proxy";
const scene2: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "kind",
      label: "장치 구조",
      options: [
        { value: "inline", label: "Inline" },
        { value: "oop", label: "Out of path" },
        { value: "proxy", label: "Proxy" },
      ],
    },
  ],
  defaults: { kind: "inline" },
  steps: (p) => {
    const k = (p.kind as Kind) || "inline";
    const pk = shelf("pk", uv(-4, 3), [1, 2, 3, 4].map((i) => ({ text: `P${i}`, tone: "l3" as Tone })), { label: "패킷 (MTU로 자름)" });
    const st = shelf("st", uv(-4, -3), [0, 1, 2, 3, 4, 5].map(() => ({ tone: "l7" as Tone })), { label: "소켓 스트림 (이어진 데이터)", cell: 0.7 });
    const px = box("px", P.fw, [1.8, 1.8, 1.6], "l7", "Proxy", { icon: "lb", sub: "ALB · WAF" });

    const pick: Record<Kind, { ents: Entity[]; focus: string[]; tiles: Tile[]; body: string }> = {
      inline: {
        ents: [...world({ nids: false, fw: { emphasis: "alert" } }), wire("f1", user(), fw(), "req", "패킷"), tag("t-k", above(fw(), 1.0), "Drop / Bypass", "l3")],
        focus: ["fw", "f1"],
        tiles: [t("데이터 단위", "패킷", "l3"), t("차단(필터링)", "가능", "res"), t("위치", "경로 한가운데")],
        body: "Inline은 경로 한가운데 놓여 패킷이 반드시 통과한다. 공기청정기 필터처럼 통과시키거나(Bypass) 붙든다(Drop).",
      },
      oop: {
        ents: [
          user(),
          swb(),
          web(),
          pipe("p-us", user(), swb()),
          pipe("p-sw", swb(), web()),
          nids({ emphasis: "alert" }),
          wire("cp", swb(), nids(), "l3", "복사본"),
          tag("t-k", above(nids(), 1.0), "Read only", "l3"),
        ],
        focus: ["nids", "cp"],
        tiles: [t("데이터 단위", "패킷", "l3"), t("차단(필터링)", "불가", "bad"), t("위치", "경로 옆")],
        body: "Out of path는 경로 옆에서 복사본을 읽기만 한다. 의사의 청진기처럼 듣고 보기만 할 뿐 막지 못한다. 대표가 NIDS다.",
      },
      proxy: {
        ents: [
          user(),
          px,
          swb(),
          web(),
          pipe("p-fs", px, swb()),
          pipe("p-sw", swb(), web()),
          wire("c1", user(), px, "l4", "TCP 연결 #1"),
          tag("t-k", above(px, 1.0), "소켓 스트림", "l7"),
        ],
        focus: ["px", "c1"],
        tiles: [t("데이터 단위", "소켓 스트림", "l7"), t("차단(필터링)", "가능", "res"), t("위치", "경로 한가운데")],
        body: "소켓 스트림을 다루면 무조건 Proxy다. HTTP 처리에 개입하려면 이 구조여야 하고, 웹 서비스의 ALB나 WAF가 여기에 속한다.",
      },
    };
    const c = pick[k];
    return [
      {
        title: "데이터 단위 둘",
        body: "장치가 다루는 데이터는 두 가지뿐이다. 유저 모드의 소켓은 이어진 스트림을 쓰고, L3로 내려가면 MTU 크기로 잘린 패킷이 된다.",
        changed: [["+", "패킷"], ["+", "소켓 스트림"]],
        focus: ["pk", "st"],
        entities: [pk, st],
        tiles: [t("데이터 단위", "2가지 (패킷·스트림)"), t("장치 구조", "3가지")],
      },
      {
        title: "구조 고르기",
        body: c.body,
        key: "소켓 스트림이면 Proxy, 패킷이면 Inline 또는 Out of path다.",
        changed: [["~", k === "inline" ? "Inline" : k === "oop" ? "Out of path" : "Proxy"]],
        focus: c.focus,
        controls: ["kind"],
        entities: c.ents,
        tiles: c.tiles,
      },
    ];
  },
};

// =========================================================================== 3절 Read와 Write
const scene3: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "dst",
      label: "목적지",
      options: [
        { value: "web", label: "1.1.1.10:80" },
        { value: "was", label: "1.1.1.20:8080" },
      ],
    },
  ],
  defaults: { dst: "web" },
  steps: (p) => {
    const ok = p.dst !== "was";
    const u = host("user", uv(-9, 0), "외부 사용자", { labelPos: "front" });
    const n1 = box("nic1", uv(-4.5, 0), [1.4, 1.4, 0.6], "l2", "NIC 1", { icon: "nic", labelPos: "front" });
    const eng = box("eng", uv(0, 0), [1.8, 1.8, 1.4], "l3", "방화벽", { icon: "firewall", sub: "룰 확인" });
    const n2 = box("nic2", uv(4.5, 0), [1.4, 1.4, 0.6], "l2", "NIC 2", { icon: "nic", labelPos: "front" });
    const w = server("srv", uv(9, 0), "내부 서버", { tone: "l7" });
    const base: Entity[] = [u, n1, eng, n2, w, pipe("p1", u, n1), pipe("p2", n1, eng), pipe("p3", eng, n2), pipe("p4", n2, w)];
    const dst = ok ? "1.1.1.10:80" : "1.1.1.20:8080";
    return [
      {
        title: "NIC 1에서 Read",
        body: "패킷이 NIC 1로 들어오면 장치가 읽는다(Read). Inline 장치는 NIC가 둘이고, 한쪽에서 읽어 다른 쪽에 쓴다.",
        changed: [["+", "Read"]],
        focus: ["nic1", "rd"],
        entities: [...base, wire("rd", u, n1, "req", `→ ${dst}`)],
        tiles: [t("목적지", dst), t("판정", "검사 전")],
        controls: ["dst"],
      },
      {
        title: "화이트리스트",
        body: ok
          ? "방화벽은 허용 룰만 적어 두는 화이트리스트로 판단한다. any → 1.1.1.10:80 허용 룰에 맞는다."
          : "방화벽은 허용 룰만 적어 두는 화이트리스트로 판단한다. 1.1.1.20:8080에 대한 허용 룰이 없다.",
        changed: [["~", ok ? "허용 룰에 맞음" : "허용 룰 없음"]],
        focus: ["eng"],
        controls: ["dst"],
        entities: [...base.map((e) => (e === eng ? { ...eng, emphasis: "alert" as const } : e)), tag("t-rule", above(eng, 1.0), "any → 1.1.1.10:80 허용", "l3")],
        tiles: [t("목적지", dst), t("판정", ok ? "허용" : "룰 없음", ok ? "res" : "bad")],
      },
      {
        title: ok ? "Write = Bypass" : "안 씀 = Drop",
        body: ok
          ? "허용이면 NIC 2에 써서(Write) 내보낸다. 읽고 쓰면 Bypass다."
          : "룰에 없으면 읽기만 하고 NIC 2에 쓰지 않는다. 읽고 쓰지 않으면 Drop이다.",
        key: "Read 후 Write하면 Bypass, Write하지 않으면 Drop이다.",
        changed: [["+", ok ? "Write" : "Drop"]],
        focus: ["eng", "wr"],
        controls: ["dst"],
        entities: [...base, ok ? wire("wr", eng, n2, "req", "Write") : wire("wr", eng, n2, "bad", "Write 안 함", { fail: true })],
        tiles: [t("목적지", dst), t("판정", ok ? "허용" : "룰 없음", ok ? "res" : "bad"), t("결과", ok ? "Bypass" : "Drop", ok ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 4절 Inline 장치와 PPS
const LINK = 1e9;
const BASE = 0.3e-6;
const PER = 0.002e-6;
const fmt = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(0)}k` : n.toFixed(0));
const scene4: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "rules", label: "룰 개수", min: 0, max: 5000, step: 100, unit: "개" },
    {
      kind: "toggle",
      id: "size",
      label: "평균 패킷 크기",
      options: [
        { value: "1500", label: "1500B (큰 패킷)" },
        { value: "64", label: "64B (작은 패킷)" },
      ],
    },
  ],
  defaults: { rules: 100, size: "1500" },
  steps: (p) => {
    const rules = Number(p.rules);
    const size = Number(p.size);
    const need = LINK / (size * 8);
    const cap = 1 / (BASE + rules * PER);
    const over = need > cap;
    const loss = over ? (1 - cap / need) * 100 : 0;
    const fo: Opt = {
      meter: { value: Math.min(need, cap), max: cap, label: "처리 부하", tone: over ? "bad" : "l3" },
      emphasis: over ? "alert" : "normal",
      labelPos: "front",
    };
    const r = router("rt", uv(-4, -5), "라우터", { labelPos: "front" });
    const g = box("vpn", uv(-4, 5), [1.8, 1.8, 1.2], "l3", "Secure Gateway", { icon: "firewall", sub: "VPN", labelPos: "front" });
    return [
      {
        title: "룰은 패킷마다",
        body: "패킷 필터링 방화벽은 룰을 패킷 단위로 적용한다. 그래서 Inline 장치는 bps보다 초당 패킷 수(PPS)가 중요하다.",
        changed: [["+", "패킷마다 룰 검사"]],
        focus: ["fw", "f1"],
        entities: [...world({ nids: false }), wire("f1", user(), fw(), "req", "패킷마다 검사")],
        tiles: [t("회선 (예시)", "1Gbps"), t("중요 지표", "PPS", "l3")],
      },
      {
        title: "PPS 비교",
        body: over
          ? `초당 ${fmt(need)}개가 오는데 장비는 ${fmt(cap)}개만 검사한다. 패킷이 작거나 룰이 많으면 같은 1Gbps에서도 장비가 따라가지 못한다.`
          : `초당 ${fmt(need)}개가 오고 장비는 ${fmt(cap)}개까지 검사할 수 있다. 여유가 있어 1Gbps를 다 낸다.`,
        key: "같은 bps라도 패킷이 작으면 봐야 할 패킷이 많고, 룰이 늘면 패킷 하나에 드는 시간이 는다.",
        changed: [["~", over ? "장비 한계 초과" : "여유 있음"]],
        focus: ["fw"],
        controls: ["rules", "size"],
        entities: [...world({ nids: false, fw: fo }), wire("f1", user(), fw(fo), over ? "bad" : "req", `${size}B 패킷`)],
        tiles: [
          t("감당할 PPS (예시)", fmt(need)),
          t("장비 PPS (예시)", fmt(cap), over ? "bad" : "res"),
          t("처리 못 한 패킷 (예시)", `${loss.toFixed(0)}%`, over ? "bad" : "res"),
        ],
      },
      {
        title: "대표 Inline 장치",
        body: "대표적인 Inline 장치는 라우터, 패킷 필터링 방화벽, VPN 같은 Secure Gateway다. 셋 다 경로 위에서 패킷을 받아 넘긴다.",
        changed: [["+", "라우터"], ["+", "Secure Gateway"]],
        focus: ["rt", "fw", "vpn"],
        entities: [...world({ nids: false }), r, g],
        tiles: [t("대표 Inline 장치", "3종"), t("중요 지표", "PPS", "l3")],
      },
    ];
  },
};

// =========================================================================== 5절 톨게이트와 과속 카메라
const scene5: SceneDef = {
  badge: "비교",
  steps: () => [
    {
      title: "톨게이트",
      body: "톨게이트는 Inline이다. 차가 반드시 통과해야 하므로 세워서 막을 수 있다.",
      changed: [["+", "경로 안의 장치"]],
      focus: ["fw", "f1"],
      entities: [...world({ nids: false, fw: { label: "톨게이트", sub: "Inline" } }), wire("f1", user(), fw(), "bad", "통행 차단", { fail: true })],
      tiles: [t("위치", "경로 한가운데"), t("차단(필터링)", "가능", "res")],
    },
    {
      title: "과속 카메라",
      body: "과속 카메라는 Out of path다. 흐름을 막지 않고 옆에서 보기만 하며, 위반은 기록해 나중에 처리한다.",
      key: "Inline은 막을 수 있고, Out of path는 보기만 한다.",
      changed: [["+", "경로 옆의 장치"]],
      focus: ["nids", "cp", "f2"],
      entities: [
        ...world({ nids: { label: "과속 카메라", sub: "Out of path" } }),
        wire("f2", swb(), web(), "req", "그대로 통과"),
        wire("cp", swb(), nids(), "l3", "보기만"),
      ],
      tiles: [t("위치", "경로 옆"), t("차단(필터링)", "불가", "bad")],
    },
  ],
};

// =========================================================================== 6절 Out of path와 미러링
const scene6: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "pkt",
      label: "들어온 요청",
      options: [
        { value: "ok", label: "정상 요청" },
        { value: "admin", label: "탈취 계정 관리자 API" },
      ],
    },
  ],
  defaults: { pkt: "ok" },
  steps: (p) => {
    const bad = p.pkt === "admin";
    const lbl = bad ? "POST /admin/users" : "GET /board";
    return [
      {
        title: "방화벽 통과",
        body: bad
          ? "유출된 관리자 계정으로 보낸 요청도 목적지가 1.1.1.10:80이라 방화벽 룰에 맞는다. 방화벽은 헤더만 보고 Bypass한다."
          : "정상 요청은 목적지가 1.1.1.10:80이라 방화벽 룰에 맞는다. 방화벽은 헤더만 보고 Bypass한다.",
        changed: [["+", "방화벽 Bypass"]],
        focus: ["fw", "f1"],
        controls: ["pkt"],
        entities: [...world(), wire("f1", user(), fw(), bad ? "bad" : "req", lbl)],
        tiles: [t("방화벽", "Bypass"), t("서버 도착", "아직"), t("경보", "없음")],
      },
      {
        title: "미러링",
        body: "스위치가 원본은 서버로 보내고, 같은 트래픽을 복사(미러링)해 NIDS로 보낸다. 원본 흐름에는 영향이 없다.",
        changed: [["+", "원본"], ["+", "복사본"]],
        focus: ["sw", "f2", "cp"],
        controls: ["pkt"],
        entities: [...world({ web: bad ? { emphasis: "alert" } : {} }), wire("f2", swb(), web(), bad ? "bad" : "req", "원본"), wire("cp", swb(), nids(), "l3", "복사본")],
        tiles: [t("방화벽", "Bypass"), t("서버 도착", "도착", bad ? "bad" : "res"), t("경보", "없음")],
      },
      {
        title: bad ? "경보만 울림" : "이상 없음",
        body: bad
          ? "NIDS가 평소와 다른 관리자 API 호출을 탐지해 경보를 남긴다. 하지만 막지는 못한다. 요청은 이미 서버에 도착했다."
          : "NIDS가 복사본을 읽었지만 이상이 없다. 아무 일도 하지 않는다.",
        key: "Out of path 센서는 탐지만 하고 차단은 못 한다.",
        changed: [["~", bad ? "NIDS 경보" : "NIDS 이상 없음"]],
        focus: ["nids"],
        controls: ["pkt"],
        entities: [
          ...world({ nids: bad ? { emphasis: "alert" } : {}, web: bad ? { emphasis: "alert" } : {} }),
          tag("t-n", above(nids(), 1.0), bad ? "경보 · 차단 불가" : "이상 없음", bad ? "bad" : "res"),
        ],
        tiles: [t("방화벽", "Bypass"), t("서버 도착", "도착", bad ? "bad" : "res"), t("경보", bad ? "있음" : "없음", bad ? "warn" : undefined)],
      },
    ];
  },
};

// =========================================================================== 7절 TAP
const scene7: SceneDef = {
  badge: "개념",
  steps: () => {
    const u = host("user", uv(-10, 0), "외부 사용자", { labelPos: "front" });
    const f = box("fw", uv(-5.5, 0), [1.8, 1.8, 1.4], "l3", "방화벽", { icon: "firewall" });
    const tap = box("tap", uv(-1, 0), [1.6, 1.3, 0.6], "l2", "TAP 스위치", { icon: "switch", sub: "복사 전용" });
    const s = (o: Opt = {}) => sw("sw", uv(3.5, 0), "스위치", o);
    const w = server("web", uv(8, 0), "웹 서버", { tone: "l7" });
    const n = box("nids", uv(-1, 5), [1.8, 1.8, 1.2], "l3", "NIDS 센서", { icon: "server", labelPos: "front" });
    const noTap: Entity[] = [u, f, w, n, pipe("p1", u, f), pipe("p2", f, s()), pipe("p3", s(), w)];
    return [
      {
        title: "스위치 부담",
        body: "모든 패킷을 복사하는 일은 장치에 부담이다. 스위치가 미러링까지 맡으면 부하가 커진다.",
        changed: [["~", "스위치 부하 증가"]],
        focus: ["sw", "cp"],
        entities: [...noTap, s({ meter: { value: 90, max: 100, label: "부하 90% (예시)", tone: "warn" }, emphasis: "alert", labelPos: "front" }), wire("cp", s(), n, "l3", "모든 패킷 복사")],
        tiles: [t("복사 담당", "스위치", "warn"), t("설치 시점", "—")],
      },
      {
        title: "TAP 스위치",
        body: "그래서 복사만 전담하는 TAP 스위치를 경로에 둔다. 센서는 TAP에서 복사본을 받는다.",
        changed: [["+", "TAP 스위치"]],
        focus: ["tap", "cp"],
        entities: [u, f, tap, s(), w, n, pipe("p1", u, f), pipe("p2", f, tap), pipe("p2b", tap, s()), pipe("p3", s(), w), wire("cp", tap, n, "l3", "복사본")],
        tiles: [t("복사 담당", "TAP 스위치", "l2"), t("설치 시점", "—")],
      },
      {
        title: "Tapping 포인트",
        body: "TAP은 회선 중간에 끼우므로 나중에 넣으려면 회선을 끊어야 한다. 그래서 어디서 복사할지(Tapping 포인트)를 네트워크 설계 때 미리 정한다.",
        key: "Tapping 포인트는 설계 단계에서 정한다.",
        changed: [["+", "Tapping 포인트"]],
        focus: ["tap"],
        entities: [u, f, { ...tap, emphasis: "alert" }, s(), w, n, pipe("p1", u, f), pipe("p2", f, tap), pipe("p2b", tap, s()), pipe("p3", s(), w), tag("t-tp", above(tap, 1.0), "Tapping 포인트", "l2")],
        tiles: [t("복사 담당", "TAP 스위치", "l2"), t("설치 시점", "설계 단계", "res")],
      },
    ];
  },
};

// =========================================================================== 8절 DPI와 감청
const scene8: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "view",
      label: "검사 범위",
      options: [
        { value: "spi", label: "헤더까지 (SPI)" },
        { value: "dpi", label: "Payload까지 (DPI)" },
      ],
    },
  ],
  defaults: { view: "dpi" },
  steps: (p) => {
    const dpi = p.view !== "spi";
    const pkt = shelf(
      "pkt",
      uv(-4, 0),
      [
        { text: "IP", tone: "l3" },
        { text: "TCP", tone: "l4" },
        { text: "GET /", tone: "l7" },
        { text: "Test", tone: dpi ? "bad" : "l7" },
      ],
      { label: "패킷 하나", cell: 1.2 },
    );
    const n = box("nids", uv(4, 3), [1.8, 1.8, 1.2], "l3", "NIDS 센서", { icon: "server", sub: 'content:"Test"', labelPos: "front" });
    const split = shelf(
      "split",
      uv(-4, 0),
      [
        { text: "IP", tone: "l3" },
        { text: "…Te", tone: "l7" },
        { text: "IP", tone: "l3" },
        { text: "st…", tone: "l7" },
      ],
      { label: "패킷 두 개 (Test가 잘림)", cell: 1.2 },
    );
    return [
      {
        title: dpi ? "DPI" : "SPI(강의 표현)",
        body: dpi
          ? "Payload까지 들여다보는 것이 DPI다. 룰 content:\"Test\"에 걸리는 문자열을 찾아 경보를 낸다."
          : "헤더(주소·포트)까지만 보는 것을 강의는 SPI라고 불렀다. Payload의 \"Test\"는 보지 않는다.",
        changed: [["~", dpi ? "Payload 검사" : "헤더만 검사"]],
        focus: ["pkt", "c-v"],
        controls: ["view"],
        entities: [
          pkt,
          n,
          dpi
            ? callout("c-v", cellTop(pkt, 3), [uv(-4, -4)[0], uv(-4, -4)[1], 1.6], "Payload까지 → \"Test\" 발견", "bad")
            : callout("c-v", cellTop(pkt, 0), [uv(-6, -4)[0], uv(-6, -4)[1], 1.6], "헤더까지만", "l3"),
        ],
        tiles: [t("검사 범위", dpi ? "Payload (DPI)" : "헤더 (SPI)"), t("탐지", dpi ? "있음" : "없음", dpi ? "warn" : undefined)],
      },
      {
        title: "감청의 경계",
        body: "검사만 하고 흘려보내는 것은 괜찮다. Payload를 저장하거나 조립해 내용을 재구성하면 감청이 된다.",
        changed: [["+", "저장·조립 = 감청"]],
        focus: ["nids"],
        entities: [pkt, { ...n, emphasis: "alert" }, tag("t-w", above(n, 1.0), "저장·조립하면 감청", "warn")],
        tiles: [t("검사 범위", "Payload (DPI)"), t("감청", "저장·조립할 때", "warn")],
      },
      {
        title: "패킷 경계",
        body: "\"Test\"가 두 패킷에 걸쳐 잘리면 패킷마다 하는 DPI는 못 찾는다. 패킷 하나는 퍼즐 한 조각이라 맥락이 부족하다. 그래서 스트림을 보는 Proxy로 간다.",
        key: "웹 보호처럼 맥락이 필요한 검사는 스트림을 다루는 Proxy가 맡는다.",
        changed: [["~", "시그니처가 두 패킷에 걸침"]],
        focus: ["split", "nids"],
        entities: [split, { ...n, emphasis: "dim" }, tag("t-miss", above(n, 1.0), "패킷마다: 못 찾음", "bad")],
        tiles: [t("검사 범위", "Payload (DPI)"), t("패킷 단위 DPI", "놓침", "bad"), t("스트림 조립", "찾음", "res")],
      },
    ];
  },
};

// =========================================================================== 9절 Npcap과 Wireshark
const scene9: SceneDef = {
  badge: "개념",
  steps: () => {
    const nic = box("nic", uv(-6, 0), [1.6, 1.6, 0.6], "l2", "NIC", { icon: "nic", labelPos: "front" });
    const drv = box("drv", uv(-1, 0), [1.8, 1.8, 0.8], "l3", "드라이버", { labelPos: "front" });
    const np = box("npcap", uv(-1, 5), [1.8, 1.8, 1.0], "l3", "Npcap", { icon: "nic", sub: "센서 (Out of path)", labelPos: "front" });
    const ws = proc("ws", uv(5, 5), "Wireshark", { sub: "Analyzer", labelPos: "front" });
    const chrome = proc("app", uv(5, 0), "Chrome", { sub: "평소 통신" });
    const base: Entity[] = [nic, drv, chrome, pipe("p1", nic, drv), pipe("p2", drv, chrome)];
    return [
      {
        title: "Npcap 센서",
        body: "Npcap은 드라이버 수준에서 유통에 개입하지 않고 패킷을 복사한다. Out of path 센서다.",
        changed: [["+", "Npcap"]],
        focus: ["npcap", "cp"],
        entities: [...base, np, wire("cp", drv, np, "l3", "복사본")],
        tiles: [t("Npcap", "센서 (Out of path)", "l3"), t("원본 흐름", "영향 없음")],
      },
      {
        title: "Analyzer",
        body: "Wireshark는 Analyzer다. 센서가 넘긴 원 데이터를 디코딩해 계층별로 보여 준다.",
        key: "Wireshark = Out of path 센서(Npcap) + 분석기(Analyzer)",
        changed: [["+", "Wireshark"]],
        focus: ["ws", "an"],
        entities: [...base, np, ws, wire("an", np, ws, "l7", "디코딩")],
        tiles: [t("Npcap", "센서 (Out of path)", "l3"), t("Wireshark", "Analyzer", "l7")],
      },
    ];
  },
};

// =========================================================================== 질의응답 방화벽 정책
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const u = user();
    const f = box("fw", uv(-4, 0), [1.8, 1.8, 1.4], "l3", "방화벽", { icon: "firewall", sub: "인바운드 화이트리스트" });
    const w = server("web", uv(2, -3), "웹 서버", { tone: "l7", sub: "1.1.1.10:80" });
    const was = server("was", uv(2, 3), "WAS", { tone: "l7", sub: "1.1.1.20", labelPos: "front" });
    const ai = cloud("ai", uv(-9, 6), "claude.ai", { labelPos: "front" });
    const base: Entity[] = [u, f, w, was, pipe("p1", u, f), pipe("p2", f, w), pipe("p3", f, was)];
    return [
      {
        title: "인바운드 허용",
        body: "방화벽은 인바운드만 화이트리스트로 통제한다. any → 1.1.1.10:80 허용 룰로 사용자는 웹 서버에 들어온다.",
        changed: [["+", "허용 룰"]],
        focus: ["fw", "in"],
        entities: [...base, wire("in", u, f, "req", "→ 1.1.1.10:80"), wire("in2", f, w, "req", "허용")],
        tiles: [t("인바운드", "화이트리스트"), t("WAS 직접 접근", "—")],
      },
      {
        title: "WAS는 막힘",
        body: "WAS로 들어오는 허용 룰이 없으면 방화벽이 막는다. 모놀리식이면 사용자는 웹 서버를 거쳐서만 WAS에 닿는다.",
        changed: [["+", "WAS 직접 접근 차단"]],
        focus: ["fw", "was", "bad"],
        entities: [...base, wire("bad", u, f, "bad", "→ 1.1.1.20:8080", { fail: true })],
        tiles: [t("인바운드", "화이트리스트"), t("WAS 직접 접근", "차단", "bad")],
      },
      {
        title: "아웃바운드 허용",
        body: "아웃바운드는 대개 허용한다. 그래서 WAS가 Claude 같은 외부 서비스를 부를 때 보통 별도 설정이 필요 없다. 아웃바운드를 통제하는 조직이면 443 허용을 신청한다.",
        key: "방화벽은 인바운드를 화이트리스트로 막고, 아웃바운드는 대개 열어 둔다.",
        changed: [["+", "WAS → 외부 서비스"]],
        focus: ["was", "ai", "out2"],
        entities: [...base, ai, wire("out", was, f, "req", "HTTPS 443", { lane: 1 }), wire("out2", f, ai, "req", "아웃바운드 허용")],
        tiles: [t("인바운드", "화이트리스트"), t("아웃바운드", "대개 허용", "res")],
      },
    ];
  },
};

export const inlineOutofpath: LessonScenes = {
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
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "장치 구조",
        body: "방화벽(Inline), 스위치, 웹 서버, NIDS 센서(Out of path)가 이어진 구조를 본다.",
        entities: world(),
        tiles: [t("장치 구조", "3가지", "l3")],
      },
    ],
  },
};
