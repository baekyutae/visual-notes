---
name: ingest
description: 새 학습 자료(강의 노트 HTML, 에이전트 대화, 면접 기록, 레포 문서)를 visual-notes 사이트의 레슨 JSON으로 수집·정리한다. "노트 추가", "새 강의 올려", "자료 수집" 요청 시 사용.
---

# 자료 수집

1. 자료 종류를 알아본다. 기본 형식은 `CONTENT_GUIDE.md`의 "학습 형식" 표를 따른다.
2. 개념 ID를 정하고 `content/glossary.yaml`의 `concepts`에서 찾는다.
   - 이미 있으면 새 레슨을 만들지 않는다. 그 레슨의 해당 절에 "보충" 상자로 붙인다.
   - 없으면 `concepts`에 먼저 등록한다.
3. 강의 노트 HTML이면:
   - 새 강을 `content/net/lessons.yaml`의 `lessons`에 추가한다(slug, chapter, title, lectures, layer).
   - `npm run ingest:net`을 실행한다. 노트 폴더 기본값은 `../hls-download/노트정리`이고 `NOTES_DIR`로 바꿀 수 있다.
   - 원본은 레포에 복사되지 않는다. `sources/net/manifest.yaml`에 기록만 남는다.
4. `npm run check:content`를 실행해 실패가 0인지 확인한다.
5. 장면이 필요하면 `write-lesson` 스킬로 넘어간다.
