// 31강 NAC·NIDS·IPS 등 네트워크 보안 솔루션 — 절마다 장면, 장면마다 단계.
// 1~4·6·9절과 질의응답은 절 전용 배치를 쓰고, 5절(Snort 룰)과 7절(기업망)은 컨트롤로 상황을 고른다.
// 7절은 장비 좌표(E)를 모든 상황에서 같게 두고 상황마다 필요한 장비만 보인다.
// tone: l2 NIC·L2, l3 패킷 장치(방화벽·IPS·센서), l4 TCP 연결, l7 WAF·Proxy·서버·프로세스, req 요청, res 응답, bad 공격·차단, warn 주의.
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, attacker, box, callout, cloud, db, host, pipe, proc, router, server, sw, tag, topOf, uv, wire, type Opt } from "../kit";

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// =========================================================================== 1절 공유기 VPN의 악용
const scene1: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "leak",
      label: "공인 IP·비밀번호",
      options: [
        { value: "safe", label: "비공개" },
        { value: "leaked", label: "유출됨" },
      ],
    },
    {
      kind: "toggle",
      id: "fw",
      label: "공유기 펌웨어",
      options: [
        { value: "new", label: "업데이트함" },
        { value: "old", label: "방치" },
      ],
    },
  ],
  defaults: { leak: "leaked", fw: "old" },
  steps: (p) => {
    const leaked = p.leak === "leaked";
    const old = p.fw === "old";
    const pc = host("pc", uv(-9, 0), "학생 PC", { labelPos: "front" });
    const rt = (o: Opt = {}): Block => router("rt", uv(-3, 0), "집 공유기", { sub: "PPTP VPN 서버", ...o });
    const game = server("game", uv(4, 0), "게임 서버", { tone: "l7", sub: "학교에서 차단됨" });
    const atk = attacker("atk", uv(-3, 5), "해커", { labelPos: "front" });
    const base: Entity[] = [pc, game, pipe("p1", pc, rt()), pipe("p2", rt(), game)];
    return [
      {
        title: "공유기 VPN 서버",
        body: "ipTIME 같은 가정용 공유기도 PPTP 방식 VPN 서버 기능을 지원한다. 학교가 게임 서버 접속을 막으면 학생은 집 공유기에 VPN으로 붙어 그 경로로 게임을 한다. 30강의 우회와 같은 원리다.",
        changed: [["+", "집 공유기 VPN 경유"]],
        focus: ["rt", "v1", "v2"],
        entities: [...base, rt(), wire("v1", pc, rt(), "l3", "PPTP VPN"), wire("v2", rt(), game, "req", "게임 접속")],
        tiles: [t("VPN 방식", "PPTP", "l3"), t("게임 서버가 본 출발지", "집 공유기")],
      },
      {
        title: "정보 유출",
        body: leaked
          ? "공유기 공인 IP와 비밀번호가 새면 인터넷의 해커가 내 공유기를 통해 범죄를 저지른다. 추적 결과는 내 집 공유기를 가리킨다."
          : "공인 IP와 비밀번호가 새지 않았다면 해커는 VPN에 접속하지 못한다.",
        key: "VPN 접속 정보가 새면 수사는 내 공유기를 향한다.",
        changed: [["~", leaked ? "추적 결과 = 내 공유기" : "접속 거부"]],
        focus: ["atk", "a1"],
        controls: ["leak"],
        entities: [
          ...base,
          rt({ emphasis: leaked ? "alert" : "normal" }),
          atk,
          wire("a1", atk, rt(), leaked ? "bad" : "warn", leaked ? "VPN 접속 → 범죄 경유" : "비밀번호 모름", { fail: !leaked }),
        ],
        tiles: [t("추적 결과", leaked ? "내 공유기" : "—", leaked ? "bad" : undefined), t("VPN 정보", leaked ? "유출" : "비공개", leaked ? "bad" : "res")],
      },
      {
        title: "펌웨어 방치",
        body: old
          ? "설정을 잘해도 펌웨어 업데이트를 소홀히 하면 취약점으로 공유기를 탈취당할 수 있다. 특히 ISP가 무료로 준 장비는 관리가 거의 안 된다."
          : "펌웨어를 업데이트하면 알려진 취약점으로 탈취되는 길이 막힌다. 쓰지 않는 VPN 서버 기능은 꺼 두는 것이 안전하다.",
        key: "공유기도 업데이트를 해야 하고, 쓰지 않는 VPN 서버는 끈다.",
        changed: [["~", old ? "취약점으로 탈취 가능" : "취약점 차단"]],
        focus: ["rt", "a2"],
        controls: ["fw"],
        entities: [
          ...base,
          rt({ emphasis: old ? "alert" : "normal", sub: old ? "낡은 펌웨어" : "최신 펌웨어" }),
          atk,
          wire("a2", atk, rt({ emphasis: old ? "alert" : "normal" }), old ? "bad" : "warn", old ? "취약점으로 탈취" : "막힘", { fail: !old }),
        ],
        tiles: [t("펌웨어", old ? "방치" : "업데이트", old ? "bad" : "res"), t("탈취 가능성", old ? "있음" : "낮음", old ? "bad" : "res")],
      },
    ];
  },
};

// =========================================================================== 2절 보안 솔루션 종류와 구조
const scene2: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "verdict",
      label: "Inline 판정",
      options: [
        { value: "bypass", label: "Bypass" },
        { value: "drop", label: "Drop" },
      ],
    },
  ],
  defaults: { verdict: "bypass" },
  steps: (p) => {
    const drop = p.verdict === "drop";
    const user = host("user", uv(-10, 0), "외부 사용자", { labelPos: "front" });
    const ips = (o: Opt = {}): Block => box("ips", uv(-5, 0), [1.8, 1.8, 1.4], "l3", "IPS", { icon: "firewall", sub: "Inline", ...o });
    const waf = (o: Opt = {}): Block => box("waf", uv(0, 0), [1.8, 1.8, 1.6], "l7", "WAF", { icon: "lb", sub: "Proxy", ...o });
    const web = server("web", uv(5, 0), "웹 서버", { tone: "l7" });
    const nids = box("nids", uv(-5, 5), [1.8, 1.8, 1.2], "l3", "NIDS", { icon: "server", sub: "Out of path", labelPos: "front" });
    const base = (): Entity[] => [user, ips(), waf(), web, pipe("p1", user, ips()), pipe("p2", ips(), waf()), pipe("p3", waf(), web)];
    return [
      {
        title: "Inline",
        body: "SG·패킷 필터링 F/W·Screening router·IPS는 Inline이다. 패킷 흐름에 직접 끼어들어 통과(Bypass)와 차단(Drop)을 모두 할 수 있다.",
        changed: [["+", "Inline · 패킷"]],
        focus: drop ? ["ips", "i1"] : ["ips", "i1", "i2"],
        controls: ["verdict"],
        entities: [
          ...base(),
          wire("i1", user, ips(), drop ? "bad" : "req", drop ? "Drop" : "패킷", { fail: drop }),
          ...(drop ? [] : [wire("i2", ips(), waf(), "res", "Bypass")]),
        ],
        tiles: [t("데이터 단위", "패킷", "l3"), t("할 수 있는 일", "통과·차단", "res")],
      },
      {
        title: "Proxy",
        body: "WAF는 Proxy 구조다. 사용자 쪽 TCP 연결을 끊고 서버 쪽에 새 연결을 맺어, HTTP 같은 애플리케이션 프로토콜의 내용을 검사하고 차단한다.",
        changed: [["+", "TCP #1 · TCP #2"]],
        focus: ["waf", "c1", "c2"],
        entities: [...base(), wire("c1", ips(), waf(), "l4", "TCP #1"), wire("c2", waf(), web, "l4", "TCP #2")],
        tiles: [t("데이터 단위", "스트림", "l7"), t("할 수 있는 일", "내용 검사·차단", "res")],
      },
      {
        title: "Out of path",
        body: "NIDS는 Out of path다. 링크를 미러링한 복사본만 보므로 DPI로 탐지하고 경보만 낼 수 있다. 원본 패킷은 막지 못한다.",
        key: "구조를 알면 할 수 있는 일이 정해진다.",
        changed: [["+", "미러링 복사본"]],
        focus: ["nids", "m1"],
        entities: [...base(), nids, wire("m1", ips(), nids, "warn", "미러링 복사본"), tag("t-n", above(nids, 1.2), "탐지·경보만", "warn")],
        tiles: [t("데이터 단위", "패킷 복사본", "warn"), t("할 수 있는 일", "탐지만", "warn")],
      },
    ];
  },
};

// =========================================================================== 3절 처리율과 방화벽 성능
const scene3: SceneDef = {
  badge: "개념",
  controls: [
    {
      kind: "toggle",
      id: "vpn",
      label: "VPN 기능",
      options: [
        { value: "off", label: "방화벽만" },
        { value: "on", label: "VPN 켬" },
      ],
    },
  ],
  defaults: { vpn: "on" },
  steps: (p) => {
    const vpn = p.vpn === "on";
    const bps = box("bps", uv(-8, 0), [1.8, 1.8, 1.2], "l2", "bps", { sub: "초당 비트 수", labelPos: "front" });
    const pps = box("pps", uv(0, 0), [1.8, 1.8, 1.2], "l3", "pps", { sub: "초당 패킷 수", labelPos: "front" });
    const ses = box("ses", uv(8, 0), [1.8, 1.8, 1.2], "l4", "세션", { sub: "동시 TCP 세션 수", labelPos: "front" });
    const app = box("app", uv(0, 0), [2.4, 2.4, 1.2], "l3", "방화벽 장비", { icon: "server", sub: "어플라이언스", labelPos: "front" });
    const pc = host("pc", uv(-9, 0), "사내", { labelPos: "front" });
    const fw = (o: Opt = {}): Block =>
      box("fw", uv(0, 0), [2.2, 2.2, 1.4], "l3", "소형 방화벽", { icon: "firewall", sub: "1Gbps × 8", meter: { value: vpn ? 3 : 8, max: 8, label: vpn ? "3Gbps" : "8Gbps", tone: vpn ? "warn" : "res" }, ...o });
    const net = cloud("net", uv(9, 0), "인터넷");
    const sm = box("g-sm", uv(-8, 0), [1.8, 1.8, 1.2], "l2", "SMB", { sub: "중소 사무실", labelPos: "front", meter: { value: 10, max: 100, label: "~10Gbps", tone: "l2" } });
    const en = box("g-en", uv(0, 0), [1.8, 1.8, 1.2], "l3", "Enterprise", { labelPos: "front", meter: { value: 40, max: 100, label: "~40Gbps", tone: "l3" } });
    const dc = box("g-dc", uv(8, 0), [1.8, 1.8, 1.2], "l7", "Data center", { labelPos: "front", meter: { value: 100, max: 100, label: "100Gbps", tone: "l7" } });
    return [
      {
        title: "처리율 세 가지",
        body: "Inline이든 Proxy든 트래픽이 장비를 통과하므로 처리율이 가장 중요한 지표다. bps, pps, 동시 세션 수로 잰다. 패킷마다 통과·차단을 정해야 하는 방화벽은 bps보다 pps가 중요하다.",
        changed: [["+", "bps · pps · 세션"]],
        focus: ["bps", "pps", "ses"],
        entities: [bps, pps, ses, tag("t-p", above(pps, 1.0), "방화벽은 이쪽", "l3"), tag("t-s", above(ses, 1.0), "상태를 보는 장비의 한계", "l4")],
        tiles: [t("처리율 지표", "3가지"), t("방화벽에서 더 중요한 것", "pps", "l3")],
      },
      {
        title: "어플라이언스",
        body: "방화벽 장비의 외형은 평범한 서버다. 차이는 랜카드 여러 개와 사전 처리용 가속기다. 로그를 남길 저장 장치가 있고 전원은 이중화(Redundant)한다. 이런 형태를 어플라이언스라 한다.",
        changed: [["+", "랜카드 · 가속기 · 이중화 전원"]],
        focus: ["app"],
        entities: [
          app,
          callout("c1", topOf(app), [uv(4, 0)[0], uv(4, 0)[1], 0.5], "네트워크 인터페이스 여러 개", "l2"),
          callout("c2", topOf(app), [uv(4, 0)[0], uv(4, 0)[1], 1.7], "사전 처리용 가속기", "l3"),
          callout("c3", topOf(app), [uv(4, 0)[0], uv(4, 0)[1], 2.9], "로그용 저장 장치", "l7"),
          callout("c4", topOf(app), [uv(4, 0)[0], uv(4, 0)[1], 4.1], "이중화 전원", "warn"),
        ],
        tiles: [t("소형 모델 메모리", "8GB"), t("소형 모델 인터페이스", "8개 × 1Gbps")],
      },
      {
        title: vpn ? "VPN을 켜면" : "방화벽만",
        body: vpn
          ? "소형 모델은 방화벽 8Gbps인데 VPN은 3Gbps다. VPN은 헤더를 붙였다 떼고 암호화·복호화를 하므로 처리율이 3배 가까이 떨어진다."
          : "소형 모델(메모리 8GB, 1Gbps 인터페이스 8개)의 방화벽 처리율은 8Gbps다. 소규모 사무실용이다.",
        key: "VPN을 켜면 처리율이 크게 떨어진다.",
        changed: [["~", vpn ? "처리율 8 → 3Gbps" : "처리율 8Gbps"]],
        focus: ["fw", "f1"],
        controls: ["vpn"],
        entities: [pc, fw(), net, pipe("p1", pc, fw()), pipe("p2", fw(), net), wire("f1", pc, fw(), vpn ? "warn" : "req", vpn ? "헤더 추가·암호화" : "패킷")],
        tiles: [t("소형 모델 처리율", vpn ? "3 Gbps" : "8 Gbps", vpn ? "warn" : "res"), t("처리율 변화", vpn ? "3배 가까이 감소" : "—", vpn ? "bad" : undefined)],
      },
      {
        title: "등급별 규모",
        body: "슬라이드의 사양표는 등급을 세 가지로 나눈다. 숫자는 강사가 사양표를 읽은 값이므로 실제 제품 값은 제조사 자료로 확인한다.",
        changed: [["+", "SMB · Enterprise · Data center"]],
        focus: ["g-sm", "g-en", "g-dc"],
        entities: [
          sm,
          en,
          dc,
          tag("t-sm", above(sm, 1.0), "수십만~수백만 pps", "l2"),
          tag("t-en", above(en, 1.0), "수백만~수천만 pps", "l3"),
          tag("t-dc", above(dc, 1.0), "수천만~수억 pps", "l7"),
        ],
        tiles: [t("SMB", "1~10 Gbps", "l2"), t("Enterprise", "10~40 Gbps", "l3"), t("Data center", "100 Gbps", "l7")],
      },
    ];
  },
};

// =========================================================================== 4절 Inline 동작과 방화벽 유형
type FwType = "stateless" | "stateful" | "l7" | "ngfw";
const scene4: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "verdict",
      label: "엔진 판정",
      options: [
        { value: "bypass", label: "Bypass" },
        { value: "drop", label: "Drop" },
      ],
    },
    {
      kind: "toggle",
      id: "fwtype",
      label: "방화벽 유형",
      options: [
        { value: "stateless", label: "Stateless" },
        { value: "stateful", label: "Stateful" },
        { value: "l7", label: "L7 (WAF)" },
        { value: "ngfw", label: "NGFW" },
      ],
    },
  ],
  defaults: { verdict: "bypass", fwtype: "stateful" },
  steps: (p) => {
    const drop = p.verdict === "drop";
    const ft = (p.fwtype as FwType) || "stateful";
    const nicA = box("nic-a", uv(-9, 0), [1.4, 1.4, 0.8], "l2", "NIC + Driver", { icon: "nic", sub: "들어오는 쪽", labelPos: "front" });
    const nicB = box("nic-b", uv(3, 0), [1.4, 1.4, 0.8], "l2", "NIC + Driver", { icon: "nic", sub: "나가는 쪽", labelPos: "front" });
    const eng = (o: Opt = {}): Block => box("eng", uv(-3, 0), [2.0, 2.0, 1.4], "l3", "Inline 엔진", { icon: "firewall", sub: "규칙 판정", ...o });
    const types: Record<FwType, { name: string; sub: string; tone: Tone; basis: string; note: string; body: string }> = {
      stateless: { name: "Stateless", sub: "헤더만", tone: "l3", basis: "단순 패킷 필터링", note: "TCP 상태 안 봄", body: "Stateless는 헤더만 보는 단순 패킷 필터링이다. TCP 상태(연결 중·연결됨)는 따지지 않는다. Screening router와 비슷하다." },
      stateful: { name: "Stateful", sub: "TCP 상태", tone: "l4", basis: "TCP 상태", note: "세션 수가 성능 지표", body: "Stateful inspection은 TCP 상태를 보고 통과 여부를 정한다. 그래서 동시에 통제할 수 있는 세션 수가 성능 지표가 된다." },
      l7: { name: "L7 방화벽", sub: "WAF", tone: "l7", basis: "애플리케이션 내용", note: "내부는 Reverse proxy", body: "L7 애플리케이션 방화벽은 HTTP 같은 애플리케이션 내용을 본다. WAF가 대표이고 내부는 Reverse proxy다." },
      ngfw: { name: "NGFW", sub: "≈ UTM", tone: "l7", basis: "IPS + 안티바이러스 + SSL 복호화", note: "사실상 UTM에 가까움", body: "NGFW는 IPS에 안티바이러스와 SSL 복호화를 더한 장비로, 사실상 UTM(Unified Threat Management)에 가깝다." },
    };
    const order: FwType[] = ["stateless", "stateful", "l7", "ngfw"];
    const tb = order.map((k, i) =>
      box(`ft-${k}`, uv(-9 + i * 6, 0), [1.8, 1.8, 1.2], types[k].tone, types[k].name, { sub: types[k].sub, labelPos: "front" }),
    );
    const cur = types[ft];
    return [
      {
        title: "읽기",
        body: "Inline 장치는 한쪽 NIC 드라이버에서 패킷을 읽어 엔진에 올린다. 엔진은 규칙으로 통과시킬지 정한다.",
        changed: [["+", "① read"]],
        focus: ["nic-a", "eng", "rd"],
        entities: [nicA, eng(), nicB, pipe("p1", nicA, eng()), pipe("p2", eng(), nicB), wire("rd", nicA, eng(), "req", "① read")],
        tiles: [t("데이터 단위", "패킷", "l3"), t("판정", "—")],
      },
      {
        title: drop ? "쓰지 않음: Drop" : "다시 씀: Bypass",
        body: drop
          ? "읽은 패킷을 다른 쪽 NIC에 쓰지 않으면 Drop이다. 슬라이드 그림에서는 이 패킷이 TCP/IP 스택이나 프로세스까지 올라가지 않는다."
          : "읽은 패킷을 다른 쪽 NIC에 다시 쓰면 Bypass다. 패킷은 그대로 목적지 쪽으로 이어진다.",
        key: "Inline의 차단은 읽고 나서 다시 쓰지 않는 것이다.",
        changed: [["~", drop ? "write 안 함 = Drop" : "② write = Bypass"]],
        focus: drop ? ["eng", "rd"] : ["eng", "wr"],
        controls: ["verdict"],
        entities: drop
          ? [nicA, eng({ emphasis: "alert" }), nicB, pipe("p1", nicA, eng()), pipe("p2", eng(), nicB), wire("rd", nicA, eng(), "bad", "write 안 함 = Drop", { fail: true })]
          : [nicA, eng(), nicB, pipe("p1", nicA, eng()), pipe("p2", eng(), nicB), wire("rd", nicA, eng(), "req", "① read"), wire("wr", eng(), nicB, "res", "② write = Bypass")],
        tiles: [t("데이터 단위", "패킷", "l3"), t("판정", drop ? "Drop" : "Bypass", drop ? "bad" : "res")],
      },
      {
        title: cur.name,
        body: cur.body,
        key: "방화벽은 무엇을 근거로 판단하느냐로 나뉜다.",
        changed: [["~", `${cur.name} = ${cur.basis}`]],
        focus: [`ft-${ft}`],
        controls: ["fwtype"],
        entities: tb,
        tiles: [t("판단 근거", cur.basis, cur.tone), t("비고", cur.note)],
      },
    ];
  },
};

// =========================================================================== 5절 IPS·NIDS와 Snort 룰 (실험)
const PK = [
  { src: "192.168.0.11", dst: "142.250.1.1", out: true, uri: "/search?q=network+security", name: "정상 검색", label: "직원 PC의 일반 웹 검색" },
  { src: "192.168.0.12", dst: "203.0.113.7", out: true, uri: "/gate.php?plugin=list", name: "감염 PC 비콘", label: "애드웨어에 감염된 PC가 밖으로 연락" },
  { src: "192.168.0.13", dst: "203.0.113.7", out: true, uri: "/GATE.PHP?Plugin=list", name: "대문자 변형", label: "대소문자를 바꿔 탐지를 피하려는 변형" },
  { src: "198.51.100.9", dst: "192.168.0.20", out: false, uri: "/gate.php?plugin=list", name: "인바운드 요청", label: "외부에서 들어오는 요청(방향이 반대)" },
];

const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "pkt",
      label: "패킷",
      options: PK.map((k, i) => ({ value: String(i), label: k.name })),
    },
    {
      kind: "toggle",
      id: "content",
      label: "content",
      options: [
        { value: "full", label: "/gate.php?plugin=" },
        { value: "short", label: "너무 짧게 (/)" },
      ],
    },
    {
      kind: "toggle",
      id: "nocase",
      label: "nocase",
      options: [
        { value: "on", label: "켬" },
        { value: "off", label: "끔" },
      ],
    },
    {
      kind: "toggle",
      id: "mode",
      label: "장치 구조",
      options: [
        { value: "ips", label: "IPS (Inline)" },
        { value: "nids", label: "NIDS (Out of path)" },
      ],
    },
  ],
  defaults: { pkt: "1", content: "full", nocase: "on", mode: "ips" },
  steps: (p) => {
    const idx = Math.min(3, Math.max(0, Number(p.pkt) || 0));
    const k = PK[idx];
    const c = p.content === "short" ? "/" : "/gate.php?plugin=";
    const nc = p.nocase !== "off";
    const ips = p.mode !== "nids";
    const pos = (nc ? k.uri.toLowerCase() : k.uri).indexOf(nc ? c.toLowerCase() : c);
    const dirOk = k.out;
    const hit = dirOk && pos >= 0;
    const fp = hit && idx === 0;
    const miss = !hit && dirOk && (idx === 1 || idx === 2);
    const src = host("src", uv(-10, 0), "송신지", { sub: k.src, labelPos: "front" });
    const dst = server("dst", uv(5, 0), "수신지", { tone: "l7", sub: k.dst });
    const dev = (o: Opt = {}): Block =>
      ips ? box("dev", uv(-3, 0), [1.8, 1.8, 1.4], "l3", "IPS", { icon: "firewall", sub: "Inline", ...o }) : sw("dev", uv(-3, 0), "링크 (스위치)", { sub: "미러링", ...o });
    const nids = box("nids", uv(-3, 5), [1.8, 1.8, 1.2], "l3", "NIDS", { icon: "server", sub: "Out of path", labelPos: "front" });
    const base = (o: Opt = {}): Entity[] => [
      src,
      dev(o),
      dst,
      pipe("p1", src, dev()),
      pipe("p2", dev(), dst),
      ...(ips ? [] : [nids, pipe("p3", dev(), nids, { style: "dashed" })]),
    ];
    const spi = (v: string, tone?: Tone): Tile => t("방향·포트 (SPI)", v, tone);
    const dpi = (v: string, tone?: Tone): Tile => t("content (DPI)", v, tone);
    const act = (v: string, tone?: Tone): Tile => t("처리", v, tone);
    const quality = fp ? " (오탐)" : miss ? " (미탐)" : "";
    let msg3: string;
    if (!dirOk) msg3 = "룰 방향은 $HOME_NET에서 $EXTERNAL_NET으로 나가는 쪽인데 이 패킷은 반대 방향이라 헤더 단계에서 이미 불일치다. content는 비교하지 않고 통과한다.";
    else if (!hit) msg3 = idx === 2 && !nc ? "nocase를 끄면 대소문자가 달라 일치하지 않는다. 공격 패킷을 놓치는 미탐이고, 공격자가 노리는 틈이다." : "URI에 시그니처가 없어 통과한다.";
    else msg3 = (fp ? "content를 너무 일반적으로 바꿔 정상 트래픽까지 걸린 오탐이다. " : "시그니처와 일치한다. ") + (ips ? "IPS는 Inline이라 이 패킷을 다시 쓰지 않고 Drop한다." : "NIDS는 미러링된 복사본을 봤으므로 경보만 남긴다. 원본 패킷은 이미 목적지로 갔다.");
    const outFlows: Entity[] = !dirOk || !hit
      ? [wire("w2", dev(), dst, "res", ips ? "Bypass" : "통과"), ...(ips ? [] : [wire("w3", dev(), nids, "l3", "복사본")])]
      : ips
        ? [wire("w1", src, dev(), "bad", "Drop", { fail: true })]
        : [wire("w2", dev(), dst, "res", "원본은 이미 도착"), wire("w3", dev(), nids, "warn", "복사본")];
    return [
      {
        title: "패킷 도착",
        body: `${k.label}. 패킷이 ${ips ? "Inline IPS" : "미러링된 링크"}에 도착한다. 룰은 "${ips ? "drop" : "alert"} tcp $HOME_NET any -> $EXTERNAL_NET $HTTP_PORTS"와 content "/gate.php?plugin=", nocase를 줄인 것이다.${ips ? " Inline에서 차단하려면 룰 동작이 alert가 아니라 drop이어야 한다." : ""}`,
        changed: [["+", `패킷: ${k.name}`]],
        focus: ["src", "dev", "w1"],
        controls: ["pkt", "mode"],
        entities: [...base(), wire("w1", src, dev(), "req", k.name)],
        tiles: [spi("—"), dpi("—"), act("—")],
      },
      {
        title: "헤더 (SPI)",
        body: dirOk
          ? "먼저 헤더 영역(IP·TCP·HTTP 헤더)을 본다. 우리 네트워크에서 외부 HTTP 포트로 나가는 아웃바운드 TCP라 룰의 방향과 맞는다."
          : "먼저 헤더 영역(IP·TCP·HTTP 헤더)을 본다. 룰 방향과 반대라 헤더 단계에서 불일치다.",
        key: "헤더 영역까지만 보는 것이 SPI다.",
        changed: [["~", dirOk ? "방향·포트 일치" : "방향 불일치"]],
        focus: ["dev"],
        controls: ["pkt"],
        entities: [...base(), wire("w1", src, dev(), "req", k.name), tag("t-spi", above(dev(), 1.2), dirOk ? "헤더: 일치" : "헤더: 불일치", dirOk ? "res" : "warn")],
        tiles: [spi(dirOk ? "일치" : "불일치", dirOk ? "res" : "warn"), dpi("—"), act("—")],
      },
      {
        title: "Payload (DPI)",
        body: msg3,
        key: "DPI는 내용을 읽어 파악하는 것이 아니라 룰의 시그니처와 비교만 한다.",
        changed: [["~", `${!hit ? "통과" : ips ? "Drop" : "경보"}${quality}`]],
        focus: hit && ips ? ["dev", "w1"] : ["dev", "w2"],
        controls: ["pkt", "content", "nocase", "mode"],
        entities: [
          ...base(hit ? { emphasis: "alert" } : {}),
          ...outFlows,
          ...(hit && !ips ? [tag("t-al", above(nids, 1.2), "경보", "bad")] : []),
        ],
        tiles: [
          spi(dirOk ? "일치" : "불일치", dirOk ? "res" : "warn"),
          dpi(!dirOk ? "비교 안 함" : pos >= 0 ? "일치" : "없음", hit ? "bad" : "res"),
          act(!hit ? `통과${quality}` : `${ips ? "Drop" : "경보"}${quality}`, hit ? (fp ? "warn" : "bad") : miss ? "warn" : "res"),
        ],
      },
    ];
  },
};

// =========================================================================== 6절 계층별 보안 솔루션 지도
const scene6: SceneDef = {
  badge: "정리",
  steps: () => {
    const l2 = (o: Opt = {}): Block => box("ly-l2", uv(-9, 0), [1.8, 1.8, 1.2], "l2", "L2 Ethernet", { sub: "프레임 · MAC 주소", labelPos: "front", ...o });
    const l3 = (o: Opt = {}): Block => box("ly-l3", uv(-3, 0), [1.8, 1.8, 1.2], "l3", "L3 IP", { sub: "패킷 · IP 주소", labelPos: "front", ...o });
    const l4 = (o: Opt = {}): Block => box("ly-l4", uv(3, 0), [1.8, 1.8, 1.2], "l4", "L4 TCP", { sub: "세그먼트 · 포트 번호", labelPos: "front", ...o });
    const l7 = (o: Opt = {}): Block => box("ly-l7", uv(9, 0), [1.8, 1.8, 1.2], "l7", "L7 HTTP · L5 SSL", { sub: "스트림 (소켓)", labelPos: "front", ...o });
    const ev: { id: string; name: string; sub: string; tone: Tone }[] = [
      { id: "ev-utm", name: "UTM", sub: "올인원", tone: "l3" },
      { id: "ev-mps", name: "MPS", sub: "IPS + Sandbox", tone: "l3" },
      { id: "ev-rep", name: "평판 시스템", sub: "클라우드 조회", tone: "l7" },
      { id: "ev-esm", name: "ESM", sub: "로그·헬스 체크", tone: "l7" },
      { id: "ev-siem", name: "SIEM", sub: "로그 상관 분석", tone: "l7" },
      { id: "ev-ai", name: "AI", sub: "탐지·룰 생성", tone: "warn" },
    ];
    const evB = ev.map((e, i) => box(e.id, uv(-10 + i * 4, 0), [1.4, 1.4, 1.0], e.tone, e.name, { sub: e.sub, labelPos: "front" }));
    return [
      {
        title: "계층과 식별자",
        body: "보안 장비는 어느 계층의 어떤 식별자를 보느냐로 정리된다. 데이터 단위는 감시 대상의 범위이고, 식별자는 판단의 핵심 키워드다.",
        changed: [["+", "L2 MAC · L3 IP · L4 포트"]],
        focus: ["ly-l2", "ly-l3", "ly-l4", "ly-l7"],
        entities: [l2(), l3(), l4(), l7()],
        tiles: [t("L2 식별자", "MAC 주소", "l2"), t("L3 식별자", "IP 주소", "l3"), t("L4 식별자", "포트 번호", "l4")],
      },
      {
        title: "수동적 보안",
        body: "L2~L5의 NAC·WIPS·망분리·방화벽·VPN은 운영 정책이 중심인 수동적 보안이다. 표준 NAC는 RADIUS 같은 인증 서버가 있고 인증을 통과해야 붙는다. 공통점은 아무도 Payload를 보지 않는다는 것이다.",
        changed: [["+", "NAC · WIPS · 망분리 · F/W · VPN"]],
        focus: ["ly-l2", "ly-l3", "ly-l4"],
        entities: [
          l2(),
          l3(),
          l4(),
          l7({ emphasis: "dim" }),
          tag("t-l2", above(l2(), 1.0), "NAC · WIPS", "l2"),
          tag("t-l3", above(l3(), 1.0), "망분리 · IPSec VPN", "l3"),
          tag("t-l4", above(l4(), 1.0), "Packet F/W · Screening", "l4"),
          tag("t-l7", above(l7(), 1.0), "SSL VPN", "l7"),
        ],
        tiles: [t("Payload를 보는 장비", "없음", "warn"), t("성격", "수동적(정책 중심)")],
      },
      {
        title: "능동적 보안",
        body: "Payload를 DPI로 보면서 Inline이면 IPS, Out of path면 NIDS다. IPS부터를 능동적 대응 체계로 본다. Screening router·패킷 필터링 F/W·IPS·VPN·WAF를 한 장비에 모은 것이 UTM이다.",
        key: "DPI를 하는 IPS부터 능동적 보안이다.",
        changed: [["+", "IPS · NIDS · WAF · UTM"]],
        focus: ["ly-l7"],
        entities: [
          l2({ emphasis: "dim" }),
          l3({ emphasis: "dim" }),
          l4({ emphasis: "dim" }),
          l7({ emphasis: "alert" }),
          tag("t-dpi", above(l7(), 1.0), "IPS · NIDS · WAF (DPI)", "bad"),
          tag("t-utm", above(l7(), 2.4), "UTM = 한 장비에 올인원", "l3"),
        ],
        tiles: [t("Payload를 보는 장비", "IPS부터", "bad"), t("성격", "능동적")],
      },
      {
        title: "이후의 진화",
        body: "IPS에 Sandbox를 더한 MPS는 강사가 끝내 실패했다고 평가했다. 이어 시그니처를 클라우드에 묻는 평판 시스템, 로그와 헬스 체크를 관리하는 ESM, 빅데이터 로그를 상관 분석하는 SIEM, 그리고 탐지와 룰 작성에 쓰는 AI가 나왔다.",
        key: "장비가 늘수록 로그가 쏟아지고, 그 로그를 관리·분석하는 체계가 다시 생겼다.",
        changed: [["+", "MPS → 평판 → ESM → SIEM → AI"]],
        focus: ev.map((e) => e.id),
        entities: [
          ...evB,
          ...evB.slice(0, -1).map((b, i) => pipe(`ev-p${i}`, b, evB[i + 1])),
          tag("t-mps", above(evB[1], 1.0), "강사: 끝내 실패", "warn"),
        ],
        tiles: [t("진화 단계", "6단계"), t("SIEM", "보안 정보·이벤트 관리")],
      },
    ];
  },
};

// =========================================================================== 7절 기업망 종합 구성 (실험)
type Sc = "web" | "attack" | "admin" | "staff" | "leak";
const E = {
  ext: uv(-12, 0),
  ips: uv(-7, 0),
  waf: uv(-2, 0),
  web: uv(3, 0),
  api: uv(3, 5),
  db: uv(8, 5),
  nids: uv(-7, 5),
  pc: uv(-12, 5),
  prx: uv(-7, 5),
  ifw: uv(-2, 5),
};
const ipsB = (o: Opt = {}): Block => box("ips", E.ips, [1.8, 1.8, 1.4], "l3", "IPS", { icon: "firewall", sub: "Inline", ...o });
const wafB = (o: Opt = {}): Block => box("waf", E.waf, [1.8, 1.8, 1.6], "l7", "WAF", { icon: "lb", sub: "5.5.5.x · Reverse Proxy", ...o });
const webB = (o: Opt = {}): Block => server("web", E.web, "웹 서버", { tone: "l7", sub: "172.16.0.100", ...o });
const apiB = (o: Opt = {}): Block => server("api", E.api, "API 서버", { tone: "l7", sub: "172.16.0.200", labelPos: "front", ...o });
const dbB = (o: Opt = {}): Block => db("db", E.db, "DB", { sub: "10.10.10.x:5432", labelPos: "front", ...o });
const nidsB = (o: Opt = {}): Block => box("nids", E.nids, [1.8, 1.8, 1.2], "l3", "NIDS", { icon: "server", sub: "Out of path", labelPos: "front", ...o });
const prxB = (o: Opt = {}): Block => proc("prx", E.prx, "내부 Proxy", { sub: "DLP · Virus wall", labelPos: "front", ...o });
const ifwB = (o: Opt = {}): Block => box("ifw", E.ifw, [1.8, 1.8, 1.4], "l3", "내부 F/W", { icon: "firewall", sub: "패킷 필터링", labelPos: "front", ...o });

const scene7: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "sc",
      label: "상황",
      options: [
        { value: "web", label: "외부 사용자 a.com" },
        { value: "attack", label: "외부 공격 패킷" },
        { value: "admin", label: "관리자 → DB" },
        { value: "staff", label: "직원 → DB" },
        { value: "leak", label: "직원 → 외부 업로드" },
      ],
    },
  ],
  defaults: { sc: "web" },
  steps: (p) => {
    const sc = (p.sc as Sc) || "web";
    if (sc === "web") {
      const ext = host("ext", E.ext, "외부 사용자", { sub: "a.com", labelPos: "front" });
      const base = (): Entity[] => [
        ext,
        ipsB(),
        wafB(),
        webB(),
        apiB(),
        dbB(),
        pipe("p1", ext, ipsB()),
        pipe("p2", ipsB(), wafB()),
        pipe("p3", wafB(), webB()),
        pipe("p4", wafB(), apiB()),
        pipe("p5", apiB(), dbB()),
      ];
      return [
        {
          title: "DNS 응답",
          body: "a.com의 DNS 응답은 웹 서버가 아니라 WAF의 공인 IP 5.5.5.x다. 사용자는 이 주소로 요청을 보내고, 요청은 인터넷 쪽 맨 앞의 Inline IPS를 먼저 만난다.",
          changed: [["+", "a.com → 5.5.5.x"]],
          focus: ["ext", "u1"],
          controls: ["sc"],
          entities: [...base(), wire("u1", ext, ipsB(), "req", "a.com → 5.5.5.x")],
          tiles: [t("현재 장비", "사용자"), t("공개 IP (예시)", "5.5.5.x", "l7")],
        },
        {
          title: "IPS: Bypass",
          body: "Inline IPS가 헤더와 Payload를 DPI로 시그니처와 비교한다. 일치하는 룰이 없어 Bypass한다.",
          changed: [["+", "IPS 통과"]],
          focus: ["ips", "u2"],
          controls: ["sc"],
          entities: [...base(), wire("u1", ext, ipsB(), "req", "a.com → 5.5.5.x"), wire("u2", ipsB(), wafB(), "res", "Bypass")],
          tiles: [t("현재 장비", "IPS", "l3"), t("판정", "통과", "res")],
        },
        {
          title: "WAF가 대신 접속",
          body: "Reverse proxy인 WAF가 TCP 연결을 받아 HTTP 내용을 검사한다. 정상이므로 자기가 웹 서버인 척하고, 내부 웹 서버에 새 연결로 요청을 보내 응답을 받는다. 웹·API 서버는 공인 IP가 필요 없어 172.16.0.x 사설 주소를 쓴다.",
          changed: [["+", "WAF → 웹 서버 (새 연결)"]],
          focus: ["waf", "u3"],
          controls: ["sc"],
          entities: [...base(), wire("u3", wafB(), webB(), "l4", "새 연결"), tag("t-waf", above(wafB(), 1.2), "사용자에겐 WAF가 웹 서버", "l7")],
          tiles: [t("현재 장비", "WAF", "l7"), t("판정", "통과", "res")],
        },
        {
          title: "API · DB",
          body: "화면이 API를 부르면 사용자는 다시 5.5.5.x로 요청하고 WAF가 API 서버로 넘긴다. DB와는 API 서버만 통신한다. 사용자는 웹·API·DB 서버의 실제 주소를 끝까지 모른다.",
          key: "WAF 하나가 웹이자 API 서버로 보인다.",
          changed: [["+", "WAF → API → DB"]],
          focus: ["api", "u4", "u5"],
          controls: ["sc"],
          entities: [...base(), wire("u4", wafB(), apiB(), "l4", "API 요청"), wire("u5", apiB(), dbB(), "req", "DB 질의")],
          tiles: [t("현재 장비", "API 서버", "l7"), t("DB와 통신하는 서버", "1대 (API)", "res")],
        },
      ];
    }
    if (sc === "attack") {
      const atk = attacker("ext", E.ext, "공격자", { labelPos: "front" });
      const base = (o: { ips?: Opt; nids?: Opt } = {}): Entity[] => [
        atk,
        ipsB(o.ips),
        wafB(),
        nidsB(o.nids),
        pipe("p1", atk, ipsB()),
        pipe("p2", ipsB(), wafB()),
        pipe("p3", ipsB(), nidsB(), { style: "dashed" }),
      ];
      return [
        {
          title: "공격 요청",
          body: "외부에서 5.5.5.x로 SQL 인젝션 문자열이 든 요청이 들어온다. 이 문자열은 IPS의 DPI 역할을 보여 주려고 넣은 예시다.",
          changed: [["+", "SQL 인젝션 요청"]],
          focus: ["ext", "a1"],
          controls: ["sc"],
          entities: [...base(), wire("a1", atk, ipsB(), "bad", "SQL 인젝션")],
          tiles: [t("현재 장비", "공격자", "bad"), t("판정", "—")],
        },
        {
          title: "IPS가 Drop",
          body: "DPI 결과 시그니처와 일치한다. Inline이므로 패킷을 다시 쓰지 않고 Drop한다.",
          changed: [["~", "IPS: Drop"]],
          focus: ["ips", "a1"],
          controls: ["sc"],
          entities: [...base({ ips: { emphasis: "alert" } }), wire("a1", atk, ipsB(), "bad", "Drop", { fail: true })],
          tiles: [t("현재 장비", "IPS", "l3"), t("판정", "Drop", "bad")],
        },
        {
          title: "NIDS 경보",
          body: "링크를 미러링해 같은 트래픽을 본 NIDS도 경보를 남긴다. ESM·SIEM이 이 로그를 모아 분석한다. NIDS는 Out of path라 차단은 하지 못하고 탐지만 한다.",
          key: "차단은 Inline IPS가, 탐지·경보는 Out of path NIDS가 맡는다.",
          changed: [["+", "NIDS 경보"]],
          focus: ["nids", "a2"],
          controls: ["sc"],
          entities: [
            ...base({ nids: { emphasis: "alert" } }),
            wire("a2", ipsB(), nidsB(), "warn", "미러링 복사본"),
            tag("t-al", above(nidsB(), 1.2), "경보", "bad"),
          ],
          tiles: [t("현재 장비", "NIDS", "l3"), t("판정", "경보만", "warn")],
        },
      ];
    }
    if (sc === "admin" || sc === "staff") {
      const ok = sc === "admin";
      const pc = host("pc", E.pc, ok ? "관리자 PC" : "직원 PC", { sub: ok ? "192.168.0.100" : "192.168.0.11", labelPos: "front" });
      const base = (o: Opt = {}): Entity[] => [pc, ifwB(o), dbB(), pipe("p1", pc, ifwB()), pipe("p2", ifwB(), dbB())];
      const first: Entity[] = [...base(), wire("d1", pc, ifwB(), "req", "TCP 5432")];
      if (ok) {
        return [
          {
            title: "5432 접속",
            body: "관리자 PC(192.168.0.100)가 DB 관리 도구로 10.10.10.x의 5432 포트에 접속하려 한다. DB에는 외부에서 닿지 않는 사설 주소를 준다.",
            changed: [["+", "관리자 → DB 5432"]],
            focus: ["pc", "d1"],
            controls: ["sc"],
            entities: first,
            tiles: [t("현재 장비", "관리자 PC"), t("판정", "—")],
          },
          {
            title: "인바운드 규칙",
            body: "내부 F/W의 인바운드 규칙은 출발지 192.168.0.100, TCP 5432를 허용한다. 내부 사용자도 방화벽 안쪽으로 들어오면 인바운드다.",
            changed: [["+", "규칙: 192.168.0.100 · TCP 5432 허용"]],
            focus: ["ifw", "d1"],
            controls: ["sc"],
            entities: [...base(), wire("d1", pc, ifwB(), "res", "허용"), tag("t-rule", above(ifwB(), 1.2), "허용: 192.168.0.100 · TCP 5432", "res")],
            tiles: [t("현재 장비", "내부 F/W", "l3"), t("판정", "허용", "res")],
          },
          {
            title: "DB 접속 성공",
            body: "관리 목적의 DB 접근은 이 IP만 가능하다.",
            key: "DB 관리 접근은 관리자 IP만 허용한다.",
            changed: [["+", "DB 접속 성공"]],
            focus: ["db", "d2"],
            controls: ["sc"],
            entities: [...base(), wire("d1", pc, ifwB(), "res", "허용"), wire("d2", ifwB(), dbB(), "res", "접속")],
            tiles: [t("현재 장비", "DB", "l7"), t("판정", "허용", "res")],
          },
        ];
      }
      return [
        {
          title: "5432 접속 시도",
          body: "직원 PC(192.168.0.11)가 같은 DB의 5432 포트로 접속을 시도한다.",
          changed: [["+", "직원 → DB 5432"]],
          focus: ["pc", "d1"],
          controls: ["sc"],
          entities: first,
          tiles: [t("현재 장비", "직원 PC"), t("판정", "—")],
        },
        {
          title: "허용 목록에 없음",
          body: "출발지 192.168.0.11은 허용 목록에 없다. 패킷 필터링 방화벽이 Drop한다.",
          key: "IP로 접근을 제한하면 허용 목록 밖의 PC는 막힌다.",
          changed: [["~", "내부 F/W: Drop"]],
          focus: ["ifw", "d1"],
          controls: ["sc"],
          entities: [...base({ emphasis: "alert" }), wire("d1", pc, ifwB(), "bad", "허용 목록에 없음", { fail: true })],
          tiles: [t("현재 장비", "내부 F/W", "l3"), t("판정", "Drop", "bad")],
        },
      ];
    }
    // leak
    const pc = host("pc", E.pc, "직원 PC", { sub: "192.168.0.12", labelPos: "front" });
    const ext = cloud("ext", E.ext, "외부 클라우드 드라이브");
    const base = (o: Opt = {}): Entity[] => [pc, prxB(o), ipsB(), ext, pipe("p1", pc, prxB()), pipe("p2", prxB(), ipsB()), pipe("p3", ipsB(), ext)];
    return [
      {
        title: "직접 나가기 막힘",
        body: "직원이 고객 명단 파일을 외부 클라우드 드라이브에 올리려 한다. 직원 PC가 인터넷으로 바로 나가는 것은 정책상 막혀 있다.",
        changed: [["+", "직접 접속 차단"]],
        focus: ["pc", "l1"],
        controls: ["sc"],
        entities: [...base(), wire("l1", pc, ipsB(), "bad", "직접 접속", { fail: true })],
        tiles: [t("현재 장비", "IPS", "l3"), t("판정", "Drop", "bad")],
      },
      {
        title: "Proxy 경유",
        body: "직원의 인터넷 접속은 Proxy를 통한 것만 허용한다. 업로드 요청이 내부 Proxy로 간다.",
        changed: [["+", "PC → Proxy"]],
        focus: ["prx", "l2"],
        controls: ["sc"],
        entities: [...base(), wire("l2", pc, prxB(), "req", "업로드 요청")],
        tiles: [t("현재 장비", "내부 Proxy", "l7"), t("판정", "검사 중", "warn")],
      },
      {
        title: "DLP 차단",
        body: "Proxy가 업로드 내용을 검사한다. 주민등록번호 패턴이 있어 DLP 정책으로 차단한다. 이 차단 사유는 DLP의 역할을 보여 주려고 넣은 예시다.",
        key: "내부 비밀 유출을 막는 Proxy가 DLP다.",
        changed: [["~", "Proxy: 업로드 차단"]],
        focus: ["prx", "l3"],
        controls: ["sc"],
        entities: [...base({ emphasis: "alert" }), wire("l2", pc, prxB(), "req", "업로드 요청"), wire("l3", prxB(), ipsB(), "bad", "주민번호 패턴 → 차단", { fail: true })],
        tiles: [t("현재 장비", "내부 Proxy", "l7"), t("판정", "차단", "bad")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const oms = server("oms", uv(-9, 0), "증권사 서버", { tone: "l7", sub: "주문 관리(OMS)", labelPos: "front" });
    const mid = server("mid", uv(0, 0), "중간 서버들", { tone: "l3", labelPos: "front" });
    const ex = server("ex", uv(9, 0), "한국거래소", { tone: "l7", sub: "EXTURE+", labelPos: "front" });
    const core = box("core", uv(-6, 0), [2.0, 2.0, 1.4], "l3", "EXTURE+ 코어", { icon: "server", sub: "C/C++ · 속도가 핵심", labelPos: "front" });
    const biz = box("biz", uv(6, 0), [2.0, 2.0, 1.4], "l7", "업무 규칙", { icon: "server", sub: "Java로 이전 중", labelPos: "front" });
    return [
      {
        title: "증권사와 거래소",
        body: "강사는 국내 거래소 시스템 구조(EXTURE+)와 SSL 통신을 먼저 공부하라고 했다. 증권사 서버는 대부분 여의도에 모여 있고 한국거래소와 광케이블로 연결돼 있으며, 주문 관리 서버(OMS)가 주문을 낸다. 이 설명은 강사의 경험담이라 공식 자료로 확인하지 못했다.",
        changed: [["+", "증권사 ↔ 거래소 · SSL"]],
        focus: ["oms", "ex", "q1"],
        entities: [oms, ex, mid, pipe("p1", oms, mid), pipe("p2", mid, ex), wire("q1", oms, mid, "l4", "광케이블 · SSL"), tag("t-ck", above(oms, 1.2), "강사 경험담 · 확인 필요", "warn")],
        tiles: [t("SSL 세션 수 (강사 설명)", "하루 1개", "warn"), t("지연 분석 단위", "나노초")],
      },
      {
        title: "구간 지연 분석",
        body: "강사는 중간 서버들 사이의 지연을 나노초 단위로 분석하는 일을 할 줄 알아야 한다고 했다. 약어와 의미(\"MSA\", Multi-Segment Analysis)는 강사 표현이며 공식 문서로 확인이 필요하다.",
        key: "고속 거래에서는 네트워크 자체보다 구간별 지연 분석이 핵심이다.",
        changed: [["+", "구간별 지연"]],
        focus: ["mid", "q1", "q2"],
        entities: [oms, mid, ex, pipe("p1", oms, mid), pipe("p2", mid, ex), wire("q1", oms, mid, "warn", "구간 지연"), wire("q2", mid, ex, "warn", "구간 지연")],
        tiles: [t("SSL 세션 수 (강사 설명)", "하루 1개", "warn"), t("지연 분석 단위", "나노초", "warn")],
      },
      {
        title: "Java와 Rust",
        body: "속도가 핵심인 EXTURE+ 코어는 C/C++로 개발됐고 이런 부분은 점점 Rust로 대체될 수 있다. Java로 옮기는 것은 대출 승인처럼 법령 절차를 룰로 돌리는 업무 규칙 쪽이다. 강사는 한국이 Java를 택한 이유는 모른다고 했다.",
        changed: [["+", "코어 = C/C++ · 업무 규칙 = Java"]],
        focus: ["core", "biz"],
        entities: [core, biz, tag("t-r", above(core, 1.0), "Rust로 대체될 수 있음", "warn"), tag("t-j", above(biz, 1.0), "고성능보다 로직이 중요", "l7")],
        tiles: [t("코어 언어", "C/C++", "l3"), t("업무 규칙 이전", "Java", "l7")],
      },
    ];
  },
};

// =========================================================================== 9절 수업 마무리
const scene9: SceneDef = {
  badge: "정리",
  steps: () => {
    const done = box("done", uv(0, 0), [2.4, 2.4, 1.4], "l7", "네트워크 과정 종료", { icon: "server", sub: "약 30시간 · 31강", labelPos: "front" });
    const next = [
      { id: "nx-wire", name: "패킷 분석", sub: "Wireshark 기반", tone: "l2" as Tone },
      { id: "nx-route", name: "라우팅 프로토콜", sub: "다음 학습", tone: "l3" as Tone },
      { id: "nx-ha", name: "고성능·고가용", sub: "시스템 설계 특성 분석", tone: "l4" as Tone },
      { id: "nx-sec", name: "네트워크 보안", sub: "다음 학습", tone: "l7" as Tone },
    ];
    const nb = next.map((n, i) => box(n.id, uv(-9 + i * 6, 0), [1.6, 1.6, 1.0], n.tone, n.name, { sub: n.sub, labelPos: "front" }));
    return [
      {
        title: "과정 종료",
        body: "약 30시간의 과정이 끝났다. 강사는 이후에도 질의응답으로 돕겠다며 수업을 마쳤다.",
        changed: [["+", "약 30시간 과정 종료"]],
        focus: ["done"],
        entities: [done],
        tiles: [t("과정 길이", "약 30시간"), t("마지막 강의", "31강")],
      },
      {
        title: "다음 학습 방향",
        body: "강의에서 읽지는 않았지만 슬라이드 282가 제시한 다음 학습 방향은 Wireshark 기반 패킷 분석, 라우팅 프로토콜, 고성능·고가용 시스템의 설계 특성 분석, 네트워크 보안이다.",
        key: "슬라이드가 제시한 다음 학습은 네 갈래다.",
        changed: [["+", "다음 학습 4가지"]],
        focus: next.map((n) => n.id),
        entities: nb,
        tiles: [t("다음 학습 방향", "4가지"), t("출처", "슬라이드 282")],
      },
    ];
  },
};

export const securitySolutions: LessonScenes = {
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
    "9": scene9,
  },
  fallback: {
    badge: "개념",
    steps: () => {
      const user = host("user", uv(-6, 0), "외부 사용자", { labelPos: "front" });
      const ips = box("ips", uv(0, 0), [1.8, 1.8, 1.4], "l3", "IPS", { icon: "firewall", sub: "Inline" });
      const web = server("web", uv(6, 0), "웹 서버", { tone: "l7" });
      return [
        {
          title: "보안 솔루션",
          body: "보안 솔루션은 어느 계층을 보는지, Inline·Out of path·Proxy 중 어떤 구조인지로 분류된다.",
          entities: [user, ips, web, pipe("p1", user, ips), pipe("p2", ips, web)],
          tiles: [t("장치 구조", "3가지")],
        },
      ];
    },
  },
};
