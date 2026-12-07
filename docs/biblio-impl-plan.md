# Biblio 트랙 구현 plan

- 근거 계획서: [biblio-plan.md](biblio-plan.md). 절 구성·흐름·지침·검수 기준은 계획서가 SOT다.
- Biblio 근거 코드: `/home/artyom9/project/Biblio` HEAD `bdb2cde`. 읽기 전용이다. `.env`, `*.tfvars`, `.env.compose.example`의 값은 읽거나 옮기지 않는다.
- git commit·push·브랜치 변경은 하지 않는다. 오케스트레이터가 한다.

## 1. 요약

| 단계 | 실행 | impl-A | impl-B | impl-C |
|---|---|---|---|---|
| Phase 0 | 순차 (A만) | A1 공통 기반 → A2 지침 반영 | 대기 | 대기 |
| Phase 1 | 병렬 | A3 overview → A4 auth | B1 video-ingest → B2 pipeline-recovery | C1 search-rag → C2 feedback-loop |
| Phase 2 | 순차 (A만, B·C 완료 뒤) | A5 통합·색인·문서 | — | — |
| Phase 3 | 검수(계획 에이전트) → 수정(병렬) | 자기 레슨·공통 파일 수정 | 자기 레슨 수정 | 자기 레슨 수정 |

- impl-A는 Phase 0+1을 한 번에 실행하고, Phase 2는 같은 에이전트를 이어서(SendMessage) 실행한다. 구현 에이전트는 누적 3개다.
- Phase 1은 A2가 끝난 뒤 시작한다. B·C는 A1이 만든 부품·장면 자리·개념 ID를 쓴다.

## 2. 파일 소유

| 파일 | Phase 0 | Phase 1 이후 |
|---|---|---|
| `content/glossary.yaml`, `content/biblio/track.yaml` | impl-A | impl-A |
| `src/scenes/kit.ts`, `src/scenes/registry.ts`, `src/` 나머지 공통 코드 | impl-A | impl-A |
| `scripts/*`, `package.json` | impl-A | impl-A |
| `CONTENT_GUIDE.md`, `.claude/skills/*`, `README.md`, `docs/planning.md` | impl-A | impl-A |
| `sources/biblio/manifest.yaml` | impl-A | impl-A |
| `src/scenes/biblio/overview.ts`, `auth.ts` (A1이 빈 자리로 생성) | impl-A | impl-A |
| `src/scenes/biblio/video-ingest.ts`, `pipeline-recovery.ts` (A1이 빈 자리로 생성) | impl-A | **impl-B** |
| `src/scenes/biblio/search-rag.ts`, `feedback-loop.ts` (A1이 빈 자리로 생성) | impl-A | **impl-C** |
| `content/biblio/lessons/{overview,auth}.json`, `public/figures/biblio/*` | — | impl-A |
| `content/biblio/lessons/{video-ingest,pipeline-recovery}.json` | — | impl-B |
| `content/biblio/lessons/{search-rag,feedback-loop}.json` | — | impl-C |
| `docs/biblio-requests/impl-B.md` / `impl-C.md` | — | impl-B / impl-C |
| `content/biblio/track.json`, `content/biblio/search.json` (생성물) | — | 손으로 고치지 않는다. 누구나 `sync:index`로 다시 만들 수 있고, Phase 2에서 impl-A가 최종본을 만든다 |
| `dist/` (생성물) | — | 빌드 잠금 안에서만 만든다 |
| `docs/biblio-review.md` | — | 계획 에이전트 |

## 3. 공통 요청 절차 (B·C → A)

1. 새 용어, 피할 표기, 부품 추가, 공통 코드 문제는 자기 요청 파일(`docs/biblio-requests/impl-B.md` 또는 `impl-C.md`)에 적는다. 형식:
   ```markdown
   ## 용어
   - term: 서빙 게이트 / avoid: [서빙게이트] / 쓰인 곳: search-rag#5
   ## 부품
   - 요청: … / 이유: … / 지금은 장면 파일 안 지역 함수로 대신함
   ## 공통 코드 문제
   - 증상 / 재현 명령 / 막힘 여부
   ```
2. 공통 파일은 고치지 않는다. 부품이 필요하면 자기 장면 파일 안에 지역 함수로 만들고 요청 파일에 적는다.
3. 개념 ID 6개와 용어 기본 목록은 A1이 미리 등록한다. 용어 추가는 경고만 바꾸므로 Phase 2에서 반영해도 B·C 작업을 막지 않는다.
4. 빌드를 막는 공통 문제(예: `kit.ts` 타입 오류)는 요청 파일에 "막힘"으로 적고 오케스트레이터에게 보고한다. 오케스트레이터가 impl-A에 넘긴다.
5. 다른 에이전트 레슨으로 가는 내부 링크(`#/biblio/{다른 slug}`)는 Phase 1에서 넣지 않는다. 링크 대상이 아직 없으면 `check:content`가 실패한다. 같은 에이전트의 두 레슨 사이 링크는 두 레슨이 모두 생긴 뒤에 넣는다.

## 4. 작업

### 공통 검증 명령

빌드와 장면 검사는 `dist/`를 함께 쓰므로 잠금 안에서 돌린다.

```bash
npm run check:content
flock /tmp/visual-notes-build.lock -c 'npm run sync:index && npm run build && npm run check:scenes -- biblio/<slug>'
npm run check:style -- content/biblio/lessons/<slug>.json      # A1에서 추가
```

- 레슨 JSON을 고친 뒤에는 `npm run fill:text -- content/biblio/lessons/<slug>.json`으로 `sections[].text`와 `chars`를 다시 채운다(A1에서 추가).

---

### A1 공통 기반 — impl-A · Phase 0 · 선행 없음

**수정·생성 파일**

| 파일 | 내용 |
|---|---|
| `content/biblio/track.yaml` (생성) | 계획서 3.1의 YAML 그대로 |
| `content/glossary.yaml` (수정) | `concepts`에 아래 6개. `terms`에 아래 용어 |
| `src/scenes/kit.ts` (수정) | `svc`, `store`, `queue`, `ext` 추가(아래 서명). 기존 함수는 바꾸지 않는다 |
| `src/scenes/biblio/{overview,auth,video-ingest,pipeline-recovery,search-rag,feedback-loop}.ts` (생성) | 빈 자리: `export const <camelCase>: LessonScenes = { sections: {}, fallback: { badge: "개념", steps: () => [{ title: "준비 중", body: "이 레슨의 장면을 준비하고 있다.", entities: [] }] } };` |
| `src/scenes/registry.ts` (수정) | `"biblio/<slug>": <export>` 6줄 등록 |
| `scripts/fill-lesson-text.mjs` (생성) | 인자로 받은 레슨 JSON만 읽어 절마다 `text` = HTML 태그를 뺀 본문(공백 정리, `cheerio` 사용), `chars` = `text` 길이 합으로 다시 쓴다. 다른 키 순서와 들여쓰기는 기존 레슨 파일과 같게 둔다 |
| `scripts/check-style.mjs` (생성) | 인자로 받은 레슨 JSON의 절 본문을 문장으로 나눠 80자 초과 문장과 비율을 출력한다. 아래 "문장 나누기 규칙". 종료 코드는 항상 0(경고 도구) |
| `package.json` (수정) | `"fill:text": "node scripts/fill-lesson-text.mjs"`, `"check:style": "node scripts/check-style.mjs"` |
| `sources/biblio/manifest.yaml` (생성) | `collectedAt`, `public: true`, `repo: https://github.com/f-lab-edu/Biblio`, `localPath`, `branch: refactor/112-video-pipeline-parallel-processing`, `commit: bdb2cde`, 레슨별 근거 파일 목록(5절) |

**glossary 추가**

```yaml
concepts:
  biblio.overview: Biblio 컴포넌트 구성, 저장소, 통신 방식, 설계 원칙
  biblio.auth: JWT·쿠키·CSRF 인증, 서비스 간 인증, 소유권 검증
  biblio.video-ingest: 영상 등록, 작업 단위 파이프라인(정규화·STT·조립·보강·임베딩)
  biblio.search-rag: 하이브리드 검색, RRF, 서빙 게이트, RAG 답변
  biblio.feedback-loop: 피드백 수집, 데이터셋, 학습·평가, 모델 배포·롤백
  biblio.pipeline-recovery: 큐 재배달, 재시도 상한, 복구 스캔, 실패 기록, 삭제
terms:   # 기존 목록 뒤에 추가
  - { term: Core API, avoid: [코어 API, 코어API] }
  - { term: Search Service, avoid: [서치 서비스] }
  - { term: Pipeline Worker, avoid: [파이프라인워커] }
  - { term: 임베딩 엔드포인트, avoid: [임베딩엔드포인트] }
  - { term: 서명 URL, avoid: [사인드 URL] }
  - { term: 가시성 타임아웃, avoid: [가시성타임아웃] }
  - { term: 하이브리드 검색, avoid: [하이브리드검색] }
  - { term: 서빙 게이트, avoid: [서빙게이트] }
  - { term: 검색 게이트, avoid: [검색게이트] }
  - { term: 타임스탬프, avoid: [타임 스탬프] }
  - { term: 메타데이터, avoid: [메타 데이터] }
  - { term: 재시도, avoid: [리트라이] }
```

`terms`의 기존 형식(블록 스타일)에 맞춰 적는다.

**부품 서명**

```ts
export const svc = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block   // server 아이콘, size [1.8,1.8,2.0], tone "l7"
export const store = (id: string, at: P2 | P3, label = "PostgreSQL", o: Opt = {}): Block // cylinder, icon "db", size [1.8,1.8,1.7], tone "l3"
export const queue = (id: string, at: P2 | P3, slots: Slot[], o: Partial<Shelf> = {}): Shelf // shelf, 기본 label 없음
export const ext = (id: string, at: P2 | P3, label?: string, o: Opt = {}): Block   // cloud 아이콘, size [2.2,2.2,0.5], tone "l2"
```

**문장 나누기 규칙 (`check-style.mjs`)** — `div.side` 제거 → `<pre>` 제거 → `<code>…</code>`를 1자로 → 블록 끝 태그(`p, li, td, th, div, h3, h4, figcaption, summary`, `<br>`)를 줄바꿈으로 → 나머지 태그 제거 → 줄마다 `다.`/`요.` 뒤에서 나눈다 → 5자 미만 조각은 세지 않는다. 출력: `파일#절 n자: 앞 40자…`, 마지막 줄 `문장 N · 80자 초과 M (P%)`.

**완료 조건**
- 위 파일이 모두 있고, 기존 net 레슨 16개 결과가 바뀌지 않았다.
- `npm run check:content` 실패 0 · 경고 0.
- `flock /tmp/visual-notes-build.lock npm run build` 성공.
- `npm run check:style -- content/net/lessons/tcp-udp.json`이 비율 한 줄을 출력한다.

**검증 명령**
```bash
npm run check:content
flock /tmp/visual-notes-build.lock npm run build
npm run check:style -- content/net/lessons/tcp-udp.json
git diff --stat -- content/net src/scenes/net   # 출력 없음
```

---

### A2 지침 반영 — impl-A · Phase 0 · 선행 A1

**수정 파일**

| 파일 | 내용 |
|---|---|
| `CONTENT_GUIDE.md` | 6절 색 표에 `biblio` 열 추가(계획서 4.1 표). 1절 2단계에 저장소 자료는 `fill:text`를 쓴다고 한 줄 추가. 9절 "저장소·시스템 문서" 신설: 계획서 5.1(into 뼈대 표), 5.2(ELI5·ASD-STE100·사실/추정 표기·우선순위), 5.3(기존 규칙과의 관계 표), 검사 명령 `check:style` |
| `.claude/skills/ingest/SKILL.md` | 3단계 "강의 외 자료"에 저장소 자료 절차 추가: 근거 커밋을 정해 `sources/{트랙}/manifest.yaml`에 적는다 → `source.kind: repo`, `source.files`에 근거 파일 → `npm run fill:text` → `sync:index`. 비밀값 파일을 읽지 않는다 |
| `.claude/skills/write-lesson/SKILL.md` | 3단계 부품 규칙에 `svc`·`store`·`queue`·`ext`와 tone 매핑(`CONTENT_GUIDE.md` 6절) 추가. 본문 작성은 `CONTENT_GUIDE.md` 9절을 따른다고 추가. 5단계 검사에 `npm run check:style -- <레슨 JSON>` 추가 |

**완료 조건**
- 세 파일에 위 내용이 있다. 9절 규칙이 계획서 5절과 어긋나지 않는다.
- 스킬 파일의 기존 단계 번호와 문장은 필요한 곳만 바뀌었다.

**검증 명령**
```bash
grep -n "biblio" CONTENT_GUIDE.md
grep -n "check:style\|fill:text" CONTENT_GUIDE.md .claude/skills/*/SKILL.md
```

---

### A3 overview 레슨 — impl-A · Phase 1 · 선행 A2

**수정·생성 파일**: `content/biblio/lessons/overview.json`, `src/scenes/biblio/overview.ts`, `public/figures/biblio/deployment.png`

**내용** — 계획서 3.3 overview 5절, 1.1·1.2 표, 원칙 5개(`Biblio:docs/system-design.md` 1.1과 코드로 확인한 부분만), 배포 배치(7.2·7.3 + Terraform). 5절 그림은 `/stack-diagram` 스킬로 PNG를 만든다(상자: 브라우저 → Frontend(Cloud Run) → Core API·Search Service(Cloud Run) → PostgreSQL VM, 임베딩 VM 2대, GCS 버킷 3개, Vertex AI·STT, 워커(Cloud Run 워커), VPC 경계). 만들지 못하면 그림 없이 진행하고 보고에 적는다.

**완료 조건**
- 절 5개, 절마다 장면(2~4단계), `complete: true`, 3절에 조작 장치.
- `review` 5개 이상(계획서 6.2 문항 조건).
- 계획서 7절 #9는 auth에서 다루므로 여기선 넣지 않는다. 1번(파이프라인 구조 차이)은 2절에서 한 줄 "문서와 다름" 상자로 알리고 video-ingest로 넘긴다.

**검증 명령**
```bash
npm run fill:text -- content/biblio/lessons/overview.json
npm run check:content
flock /tmp/visual-notes-build.lock -c 'npm run sync:index && npm run build && npm run check:scenes -- biblio/overview'
npm run check:style -- content/biblio/lessons/overview.json
```

### A4 auth 레슨 — impl-A · Phase 1 · 선행 A3

**수정·생성 파일**: `content/biblio/lessons/auth.json`, `src/scenes/biblio/auth.ts`

**내용** — 계획서 2.4와 3.3 auth 5절. 2절에 토글(Bearer / 쿠키 / CSRF 불일치). 불일치 #9를 5절에 표기.

**완료 조건·검증 명령** — A3와 같다(slug만 `auth`).

---

### B1 video-ingest 레슨 — impl-B · Phase 1 · 선행 A2

**수정·생성 파일**: `content/biblio/lessons/video-ingest.json`, `src/scenes/biblio/video-ingest.ts`, (필요 시) `docs/biblio-requests/impl-B.md`

**내용** — 계획서 2.1(정상 흐름 쪽)과 3.3 video-ingest 6절. 한 영상(예: 32분 강의 영상, 로컬 파일 (예시))을 1절부터 6절까지 따라간다. 1절에 토글(로컬 파일 / 외부 URL). 불일치 #1·#2·#5·#7을 해당 절에 표기하고, #13은 근거 코드를 확인해 사실이면 "문서와 다름", 확인이 안 되면 "추정" 상자로 쓴다.

**완료 조건**
- 절 6개, 절마다 장면, `complete: true`, 조작 장치 1개 이상, `review` 6개 이상.
- 실패 동작은 개요만 쓰고 상세는 pipeline-recovery 레슨 몫으로 둔다(링크는 B2 완성 뒤 추가).

**검증 명령**
```bash
npm run fill:text -- content/biblio/lessons/video-ingest.json
npm run check:content
flock /tmp/visual-notes-build.lock -c 'npm run sync:index && npm run build && npm run check:scenes -- biblio/video-ingest'
npm run check:style -- content/biblio/lessons/video-ingest.json
```

### B2 pipeline-recovery 레슨 — impl-B · Phase 1 · 선행 B1

**수정·생성 파일**: `content/biblio/lessons/pipeline-recovery.json`, `src/scenes/biblio/pipeline-recovery.ts`, (필요 시) 요청 파일, (선택) B1 레슨에 B2 링크 추가

**내용** — 계획서 2.1 "실패 시 동작" 표와 3.3 pipeline-recovery 5절. 2절에 range(배달 횟수 1~3)와 토글(재시도 가능 / 불가): `read_ct < 3`이면 재배달, 아니면 `FAILED`가 바로 보이게 한다. 불일치 #2·#3·#4·#6·#7·#8·#12를 표기. `NORMALIZE_VIDEO` 배달 상한 여부는 코드로 확인해 쓰고, 확인이 안 되면 "추정"으로 쓴다.

**완료 조건** — 절 5개, 절마다 장면, `complete: true`, 조작 장치 1개 이상, `review` 5개 이상.

**검증 명령** — B1과 같다(slug만 `pipeline-recovery`).

---

### C1 search-rag 레슨 — impl-C · Phase 1 · 선행 A2

**수정·생성 파일**: `content/biblio/lessons/search-rag.json`, `src/scenes/biblio/search-rag.ts`, (필요 시) `docs/biblio-requests/impl-C.md`

**내용** — 계획서 2.2와 3.3 search-rag 6절. 한 질의(예: "TCP TIME_WAIT은 언제 생기나" (예시))를 끝까지 따라간다. 4절 조작 장치: 예시 청크 3~4개의 FTS 순위·벡터 순위를 두고 k(range 1~100)를 바꾸면 RRF 점수 타일과 최종 순서가 바뀐다. 점수 계산식은 `rrf.py`와 같게 한다. 질의 최소 길이는 코드로 확인한 값만 쓴다.

**완료 조건** — 절 6개, 절마다 장면, `complete: true`, 조작 장치 1개 이상, `review` 6개 이상(RRF 계산 문항 1개 포함).

**검증 명령** — B1과 같다(slug만 `search-rag`).

### C2 feedback-loop 레슨 — impl-C · Phase 1 · 선행 C1

**수정·생성 파일**: `content/biblio/lessons/feedback-loop.json`, `src/scenes/biblio/feedback-loop.ts`, (필요 시) 요청 파일

**내용** — 계획서 2.3과 3.3 feedback-loop 6절. 3절 토글(후보 지표가 기준 이상 / 미만 / 실행 오류)로 PASS·FAIL·ERROR와 서빙 유지 여부를 보인다. 불일치 #10·#11을 표기한다. #11은 "현재 학습 단계는 배포·롤백 검증용 대역 구현"임을 ADR-015 근거와 함께 쓴다.

**완료 조건** — 절 6개, 절마다 장면, `complete: true`, 조작 장치 1개 이상, `review` 6개 이상.

**검증 명령** — B1과 같다(slug만 `feedback-loop`).

---

### A5 통합 — impl-A · Phase 2 · 선행 A4, B2, C2

**수정 파일**: `content/glossary.yaml`, `content/biblio/track.json`, `content/biblio/search.json`, `README.md`, `docs/planning.md`, (요청에 따라) `src/scenes/kit.ts`, `CONTENT_GUIDE.md`, `sources/biblio/manifest.yaml`

**내용**
1. `docs/biblio-requests/impl-B.md`, `impl-C.md`의 요청을 반영한다. 부품 요청은 B·C 장면이 지역 함수로 이미 돌아가므로 추가만 하고 B·C 파일은 고치지 않는다. 반영하지 않은 요청은 요청 파일 아래에 이유를 적는다(요청 파일은 이때만 impl-A가 덧붙인다).
2. `npm run sync:index`로 최종 색인을 만든다.
3. `README.md` 첫 단락과 구조 표에 `content/biblio/`, `src/scenes/biblio/`, `sources/biblio/` 줄을 더한다.
4. `docs/planning.md` "결정 사항과 남은 일" 표에 Biblio 트랙 행(레슨 6개, 근거 커밋 `bdb2cde`)을 더한다.
5. 전체 검증을 돌린다.

**완료 조건**
- 아래 명령이 모두 통과한다. biblio 파일 경고 0.
- 요청 파일의 모든 항목에 "반영" 또는 "미반영: 이유"가 있다.

**검증 명령**
```bash
npm run sync:index
npm run check:content
flock /tmp/visual-notes-build.lock -c 'npm run build && npm run check:scenes -- biblio/overview biblio/auth biblio/video-ingest biblio/search-rag biblio/feedback-loop biblio/pipeline-recovery'
for f in content/biblio/lessons/*.json; do npm run -s check:style -- "$f" | tail -1; done
git status --short
```

---

### R 검수 — 계획 에이전트 · Phase 3 · 선행 A5

- 계획서 6절 절차대로 본다. 결과는 `docs/biblio-review.md`에 레슨·절 단위 표(항목, 판정, 근거, 고칠 사람)로 남긴다.
- 불합격 항목은 소유 에이전트(2절 표)가 고친다. 세 에이전트는 서로 다른 파일만 고치므로 병렬로 돌린다. 공통 파일 수정이 필요하면 impl-A가 먼저 고치고 B·C가 뒤따른다.
- 수정 뒤 재검수. 수정·재검수는 최대 2회다. 남은 항목은 `docs/biblio-review.md` 끝 "미해결" 절에 적고 오케스트레이터가 PR 본문에 옮긴다.
- 다른 에이전트 레슨으로 가는 링크는 이 단계 수정에서 넣을 수 있다(모든 레슨이 있으므로 `check:content`가 통과한다).

## 5. 검수 시 대조할 Biblio 근거 파일

경로는 `/home/artyom9/project/Biblio` 기준이다.

### overview

- `README.md`, `docs/system-design.md` 1장·2장·7장 (문서. 코드로 확인한 부분만 사실로 쓴다)
- `docker-compose.yml`
- `infra/terraform/envs/gcp-perf/main.tf` (모듈 `postgres_vm`, `embedding_vm`, `embedding_search_vm`, `core_api`, `search_service`, `frontend`, `pipeline_worker`, `feedback_loop_workers`, `feedback_ingestion_pipeline`, `object_storage`, `network`)
- `frontend/src/app/api/v1/[...path]/route.ts`
- `services/pipeline-worker/src/bootstrap.py`
- `services/feedback-loop-pipeline/src/bootstrap.py` (`create_role_bootstraps`)
- `services/managed-embedding-endpoint/src/api/v1/routers/embed.py`, `.../internal.py`
- `services/search-service/src/api/v1/routers/search.py`, `.../internal.py`
- `services/core-api/src/api/v1/routers/*.py`
- `services/core-api/alembic/versions/` (스키마 소유)

### auth

- `packages/biblio-auth/src/biblio_auth/request_auth.py`, `context.py`, `errors.py`
- `services/core-api/src/services/auth_service.py`
- `services/core-api/src/api/v1/routers/auth.py` (`set_auth_cookies`, `clear_auth_cookies`)
- `services/core-api/src/middlewares/auth.py` (`get_current_user`, `require_admin_user`)
- `services/core-api/src/services/video_service.py` (`_get_video_for_requester`, `_ensure_project_owned`, `_ensure_project_accepts_ingest`)
- `services/core-api/src/services/project_service.py`
- `services/core-api/src/api/v1/routers/admin.py`, `services/core-api/src/services/admin_service.py`
- `services/search-service/src/middlewares/auth.py`
- `services/search-service/src/infra/db/search_repository.py` (`PROJECT_SERVING_GATE_SQL`, `fts_search`, `ann_search`, `sot_gate`)
- `frontend/src/app/api/v1/[...path]/route.ts`, `frontend/src/lib/server/gcp-id-token.ts`

### video-ingest

- `services/core-api/src/services/video_service.py` (`create_video`, `complete_video`, `_publish_message`)
- `services/core-api/src/infra/storage.py` (`MAX_UPLOAD_SIZE_BYTES`), `services/core-api/src/infra/gcs_client.py`, `services/core-api/src/infra/pgmq_client.py`
- `services/pipeline-worker/src/schemas/messages.py`
- `services/pipeline-worker/src/bootstrap.py` (`consumer_loop_specs`, `_queue_visibility_timeouts`)
- `services/pipeline-worker/src/config/settings.py`
- `services/pipeline-worker/src/usecases/start_pipeline.py`
- `services/pipeline-worker/src/infra/db/pipeline_work_repository.py` (`start_pipeline_run`)
- `services/pipeline-worker/src/services/pipeline_work_scheduler.py`, `services/pipeline-worker/src/infra/db/pipeline_dispatch_unit_of_work.py`
- `services/pipeline-worker/src/services/normalization_service.py`, `services/pipeline-worker/src/infra/db/normalization_repository.py`, `services/pipeline-worker/src/infra/media/ffmpeg_client.py`, `.../youtube_downloader.py`
- `services/pipeline-worker/src/services/transcription_service.py`, `services/pipeline-worker/src/infra/ai/stt_batch_callable.py`, `.../google_stt_adapter.py`
- `services/pipeline-worker/src/infra/db/transcript_assembly.py`, `services/pipeline-worker/src/services/transcript_assembly_service.py`, `.../transcript_merge_service.py`, `.../chunking_service.py`
- `services/pipeline-worker/src/services/enrichment_service.py`, `services/pipeline-worker/src/infra/ai/vision_adapter.py`, `.../gemini_vision_adapter.py`
- `services/pipeline-worker/src/services/embedding_service.py`, `services/pipeline-worker/src/infra/db/embedding_repository.py`, `services/pipeline-worker/src/infra/ai/embedding_client.py`
- `services/pipeline-worker/src/infra/db/release_repository.py`
- `docs/ADR/ADR-017-normalization-gcs-media-input-strategy.md`, `docs/ADR/ADR-018-parallel-stt-chunk-assembly-strategy.md`, `docs/ADR/ADR-003-chunking-strategy.md` (설계 이유)

### pipeline-recovery

- `services/pipeline-worker/src/infra/queue/consumer.py` (`run_once`, `_dispatch_stage_message`)
- `services/pipeline-worker/src/infra/queue/pgmq_client.py`, `.../transactional_pgmq.py`
- `services/pipeline-worker/src/infra/db/stage_message_guard.py`
- `services/pipeline-worker/src/services/pipeline_recovery.py`
- `services/pipeline-worker/src/infra/db/pipeline_work_repository.py` (`recover_stale_dispatched_work`, `start_pipeline_run`)
- `services/pipeline-worker/src/infra/db/models.py` (작업 행 상태 컬럼)
- `services/pipeline-worker/src/services/transcription_service.py`, `enrichment_service.py`, `embedding_service.py` (`_handle_failure`)
- `services/pipeline-worker/src/infra/db/transcription_repository.py`, `enrichment_repository.py`, `embedding_repository.py` (`fail`, `failed_stage` 기록)
- `services/pipeline-worker/src/services/failure_classifier.py`, `.../pipeline_errors.py`
- `services/pipeline-worker/src/config/settings.py` (가시성 타임아웃, `stage_max_delivery_attempts`, `recovery_scan_interval_sec`)
- `services/pipeline-worker/src/usecases/delete_video.py`, `.../delete_project.py`
- `services/core-api/src/services/video_service.py` (`retry_video`, `delete_video`, `delete_videos`, `_restore_video_statuses`)
- `docs/system-design.md` 3.4·3.5·4.1, `docs/PRD.md` 3.1 (불일치 대조용)

### search-rag

- `services/search-service/src/api/v1/routers/search.py`, `.../internal.py`
- `services/search-service/src/schemas/search_dto.py`
- `services/search-service/src/core/config.py`
- `services/search-service/src/services/search_orchestrator.py`
- `services/search-service/src/services/rrf.py`
- `services/search-service/src/infra/db/search_repository.py`
- `services/search-service/src/services/serving_targets.py`
- `services/search-service/src/infra/embedding/client.py`
- `services/search-service/src/services/prompt_builder.py`, `.../used_refs_parser.py`
- `services/search-service/src/infra/llm/gemini_adapter.py`
- `services/managed-embedding-endpoint/src/core/admission_control.py`, `.../core/settings.py`, `.../api/v1/routers/embed.py`
- `docs/ADR/ADR-004-video-search-retrieval-strategy.md` (설계 이유)

### feedback-loop

- `services/core-api/src/services/feedback_service.py`, `services/core-api/src/infra/feedback_delivery/http.py`, `services/core-api/src/api/v1/routers/feedbacks.py`
- `services/feedback-ingestion-pipeline/config/common/transforms.yaml`, `.../production/source_http.yaml`, `.../production/sinks_gcs.yaml`
- `services/feedback-loop-pipeline/src/bootstrap.py`, `.../config/settings.py`
- `services/feedback-loop-pipeline/src/runtime/scheduler.py`, `.../runtime/consumer.py`, `.../runtime/messages.py`
- `services/feedback-loop-pipeline/src/dataset/raw_log.py`, `.../dataset/materializer.py`, `.../dataset/batch.py`
- `services/feedback-loop-pipeline/src/run_control/flow.py`, `.../db_slots.py`, `.../slots.py`
- `services/feedback-loop-pipeline/src/training/runner.py`
- `services/feedback-loop-pipeline/src/evaluation/evaluator.py`, `.../service.py`, `.../local_search.py`
- `services/feedback-loop-pipeline/src/release/candidate_deployment.py`, `.../transition.py`, `.../model_reload.py`, `.../serving_reload.py`, `.../legacy_reindex.py`
- `services/feedback-loop-pipeline/src/release/rollback.py`, `.../recovery.py`, `.../video_reembed.py`
- `services/feedback-loop-pipeline/src/infra/db/snapshot_registry.py`, `.../snapshot_restore.py`
- `services/core-api/src/api/v1/routers/admin.py`, `services/core-api/src/services/admin_service.py`
- `docs/ADR/ADR-009`, `ADR-010`, `ADR-011`, `ADR-012`, `ADR-015` (설계 이유)

## 6. 레슨 작성 체크리스트 (구현 에이전트용)

1. 근거 파일(5절)을 먼저 읽는다. 문서와 코드가 다르면 코드를 쓰고 "문서와 다름" 상자로 표기한다.
2. 절 HTML 뼈대: `div.side`(근거 파일 칩) → ELI5 1~2문장 `<p>` → 본문(`ol.steps`, `table-wrap`, `code`) → `box key` 1개. 필요하면 `box note`(추정)·`box check`(문서와 다름).
3. `summary`는 절의 결론 한 문장, `lede`는 레슨 결론 1~2문장(20자 이상).
4. 장면: 절마다 2~4단계, 단계당 흐름 1~2개, `changed`·`focus`·`tiles` 지정, 같은 배역 같은 id·좌표. 단계 `body` 첫 문장이 결론.
5. `review`: 절마다 1개 이상, "실패하면?" 1개, "왜 이렇게 설계했나" 1개 이상. 답에 근거 파일 이름을 한 번 이상 넣는다.
6. `fill:text` → `check:content` → 잠금 안 `sync:index`·`build`·`check:scenes` → `check:style` 순서로 확인한다.
7. 끝나면 10줄 이내로 보고한다: 만든 파일, 검증 결과, 요청 파일 항목 수, "추정"으로 남긴 내용.
