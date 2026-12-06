# 형식: 단계 시뮬레이션

순서가 있는 과정(프로토콜, 상태 변화)을 단계로 나눠 보여 준다. 예: 13강 7절 상태 변화(LISTEN → SYN → SYN+ACK → ACK → FIN …).

## 절 구성
1. 배지 `과정`, 한 줄 요약
2. 본문: 단계를 `ol.steps`로 나열
3. 장면: 단계마다 패킷 하나, 양 끝의 상태 이름표, 상태 타일

## 장면 뼈대
```ts
const scene: SceneDef = {
  badge: "과정",
  steps: () => [
    {
      title: "SYN",
      body: "클라이언트가 SYN을 보낸다. 상태는 SYN_SENT가 된다.",
      changed: [["+", "SYN →"], ["~", "클라이언트: SYN_SENT"]],
      focus: ["client"],
      entities: [C, S, ...cables, stateTag("c", "SYN_SENT", "req"), flow("syn", wire(cTop, sTop), "req", "SYN")],
      tiles: [{ label: "클라이언트", value: "SYN_SENT" }],
    },
    // 다음 단계 …
  ],
};
```
