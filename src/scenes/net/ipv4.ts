// 7강 IPv4 주소 구조 — 절마다 장면, 장면마다 단계.
// 단계 하나 = 변화 하나. 바뀐 요소는 focus로 강조한다.
import type { Block, Entity, LessonScenes, SceneDef, Slot, Tone } from "../types";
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

/** prefix(8~32)를 점 표기 서브넷 마스크 문자열로 변환한다. */
function prefixToMask(prefix: number): string {
  const octets: number[] = [];
  for (let i = 0; i < 4; i++) {
    const bits = Math.max(0, Math.min(8, prefix - i * 8));
    octets.push(bits === 0 ? 0 : (0xff << (8 - bits)) & 0xff);
  }
  return octets.join(".");
}

/** 192.168.0.10에 prefix를 적용한 Network ID 문자열을 계산한다. */
function networkIdOf(ip: [number, number, number, number], prefix: number): string {
  const out = ip.map((octet, i) => {
    const bits = Math.max(0, Math.min(8, prefix - i * 8));
    const mask = bits === 0 ? 0 : (0xff << (8 - bits)) & 0xff;
    return octet & mask;
  });
  return out.join(".");
}

function formatCount(n: number): string {
  if (n >= 10_000_000) return `${(n / 10_000).toFixed(0)}만 개`;
  return `${n.toLocaleString("ko-KR")}개`;
}

// =========================================================================== 1절: 지난 시간 복습과 IPv4·IPv6
const scene1: SceneDef = {
  badge: "개념",
  steps: () => {
    const pc = host("pc", [-2.4, 5.4], "내 PC", { labelPos: "front" });
    const rA = router("isp-a", [0.6, 2.8], "ISP 라우터 A");
    const rB = router("isp-b", [3.0, 0.8], "ISP 라우터 B");
    const dns = server("dns", [2.6, 4.8], "DNS", { size: [1.5, 1.5, 1.7], tone: "l7", labelPos: "front" });
    const web = server("web", [6.0, -1.2], "웹 서버 (HTTP)", { labelPos: "front" });
    const links: Entity[] = [
      cable("c-ra", baseOf(pc), baseOf(rA)),
      cable("ra-rb", baseOf(rA), baseOf(rB)),
      cable("ra-dns", baseOf(rA), baseOf(dns), { style: "dashed" }),
      cable("rb-web", baseOf(rB), baseOf(web)),
    ];

    const v4Pool = box("v4-pool", [-0.6, 3.6, 0], [2.4, 2.0, 1.5], "l3", "IPv4 풀 (32비트)", {
      sub: "약 43억 개 · 고갈",
      labelPos: "front",
      emphasis: "alert",
      meter: { value: 98, max: 100, label: "98% 소진", tone: "bad" },
    });
    const v6Pool = box("v6-pool", [4.2, -0.4, 0], [2.4, 2.0, 2.2], "l4", "IPv6 풀 (128비트)", {
      sub: "사실상 무한 · 전환 더딤",
      labelPos: "front",
      meter: { value: 4, max: 100, label: "여유 충분", tone: "l4" },
    });
    const newHost = host("new-pc", [-2.6, 6.2], "새 호스트", { labelPos: "front" });

    return [
      {
        title: "라우터와 웹",
        body: "인터넷은 ISP가 가진 라우터의 거대한 집합체다. 서비스가 HTTP로 모이면서 DNS가 핵심이 됐고, 인터넷은 웹을 위한 인프라로 자리 잡았다.",
        changed: [["+", "ISP 라우터망 · DNS · HTTP 웹 서버"]],
        entities: [
          pc, rA, rB, dns, web, ...links,
          flow("http", [topOf(pc, 0.15), topOf(rA, 0.2), topOf(rB, 0.2), topOf(web, 0.15)], "req", "HTTP 요청"),
        ],
        tiles: [
          { label: "인터넷 본질", value: "라우터(ISP) 집합체", tone: "l3" },
          { label: "핵심 서비스", value: "HTTP · DNS", tone: "l7" },
        ],
      },
      {
        title: "v4와 v6",
        body: "IP에는 지금 쓰는 v4와 최신 v6가 있다. 30년 전부터 IPv4 고갈과 IPv6 시대가 예고됐지만, 현실에서는 여전히 IPv4를 쓰고 있다.",
        changed: [["+", "IPv4 (32비트) vs IPv6 (128비트)"]],
        focus: ["v4-pool", "v6-pool"],
        entities: [
          v4Pool, v6Pool,
          callout("lg-v4", [1.8, 4.0, 1.2], [2.4, 2.2, 2.3], "30년째 현역 (v4)", "warn"),
          callout("lg-v6", [6.6, 0.2, 1.8], [7.6, -0.8, 2.2], "최신 규격 (v6)", "l4"),
        ],
        tiles: [
          { label: "현재 주력", value: "IPv4 (32비트)", tone: "l3" },
          { label: "차세대", value: "IPv6 (128비트)", tone: "l4" },
        ],
      },
      {
        title: "소모되는 자원",
        body: "IP 주소는 금이나 기름이 아니어도 배정하면 써서 없어진다. 유일한 숫자를 호스트마다 하나씩 나눠 주기 때문에 남은 풀이 줄어든다.",
        key: "IP 주소는 유한한 숫자여서 배정할수록 고갈된다.",
        changed: [["+", "새 호스트가 IPv4 주소 1개 소비"]],
        focus: ["new-pc", "v4-pool"],
        entities: [
          newHost, v4Pool, v6Pool,
          cable("n-v4", baseOf(newHost), baseOf(v4Pool), { style: "dashed" }),
          flow("alloc", [topOf(v4Pool, 0.2), topOf(newHost, 0.15)], "bad", "유일 주소 1개 소모"),
        ],
        tiles: [
          { label: "IPv4 잔여 풀", value: "고갈 상태", tone: "bad" },
          { label: "핵심 질문", value: "왜 아직도 IPv4로 버틸까?", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 2절: IP 주소의 역할: 호스트 식별
const scene2: SceneDef = {
  badge: "개념",
  steps: () => {
    const net = cloud("net", [2.2, 2.2], "인터넷");
    const h1 = host("h1", [-2.2, 5.2], "호스트 A", { sub: "203.0.113.1", labelPos: "front", tone: "l3" });
    const h2 = host("h2", [2.2, 6.2], "호스트 B", { sub: "198.51.100.7", labelPos: "front", tone: "l3" });
    const h3 = server("h3", [6.0, -1.0], "호스트 C", { sub: "192.0.2.42", labelPos: "front" });
    const links: Entity[] = [
      cable("l1", baseOf(h1), baseOf(net)),
      cable("l2", baseOf(h2), baseOf(net)),
      cable("l3", baseOf(h3), baseOf(net)),
    ];
    const bits = shelf(
      "num-space",
      [-0.4, 2.6, 0],
      [
        { text: "0", tone: "paper" },
        { text: "1", tone: "l3" },
        { text: "2", tone: "l3" },
        { text: "...", tone: "neutral" },
        { text: "2^32−1", tone: "warn" },
      ],
      { cell: 1.25, label: "숫자 범위" },
    );

    return [
      {
        title: "유일한 식별자",
        body: "인터넷에 연결된 모든 호스트는 전 세계에서 유일하게(unique) 식별돼야 한다. 그 근거가 바로 IP 주소다.",
        changed: [["+", "호스트마다 서로 다른 IP 부여"]],
        entities: [
          net, h1, h2, h3, ...links,
          flow("to-c", [topOf(h1, 0.15), topOf(net, 0.25), topOf(h3, 0.15)], "req", "목적지 192.0.2.42"),
        ],
        tiles: [
          { label: "역할", value: "호스트 유일 식별", tone: "l3" },
          { label: "식별 범위", value: "전체 인터넷" },
        ],
      },
      {
        title: "중복되면 충돌",
        body: "만약 두 호스트가 같은 IP 주소를 가지면 인터넷은 패킷을 누구에게 보내야 할지 알 수 없다. 그래서 유일성이 반드시 지켜져야 한다.",
        changed: [["~", "호스트 B에 중복 IP 부여"], ["+", "전달 충돌 발생"]],
        focus: ["h1", "h2"],
        entities: [
          net,
          named(h1, "호스트 A", { sub: "203.0.113.1", tone: "bad", emphasis: "alert" }),
          named(h2, "호스트 B (충돌)", { sub: "203.0.113.1", tone: "bad", emphasis: "alert" }),
          h3, ...links,
          flow("dup-1", [topOf(h3, 0.15), topOf(net, 0.25), topOf(h1, 0.15)], "bad", "203.0.113.1?", { fail: true }),
          flow("dup-2", [topOf(net, 0.25), topOf(h2, 0.15)], "bad", "충돌!", { fail: true }),
        ],
        tiles: [
          { label: "충돌 상태", value: "같은 IP 두 대", tone: "bad" },
          { label: "결과", value: "목적지 판별 불가", tone: "bad" },
        ],
      },
      {
        title: "숫자와 경우의 수",
        body: "컴퓨터 안의 글자·픽셀·IP 주소는 모두 숫자다. 숫자로 표현되는 순간 비트 수에 따라 최대 범위와 경우의 수가 결정된다.",
        key: "식별자는 숫자이고, 숫자에는 반드시 범위와 경우의 수가 따른다.",
        changed: [["+", "비트 수 → 최대 경우의 수 (2^n)"]],
        focus: ["num-space"],
        entities: [
          bits,
          callout("lg-num", [5.6, 3.2, 0.3], [6.8, 2.0, 1.4], "IPv4 = 32비트 숫자 (약 43억 개)", "l3"),
        ],
        tiles: [
          { label: "본질", value: "숫자 (이진수)" },
          { label: "따라오는 것", value: "범위 · 경우의 수", tone: "l3" },
        ],
      },
    ];
  },
};

// =========================================================================== 3절: 32비트 구조와 주소 고갈
const scene3: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "nat",
      label: "공유기 (NAT)",
      options: [
        { value: "off", label: "없음 (1대 = 공인 IP 1개)" },
        { value: "on", label: "사용 (공인 IP 1개 공유)" },
      ],
    },
  ],
  defaults: { nat: "on" },
  steps: ({ nat }) => {
    const useNat = nat === "on";
    const octets = shelf(
      "octets",
      [-0.4, 2.4, 0],
      [
        { text: "192 (8b)", tone: "l3" },
        { text: "168 (8b)", tone: "l3" },
        { text: "0 (8b)", tone: "l3" },
        { text: "10 (8b)", tone: "l4" },
      ],
      { cell: 1.45, label: "IPv4 · 32비트" },
    );

    const pc1 = host("pc1", [-2.6, 5.4], "PC 1", { sub: useNat ? "192.168.0.2" : "공인 #1", labelPos: "front" });
    const pc2 = host("pc2", [-0.2, 6.4], "PC 2", { sub: useNat ? "192.168.0.3" : "공인 #2", labelPos: "front" });
    const pc3 = host("pc3", [2.4, 6.8], "PC 3", {
      sub: useNat ? "192.168.0.4" : "IP 없음!",
      labelPos: "front",
      tone: useNat ? "paper" : "bad",
      emphasis: useNat ? "normal" : "alert",
    });
    const gw = router("gw", [1.6, 2.6], "공유기 (NAT)", { sub: "공인 IP 1개만 사용", tone: "l3" });
    const isp = server("isp", [5.2, -1.0], "ISP 주소 풀", {
      labelPos: "front",
      sub: "남은 공인 IP: 2개",
      meter: {
        value: useNat ? 1 : 2,
        max: 2,
        label: useNat ? "1/2 사용" : "2/2 고갈",
        tone: useNat ? "l4" : "bad",
      },
      emphasis: useNat ? "normal" : "alert",
    });

    const poolFull = server("isp", [5.2, -1.0], "IANA · ISP 풀", {
      labelPos: "front",
      sub: "2^32 ≈ 42.9억 개",
      emphasis: "alert",
      meter: { value: 43, max: 43, label: "43억/43억 고갈", tone: "bad" },
    });

    return [
      {
        title: "8비트 × 4",
        body: "IPv4 주소는 8비트씩 4덩어리, 총 32비트다. 2의 32제곱은 약 42억 9천만으로, 직접 연결할 수 있는 컴퓨터의 최대치도 약 43억 대다.",
        changed: [["+", "32비트 (8비트 × 4옥텟)"]],
        focus: ["octets"],
        entities: [
          octets,
          callout("c-net", [1.8, 2.4, 0.5], [2.4, 0.2, 1.8], "앞 24비트 · Network ID", "l3"),
          callout("c-host", [4.8, 2.4, 0.5], [5.8, 0.8, 1.2], "뒤 8비트 · Host ID", "l4"),
        ],
        tiles: [
          { label: "길이", value: "32비트 (8b × 4)", tone: "l3" },
          { label: "최대 개수", value: "2^32 ≈ 42.9억 개" },
        ],
      },
      {
        title: "주소 고갈",
        body: "1970~80년대 8비트 CPU 시대에는 43억이 거대한 수였지만 PC와 스마트폰이 보급되며 이미 바닥났다. 새 호스트에 줄 공인 IP가 부족하다.",
        changed: [["~", "IANA(2011) · APNIC 일반 배정 종료"], ["+", "신규 할당 실패"]],
        focus: ["isp", "pc3"],
        entities: [
          named(pc1, "PC 1", { sub: "공인 #1" }),
          named(pc2, "PC 2", { sub: "공인 #2" }),
          named(pc3, "새 호스트", { sub: "할당 불가", tone: "bad", emphasis: "alert" }),
          poolFull,
          cable("p1-i", baseOf(pc1), baseOf(poolFull)),
          cable("p2-i", baseOf(pc2), baseOf(poolFull)),
          cable("p3-i", baseOf(pc3), baseOf(poolFull), { style: "bad" }),
          flow("fail-alloc", [topOf(pc3, 0.15), topOf(poolFull, 0.2)], "bad", "공인 IP 요청 거부", { fail: true }),
        ],
        tiles: [
          { label: "IPv4 풀", value: "이미 고갈", tone: "bad" },
          { label: "한계", value: "1대 = 1 IP 불가", tone: "bad" },
        ],
      },
      {
        title: "NAT로 버티기",
        body: useNat
          ? "공유기(NAT)에 공인 IP 하나만 주면 그 뒤의 여러 컴퓨터가 함께 인터넷을 쓴다. 고갈된 IPv4로 지금도 버티는 핵심 이유다."
          : "공유기 없이 호스트마다 공인 IP를 하나씩 쓰면 남은 풀(2개)이 곧바로 바닥나 PC 3은 인터넷에 붙지 못한다. 공유기를 켜서 비교해 보자.",
        key: "IPv4는 이미 고갈됐지만 NAT(공유기) 덕분에 주소 풀이 늘어난 것처럼 버틴다.",
        changed: useNat ? [["+", "공유기(NAT) 도입"], ["~", "공인 IP 소비 3 → 1개"]] : [["-", "공유기 제거"], ["~", "PC 3 연결 불가"]],
        controls: ["nat"],
        focus: useNat ? ["gw", "isp"] : ["pc3", "isp"],
        entities: useNat
          ? [
              plate("lan", [-3.2, 4.4], [7.6, 4.6], "l2", "공유기 내부 (사설 IP)"),
              pc1, pc2, pc3, gw, isp,
              cable("c1", baseOf(pc1), baseOf(gw)),
              cable("c2", baseOf(pc2), baseOf(gw)),
              cable("c3", baseOf(pc3), baseOf(gw)),
              cable("gw-isp", baseOf(gw), baseOf(isp)),
              flow("lan-up", [topOf(pc2, 0.15), topOf(gw, 0.2)], "l2", "사설 IP 3대"),
              flow("wan-up", [topOf(gw, 0.2), topOf(isp, 0.2)], "l4", "공인 IP 1개만 사용"),
            ]
          : [
              pc1, pc2, pc3, isp,
              cable("c1", baseOf(pc1), baseOf(isp)),
              cable("c2", baseOf(pc2), baseOf(isp)),
              cable("c3", baseOf(pc3), baseOf(isp), { style: "bad" }),
              flow("ok", [topOf(pc1, 0.15), topOf(isp, 0.2)], "l3", "공인 #1 사용"),
              flow("no", [topOf(pc3, 0.15), topOf(isp, 0.2)], "bad", "공인 IP 부족", { fail: true }),
            ],
        tiles: [
          { label: "필요 공인 IP", value: useNat ? "1개 (공유기)" : "3개 (부족)", tone: useNat ? "l4" : "bad" },
          { label: "연결된 PC", value: useNat ? "3 / 3대" : "2 / 3대", tone: useNat ? "l4" : "bad" },
        ],
      },
    ];
  },
};

// =========================================================================== 4절: Network ID와 Host ID
const scene4: SceneDef = {
  badge: "개념",
  steps: () => {
    const octets = shelf(
      "addr",
      [-0.6, 2.2, 0],
      [
        { text: "192", tone: "l3" },
        { text: "168", tone: "l3" },
        { text: "0", tone: "l3" },
        { text: "10", tone: "l4" },
      ],
      { cell: 1.4, label: "192.168.0.10" },
    );
    const r = router("r", [-1.6, 3.6], "라우터", { sub: "우편번호 확인" });
    const netZone = plate("net-zone", [1.6, -0.8], [5.8, 5.4], "l3", "네트워크 192.168.0 (우편번호)");
    const h10 = host("h10", [2.6, 0.4], "호스트 .10", { sub: "지번 10", tone: "l4", labelPos: "front" });
    const h11 = host("h11", [5.0, 2.2], "호스트 .11", { sub: "지번 11", labelPos: "front" });
    const sw1 = sw("sw1", [2.0, 3.0], "스위치");

    return [
      {
        title: "앞뒤로 분할",
        body: "32비트 IPv4 주소는 앞부분 Network ID와 뒷부분 Host ID로 나뉜다. 우편번호(동)와 지번(특정 집)의 관계와 같다.",
        changed: [["+", "Network ID (24비트) · Host ID (8비트)"]],
        focus: ["addr"],
        entities: [
          octets,
          callout("lg-net", [1.4, 2.2, 0.5], [1.8, -0.2, 1.9], "Network ID · 송파구 잠실동 (큰 범위)", "l3"),
          callout("lg-host", [4.3, 2.2, 0.5], [5.3, 0.8, 1.1], "Host ID · 지번 10 (특정 호스트)", "l4"),
        ],
        tiles: [
          { label: "Network ID", value: "192.168.0 (우편번호)", tone: "l3" },
          { label: "Host ID", value: ".10 (지번)", tone: "l4" },
        ],
      },
      {
        title: "네트워크 먼저",
        body: "택배가 우편번호로 동네부터 찾듯, 라우터는 먼저 Network ID(192.168.0)를 보고 해당 네트워크 구역으로 패킷을 보낸다.",
        changed: [["+", "Network ID 기준 1차 전달"]],
        focus: ["r", "net-zone"],
        entities: [
          netZone, r, sw1, h10, h11,
          cable("r-sw", baseOf(r), baseOf(sw1)),
          cable("sw-10", baseOf(sw1), baseOf(h10)),
          cable("sw-11", baseOf(sw1), baseOf(h11)),
          flow("step1", [topOf(r, 0.2), topOf(sw1, 0.2)], "l3", "1단계: 192.168.0 찾기"),
        ],
        tiles: [
          { label: "1단계", value: "Network ID로 구역 찾기", tone: "l3" },
          { label: "현재 대상", value: "192.168.0.0/24" },
        ],
      },
      {
        title: "호스트 찾기",
        body: "목적 네트워크에 도착하면 Host ID(.10)를 보고 정확한 컴퓨터에 전달한다. 한 옥텟은 0~255이며 0과 255는 특수 용도로 쓰인다.",
        key: "네트워크를 먼저 찾고(Network ID), 그 안에서 호스트를 찾는다(Host ID).",
        changed: [["+", "Host ID .10 최종 배달"]],
        focus: ["sw1", "h10"],
        entities: [
          netZone, r, sw1, h10, h11,
          cable("r-sw", baseOf(r), baseOf(sw1)),
          cable("sw-10", baseOf(sw1), baseOf(h10)),
          cable("sw-11", baseOf(sw1), baseOf(h11)),
          flow("step2", [topOf(sw1, 0.2), topOf(h10, 0.15)], "l4", "2단계: Host .10 배달"),
        ],
        tiles: [
          { label: "2단계", value: "Host ID로 최종 전달", tone: "l4" },
          { label: "옥텟 범위", value: "0~255 (0·255 예약)" },
        ],
      },
    ];
  },
};

// =========================================================================== 5절: 서브넷 마스크와 AND 연산
const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "maskMode",
      label: "마스크 방향",
      options: [
        { value: "net", label: "서브넷 마스크 (255.255.255.0)" },
        { value: "host", label: "반전 마스크 (0.0.0.255)" },
      ],
    },
  ],
  defaults: { maskMode: "net" },
  steps: ({ maskMode }) => {
    const isNet = maskMode === "net";
    const CELL = 1.3;
    const ipRow = shelf(
      "row-ip",
      [0, 0.2, 0],
      [
        { text: "192", tone: "l3" },
        { text: "168", tone: "l3" },
        { text: "0", tone: "l3" },
        { text: "10", tone: "l4" },
      ],
      { cell: CELL, label: "IP 주소" },
    );
    const maskSlots: Slot[] = isNet
      ? [
          { text: "255 (1)", tone: "l3" },
          { text: "255 (1)", tone: "l3" },
          { text: "255 (1)", tone: "l3" },
          { text: "0 (0)", tone: "neutral" },
        ]
      : [
          { text: "0 (0)", tone: "neutral" },
          { text: "0 (0)", tone: "neutral" },
          { text: "0 (0)", tone: "neutral" },
          { text: "255 (1)", tone: "l4" },
        ];
    const maskRow = shelf("row-mask", [0, 2.3, 0], maskSlots, {
      cell: CELL,
      label: isNet ? "Mask (AND)" : "반전 Mask",
    });
    const resSlots: Slot[] = isNet
      ? [
          { text: "192", tone: "l3" },
          { text: "168", tone: "l3" },
          { text: "0", tone: "l3" },
          { text: "0 (지움)", tone: "paper" },
        ]
      : [
          { text: "0 (지움)", tone: "paper" },
          { text: "0 (지움)", tone: "paper" },
          { text: "0 (지움)", tone: "paper" },
          { text: "10", tone: "l4" },
        ];
    const resRow = shelf("row-res", [0, 4.4, 0], resSlots, {
      cell: CELL,
      label: isNet ? "Network ID" : "Host ID",
    });

    const pc = host("pc", [-2.0, 5.0], "호스트", { sub: "192.168.0.10", labelPos: "front" });
    const fw = box("fw", [2.0, 2.0, 0], [1.8, 1.8, 1.4], "l3", "방화벽", {
      icon: "firewall",
      sub: "AND → 192.168.0.0?",
      labelPos: "front",
    });
    const srv = server("srv", [5.4, -1.0], "내부 서버", { labelPos: "front" });

    return [
      {
        title: "마스킹 원리",
        body: "비트 AND 연산은 1과 만나면 값을 그대로 유지하고, 0과 만나면 0으로 지운다(클리어). 255는 11111111(0xFF)이라 앞부분을 그대로 통과시킨다.",
        changed: [["+", "IP 192.168.0.10 · Mask 255.255.255.0"]],
        entities: [
          ipRow,
          shelf(
            "row-mask",
            [0, 2.3, 0],
            [
              { text: "255 (1)", tone: "l3" },
              { text: "255 (1)", tone: "l3" },
              { text: "255 (1)", tone: "l3" },
              { text: "0 (0)", tone: "neutral" },
            ],
            { cell: CELL, label: "Mask" },
          ),
          callout("lg-1", [1.8, 2.3, 0.4], [5.8, 0.2, 1.6], "255 = 11111111 → 값 유지", "l3"),
          callout("lg-0", [4.5, 2.3, 0.4], [5.8, 2.0, 0.8], "0 = 00000000 → 0으로 클리어", "neutral"),
        ],
        tiles: [
          { label: "1 AND x", value: "x (그대로)", tone: "l3" },
          { label: "0 AND x", value: "0 (클리어)" },
        ],
      },
      {
        title: "AND 결과 비교",
        body: isNet
          ? "IP와 255.255.255.0을 AND하면 뒤 8비트(Host ID)가 0으로 지워지고 Network ID인 192.168.0.0만 남는다."
          : "반대로 Network ID 쪽을 0, Host ID 쪽을 1(255)로 두고 AND하면 앞 24비트가 지워지고 Host ID인 10만 남는다.",
        key: "1은 통과, 0은 클리어. IP AND 서브넷 마스크 = Network ID.",
        changed: isNet ? [["~", "Host ID 클리어 → 192.168.0.0"]] : [["~", "Network ID 클리어 → 0.0.0.10"]],
        controls: ["maskMode"],
        focus: ["row-mask", "row-res"],
        entities: [
          ipRow, maskRow, resRow,
          flow("and-drop", [[2.6, 0.8, 0.4], [2.6, 2.9, 0.4], [2.6, 5.0, 0.4]], isNet ? "l3" : "l4", "비트 AND"),
        ],
        tiles: [
          { label: "적용 마스크", value: isNet ? "255.255.255.0" : "0.0.0.255" },
          { label: "추출 결과", value: isNet ? "192.168.0.0 (Net)" : "0.0.0.10 (Host)", tone: isNet ? "l3" : "l4" },
        ],
      },
      {
        title: "방화벽 비교",
        body: "방화벽 같은 통제 소프트웨어는 패킷의 IP를 마스크와 AND해 Host ID를 지운 뒤, 허용된 네트워크(192.168.0.0)와 일치하는지 빠르게 비교한다.",
        changed: [["+", "방화벽이 AND 결과로 허용 판단"]],
        focus: ["fw"],
        entities: [
          pc, fw, srv,
          cable("p-f", baseOf(pc), baseOf(fw)),
          cable("f-s", baseOf(fw), baseOf(srv)),
          flow("in", [topOf(pc, 0.15), topOf(fw, 0.2)], "req", "192.168.0.10"),
          flow("pass", [topOf(fw, 0.2), topOf(srv, 0.15)], "res", "192.168.0.0 일치 → 허용"),
        ],
        tiles: [
          { label: "실무 활용", value: "방화벽 · 라우터 대역 비교", tone: "l3" },
          { label: "판정", value: "허용 (대역 일치)", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 6절: CIDR 표기
const scene6: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "prefix", label: "CIDR 프리픽스 (/길이)", min: 8, max: 32, step: 1, unit: "비트" },
  ],
  defaults: { prefix: 24 },
  steps: ({ prefix }) => {
    const p = Number(prefix);
    const maskStr = prefixToMask(p);
    const netId = networkIdOf([192, 168, 0, 10], p);
    const totalIps = Math.pow(2, 32 - p);
    const hostCount = p === 32 ? 1 : p === 31 ? 2 : Math.max(0, totalIps - 2);

    const ipBox = box("old-ip", [-1.2, 3.8, 0], [2.2, 1.8, 1.2], "l3", "IP 주소", { sub: "192.168.0.10", labelPos: "front" });
    const maskBox = box("old-mask", [3.4, 0.6, 0], [2.4, 1.8, 1.2], "neutral", "서브넷 마스크", { sub: "255.255.255.0", labelPos: "front" });

    // 32비트를 4비트씩 8칸으로 표현해 /8~/32 경계가 선명히 움직이게 한다
    const bitSlots: Slot[] = Array.from({ length: 8 }, (_, i) => {
      const start = i * 4;
      const end = start + 4;
      if (p >= end) return { text: `${end}b`, tone: "l3" };
      if (p > start) return { text: `/${p}`, tone: "warn" };
      return { text: "H", tone: "l4" };
    });
    const bar = shelf("cidr-bar", [-1.0, 2.8, 0], bitSlots, { cell: 0.95, label: `32비트 (/${p})` });

    const sg = box("aws-sg", [4.6, -0.8, 0], [2.2, 2.0, 1.6], "l3", "AWS 보안 그룹", {
      icon: "firewall",
      sub: `${netId}/${p}`,
      labelPos: "front",
      meter: { value: p, max: 32, label: `Net ${p}b / Host ${32 - p}b`, tone: p === 32 ? "warn" : "l3" },
    });
    const client = host("src", [-2.2, 5.4], "접속 대역", { sub: `IP ${formatCount(totalIps)}`, labelPos: "front" });

    return [
      {
        title: "따로 쓰던 시절",
        body: "예전에는 IP 주소와 서브넷 마스크(255.255.255.0)를 두 줄로 따로 적었다. 길고 한눈에 네트워크 크기를 파악하기 번거로웠다.",
        changed: [["+", "IP와 서브넷 마스크 분리 표기"]],
        entities: [
          ipBox, maskBox,
          cable("pair", baseOf(ipBox), baseOf(maskBox), { style: "dashed", label: "함께 필요" }),
        ],
        tiles: [
          { label: "IP", value: "192.168.0.10" },
          { label: "서브넷 마스크", value: "255.255.255.0" },
        ],
      },
      {
        title: "슬래시 한 줄",
        body: "CIDR 표기는 왼쪽부터 Network ID가 몇 비트인지 슬래시(/) 뒤에 적는다. 255.255.255.0은 1이 24개이므로 192.168.0.10/24 한 줄로 끝난다.",
        changed: [["~", "192.168.0.10 + 255.255.255.0 → /24"]],
        focus: ["cidr-bar"],
        entities: [
          shelf(
            "cidr-bar",
            [-1.0, 2.8, 0],
            [
              { text: "4b", tone: "l3" }, { text: "8b", tone: "l3" }, { text: "12b", tone: "l3" },
              { text: "16b", tone: "l3" }, { text: "20b", tone: "l3" }, { text: "24b", tone: "l3" },
              { text: "H", tone: "l4" }, { text: "H", tone: "l4" },
            ],
            { cell: 0.95, label: "192.168.0.10/24" },
          ),
          callout("lg-p", [2.0, 2.8, 0.4], [3.2, 0.2, 1.8], "왼쪽 24비트 = Network ID", "l3"),
          callout("lg-h", [5.8, 2.8, 0.4], [6.8, 1.4, 1.2], "오른쪽 8비트 = Host ID", "l4"),
        ],
        tiles: [
          { label: "CIDR 표기", value: "192.168.0.10/24", tone: "l3" },
          { label: "의미", value: "앞 24비트가 Network ID" },
        ],
      },
      {
        title: "AWS 규칙 실험",
        body: p === 32
          ? `/32는 32비트 전체가 Network ID라 호스트 딱 1대(${netId})만 허용한다. AWS 보안 그룹에서 내 IP 하나만 열 때 자주 쓴다.`
          : `프리픽스를 /${p}로 맞추면 마스크는 ${maskStr}, 허용 범위는 ${netId}/${p}(호스트 ${formatCount(hostCount)})가 된다. 슬라이더로 범위를 조절해 보자.`,
        key: "AWS 인바운드·아웃바운드 규칙 등 실무 네트워크 설정은 모두 CIDR 표기를 쓴다.",
        changed: [["~", `프리픽스 /${p} · 마스크 ${maskStr}`]],
        controls: ["prefix"],
        focus: ["aws-sg", "cidr-bar"],
        entities: [
          client, bar, sg,
          cable("c-sg", baseOf(client), baseOf(sg), { style: "dashed" }),
          flow("sg-allow", [topOf(client, 0.15), [1.6, 2.0, 1.8], topOf(sg, 0.2)], p === 32 ? "warn" : "req", `허용 ${netId}/${p}`),
        ],
        tiles: [
          { label: "CIDR", value: `${netId}/${p}`, tone: "l3" },
          { label: "서브넷 마스크", value: maskStr },
          { label: "사용 가능 호스트", value: formatCount(hostCount), tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 7절: 옆길: 라우팅 루프와 32비트 정수
const scene7: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "loopMode",
      label: "루프 대응",
      options: [
        { value: "loop", label: "루프 방치 (순환 장애)" },
        { value: "cut", label: "논리 링크 차단 (해결)" },
      ],
    },
  ],
  defaults: { loopMode: "loop" },
  steps: ({ loopMode }) => {
    const isLoop = loopMode === "loop";
    const r1 = router("r1", [-2.6, 4.6], "라우터 1", { labelPos: "front" });
    const r2 = router("r2", [0.4, 2.8], "라우터 2", { emphasis: isLoop ? "alert" : "normal", tone: isLoop ? "bad" : "l3" });
    const r4 = router("r4", [3.4, 0.4], "라우터 4", { emphasis: isLoop ? "alert" : "normal", tone: isLoop ? "bad" : "l3" });
    const r5 = router("r5", [3.4, 4.8], "라우터 5", { emphasis: isLoop ? "alert" : "normal", tone: isLoop ? "bad" : "l3", labelPos: "front" });
    const dst = server("dst", [6.4, -1.6], "목적지", { labelPos: "front" });

    const r1n = router("r1", [-2.6, 4.6], "라우터 1", { labelPos: "front" });
    const r2n = router("r2", [0.4, 2.8], "라우터 2");
    const r4n = router("r4", [3.4, 0.4], "라우터 4");
    const r5n = router("r5", [3.4, 4.8], "라우터 5", { labelPos: "front" });

    const cBase: Entity[] = [
      cable("c12", baseOf(r1), baseOf(r2)),
      cable("c24", baseOf(r2), baseOf(r4)),
      cable("c45", baseOf(r4), baseOf(r5)),
      cable("c4d", baseOf(r4), baseOf(dst)),
    ];

    const int32 = box("int32", [-0.6, 3.6, 0], [2.4, 1.8, 1.4], "warn", "32비트 정수 (int)", {
      sub: "부호 있음 ≈ 21억 / 없음 ≈ 42.9억",
      labelPos: "front",
      meter: { value: 21, max: 21, label: "상한 도달", tone: "bad" },
    });
    const int64 = box("int64", [4.2, -0.4, 0], [2.4, 1.8, 2.3], "l4", "64비트 정수", {
      sub: "약 922경 (유튜브 전환)",
      labelPos: "front",
      meter: { value: 2, max: 100, label: "여유 무한급", tone: "l4" },
    });

    return [
      {
        title: "다음 홉 선택",
        body: "라우팅은 목적지가 저쪽일 때 인접 라우터 중 4번에게 줄지 5번에게 줄지 고르는 단순한 일이다. 한 홉씩 건네주며 목적지에 닿는다.",
        changed: [["+", "R1 → R2 → R4 → 목적지 정상 경로"]],
        entities: [
          r1n, r2n, r4n, r5n, dst, ...cBase,
          cable("c52", baseOf(r5), baseOf(r2), { style: "dashed" }),
          flow("hop", [topOf(r1n, 0.2), topOf(r2n, 0.2), topOf(r4n, 0.2), topOf(dst, 0.15)], "req", "다음 홉 선택 → 전달"),
        ],
        tiles: [
          { label: "라우팅 본질", value: "다음 홉(인접 라우터) 선택", tone: "l3" },
          { label: "경로", value: "R1 → R2 → R4 → 목적지" },
        ],
      },
      {
        title: "루프와 차단",
        body: isLoop
          ? "2번 → 4번 → 5번 → 다시 2번으로 패킷이 뱅글뱅글 도는 것이 라우팅 루프다. 목적지에 닿지 못하고 트래픽만 폭증한다."
          : "논리적으로 R5–R2 링크 하나를 끊으면 순환 고리가 사라진다. 패킷은 다시 R2 → R4를 거쳐 목적지에 정상 도달한다.",
        key: "네트워크 구성에서 가장 경계할 것은 루프이며, 논리적 링크 차단으로 고리를 끊는다.",
        changed: isLoop ? [["+", "R2 → R4 → R5 → R2 순환 루프"]] : [["-", "R5–R2 논리 링크 차단"], ["+", "목적지 정상 도달"]],
        controls: ["loopMode"],
        focus: isLoop ? ["r2", "r4", "r5"] : ["r2", "r4", "dst"],
        entities: [
          r1, r2, r4, r5, dst, ...cBase,
          cable("c52", baseOf(r5), baseOf(r2), { style: isLoop ? "bad" : "dashed", label: isLoop ? "루프 경로" : "논리 차단 (X)" }),
          isLoop
            ? flow("loop-f", [topOf(r2, 0.2), topOf(r4, 0.2), topOf(r5, 0.2), topOf(r2, 0.2)], "bad", "무한 루프!", { dur: 1.5 })
            : flow("fixed-f", [topOf(r1, 0.2), topOf(r2, 0.2), topOf(r4, 0.2), topOf(dst, 0.15)], "res", "정상 전달"),
        ],
        tiles: [
          { label: "루프 상태", value: isLoop ? "순환 장애 발생" : "링크 차단으로 해소", tone: isLoop ? "bad" : "res" },
          { label: "목적지 도달", value: isLoop ? "실패" : "성공", tone: isLoop ? "bad" : "res" },
        ],
      },
      {
        title: "32비트 정수의 한계",
        body: "32비트는 IPv4 크기이자 컴퓨팅 정수의 기준 크기였다. 유튜브 조회수가 부호 있는 32비트 상한(약 21억)에 가까워지자 64비트로 확장했다.",
        changed: [["~", "32비트 정수 상한 → 64비트 전환"]],
        focus: ["int32", "int64"],
        entities: [
          int32, int64,
          flow("upgrade", [topOf(int32, 0.2), topOf(int64, 0.2)], "l4", "64비트로 확장"),
        ],
        tiles: [
          { label: "부호 있는 32비트", value: "최대 2,147,483,647 (약 21억)", tone: "warn" },
          { label: "부호 없는 32비트", value: "최대 4,294,967,295 (약 42.9억)" },
        ],
      },
    ];
  },
};

// =========================================================================== 8절: 게이트웨이와 내부·외부
const scene8: SceneDef = {
  badge: "개념",
  steps: () => {
    const inside = plate("in-zone", [-3.4, 2.2], [6.4, 6.2], "l2", "내부 네트워크 (라우터 안쪽)");
    const outside = plate("out-zone", [3.4, -2.4], [5.4, 4.4], "l3", "외부 네트워크 (인터넷)");
    const pc = host("pc", [-2.6, 5.6], "내 PC", { sub: "NIC · MAC (48b)", icon: "nic", labelPos: "front" });
    const laptop = host("laptop", [0.4, 6.4], "노트북", { sub: "같은 내부망", labelPos: "front" });
    const l2 = sw("l2sw", [-0.4, 3.2], "L2 스위치", { sub: "MAC 스위칭" });
    const gw = router("gw", [2.6, 0.8], "라우터", { sub: "게이트웨이 (경계)" });
    const net = cloud("net", [4.8, -0.6], "인터넷");
    const naver = server("naver", [7.0, -2.0], "네이버", { labelPos: "front" });
    const base: Entity[] = [
      inside, outside, pc, laptop, l2, gw, net, naver,
      cable("c-pc", baseOf(pc), baseOf(l2)),
      cable("c-lt", baseOf(laptop), baseOf(l2)),
      cable("c-gw", baseOf(l2), baseOf(gw)),
      cable("c-net", baseOf(gw), baseOf(net)),
      cable("c-nv", baseOf(net), baseOf(naver)),
    ];

    return [
      {
        title: "안쪽과 바깥쪽",
        body: "PC는 L2 스위치를 거쳐 라우터로 이어지며, 이 라우터를 게이트웨이로 설정한다. 라우터를 기준으로 안쪽이 내부, 바깥이 외부다.",
        changed: [["+", "라우터 = 내부·외부 경계 (게이트웨이)"]],
        focus: ["gw", "in-zone", "out-zone"],
        entities: base,
        tiles: [
          { label: "게이트웨이", value: "외부로 나가는 문 (라우터)", tone: "l3" },
          { label: "L2 식별자", value: "NIC의 MAC 주소 (48비트)", tone: "l2" },
        ],
      },
      {
        title: "내부 유니캐스트",
        body: "같은 내부망에서 PC가 노트북에게 보낼 때는 L2 스위치가 MAC 주소로 바로 전달한다. 외부로 나가지 않는 내부 유니캐스트다.",
        changed: [["+", "PC → L2 스위치 → 노트북 (유니캐스트)"]],
        focus: ["pc", "l2sw", "laptop"],
        entities: [
          ...base,
          flow("uni", [topOf(pc, 0.15), topOf(l2, 0.2), topOf(laptop, 0.15)], "l2", "내부 유니캐스트"),
        ],
        tiles: [
          { label: "전송 방식", value: "유니캐스트 (1:1)", tone: "l2" },
          { label: "라우터 경유", value: "안 함 (내부 처리)" },
        ],
      },
      {
        title: "외부 요청",
        body: "네이버처럼 외부에 접속하면 트래픽은 내 PC에서 L2 스위치를 지나 게이트웨이(라우터)와 인터넷을 거쳐 네이버로 나간다.",
        changed: [["+", "PC → 게이트웨이 → 인터넷 → 네이버"]],
        focus: ["pc", "gw", "naver"],
        entities: [
          ...base,
          flow("req", [topOf(pc, 0.15), topOf(l2, 0.2), topOf(gw, 0.2), topOf(net, 0.2), topOf(naver, 0.15)], "req", "외부 요청"),
        ],
        tiles: [
          { label: "경로", value: "PC → L2 → 라우터 → 인터넷 → 네이버", tone: "req" },
        ],
      },
      {
        title: "응답은 역순",
        body: "네이버의 응답은 인터넷과 게이트웨이 라우터를 지나 L2 스위치를 통해 내 PC로 역순 복귀한다.",
        key: "PC는 라우터를 게이트웨이로 삼고, 라우터 안쪽이 내부·바깥이 외부다.",
        changed: [["+", "네이버 → 인터넷 → 라우터 → PC"]],
        focus: ["naver", "gw", "pc"],
        entities: [
          ...base,
          flow("res", [topOf(naver, 0.15), topOf(net, 0.2), topOf(gw, 0.2), topOf(l2, 0.2), topOf(pc, 0.15)], "res", "역순 응답"),
        ],
        tiles: [
          { label: "응답 경로", value: "네이버 → 인터넷 → 라우터 → L2 → PC", tone: "res" },
        ],
      },
    ];
  },
};

// =========================================================================== 9절: Broadcast 주소
const scene9: SceneDef = {
  badge: "문제",
  steps: () => {
    const bcastAddr = shelf(
      "bcast-addr",
      [-0.6, 2.4, 0],
      [
        { text: "192", tone: "l3" },
        { text: "168", tone: "l3" },
        { text: "0", tone: "l3" },
        { text: "255 (전부 1)", tone: "warn" },
      ],
      { cell: 1.45, label: "192.168.0.255/24" },
    );

    const lan = plate("lan", [-3.2, 1.4], [8.0, 6.2], "warn", "브로드캐스트 도메인 (192.168.0.0/24)");
    const sender = host("sender", [-2.4, 5.2], "송신 PC", { sub: ".10", labelPos: "front" });
    const l2 = sw("l2", [0.8, 3.4], "L2 스위치");
    const hA = host("h-a", [1.0, 6.0], "노트북 A", { sub: ".11", labelPos: "front" });
    const hB = host("h-b", [3.6, 4.6], "노트북 B", { sub: ".12", labelPos: "front" });
    const gw = router("gw", [3.8, 0.4], "라우터 (업링크)", { sub: "외부 차단 경계" });
    const ext = cloud("ext", [6.6, -1.6], "외부망");

    const netBase: Entity[] = [
      lan, sender, l2, hA, hB, gw, ext,
      cable("c-s", baseOf(sender), baseOf(l2)),
      cable("c-a", baseOf(l2), baseOf(hA)),
      cable("c-b", baseOf(l2), baseOf(hB)),
      cable("c-g", baseOf(l2), baseOf(gw)),
      cable("c-e", baseOf(gw), baseOf(ext), { style: "dashed" }),
    ];

    return [
      {
        title: "Host ID 전부 1",
        body: "방송(Broadcast) 주소는 Network ID를 그대로 두고 Host ID 비트를 모두 1로 채운 주소다. /24에서는 마지막 옥텟이 11111111, 즉 255다.",
        changed: [["+", "Host ID 8비트 = 11111111 (255)"]],
        focus: ["bcast-addr"],
        entities: [
          bcastAddr,
          callout("lg-n", [1.4, 2.4, 0.5], [1.8, 0.0, 1.9], "Network ID 유지 (192.168.0)", "l3"),
          callout("lg-b", [4.6, 2.4, 0.5], [5.8, 1.0, 1.2], "Host ID 전부 1 → 방송 주소 (.255)", "warn"),
        ],
        tiles: [
          { label: "방송 주소", value: "192.168.0.255/24", tone: "warn" },
          { label: "마지막 옥텟", value: "11111111₂ = 255" },
        ],
      },
      {
        title: "모두에게 확산",
        body: "목적지를 192.168.0.255로 보내면 L2 스위치가 같은 네트워크의 모든 노트북과 업링크 라우터까지 패킷을 한꺼번에 뿌린다.",
        changed: [["+", "같은 네트워크 전체로 동시 확산"]],
        focus: ["l2", "h-a", "h-b", "gw"],
        entities: [
          ...netBase,
          flow("b-a", [topOf(l2, 0.2), topOf(hA, 0.15)], "warn", "방송 → .11"),
          flow("b-b", [topOf(l2, 0.2), topOf(hB, 0.15)], "warn", "방송 → .12"),
          flow("b-g", [topOf(l2, 0.2), topOf(gw, 0.2)], "warn", "업링크 → 라우터"),
        ],
        tiles: [
          { label: "수신 대상", value: "같은 네트워크 전체", tone: "warn" },
          { label: "선택 여부", value: "수신자 거절 불가" },
        ],
      },
      {
        title: "효율 저하와 통제",
        body: "방송은 꼭 필요해 쓰지만 듣지 않아도 될 호스트까지 처리하게 만들어 항상 효율을 떨어뜨린다. 라우터가 바깥으로 못 넘어가게 도메인 범위를 통제한다.",
        key: "방송 주소(.255)는 필수 기능이지만 효율을 깎으므로 닿는 범위를 통제해야 한다.",
        changed: [["~", "내부 부하 증가 · 라우터에서 외부 차단"]],
        focus: ["gw", "h-a", "h-b"],
        entities: [
          lan, sender, l2,
          named(hA, "노트북 A", { sub: "불필요 처리", tone: "warn", meter: { value: 80, max: 100, label: "부하", tone: "warn" } }),
          named(hB, "노트북 B", { sub: "불필요 처리", tone: "warn", meter: { value: 80, max: 100, label: "부하", tone: "warn" } }),
          gw, ext,
          cable("c-s", baseOf(sender), baseOf(l2)),
          cable("c-a", baseOf(l2), baseOf(hA)),
          cable("c-b", baseOf(l2), baseOf(hB)),
          cable("c-g", baseOf(l2), baseOf(gw)),
          cable("c-e", baseOf(gw), baseOf(ext), { style: "bad" }),
          flow("stop", [topOf(gw, 0.2), topOf(ext, 0.2)], "bad", "라우터가 외부 차단", { fail: true }),
        ],
        tiles: [
          { label: "부작용", value: "네트워크 효율 저하", tone: "warn" },
          { label: "통제 방법", value: "라우터로 도메인 분리", tone: "l3" },
        ],
      },
    ];
  },
};

// =========================================================================== 10절: 클래스와 CIDR
const scene10: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "scheme",
      label: "할당 방식 (필요 호스트 500대)",
      options: [
        { value: "A", label: "A클래스 (/8)" },
        { value: "B", label: "B클래스 (/16)" },
        { value: "C", label: "C클래스 (/24)" },
        { value: "cidr", label: "CIDR (/23)" },
      ],
    },
  ],
  defaults: { scheme: "A" },
  steps: ({ scheme }) => {
    const s = String(scheme) as "A" | "B" | "C" | "cidr";
    const meta = {
      A: {
        label: "A클래스 (/8)",
        slots: [
          { text: "Net (8b)", tone: "l3" as Tone },
          { text: "Host", tone: "bad" as Tone },
          { text: "Host", tone: "bad" as Tone },
          { text: "Host (24b)", tone: "bad" as Tone },
        ],
        hosts: "약 1,677만 대",
        meterVal: 1,
        meterLabel: "0.003% 사용 · 극심한 낭비",
        meterTone: "bad" as Tone,
        desc: "A클래스 하나에 호스트 약 1,677만 개가 들어간다. 500대짜리 회사에 주면 99.99%가 버려져 극심한 낭비가 생긴다.",
      },
      B: {
        label: "B클래스 (/16)",
        slots: [
          { text: "Net", tone: "l3" as Tone },
          { text: "Net (16b)", tone: "l3" as Tone },
          { text: "Host", tone: "warn" as Tone },
          { text: "Host (16b)", tone: "warn" as Tone },
        ],
        hosts: "65,534대",
        meterVal: 4,
        meterLabel: "0.8% 사용 · 6.5만 개 낭비",
        meterTone: "warn" as Tone,
        desc: "B클래스는 65,534개 주소를 묶어 준다. 500대만 필요한 조직에는 여전히 6만 5천 개 이상이 남는다.",
      },
      C: {
        label: "C클래스 (/24)",
        slots: [
          { text: "Net", tone: "l3" as Tone },
          { text: "Net", tone: "l3" as Tone },
          { text: "Net (24b)", tone: "l3" as Tone },
          { text: "Host (8b)", tone: "warn" as Tone },
        ],
        hosts: "254대 (부족!)",
        meterVal: 100,
        meterLabel: "500대 수용 불가",
        meterTone: "bad" as Tone,
        desc: "C클래스는 최대 254대뿐이라 500대 회사는 한 블록에 담지 못한다. 고정 크기 A/B/C는 중간 규모에 맞추기 어렵다.",
      },
      cidr: {
        label: "CIDR (/23)",
        slots: [
          { text: "Net", tone: "l3" as Tone },
          { text: "Net", tone: "l3" as Tone },
          { text: "Net 23b", tone: "l3" as Tone },
          { text: "Host 9b", tone: "l4" as Tone },
        ],
        hosts: "510대 (딱 맞음)",
        meterVal: 98,
        meterLabel: "98% 활용 · 낭비 최소",
        meterTone: "l4" as Tone,
        desc: "CIDR(Classless)은 클래스 구분을 없애고 /23(510대)처럼 필요한 크기에 맞춰 유연하게 쪼개거나 묶는다.",
      },
    }[s];

    const clsBar = shelf("cls-bar", [-0.6, 2.8, 0], meta.slots, { cell: 1.4, label: meta.label });
    const org = box("org", [4.8, -0.4, 0], [2.2, 2.0, 1.6], meta.meterTone === "l4" ? "l4" : "paper", "필요 500대", {
      sub: `배정: ${meta.hosts}`,
      labelPos: "front",
      meter: { value: meta.meterVal, max: 100, label: meta.meterLabel, tone: meta.meterTone },
      emphasis: s === "A" || s === "C" ? "alert" : "normal",
    });

    const host32 = shelf(
      "host32",
      [-0.6, 2.4, 0],
      [
        { text: "172", tone: "l3" },
        { text: "16", tone: "l3" },
        { text: "45", tone: "l3" },
        { text: "25", tone: "l3" },
      ],
      { cell: 1.35, label: "172.16.45.25/32" },
    );
    const singleHost = host("single", [5.2, -0.6], "호스트 1대", { sub: "172.16.45.25", tone: "l3", labelPos: "front" });

    const homeRange = shelf(
      "home-24",
      [-1.0, 2.6, 0],
      [
        { text: ".0 Net", tone: "neutral" },
        { text: ".1 공유기", tone: "l3" },
        { text: ".2 ~ .11 (사용)", tone: "l4" },
        { text: ".12 ~ .254 (여유)", tone: "paper" },
        { text: ".255 방송", tone: "warn" },
      ],
      { cell: 1.45, label: "집 공유기 192.168.0.0/24" },
    );

    return [
      {
        title: "클래스 vs CIDR",
        body: meta.desc,
        key: "A/B/C 고정 클래스는 낭비가 심해 폐지됐고, 유연한 CIDR(Classless)로 바뀌었다.",
        changed: [["~", `${meta.label} · ${meta.hosts}`]],
        controls: ["scheme"],
        focus: ["cls-bar", "org"],
        entities: [
          clsBar, org,
          flow("assign", [[4.6, 3.4, 0.5], topOf(org, 0.2)], meta.meterTone, meta.hosts, { fail: s === "C" }),
        ],
        tiles: [
          { label: "방식", value: meta.label, tone: meta.meterTone },
          { label: "할당 가능", value: meta.hosts },
          { label: "효율", value: s === "cidr" ? "최적 (유연 분할)" : s === "C" ? "수용 불가" : "주소 낭비", tone: meta.meterTone },
        ],
      },
      {
        title: "/32 단일 호스트",
        body: "CIDR에서 /32는 32비트 전체가 Network ID라는 뜻이다. Host ID가 0비트이므로 정확히 호스트 한 대(172.16.45.25)만 가리킨다.",
        changed: [["+", "/32 = 호스트 1대 지목"]],
        focus: ["host32", "single"],
        entities: [
          host32, singleHost,
          flow("one", [[4.8, 3.0, 0.4], topOf(singleHost, 0.15)], "l3", "정확히 1대 지정"),
        ],
        tiles: [
          { label: "표기", value: "172.16.45.25/32", tone: "l3" },
          { label: "대상 수", value: "1대" },
        ],
      },
      {
        title: "집 공유기의 /24",
        body: "집 공유기는 보통 C클래스 흔적인 /24를 쓴다. .0(네트워크)과 .255(방송)를 빼면 최대 254대다. 10대만 써도 244개가 남지만 사설 IP라 낭비가 문제되지 않는다.",
        changed: [["+", ".0 · .255 제외 → 최대 254대"]],
        focus: ["home-24"],
        entities: [
          homeRange,
          callout("lg-0", [-0.3, 2.6, 0.4], [-0.4, 0.2, 1.9], ".0 = Network ID (할당 불가)", "neutral"),
          callout("lg-255", [5.5, 2.6, 0.4], [6.2, 0.8, 1.3], ".255 = Broadcast (할당 불가)", "warn"),
        ],
        tiles: [
          { label: "사용 가능 호스트", value: "254대 (256 − 2)", tone: "l4" },
          { label: "낭비 허용 이유", value: "중복 가능한 사설 IP" },
        ],
      },
    ];
  },
};

// =========================================================================== 11절: Public IP와 Private IP
const scene11: SceneDef = {
  badge: "비교",
  steps: () => {
    const net = cloud("net", [2.6, -0.4], "퍼블릭 인터넷");
    const rA = router("r-a", [-0.6, 2.0], "우리집 공유기", { sub: "공인 203.0.113.5", tone: "l3" });
    const rB = router("r-b", [5.2, 2.0], "옆집 공유기", { sub: "공인 198.51.100.9", tone: "l3" });
    const homeA = plate("home-a", [-3.2, 3.6], [4.2, 3.8], "l2", "우리집 사설망");
    const homeB = plate("home-b", [3.0, 3.6], [4.2, 3.8], "l2", "옆집 사설망");
    const pcA = host("pc-a", [-2.2, 4.8], "우리집 PC", { sub: "사설 192.168.0.2", labelPos: "front" });
    const pcB = host("pc-b", [4.2, 4.8], "옆집 PC", { sub: "사설 192.168.0.2", labelPos: "front" });
    const base: Entity[] = [
      homeA, homeB, net, rA, rB, pcA, pcB,
      cable("a-net", baseOf(rA), baseOf(net)),
      cable("b-net", baseOf(rB), baseOf(net)),
      cable("pa-ra", baseOf(pcA), baseOf(rA)),
      cable("pb-rb", baseOf(pcB), baseOf(rB)),
    ];

    const bandA = box("band-a", [0, 0, 0], [4.6, 2.6, 0.55], "l2", undefined, { footprint: false });
    const bandB = box("band-b", [0, 0, 1.2], [4.6, 2.6, 0.55], "l3", undefined, { footprint: false });
    const bandC = box("band-c", [0, 0, 2.4], [4.6, 2.6, 0.55], "l4", undefined, { footprint: false });

    return [
      {
        title: "공인 IP = 유일",
        body: "공인 IP(퍼블릭·글로벌 IP)는 인터넷에 직접 노출되는 주소로 전 세계에서 유일해야 한다. 공유기는 이 공인 IP 하나를 내부 기기들이 나눠 쓰게 한다.",
        changed: [["+", "우리집 203.0.113.5 · 옆집 198.51.100.9"]],
        focus: ["net", "r-a", "r-b"],
        entities: [
          ...base,
          flow("pub", [topOf(rA, 0.2), topOf(net, 0.25), topOf(rB, 0.2)], "l3", "유일한 공인 IP"),
        ],
        tiles: [
          { label: "공인 IP", value: "Public = Global (전역 유일)", tone: "l3" },
          { label: "공유기 역할", value: "공인 IP 1개 공유" },
        ],
      },
      {
        title: "사설 IP = 중복 가능",
        body: "사설 IP(Private IP)는 공유기(NAT) 안쪽에서만 쓰는 주소다. 우리집 PC와 옆집 PC가 똑같이 192.168.0.2를 써도 서로 격리돼 충돌하지 않는다.",
        changed: [["+", "양쪽 집 모두 192.168.0.2 사용"]],
        focus: ["pc-a", "pc-b", "home-a", "home-b"],
        entities: [
          ...base,
          tag("same-a", above(pcA, 0.9), "192.168.0.2", "l2"),
          tag("same-b", above(pcB, 0.9), "192.168.0.2", "l2"),
        ],
        tiles: [
          { label: "사설 IP", value: "공유기 내부 전용 · 중복 가능", tone: "l2" },
          { label: "인터넷 사용", value: "직접 유통 불가", tone: "bad" },
        ],
      },
      {
        title: "사설 대역 3종",
        body: "인터넷 표준으로 예약된 사설 대역은 세 가지다. A클래스 대역 10.0.0.0/8, B클래스 대역 172.16.0.0/12, 가정에서 흔한 C클래스 대역 192.168.0.0/16이다.",
        key: "공인 IP는 인터넷에서 유일하고, 사설 IP(10/8 · 172.16/12 · 192.168/16)는 NAT 내부에서만 쓴다.",
        changed: [["+", "사설 IP 3대 예약 대역 정리"]],
        entities: [
          bandA, bandB, bandC,
          callout("lg-c", [4.6, 0.3, 2.65], [6.0, -0.7, 2.65], "192.168.0.0/16 (C 대역 · 가정용)", "l4"),
          callout("lg-b", [4.6, 0.3, 1.45], [6.0, -0.7, 1.45], "172.16.0.0/12 (B 대역 · 172.16~31)", "l3"),
          callout("lg-a", [4.6, 0.3, 0.25], [6.0, -0.7, 0.25], "10.0.0.0/8 (A 대역 · 대규모 사내망)", "l2"),
        ],
        tiles: [
          { label: "A 사설", value: "10.0.0.0/8", tone: "l2" },
          { label: "B 사설", value: "172.16.0.0/12", tone: "l3" },
          { label: "C 사설", value: "192.168.0.0/16", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 12절: 사설 IP로 인터넷이 되는 이유: NAT
const scene12: SceneDef = {
  badge: "과정",
  steps: () => {
    const lan = plate("lan", [-3.4, 3.6], [4.2, 3.6], "l2", "내부 LAN (사설)");
    const pc = host("pc", [-2.4, 4.8], "내 PC", { sub: "192.168.0.2", labelPos: "front" });
    const nat = router("nat", [0.8, 2.4], "공유기 (NAT)", { sub: "203.0.113.5", tone: "l3" });
    const isp = router("isp", [3.6, 0.2], "ISP 라우터", { sub: "사설 IP 차단" });
    const web = server("web", [6.4, -2.0], "웹 서버", { labelPos: "front" });
    const base: Entity[] = [
      lan, pc, nat, isp, web,
      cable("c1", baseOf(pc), baseOf(nat)),
      cable("c2", baseOf(nat), baseOf(isp)),
      cable("c3", baseOf(isp), baseOf(web)),
    ];

    return [
      {
        title: "사설 IP는 폐기",
        body: "퍼블릭 인터넷 라우터에는 사설 대역 IP 패킷을 유통하지 않는다는 공통 규칙이 있다. 192.168.0.2가 그대로 인터넷에 나가면 즉시 버려진다.",
        changed: [["+", "사설 IP 패킷 → ISP 라우터에서 폐기"]],
        focus: ["isp"],
        entities: [
          ...base,
          flow("drop", [topOf(pc, 0.15), topOf(nat, 0.2), topOf(isp, 0.2)], "bad", "src 192.168.0.2 → 폐기", { fail: true }),
        ],
        tiles: [
          { label: "출발지 IP", value: "192.168.0.2 (사설)", tone: "bad" },
          { label: "인터넷 라우터", value: "유통 거부 (드롭)", tone: "bad" },
        ],
      },
      {
        title: "NAT 주소 변환",
        body: "그래서 공유기의 NAT(Network Address Translation)가 출발지 사설 IP를 공유기의 공인 IP(203.0.113.5)로 바꿔 내보낸다.",
        changed: [["~", "src: 192.168.0.2 → 203.0.113.5"]],
        focus: ["nat"],
        entities: [
          ...base,
          flow("lan-f", [topOf(pc, 0.15), topOf(nat, 0.2)], "l2", "src 192.168.0.2"),
          tag("tr", above(nat, 1.0), "NAT 변환 (신분 세탁)", "warn"),
        ],
        tiles: [
          { label: "변환 전", value: "192.168.0.2", tone: "l2" },
          { label: "변환 후", value: "203.0.113.5 (공인)", tone: "l3" },
        ],
      },
      {
        title: "인터넷 유통 성공",
        body: "출발지가 공인 IP로 바뀌었으므로 ISP 라우터는 정상 패킷으로 보고 웹 서버까지 배달한다. 웹 서버는 공유기의 공인 IP가 접속한 것으로 본다.",
        changed: [["+", "공인 IP로 웹 서버 도달"]],
        focus: ["nat", "isp", "web"],
        entities: [
          ...base,
          flow("wan-f", [topOf(nat, 0.2), topOf(isp, 0.2), topOf(web, 0.15)], "req", "src 203.0.113.5 → 통과"),
        ],
        tiles: [
          { label: "서버가 보는 IP", value: "203.0.113.5 (공유기)", tone: "l3" },
          { label: "유통 결과", value: "정상 도달", tone: "res" },
        ],
      },
      {
        title: "응답 역변환",
        body: "웹 서버가 203.0.113.5로 응답을 보내면 공유기가 기록을 보고 목적지를 다시 192.168.0.2로 되돌려 내 PC에 전달한다.",
        key: "인터넷 라우터는 사설 IP를 유통하지 않으며, NAT가 공인 IP로 바꿔 주고 되돌린다.",
        changed: [["~", "dst: 203.0.113.5 → 192.168.0.2"]],
        focus: ["nat", "pc"],
        entities: [
          ...base,
          flow("back-wan", [topOf(web, 0.15), topOf(isp, 0.2), topOf(nat, 0.2)], "res", "dst 203.0.113.5"),
          flow("back-lan", [topOf(nat, 0.2), topOf(pc, 0.15)], "l4", "dst 192.168.0.2"),
        ],
        tiles: [
          { label: "역변환", value: "공인 → 사설 IP 복원", tone: "res" },
          { label: "같은 기술", value: "목적에 따라 변환 vs 위변조" },
        ],
      },
    ];
  },
};

// =========================================================================== 13절: Loopback 주소
const scene13: SceneDef = {
  badge: "과정",
  steps: () => {
    const hw = box("hw", [0, 0, 0], [5.2, 3.6, 0.55], "neutral", undefined, { footprint: false });
    const nic = box("nic", [1.9, 1.1, 0.55], [1.4, 1.4, 0.45], "l2", "NIC", {
      icon: "nic",
      sub: "MAC 주소",
      footprint: false,
    });
    const ker = box("kernel", [0, 0, 1.4], [5.2, 3.6, 0.55], "l3", undefined, { footprint: false });
    const usr = box("user", [0, 0, 2.7], [5.2, 3.6, 0.35], "l7", undefined, { footprint: false });
    const browser = proc("browser", [0.5, 1.2, 3.05], "브라우저");
    const node = proc("node", [3.5, 1.2, 3.05], "Node.js");
    const s3000 = sock("sock3000", [2.1, 1.25, 3.05], ":3000");

    const lg = (id: string, z: number, text: string, tone: Tone): Entity =>
      callout(id, [5.2, 0.3, z], [6.6, -0.7, z], text, tone);
    const floors: Entity[] = [
      hw, nic, ker, usr,
      lg("lg-usr", 2.9, "유저 모드 (브라우저 · Node.js)", "l7"),
      lg("lg-ker", 1.65, "커널 · IP 계층 (IP 주소 위치)", "l3"),
      lg("lg-hw", 0.3, "하드웨어 · NIC (MAC 주소 위치)", "l2"),
    ];

    return [
      {
        title: "로컬 서버 실행",
        body: "npm run dev로 Node.js를 실행하면 3000번 포트 소켓에 바인딩된다. 하드웨어 NIC에는 MAC 주소가, 커널 IP 계층에는 IP 주소가 자리한다.",
        changed: [["+", "Node.js :3000 소켓 바인딩"]],
        focus: ["node", "sock3000"],
        entities: [...floors, browser, node, s3000],
        tiles: [
          { label: "MAC 주소 위치", value: "NIC (하드웨어)", tone: "l2" },
          { label: "IP 주소 위치", value: "커널 IP 계층", tone: "l3" },
        ],
      },
      {
        title: "localhost 접속",
        body: "브라우저에서 localhost:3000(127.0.0.1:3000)으로 접속하면 요청 패킷이 유저 모드에서 커널 TCP/IP 스택으로 내려간다.",
        changed: [["+", "브라우저 → 127.0.0.1:3000 요청"]],
        focus: ["browser", "kernel"],
        entities: [
          ...floors, browser, node, s3000,
          flow("down", [topOf(browser, 0.05), [1.05, 1.75, 2.3], [1.05, 1.75, 1.95]], "req", "127.0.0.1:3000"),
        ],
        tiles: [
          { label: "목적지", value: "127.0.0.1 (localhost)", tone: "l3" },
          { label: "예약 대역", value: "127.0.0.0/8 (IPv6 ::1)" },
        ],
      },
      {
        title: "IP 계층 U턴",
        body: "IP 계층이 목적지 127.0.0.1(자기 자신)을 확인하면 하드웨어 NIC로 내보내지 않고 그 자리에서 위로 되돌려 3000번 포트 프로세스에 전달한다.",
        key: "127.0.0.1(루프백) 패킷은 NIC로 나가지 않고 커널 IP 계층에서 되돌아온다.",
        changed: [["+", "IP 계층 U턴 → Node.js :3000 도달"], ["-", "NIC 미경유"]],
        focus: ["kernel", "sock3000", "node"],
        entities: [
          hw,
          { ...nic, emphasis: "dim" },
          ker, usr,
          lg("lg-usr", 2.9, "유저 모드 (브라우저 · Node.js)", "l7"),
          lg("lg-ker", 1.65, "커널 · IP 계층 (여기서 U턴!)", "l3"),
          lg("lg-hw", 0.3, "하드웨어 · NIC (나가지 않음)", "neutral"),
          browser, node, s3000,
          flow(
            "uturn",
            [topOf(browser, 0.05), [1.05, 1.75, 1.95], [2.6, 1.75, 1.95], topOf(s3000, 0.05), topOf(node, 0.05)],
            "l4",
            "IP 계층 루프백 (NIC 미경유)",
          ),
        ],
        tiles: [
          { label: "되돌아오는 층", value: "커널 IP 계층", tone: "l3" },
          { label: "NIC 통과 여부", value: "통과 안 함", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 14절: Multicast와 IGMP
const scene14: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "igmp",
      label: "공유기 IGMP 지원",
      options: [
        { value: "on", label: "IGMP 지원 (정상)" },
        { value: "off", label: "IGMP 미지원 (IPTV 장애)" },
      ],
    },
  ],
  defaults: { igmp: "on" },
  steps: ({ igmp }) => {
    const ok = igmp === "on";
    const tvSrv = server("tv-srv", [5.6, -1.4], "IPTV 서버", { sub: "239.1.1.1 (멀티캐스트)", labelPos: "front" });
    const gw = router("gw", [2.2, 1.6], "공유기", {
      sub: ok ? "IGMP 처리 가능" : "IGMP 미지원",
      tone: ok ? "l3" : "bad",
      emphasis: ok ? "normal" : "alert",
    });
    const tv1 = host("tv1", [-2.2, 4.4], "IPTV 1", { sub: "그룹 가입", tone: ok ? "l4" : "bad", labelPos: "front" });
    const tv2 = host("tv2", [0.6, 6.2], "IPTV 2", { sub: "그룹 가입", tone: ok ? "l4" : "bad", labelPos: "front" });
    const game = host("game", [4.2, 5.6], "게임 PC", { sub: "미가입 (유니캐스트)", labelPos: "front" });
    const links: Entity[] = [
      cable("s-g", baseOf(tvSrv), baseOf(gw)),
      cable("g-t1", baseOf(gw), baseOf(tv1), { style: ok ? "cable" : "bad" }),
      cable("g-t2", baseOf(gw), baseOf(tv2), { style: ok ? "cable" : "bad" }),
      cable("g-gm", baseOf(gw), baseOf(game)),
    ];

    const cmp = shelf(
      "cast-cmp",
      [-0.8, 2.6, 0],
      [
        { text: "유니캐스트 (1:1)", tone: "l3" },
        { text: "멀티캐스트 (1:그룹)", tone: "l4" },
        { text: "브로드캐스트 (1:전체)", tone: "warn" },
      ],
      { cell: 2.1, label: "전송 방식" },
    );

    return [
      {
        title: "IGMP 그룹 가입",
        body: "멀티캐스트는 그룹에 가입한 수신자에게만 보내는 방송이다. IPTV 셋톱박스가 IGMP 프로토콜로 공유기에 방송 그룹(239.1.1.1) 가입을 알린다.",
        changed: [["+", "IPTV 1·2가 IGMP 그룹 가입"], ["~", "게임 PC는 미가입"]],
        focus: ["tv1", "tv2", "gw"],
        entities: [
          tvSrv, router("gw", [2.2, 1.6], "공유기", { sub: "IGMP 그룹 관리" }),
          host("tv1", [-2.2, 4.4], "IPTV 1", { sub: "그룹 가입", tone: "l4", labelPos: "front" }),
          host("tv2", [0.6, 6.2], "IPTV 2", { sub: "그룹 가입", tone: "l4", labelPos: "front" }),
          game,
          cable("s-g", baseOf(tvSrv), baseOf(gw)),
          cable("g-t1", baseOf(gw), baseOf(tv1)),
          cable("g-t2", baseOf(gw), baseOf(tv2)),
          cable("g-gm", baseOf(gw), baseOf(game)),
          flow("j1", [topOf(tv1, 0.15), topOf(gw, 0.2)], "l4", "IGMP Join"),
          flow("j2", [topOf(tv2, 0.15), topOf(gw, 0.2)], "l4", "IGMP Join"),
        ],
        tiles: [
          { label: "그룹 가입", value: "IGMP 프로토콜", tone: "l4" },
          { label: "멀티캐스트 대역", value: "224.0.0.0/4" },
        ],
      },
      {
        title: "공유기와 IPTV",
        body: ok
          ? "IGMP를 지원하는 공유기는 멀티캐스트 방송을 가입한 IPTV 1·2에만 정확히 전달하고, 미가입 게임 PC에는 보내지 않는다."
          : "공유기가 IGMP를 처리하지 못하면 게임 PC(유니캐스트)는 정상 작동해도 IPTV 방송은 끊긴다. 공유기 교체 후 IPTV가 안 나오는 흔한 원인이다.",
        key: "멀티캐스트는 가입한 그룹에만 전송하며, IPTV 시청에는 공유기의 IGMP 지원이 필수다.",
        changed: ok ? [["+", "가입한 IPTV 1·2에만 방송 전달"]] : [["+", "IPTV 수신 실패 · 게임 PC만 정상"]],
        controls: ["igmp"],
        focus: ok ? ["gw", "tv1", "tv2"] : ["gw", "tv1", "game"],
        entities: [
          tvSrv, gw, tv1, tv2, game, ...links,
          ok
            ? flow("m1", [topOf(tvSrv, 0.15), topOf(gw, 0.2), topOf(tv1, 0.15)], "l4", "IPTV 방송")
            : flow("m1-f", [topOf(tvSrv, 0.15), topOf(gw, 0.2), topOf(tv1, 0.15)], "bad", "IGMP 미처리", { fail: true }),
          ok
            ? flow("m2", [topOf(gw, 0.2), topOf(tv2, 0.15)], "l4", "IPTV 방송")
            : flow("gm-ok", [topOf(tvSrv, 0.15), topOf(gw, 0.2), topOf(game, 0.15)], "res", "게임(유니캐스트)은 정상"),
        ],
        tiles: [
          { label: "IPTV 상태", value: ok ? "정상 시청" : "화면 안 나옴", tone: ok ? "l4" : "bad" },
          { label: "게임 PC", value: "정상 (유니캐스트)", tone: "res" },
        ],
      },
      {
        title: "세 전송 방식 비교",
        body: "멀티캐스트는 유니캐스트(1:1)와 브로드캐스트(1:전체)의 중간이다. 듣는 쪽이 가입 여부로 선택할 수 있으며 대역은 224.0.0.0 ~ 239.255.255.255다.",
        changed: [["+", "유니 · 멀티 · 브로드캐스트 비교"]],
        focus: ["cast-cmp"],
        entities: [
          cmp,
          callout("lg-m", [2.4, 2.6, 0.4], [3.6, 0.2, 1.8], "224.0.0.0 ~ 239.255.255.255 (224.0.0.0/4)", "l4"),
        ],
        tiles: [
          { label: "브로드캐스트", value: "선택 불가 · 전체 전송", tone: "warn" },
          { label: "멀티캐스트", value: "IGMP 가입 그룹만 수신", tone: "l4" },
        ],
      },
    ];
  },
};

// =========================================================================== 15절: 공유기 매뉴얼이라는 기준
const scene15: SceneDef = {
  badge: "정리",
  steps: () => {
    const core = router("hub", [2.2, 2.2], "가정용 공유기", {
      size: [2.0, 2.0, 1.1],
      sub: "네트워크 핵심 축소판",
      labelPos: "front",
      meter: { value: 80, max: 100, label: "매뉴얼 이해도 80%", tone: "l4" },
    });
    const mGw = box("m-gw", [-2.6, 3.0, 0], [1.7, 1.5, 1.0], "l2", "L2 · 게이트웨이", {
      sub: "CIDR · 서브넷",
      labelPos: "front",
    });
    const mNat = box("m-nat", [2.0, 8.2, 0], [1.7, 1.5, 1.0], "l3", "NAT", { sub: "공인↔사설", labelPos: "front" });
    const mDhcp = box("m-dhcp", [8.4, 2.6, 0], [1.7, 1.5, 1.0], "l4", "DHCP", { sub: "IP 자동 할당", labelPos: "front" });
    const mIgmp = box("m-igmp", [2.2, -3.2, 0], [1.7, 1.5, 1.0], "l7", "IGMP · 방화벽", {
      sub: "IPTV · 통제",
      labelPos: "front",
    });
    const lb = box("lb", [10.4, -0.2, 0], [1.8, 1.8, 1.3], "warn", "부하 분산 (LB)", {
      icon: "lb",
      sub: "기업망 확장 영역",
      labelPos: "front",
    });

    const spokes: Entity[] = [
      cable("s1", baseOf(core), baseOf(mNat)),
      cable("s2", baseOf(core), baseOf(mDhcp)),
      cable("s3", baseOf(core), baseOf(mGw)),
      cable("s4", baseOf(core), baseOf(mIgmp)),
    ];

    return [
      {
        title: "공유기 안의 개념",
        body: "가정용 공유기 한 대에는 L2 스위치, 게이트웨이(라우팅), 서브넷·CIDR, NAT, DHCP, IGMP, 방화벽까지 네트워크 핵심 개념이 모두 들어 있다.",
        changed: [["+", "공유기 = 4대 핵심 기능의 집약체"]],
        entities: [core, mNat, mDhcp, mGw, mIgmp, ...spokes],
        tiles: [
          { label: "내장 기능", value: "L2 · 라우팅 · NAT · DHCP · IGMP", tone: "l3" },
        ],
      },
      {
        title: "기준은 80%",
        body: "내 공유기 매뉴얼을 읽고 80% 정도 이해하면 네트워크 기본기는 갖춰진 것이다. 실무에 필요한 용어 대부분이 그 안에 등장한다.",
        key: "공유기 매뉴얼 80% 이해 = 네트워크 기본 완성.",
        changed: [["~", "목표 기준: 매뉴얼 80% 이해"]],
        focus: ["hub", "m-nat", "m-dhcp"],
        entities: [
          core, mNat, mDhcp, mGw, mIgmp, ...spokes,
          flow("learn-1", [topOf(mNat, 0.15), topOf(core, 0.2)], "l4"),
          flow("learn-2", [topOf(core, 0.2), topOf(mDhcp, 0.15)], "l4", "핵심 개념 연결"),
        ],
        tiles: [
          { label: "기본 기준", value: "매뉴얼 80% 이해", tone: "l4" },
          { label: "100% 이해 시", value: "1,000명 기업망도 적응 가능" },
        ],
      },
      {
        title: "기업망으로 확장",
        body: "공유기 원리를 100% 이해한 뒤 부하 분산(LB) 같은 엔터프라이즈 특수 영역만 보완하면 직원 1,000명 규모 사내망까지 같은 원리로 다룰 수 있다.",
        changed: [["+", "부하 분산(LB) 등 특수 영역 보완"]],
        focus: ["hub", "lb"],
        entities: [
          { ...core, meter: { value: 100, max: 100, label: "100% + 확장", tone: "l4" } },
          mNat, mDhcp, mGw, mIgmp, lb, ...spokes,
          cable("s-lb", baseOf(core), baseOf(lb), { style: "dashed" }),
          flow("scale", [topOf(core, 0.2), [7.6, 2.0, 0.7], topOf(lb, 0.2)], "warn", "엔터프라이즈 확장"),
        ],
        tiles: [
          { label: "기초", value: "공유기 매뉴얼 100%", tone: "l4" },
          { label: "보완 영역", value: "부하 분산(LB) 등 특수 장비", tone: "warn" },
        ],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    // Q1: NAT 응답 구분 (IP + 포트 매핑 DB)
    const pc1 = host("q1-pc", [-2.2, 5.2], "내부 PC", { sub: "192.168.0.2:5000", labelPos: "front" });
    const natGw = router("q1-nat", [1.6, 2.4], "공유기 (NAT)", { sub: "공인 203.0.113.5" });
    const natDb = db("q1-db", [1.8, -0.8], "NAT 테이블 DB", { sub: "IP · 포트 매핑" });
    const extSrv = server("q1-srv", [5.6, 0.2], "외부 서버", { labelPos: "front" });

    // Q2: DHCP 순차 할당 & .226 진단
    const dhcpGw = router("q2-gw", [0.6, 1.4], "공유기 (DHCP)", {
      sub: ".1 게이트웨이",
      meter: { value: 225, max: 254, label: "225/254 할당!", tone: "warn" },
      emphasis: "alert",
    });
    const dhcpPool = shelf(
      "q2-pool",
      [-1.0, 4.4, 0],
      [
        { text: ".1 GW", tone: "l3" },
        { text: ".2", tone: "l4" },
        { text: ".3", tone: "l4" },
        { text: "...", tone: "warn" },
        { text: ".226?", tone: "bad" },
      ],
      { cell: 1.35, label: "192.168.45.x DHCP" },
    );
    const intruder = attacker("q2-atk", [5.0, 2.0], "무단 접속? / 가상 MAC", { labelPos: "front" });

    // Q3: IPv6 전환 비용
    const v4World = box("q3-v4", [-1.6, 3.8, 0], [2.8, 2.4, 1.8], "l3", "기존 IPv4 인터넷", {
      sub: "전 세계 인프라 · 기능 보완됨",
      labelPos: "front",
    });
    const conv = box("q3-conv", [2.2, 1.6, 0], [1.8, 1.8, 1.1], "warn", "v4↔v6 변환기", { sub: "과도기 비용" });
    const v6World = box("q3-v6", [5.0, -1.0, 0], [2.4, 2.0, 1.8], "l4", "IPv6 망", {
      sub: "동시 전환 어려움",
      labelPos: "front",
    });

    // Q4: 단계 건너뛰기 (ISDN 스킵 → ADSL/FTTH, 신흥국 IPv6 직행)
    const oldNet = box("q4-old", [-2.4, 4.8, 0], [1.8, 1.6, 0.9], "neutral", "56K 모뎀", { labelPos: "front" });
    const skipNet = box("q4-isdn", [1.0, 4.6, 0], [1.8, 1.6, 1.0], "warn", "ISDN (건너뜀)", {
      emphasis: "dim",
      labelPos: "front",
    });
    const fastNet = server("q4-ftth", [4.8, -0.4], "ADSL → FTTH", {
      sub: "유산 없이 최신으로 직행",
      tone: "l4",
      labelPos: "front",
    });

    return [
      {
        title: "Q1. NAT와 DB",
        body: "사설망 응답은 MAC 주소가 아니라 IP 주소(실제는 IP+포트, NAPT)로 구분한다. NAT 내부의 작은 DB에 기록된 매핑 표를 찾아 역변환한 뒤, L2 MAC 처리는 내려갈 때 자동으로 붙는다.",
        key: "NAT는 MAC이 아니라 내부 DB(IP·포트 매핑 표)로 응답을 구분한다.",
        changed: [["+", "NAT 매핑 DB 조회 → 내부 IP 복원"]],
        focus: ["q1-nat", "q1-db"],
        entities: [
          pc1, natGw, natDb, extSrv,
          cable("q1-c1", baseOf(pc1), baseOf(natGw)),
          cable("q1-c2", baseOf(natGw), baseOf(natDb), { style: "dashed" }),
          cable("q1-c3", baseOf(natGw), baseOf(extSrv)),
          flow("q1-in", [topOf(extSrv, 0.15), topOf(natGw, 0.2), topOf(natDb, 0.15)], "res", "응답 → DB 조회"),
          flow("q1-out", [topOf(natGw, 0.2), topOf(pc1, 0.15)], "l4", "192.168.0.2 전달"),
        ],
        tiles: [
          { label: "구분 기준", value: "IP + 포트 (NAPT DB)", tone: "l7" },
          { label: "MAC 처리", value: "L3 이후 L2에서 자동", tone: "l2" },
        ],
      },
      {
        title: "Q2. DHCP와 .226",
        body: "공유기 DHCP 서버가 IP·서브넷 마스크·게이트웨이 3가지를 자동 할당한다. 보통 .2부터 순차 부여하므로 .226이면 200대 넘게 할당됐을 수 있다. 관리자 페이지에서 무선 무단 접속이나 가상 MAC 누적 여부를 점검한다.",
        changed: [["+", "DHCP 225개 할당 경보 · 관리자 점검 필요"]],
        focus: ["q2-gw", "q2-pool", "q2-atk"],
        entities: [
          dhcpGw, dhcpPool, intruder,
          cable("q2-c1", baseOf(intruder), baseOf(dhcpGw), { style: "bad" }),
          flow("q2-req", [topOf(intruder, 0.15), topOf(dhcpGw, 0.2)], "bad", "무단 접속 / MAC 변경"),
        ],
        tiles: [
          { label: "DHCP 3종 설정", value: "IP · 마스크 · 게이트웨이", tone: "l4" },
          { label: "점검 순서", value: "할당 내역 → Wi-Fi 보안 → 펌웨어·리셋", tone: "warn" },
        ],
      },
      {
        title: "Q3. IPv6 전환 벽",
        body: "IPv6의 보안·기능 장점 상당수가 이미 IPv4에도 적용됐고, 전 세계 장비가 함께 바뀌어야 해 전환 동력이 약하다. 과도기 변환 장비에도 추가 비용이 든다.",
        changed: [["+", "거대 IPv4 인프라 + 변환 비용 장벽"]],
        focus: ["q3-v4", "q3-conv"],
        entities: [
          v4World, conv, v6World,
          cable("q3-c1", baseOf(v4World), baseOf(conv)),
          cable("q3-c2", baseOf(conv), baseOf(v6World), { style: "dashed" }),
          flow("q3-f", [topOf(v4World, 0.2), topOf(conv, 0.2), topOf(v6World, 0.2)], "warn", "전 세계 동시 전환 부담"),
        ],
        tiles: [
          { label: "전환이 느린 이유", value: "NAT 유지 + 동시 교체 비용", tone: "warn" },
        ],
      },
      {
        title: "Q4. 단계 건너뛰기",
        body: "기존 IPv4 유산이 없는 신흥국은 처음부터 IPv6를 깔 수 있다. 1990년대 한국이 일본의 ISDN을 건너뛰고 56K 모뎀에서 바로 ADSL·FTTH 초고속망으로 도약한 것과 같은 구조다.",
        changed: [["+", "중간 세대(ISDN / v4) 건너뛰고 최신 직행"]],
        focus: ["q4-old", "q4-ftth"],
        entities: [
          oldNet, skipNet, fastNet,
          cable("q4-c1", baseOf(oldNet), baseOf(skipNet), { style: "dashed" }),
          cable("q4-c2", baseOf(oldNet), baseOf(fastNet)),
          flow("q4-jump", [topOf(oldNet, 0.15), [1.2, 1.4, 2.4], topOf(fastNet, 0.15)], "l4", "세대 건너뛰기 (Leapfrog)"),
        ],
        tiles: [
          { label: "한국 사례", value: "56K → (ISDN 스킵) → ADSL · FTTH", tone: "l4" },
          { label: "신흥국 사례", value: "v4 유산 없이 IPv6 직행", tone: "l3" },
        ],
      },
    ];
  },
};

export const ipv4: LessonScenes = {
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
    "13": scene13,
    "14": scene14,
    "15": scene15,
    qa: sceneQa,
  },
  fallback: scene5,
};
