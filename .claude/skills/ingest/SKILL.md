---
name: ingest
description: 새 학습 자료(강의 노트 HTML, 레포 문서, 마크다운 메모, 에이전트 대화, 면접 기록)를 visual-notes 사이트의 레슨 JSON으로 수집·정리한다. "노트 추가", "새 강의 올려", "자료 수집", "웹사이트에 정리해줘" 요청 시 사용.
---

# 자료 수집

1. 자료 종류를 파악하고 `CONTENT_GUIDE.md`의 "학습 형식" 표에서 어울리는 형식을 고른다.
2. 개념 ID를 정하고 `content/glossary.yaml`의 `concepts`에서 찾는다.
   - 이미 있으면 새 레슨을 만들지 않고, 기존 레슨의 해당 절에 "보충" 상자로 붙인다.
   - 없으면 `concepts`에 먼저 등록한다.
3. 자료 종류에 따라 레슨 JSON을 만든다.
   - **네트워크 강의 노트 HTML (`net` 트랙)**:
     1. `content/net/lessons.yaml`에 새 강을 추가한다(slug, chapter, title, lectures, layer).
     2. `npm run ingest:net`을 실행한다(`NOTES_DIR` 기본값 `../hls-download/노트정리`). 원본은 레포에 복사하지 않고 `sources/net/manifest.yaml`에 기록만 남긴다.
   - **강의 외 자료 (레포 분석, CS 개념, 기술 스택, Biblio, 면접 질문, 마크다운·대화 정리)**:
     1. 새 트랙이면 `content/{트랙}/track.yaml`에 트랙 정보(`track`, `title`, `subtitle`, `order`, `chapters`)를 적는다.
     2. `content/{트랙}/lessons/{slug}.json`을 작성한다(`src/types.ts`의 `Lesson` 형식, `lectures`·`layer`는 생략 가능, `source.kind`와 `source.label` 기입, `public: true`, `review` 1개 이상).
     3. `npm run sync:index`를 실행해 `content/{트랙}/track.json`과 `content/{트랙}/search.json`을 자동 갱신한다.
   - **저장소 자료 (레포 분석, 시스템 설계 — 예: Biblio)**: 위 "강의 외 자료" 절차에 아래를 더한다.
     1. 근거 커밋을 하나 정해 `sources/{트랙}/manifest.yaml`에 적는다(`collectedAt`, `public`, `repo`, `localPath`, `branch`, `commit`, 레슨별 근거 파일 목록). 원본 파일은 복사하지 않는다.
     2. 레슨 JSON에 `source.kind: repo`, `source.label`(저장소 이름 + 커밋), `source.url`, `source.files`(근거 파일 경로)를 적는다. 본문은 `CONTENT_GUIDE.md` 9절을 따른다.
     3. `npm run fill:text -- content/{트랙}/lessons/{slug}.json`으로 `sections[].text`와 `chars`를 채운다.
     4. `npm run sync:index`를 실행한다.
     - 비밀값 파일(`.env`, `*.tfvars`, `.env.compose.example` 등)은 읽지 않고 값을 옮기지 않는다.
4. `npm run check:content`를 실행해 실패 0을 확인한다.
5. 2.5D 장면이 필요하면 `write-lesson` 스킬로 넘어간다.
