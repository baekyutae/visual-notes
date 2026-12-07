# impl-C 요청 (search-rag, feedback-loop)

근거 코드: Biblio `bdb2cde`. 공통 파일은 고치지 않았다.

## 용어

- term: 검색 대상 / avoid: [서빙 타깃, 서빙타깃] / 쓰인 곳: search-rag#2 (`serving target`, `model_release`의 active·previous 쌍)
- term: 실행 슬롯 / avoid: [런 슬롯, 실행슬롯] / 쓰인 곳: feedback-loop#3 (ADR-011 run slot)
- term: 스냅샷 레지스트리 / avoid: [스냅샷레지스트리] / 쓰인 곳: feedback-loop#4, #5 (`model_snapshot`)

## 부품

- 없음. `svc`·`store`·`queue`로 충분했다. feedback-loop 장면은 큐 칸 3개짜리 지역 함수 `pgmq(id, at, label, filled)`와 큐 윗면 좌표 `qTop(at)`를 쓴다. 다른 레슨도 큐를 자주 그리면 `kit.ts`에 `queueTop(shelf)` 같은 좌표 함수를 두는 것을 제안한다(막힘 아님).

## 공통 코드 문제

- 없음.

## 결정

계획서와 다르게 판단했거나, 코드 확인 결과 계획서 서술과 다른 사실이다. 레슨에는 코드 기준으로 썼다.

| # | 계획서 서술 | 코드 확인 결과 | 레슨 처리 |
|---|---|---|---|
| 1 | 2.3 "데이터셋 기간은 요청에 없으면 최근 30일" | `bootstrap.py:133`이 30일 창을 계산하지만 `RawFeedbackLogReader`는 `RAW_FEEDBACK_LOG_PREFIX` 아래 로그를 기간과 상관없이 모두 읽는다. 창은 매니페스트에만 기록된다 | feedback-loop#2에 "문서와 다름" 상자 추가(system-design.md 3.7, ADR-010 대비). 계획서 7절 목록에 없는 새 불일치다 |
| 2 | 2.3 롤백 실패 시 "다음 요청에서 이어서 진행" | rollback-worker는 `ROLLBACK_PREPARING`이면 이어서 진행한다. 그러나 Core API `admin_service.py`는 `STABLE`이 아니면 409로 거절한다. reconciliation은 300초 넘은 롤백을 로그·지표로만 알린다 | feedback-loop#5에 사실 + "추정" 상자(자동 재요청 경로를 찾지 못함) |
| 3 | 2.3 "준비 실패는 5회에 DEPLOYMENT_BLOCKED" | 횟수는 재로드 호출 실패·준비 목록 누락만 센다. `blocked_not_ready`(/health)와 `blocked_legacy_vectors_remain`은 세지 않는다. 배포 시도는 train-release-worker(PASS 직후)와 scheduler(60초 틱 재시도) 두 곳에서 시작한다 | feedback-loop#4 상황별 표 |
| 4 | (계획서에 없음) | `DEPLOYMENT_BLOCKED` 뒤 `model_release`를 `STABLE`로 되돌리는 코드가 없다. `CANDIDATE_REINDEXING`에 남으면 다음 후보도 롤백 요청도 막힌다 | feedback-loop#4 "추정" 상자 |
| 5 | (계획서에 없음) | `PENDING` run을 나중에 실행하는 코드가 없다. 같은 데이터셋 요청이 와도 `should_execute_now=False`로 돌려준다 | feedback-loop#3 "추정" 상자 |
| 6 | 2.3 "데이터셋 → 학습·평가" | 평가는 생성한 데이터셋이 아니라 고정 `EVALUATION_DATASET_REF`로 하고, 검색은 `LocalEmbeddingSearchBackend`(단어 해시 벡터 + 가중치)다. `DISLIKE`는 그룹을 만들지 않는다. 청크 본문은 `chunk.text`(보강 텍스트 아님) | feedback-loop#2, #3 본문 |
| 7 | 1.2·2.2 "벡터 검색" | 메서드 이름은 `ann_search`지만 마이그레이션에 HNSW·IVFFlat 인덱스가 없어 정확 탐색이다(ADR-012와 일치). active·previous 벡터 결과는 이어 붙여 같은 청크가 두 번 더해질 수 있다 | search-rag#3 본문 |
| 8 | 2.2 "릴리스 레코드 없음 → 503" | Search Service는 시작할 때(`astart`) 대상을 읽는다. 대상을 못 읽은 상태의 검색과, 행이 없는 재로드 요청이 503이다. 재로드 실패 시 기존 대상은 메모리에 남는다 | search-rag#2 본문 |
| 9 | C1 "질의 최소 길이는 코드로 확인한 값만" | `QUERY_MIN_LEN = 2`, `QUERY_MAX_LEN = 1000`(정규화 뒤, 소문자 변환 포함) | search-rag#1 |
| 10 | (배포값) | gcp-perf는 Search Service LLM을 `gemini-2.5-flash`, 시간 제한 60초, 출력 2048토큰으로 덮어쓴다(코드 기본값 3초·512) | search-rag#6 표에 코드 기본값과 배포값을 나눠 적음 |
| 11 | 3.3 search-rag 조작 장치 | 4절 k(range 1~100) 외에 1절(영상 상태), 2절(슬롯 대기), 5절(게이트 결과) 토글을 더 두었다. feedback-loop은 1·3·4·5절에 토글 | 레슨당 조작 장치 1개 이상 조건을 넘김 |
| 12 | RRF 예시 | 청크 A(키워드1·벡터3), B(키워드2), C(벡터1), D(12·12)로 정했다. k≤8이면 C·B가 D보다 앞서고 k≥10이면 D가 2위다(동점은 키워드 결과 먼저 들어간 순서, `rrf.py`의 안정 정렬과 같음) | search-rag#3·#4와 장면이 같은 예시를 씀 |

## impl-A 처리 결과 (A5)

| 항목 | 처리 |
|---|---|
| 용어 `검색 대상` | 반영. `content/glossary.yaml` `terms` |
| 용어 `실행 슬롯` | 반영 |
| 용어 `스냅샷 레지스트리` | 반영 |
| 부품 제안 `queueTop(shelf)` | 반영. `kit.ts`에 `queueTop`, `cellTop`, `arc`, `go`, `uv`를 더했다. C 장면 파일은 지역 함수를 그대로 쓴다 |
| 공통 코드 문제 | 해당 없음 |
| 결정 #1~#12 | 확인함. `docs/biblio-plan.md` 결정 기록 #16에 요약하고 이 표를 가리켰다. 레슨 파일은 고치지 않았다 |
