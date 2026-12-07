// 장면(scene) 정의 형식.
//
// 절 하나 = 장면 하나 = 단계(step) 여러 개. 단계 하나는 "변화 하나"만 보여 준다.
// 같은 절 안에서 id가 같은 요소는 단계가 바뀔 때 제자리에서 이어진다.
// 원칙은 CONTENT_GUIDE.md "장면" 절과 docs/planning.md "장면 설계 원칙"을 따른다.

/** 월드 좌표. x는 화면 오른쪽 아래, y는 왼쪽 아래, z는 위로 간다. 단위는 격자 한 칸. */
export type P2 = [number, number];
export type P3 = [number, number, number];

/** 색의 의미는 고정이다. CONTENT_GUIDE.md의 "색" 절 참고. */
export type Tone =
  | "l2" | "l3" | "l4" | "l7"
  | "req" | "res" | "bad" | "warn"
  | "neutral" | "paper";

export type Badge = "개념" | "과정" | "비교" | "문제" | "실험" | "보충" | "문답" | "정리";

export type Block = {
  kind: "block";
  id: string;
  at: P3 | P2;
  size?: P3;            // [가로(x), 세로(y), 높이(z)]. 같은 id에서 바꾸면 크기가 이어서 변한다.
  tone: Tone;
  shape?: "prism" | "cylinder";
  label?: string;
  sub?: string;
  icon?: "host" | "server" | "switch" | "router" | "cloud" | "db" | "process" | "socket" | "nic" | "lb" | "firewall" | "attacker";
  /** dim 흐림 · alert 경고 고리 · down 멈춤(회색 + X). 같은 id에서 바꾸면 색이 이어서 바뀐다. */
  emphasis?: "normal" | "dim" | "alert" | "down";
  labelPos?: "top" | "front";
  footprint?: boolean;  // 바닥에 옅은 발판
  meter?: { value: number; max?: number; label?: string; tone?: Tone };
};

export type Slot = { text?: string; tone: Tone };
export type Shelf = {
  kind: "shelf";
  id: string;
  at: P3 | P2;
  slots: Slot[];
  dir?: "x" | "y";
  cell?: number;          // 칸 크기 (기본 0.8)
  label?: string;
};

export type Link = {
  kind: "link";
  id: string;
  from: P3 | P2;
  to: P3 | P2;
  style?: "cable" | "dashed" | "virtual" | "bad";
  tone?: Tone;
  label?: string;
  /** "ortho"면 격자 축을 따라 꺾이는 바닥 경로로 그린다. between의 두 요소 사이를 다른 블록을 피해 잇는다. */
  route?: "ortho";
  between?: [string, string];
  /** 같은 두 요소 사이에 선이 여럿일 때 옆으로 비켜 놓는 칸 수 (±1 = 0.45칸) */
  lane?: number;
  /** 렌더러가 계산해 채우는 경유점. 장면에서는 쓰지 않는다. */
  via?: P3[];
};

/** 패킷 이동. 점은 경로를 따라 반복해서 움직이고, 이름표는 경로 가운데에 고정된다. */
export type Flow = {
  kind: "flow";
  id: string;
  path: (P3 | P2)[];
  tone: Tone;
  label?: string;
  dur?: number;           // 한 번 이동하는 데 걸리는 시간(초). 기본 1.8
  fail?: boolean;         // 끝에서 멈추고 X 표시
  /** "ortho"면 격자 축을 따라 꺾이는 바닥 경로. between의 두 요소 사이를 다른 블록을 피해 잇고, path는 렌더러가 다시 채운다. */
  route?: "ortho";
  between?: [string, string];
  /** 같은 두 요소 사이에 흐름이 여럿일 때 옆으로 비켜 놓는 칸 수 (±1 = 0.45칸). 요청·응답 왕복에 쓴다. */
  lane?: number;
};

export type Tag = {
  kind: "tag";
  id: string;
  at: P3 | P2;
  text: string;
  tone?: Tone;
  size?: "sm" | "md";
  anchor?: P3 | P2;     // 지시선 시작점 (해부도 범례 등)
  align?: "center" | "left";
};

export type Plate = {
  kind: "plate";
  id: string;
  at: P3 | P2;
  size: P2;
  tone?: Tone;
  label?: string;
};

export type Entity = Block | Shelf | Link | Flow | Tag | Plate;

export type Tile = { label: string; value: string; tone?: Tone };

/** 단계에서 바뀐 것. + 추가, ~ 변경, − 제거 */
export type Change = ["+" | "~" | "-", string];

export type Control =
  | { kind: "toggle"; id: string; label: string; options: { value: string; label: string }[] }
  | { kind: "range"; id: string; label: string; min: number; max: number; step?: number; unit?: string };

export type Params = Record<string, string | number>;

export type Step = {
  /** 단계 이름. 단계 바에 짧게 보인다 (2~8자 권장). */
  title: string;
  /** 지금 일어나는 일. 1~3문장. 첫 문장이 이 단계의 결론이다. */
  body: string;
  /** 외울 것 한 문장 (선택) */
  key?: string;
  changed?: Change[];
  entities: Entity[];
  /** 이 단계에서 주목할 요소 id. 지정하면 나머지 블록·선반·선은 흐려진다. */
  focus?: string[];
  /** 카메라가 맞출 요소 id. 지정하면 나머지 요소는 지우지 않은 채 화면 가장자리나 밖에 남는다(확대). */
  frame?: string[];
  tiles?: Tile[];
  /** 이 단계에서만 보이는 조작 장치 id (SceneDef.controls 중에서) */
  controls?: string[];
};

export type SceneDef = {
  badge: Badge;
  controls?: Control[];
  defaults?: Params;
  steps: (params: Params) => Step[];
};

export type LessonScenes = {
  /** 절 key → 장면. 없는 절은 fallback을 쓴다. */
  sections: Record<string, SceneDef>;
  fallback: SceneDef;
  /** true면 절마다 장면을 따로 만든 레슨이다. */
  complete?: boolean;
};
