// 장면(scene) 정의 형식. 장면은 "그 절을 읽을 때 오른쪽에 보이는 그림 한 장"이다.
// 같은 레슨 안에서 id가 같은 요소는 장면이 바뀔 때 제자리에서 움직이며 이어진다.

/** 월드 좌표. x는 화면 오른쪽 아래, y는 왼쪽 아래, z는 위로 간다. 단위는 격자 한 칸. */
export type P2 = [number, number];
export type P3 = [number, number, number];

/** 색의 의미는 고정이다. CONTENT_GUIDE.md의 "색" 절 참고. */
export type Tone =
  | "l2" | "l3" | "l4" | "l7"
  | "req" | "res" | "bad" | "warn"
  | "neutral" | "paper";

export type Badge = "개념" | "과정" | "비교" | "문제" | "실험" | "보충" | "문답" | "정리";

/** 한 주기(cycle) 안에서 [시작, 끝] 비율. 0~1. */
export type Window = [number, number];

export type Block = {
  kind: "block";
  id: string;
  at: P3 | P2;
  size?: P3;            // [가로(x), 세로(y), 높이(z)]
  tone: Tone;
  label?: string;
  sub?: string;
  icon?: "host" | "server" | "switch" | "router" | "cloud" | "db" | "process" | "socket" | "nic" | "lb" | "firewall" | "attacker";
  emphasis?: "normal" | "dim" | "alert";
  labelPos?: "top" | "front";
};

export type Slot = { text?: string; tone: Tone };
export type Shelf = {
  kind: "shelf";
  id: string;
  at: P3 | P2;
  slots: Slot[];
  dir?: "x" | "y";
  cell?: number;          // 칸 크기 (기본 0.7)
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
};

export type Flow = {
  kind: "flow";
  id: string;
  path: (P3 | P2)[];
  tone: Tone;
  label?: string;
  cycle?: number;         // 주기(초). 기본 3
  window?: Window;        // 주기 안에서 움직이는 구간. 기본 [0, 1]
  shape?: "packet" | "dot";
  fail?: boolean;         // 끝에서 X 표시
};

export type Tag = {
  kind: "tag";
  id: string;
  at: P3 | P2;
  text?: string;
  tone?: Tone;
  /** 주기에 맞춰 글자가 바뀌는 상태 표시. text 대신 쓴다. */
  timeline?: { at: Window; text: string; tone?: Tone }[];
  cycle?: number;
  size?: "sm" | "md";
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

export type Control =
  | { kind: "toggle"; id: string; label: string; options: { value: string; label: string }[] }
  | { kind: "range"; id: string; label: string; min: number; max: number; step?: number; unit?: string };

export type Params = Record<string, string | number>;

export type Frame = {
  entities: Entity[];
  tiles?: Tile[];
  /** 화면 낭독기와 그림 아래 설명 줄에 쓰는 문장. 조작 값에 따라 바뀔 수 있다. */
  caption: string;
  view?: [number, number, number, number];
};

export type SceneDef = {
  badge: Badge;
  controls?: Control[];
  defaults?: Params;
  build: (params: Params) => Frame;
};

export type LessonScenes = {
  /** 절 key → 장면. 없는 절은 fallback을 쓴다. */
  sections: Record<string, SceneDef>;
  fallback: SceneDef;
  /** true면 절마다 장면을 따로 만든 레슨이다. */
  complete?: boolean;
};
