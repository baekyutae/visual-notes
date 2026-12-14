// 28강 AWS VPC와 Gateway endpoint — 절마다 장면, 장면마다 단계.
// 절마다 자기 배치를 쓰되, 한 절 안에서는 같은 id를 같은 자리에 둔다.
// tone: l3 라우팅·게이트웨이(IGW·NAT GW·Endpoint), l7 서버·서비스(EC2·RDS·ALB·WAF), req 요청, res 응답, bad 차단·실패, warn 비용·주의, l2 미러링 사본.
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, box, cloud, db, host, pipe, router, server, shelf, tag, uv, wire, type Opt } from "../kit";

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

const igwBlock = (at: ReturnType<typeof uv>, o: Opt = {}): Block => router("igw", at, "IGW", { sub: "인터넷 게이트웨이", ...o });
const s3Block = (at: ReturnType<typeof uv>, o: Opt = {}): Block => cloud("s3", at, "S3", { sub: "VPC 바깥 · 공인 IP", ...o });

// =========================================================================== 1절 VPC와 IGW
const scene1: SceneDef = {
  badge: "개념",
  steps: () => {
    const ec2 = server("ec2", uv(-8, 0), "EC2", { tone: "l7", sub: "사설 IP", labelPos: "front" });
    const rds = db("rds", uv(-8, 5), "RDS", { sub: "사설 IP", labelPos: "front" });
    const igw = igwBlock(uv(-1, 0));
    const net = cloud("net", uv(7, 0), "AWS 서비스 · 인터넷");
    const base: Entity[] = [ec2, rds, igw, net, pipe("p0", ec2, rds), pipe("p1", ec2, igw), pipe("p2", igw, net)];
    return [
      {
        title: "VPC 안",
        body: "VPC(Virtual Private Cloud)는 AWS에 만든 사설 네트워크다. 서버용 우리 집 네트워크라고 보면 된다. EC2와 RDS는 이 안에서 사설 IP를 쓴다.",
        changed: [["+", "VPC 안 EC2·RDS"]],
        focus: ["ec2", "rds"],
        entities: base,
        tiles: [t("VPC 안 서버의 IP", "사설 IP", "l7"), t("바깥과의 접점", "—")],
      },
      {
        title: "접점은 IGW",
        body: "VPC 밖의 AWS 서비스나 인터넷과 통신하려면 IGW(Internet Gateway)를 지난다. 바깥과 닿는 접점은 IGW 하나다.",
        key: "VPC 밖과의 통신은 IGW를 통한다.",
        changed: [["+", "EC2 → IGW → 바깥"]],
        focus: ["igw", "c1", "c2"],
        entities: [...base, wire("c1", ec2, igw, "req", "요청"), wire("c2", igw, net, "req", "VPC 밖으로")],
        tiles: [t("VPC 안 서버의 IP", "사설 IP", "l7"), t("바깥과의 접점", "IGW", "l3")],
      },
      {
        title: "설정이 비용",
        body: "경로를 잘못 잡으면 불필요한 비용이 나간다. 그래서 Gateway Endpoint를 구성해야 하는 상황이 생긴다. 이 강의는 그 이유를 따라간다.",
        changed: [["+", "비용 주의"]],
        focus: ["igw", "t-cost"],
        entities: [...base.map((e) => (e.id === "igw" ? { ...igw, emphasis: "alert" as const } : e)), tag("t-cost", above(igw, 1.0), "설정 잘못 → 비용", "warn")],
        tiles: [t("VPC 안 서버의 IP", "사설 IP", "l7"), t("바깥과의 접점", "IGW", "l3"), t("해결책", "Gateway Endpoint", "warn")],
      },
    ];
  },
};

// =========================================================================== 2절 서비스 구성 사례
type Via = "cf" | "direct";
const scene2: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "via",
      label: "사용자 접속 경로",
      options: [
        { value: "cf", label: "WAF·CloudFront 경유" },
        { value: "direct", label: "ALB에 직접" },
      ],
    },
  ],
  defaults: { via: "cf" },
  steps: (p) => {
    const via = (p.via as Via) || "cf";
    const user = host("user", uv(-11, 0), "사용자", { labelPos: "front" });
    const cf = box("cf", uv(-6, 0), [1.8, 1.8, 1.4], "l7", "WAF + CloudFront", { icon: "firewall", labelPos: "front" });
    const alb = box("alb", uv(-1, 0), [1.8, 1.8, 1.4], "l7", "ALB", { icon: "lb", sub: "공인 IP + 사설 IP" });
    const ec2 = server("ec2", uv(4, 0), "EC2 API 서버", { tone: "l7", sub: "사설 IP만", labelPos: "front" });
    const rds = db("rds", uv(4, 5), "RDS", { labelPos: "front" });
    const base: Entity[] = [user, cf, alb, ec2, rds, pipe("p1", user, cf), pipe("p2", cf, alb), pipe("p3", alb, ec2), pipe("p4", ec2, rds)];
    return [
      {
        title: "API 서버는 숨음",
        body: "API 서버(EC2)는 사설 IP만 갖고 VPC 안에 숨는다. 프론트엔드는 Amplify가 배포하고, 화면은 API를 호출해 데이터를 가져온다.",
        changed: [["+", "EC2 · RDS (사설 IP)"]],
        focus: ["ec2", "rds"],
        entities: base,
        tiles: [t("EC2의 IP", "사설 IP만", "l7"), t("ALB의 IP", "—")],
      },
      {
        title: "ALB는 경계",
        body: "ALB는 VPC와 바깥의 경계에 놓인다. 공인 IP와 사설 IP를 둘 다 갖고, 사용자는 공인 IP로 ALB까지 접속할 수 있다.",
        changed: [["~", "ALB = 공인 IP + 사설 IP"]],
        focus: ["alb", "c1"],
        entities: [...base, wire("c1", alb, ec2, "req", "사설 IP로 전달")],
        tiles: [t("EC2의 IP", "사설 IP만", "l7"), t("ALB의 IP", "공인 + 사설", "l3")],
      },
      {
        title: via === "cf" ? "WAF를 거쳐야 함" : "직접 접속 차단",
        body:
          via === "cf"
            ? "해커가 있을 수 있어 ALB에 바로 접속하지 못하게 막고 CDN인 CloudFront와 연결한다. 사용자는 WAF를 거쳐야만 ALB에 닿는다."
            : "사용자가 ALB에 곧바로 접속하는 경로는 막혀 있다. WAF를 거치지 않으면 ALB에 닿지 못한다.",
        key: "사용자 요청이 들어오는 유일한 길은 WAF + CloudFront → ALB다.",
        changed: [["~", via === "cf" ? "경유 경로만 허용" : "직접 접속 차단"]],
        focus: via === "cf" ? ["cf", "c2", "c3"] : ["alb", "c4"],
        controls: ["via"],
        entities:
          via === "cf"
            ? [...base, wire("c2", user, cf, "req", "요청"), wire("c3", cf, alb, "req", "WAF 통과")]
            : [...base, wire("c4", user, alb, "bad", "직접 접속", { fail: true, lane: 1 })],
        tiles: [t("EC2의 IP", "사설 IP만", "l7"), t("ALB의 IP", "공인 + 사설", "l3"), t("사용자 접속", via === "cf" ? "WAF 경유" : "차단", via === "cf" ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 3절 IGW와 공인 IP 매핑
const scene3: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "eip",
      label: "EC2의 공인 IP",
      options: [
        { value: "yes", label: "Elastic IP 맵핑" },
        { value: "no", label: "없음" },
      ],
    },
  ],
  defaults: { eip: "yes" },
  steps: (p) => {
    const has = p.eip !== "no";
    const pc = host("pc", uv(-11, 0), "강사 PC", { labelPos: "front" });
    const net = cloud("net", uv(-6, 0), "인터넷");
    const igw = igwBlock(uv(-1, 0), { sub: has ? "9.9.9.9 ↔ EC2 (예시)" : "맵핑 없음" });
    const ec2 = server("ec2", uv(5, 0), "EC2", { tone: "l7", sub: "10.0.1.20 (예시)", labelPos: "front" });
    const s3 = s3Block(uv(-1, 6), { labelPos: "front" });
    const base: Entity[] = [pc, net, igw, ec2, s3, pipe("p1", pc, net), pipe("p2", net, igw), pipe("p3", igw, ec2), pipe("p4", igw, s3, { style: "dashed" })];
    return [
      {
        title: "S3는 VPC 바깥",
        body: "S3·CloudFront 같은 AWS 서비스는 VPC 바깥에 있다. EC2는 IGW를 거쳐 이들과 인터넷에 닿는다.",
        changed: [["+", "EC2 → IGW → S3"]],
        focus: ["s3", "c1", "c2"],
        entities: [...base, wire("c1", ec2, igw, "req", "요청"), wire("c2", igw, s3, "req", "S3로")],
        tiles: [t("S3의 위치", "VPC 바깥", "l3"), t("밖에서 EC2 접속", "—")],
      },
      {
        title: "공인 IP로 접속",
        body: has
          ? "밖에서 EC2에 들어가려면 IGW에 맵핑한 공인 IP(Elastic IP)로 접속한다. 강사 PC는 9.9.9.9(예시)로 IGW까지 온다."
          : "EC2에 공인 IP가 없으면 밖에서 가리킬 주소가 없다. 접속 요청은 IGW에서 막힌다.",
        changed: [["~", has ? "목적지 9.9.9.9 (예시)" : "맵핑 없음"]],
        focus: ["igw", "a1", "a2"],
        controls: ["eip"],
        entities: has
          ? [...base, wire("a1", pc, net, "req", "dst 9.9.9.9"), wire("a2", net, igw, "req", "dst 9.9.9.9")]
          : [...base, wire("a1", pc, net, "req", "dst ?"), wire("a2", net, igw, "bad", "가리킬 주소 없음", { fail: true })],
        tiles: [t("EC2의 공인 IP", has ? "Elastic IP" : "없음", has ? "res" : "bad"), t("밖에서 EC2 접속", has ? "IGW까지 도착" : "불가", has ? "res" : "bad")],
      },
      {
        title: "1:1로 바꿔 전달",
        body: has
          ? "IGW가 공인 9.9.9.9(예시)를 사설 10.0.1.20(예시)으로 1:1로 바꿔 EC2에 넘긴다. 응답은 9.9.9.9에서 온 것으로 바뀌어 돌아온다."
          : "공인 IP가 없는 EC2는 밖에서 들어올 수 없다. 이런 인스턴스가 밖으로 나가려면 NAT Gateway가 필요하다(5절).",
        key: "IGW는 여러 호스트가 공인 IP 하나를 나눠 쓰는 NAPT가 아니라, 1:1 맵핑이다.",
        changed: [["~", has ? "dst 10.0.1.20 (예시)" : "NAT Gateway 필요"]],
        focus: ["igw", "ec2", "b1"],
        controls: ["eip"],
        entities: has ? [...base, wire("b1", igw, ec2, "req", "dst 10.0.1.20")] : [...base, wire("b1", igw, ec2, "bad", "들어올 수 없음", { fail: true })],
        tiles: [t("EC2의 공인 IP", has ? "Elastic IP" : "없음", has ? "res" : "bad"), t("밖에서 EC2 접속", has ? "가능" : "불가", has ? "res" : "bad"), t("변환 방식", has ? "1:1 맵핑" : "—", "l3")],
      },
    ];
  },
};

// =========================================================================== 4절 VPC Endpoint 두 가지
const scene4: SceneDef = {
  badge: "비교",
  steps: () => {
    const ec2 = server("ec2", uv(-9, 0), "EC2", { tone: "l7", sub: "프라이빗 서브넷", labelPos: "front" });
    const nat = router("nat", uv(-4, 0), "NAT Gateway", { labelPos: "front" });
    const igw = igwBlock(uv(1, 0), { labelPos: "front" });
    const s3 = s3Block(uv(7, 0), { labelPos: "front" });
    const ep = (o: Opt = {}): Block => router("ep", uv(-4, 5), "Gateway Endpoint", { labelPos: "front", ...o });
    return [
      {
        title: "엔드포인트 없음",
        body: "프라이빗 서브넷의 EC2가 NAT Gateway를 거쳐 IGW, S3 순으로 간다. S3에 갈 때마다 NAT Gateway를 지난다.",
        changed: [["+", "EC2 → NAT GW → IGW → S3"]],
        focus: ["nat", "igw", "n1", "n2", "n3"],
        entities: [ec2, nat, igw, s3, pipe("p1", ec2, nat), pipe("p2", nat, igw), pipe("p3", igw, s3), wire("n1", ec2, nat, "req", "요청"), wire("n2", nat, igw, "req", "NAT 처리"), wire("n3", igw, s3, "req", "S3로")],
        tiles: [t("거치는 장치", "NAT GW · IGW", "warn"), t("요금", "NAT 처리 요금", "warn")],
      },
      {
        title: "Gateway Endpoint",
        body: "Gateway Endpoint는 ENI가 없는 논리적 게이트웨이다. 라우팅 테이블에 'S3로 가는 트래픽은 이 엔드포인트로' 경로 한 줄만 넣는다. 같은 리전에서만 쓰고 무료다.",
        key: "Gateway Endpoint = 라우팅 테이블 경로 한 줄, 무료.",
        changed: [["+", "라우팅 테이블 경로 한 줄"]],
        focus: ["ep", "g1", "g2"],
        entities: [ec2, { ...nat, emphasis: "dim" as const }, { ...igw, emphasis: "dim" as const }, s3, ep(), pipe("q1", ec2, ep()), pipe("q2", ep(), s3), wire("g1", ec2, ep(), "req", "S3 경로"), wire("g2", ep(), s3, "req", "AWS 백본")],
        tiles: [t("거치는 장치", "엔드포인트 1개", "l3"), t("요금", "무료", "res")],
      },
      {
        title: "Interface Endpoint",
        body: "Interface Endpoint는 서브넷에 ENI(Elastic Network Interface)를 만들고 사설 IP를 받는다. EC2는 이 ENI를 거쳐 S3에 접속한다. 별도 비용이 발생한다.",
        key: "ENI가 생기면 별도 비용이 붙는다. 기본은 Gateway Endpoint다.",
        changed: [["~", "엔드포인트 = ENI"]],
        focus: ["ep", "g1", "g2"],
        entities: [ec2, { ...nat, emphasis: "dim" as const }, { ...igw, emphasis: "dim" as const }, s3, ep({ label: "Interface Endpoint", sub: "ENI · 사설 IP", tone: "warn" }), pipe("q1", ec2, ep()), pipe("q2", ep(), s3), wire("g1", ec2, ep(), "req", "ENI로"), wire("g2", ep(), s3, "req", "S3로")],
        tiles: [t("거치는 장치", "ENI 1개", "warn"), t("요금", "시간당 + GB당", "warn")],
      },
    ];
  },
};

// =========================================================================== 5절 NAT Gateway를 따로 둘 때 (실험)
type Sub = "pub" | "pri";
type Ep = "none" | "gateway" | "interface";
const scene5: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "sub",
      label: "EC2가 있는 서브넷",
      options: [
        { value: "pub", label: "퍼블릭 (공인 IP 있음)" },
        { value: "pri", label: "프라이빗" },
      ],
    },
    {
      kind: "toggle",
      id: "ep",
      label: "엔드포인트",
      options: [
        { value: "none", label: "없음" },
        { value: "gateway", label: "Gateway" },
        { value: "interface", label: "Interface" },
      ],
    },
    { kind: "range", id: "tb", label: "월 S3 트래픽", min: 1, max: 10, step: 1, unit: "TB" },
  ],
  defaults: { sub: "pri", ep: "none", tb: 2 },
  steps: (p) => {
    const sub = (p.sub as Sub) || "pri";
    const ep = (p.ep as Ep) || "none";
    const tb = Number(p.tb) || 2;
    const ec2 = server("ec2", uv(-9, 0), "EC2", { tone: "l7", sub: sub === "pub" ? "공인 IP 있음" : "사설 IP만", labelPos: "front" });
    const nat = router("nat", uv(-4, -5), "NAT Gateway");
    const igw = igwBlock(uv(0, 0), { labelPos: "front" });
    const s3 = s3Block(uv(7, 0), { labelPos: "front" });
    const epb = router("ep", uv(-4, 5), ep === "interface" ? "Interface Endpoint" : "Gateway Endpoint", {
      sub: ep === "interface" ? "ENI · 사설 IP" : "라우팅 테이블 경로",
      tone: ep === "interface" ? "warn" : "l3",
      labelPos: "front",
    });
    const mode = ep === "gateway" ? "gw" : ep === "interface" ? "if" : sub === "pri" ? "nat" : "igw";
    const route: Record<string, string> = {
      nat: "경로: 기본 → NAT Gateway",
      igw: "경로: 기본 → IGW",
      gw: "경로: S3 → Gateway Endpoint",
      if: "경로: ENI로 S3 접속",
    };
    const nodes: Record<string, Entity[]> = {
      nat: [ec2, nat, igw, s3, pipe("a1", ec2, nat), pipe("a2", nat, igw), pipe("a3", igw, s3)],
      igw: [ec2, igw, s3, pipe("a1", ec2, igw), pipe("a3", igw, s3)],
      gw: [ec2, epb, s3, pipe("a1", ec2, epb), pipe("a3", epb, s3)],
      if: [ec2, epb, s3, pipe("a1", ec2, epb), pipe("a3", epb, s3)],
    };
    const flows: Record<string, Entity[]> = {
      nat: [wire("f1", ec2, nat, "req", "요청"), wire("f2", nat, igw, "warn", "NAT 처리"), wire("f3", igw, s3, "req", "S3로")],
      igw: [wire("f1", ec2, igw, "req", "요청"), wire("f3", igw, s3, "req", "S3로")],
      gw: [wire("f1", ec2, epb, "req", "S3 경로"), wire("f3", epb, s3, "req", "AWS 백본")],
      if: [wire("f1", ec2, epb, "req", "ENI로"), wire("f3", epb, s3, "req", "S3로")],
    };
    const natCost = mode === "nat";
    const costText = natCost ? `$${tb * 45}` : mode === "if" ? "시간당 + GB당" : "$0";
    const costTone: Tone = natCost || mode === "if" ? "warn" : "res";
    const hops = mode === "nat" ? "NAT GW · IGW" : mode === "igw" ? "IGW" : mode === "gw" ? "Gateway Endpoint" : "ENI";
    const rtTag = tag("rt", above(ec2, 1.1), route[mode], mode === "nat" ? "warn" : "l3");
    return [
      {
        title: "경로 고르기",
        body: "서브넷과 엔드포인트를 고르면 라우팅 테이블에서 쓰일 경로가 정해지고, 패킷이 지나는 장치가 바뀐다. 프라이빗 서브넷은 엔드포인트가 없으면 NAT Gateway를 거쳐 IGW로 나간다.",
        changed: [["~", `경로 = ${hops}`]],
        focus: mode === "nat" ? ["nat", "igw", "rt"] : mode === "igw" ? ["igw", "rt"] : ["ep", "rt"],
        controls: ["sub", "ep"],
        entities: [...nodes[mode], ...flows[mode], rtTag],
        tiles: [t("지나는 장치", hops, mode === "nat" ? "warn" : "l3"), t("월 S3 트래픽 (예시)", `${tb}TB`)],
      },
      {
        title: "붙는 요금",
        body: natCost
          ? "NAT Gateway를 지나면 S3에 갈 때마다 처리 요금이 붙는다. 슬라이드 값(1TB에 $4x)을 $45/TB로 가정한 예시이며 시간당 요금은 뺐다."
          : mode === "if"
            ? "Interface Endpoint는 엔드포인트 시간당 요금과 처리한 GB당 요금이 붙는다. 단가는 AWS 요금 페이지에서 확인한다."
            : mode === "gw"
              ? "Gateway Endpoint는 같은 리전 안에서 무료다. NAT 처리 요금을 피하는 흔한 비용 절감법이다."
              : "퍼블릭 서브넷에서 IGW로 같은 리전 S3에 가는 전송은 과금되지 않는다. 비용이 커지는 곳은 NAT Gateway 처리 요금이다.",
        key: "프라이빗 서브넷의 S3 트래픽은 Gateway Endpoint로 빼서 NAT 처리 요금을 피한다.",
        changed: [["~", `요금 = ${costText}`]],
        focus: natCost ? ["nat", "ec2"] : ["s3"],
        controls: ["sub", "ep", "tb"],
        entities: [...nodes[mode], ...flows[mode], rtTag],
        tiles: [t("월 S3 트래픽 (예시)", `${tb}TB`), t("NAT 처리 요금 (예시 $45/TB 가정)", natCost ? `$${tb * 45}` : "$0", natCost ? "warn" : "res"), t("요금", costText, costTone)],
      },
    ];
  },
};

// =========================================================================== 6절 ENI와 Traffic Mirroring
const scene6: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "an",
      label: "분석기(NIDS)",
      options: [
        { value: "up", label: "동작" },
        { value: "down", label: "중단" },
      ],
    },
  ],
  defaults: { an: "up" },
  steps: (p) => {
    const down = p.an === "down";
    const ec2 = server("ec2", uv(-8, 0), "EC2", { tone: "l7", sub: "ENI (소스)", labelPos: "front" });
    const igw = igwBlock(uv(-1, 0), { labelPos: "front" });
    const net = cloud("net", uv(7, 0), "인터넷 · S3");
    const an = server("an", uv(-1, 6), "분석기", { tone: "l2", sub: "NIDS 센서", labelPos: "front", emphasis: down ? "down" : "normal" });
    const base: Entity[] = [ec2, igw, net, pipe("p1", ec2, igw), pipe("p2", igw, net)];
    return [
      {
        title: "원래 트래픽",
        body: "EC2의 ENI에서 오가는 원래 트래픽은 IGW를 거쳐 바깥으로 나간다. 이 길이 in path다.",
        changed: [["+", "EC2 → IGW → 바깥"]],
        focus: ["ec2", "o1", "o2"],
        entities: [...base, wire("o1", ec2, igw, "req", "원래 트래픽"), wire("o2", igw, net, "req", "바깥으로")],
        tiles: [t("원래 통신", "정상", "res"), t("분석기", "—")],
      },
      {
        title: "사본 미러링",
        body: "VPC Traffic Mirroring은 ENI의 트래픽 사본을 분석기로 보낸다. TAP 스위치를 논리적으로 만든 셈이고, 분석기는 Out of path로 붙는다.",
        changed: [["+", "Mirroring 사본 → 분석기"]],
        focus: ["an", "m1"],
        controls: ["an"],
        entities: [...base, an, pipe("p3", ec2, an, { style: "dashed" }), wire("o1", ec2, igw, "req", "원래 트래픽"), wire("m1", ec2, an, down ? "bad" : "l2", "사본", { fail: down, lane: 1 })],
        tiles: [t("원래 통신", "정상", "res"), t("분석기", down ? "중단" : "동작", down ? "bad" : "l2")],
      },
      {
        title: "분석기가 죽어도",
        body: "분석기는 사본만 받는다. 분석기가 멈춰도 원래 통신은 끊기지 않는다. 자체 침입 탐지, 네트워크 포렌식, 패킷 수준 디버깅이 아니면 IGW만으로 충분하다.",
        key: "Out of path 분석기는 죽어도 원래 통신에 영향이 없다.",
        changed: [["~", "원래 통신 유지"]],
        focus: ["an", "o1", "o2"],
        controls: ["an"],
        entities: [...base, an, pipe("p3", ec2, an, { style: "dashed" }), wire("o1", ec2, igw, "req", "원래 트래픽"), wire("o2", igw, net, "req", "바깥으로"), wire("m1", ec2, an, down ? "bad" : "l2", "사본", { fail: down, lane: 1 })],
        tiles: [t("원래 통신", "정상", "res"), t("분석기", down ? "중단" : "동작", down ? "bad" : "l2"), t("구성", "Out of path", "l2")],
      },
    ];
  },
};

// =========================================================================== 7절 콘솔에서 Gateway Endpoint 만들기
const scene7: SceneDef = {
  badge: "과정",
  steps: () => {
    const ec2 = server("ec2", uv(-9, 0), "EC2", { tone: "l7", sub: "aws s3 ls", labelPos: "front" });
    const ep = (o: Opt = {}): Block => router("ep", uv(-3, 0), "Gateway Endpoint", { sub: "서비스 s3 · 유형 Gateway", labelPos: "front", ...o });
    const s3 = s3Block(uv(5, 0), { labelPos: "front" });
    const rt = (n: 1 | 2) =>
      shelf("rt", uv(-9, 6), n === 1 ? [{ text: "VPC 내부", tone: "neutral" }] : [{ text: "VPC 내부", tone: "neutral" }, { text: "S3 → 엔드포인트", tone: "l3" }], { label: "라우팅 테이블", cell: 1.6 });
    return [
      {
        title: "엔드포인트 만들기",
        body: "VPC 콘솔의 엔드포인트 화면에서 서비스를 s3로 고르고, 유형은 반드시 Gateway로 둔다. Interface를 고르면 추가 비용이 발생한다.",
        changed: [["+", "Gateway Endpoint"]],
        focus: ["ep"],
        entities: [ec2, s3, ep(), rt(1)],
        tiles: [t("서비스", "s3", "l3"), t("유형", "Gateway", "res")],
      },
      {
        title: "라우팅 테이블 연결",
        body: "네트워크 설정에서 VPC를 고르고 라우팅 테이블을 선택한다. 그러면 라우팅 테이블에 S3 경로가 엔드포인트로 들어간다. 핵심은 라우팅 테이블이다.",
        key: "S3 트래픽이 엔드포인트로 가도록 라우팅 테이블에 경로를 넣는 것이 전부다.",
        changed: [["+", "라우팅 테이블에 S3 경로"]],
        focus: ["rt", "ep", "r1"],
        entities: [ec2, s3, ep(), pipe("p1", ec2, ep()), pipe("p2", ep(), s3), rt(2), wire("r1", ec2, ep(), "req", "S3 경로 확인")],
        tiles: [t("서비스", "s3", "l3"), t("유형", "Gateway", "res"), t("라우팅 테이블", "S3 경로 1줄 추가", "l3")],
      },
      {
        title: "aws s3 ls로 확인",
        body: "S3와 연동되는 EC2에서 aws s3 ls를 실행해 버킷 목록이 나오는지 본다. S3 트래픽이 엔드포인트로만 가므로 다른 경로로 나가 비용이 드는 일이 없다.",
        changed: [["~", "버킷 목록 확인"]],
        focus: ["ep", "v1", "v2"],
        entities: [ec2, s3, ep(), pipe("p1", ec2, ep()), pipe("p2", ep(), s3), rt(2), wire("v1", ec2, ep(), "req", "aws s3 ls"), wire("v2", ep(), s3, "res", "버킷 목록")],
        tiles: [t("서비스", "s3", "l3"), t("유형", "Gateway", "res"), t("다른 경로로 나감", "없음", "res")],
      },
    ];
  },
};

// =========================================================================== 8절 공인 IP가 여러 개인 NAT
type Pc = "grp" | "pc40" | "pc50";
type Dst = "5" | "9" | "10";
const scene8: SceneDef = {
  badge: "실험",
  controls: [
    {
      kind: "toggle",
      id: "pc",
      label: "나가는 PC",
      options: [
        { value: "grp", label: ".10~.30" },
        { value: "pc40", label: ".40" },
        { value: "pc50", label: ".50 (길동)" },
      ],
    },
    {
      kind: "toggle",
      id: "dst",
      label: "철수가 접속할 주소",
      options: [
        { value: "5", label: "5.5.5.5" },
        { value: "9", label: "5.5.5.9" },
        { value: "10", label: "5.5.5.10" },
      ],
    },
  ],
  defaults: { pc: "grp", dst: "10" },
  steps: (p) => {
    const pc = (p.pc as Pc) || "grp";
    const dst = (p.dst as Dst) || "10";
    const grp = host("grp", uv(-9, -5), "PC 1~3", { sub: "192.168.0.10~.30", labelPos: "front" });
    const p40 = host("p40", uv(-9, 0), "PC 4", { sub: "192.168.0.40", labelPos: "front" });
    const p50 = host("p50", uv(-9, 5), "길동 Web", { sub: "192.168.0.50", labelPos: "front" });
    const rt = router("rt", uv(-2, 0), "공유기", { sub: "Routing + NAT" });
    const net = cloud("net", uv(6, 0), "인터넷");
    const base: Entity[] = [grp, p40, p50, rt, net, pipe("p1", grp, rt), pipe("p2", p40, rt), pipe("p3", p50, rt), pipe("p4", rt, net)];
    const srcOf: Record<Pc, [string, string, Block]> = { grp: ["5.5.5.5", "1:N 공유", grp], pc40: ["5.5.5.9", "1:1 고정", p40], pc50: ["5.5.5.10", "1:1 고정", p50] };
    const [src, kind, srcBlock] = srcOf[pc];
    const target: Record<Dst, [Block | null, string]> = { "5": [null, "막힘"], "9": [p40, "192.168.0.40"], "10": [p50, "192.168.0.50"] };
    const [tb, tlabel] = target[dst];
    return [
      {
        title: "공인 IP 6개",
        body: "공유기는 라우팅만 하지 않고 NAT도 한다. 공유기가 공인 IP 5.5.5.5~5.5.5.10, 모두 6개를 갖고 사설 대역 192.168.0.x의 PC를 통제한다.",
        changed: [["+", "공인 IP 6개 · PC 3곳"]],
        focus: ["rt"],
        entities: [...base, tag("t-ip", above(rt, 1.1), "5.5.5.5 ~ 5.5.5.10", "l3")],
        tiles: [t("공인 IP", "6개", "l3"), t("나갈 때 보이는 주소", "—")],
      },
      {
        title: "나갈 때",
        body:
          pc === "grp"
            ? ".10~.30은 인터넷을 쓸 때 모두 5.5.5.5 하나로 나간다. 공인 IP 하나를 여럿이 공유하는 1:N(Symmetric) 구성이다."
            : `192.168.0.${pc === "pc40" ? 40 : 50}은 자기만의 공인 ${src}로 나간다. 공인 IP 하나를 사설 IP 하나에 고정으로 묶은 1:1 맵핑이다.`,
        changed: [["~", `출발지 = ${src}`]],
        focus: ["rt", "o1", "o2"],
        controls: ["pc"],
        entities: [...base, wire("o1", srcBlock, rt, "req", "사설 IP"), wire("o2", rt, net, "req", `출발지 ${src}`)],
        tiles: [t("공인 IP", "6개", "l3"), t("나갈 때 보이는 주소", src, "l3"), t("맵핑", kind, pc === "grp" ? "warn" : "res")],
      },
      {
        title: "들어올 때",
        body:
          dst === "5"
            ? "5.5.5.5로 밖에서 먼저 들어오면 막힌다. 여러 호스트가 나눠 쓰는 주소라 어느 PC인지 정할 수 없는 Symmetric NAT 원리다."
            : `철수가 ${dst === "9" ? "5.5.5.9" : "5.5.5.10"}로 접속하면 공유기가 ${tlabel}에 연결한다. 포트 포워딩 대신 이 맵핑을 요청해 웹 서버를 연다.`,
        key: "공인 IP를 1:1로 맵핑한 호스트만 밖에서 먼저 들어올 수 있다.",
        changed: [["~", dst === "5" ? "접속 막힘" : `→ ${tlabel}`]],
        focus: tb ? ["rt", "i1", "i2"] : ["rt", "i1"],
        controls: ["dst"],
        entities: tb
          ? [...base, wire("i1", net, rt, "req", `dst 5.5.5.${dst}`), wire("i2", rt, tb, "req", tlabel)]
          : [...base, wire("i1", net, rt, "bad", "dst 5.5.5.5", { fail: true })],
        tiles: [t("공인 IP", "6개", "l3"), t("밖에서 접속", dst === "5" ? "막힘" : "가능", dst === "5" ? "bad" : "res"), t("연결되는 PC", dst === "5" ? "—" : tlabel, "l3")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const net = cloud("net", uv(-9, 0), "인터넷");
    const ra = (o: Opt = {}): Block => router("ra", uv(-2, -5), "공유기 A", { labelPos: "front", ...o });
    const rb = (o: Opt = {}): Block => router("rb", uv(-2, 5), "공유기 B", { labelPos: "front", ...o });
    const an = server("an", uv(5, 0), "분석기", { tone: "l2", sub: "TAP 미러링", labelPos: "front" });
    const base: Entity[] = [net];
    return [
      {
        title: "라우터 여러 대",
        body: "다른 게이트웨이 대역도 설정할 수 있다. 라우터 뒤나 앞에 라우터가 더 있으면 인터페이스가 여러 개 잡히고 라우팅 경로가 그때그때 바뀐다.",
        changed: [["+", "라우터 A → B"]],
        focus: ["ra", "rb", "c1", "c2"],
        entities: [...base, ra(), rb(), pipe("p1", net, ra()), pipe("p2", ra(), rb()), wire("c1", net, ra(), "req", "한 라우터로 들어와"), wire("c2", ra(), rb(), "req", "다른 라우터로")],
        tiles: [t("공인 IP 용도", "—"), t("라우터", "여러 대 가능", "l3")],
      },
      {
        title: "자원 배분",
        body: "공인 IP를 여러 개 두면 공인 IP라는 자원을 필요한 곳에만 할당했다 풀 수 있다. 요즘은 UPnP로 해결해 잘 쓰지 않지만 그렇지 않은 환경도 있다.",
        changed: [["+", "필요한 곳에만 할당"]],
        focus: ["ra", "rb"],
        entities: [...base, ra({ sub: "공인 IP 할당" }), rb({ sub: "공인 IP 없음" }), pipe("p1", net, ra()), pipe("p2", net, rb())],
        tiles: [t("공인 IP 용도", "자원 배분", "l3"), t("라우터", "여러 대 가능", "l3")],
      },
      {
        title: "구간별 관리",
        body: "공유기마다 공인 IP를 주면 A는 영업팀, B는 연구개발팀처럼 구간을 나눌 수 있다. 바깥에 TAP을 꽂아 미러링한 트래픽은 IP 주소만 봐도 어느 부서인지 알 수 있다.",
        key: "공인 IP 여러 개는 자원 배분과 구간 관리(감사)에 쓴다.",
        changed: [["+", "부서별 구간 + 분석기"]],
        focus: ["an", "ra", "rb"],
        entities: [...base, ra({ sub: "영업팀 구간" }), rb({ sub: "연구개발팀 구간" }), an, pipe("p1", net, ra()), pipe("p2", net, rb()), wire("m1", net, an, "l2", "미러링 트래픽")],
        tiles: [t("공인 IP 용도", "구간 관리", "l3"), t("부서 구별", "IP 주소로", "res")],
      },
    ];
  },
};

export const awsVpc: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => {
      const ec2 = server("ec2", uv(-6, 0), "EC2", { tone: "l7", sub: "사설 IP", labelPos: "front" });
      const igw = igwBlock(uv(0, 0));
      const net = cloud("net", uv(6, 0), "AWS 서비스 · 인터넷");
      return [
        {
          title: "VPC와 IGW",
          body: "VPC 안의 EC2는 IGW를 거쳐 바깥과 통신한다.",
          entities: [ec2, igw, net, pipe("p1", ec2, igw), pipe("p2", igw, net)],
          tiles: [t("바깥과의 접점", "IGW", "l3")],
        },
      ];
    },
  },
};
