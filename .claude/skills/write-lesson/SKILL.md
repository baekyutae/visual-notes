---
name: write-lesson
description: visual-notes 레슨의 형식을 고르고 절마다 2.5D 장면을 설계·작성한다. "장면 만들어", "레슨 작성", "이 강의 시각화" 요청 시 사용.
---

# 레슨 작성

1. `CONTENT_GUIDE.md`를 읽는다. 특히 "학습 형식", "색", "장면" 절.
2. 레슨 JSON(`content/{트랙}/lessons/{slug}.json`)의 절 목록과 요약을 읽고, 절마다 형식과 배지를 정한다.
3. 장면 파일을 `src/scenes/{트랙}/{slug}.ts`에 만든다. 기준 예시는 `src/scenes/net/tcp-state.ts`(절마다 장면, `complete: true`)다.
   - 부품은 `src/scenes/kit.ts`만 쓴다. 새 부품이 필요하면 kit에 추가한다.
   - 같은 배역은 같은 `id`와 자리를 유지한다.
   - 절마다 `steps`로 단계를 나눈다. 단계 하나에 변화 하나, 단계마다 `title`·`body`·`changed`를 쓴다.
   - 먼저 단계 목록(제목만)을 정하고, 그다음 그림을 그린다.
4. `src/scenes/registry.ts`에 등록한다. 레슨 단위 장면 하나만 있던 레슨이면 `src/scenes/net/lessons.ts`에서 빼고 새 파일로 옮긴다.
5. `npm run check:content`와 `npm run typecheck`를 실행한다.
6. `npm run dev`로 1280px와 390px 폭에서 이름표가 겹치지 않는지 본다.
