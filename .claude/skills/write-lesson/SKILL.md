---
name: write-lesson
description: visual-notes 레슨의 형식을 고르고 절마다 2.5D 장면을 설계·작성·검수한다. "장면 만들어", "레슨 작성", "이 강의 시각화" 요청 시 사용.
---

# 레슨 2.5D 장면 작성

1. `CONTENT_GUIDE.md`, `src/scenes/types.ts`, `src/scenes/kit.ts`를 확인한다. (이미 읽은 세션에서는 다시 읽지 않는다.)
2. 레슨 JSON(`content/{트랙}/lessons/{slug}.json`)의 절 목록·요약을 읽고, 절마다 형식과 배지(`개념·과정·비교·문제·실험·보충·문답·정리`)를 정한다.
3. 장면 파일을 `src/scenes/{트랙}/{slug}.ts`에 작성하고 `complete: true`로 내보낸다. 기준 예시는 `src/scenes/net/tcp-state.ts`다.
   - **본문 작성**: 저장소·시스템 문서 트랙은 레슨 본문을 `CONTENT_GUIDE.md` 9절(구조·문장·사실/추정 표기)에 맞춰 쓰고, 고친 뒤 `npm run fill:text -- <레슨 JSON>`으로 `text`·`chars`를 다시 채운다.
   - **부품 규칙 (`src/scenes/kit.ts`)**:
     - 장비: `host`, `server`, `db`(3D 원통), `sw`, `router`, `cloud`, `box`, `proc`, `sock`, `attacker`, NIC는 `icon: "nic"`
     - 계층·구조 해부 범례: `callout(id, anchor, at, text, tone)`으로 좌측 정렬 + 점선 지시선 사용
     - 버퍼·큐·테이블·비트: `shelf` + 점유율/부하 표현 시 블록에 `meter: { value, max, label, tone }` 추가
     - 패킷 이동: `flow` (단계당 1~2개 권장, 3개 초과 금지), 실패는 `fail: true`
     - 시스템 구성(`biblio` 등 저장소 트랙): 서비스 프로세스 `svc`(`l7`), 저장소 `store`(`l3`, 원통), 큐 `queue`(shelf, 칸 tone `l4`), 외부 API `ext`(`l2`, 구름). tone 의미는 `CONTENT_GUIDE.md` 6절의 트랙별 열을 따른다
     - 배치·경로 도우미: 화면 행·열 좌표 `uv(u, v)`, 블록·선반 사이 경로 `arc(a, b, lift)`, 점 사이 경로 `go(s, e, lift)`, 선반 윗면 `queueTop(shelf)`, 칸 윗면 `cellTop(shelf, i)`
   - **레이아웃 규칙**:
     - 한 장면에 노드 3~5개, 격자 간격 2.5~3.5칸 확보, 앞쪽 하단 노드는 `labelPos: "front"`로 겹침 방지
     - 같은 절의 단계끼리는 같은 배역에 같은 `id`와 좌표를 유지해 제자리에서 이어지게 함
     - 상태가 바뀌는 배역은 지우고 새로 만들지 말고 같은 `id`에서 `size`·`tone`·`meter.value`·`emphasis`(`dim`·`alert`·`down`)만 바꾼다. 렌더러가 크기·게이지·색을 이어서 바꿔 준다 (예: 과부하 서버는 `meter` 상승 → `emphasis: "down"`, 증설은 기존 서버를 남긴 채 새 `id` 추가)
     - 단계 전환은 렌더러가 퇴장 → 카메라 이동 → 새 블록 차례 등장 → 새 선 그리기 → 패킷 출발 순으로 연출한다. 새로 생긴 `flow`는 선이 다 그려진 뒤 패킷이 출발하므로 한 단계에 새 흐름을 몰아넣지 않는다
     - **레슨 하나 = 세계 하나 (시스템 구성 트랙)**: 레슨에 나오는 구성요소를 파일 위쪽 `WORLD` 한 곳에 고정 id·좌표로 정의하고 모든 절·단계에 함께 넣는다. 절이 바뀌어도 구성요소를 지우거나 옮기지 않는다. 절 전용 세부 요소(part 선반, 청크 칸 등)는 관련 구성요소 옆에 더했다 뺀다
     - **확대는 지우지 말고 `frame`으로**: 일부만 크게 보려면 `frame: [보일 id들]`(이름표를 남길 tag·flow id 포함)과 `focus`를 쓴다. 나머지 구성요소는 화면 가장자리나 밖에 남는다
     - **구성요소 사이 흐름은 `wire(id, a, b, tone, label, { lane })`**: 격자 축을 따라 꺾이고 다른 블록을 피한다. 같은 두 요소를 오가는 요청·응답은 `lane: -1 / 1`로 비켜 놓는다. 구성도의 고정 배선은 `pipe(id, a, b)`. 선반 특정 칸으로 들어가는 등 특수한 경로만 `flow(id, path)`를 쓴다
     - **상단 타일 = 결과 지표**: 단계마다 2~3개, 같은 지표는 레슨 안에서 같은 `label`을 유지한다(값이 바뀌면 숫자가 차오르고 타일이 강조된다). 값은 숫자로 시작하게 쓴다(`3개`, `32 프레임`). 숫자는 레슨 본문이나 기존 예시에 있는 것만 쓰고, 예시 숫자는 label에 `(예시)`를 붙인다
     - 절당 2~4단계 기본, 레슨당 최소 1~2개 핵심 절에 실질적 인터랙티브 `controls`(toggle 또는 range) 포함
4. `src/scenes/registry.ts`에 `"{트랙}/{slug}": exportName`으로 등록한다.
5. `npm run build` (`check:content` + `typecheck` + `vite build`)를 실행해 실패 0 · 경고 0을 확인한다. 저장소·시스템 문서 트랙은 `npm run check:style -- <레슨 JSON>`으로 80자 초과 문장 비율이 5% 이하인지도 확인한다.
6. `npm run build`로 `dist/`를 갱신한 뒤 `npm run check:scenes -- {트랙}/{slug}`로 (검수기는 `vite preview`로 `dist/`를 띄우므로 빌드를 건너뛰면 이전 코드가 검사된다) 헤드리스 Chromium 전수 검사를 돌려 런타임 에러·라벨/타일 겹침·텍스트 넘침이 0인지 확인한다. (여러 레슨을 작업할 때는 토큰 절감을 위해 병렬 폭발 대신 선형으로 진행하고, 작업과 검수 역할을 분리한다.)
