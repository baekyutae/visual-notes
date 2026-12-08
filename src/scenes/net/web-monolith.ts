// 21강 웹 서비스의 발전과 모놀리식 구조 — 절마다 장면, 장면마다 단계.
// 레슨 하나 = 세계 하나: 브라우저 · 웹 서버 · WAS · DB를 P에 고정 좌표로 두고, 절마다 필요한 배역만 꺼낸다.
// tone: l7 웹 서버·WAS·프로세스, req 요청, res 응답, bad 공격·실패, warn 주의, l3 IPS(네트워크 장비).
import type { Block, Entity, LessonScenes, SceneDef, Tile, Tone } from "../types";
import { above, box, db, host, pipe, proc, server, shelf, tag, uv, wire } from "../kit";

// =========================================================================== WORLD
const P = {
  br: uv(-5, 0),
  web: uv(0, 0),
  was: uv(5, 0),
  db: uv(10, 0),
};

type O = Partial<Omit<Block, "kind" | "id" | "at">>;
const br = (o: O = {}): Block => host("br", P.br, "브라우저", { labelPos: "front", ...o });
const web = (o: O = {}): Block => server("web", P.web, "웹 서버", { tone: "l7", ...o });
const was = (o: O = {}): Block => server("was", P.was, "WAS", { tone: "l7", size: [1.8, 1.8, 2.6], ...o });
const dbb = (o: O = {}): Block => db("db", P.db, "DB", { labelPos: "front", ...o });

const t = (label: string, value: string, tone?: Tone): Tile => ({ label, value, tone });

// =========================================================================== 1절 모놀리식 = 통짜
const scene1: SceneDef = {
  badge: "개념",
  steps: () => {
    const b = br();
    const w = was({ label: "모놀리식 웹", sub: "프런트 + 백엔드" });
    const d = dbb();
    const base: Entity[] = [b, w, d, pipe("p-wd", w, d)];
    return [
      {
        title: "통짜 구조",
        body: "모놀리식(monolithic)은 통짜다. 프런트의 일부와 백엔드의 일부가 한 덩어리로 묶여 있다.",
        changed: [["+", "프런트 + 백엔드 한 덩어리"]],
        focus: ["was"],
        entities: [...base, wire("rq", b, w, "req", "요청"), tag("t-one", above(w, 1.0), "한 덩어리", "l7")],
        tiles: [t("구조", "통짜(모놀리식)", "l7"), t("반대 구조", "마이크로")],
      },
      {
        title: "마이크로가 반대",
        body: "구조를 말할 때 모놀리식의 반대는 마이크로다. 운영체제에도 모놀리식 커널과 마이크로 커널이 있다.",
        changed: [["+", "반대말: 마이크로"]],
        focus: ["was"],
        entities: [...base, tag("t-micro", above(w, 1.0), "반대: 마이크로", "paper")],
        tiles: [t("구조", "통짜(모놀리식)", "l7"), t("반대 구조", "마이크로")],
      },
      {
        title: "JSP는 현역",
        body: "모놀리식 웹은 구형인데 아직 현역이다. JSP 기반 레거시 서비스가 2026년 현재도 운영되고 있어서 알아 둬야 한다.",
        changed: [["+", "JSP 레거시 운영 중"]],
        focus: ["was"],
        entities: [b, { ...w, emphasis: "alert" as const }, d, pipe("p-wd", w, d), tag("t-jsp", above(w, 1.0), "JSP · 2026년 현역", "warn")],
        tiles: [t("구조", "통짜(모놀리식)", "l7"), t("JSP 현황", "2026년 현역", "warn")],
      },
      {
        title: "세션 객체 통제",
        body: "접근 통제는 세션 ID를 포함한 세션 객체를 중심으로 한다. 세션 정보가 미리 공유돼야 해서 옆으로 늘리는 데 구조적 단점이 생긴다(14절).",
        changed: [["+", "세션 객체"]],
        focus: ["was", "rq"],
        entities: [...base, wire("rq", b, w, "req", "세션 ID"), tag("t-ses", above(w, 1.0), "세션 객체", "l7")],
        tiles: [t("구조", "통짜(모놀리식)", "l7"), t("접근 통제", "세션 객체 중심"), t("옆으로 확장", "구조적 단점", "warn")],
      },
    ];
  },
};

// =========================================================================== 2절 정의와 SSR
const scene2: SceneDef = {
  badge: "개념",
  steps: () => {
    const b = br();
    const w = was({ label: "WAS (JSP·PHP)", sub: "한 코드베이스" });
    const base: Entity[] = [b, w];
    return [
      {
        title: "화면마다 요청",
        body: "화면을 옮길 때마다 서버에 요청한다. 모달이 따로 뜨는 것이 아니라 화면 전체가 다른 화면으로 통째로 바뀐다.",
        changed: [["+", "페이지 요청"]],
        focus: ["br", "rq"],
        entities: [...base, wire("rq", b, w, "req", "다음 화면 요청")],
        tiles: [t("화면 생성", "서버(SSR)", "l7"), t("요청 단위", "화면 전체")],
      },
      {
        title: "HTML 완성 응답",
        body: "서버가 완성된 HTML 페이지를 생성해 응답한다. 전형적인 서버 사이드 렌더링(SSR)이고 대표가 JSP, PHP다.",
        changed: [["+", "완성된 HTML 응답"]],
        focus: ["was", "rs"],
        entities: [...base, wire("rs", w, b, "res", "완성된 HTML 페이지")],
        tiles: [t("화면 생성", "서버(SSR)", "l7"), t("요청 단위", "화면 전체")],
      },
      {
        title: "전체 재배포",
        body: "프런트·백엔드·DB 로직이 한 코드베이스라 UI만 개편해도 전체를 재배포해야 한다. 기능 하나를 잘못 손대면 전체가 영향을 받는다.",
        key: "구조가 단순하고 확장할 일이 없다면 모놀리식도 나쁘지 않다.",
        changed: [["~", "WAS 전체 재배포"]],
        focus: ["was"],
        entities: [b, { ...w, emphasis: "alert" as const }, tag("t-re", above(w, 1.0), "UI 개편 → 전체 재배포", "warn")],
        tiles: [t("화면 생성", "서버(SSR)", "l7"), t("재배포 범위", "전체", "warn")],
      },
    ];
  },
};

// =========================================================================== 3절 초기 웹
const scene3: SceneDef = {
  badge: "과정",
  steps: () => {
    const b = br();
    const w = web({ label: "웹 서버", sub: "x.html 파일 저장" });
    const dns = box("dns", uv(-5, 6), [1.8, 1.8, 0.6], "neutral", "DNS", { labelPos: "front" });
    const base: Entity[] = [b, w, dns];
    return [
      {
        title: "DNS로 IP 찾기",
        body: "브라우저에 URL을 넣으면 먼저 DNS에 물어 IP 주소를 알아낸다. IP를 알아야 TCP 연결이 된다.",
        changed: [["+", "DNS 조회"]],
        focus: ["br", "dns", "q1"],
        entities: [...base, wire("q1", b, dns, "req", "IP 질의", { lane: -1 }), wire("a1", dns, b, "res", "IP 주소", { lane: 1 })],
        tiles: [t("서버 역할", "전달자"), t("문서 성격", "정적(static)")],
      },
      {
        title: "TCP 연결·GET",
        body: "웹 서버와 TCP로 연결하고 GET으로 문서를 요청한다. GET은 읽기(read)이고 뒤에 URI가 붙는다.",
        changed: [["+", "GET 요청"]],
        focus: ["br", "web", "get"],
        entities: [...base, wire("get", b, w, "req", "GET /…/x.html")],
        tiles: [t("서버 역할", "전달자"), t("문서 성격", "정적(static)")],
      },
      {
        title: "정적 파일 응답",
        body: "서버에는 HTML 문서가 파일로 저장돼 있다. 서버는 이 정적 리소스를 읽어 그대로 보낸다.",
        changed: [["+", "HTML 파일 응답"]],
        focus: ["web", "rs"],
        entities: [...base, wire("rs", w, b, "res", "x.html 파일")],
        tiles: [t("서버 역할", "전달자"), t("문서 성격", "정적(static)", "l7")],
      },
      {
        title: "파싱·렌더링",
        body: "브라우저가 파서로 HTML의 텍스트와 태그를 분리하고(파싱), 그 정보로 화면에 렌더링한다.",
        changed: [["+", "파싱 → 렌더링"]],
        focus: ["br"],
        entities: [...base, tag("t-r", above(b, 1.0), "파싱 → 렌더링", "res")],
        tiles: [t("서버 역할", "전달자"), t("화면 생성", "브라우저 렌더링")],
      },
    ];
  },
};

// =========================================================================== 4절 UI·데이터·제어 분리
const scene4: SceneDef = {
  badge: "개념",
  steps: () => {
    const w = web({ label: "웹 서버" });
    const b = br();
    const files = (slots: { text: string; tone: Tone }[], label: string): Entity =>
      shelf("files", uv(-2, 5), slots, { label, cell: 1.0 });
    return [
      {
        title: "세 부분 분리",
        body: "개발 원칙은 UI, 데이터, 제어(로직)를 논리적으로 나눠 만드는 것이다. 모듈화해 두면 유지보수성이 극대화된다.",
        changed: [["+", "UI · 데이터 · 제어"]],
        focus: ["files"],
        entities: [
          w,
          files(
            [
              { text: "UI", tone: "paper" },
              { text: "데이터", tone: "l7" },
              { text: "제어", tone: "warn" },
            ],
            "분리 원칙",
          ),
        ],
        tiles: [t("분리 원칙", "UI · 데이터 · 제어"), t("목적", "유지보수성")],
      },
      {
        title: "HTML에 섞임",
        body: "HTML 하나에 문서 텍스트(데이터)와 보기 좋게 꾸미는 표현 정보가 함께 들어 있다. 이 원칙을 어긴 구조다.",
        changed: [["~", "HTML 한 파일에 데이터 + 표현"]],
        focus: ["files"],
        entities: [w, files([{ text: "HTML", tone: "warn" }], "데이터 + 표현이 섞임")],
        tiles: [t("분리 원칙", "어김", "warn"), t("목적", "유지보수성")],
      },
      {
        title: "CSS로 분리",
        body: "표현을 별도 파일인 CSS로 떼어 냈고, 사진은 이미지 파일로 따로 온다. 브라우저가 HTML·CSS·이미지를 조합해 렌더링한다.",
        changed: [["~", "HTML에서 CSS 분리"], ["+", "이미지 파일"]],
        focus: ["files", "rs"],
        entities: [
          w,
          b,
          files(
            [
              { text: "HTML", tone: "l7" },
              { text: "CSS", tone: "paper" },
              { text: "이미지", tone: "paper" },
            ],
            "HTML + CSS + 이미지",
          ),
          wire("rs", w, b, "res", "HTML + CSS + 이미지"),
        ],
        tiles: [t("분리 원칙", "표현을 CSS로 분리", "res"), t("데이터 방향", "서버 → 클라이언트 단방향")],
      },
    ];
  },
};

// =========================================================================== 5절 CGI
const scene5: SceneDef = {
  badge: "개념",
  steps: () => {
    const b = br();
    const cgi = (o: O = {}) => proc("cgi", P.was, "CGI", { sub: "C·C++ 플러그인", ...o });
    return [
      {
        title: "전달자 서버",
        body: "처음 웹 서버가 하던 일은 리소스를 송신하는 전달자 역할뿐이었다.",
        changed: [["+", "송수신만 하는 웹 서버"]],
        focus: ["web", "rq"],
        entities: [b, web({ sub: "송수신만" }), wire("rq", b, web(), "req", "리소스 요청")],
        tiles: [t("로직 위치", "없음"), t("서버 역할", "전달자")],
      },
      {
        title: "접근 통제 필요",
        body: "리소스는 정보다. 정보에 접근 통제를 하려면 송수신 체계에 로직을 넣어야 한다는 개념이 생겼다.",
        changed: [["~", "접근 통제 필요"]],
        focus: ["web"],
        entities: [b, web({ sub: "송수신만", emphasis: "alert" }), tag("t-ac", above(web(), 1.0), "정보 → 접근 통제?", "warn")],
        tiles: [t("로직 위치", "없음"), t("서버 역할", "전달자")],
      },
      {
        title: "CGI 플러그인",
        body: "송수신 체계에 C, C++ 같은 네이티브 언어로 만든 플러그인을 꽂았고, 이것이 CGI다. 서버에 로직이 들어가기 시작했다.",
        key: "서버에 로직이 들어가기 시작한 것이 CGI다.",
        changed: [["+", "CGI 플러그인"]],
        focus: ["cgi", "web", "rq"],
        entities: [
          b,
          web({ sub: "송수신 + 로직" }),
          cgi(),
          pipe("p-cgi", web(), cgi()),
          wire("rq", b, web(), "req", "/…/x.cgi?a=3&b=4"),
        ],
        tiles: [t("로직 위치", "웹 서버 플러그인(CGI)", "l7"), t("서버 역할", "송수신 + 로직")],
      },
    ];
  },
};

// =========================================================================== 6절 로그인과 상태
const scene6: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "login",
      label: "로그인 판단",
      options: [
        { value: "ok", label: "맞음" },
        { value: "fail", label: "틀림" },
      ],
    },
  ],
  defaults: { login: "ok" },
  steps: (p) => {
    const ok = p.login !== "fail";
    const b = br();
    const w = web({ sub: "송수신 + 로직" });
    const c = proc("cgi", P.was, "CGI", { sub: "접근 통제 로직" });
    const d = dbb();
    return [
      {
        title: "로그인 입력",
        body: "로그인은 서버 입장에서 원격 사용자의 입력이고 메서드는 POST다. 서버에는 쓰기(write)를 일으킬 수 있는 입력이 도착한다.",
        changed: [["+", "POST 아이디·패스워드"]],
        focus: ["br", "web", "rq"],
        entities: [b, w, c, pipe("p-cgi", w, c), wire("rq", b, w, "req", "POST id·password")],
        tiles: [t("메서드", "POST", "req"), t("입력 출처", "원격 사용자")],
      },
      {
        title: "맞다·틀리다 판단",
        body: ok
          ? "플러그인의 로직이 기준에 따라 맞다·틀리다를 판단하고, 성공이면 \"누구누구님 안녕하세요\" 화면으로 간다. 경우의 수가 생기는 것이 로직이다."
          : "플러그인의 로직이 기준에 따라 맞다·틀리다를 판단하고, 실패면 \"누구시더라\" 화면으로 간다. 경우의 수가 생기는 것이 로직이다.",
        changed: [["+", ok ? "성공 화면" : "실패 화면"]],
        focus: ["cgi", "web", "rs"],
        controls: ["login"],
        entities: [
          b,
          w,
          { ...c, emphasis: "alert" as const },
          pipe("p-cgi", w, c),
          wire("rs", w, b, ok ? "res" : "bad", ok ? "누구누구님 안녕하세요" : "누구시더라"),
        ],
        tiles: [t("로그인 판단", ok ? "맞음" : "틀림", ok ? "res" : "bad"), t("로직 위치", "웹 서버 플러그인(CGI)", "l7")],
      },
      {
        title: "서버는 DB에 기억",
        body: "상호작용이 생기면 상태가 생기고, 어디까지 전이했는지 기억해야 한다. 클라이언트가 수백·수천·수만 명이라 서버는 파일 대신 DB를 구성 요소로 넣었다.",
        changed: [["+", "DB (서버의 기억)"]],
        focus: ["db", "wr"],
        entities: [b, w, c, pipe("p-cgi", w, c), d, wire("wr", c, d, "l7", "상태 기록")],
        tiles: [t("상태 기억(서버)", "DB", "l7"), t("방향", "양방향 상호작용")],
      },
      {
        title: "클라이언트는 쿠키",
        body: "기억은 서버 혼자 하는 일이 아니다. 클라이언트도 어디까지 했는지 기억해야 하고, 초창기에는 쿠키를 썼다. 훗날 로컬 스토리지로 이어졌다.",
        changed: [["+", "브라우저 쿠키"]],
        focus: ["br"],
        entities: [b, w, c, pipe("p-cgi", w, c), d, tag("t-ck", above(b, 1.0), "쿠키 (훗날 로컬 스토리지)", "res")],
        tiles: [t("상태 기억(서버)", "DB", "l7"), t("상태 기억(클라이언트)", "쿠키", "res")],
      },
    ];
  },
};

// =========================================================================== 7절 브라우저에 로직
const scene7: SceneDef = {
  badge: "개념",
  steps: () => {
    const b = br({ label: "브라우저", sub: "문서 뷰어" });
    const js = proc("js", uv(1, -5), "JavaScript", { sub: "V8 같은 엔진이 실행", labelPos: "front" });
    const applet = proc("applet", uv(1, 0), "자바 애플릿", { sub: "OS를 건드릴 수 없음", labelPos: "front" });
    const ax = proc("ax", uv(1, 5), "ActiveX", { sub: "C++ 네이티브 코드", tone: "warn", labelPos: "front" });
    return [
      {
        title: "뷰어를 앱으로",
        body: "문서 뷰어였던 브라우저에 플러스 알파를 덧대 애플리케이션처럼 만들고 싶어 했다. 브라우저에 원래 없던 추가 기능, 즉 코드가 필요해졌다.",
        changed: [["~", "브라우저에도 로직 필요"]],
        focus: ["br"],
        entities: [b, tag("t-need", above(b, 1.0), "추가 코드가 필요", "warn")],
        tiles: [t("로직 위치", "브라우저", "res"), t("브라우저 역할", "문서 뷰어")],
      },
      {
        title: "JavaScript",
        body: "넷스케이프가 짧은 시간에 브라우저에 넣을 스크립트를 만들었다. 이름은 모카, 라이브스크립트를 거쳐 JavaScript가 됐다.",
        changed: [["+", "JavaScript"]],
        focus: ["js"],
        entities: [b, js, pipe("p-js", b, js)],
        tiles: [t("로직 위치", "브라우저", "res"), t("실행 엔진", "V8 같은 엔진")],
      },
      {
        title: "애플릿 vs ActiveX",
        body: "추가 기능은 두 갈래로 갈렸다. 자바 애플릿은 보안을 고려해 OS를 건드릴 수 없었고, MS의 ActiveX는 C++ 네이티브 코드로 OS에 영향을 줄 수 있었다.",
        changed: [["+", "자바 애플릿"], ["+", "ActiveX"]],
        focus: ["applet", "ax"],
        entities: [b, js, pipe("p-js", b, js), applet, pipe("p-ap", b, applet), ax, pipe("p-ax", b, ax)],
        tiles: [t("플러그인", "애플릿 vs ActiveX"), t("OS 영향", "ActiveX만 가능", "warn")],
      },
      {
        title: "ActiveX 퇴장",
        body: "OS까지 건드릴 수 있던 ActiveX는 보안 문제로 사라졌다. 같은 사고가 서버의 CGI에서도 터졌다(8절).",
        changed: [["~", "ActiveX 퇴장"]],
        focus: ["ax"],
        entities: [
          b,
          js,
          pipe("p-js", b, js),
          applet,
          pipe("p-ap", b, applet),
          { ...ax, tone: "bad" as const, emphasis: "down" as const },
          pipe("p-ax", b, ax, { style: "bad" }),
        ],
        tiles: [t("플러그인", "애플릿 vs ActiveX"), t("ActiveX", "보안 문제로 사라짐", "bad")],
      },
    ];
  },
};

// =========================================================================== 8절 WAS와 JVM
const scene8: SceneDef = {
  badge: "과정",
  steps: () => {
    const w = web();
    const cgi = (o: O = {}) => proc("cgi", P.was, "CGI", { sub: "네이티브 코드", ...o });
    const jvm = proc("jvm", uv(5, 5), "JVM", { sub: "유저 모드 프로세스", labelPos: "front" });
    const os = box("os", P.db, [1.8, 1.8, 0.9], "neutral", "OS", { sub: "하드웨어 + 운영체제", labelPos: "front" });
    return [
      {
        title: "CGI의 사고",
        body: "서버 쪽 CGI에서 클라이언트의 ActiveX와 같은 사고가 터졌다. 문제는 CGI가 플랫폼에 의존하는 네이티브 코드라는 점이었다.",
        changed: [["~", "CGI 사고"]],
        focus: ["cgi"],
        entities: [w, cgi({ tone: "bad", emphasis: "alert" }), pipe("p-cgi", w, cgi(), { style: "bad" })],
        tiles: [t("로직 위치", "웹 서버 플러그인(CGI)", "bad"), t("서버 구성", "1대")],
      },
      {
        title: "WAS 탄생",
        body: "로직을 웹 서버에서 떼어 웹 애플리케이션 서버(WAS)로 옮겼다. 웹 서버는 원래대로 송수신만 하고, 서버가 두 대로 나뉘었다.",
        changed: [["-", "CGI"], ["+", "WAS"]],
        focus: ["was", "fw"],
        entities: [w, was({ sub: "로직 · 자바" }), pipe("p-w", w, was()), wire("fw", w, was(), "req", "요청 전달")],
        tiles: [t("로직 위치", "WAS", "l7"), t("서버 구성", "2대")],
      },
      {
        title: "JVM 안에서만",
        body: "언어는 자바로 바꿨다. 자바 코드는 유저 모드 프로세스인 JVM 안에서만 움직인다. JVM은 CPU라는 하드웨어를 소프트웨어로 구현한 가상 머신이다.",
        changed: [["+", "JVM"]],
        focus: ["jvm", "was"],
        entities: [w, was({ sub: "로직 · 자바" }), pipe("p-w", w, was()), jvm, pipe("p-j", was(), jvm)],
        tiles: [t("로직 위치", "WAS", "l7"), t("서버 구성", "2대"), t("실행 환경", "JVM(가상 머신)")],
      },
      {
        title: "OS는 못 건드림",
        body: "JVM이 막으면 자바 코드는 OS를 마음대로 건드릴 수 없다. 그래서 네이티브 코드였던 CGI보다 보안성이 좋아졌다.",
        key: "자바 코드는 JVM이 막으면 OS를 건드릴 수 없다.",
        changed: [["+", "OS 접근 차단"]],
        focus: ["jvm", "os", "blk"],
        entities: [
          w,
          was({ sub: "로직 · 자바" }),
          pipe("p-w", w, was()),
          jvm,
          pipe("p-j", was(), jvm),
          os,
          wire("blk", jvm, os, "bad", "OS 직접 접근", { fail: true }),
        ],
        tiles: [t("로직 위치", "WAS", "l7"), t("OS 접근", "JVM이 차단", "res")],
      },
    ];
  },
};

// =========================================================================== 9절 서블릿·JSP·JDBC
const scene9: SceneDef = {
  badge: "과정",
  controls: [
    {
      kind: "toggle",
      id: "found",
      label: "DB 조회 결과",
      options: [
        { value: "found", label: "found" },
        { value: "none", label: "not found" },
      ],
    },
  ],
  defaults: { found: "found" },
  steps: (p) => {
    const hit = p.found !== "none";
    const b = br();
    const w = was({ sub: "서블릿 · JSP" });
    const d = dbb();
    const jsp = (slots: { text: string; tone: Tone }[], label: string): Entity =>
      shelf("jsp", uv(5, 5), slots, { label, cell: 1.0 });
    const base: Entity[] = [b, w, d, pipe("p-wd", w, d)];
    return [
      {
        title: "서블릿 → JSP",
        body: "서버에서 도는 자바 플러그인을 서블릿이라 했다. URI마다 서블릿을 짜기 번거로워, 기본 틀은 HTML이고 군데군데 빈칸을 뚫은 JSP가 나왔다.",
        changed: [["+", "JSP 틀 (HTML + 빈칸)"]],
        focus: ["jsp", "rq"],
        entities: [
          ...base,
          jsp(
            [
              { text: "HTML 틀", tone: "paper" },
              { text: "빈칸", tone: "warn" },
              { text: "HTML 틀", tone: "paper" },
            ],
            "JSP 템플릿",
          ),
          wire("rq", b, w, "req", "로그인 요청"),
        ],
        tiles: [t("로직 위치", "WAS", "l7"), t("문서 성격", "아직 틀(빈칸)")],
      },
      {
        title: "JDBC로 SQL",
        body: "WAS는 DB 제조사와 상관없는 추상화된 인터페이스(JDBC)로 DB에 붙는다. 로그인은 SELECT … WHERE id = ? AND password = ? 같은 SQL 질의로 확인한다.",
        changed: [["+", "JDBC · SQL 질의"]],
        focus: ["was", "db", "sql"],
        entities: [...base, wire("sql", w, d, "l7", "SELECT … WHERE id=? AND password=?")],
        tiles: [t("로직 위치", "WAS", "l7"), t("DB 연결", "JDBC (SQL 질의)")],
      },
      {
        title: "결과 응답",
        body: hit
          ? "DB가 found로 응답한다. 찾았다는 결과가 WAS로 돌아와 JSP의 빈칸을 채울 준비가 된다."
          : "DB가 not found로 응답한다. 못 찾았다는 결과가 WAS로 돌아와 실패 화면을 만들 준비가 된다.",
        changed: [["+", hit ? "found" : "not found"]],
        focus: ["db", "was", "rs"],
        controls: ["found"],
        entities: [...base, wire("rs", d, w, hit ? "res" : "bad", hit ? "found" : "not found")],
        tiles: [t("DB 응답", hit ? "found" : "not found", hit ? "res" : "bad"), t("로직 위치", "WAS", "l7")],
      },
      {
        title: "동적 HTML 생성",
        body: hit
          ? "WAS가 빈칸을 채워 \"누구누구님 안녕하세요\" 문서를 그 자리에서 만든다. 이렇게 서버 애플리케이션이 중간에 만든 문서가 동적(dynamic) 문서다."
          : "WAS가 \"누구시더라\" 문서를 그 자리에서 만든다. 이렇게 서버 애플리케이션이 중간에 만든 문서가 동적(dynamic) 문서다.",
        key: "디스크에 있는 문서는 정적, 서버가 만든 문서는 동적이다.",
        changed: [["+", "동적 HTML 응답"]],
        focus: ["was", "br", "html"],
        controls: ["found"],
        entities: [
          ...base,
          wire("html", w, b, hit ? "res" : "bad", hit ? "누구누구님 안녕하세요" : "누구시더라"),
        ],
        tiles: [t("문서 성격", "동적(dynamic)", "res"), t("DB 응답", hit ? "found" : "not found", hit ? "res" : "bad")],
      },
    ];
  },
};

// =========================================================================== 10절 프레임워크와 MVC
const scene10: SceneDef = {
  badge: "개념",
  steps: () => {
    const b = br({ label: "브라우저" });
    const ctl = (o: O = {}) => server("ctl", uv(0, 0), "컨트롤러", { tone: "l7", sub: "URI 분류·호출", ...o });
    const view = (o: O = {}) => box("view", uv(5, -5), [1.8, 1.8, 1.2], "l7", "뷰 (View)", { sub: "JSP 같은 화면", labelPos: "front", ...o });
    const model = (o: O = {}) => box("model", uv(5, 5), [1.8, 1.8, 1.2], "l7", "모델 (Model)", { sub: "데이터", labelPos: "front", ...o });
    const d = db("db", uv(10, 5), "DB", { labelPos: "front" });
    return [
      {
        title: "Spring이 맡다",
        body: "인스턴스 관리, URI 분류(디스패치), 호출을 한 번에 해 주는 것이 프레임워크이고 대표가 Spring이다.",
        changed: [["+", "프레임워크(Spring)"]],
        focus: ["ctl", "rq"],
        entities: [
          b,
          ctl(),
          tag("t-sp", above(ctl(), 1.0), "Spring (프레임워크)", "l7"),
          wire("rq", b, ctl(), "req", "URI 요청"),
        ],
        tiles: [t("프레임워크", "Spring", "l7"), t("컨트롤러 역할", "URI별 호출")],
      },
      {
        title: "뷰 생성",
        body: "컨트롤러가 URI에 따라 어떤 코드를 작동시킬지 정하고, 눈에 보이는 프런트 쪽인 뷰를 생성한다.",
        changed: [["+", "뷰(View)"]],
        focus: ["view", "ctl", "mk"],
        entities: [b, ctl(), view(), wire("mk", ctl(), view(), "l7", "뷰 생성")],
        tiles: [t("프레임워크", "Spring", "l7"), t("구조", "MVC 중 뷰")],
      },
      {
        title: "모델 취합",
        body: "컨트롤러가 관련 데이터인 모델도 취합한다. 뷰·모델·컨트롤러로 나뉘는 MVC가 4절의 UI·데이터·제어 분리 원칙 그 자체다.",
        key: "MVC가 모놀리식 웹의 전형적인 완성형이다.",
        changed: [["+", "모델(Model) · DB"]],
        focus: ["model", "ctl", "db"],
        entities: [
          b,
          ctl(),
          view(),
          model(),
          d,
          pipe("p-v", ctl(), view()),
          pipe("p-md", model(), d),
          wire("gt", ctl(), model(), "l7", "데이터 취합"),
        ],
        tiles: [t("프레임워크", "Spring", "l7"), t("구조", "MVC 완성형", "res")],
      },
    ];
  },
};

// =========================================================================== 11절 모던 웹
const scene11: SceneDef = {
  badge: "비교",
  controls: [
    {
      kind: "toggle",
      id: "render",
      label: "응답 방식",
      options: [
        { value: "ssr", label: "SSR (HTML 응답)" },
        { value: "csr", label: "UI 분리 (JSON 응답)" },
      ],
    },
  ],
  defaults: { render: "ssr" },
  steps: (p) => {
    const ssr = p.render !== "csr";
    const pc = host("pc", uv(-5, -5), "PC", { labelPos: "front" });
    const ph = host("phone", uv(-5, 0), "휴대폰", { size: [1.0, 1.0, 1.6], labelPos: "front" });
    const tb = host("tablet", uv(-5, 5), "태블릿", { size: [1.5, 1.5, 0.5], labelPos: "front" });
    const w = was({ label: ssr ? "WAS (화면 생성)" : "WAS (API)", sub: ssr ? "기기마다 HTML" : "JSON 데이터만" });
    const d = dbb();
    const cl = [pc, ph, tb];
    const base: Entity[] = [...cl, w];
    return [
      {
        title: "클라이언트 다양화",
        body: "클라이언트가 PC뿐 아니라 휴대폰, 태블릿, 다른 OS로 다양해졌다. 그때그때 UI(뷰)를 다 맞춰 고쳐야 하는 상황이 됐다.",
        changed: [["+", "PC · 휴대폰 · 태블릿"]],
        focus: ["pc", "phone", "tablet"],
        entities: [...cl, was({ label: "WAS (JSP)", sub: "완벽한 SSR" })],
        tiles: [t("클라이언트", "PC · 휴대폰 · 태블릿"), t("화면 생성", "서버(SSR)", "l7")],
      },
      {
        title: "응답 비교",
        body: ssr
          ? "SSR에서는 서버가 접속한 기기마다 화면을 그려 HTML로 보내야 해서 렌더링하기 어렵다."
          : "UI와 데이터를 분리하면 UI는 클라이언트에서 즉시 생성하고, 서버는 JSON·XML 데이터만 응답한다. 이미 그려진 UI에 데이터를 끼워 넣는다.",
        key: "UI와 데이터를 완벽하게 분리한 것이 모던 웹이다.",
        changed: [["~", ssr ? "서버가 기기마다 HTML 생성" : "서버는 JSON만 응답"]],
        focus: ["was", "pc", "phone", "tablet"],
        controls: ["render"],
        entities: ssr
          ? [
              ...cl,
              { ...w, emphasis: "alert" as const },
              wire("r1", w, pc, "warn", "PC용 HTML"),
              wire("r2", w, ph, "warn", "휴대폰용 HTML"),
              wire("r3", w, tb, "warn", "태블릿용 HTML"),
            ]
          : [
              ...cl,
              w,
              wire("r1", w, pc, "res", "JSON"),
              wire("r2", w, ph, "res", "JSON"),
              wire("r3", w, tb, "res", "JSON"),
              tag("t-ui", above(ph, 1.0), "UI는 직접 그림", "res"),
            ],
        tiles: [
          t("화면 생성", ssr ? "서버(SSR)" : "클라이언트", ssr ? "l7" : "res"),
          t("응답 크기(예시)", ssr ? "40 KB" : "3 KB", ssr ? "warn" : "res"),
        ],
      },
      {
        title: "CRUD가 API로",
        body: "서버 리소스(DB 레코드)에 하는 일은 읽기(GET)와 쓰기이고, 쓰기는 생성·수정·삭제로 나뉜다. 이 CRUD가 함수화돼 API가 됐다.",
        changed: [["+", "CRUD API"]],
        focus: ["was", "db", "crud"],
        controls: ["render"],
        entities: [
          ...base,
          d,
          pipe("p-wd", w, d),
          wire("crud", w, d, "l7", "Create · Read · Update · Delete"),
        ],
        tiles: [
          t("화면 생성", ssr ? "서버(SSR)" : "클라이언트", ssr ? "l7" : "res"),
          t("응답 크기(예시)", ssr ? "40 KB" : "3 KB", ssr ? "warn" : "res"),
          t("서버 인터페이스", "CRUD API"),
        ],
      },
    ];
  },
};

// =========================================================================== 12절 3티어와 APM
const scene12: SceneDef = {
  badge: "개념",
  steps: () => {
    const w = web({ label: "웹 서버", sub: "1티어" });
    const a = was({ sub: "2티어" });
    const d = dbb({ sub: "3티어" });
    const apm = proc("apm", uv(7.5, 6), "APM", { sub: "Scouter · Pinpoint", labelPos: "front" });
    const base: Entity[] = [w, a, d, pipe("p-wa", w, a), pipe("p-ad", a, d)];
    return [
      {
        title: "웹 · WAS · DB",
        body: "웹 서버 티어, WAS 티어, DB 티어가 합쳐 3티어다. 3티어 솔루션 베이스로 가게 됐다.",
        changed: [["+", "3티어"]],
        focus: ["web", "was", "db"],
        entities: base,
        tiles: [t("티어 수", "3티어", "l7"), t("백엔드", "WAS · DB")],
      },
      {
        title: "뒤쪽이 백엔드",
        body: "3티어 중 뒷부분(WAS와 DB)이 백엔드다. 백엔드는 웹 클라이언트와 상관없이 관리자에게 아주 중요한 관리 포인트가 됐다.",
        changed: [["~", "백엔드 = WAS + DB"]],
        focus: ["was", "db"],
        entities: [...base, tag("t-be", above(a, 1.0), "백엔드", "l7")],
        tiles: [t("티어 수", "3티어", "l7"), t("백엔드", "WAS · DB", "l7")],
      },
      {
        title: "APM 등장",
        body: "백엔드를 관리하려면 WAS와 DB 둘에 개입해야 해서 APM(Application Performance Management)이 등장했다. 대표적으로 Scouter, Pinpoint가 있다.",
        changed: [["+", "APM"]],
        focus: ["apm", "was", "db"],
        entities: [...base, apm, pipe("p-aw", apm, a, { style: "dashed" }), pipe("p-ad2", apm, d, { style: "dashed" })],
        tiles: [t("티어 수", "3티어", "l7"), t("APM 감시", "2가지")],
      },
      {
        title: "감시 항목",
        body: "APM은 기본적으로 DB에 질의했을 때 응답이 얼마나 지연되는지(응답 시간)와 JVM이 잘 작동하는지를 모니터링한다.",
        changed: [["+", "DB 응답 시간 · JVM 상태"]],
        focus: ["apm", "was", "db"],
        entities: [
          ...base,
          apm,
          pipe("p-aw", apm, a, { style: "dashed" }),
          pipe("p-ad2", apm, d, { style: "dashed" }),
          tag("t-jvm", above(a, 1.0), "JVM 상태", "l7"),
          tag("t-dbt", above(d, 1.0), "DB 응답 시간", "l7"),
        ],
        tiles: [t("티어 수", "3티어", "l7"), t("APM 감시", "2가지", "res"), t("감시 대상", "DB 응답 시간 · JVM")],
      },
    ];
  },
};

// =========================================================================== 13절 앞단 보안과 입력 공격
const ATK: Record<string, { label: string; text: string }> = {
  os: { label: "rm -rf …", text: "OS 명령 주입: 입력의 운영체제 명령이 실행된다" },
  xss: { label: "<script>…", text: "XSS: 게시물에 넣은 스크립트가 다른 사용자 브라우저에서 실행된다" },
  csrf: { label: "위조된 입력", text: "CSRF: 위조된 입력이 정상 요청처럼 들어온다" },
};

const scene13: SceneDef = {
  badge: "문제",
  controls: [
    {
      kind: "toggle",
      id: "atk",
      label: "입력 공격 유형",
      options: [
        { value: "os", label: "OS 명령 주입" },
        { value: "xss", label: "XSS" },
        { value: "csrf", label: "CSRF" },
      ],
    },
    {
      kind: "toggle",
      id: "waf",
      label: "입력 검증",
      options: [
        { value: "on", label: "WAF가 검사" },
        { value: "off", label: "검증 없음" },
      ],
    },
  ],
  defaults: { atk: "os", waf: "on" },
  steps: (p) => {
    const a = ATK[String(p.atk)] ?? ATK.os;
    const guard = p.waf !== "off";
    const c = host("cl", uv(-10, 0), "클라이언트", { labelPos: "front" });
    const ips = (o: O = {}) => box("ips", uv(-5, 0), [1.6, 1.6, 1.4], "l3", "IPS", { icon: "firewall", sub: "인라인", labelPos: "front", ...o });
    const waf = (o: O = {}) => box("waf", uv(0, 0), [1.8, 1.8, 1.6], "l7", "SSL 종료 + WAF", { icon: "firewall", labelPos: "front", ...o });
    const srv = (o: O = {}) => server("srv", uv(5, 0), "웹 서버 · WAS", { tone: "l7", ...o });
    return [
      {
        title: "첫 방어선 IPS",
        body: "제일 앞에 IPS가 온다. 첫 번째 방어 대응 체계이고 인라인 구조라 패킷 수준에서 뭔가를 본다.",
        changed: [["+", "IPS (인라인)"]],
        focus: ["ips", "q"],
        entities: [c, ips(), waf(), srv(), wire("q", c, ips(), "req", "패킷")],
        tiles: [t("1차 방어", "IPS", "l3"), t("검사 수준", "패킷")],
      },
      {
        title: "SSL 종료 · WAF",
        body: "그 뒤에 SSL 처리와 웹 애플리케이션 방화벽(WAF)이 오고 보통 하나로 묶인다. SSL 종료 지점까지는 암호문이고 그 뒤로는 평문이라 WAF가 평문 데이터를 보고 판단한다.",
        changed: [["+", "SSL 종료 + WAF"]],
        focus: ["waf", "q2"],
        entities: [c, ips(), waf(), srv(), wire("q2", ips(), waf(), "req", "HTTPS 암호문"), tag("t-pl", above(waf(), 1.0), "여기부터 평문", "res")],
        tiles: [t("1차 방어", "IPS", "l3"), t("2차 방어", "SSL 종료 + WAF", "l7")],
      },
      {
        title: "입력 공격",
        body: guard
          ? `서버에 오는 원격 입력은 공격 통로가 된다. ${a.text}. WAF가 평문 입력을 검사해 앞단에서 막는다.`
          : `서버에 오는 원격 입력은 공격 통로가 된다. ${a.text}. 입력 검증이 없으면 그대로 서버까지 들어온다.`,
        changed: [["+", `입력 공격: ${a.label}`]],
        focus: guard ? ["waf", "atk"] : ["srv", "atk"],
        controls: ["atk", "waf"],
        entities: guard
          ? [c, ips(), waf({ emphasis: "alert" }), srv(), wire("atk", ips(), waf(), "bad", a.label, { fail: true })]
          : [c, ips(), waf({ emphasis: "dim" }), srv({ emphasis: "alert" }), wire("atk", waf(), srv(), "bad", a.label), tag("t-bad", above(srv(), 1.0), "공격 입력이 도달", "bad")],
        tiles: [
          t("입력 유형", String(p.atk) === "os" ? "OS 명령 주입" : String(p.atk) === "xss" ? "XSS" : "CSRF", "bad"),
          t("공격 결과", guard ? "WAF가 차단" : "서버까지 도달", guard ? "res" : "bad"),
        ],
      },
      {
        title: "SOP · CORS",
        body: "입력 검증은 코드 레벨이면 시큐어 코딩이고 외부 장비가 하면 WAF다. CSRF를 막는 과정에서 SOP와 CORS가 나왔다.",
        changed: [["+", "CSRF 대응: SOP · CORS"]],
        focus: ["cl", "srv"],
        entities: [c, srv(), tag("t-cs", above(c, 1.0), "CSRF 대응 → SOP · CORS", "warn")],
        tiles: [t("2차 방어", "SSL 종료 + WAF", "l7"), t("CSRF 대응", "SOP · CORS")],
      },
    ];
  },
};

// =========================================================================== 14절 세션 공유와 한계
const scene14: SceneDef = {
  badge: "실험",
  controls: [
    { kind: "range", id: "n", label: "WAS 대수", min: 1, max: 3, step: 1, unit: "대" },
    {
      kind: "toggle",
      id: "share",
      label: "세션 객체",
      options: [
        { value: "local", label: "WAS마다 따로" },
        { value: "shared", label: "공유된다고 가정" },
      ],
    },
  ],
  defaults: { n: 2, share: "local" },
  steps: (p) => {
    const n = Math.min(3, Math.max(1, Number(p.n ?? 2)));
    const share = p.share === "shared";
    const c = br({ label: "브라우저" });
    const wasAt = [uv(5, -5), uv(5, 0), uv(5, 5)];
    const mkWas = (i: number, o: O = {}): Block =>
      server(`was${i + 1}`, wasAt[i], `WAS ${i + 1}`, { tone: "l7", size: [1.8, 1.8, 2.2], labelPos: i === 2 ? "front" : "top", ...o });
    const keep = (i: number) => (share || i === 0 ? { meter: { value: 1, max: 1, label: share ? "공유 세션" : "세션 객체", tone: "res" as const } } : {});
    const all = (extra: (i: number) => O = () => ({})) => Array.from({ length: n }, (_, i) => mkWas(i, { ...keep(i), ...extra(i) }));
    const lost = n > 1 && !share;
    return [
      {
        title: "세션은 WAS마다",
        body: "세션 객체는 로그인 상태를 관리하려고 나왔고, WAS가 1번이면 로그인 정보는 그 WAS 안에 있다. 클라이언트와 서버가 세션을 서로 공유하며 통제한다.",
        changed: [["+", "WAS 1의 세션 객체"]],
        focus: ["was1", "rq"],
        entities: [c, mkWas(0, keep(0)), wire("rq", c, mkWas(0), "req", "로그인 + 세션 ID")],
        tiles: [t("WAS 대수", "1대"), t("세션 객체", "WAS 1에 있음", "res")],
      },
      {
        title: "여러 대와 세션",
        body: lost
          ? "WAS가 여러 대면 세션 객체는 WAS마다 별도다. 다른 WAS로 가면 세션이 없어 매번 다시 로그인해야 한다."
          : n === 1
            ? "WAS가 한 대면 세션을 나눌 일이 없어 로그인이 유지된다. 대수를 늘려 보면 달라진다."
            : "세션 정보가 모든 WAS에 공유되면 어느 WAS로 가도 로그인이 유지된다. 모놀리식 웹은 이 공유 처리가 어렵다.",
        key: "사용자가 WAS를 오갈 때마다 로그인할 수는 없으므로 세션 정보가 공유돼야 한다.",
        changed: [["+", lost ? "다른 WAS에서 세션 없음" : "로그인 유지"]],
        focus: lost ? ["was2", "rq"] : ["was1", "rq"],
        controls: ["n", "share"],
        entities: [
          c,
          ...all((i) => (lost && i === 1 ? { emphasis: "alert" as const, sub: "세션 없음" } : {})),
          wire("rq", c, lost ? mkWas(1) : mkWas(0), lost ? "bad" : "res", lost ? "세션 ID → 다시 로그인" : "세션 ID → 로그인 유지", { fail: lost }),
        ],
        tiles: [t("WAS 대수", `${n}대`), t("로그인", lost ? "풀림" : "유지", lost ? "bad" : "res")],
      },
      {
        title: "통째 복제",
        body: "기능을 서버 하나에 다 모아 놓고 그런 서버를 여러 개 두는 단순 양적 팽창을 했고, 이것이 스케일 아웃이다. 하드웨어 스펙을 올리는 것은 스케일 업이다.",
        changed: [["~", "모든 기능이 든 WAS 복제"]],
        focus: ["was1", "was2", "was3"].slice(0, Math.max(1, n)),
        controls: ["n", "share"],
        entities: [c, ...all(() => ({ sub: "모든 기능" }))],
        tiles: [t("WAS 대수", `${n}대`), t("확장 방식", "스케일 아웃", "l7"), t("서버당 기능", "전부")],
      },
      {
        title: "쿠키 세션 ID",
        body: "쿠키로 세션 ID를 내려 주면 모든 요청마다 쿠키가 서버로 전송돼 사용자를 식별한다. 쿠키 양이 늘면 불필요한 네트워크 트래픽 등 문제가 생긴다.",
        changed: [["+", "Set-Cookie: JSESSIONID"]],
        focus: ["br", "was1", "ck"],
        entities: [c, mkWas(0, keep(0)), wire("ck", mkWas(0), c, "res", "Set-Cookie: JSESSIONID=abc123"), tag("t-ck", above(c, 1.0), "요청마다 쿠키 전송", "warn")],
        tiles: [t("세션 식별", "쿠키의 세션 ID"), t("쿠키 증가", "네트워크 트래픽 증가", "warn")],
      },
    ];
  },
};

// =========================================================================== 질의응답
const sceneQa: SceneDef = {
  badge: "문답",
  steps: () => {
    const b = host("br", uv(-10, 0), "브라우저", { labelPos: "front" });
    const waf = (o: O = {}) => box("waf", uv(-5, 0), [1.8, 1.8, 1.6], "l7", "WAF", { icon: "firewall", labelPos: "front", ...o });
    const a = (o: O = {}) => server("was", uv(0, 0), "WAS", { tone: "l7", size: [1.8, 1.8, 2.6], ...o });
    const d = db("db", uv(5, 0), "DB", { labelPos: "front" });
    const base = (o: { was?: O; waf?: O } = {}): Entity[] => [b, waf(o.waf), a(o.was), d];
    return [
      {
        title: "모놀리식의 범위",
        body: "WAS가 들어와도 모놀리식이다. JSP와 Spring MVC까지가 모놀리식이고, 분해는 UI와 데이터를 나눈 모던 웹과 마이크로서비스에서 일어난다.",
        changed: [["~", "WAS 도입 ≠ 분해"]],
        focus: ["was"],
        entities: [...base({ was: { emphasis: "alert" } }), tag("t-mono", above(a(), 1.0), "JSP · Spring MVC까지 모놀리식", "l7")],
        tiles: [t("구조", "WAS 도입 후에도 모놀리식", "l7"), t("분해 시작", "모던 웹 · 마이크로서비스")],
      },
      {
        title: "입력 검증",
        body: "원격 입력은 신뢰할 수 없어 반드시 검증한다. 코드 레벨에서 하면 시큐어 코딩, 외부 장비가 해 주면 WAF다. 모던 웹은 WAF가 API 서버 앞에 붙어야 한다.",
        changed: [["+", "시큐어 코딩 · WAF"]],
        focus: ["waf", "was", "inp"],
        entities: [
          ...base(),
          wire("inp", b, waf(), "req", "원격 입력"),
          tag("t-waf", above(waf(), 1.0), "외부 장비 검증", "l7"),
          tag("t-sc", above(a(), 1.0), "코드 레벨 검증 (시큐어 코딩)", "l7"),
        ],
        tiles: [t("입력 검증", "시큐어 코딩 또는 WAF", "res"), t("WAF 위치", "API 서버 앞")],
      },
      {
        title: "검색 결과는 JSON",
        body: "검색 결과는 JSON이나 XML 같은 데이터로 온다. 검색어 입력은 처리 요청이고, 컨트롤러가 처리한 뒤 결과 데이터를 화면에 보여 주는 구조다.",
        changed: [["+", "JSON 응답"]],
        focus: ["was", "br", "js"],
        entities: [...base(), wire("js", a(), b, "res", "JSON 데이터")],
        tiles: [t("응답 형식", "JSON · XML 데이터", "res"), t("화면 생성", "클라이언트", "res")],
      },
      {
        title: "DOM은 트리",
        body: "DOM은 파서가 HTML을 파싱해 만든 결과이고 렌더링을 위해 만들어진다. 태그 안에 태그가 있는 계층 관계를 담은 비선형 트리 자료 구조다.",
        changed: [["+", "DOM 트리 (파싱 결과)"]],
        focus: ["br", "dom"],
        entities: [
          b,
          shelf(
            "dom",
            uv(-10, 5),
            [
              { text: "html", tone: "l7" },
              { text: "body", tone: "l7" },
              { text: "div", tone: "l7" },
            ],
            { label: "DOM = 파싱 결과 트리", cell: 1.0 },
          ),
          tag("t-dom", above(b, 1.0), "자바스크립트는 DOM을 활용", "res"),
        ],
        tiles: [t("DOM", "파서가 만든 트리 자료 구조", "l7"), t("자바스크립트", "DOM을 활용")],
      },
    ];
  },
};

export const webMonolith: LessonScenes = {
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
    qa: sceneQa,
  },
  fallback: {
    badge: "개념",
    steps: () => [
      {
        title: "웹 구조",
        body: "브라우저, 웹 서버, WAS, DB가 이어진 웹 서비스 구조를 본다.",
        entities: [br(), web(), was(), dbb()],
        tiles: [t("구조", "3티어", "l7")],
      },
    ],
  },
};
