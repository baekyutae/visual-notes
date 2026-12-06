# 형식: 단계 시뮬레이션

순서가 있는 과정(프로토콜, 상태 변화)을 장면 하나의 주기 안에서 보여 준다. 예: 13강 7절 상태 변화.

## 절 구성
1. 배지 `과정`, 한 줄 요약
2. 본문: 단계를 `ol.steps`로 나열
3. 장면: 패킷 `flow`마다 주기 안의 구간(`window`)을 주고, 양 끝의 상태는 `states`로 같은 주기에 맞춘다

## 장면 뼈대
```ts
const scene: SceneDef = {
  badge: "과정",
  build: () => ({
    caption: "…무엇이 어떤 순서로 오가는지 한두 문장…",
    entities: [
      C, S, ...cables,
      flow("syn", wire(cTop, sTop), "req", "SYN", { cycle: 8, window: [0.1, 0.25] }),
      states("cs", [x, y, z], 8, [[[0, 0.1], "CLOSED", "neutral"], [[0.1, 1], "SYN_SENT", "req"]]),
    ],
    tiles: [{ label: "…", value: "…" }],
  }),
};
```
