# Biblio 트랙 계획서

- 작성: 2026-12-07 · 계획 에이전트
- 대상: visual-notes `feat/biblio-track` 브랜치
- 근거 코드: `/home/artyom9/project/Biblio` 작업 트리 HEAD `bdb2cde` (브랜치 `refactor/112-video-pipeline-parallel-processing`). 이하 `Biblio:` 접두 경로는 이 저장소 기준이다.
- 작업 단위는 [biblio-impl-plan.md](biblio-impl-plan.md)에 있다.

## 결론

- 트랙 slug는 `biblio`이고, 장 3개에 레슨 6개를 만든다. 순서는 전체 그림 → 흐름별 → 세부다.
- 레슨마다 절별 2.5D 장면(`complete: true`)을 둔다. 외부 스킬 산출물은 개요 레슨의 배포 배치도 1장(`/stack-diagram` PNG)만 쓴다.
- 사실의 기준은 Biblio 코드다. `docs/system-design.md`(기준일 2026-08-05)는 영상 파이프라인 리팩토링(ADR-018, 2026-08-17) 이전 구조를 적고 있어, 영상 처리 부분이 코드와 많이 다르다. 불일치 13건을 7절에 정리했다.
- 표기: **[사실]** 코드나 설정 파일에서 확인함, **[추정]** 코드 일부만 보고 판단함(구현 시 확인 필요), **[제안]** 이 계획서의 선택.

---

## 1. 다룰 범위: 컴포넌트

### 1.1 서비스

| 컴포넌트 | 책임 | 주고받는 데이터 | 통신 방식 | 근거 |
|---|---|---|---|---|
| Frontend (Next.js) | 화면, 유일한 공개 진입점. `/api/v1/**`를 첫 경로 조각으로 나눠 `search`면 Search Service, 나머지는 Core API로 보낸다 | 브라우저 요청 원본(헤더·본문·쿠키), 서비스 간 IAM ID 토큰 | HTTPS. 백엔드 호출에 `X-Serverless-Authorization: Bearer <ID 토큰>`을 붙이고 사용자 인증 헤더는 그대로 둔다 [사실] | `Biblio:frontend/src/app/api/v1/[...path]/route.ts`, `Biblio:frontend/src/lib/server/gcp-id-token.ts` |
| Core API | 인증, 프로젝트·영상 CRUD, 업로드 서명 URL, 큐 발행, 피드백 검증·전달, 롤백 요청 발행, 전체 DB 마이그레이션 소유 | 영상 메타데이터, 서명 URL, `PREPROCESS_REQUEST`·`DELETE_REQUEST`·`PROJECT_DELETE_REQUEST`·`ROLLBACK_REQUEST`, 피드백 이벤트 | HTTP(FastAPI), PGMQ 발행(최대 3회 시도), Feedback Ingestion Pipeline으로 HTTP 전달 [사실] | `Biblio:services/core-api/src/services/video_service.py`, `.../services/feedback_service.py`, `.../api/v1/routers/admin.py`, `.../alembic/versions/` |
| Search Service | 프로젝트 범위 검증, 하이브리드 검색, RRF, 서빙 게이트, LLM 답변, 스냅샷·대화 기록 저장 | 질의 → 답변 + 청크 배열(인용 번호, 실제 인용 여부) | HTTP. 임베딩 엔드포인트 호출(`X-Embedding-Workload: search`), PostgreSQL 조회, Gemini 호출 [사실] | `Biblio:services/search-service/src/services/search_orchestrator.py`, `.../infra/db/search_repository.py`, `.../services/rrf.py` |
| Managed Embedding Endpoint | BGE-M3 CPU 추론, 워크로드별 입장 제어(search 우선), 모델 재로드 | 텍스트 목록 + 모델 버전 → 벡터 | HTTP `POST /embed`, `GET /health`, `POST /internal/reload-models` [사실] | `Biblio:services/managed-embedding-endpoint/src/core/admission_control.py`, `.../api/v1/routers/` |
| Pipeline Worker | 영상 처리 작업 단위 실행: 원본 확보, 정규화, part별 STT, 청크 조립, 화면 보강, 배치 임베딩, 적재, 삭제 | 큐 메시지(식별자만), GCS 객체, DB 작업 상태 | PGMQ 큐 7개 폴링, GCS, Google STT, Gemini Vision, 임베딩 엔드포인트(`video_preprocess`) [사실] | `Biblio:services/pipeline-worker/src/bootstrap.py`, `.../schemas/messages.py` |
| Feedback Ingestion Pipeline | 피드백 이벤트를 받아 원본·오류 로그로 GCS에 적재. 애플리케이션 코드 없이 Vector 설정만 있다 | 피드백 이벤트 JSON | HTTP 수신(`/feedback/events`), GCS 싱크, 디스크 버퍼 [사실] | `Biblio:services/feedback-ingestion-pipeline/config/` |
| Feedback Loop Pipeline | 데이터셋 생성, 학습·평가, 후보 배포, 롤백, 재색인, 재임베딩. 한 코드베이스를 `APP_ROLE` 6개로 띄운다 | 원본 로그, 데이터셋·모델 산출물, `model_release` 등 | PGMQ 큐(`feedback.dataset`, `feedback.training`, `feedback.rollback.high`, `feedback.reembedding`), 임베딩 엔드포인트·Search Service 내부 재로드 호출 [사실] | `Biblio:services/feedback-loop-pipeline/src/bootstrap.py`, `.../config/settings.py`, `.../release/` |
| biblio-auth 패키지 | Core API와 Search Service가 함께 쓰는 JWT·쿠키·CSRF 검증 | JWT claim `requester_user_id`, `role` | 라이브러리 호출 [사실] | `Biblio:packages/biblio-auth/src/biblio_auth/request_auth.py` |

### 1.2 저장소·큐·외부 API

| 컴포넌트 | 책임 | 주고받는 데이터 | 통신 방식 | 근거 |
|---|---|---|---|---|
| PostgreSQL 16 (한 인스턴스) | Metadata DB(SOT) + Vector Store(`vector_index_entry`, pgvector) + Message Broker(pgmq). 논리적으로만 나뉜다 | 사용자·프로젝트·영상·청크·작업 상태·릴리스·스냅샷, 벡터, 큐 메시지 | VPC 내부 주소 [사실] | `Biblio:docs/system-design.md` 7.1, `Biblio:docker-compose.yml`, `Biblio:infra/terraform/envs/gcp-perf/main.tf` (`postgres_vm`) |
| PGMQ | DB 기반 큐. 큐 이름 = 메시지 타입. 큐마다 가시성 타임아웃이 다르고 DLQ가 없다 | 메시지 봉투(식별자, `trace_id`, `attempt`) | SQL `pgmq.*` 함수 [사실] | `Biblio:services/pipeline-worker/src/infra/queue/pgmq_client.py`, `.../bootstrap.py` `_queue_visibility_timeouts` |
| GCS | 원본 영상·오디오 part·프레임 후보·part STT 결과, 피드백 로그, ML 산출물 | 객체 | 서명 URL(업로드·재생·정규화 입력), 서비스 계정 [사실] | `Biblio:services/core-api/src/infra/gcs_client.py`, `Biblio:services/pipeline-worker/src/infra/storage/gcs_client.py` |
| Google Speech-to-Text | audio part 단위 전사(기본 모델 `chirp_2`) | 오디오 → 단어·타임스탬프 | 배치 인식 호출 [사실] | `Biblio:services/pipeline-worker/src/infra/ai/stt_batch_callable.py`, `.../bootstrap.py` |
| Gemini (Vertex AI) | 화면 설명·OCR·장면 태그(Vision), 검색 답변(LLM) | 프레임 이미지 → 텍스트 3종, 프롬프트 → 답변 | API 호출. Vision 기본 모델 `gemini-3.1-flash-lite` [사실] | `Biblio:services/pipeline-worker/src/infra/ai/gemini_vision_adapter.py`, `Biblio:services/search-service/src/infra/llm/gemini_adapter.py` |
| YouTube(yt-dlp) | 외부 URL 원본 다운로드 | 영상 파일 | HTTP, 선택적 프록시 [사실] | `Biblio:services/pipeline-worker/src/infra/media/youtube_downloader.py` |

### 1.3 다루지 않는 것 [제안]

- 부하 테스트 결과와 수치(`Biblio:artifacts/load-tests`, `docs/테스트결과 분석`): 측정 조건 설명이 길고 시스템 동작 원리와 거리가 멀다.
- 프론트엔드 화면 구성 상세, Terraform 모듈 내부 변수, CI 설정.
- 운영 대시보드(Admin Ops 계획 문서): 코드에 구현이 거의 없다(`/admin/ml-pipeline-runs/retrigger`는 501을 돌려준다).

---

## 2. 핵심 흐름

형식: 시작점 → 거치는 컴포넌트 → 저장·반환 데이터 → 실패 시 동작.

### 2.1 영상 등록·업로드 → 비동기 파이프라인

**시작점** — `POST /videos` 또는 `POST /projects/{id}/videos` [사실, `video_service.py` `create_video`].

**거치는 컴포넌트와 순서** [사실]

1. Core API가 프로젝트 소유와 수집 가능 상태를 확인하고 `video` 행을 `PENDING`으로 저장한다.
2. 로컬 파일이면 업로드 서명 URL을 201로 준다(상한 500MB, `Biblio:services/core-api/src/infra/storage.py`). 브라우저가 GCS에 직접 올린 뒤 `POST /videos/{id}/complete`를 보낸다. Core API가 크기를 확인하고 `UPLOADED`로 올린 뒤 `PREPROCESS_REQUEST`를 발행한다(202).
3. 외부 URL이면 바로 `PREPROCESS_REQUEST`를 발행한다(202).
4. Pipeline Worker가 `PREPROCESS_REQUEST`를 받아 외부 URL 원본을 내려받아 GCS에 올린다(이미 있으면 건너뜀). `pipeline_run`을 만들고 영상을 `PROCESSING`으로 바꾼 뒤 `NORMALIZE_VIDEO` 작업을 배정한다(`start_pipeline.py`, `pipeline_work_repository.py` `start_pipeline_run`).
5. `NORMALIZE_VIDEO`: 서명 URL로 원본을 읽어 길이를 재고, 오디오를 15분 + 5초 겹침 part로 자르고, 60초 간격 프레임 후보를 뽑아 GCS에 올린다. part가 만들어지는 대로 `TRANSCRIBE_PART`를 배정한다(`normalization_service.py`, 설정 `audio_part_duration_sec=900`, `audio_part_overlap_sec=5`, `frame_candidate_interval_sec=60`).
6. `TRANSCRIBE_PART`: part마다 STT를 병렬 실행(동시 8개)하고 결과 JSON을 GCS 결정적 경로에 둔다(`transcription_service.py`).
7. 조립: part 완료 처리 안에서 `next_part_index`부터 이어진 part만 순서대로 합친다. 겹침 구간 중복을 지우고, 문장(구두점 또는 100단어)과 청크(300단어, 직전 문장 1개 겹침)를 확정한다. 청크마다 구간 안에서 중간 시각에 가장 가까운 프레임 후보를 고른다(`transcript_assembly.py`, `transcript_assembly_service.py`, ADR-018).
8. `ENRICH_CHUNK`: Gemini Vision으로 화면 설명·OCR·장면 태그를 얻어 `enriched_text`를 만든다(`enrichment_service.py`).
9. `EMBED_BATCH`: 청크 16개씩 임베딩하고 `vector_index_entry`에 upsert한다. 영상의 모든 part·청크 벡터가 끝나면 `pipeline_run`을 `COMPLETED`, 영상을 `READY`로 올린다(`embedding_repository.py` `_mark_completed_videos`).

**배정 방식** [사실] — 단계마다 작업 행을 `READY → DISPATCHED → RUNNING → COMPLETED/FAILED/CANCELLED`로 관리한다. 배정기는 단계 잠금을 잡고, 진행 중 작업 수를 뺀 여유만큼 후보를 골라 메시지를 발행하고 `DISPATCHED`로 표시한다. STT와 보강은 영상 사이를 번갈아 고른다(`pipeline_work_scheduler.py` `_select_fair_candidates`).

**저장·반환 데이터** — Core API는 201(서명 URL) 또는 202(접수)만 돌려준다. 원본·오디오 part·프레임·part STT 결과는 GCS, 작업 상태·조립 상태·대본·청크는 Metadata DB, 벡터는 `vector_index_entry`에 둔다 [사실].

**적재 대상** — 릴리스 레코드의 active 인덱스 하나다. 릴리스가 `ROLLBACK_PREPARING`이면 적재 대상 조회가 예외를 던진다 [사실, `release_repository.py`].

**실패 시 동작**

| 상황 | 동작 | 표기 |
|---|---|---|
| 큐 발행 실패(Core API) | 3회 시도 후 오류. 재시도 요청이면 이전 실패 상태로 되돌린다 | [사실] `video_service.py` `_publish_message`, `_restore_video_failure` |
| 업로드 파일이 500MB 초과 | 영상 삭제 요청 후 오류 | [사실] `complete_video` |
| 완료 신호 중복 | `PROCESSING`·`READY`면 현재 상태를 200으로 돌려준다 | [사실] |
| 단계 처리 중 예외(재시도 가능) | 메시지를 확인 처리하지 않는다. 가시성 타임아웃이 지나면 PGMQ가 다시 배달한다. 배달 횟수(`read_ct`)가 3 미만인 동안 반복한다 | [사실] `consumer.py` `run_once`, `transcription_service.py` `_handle_failure`, 설정 `stage_max_delivery_attempts=3` |
| 재시도 불가 또는 3회 도달 | 작업 `FAILED`, 영상 `FAILED` + `failed_stage`(`TRANSCRIBE_PART`·`ENRICH_CHUNK`·`EMBED_BATCH`) + `failure_code` | [사실] `transcription_repository.py:238`, `enrichment_repository.py:141`, `embedding_repository.py:266` |
| 다운로드 실패 | `failed_stage=DOWNLOAD`, 코드 `YOUTUBE_BLOCKED`·`SOURCE_UNAVAILABLE`·`SOURCE_LIMIT_EXCEEDED` | [사실] `failure_classifier.py` |
| 워커가 죽어 `DISPATCHED`가 멈춤 | 복구 스캔(30초 간격)이 단계별 가시성 타임아웃보다 오래된 작업을 `READY`로 되돌리고 다시 배정한다 | [사실] `pipeline_recovery.py`, `pipeline_work_repository.py` `recover_stale_dispatched_work` |
| 오래된 메시지(작업이 이미 끝났거나 취소됨) | 메시지 판정기가 실행하지 않고 확인 처리한다 | [사실] `stage_message_guard.py` |
| 처리 중 삭제 요청 | 각 단계가 영상 상태를 확인해 `DELETING`이면 멈추고 만든 산출물을 지운다 | [사실] `start_pipeline.py`, `normalization_service.py` `_discard_if_inactive` |
| `NORMALIZE_VIDEO` 반복 실패 | 배달 횟수 상한 코드가 보이지 않는다. 가시성 타임아웃(7200초) 뒤 재배달·복구 스캔으로 반복될 수 있다 | [추정] 구현 시 `normalization_service.py`·`normalization_repository.py`로 확인 |
| 사용자 재시도 | `FAILED`에서만 허용. `PENDING`으로 되돌리고 `PREPROCESS_REQUEST` 재발행. 워커는 새 `pipeline_run`을 만든다. 외부 원본은 GCS에 있으면 재사용한다 | [사실] `retry_video`, `start_pipeline_run`. 이전 run의 STT 결과 재사용 여부는 [추정: 재사용 안 함, 경로에 run id 포함] |

**정상 시 재사용** [사실] — 같은 run 안에서 메시지가 다시 배달되면 GCS에 이미 있는 part STT 결과를 다시 쓰고(`reused=True`), 정규화는 만들어 둔 part·프레임을 건너뛴다(`normalization_service.py` `_pending_parts`).

### 2.2 검색·질의응답

**시작점** — `POST /api/v1/search` (Frontend 프록시 → Search Service) [사실].

**순서** [사실, `search_orchestrator.py` `_execute_measured`]

1. JWT를 검증한다(쿠키 인증이면 CSRF 확인). 질의는 1,000자 상한(`search_dto.py` `QUERY_MAX_LEN`).
2. 코퍼스 준비 확인: 영상이 없으면 `NoVideosUploadedError`, `READY`가 아닌 영상이 있으면 `SearchNotReadyError`.
3. 검색 대상(active, previous)마다 질의를 임베딩한다. 대상 목록은 프로세스 메모리에 있고, 없으면 503이다(`serving_targets.py`).
4. 키워드 검색(FTS, `to_tsvector('simple', COALESCE(enriched_text, text))` + `plainto_tsquery`)과 벡터 검색(pgvector `<=>` 코사인 거리)을 함께 돌린다. 각각 상위 20개.
5. RRF로 합친다: 점수 = Σ 1/(k + 순위), k=60, 상위 5개(`rrf.py`, `config.py`).
6. 서빙 게이트: Metadata DB를 다시 조회해 사용자 소유·프로젝트 범위·`READY`·`SERVABLE`·`ACTIVE`를 통과한 청크만 남긴다(`search_repository.py` `sot_gate`).
7. 검색 게이트: 합친 결과나 게이트 통과 결과가 0건이면 LLM을 부르지 않고 빈 결과를 돌려준다(대화 기록은 저장).
8. 프롬프트를 만들어 Gemini를 부르고, 답변과 실제 인용 번호를 파싱한다.
9. 검색 응답 스냅샷(보존 168시간)과 대화 기록을 저장하고 응답한다.

**소유권 검증 위치** [사실] — FTS SQL, ANN SQL, 최종 게이트 SQL 세 곳 모두에 `user_id`·`project_id`와 프로젝트 서빙 조건(`PROJECT_SERVING_GATE_SQL`)이 들어간다.

**실패 시 동작**

| 상황 | 동작 | 표기 |
|---|---|---|
| 임베딩 엔드포인트가 search 슬롯 부족 | 접수 상한(32)·대기 상한(5초)을 넘으면 503 | [사실] `admission_control.py`, 엔드포인트 `settings.py` |
| LLM 오류 | 재시도 가능 오류는 503, 아니면 API 오류 | [사실] `_call_llm` |
| 스냅샷 저장 실패 | 경고 로그만 남기고 응답은 그대로 돌려준다 | [사실] `_save_snapshot` |
| 릴리스 레코드 없음 | 검색 대상 미적재로 503 | [사실] `serving_targets.py` |

### 2.3 피드백 수집 → 학습 → 모델 배포·롤백

**시작점** — `POST /feedbacks` (Core API) [사실].

**수집** [사실, `feedback_service.py`, FIP 설정]

1. Core API가 `req_id`의 검색 응답 스냅샷을 찾는다. 없음·다른 사용자·만료면 거절한다.
2. 스냅샷의 질의·청크·인용 청크·모델·인덱스를 담아 이벤트를 만든다. `event_id`는 사용자·요청·평가값으로 만든 `uuid5`라 같은 입력은 같은 값이다.
3. Feedback Ingestion Pipeline으로 HTTP 전달(시간 제한 2초, 재시도). 끝내 실패하면 사용자에게 오류를 준다.
4. Vector가 필수 필드·스키마 버전으로 정상/오류 경로를 나눠 GCS `feedback/raw_logs/…`, `feedback/error_logs/…`에 적재한다. 디스크 버퍼(가득 차면 막힘)를 쓴다.

**데이터셋·학습·평가** [사실]

1. scheduler가 매일 03:00 KST 데이터셋 요청, 매주 월요일 04:00 KST 학습 요청을 큐에 넣는다(`config/settings.py` 기본값). 데이터셋 기간은 요청에 없으면 최근 30일로 계산하지만 매니페스트에만 기록되고, 원본 로그는 기간과 상관없이 모두 읽는다(`bootstrap.py:133`, `dataset/raw_log.py` `read_events`). 7절 #15.
2. dataset-worker가 원본 로그를 읽어 검색 단위 그룹(positives/negatives)으로 바꾸고 버전 산출물로 저장한다(`dataset/materializer.py`, ADR-010).
3. train-release-worker가 실행 슬롯을 잡는다(RUNNING 1개, PENDING 1개, 새 요청이 오면 기존 PENDING은 `SUPERSEDED`, ADR-011, `run_control/`).
4. 학습: 현재 `LocalTrainingRunner`는 active 서빙 모델 산출물을 후보 버전으로 복제하고, 데이터셋에서 단어 가중치(`local-weighted-token-v1`)를 만든다. BGE-M3 미세조정이 아니다(`training/runner.py`, ADR-015).
5. 평가: 후보와 기준 모델의 recall@5·MRR@5·nDCG@5를 비교해 세 값이 모두 기준 이상이면 `PASS`, 아니면 `FAIL`. 실행이 깨지면 `ERROR`(`evaluation/evaluator.py`).

**배포** [사실, `release/candidate_deployment.py`, `release/transition.py`]

1. 후보 릴리스를 연다 → 임베딩 엔드포인트 `reload-models` → 후보 버전이 준비 목록에 있는지 확인 → cutover(마지막 정상 조합 스냅샷 + `model_release` 갱신) → Search Service `reload-serving-targets`.
2. 재로드 호출 실패와 준비 목록 누락만 시도 횟수로 세고 5회(`candidate_deployment_max_attempts`)에 이르면 `DEPLOYMENT_BLOCKED`. `/health` 미준비(`blocked_not_ready`)와 옛 세대 벡터 잔존(`blocked_legacy_vectors_remain`)은 세지 않는다(`candidate_deployment.py:118-141`). `DEPLOYMENT_BLOCKED` 뒤 `model_release`를 `STABLE`로 되돌리는 코드는 없다(`STABLE` 기록은 `stores.py:209` cutover, `stores.py:260` 롤백 복원뿐).
3. 전환 뒤 직전 조합은 previous로 남아 검색에 함께 쓰인다. 더 오래된 세대는 legacy-reindex-worker가 다시 색인한다.

**롤백** [사실, `release/rollback.py`]

1. 운영자(`role=ADMIN`)가 `POST /admin/model-release/rollback`을 보내면 Core API가 현재 릴리스를 확인하고 `ROLLBACK_REQUEST`(예상 active 버전, 예상 전환 시각 포함)를 `feedback.rollback.high`에 넣는다(202).
2. rollback-worker가 예상 값과 현재 릴리스를 비교해 다르면 `stale_request`로 끝낸다.
3. 맞으면 문제 모델 기간 데이터가 있는 프로젝트를 `ROLLBACK_EXCLUDED`로 바꾸고 릴리스를 `ROLLBACK_PREPARING`으로 바꾼다.
4. 복원 대상 모델 준비와 인덱스 스냅샷 복원이 끝나면 릴리스를 `STABLE`로 되돌리고 Search Service 대상을 재로드한다.
5. scheduler 복구 스캔이 재임베딩 요청을 넣고, reembedding-worker가 끝낸 프로젝트부터 `SERVABLE`로 되돌린다(`release/recovery.py`, `release/video_reembed.py`).

**실패 시 동작**

| 상황 | 동작 | 표기 |
|---|---|---|
| 평가 미달 | `FAIL` 기록, 기존 서빙 유지 | [사실] |
| 후보 준비 실패 반복 | `DEPLOYMENT_BLOCKED` | [사실] |
| 롤백 대상 모델 미준비 / 인덱스 복원 실패 | `blocked_not_ready` / `blocked_index_restore` 결과로 끝내고 `ROLLBACK_PREPARING` 유지. rollback-worker는 다음 `ROLLBACK_REQUEST`가 오면 이어서 진행하지만, 그 요청을 발행하는 곳은 Core API `trigger_rollback`뿐이고 `STABLE`이 아니면 409로 거절한다. 자동 재요청 경로가 없다 | [사실] `_continue_restore`, `admin_service.py:65-66`, `run_control/reconciliation.py:46-49`(로그·지표만) |
| 오래된 롤백 요청 | 아무것도 하지 않음 | [사실] |
| 롤백 준비 중 신규 영상 | 적재 대상 조회가 막혀 적재가 시작되지 않는다 | [사실] `release_repository.py` |

### 2.4 인증과 권한

**시작점** — `POST /auth/signup`, `POST /auth/login` (Core API) [사실].

1. 비밀번호는 argon2id로 해시한다. 없는 사용자도 더미 해시로 검증해 응답 시간을 맞춘다(`auth_service.py`).
2. 로그인 성공 시 JWT(HS256, claim `requester_user_id`·`role`·`exp`)를 만들고 인증 쿠키(HttpOnly)와 CSRF 쿠키(HttpOnly 아님)를 심는다(`routers/auth.py` `set_auth_cookies`).
3. 요청 인증(공유 패키지): `Authorization: Bearer`가 있으면 그것을 쓰고, 없으면 쿠키를 읽는다. 쿠키로 인증하고 메서드가 GET·HEAD·OPTIONS가 아니면 CSRF 쿠키와 `X-CSRF-Token` 헤더가 같아야 한다. 로그인·회원가입 경로는 제외(`request_auth.py`).
4. 서비스 간: Frontend 프록시가 Cloud Run 호출용 Google ID 토큰을 `X-Serverless-Authorization`에 붙인다. 사용자 토큰은 건드리지 않는다(`route.ts`).
5. 소유권: Core API는 `project.user_id`와 `video.user_id`를 요청자와 비교한다. Search Service는 SQL 세 곳에 범위 조건을 넣는다.
6. 운영자: `role`이 `ADMIN`일 때만 `/admin/*`를 허용한다(`require_admin_user`).

**실패 시 동작** [사실] — 토큰 없음·만료·서명 불일치는 인증 오류, CSRF 불일치·관리자 아님은 403이다(`middlewares/auth.py`).

---

## 3. 트랙 구성안

### 3.1 track.yaml [제안]

```yaml
track: biblio
title: Biblio 시스템 구조
subtitle: 영상 검색 RAG 서비스의 동작 원리와 데이터 흐름
order: 2
chapters:
  - id: overview
    title: 01 전체 그림
  - id: flows
    title: 02 핵심 흐름
  - id: details
    title: 03 세부 동작
lessons:
  - overview
  - auth
  - video-ingest
  - search-rag
  - feedback-loop
  - pipeline-recovery
```

### 3.2 레슨

| 순서 | slug | 장 | 제목 | 학습 목표 | 형식 | 개념 ID |
|---|---|---|---|---|---|---|
| 1 | `overview` | overview | Biblio 한눈에 보기 | 서비스 7개·공유 인증 패키지와 저장소 3종의 책임, 통신 방식, 설계 원칙 5개를 말할 수 있다 | 구조 해부 | `biblio.overview` |
| 2 | `auth` | flows | 인증과 권한 | 로그인부터 요청 인증·CSRF·서비스 간 인증·소유권 검증까지 순서대로 설명할 수 있다 | 단계 시뮬레이션 + 비교 | `biblio.auth` |
| 3 | `video-ingest` | flows | 영상 등록과 처리 파이프라인 | 업로드 두 경로와 작업 단위 파이프라인 5단계(시작·정규화·STT·조립·보강/임베딩)를 데이터와 함께 설명할 수 있다 | 단계 시뮬레이션 | `biblio.video-ingest` |
| 4 | `search-rag` | flows | 하이브리드 검색과 답변 생성 | 질의가 FTS·벡터 검색, RRF, 서빙 게이트, 검색 게이트, LLM을 거쳐 답이 되는 과정을 설명하고 RRF 점수를 계산할 수 있다 | 단계 시뮬레이션 + 조작 실험 | `biblio.search-rag` |
| 5 | `feedback-loop` | flows | 피드백에서 모델 배포·롤백까지 | 피드백이 데이터셋·후보 모델·배포가 되는 과정과 롤백·복구 순서를 설명할 수 있다 | 단계 시뮬레이션 | `biblio.feedback-loop` |
| 6 | `pipeline-recovery` | details | 파이프라인 재시도와 복구 | 큐 재배달, 배달 횟수 상한, 복구 스캔, 실패 기록, 사용자 재시도, 연쇄 삭제가 언제 동작하는지 구분할 수 있다 | 트러블슈팅 + 조작 실험 | `biblio.pipeline-recovery` |

### 3.3 레슨별 절 구성 [제안]

절 key는 `1`부터 숫자, 질의응답 절은 두지 않는다. 절마다 장면 1개(2~4단계). `★`는 조작 장치(`controls`)를 둘 절이다.

**overview** (5절)
1. 영상을 검색 가능한 문서로 — 업로드 경로(비동기)와 검색 경로(동기) 두 갈래
2. 컴포넌트 지도 — 서비스 7개와 공유 인증 패키지를 진입점·API·워커·모델 서빙으로 묶어 해부
3. 저장소 세 겹 ★ — PostgreSQL 하나가 Metadata DB·Vector Store·Message Broker를 함께 맡는다(토글: 논리 / 물리), GCS 버킷 구분
4. 통신 방식 — 동기 HTTP, 프록시 분기, PGMQ 비동기, 내부 재로드 호출, 외부 API
5. 설계 원칙과 배포 배치 — 원칙 5개, Cloud Run·VM·VPC 배치(배포 배치도 그림 1장)

**auth** (5절)
1. 로그인과 토큰 발급 — argon2id, JWT claim, 쿠키 두 개
2. 요청 인증 순서 ★ — Bearer 우선, 쿠키 + CSRF(토글: Bearer / 쿠키 / CSRF 불일치)
3. 프록시와 서비스 간 인증 — `X-Serverless-Authorization`, 사용자 토큰 유지
4. 소유권 검증 — Core API의 소유 확인, Search Service SQL 세 곳의 범위 조건
5. 운영자 권한 — `ADMIN` role, 롤백 경로, retrigger 501

**video-ingest** (6절)
1. 등록 두 경로 ★ — 로컬 파일(서명 URL 직접 업로드 → 완료 신호) / 외부 URL(토글)
2. 파이프라인 시작 — `PREPROCESS_REQUEST`, 원본 확보, `pipeline_run`, 작업 배정 방식
3. 정규화 — 길이 측정, 15분 + 5초 part, 60초 프레임 후보
4. 병렬 STT — part별 전사, 동시 실행 상한, 영상 간 공정 배정
5. 순서 기반 조립 — `next_part_index`, 겹침 제거, 문장·청크 확정, 프레임 선택
6. 보강·임베딩·적재 — Vision 3종, `enriched_text`, 16개 배치, upsert, `READY` 전환

**search-rag** (6절)
1. 요청 진입과 준비 확인 — 프록시 분기, 인증, 코퍼스 준비 오류 두 가지
2. 질의 임베딩 — active/previous 대상, search 워크로드 우선 처리, 503
3. 키워드 검색과 벡터 검색 — FTS `simple` 사전, pgvector 코사인, 각 20개
4. RRF 병합 ★ — 순위 → 점수 계산(range: k 값 또는 토글: 예시 순위 조합), 상위 5개
5. 서빙 게이트와 검색 게이트 — SOT 재검증, 0건이면 LLM 생략
6. 답변 생성과 기록 — 프롬프트, 인용 번호 파싱, 스냅샷·대화 기록, 저장 실패 허용

**feedback-loop** (6절)
1. 피드백 수집 — 스냅샷 검증, 결정적 `event_id`, HTTP 전달, Vector 적재
2. 데이터셋 생성 — 일정, 기간 30일, 검색 단위 그룹
3. 학습과 평가 ★ — 실행 슬롯, 현재 학습 방식, PASS/FAIL/ERROR(토글: 후보 지표가 기준 이상 / 미만)
4. 후보 배포 — 재로드 → 준비 확인 → cutover → 검색 대상 재로드, `DEPLOYMENT_BLOCKED`
5. 롤백 — 예상 값 비교, 프로젝트 제외, `ROLLBACK_PREPARING`, 복원
6. 복구 재임베딩 — 재임베딩 요청, 프로젝트 `SERVABLE` 복귀

**pipeline-recovery** (5절)
1. 작업 상태와 배정기 — 작업 행 상태 6개, 단계 잠금, 여유 슬롯
2. 다시 배달되는 메시지 ★ — 확인 처리 안 함 → 가시성 타임아웃 → 재배달, `read_ct` 상한(range: 배달 횟수, 토글: 재시도 가능 / 불가)
3. 멈춘 작업 복구 — 복구 스캔, 오래된 메시지 판정기
4. 실패 기록과 사용자 재시도 — `failed_stage`·`failure_code`, `POST /retry`, 새 run
5. 삭제와 연쇄 정리 — `DELETING` 감지, 코드상 GCS 먼저·DB 나중(7절 #14)

### 3.4 레슨 JSON 공통 값 [제안]

- `track: "biblio"`, `public: true`, `createdAt`: 작성일, `lectures`·`layer` 생략.
- `kicker`: `Biblio 시스템 구조 · {장 제목}`.
- `source`: `{ "kind": "repo", "label": "Biblio 저장소 bdb2cde (refactor/112-video-pipeline-parallel-processing)", "url": "https://github.com/f-lab-edu/Biblio", "files": [근거 파일 경로] }`. 저장소는 공개 상태다(`gh repo view` 확인).
- `sections[].text`는 HTML 태그를 뺀 본문, `chars`는 그 합. 손으로 세지 않고 `npm run fill:text`(A1에서 추가)로 채운다.
- `review`는 레슨마다 5개 이상.

---

## 4. 절별 시각화

### 4.1 기본: 2.5D 장면 [제안]

- 모든 절에 장면을 둔다(`complete: true`). 기준 예시는 `src/scenes/net/tcp-state.ts`, 규칙은 `write-lesson` 스킬과 `CONTENT_GUIDE.md` 7절이다.
- 부품: 기존 `kit.ts`에 Biblio용 얇은 함수 4개를 더한다(A1). 렌더러(`Stage.tsx`)와 아이콘은 바꾸지 않는다.

| 함수 | 만드는 것 | 기본 tone | 기존 부품 |
|---|---|---|---|
| `svc(id, at, label)` | 서비스 프로세스(Core API, Search Service, 워커) | `l7` | `server` 아이콘 블록 |
| `store(id, at, label)` | PostgreSQL·GCS 같은 저장소 | `l3` | `db` 원통 |
| `queue(id, at, slots, label)` | PGMQ 큐 | `l4` | `shelf` |
| `ext(id, at, label)` | 외부 API(STT, Gemini, YouTube) | `l2` | `cloud` 아이콘 블록 |

- 색: 기존 tone을 Biblio 의미로 다시 매핑한다(아래 표). `CONTENT_GUIDE.md` 6절에 Biblio 열을 더한다(A2).

| tone | net 트랙 | biblio 트랙 |
|---|---|---|
| `l7` 보라 | 애플리케이션 | 서비스 프로세스 |
| `l3` 파랑 | L3 | 저장소(PostgreSQL, GCS) |
| `l4` 초록 | L4 | 큐·메시지 |
| `l2` 주황 | L2 | 외부 API |
| `req` / `res` | 요청 / 응답 | 요청 / 응답 |
| `bad` | 오류·공격 | 실패·거부 |
| `warn` | 주의 | 재시도·대기·롤백 준비 |

### 4.2 외부 스킬 산출물 [제안]

| 스킬 | 사용 | 대상 | 사이트에 넣는 방법 |
|---|---|---|---|
| `/stack-diagram` | 쓴다 | overview 5절 배포 배치도 1장 | PNG로 내보내 `public/figures/biblio/deployment.png`에 두고 절 HTML에 `<figure><img src="/figures/biblio/deployment.png" alt="…"><figcaption>…</figcaption></figure>`로 넣는다. `check:content`는 `/figures/` 아래 실제 파일만 허용한다. 만들지 못하면 그림 없이 장면만 둔다 |
| `/visual-explainer` | 쓰지 않는다 | — | 독립 HTML은 레슨 형식에 들어가지 않는다. 넣으려면 `Lesson` 형식(iframe 필드)과 `LessonPage.tsx`를 바꿔야 하고, 사이트 색·다크 모드와 맞지 않는다. 시퀀스는 장면 단계와 `ol.steps`로 대신한다 |
| `/visualize:visualize` | 쓰지 않는다 | — | 비교표는 절 HTML의 `<div class="table-wrap"><table>`로 쓴다 |

- 사이트 코드·`Lesson` 형식 변경: 없다.

---

## 5. 설명 작성 지침

구현 에이전트가 지킬 규칙이다. A2에서 `CONTENT_GUIDE.md` 9절 "저장소·시스템 문서"로 옮긴다.

### 5.1 구조: `/into` 저장소 뼈대 [제안]

`/into`의 `formats/codebase.md`(저장소, 단계 `자세히`)를 레슨 순서로 옮긴다. ADR 근거를 설명할 때만 `formats/design-doc.md`의 "고른 안과 버린 안 / 트레이드오프" 칸을 `box note` 안에 쓴다.

| into 칸 | 레슨에서 놓는 곳 |
|---|---|
| 한 줄 요약 | `lede`(한두 문장), 각 절 `summary` |
| 전체 구조 | overview 레슨 전체, 흐름 레슨의 1절 |
| 요청 하나 따라가기 | 흐름 레슨의 절 순서. 한 예(예: 강의 영상 1개, 질의 1개)를 레슨 끝까지 따라간다. 지어낸 예에는 `(예시)` |
| 기억할 것 | 절 끝 `box key` 1개 |
| 코드 지도 | 절마다 `div.side`의 근거 파일 칩(`<span class="chip s">경로</span>`) |
| 상황별 동작 | 실패·한도·기본값 표(`table-wrap`) |
| 불변 규칙 | overview 5절, 각 흐름 레슨의 해당 절 |

### 5.2 문장 규칙

**ELI5**
- 절 첫머리 1~2문장에만 쓴다. 그 뒤는 ASD-STE100 규칙을 따른다.
- 첫 문장은 쉬운 말로 쓴 결론이다. 비유로 시작하지 않는다.
- 비유를 쓰면 바로 다음 문장에서 실제 컴포넌트 이름과 연결한다. 예: "큐는 주문서 꽂이와 같다. Biblio에서는 PGMQ 큐 `PREPROCESS_REQUEST`가 그 꽂이다." (예시)
- 비유는 절 하나에 하나까지.

**ASD-STE100 (한국어 적용)**
- 한 문장에 사실 하나. "~하고, ~하며, ~해서"로 사실 세 개를 잇지 않는다.
- 문장 길이: 서술 80자 이하, 절차 항목 60자 이하(공백 포함, `<code>` 안 식별자는 1자로 센다).
- 능동형: 주어를 컴포넌트로 두고 동사를 능동으로 쓴다. "메시지가 발행된다" 대신 "Core API가 메시지를 발행한다".
- 절차는 `<ol class="steps">` 번호 목록. 한 항목에 동작 하나.
- 용어는 `content/glossary.yaml`의 `terms` 표기만 쓴다. 코드 식별자(큐 이름, 상태값, 함수·파일 이름)는 `<code>`로 원문 그대로 쓴다.
- 서비스 이름은 논리 이름으로 쓴다: Frontend, Core API, Search Service, Pipeline Worker, 임베딩 엔드포인트, Feedback Ingestion Pipeline, Feedback Loop Pipeline.
- 수치는 설정 기본값이면 "기본값"이라고 밝히고 설정 이름을 붙인다.

**사실·추정 표기**
- 코드에서 확인한 내용은 그냥 쓴다. 근거 파일은 `div.side` 칩으로 단다.
- 코드 일부만 보고 판단한 내용은 `<div class="box note"><span class="label">추정</span>…</div>`에 쓴다.
- 문서와 코드가 다른 곳은 `<div class="box check"><span class="label">문서와 다름</span>…</div>`에 문서 내용과 코드 내용을 함께 쓴다(7절 목록 참고).

**충돌 시 우선순위**
1. 사실 정확성(코드 일치)
2. ASD-STE100의 용어·한 문장 한 사실
3. 기존 `CONTENT_GUIDE.md` 문체(결론 먼저)
4. ELI5의 쉬운 말과 비유

### 5.3 기존 CONTENT_GUIDE.md와의 관계

| 기존 규칙 (`CONTENT_GUIDE.md`) | 새 지침 | 관계 | 처리 |
|---|---|---|---|
| 5절 결론·정의를 먼저 쓴다 | ELI5 첫머리 1~2문장 | 충돌 가능 | ELI5 첫 문장도 결론으로 쓴다. 비유는 두 번째 문장부터 |
| 5절 평서문(`~다`) | 능동형 | 겹침 | 그대로. 능동형을 더한다 |
| 5절 핵심 용어는 처음 나올 때 굵게 + 영문 원어 | 용어는 glossary 표기만 | 겹침 | 처음 나올 때 굵게 + 원어. 이후 glossary 표기 |
| 5절 강의에 없는 사실은 "보충" 상자에만 | 코드에 없는 내용은 "추정" 상자 | 대응 | Biblio에서는 "보충" 대신 "추정", "확인 필요" 대신 "문서와 다름" |
| 5절 강의 발언이 공식 자료와 다르면 "확인 필요" | 문서·코드 불일치 표기 | 대응 | `box check` + 라벨 "문서와 다름" |
| 5절 강사 예시 수치는 측정값이 아님을 밝힌다 | 기본값은 설정 이름과 함께 | 대응 | 설정 기본값과 측정값을 구분한다. 측정값은 쓰지 않는다 |
| 6절 색 의미 고정 | Biblio tone 매핑 | 충돌 | 트랙별 열을 둔다(4.1 표) |
| 7절 장면 규칙 | 그대로 | 겹침 | 그대로 따른다 |
| 없음 | 문장 길이 상한, 한 문장 한 사실, 절차 번호 목록 | 추가 | 9절에 새로 둔다 |

### 5.4 반영 위치 [제안]

| 위치 | 반영 내용 | 작업 |
|---|---|---|
| `CONTENT_GUIDE.md` | 6절 색 표에 Biblio 열, 9절 "저장소·시스템 문서" 신설(5.1~5.3) | A2 |
| `.claude/skills/ingest/SKILL.md` | 저장소 자료 수집 절차(근거 커밋 고정, `sources/{트랙}/manifest.yaml`, `fill:text`) | A2 |
| `.claude/skills/write-lesson/SKILL.md` | Biblio 부품(`svc`·`store`·`queue`·`ext`), 9절 참조, 문장 길이 검사 명령 | A2 |

---

## 6. 검수 기준

### 6.1 절차

1. **자동 검사** — 아래 명령을 차례로 돌린다(빌드는 잠금 안에서).
   - `npm run sync:index`
   - `npm run check:content` → 실패 0, biblio 파일 경고 0
   - `flock /tmp/visual-notes-build.lock npm run build` → 성공
   - `flock /tmp/visual-notes-build.lock npm run check:scenes -- biblio/overview biblio/auth biblio/video-ingest biblio/search-rag biblio/feedback-loop biblio/pipeline-recovery` → 런타임 오류·겹침·넘침 0
2. **사실 대조** — 레슨마다 구현 plan 5절의 "근거 파일" 목록을 연다. 절마다 수치·이름·순서·상태값을 뽑아 코드와 맞춘다. 결과는 `docs/biblio-review.md`에 절 단위 표로 남긴다. 장면의 `body`·`key`·`tiles` 문장도 같은 방법으로 본다. 보조로 `/visual-explainer:fact-check`를 쓸 수 있다.
3. **지침 검사** — 구현 plan 6절의 문장 길이 명령을 돌리고, 절마다 ELI5 위치·비유 연결·능동형·용어 표기를 표본으로 본다.
4. **이해 점검 문항** — 아래 합격 조건으로 `review`를 본다.
5. **장면** — 절마다 2~4단계, 단계당 흐름 2개 이하, `changed`·`focus` 지정, 레슨당 조작 장치 1개 이상을 본다. 1280px·390px 화면 확인은 `check:scenes`가 1280px만 보므로 390px는 표본 1개 레슨을 수동으로 본다.

### 6.2 합격 조건

| 구분 | 조건 | 막는 수준 |
|---|---|---|
| 빌드 | `check:content` 실패 0, `build` 성공, `check:scenes` 문제 0 | 불합격 |
| 사실 | 코드와 다른 서술 0. 근거 없는 수치 0 | 불합격 |
| 사실 | 추정 내용에 "추정" 표기 누락 0 | 불합격 |
| 문서 불일치 | 7절 목록 중 그 레슨이 다루는 항목은 "문서와 다름" 상자로 표기 | 불합격 |
| 지침 | 80자 초과 문장이 절 본문 문장의 5% 이하 | 불합격 |
| 지침 | ELI5가 절 첫머리 밖에 있음, 비유 뒤 실제 이름 연결 누락 | 지적 후 수정 |
| 문항 | 레슨당 5개 이상, 절마다 1개 이상, "실패하면?" 문항 1개 이상, "왜 이렇게 설계했나" 문항 1개 이상 | 불합격 |
| 문항 | 답이 코드 사실과 맞고 근거 파일을 하나 이상 언급 | 불합격 |
| 장면 | 레슨당 조작 장치 1개 이상, 같은 배역 같은 id·좌표 유지 | 지적 후 수정 |

- 수정·재검수는 최대 2회다. 그 뒤 남은 항목은 PR 본문에 미해결로 적는다.

---

## 7. 문서·코드 불일치 목록

코드를 사실로 본다. 레슨에서 해당 내용을 다룰 때 "문서와 다름" 상자로 표기한다.

| # | 문서 위치 | 문서 내용 | 코드 내용 | 근거 코드 | 다루는 레슨 |
|---|---|---|---|---|---|
| 1 | `system-design.md` 2.5, 3.2 | 워커가 한 프로세스 안에서 `DOWNLOAD→EXTRACT→STT→CHUNKING→EMBEDDING→VECTOR_UPSERT`를 차례로 실행 | 단계별 큐 4개(`NORMALIZE_VIDEO`, `TRANSCRIBE_PART`, `ENRICH_CHUNK`, `EMBED_BATCH`)와 작업 행으로 나눠 병렬 실행 | `pipeline-worker/src/schemas/messages.py`, `bootstrap.py` | video-ingest |
| 2 | `system-design.md` 6.3 | Pipeline Worker 소비 큐 3개 | 7개(`PREPROCESS_REQUEST`, 단계 큐 4개, 삭제 큐 2개) | `bootstrap.py` `CONSUMER_QUEUE_NAMES` | video-ingest, pipeline-recovery |
| 3 | `system-design.md` 5.3 | `failed_stage` 값 6개(`DOWNLOAD`…`VECTOR_UPSERT`) | 단계 실패 시 `TRANSCRIBE_PART`·`ENRICH_CHUNK`·`EMBED_BATCH`를 기록. 다운로드 실패는 `DOWNLOAD` | `transcription_repository.py:238`, `enrichment_repository.py:141`, `embedding_repository.py:266`, `failure_classifier.py` | pipeline-recovery |
| 4 | `system-design.md` 2.5 | 처리권(`processing_claimed_at`)을 잡고, 처리 시각이 오래 멈추면 다른 워커가 가져감 | 작업 행 상태(`DISPATCHED`/`RUNNING`) + 30초 복구 스캔이 단계별 가시성 타임아웃 기준으로 되돌림 | `pipeline_recovery.py`, `pipeline_work_repository.py:211` | pipeline-recovery |
| 5 | `system-design.md` 2.5 | 각 청크 중간 지점의 키프레임을 뽑는다 | 정규화 때 60초 간격 프레임 후보를 미리 뽑고, 청크 구간 안에서 중간 시각에 가장 가까운 후보를 고른다 | `normalization_service.py`, `transcript_assembly.py:389` | video-ingest |
| 6 | `system-design.md` 4.1 | `READY`인 영상을 다시 처리할 때는 상태를 유지한 채 처리권만 잡는다 | 활성 run이 없고 영상이 `READY`·`FAILED`면 새 run을 만들지 않고 건너뛴다 | `pipeline_work_repository.py:111` | pipeline-recovery |
| 7 | `system-design.md` 5.6 등 | 보강 결과가 없으면 원본과 같다(실패해도 빈 보강으로 진행하는 것으로 읽힘) | Vision 호출이 재시도까지 실패하면 예외를 올린다. 메시지 재배달 후 상한에 이르면 청크 작업과 영상이 `FAILED`(`ENRICH_CHUNK`) | `enrichment_service.py` `_extract_vision`(`raise_on_exhaustion=True`), `_handle_failure` | video-ingest, pipeline-recovery |
| 8 | `PRD.md` 3.1 Should 1 | 재시도는 기존 데이터를 삭제하고 처음부터 다시 | 재시도는 상태만 `PENDING`으로 되돌리고 재발행. 기존 산출물을 지우지 않는다 | `core-api/.../video_service.py` `retry_video` | pipeline-recovery |
| 9 | `system-design.md` 2.2 운영자 기능 | 운영자 경로는 롤백 1개 | `POST /admin/ml-pipeline-runs/retrigger`가 더 있고 501을 돌려준다 | `core-api/.../routers/admin.py:47` | auth |
| 10 | `system-design.md` 6.3 | 데이터셋·학습·롤백·재임베딩 큐(이름 없음) | 큐 이름 `feedback.dataset`, `feedback.training`, `feedback.rollback.high`, `feedback.reembedding` | `feedback-loop-pipeline/src/config/settings.py:66`, `core-api/src/core/config.py:64` | feedback-loop |
| 11 | `README.md` 피드백과 모델 수명주기, `PRD.md` 3.2 | 후보 모델 학습 | 현재 러너는 active 모델 산출물 복제 + 단어 가중치 산출물. 임베딩 모델 가중치를 학습하지 않는다 | `feedback-loop-pipeline/src/training/runner.py` | feedback-loop |
| 12 | `README.md` 영상 수집 | 중간 산출물을 재사용하는 멱등적 재시도 | 같은 run 안의 재배달에서는 part STT 결과·정규화 산출물을 재사용한다. 사용자 재시도는 새 run이라 외부 원본 외 재사용은 없다(산출물 경로에 run id 포함, 실패 시 run 비활성) | `transcription_service.py` `_load_or_transcribe`, `start_pipeline.py` | pipeline-recovery |
| 13 | `ADR-018` 3절 | enrichment·embedding은 마지막 part보다 먼저 진행 | 조립 중간에 만든 청크는 `WAITING_FRAME`으로 저장되고 마지막 flush에서만 `READY`로 올라간다. 보강은 모든 part 조립 뒤에 시작된다(구현 중 확인으로 [사실] 확정. 다른 승격 경로는 복구 스캔의 DISPATCHED→READY뿐) | `transcript_assembly.py:184`, `:339`, `:361` | video-ingest |
| 14 | `system-design.md` 2.5 연쇄 삭제, 3.5 영상 삭제 4번 | Metadata DB 레코드를 트랜잭션으로 먼저 지우고 저장소 파일은 그 뒤에 정리 | GCS 객체를 먼저 지우고(`delete_objects`) 그다음 DB 산출물 행·영상 행을 지운다 | `pipeline-worker/src/usecases/delete_video.py:72-75` | pipeline-recovery (구현 중 impl-B 발견) |
| 15 | `system-design.md` 3.7 2번, ADR-010 | 데이터셋 워커가 대상 기간(기본 최근 30일)의 원본 로그를 읽는다 | 30일 창은 `bootstrap.py:133`에서 계산해 매니페스트에만 기록한다. `RawFeedbackLogReader.read_events`는 접두 경로 아래 로그를 기간과 상관없이 모두 읽는다 | `feedback-loop-pipeline/src/bootstrap.py:133`, `dataset/raw_log.py:18-31` | feedback-loop (구현 중 impl-C 발견) |
| 16 | `system-design.md` 3.4 1번 | 처리 실패 시 실패 단계·코드·추적 ID를 기록하고 `FAILED`로 바꾼다 | `NORMALIZE_VIDEO`에는 실패 기록 경로가 없다. `NormalizationService.execute`는 예외를 잡지 않고, 정규화 작업이나 영상을 `FAILED`로 쓰는 코드가 없다(`set_failed` 호출은 `start_pipeline.py:65` 한 곳). 그 결과 영상이 `PROCESSING`에 머무는지는 [추정] | `pipeline-worker/src/services/normalization_service.py:274-356`, `bootstrap.py` `normalize_video` | pipeline-recovery |

참고: `system-design.md`의 기준일은 2026-08-05, ADR-018 결정일은 2026-08-17이다. 1~7번은 이 시점 차이로 생긴 것으로 보인다 [추정]. 14~16번은 1차 검수(`docs/biblio-review.md`)에서 구현 에이전트 보고를 코드로 다시 확인해 더했다.

---

## 8. 결정 기록

| # | 쟁점 | 선택지 | 선택 | 이유 |
|---|---|---|---|---|
| 1 | 사실 기준 코드 | (a) 로컬 `main` (b) 작업 트리 HEAD `bdb2cde` | (b) | 로컬 `main`에는 리팩토링 전 순차 파이프라인(`usecases/process_video.py`)이 있다. HEAD는 `main`보다 76커밋 앞서고, 이 브랜치의 PR #113은 병합됐으며 후속 PR #114가 열려 있다(`gh pr list`). 최신 구조를 설명하는 것이 트랙 목적에 맞다. 레슨 `source.label`에 커밋을 적어 기준을 밝힌다 |
| 2 | 레슨 수 | (a) 4개(흐름만) (b) 6개 (c) 8개 이상(데이터 모델·배포 따로) | (b) | 명세의 필수 흐름 4개 + 전체 그림 1개 + 세부 1개. 구현 에이전트 3개가 2개씩 맡으면 한 번 실행으로 끝나고, 33절이면 검수자가 절마다 코드 대조를 할 수 있다. net 레슨은 장면 파일 하나가 1,000줄 안팎이라 에이전트당 3개 이상은 품질이 떨어질 위험이 크다 |
| 3 | 세부 레슨 주제 | (a) 파이프라인 재시도·복구 (b) 모델 릴리스 상태 (c) 데이터 모델 | (a) | 명세가 "재시도·복구"를 필수로 요구한다. video-ingest 한 레슨에 넣으면 7절을 넘는다. 릴리스 상태는 feedback-loop 4·5절에서 다룬다 |
| 4 | 색 | (a) 새 tone 추가 (b) 기존 tone을 트랙별 의미로 재매핑 | (b) | (a)는 `types.ts`·`tokens.css`·`Stage.tsx`·`note.css`를 고쳐야 하고 net 장면 회귀 위험이 있다. (b)는 문서 한 표로 끝난다. 대신 `CONTENT_GUIDE.md` 6절에 트랙별 열을 명시한다 |
| 5 | 장면 부품 | (a) 기존 부품만 (b) 얇은 Biblio 함수 4개 추가 (c) 새 아이콘 추가 | (b) | 세 에이전트가 같은 모양·색을 쓰게 한다. 렌더러를 건드리지 않아 회귀 위험이 없다 |
| 6 | 외부 스킬 산출물 | (a) 쓰지 않음 (b) 정적 그림 1장 (c) 독립 HTML 삽입 | (b) | `/stack-diagram` 배포도는 2.5D 장면보다 실제 배치(Cloud Run·VM·VPC)를 잘 보여 준다. (c)는 `Lesson` 형식과 레슨 화면을 바꿔야 한다 |
| 7 | 공통 파일 소유와 순서 | (a) 각자 수정 후 병합 (b) impl-A가 먼저 공통 작업, 나머지는 요청 파일 | (b) | glossary·registry·kit 동시 수정 충돌을 없앤다. 개념 ID와 registry 자리를 Phase 0에서 미리 만들어 B·C가 막히지 않게 한다 |
| 8 | 빌드 동시 실행 | (a) 순서 맞추기 (b) `flock` 잠금 | (b) | `vite build`는 `dist/`를 비우고 다시 쓰고 `check:scenes`는 `dist/`를 띄운다. 잠금으로 동시 빌드만 막는다 |
| 9 | 지침 반영 | (a) 이 계획서에만 둠 (b) `CONTENT_GUIDE.md`·스킬에 반영 | (b) | 다음 저장소 트랙(CS, 기술 스택)에도 같은 규칙을 쓴다. 사이트 규칙의 SOT가 `CONTENT_GUIDE.md`다 |
| 10 | `text`·`chars` 채우기 | (a) 손으로 (b) 스크립트 | (b) | 손으로 세면 `chars`·검색 색인이 틀린다. 지정한 파일만 고치는 스크립트라 B·C가 각자 써도 겹치지 않는다 |
| 11 | 질의응답(qa) 절 | (a) 둠 (b) 두지 않음 | (b) | 원자료가 강의가 아니라 질의응답이 없다. 이해 점검은 `review`로 한다 |
| 12 | 부하 테스트 수치 | (a) 실음 (b) 싣지 않음 | (b) | 측정 조건 설명이 필요하고, README도 검증되지 않은 수치를 성과로 쓰지 않는다고 밝힌다 |
| 13 | `queue` 부품의 기본 tone (A1, impl-A) | (a) 4.1 표대로 `l4` 기본값을 부품에 둠 (b) tone 없이 칸(`slots`) tone으로 표현 | (b) | `Shelf` 형식에는 tone 필드가 없다. 구현 plan의 서명(`queue(id, at, slots, o)`)대로 만들고, 칸 tone을 `l4`로 주라고 `CONTENT_GUIDE.md` 6절과 write-lesson 스킬에 적었다 |
| 14 | manifest `localPath` 값 (A1, impl-A) | (a) 절대 경로 (b) visual-notes 기준 상대 경로 `../Biblio` | (b) | 공개 레포에 로컬 사용자 경로를 남기지 않는다(`CONTENT_GUIDE.md` 1절 "작업 경로" 규칙). 근거 파일 134개는 이 경로 기준으로 모두 있는 것을 확인했다 |
| 15 | impl-B 레슨의 계획서 대비 판단 (B1·B2) | 계획서 서술대로 / 코드 확인 결과대로 | 코드 확인 결과대로 | 9건. 요지: 삭제는 코드상 GCS 먼저·DB 나중(7절 목록에 없던 새 불일치), #13은 사실로 확정, `NORMALIZE_VIDEO`는 상한·실패 기록이 없음(머무름은 추정), 복구 스캔은 `DISPATCHED`만 대상. 전체 표는 `docs/biblio-requests/impl-B.md` "결정" |
| 16 | impl-C 레슨의 계획서 대비 판단 (C1·C2) | 계획서 서술대로 / 코드 확인 결과대로 | 코드 확인 결과대로 | 12건. 요지: 데이터셋 30일 창은 매니페스트에만 기록되고 원본 로그는 전부 읽음(새 불일치), `DEPLOYMENT_BLOCKED` 횟수는 일부 실패만 셈, 벡터 검색은 인덱스 없는 정확 탐색. 전체 표는 `docs/biblio-requests/impl-C.md` "결정" |
| 17 | 공통 부품 이름 (A5, impl-A) | (a) 요청 이름 `P`·`cellTop(at, i, cell)` (b) `uv`·`cellTop(shelf, i)` | (b) | 한 글자 export는 다른 지역 변수와 부딪히기 쉽다. `cellTop`은 선반을 받아야 `cell`·`dir`·높이를 틀리지 않는다. B·C 파일은 지역 함수를 그대로 써서 고치지 않았다 |
| 18 | `배정기`의 피할 표기 `스케줄러` (A5, impl-A) | 넣음 / 뺌 | 뺌 | Feedback Loop Pipeline의 `scheduler` 역할을 가리킬 때 정상 표기라 오경고가 난다 |
| 19 | `check:scenes` 불안정 (A5, impl-A) | (a) 재시도로 넘김 (b) 스크립트 수정 | (b) | 원인이 셋이었다: `npx`만 종료해 `vite preview`가 남음, 서버 대기 10초, 절 이동 뒤 고정 500ms 대기. 프로세스 그룹 종료, 60초 대기, 화면이 안정될 때까지 기다리는 `settle`로 고쳤다. net 16개·biblio 6개 전체 검사가 문제 0으로 통과하고 고아 프로세스가 남지 않는다 |

## 9. 멈춤 조건 점검

- Biblio 레포 수정: 필요 없다. 읽기만 한다.
- 되돌리기 어려운 작업: 없다(새 파일 추가와 문서 수정뿐).
- 확인할 사항(멈추지 않음): 결정 1의 기준 브랜치. 오케스트레이터가 PR 본문에 "Biblio `bdb2cde` 기준"을 적는다.
