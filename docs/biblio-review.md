# Biblio 트랙 검수

- 검수자: 계획 에이전트 (레슨 구현에 참여하지 않음)
- 기준: [biblio-plan.md](biblio-plan.md) 6절 검수 기준, [biblio-impl-plan.md](biblio-impl-plan.md) 5절 근거 파일
- Biblio 기준 커밋: `bdb2cde` (작업 트리 변경 없음). 경로 앞 `B:`는 `/home/artyom9/project/Biblio/` 기준, 그 밖의 경로는 visual-notes 기준이다.
- 대조 도구: 파일 직접 읽기, `grep`, codebase-memory MCP(`trace_path`, `search_code`, `search_graph`, 프로젝트 `home-artyom9-project-Biblio`). 그래프 결과는 모두 파일 줄로 다시 확인했다.

## 1차 검수

### 결론

**불합격.** 불합격 항목은 5건이다(impl-A 3건, impl-B 1건, impl-C 1건). 빌드·자동 검사·문장 규칙·이해 점검 문항은 모두 합격이다. 사실 서술은 6개 레슨 대부분이 코드와 맞는다. 고칠 곳은 장면 단계 문장 몇 개와 HTML 몇 문장에 모여 있다.

| 담당 | 불합격 | 항목 ID |
|---|---|---|
| impl-A | 3 | R1-A1, R1-A2, R1-A3 |
| impl-B | 1 | R1-B1 |
| impl-C | 1 | R1-C1 |

가장 중요한 항목은 R1-C1(feedback-loop 4·5절 장면이 실패·stale 토글에서도 성공 단계를 보여 줌)과 R1-A1(overview 장면의 호출 권한 "만" 서술이 Terraform과 다름)이다.

### 1. 자동 검사 (검수자가 직접 다시 실행)

| 명령 | 결과 | 판정 |
|---|---|---|
| `npm run sync:index` | 트랙 2개, 레슨 22개 | 합격 |
| `npm run check:content` | 레슨 22개 · 실패 0 · 경고 0 | 합격 |
| `flock /tmp/visual-notes-build.lock npm run build` | 성공(청크 크기 안내 1건은 기존과 같음) | 합격 |
| `flock … npm run check:scenes -- biblio/overview biblio/auth biblio/video-ingest biblio/search-rag biblio/feedback-loop biblio/pipeline-recovery` | 6개 레슨 `issues: []`, 종료 코드 0 | 합격 |
| `flock … npm run check:scenes` (net 16 + biblio 6 전체, `verify-scenes.mjs` 변경 회귀 확인) | 22개 레슨 모두 `issues: []`, 종료 코드 0 | 합격 |
| `npm run check:style -- content/biblio/lessons/*.json` | 6개 모두 80자 초과 0% (문장 152~313개) | 합격 |
| `git diff --stat -- content/net src/scenes/net src/components src/types.ts src/scenes/Stage.tsx` | 변경 없음 | 합격 |
| 공개 파일의 로컬 경로 노출(`/home/…`) | `content/biblio`, `src/scenes/biblio`, `sources/biblio`, 문서에 없음 | 합격 |

### 2. 구조·형식

| 항목 | 기준 | 결과 | 판정 |
|---|---|---|---|
| 트랙·장·레슨 | 계획서 3.1~3.3 | `content/biblio/track.yaml` 장 3개, 레슨 6개, 절 5·5·6·6·6·5 = 33 | 합격 |
| 개념 ID | 레슨마다 하나, glossary 등록 | `biblio.*` 6개, 중복 없음 | 합격 |
| `complete: true`, 절마다 장면 | 계획서 4.1 | 6개 모두 | 합격 |
| 조작 장치 | 레슨당 1개 이상 | overview 1, auth 1, video-ingest 3, pipeline-recovery 2, search-rag 4, feedback-loop 4 | 합격 |
| `source` | 계획서 3.4 | 6개 모두 `kind: repo`, label에 `bdb2cde`, 근거 파일 11~50개 | 합격 |
| 외부 그림 | `/figures/biblio/deployment.png` 1장 | 파일 있음, `check:content` 통과 | 합격(내용은 3절 overview 참고) |
| 공통 파일 | 구현 plan A1·A2·A5 | `kit.ts`(`svc`·`store`·`queue`·`ext`·`uv`·`arc`·`go`·`queueTop`·`cellTop`), `registry.ts` 6줄, `CONTENT_GUIDE.md` 6절 표·9절, 스킬 2개, `scripts/fill-lesson-text.mjs`·`check-style.mjs`, `package.json`, `README.md`, `docs/planning.md`, `sources/biblio/manifest.yaml`(`localPath: ../Biblio`) | 합격 |
| 요청 파일 처리 | 모든 항목에 반영/미반영 이유 | impl-B 9+3건, impl-C 3+1건 모두 처리 기록 있음 | 합격 |

### 3. 사실 대조

레슨마다 절의 수치·이름·순서·상태값을 뽑아 Biblio 코드와 맞췄다. 장면의 `body`·`key`·`tiles`는 모든 조작 값 조합으로 펼쳐 대조했다. 아래 표는 확인한 주요 주장과 근거다. "불합격" 행만 고친다.

#### overview (impl-A)

| 절 | 주장 | 근거 | 판정 |
|---|---|---|---|
| 1 | 업로드는 201/202 접수, 피드백 `POST /feedbacks`는 201 | B:`services/core-api/src/services/video_service.py:63-132`, B:`services/core-api/src/api/v1/routers/feedbacks.py:30` | 합격 |
| 1 장면 1단계 | "202로 응답한다. 이어서 PREPROCESS_REQUEST를 PGMQ에 넣는다" | 코드는 발행 뒤 응답한다(B:`video_service.py` `create_video`에서 `_publish_message` 다음 `return`) | **불합격 → R1-A3** |
| 2 | Pipeline Worker 큐 7개, Feedback Loop `APP_ROLE` 6개 | B:`services/pipeline-worker/src/bootstrap.py` `CONSUMER_QUEUE_NAMES`, B:`services/feedback-loop-pipeline/src/bootstrap.py:86-94` | 합격 |
| 3 | PostgreSQL 16 하나, 로컬 DB 이미지 `pgvector/pgvector:pg16` + pgmq, 마이그레이션 0003이 vector 확장 | B:`infra/e2e-db/Dockerfile:1,13`, B:`services/core-api/alembic/versions/0003_pgvector_vector_index_entry.py` | 합격 |
| 3 | GCS 버킷 3개(영상, 피드백 로그, ML 산출물) | B:`infra/terraform/modules/object_storage/main.tf:12,31,39` | 합격 |
| 4 | 프록시 분기 `selectBackendBase`, 워크로드 헤더 `search`/`video_preprocess` | B:`frontend/src/app/api/v1/[...path]/route.ts`, B:`services/search-service/src/infra/embedding/client.py:56`, B:`services/pipeline-worker/src/infra/ai/embedding_client.py:247` | 합격 |
| 5 | `allUsers`는 frontend에만 | B:`infra/terraform/envs/gcp-perf/main.tf:441-446` | 합격 |
| 5 장면 1단계 | "Core API와 Search Service는 Frontend 서비스 계정**만** 부를 수 있다" | 부하 테스트 계정도 두 서비스를 부르고(B:`main.tf` `load_test_invokes_core_api`, `load_test_invokes_search_service`), Feedback Loop 계정도 Search Service를 부른다(`feedback_loop_invokes_search_service`). 본문 HTML은 부하 테스트를 언급하지만 장면은 "만"이라 틀리다 | **불합격 → R1-A1** |
| 5 본문·장면 2단계 | "방화벽은 Cloud Run 서브넷에서 오는 연결만 VM으로 보낸다/허용한다" | PostgreSQL 방화벽은 Cloud Run 서브넷과 임베딩 서브넷을 함께 허용하고(B:`infra/terraform/modules/network/main.tf:111-119`), IAP SSH 대역도 허용한다(`:128-133`, `:157-162`). 임베딩 VM은 Cloud Run 서브넷만 허용(`:142-147`) | **불합격 → R1-A2** |
| 5 | "추정" 상자: `search_embedding_cutover_enabled` 기본값 false면 Search Service가 배치용 VM 주소 사용 | B:`infra/terraform/envs/gcp-perf/variables.tf:387-391`, B:`main.tf:27-29`. 추정 표기 적절 | 합격 |
| 그림 | 배포 배치도 PNG: Cloud Run 서비스·워커, VPC 안 PostgreSQL VM·임베딩 VM 2대, GCS·Gemini·STT | 위 Terraform 근거와 맞는다. 캡션이 "대표 호출만"이라고 밝힌다 | 합격 |
| 문항 | Q1~Q7 정답 | Q3 정답의 이유 문장은 "코드에 적혀 있지 않은 해석"이라고 밝혀 추정 표기 조건은 충족. Q7은 Terraform과 일치 | 합격 |

#### auth (impl-A)

| 절 | 주장 | 근거 | 판정 |
|---|---|---|---|
| 1 | 이메일 `strip().lower()`, argon2id, 더미 해시, 실패 401, 성공 시 `last_login` 저장 | B:`services/core-api/src/services/auth_service.py:17,34,62-67,93-94` | 합격 |
| 1 | JWT HS256, claim 3개, 만료 기본값 7일 | B:`auth_service.py:79-84`, B:`services/core-api/src/core/config.py:25` | 합격 |
| 1 | 인증 쿠키 HttpOnly, CSRF 쿠키 `secrets.token_urlsafe(32)` HttpOnly 아님, 비밀번호 8자 이상, 중복 409 | B:`services/core-api/src/api/v1/routers/auth.py:89-108`, B:`services/core-api/src/schemas/auth_dto.py:8`, B:`auth_service.py:43` | 합격 |
| 2 | Bearer 우선, 쿠키면 CSRF(안전 메서드·로그인/가입 제외), CSRF가 JWT 검증보다 먼저, `compare_digest` | B:`packages/biblio-auth/src/biblio_auth/request_auth.py` `authenticate_request`, `validate_csrf_request`, `_requires_csrf_check` | 합격 |
| 3 | ID 토큰 audience=origin, 만료 60초 전까지 캐시, `X-Serverless-Authorization` | B:`frontend/src/lib/server/gcp-id-token.ts:1-3,25-28,40-50`, B:`route.ts` `buildProxyRequest` | 합격 |
| 3 | Core API→FIP, Feedback Loop→Search Service `/internal`은 `Authorization: Bearer` + ID 토큰 | B:`services/core-api/src/infra/feedback_delivery/http.py:59`, B:`services/feedback-loop-pipeline/src/release/serving_reload.py:48-53,68` | 합격 |
| 3 | 표 마지막 행 "VPC 방화벽이 Cloud Run 서브넷만 허용" | overview와 같은 오류(B:`modules/network/main.tf:111-119`) | **불합격 → R1-A2** |
| 4 | 남의 프로젝트 404, 남의 영상 403, `ROLLBACK_EXCLUDED`·`DELETING` 409 | B:`video_service.py:411-455`, B:`services/core-api/src/services/project_service.py:60-62,85-87` | 합격 |
| 4 | `check_corpus_readiness` 조건(`p.lifecycle_state = 'ACTIVE'`, user·project 조건) | B:`services/search-service/src/infra/db/search_repository.py:232-252` | 합격 |
| 5 | 롤백 전제(STABLE, 전환 시각, 이전 스냅샷) 409, retrigger 501 | B:`services/core-api/src/services/admin_service.py:49-50,64-68`, B:`routers/admin.py:47-70` | 합격 |
| 문항 | Q1~Q7 | 위 근거와 일치 | 합격 |

#### video-ingest (impl-B)

| 절 | 주장 | 근거 | 판정 |
|---|---|---|---|
| 1 | 서명 URL PUT v4, 30분, `x-goog-content-length-range: 0,524288000` | B:`services/core-api/src/infra/storage.py:6-7`, B:`services/core-api/src/infra/gcs_client.py:35-47` | 합격 |
| 1 | 확장자 6종, YouTube 호스트만, YouTube 상한 3600초·500MB | B:`services/core-api/src/schemas/video_dto.py:24,55-61`, B:`services/pipeline-worker/src/config/settings.py:114-118` | 합격 |
| 2 | 소비 루프 기본값 1/1/8/4/1/1/1, 단계 잠금 `pg_advisory_xact_lock`, 발행과 `DISPATCHED`가 한 트랜잭션 | B:`bootstrap.py` `consumer_loop_specs`, B:`services/pipeline-worker/src/infra/db/pipeline_dispatch_unit_of_work.py:110-119`, `TransactionalPGMQPublisher` | 합격 |
| 3 | part 시작 = i×15분 − 5초(첫 part 0), 프레임 첫 시각 `min(duration/2, interval/2)`, FLAC 모노 16kHz | B:`services/pipeline-worker/src/services/normalization_service.py:164-240`, B:`services/pipeline-worker/src/infra/media/ffmpeg_client.py:82-91`. 32분 → part 3개·프레임 32개, 장면 range 10분 → 1개·10개, 60분 → 4개·60개 계산 일치 | 합격 |
| 4 | STT `ko-KR`, 단어 오프셋, 결과 경로 `transcription-parts/part-000.json`, 공정 배정 정렬 | B:`services/pipeline-worker/src/infra/ai/stt_batch_callable.py:224-227`, B:`services/pipeline-worker/src/services/transcription_artifact.py:129-133`, B:`pipeline_dispatch_unit_of_work.py:256-261` | 합격 |
| 5 | 이어진 part 조건(다음 part 행 존재 또는 정규화 완료+마지막), 프레임 선택 규칙, `WAITING_FRAME`→마지막 flush에서만 `READY` | B:`services/pipeline-worker/src/infra/db/transcript_assembly.py:184-188,203-222,337-409` | 합격 |
| 5 | "문서와 다름" #13(보강은 마지막 flush 뒤 시작) | 위 근거. 조립기는 배정기를 부르지 않는다(`transcript_assembly.py`에 `scheduler` 참조 없음) | 합격 |
| 6 | Gemini는 이미지당 한 번(캐시), 응답 해석 실패만 빈 보강, 재시도 소진 시 예외 | B:`services/pipeline-worker/src/infra/ai/gemini_vision_adapter.py:4,63,81-91,153-171`, B:`services/pipeline-worker/src/services/enrichment_service.py:188-213` | 합격 |
| 6 | 같은 `(index_name, chunk_id)` 벡터는 새로 넣지 않음, `READY` 조건 | B:`services/pipeline-worker/src/infra/db/embedding_repository.py:225-242,382-412,415-475` | 합격 |
| 문항 | Q1~Q8 | 위 근거와 일치 | 합격 |

#### pipeline-recovery (impl-B)

| 절 | 주장 | 근거 | 판정 |
|---|---|---|---|
| 1 | 작업 상태 6개, run 상태 5개, `WAITING_FRAME`·`WAITING_ENRICHMENT` | B:`services/pipeline-worker/src/infra/db/pipeline_work_records.py:7-26`, B:`services/pipeline-worker/src/infra/db/models.py:101,284,288` | 합격 |
| 2 | 가시성 타임아웃 6종 기본값, `read_ct < 3`이면 재배달 | B:`settings.py:26-72`, B:`services/pipeline-worker/src/services/transcription_service.py:189-210`, `enrichment_service.py:240-259` | 합격 |
| 2 | 어댑터 재시도: STT는 재시도 가능 오류만, Vision은 모든 오류, 임베딩은 `UNAVAILABLE`만 | B:`google_stt_adapter.py:120-148`, B:`vision_adapter.py` `extract_with_fallback`, B:`embedding_client.py:148-157,253-257` | 합격 |
| 2 | `NORMALIZE_VIDEO`에 상한·실패 기록 경로 없음 | codebase-memory `trace_path`(`NormalizationService.execute`, both): 호출 대상에 실패 기록 함수 없음. `set_failed` 호출은 B:`services/pipeline-worker/src/usecases/start_pipeline.py:65` 한 곳(grep). 본문은 사실, 결과(`PROCESSING`에 머묾)는 "추정" 상자 | 합격 |
| 2 | 위 사실이 `system-design.md` 3.4 1번("실패 시 FAILED 기록")과 다르다는 표기 | 계획서 7절 #16(1차 검수에서 추가). 레슨에 "문서와 다름" 상자 없음 | **불합격 → R1-B1** |
| 3 | 복구 스캔은 `DISPATCHED`만, `RUNNING`은 재배달로, 판정 이유 6가지, `claim_processing` 호출처 없음 | B:`pipeline_work_repository.py:211-300`, B:`services/pipeline-worker/src/infra/db/stage_message_guard.py:22,36-346`. codebase-memory `trace_path(claim_processing, inbound)` → callers 0, grep도 정의(B:`video_repository.py:180`)뿐 | 합격 |
| 4 | 실패 시 작업·run(비활성)·영상 `FAILED` + 같은 단계 배정, 사용자 재시도는 새 run | B:`services/pipeline-worker/src/infra/db/transcription_repository.py:231-247`, B:`pipeline_work_repository.py:83-127`, B:`video_service.py:309-347` | 합격 |
| 5 | 삭제: 대기 작업 취소 → `RUNNING` 있으면 `DeletionDeferred` → run 정리 → GCS → DB | B:`services/pipeline-worker/src/usecases/delete_video.py:36-95`. 프로젝트 삭제는 영상도 `DELETING`(B:`project_service.py:91`) | 합격 |
| 5 | "문서와 다름" #14(GCS 먼저) | 위 근거 | 합격 |
| 문항 | Q1~Q7 | 위 근거와 일치 | 합격 |

참고: B:`delete_video.py:54`는 `has_fresh_processing_claim`으로도 삭제를 미룬다. `claim_processing`을 부르는 곳이 없어 이 조건은 실제로 걸리지 않는 것으로 보인다(추정). 레슨이 이 줄을 다루지 않아 불합격 사유는 아니다.

#### search-rag (impl-C)

| 절 | 주장 | 근거 | 판정 |
|---|---|---|---|
| 1 | 오류 코드 401·403·400·409 2종, 질의 2~1,000자 | B:`services/search-service/src/middlewares/error_handler.py:28-53`, B:`services/search-service/src/schemas/search_dto.py:11` | 합격 |
| 2 | 대상 시작 시 적재, 재로드 시 행 없으면 503·기존 대상 유지 | B:`services/search-service/src/services/serving_targets.py:28-44` | 합격 |
| 2 | 입장 제어 기본값 32/4, 5초/20초, 슬롯 1, search 우선 | B:`services/managed-embedding-endpoint/src/core/settings.py:40-62`, B:`.../core/admission_control.py:99-117` | 합격 |
| 3 | FTS `simple`·`plainto_tsquery`·`COALESCE(enriched_text, text)`, ANN `<=>`, 각 20개, 대상별 결과 이어 붙이기 | B:`search_repository.py:265-360`, B:`services/search-service/src/services/search_orchestrator.py:268-285` | 합격 |
| 3 | 근사 인덱스 없음(정확 탐색) | B:`docs/ADR/ADR-012-embedding-model-rollback-snapshot-strategy.md:75` | 합격 |
| 4 | RRF 식, k=60, 상위 5, 예시 점수 A 0.0323·D 0.0278·C 0.0164·B 0.0161, k=1·100 장면 타일 | B:`services/search-service/src/services/rrf.py`, B:`search_orchestrator.py:305-311`. k=1(0.75/0.5/0.3333/0.1538), k=100(0.0196/0.0179/0.0099/0.0098) 재계산 일치. 동점 순서는 삽입 순서(안정 정렬)로 k=10에서 D가 C보다 앞 | 합격 |
| 5 | 서빙 게이트 조건 7개, 빈 결과는 대화 기록만 저장 | B:`search_repository.py:382-425`, B:`search_orchestrator.py:514-527` | 합격 |
| 6 | LLM 재시도(시간 초과·429·503, 200ms), 배포값 `gemini-2.5-flash`·60초·2048 | B:`services/search-service/src/infra/llm/gemini_adapter.py:5,48,143-156`, B:`infra/terraform/envs/gcp-perf/main.tf:346-348` | 합격 |
| 6 | 스냅샷·대화 기록 저장 실패는 경고 로그만 | B:`search_orchestrator.py:441-465,488-512` | 합격 |
| 문항 | Q1~Q7 | 위 근거와 일치 | 합격 |

#### feedback-loop (impl-C)

| 절 | 주장 | 근거 | 판정 |
|---|---|---|---|
| 1 | 전달 기본값 2초·3회·0초, 5xx·네트워크만 재시도 | B:`services/core-api/src/core/config.py:49-63`, B:`services/core-api/src/infra/feedback_delivery/http.py:78` | 합격 |
| 1 | Vector 필수 필드 14개, schema_version 1, 100개/10초, 디스크 버퍼 512MB `when_full: block` | B:`services/feedback-ingestion-pipeline/config/common/transforms.yaml:28-43`, B:`.../production/sinks_gcs.yaml:11-23` | 합격 |
| 2 | confidence 0.8/0.4/0.2, 무작위 negative `min(3, max(1, ceil(n×0.5)))`, 프로젝트당 10개 | B:`services/feedback-loop-pipeline/src/dataset/materializer.py:237,252,304,314`, B:`.../dataset/batch.py:15` | 합격 |
| 2 | "문서와 다름" #15(30일 창은 매니페스트에만) | B:`bootstrap.py:133`, B:`dataset/raw_log.py:18-31` | 합격 |
| 3 | 슬롯 규칙(같은 데이터셋 재사용, RUNNING 없으면 즉시, 있으면 PENDING + 기존 PENDING `SUPERSEDED`) | B:`services/feedback-loop-pipeline/src/run_control/db_slots.py:58-100` | 합격 |
| 3 | 단어 가중치 1에서 +1/−0.25, 최솟값 0.1, PASS는 세 지표 모두 이상 | B:`training/runner.py:198-201`, B:`evaluation/evaluator.py:111,180-189` | 합격 |
| 3 | "추정": PENDING run을 나중에 실행하는 코드 없음 | codebase-memory `search_code`(`status = "RUNNING"`, feedback-loop src): RUNNING 기록은 B:`db_slots.py:76`, B:`run_control/slots.py:35`, B:`infra/db/stores.py:313`(`create_running_run`, 호출처 0)뿐. PENDING→RUNNING 전이 없음. 코드 범위에서는 사실로 확인됨 | 합격(아래 권고 1) |
| 4 | 실패 횟수는 재로드 실패·준비 목록 누락만 셈, 5회 `DEPLOYMENT_BLOCKED`, 후보 인덱스 `candidate-index-{버전}` | B:`release/candidate_deployment.py:75-141`, B:`release/transition.py:67` | 합격 |
| 4 | "추정": `DEPLOYMENT_BLOCKED` 뒤 `STABLE` 복귀 코드 없음 | codebase-memory `search_code`(`release_status = "STABLE"`): B:`infra/db/stores.py:209`(cutover), `:260`(롤백 복원), B:`release/transition.py:365`(cutover)뿐 | 합격(권고 1) |
| 4 장면 | 토글 "5번째도 준비 안 됨"에서 3·4단계가 "전환", "run은 DEPLOY_COMPLETED"를 그대로 보여 줌 | `src/scenes/biblio/feedback-loop.ts:330-349`는 `reload` 값과 관계없이 같은 단계를 만든다. 2단계에서 `DEPLOYMENT_BLOCKED`라고 한 뒤 3·4단계가 성공을 말해 서로 어긋난다 | **불합격 → R1-C1** |
| 5 | 롤백 판단 표, 스냅샷 전이(문제 → `ROLLED_BACK`, 대상 → `ACTIVE`, 최근 `SUPERSEDED` → `PREVIOUS_STABLE`), previous 비움 | B:`release/rollback.py:92-160`, B:`infra/db/snapshot_registry.py:55-73`, B:`infra/db/stores.py:238-264` | 합격 |
| 5 | "추정": 멈춘 롤백의 자동 재요청 경로 없음 | codebase-memory `search_code(ROLLBACK_REQUEST)`: 발행처는 B:`services/core-api/src/services/admin_service.py:52`(`trigger_rollback`)뿐이고 `STABLE`이 아니면 409(`:65-66`). rollback-worker 처리기는 `blocked_*` 결과를 예외 없이 돌려주므로 메시지가 확인 처리된다(B:`bootstrap.py:244-270`, B:`runtime/consumer.py:40`). 재배달도 없다 | 합격(권고 1) |
| 5 장면 | 토글 "다름 (그 사이 전환됨)"에서 3·4단계가 "롤백 준비", "복원"을 그대로 보여 줌 | `feedback-loop.ts:414-435`가 `match` 값과 관계없이 같은 단계. 2단계 `stale_request(변경 없음)`과 어긋난다 | **불합격 → R1-C1** |
| 6 | 묶음 8개, 가시성 타임아웃 30초, 배달 횟수 미집계, legacy 스캔 60초 | B:`config/settings.py:79,84`, B:`runtime/queue.py:57`, B:`runtime/consumer.py` | 합격 |
| 문항 | Q1~Q8 | 위 근거와 일치 | 합격 |

### 4. 설명 작성 지침

| 항목 | 결과 | 판정 |
|---|---|---|
| 80자 초과 문장 5% 이하 | 6개 레슨 모두 0% (`check:style`) | 합격 |
| ELI5 위치 | 33절 모두 첫 문단 1~2문장에만 쉬운 도입이 있다(전 절 확인) | 합격 |
| 비유 뒤 실제 이름 연결 | 비유가 있는 절(overview 1·3, auth 1, search-rag 5)은 다음 문장이 "Biblio에서는 …"으로 컴포넌트에 연결 | 합격 |
| 능동형 | 표본 절마다 주어가 컴포넌트다. 피동 표현이 일부 남음(예: video-ingest 5절 "WAITING_FRAME으로 저장된다") | 합격(권고 2) |
| 절차 번호 목록 | 절차는 `ol.steps` | 합격 |
| glossary 표기 | `check:content` 피할 표기 경고 0 | 합격 |
| 사실·추정·문서와 다름 표기 | 추정 상자 13개(overview 1, auth 4, video-ingest 3, pipeline-recovery 2, feedback-loop 3), 문서와 다름 상자 18개(overview 1, auth 1, video-ingest 5, pipeline-recovery 8, feedback-loop 3). 계획서 7절 #1~#15 중 레슨이 다루는 항목은 모두 표기. #16만 누락(R1-B1) | R1-B1 외 합격 |
| 근거 파일 칩 | 33절 모두 `div.side` 칩 | 합격 |

### 5. 이해 점검 문항

| 레슨 | 문항 수 | 절마다 1개 이상 | "실패하면?" | "왜" | 정답 근거 파일 | 판정 |
|---|---|---|---|---|---|---|
| overview | 7 | 예 | Q6 | Q3·Q4 | 전 문항 | 합격 |
| auth | 7 | 예 | Q3·Q7 | Q4·Q6 | 전 문항 | 합격 |
| video-ingest | 8 | 예 | Q7 | Q4·Q6 | 전 문항 | 합격 |
| pipeline-recovery | 7 | 예 | Q2·Q3 | Q5 | 전 문항 | 합격 |
| search-rag | 7 | 예 | Q1·Q2·Q6 | Q5 | 전 문항 | 합격 |
| feedback-loop | 8 | 예 | Q2·Q6 | Q4 | 전 문항 | 합격 |

### 6. 불합격 항목과 수정 지시

| ID | 담당 | 파일:줄 | 문제 | 수정 지시 |
|---|---|---|---|---|
| R1-C1 | impl-C | `src/scenes/biblio/feedback-loop.ts:291-349`(4절), `:375-436`(5절) | 실패 토글(`reload: "ng"`, `match: "stale"`)에서도 3·4단계가 성공 흐름(전환·`DEPLOY_COMPLETED`, 롤백 준비·복원)을 보여 준다. 2단계 서술과 어긋난다 | `ng`·`stale`일 때는 2단계에서 끝내거나(단계 배열을 줄임), 3·4단계를 실제 결과로 바꾼다. 4절 `ng`: 3단계 "멈춤 — release는 `CANDIDATE_REINDEXING`에 남고 검색은 active·previous로 계속"(본문 추정 상자와 같은 내용, 추정 표기 유지). 5절 `stale`: 3단계 "변경 없음 — 메시지 확인 처리, 프로젝트·릴리스 그대로". `focus`·`changed`·`tiles`도 같이 맞춘다. 수정 뒤 `check:content`, 잠금 안 `build`·`check:scenes -- biblio/feedback-loop` |
| R1-A1 | impl-A | `src/scenes/biblio/overview.ts:281` | "Core API와 Search Service는 Frontend 서비스 계정만 부를 수 있다"가 Terraform과 다르다(부하 테스트 계정, Feedback Loop 계정도 invoker. B:`infra/terraform/envs/gcp-perf/main.tf:449-500`) | "만"을 빼고 "사용자 요청 경로에서는 Frontend 서비스 계정이 부른다" 식으로 고친다. 필요하면 "Search Service는 Feedback Loop 계정도 부를 수 있다(재로드)"를 더한다 |
| R1-A2 | impl-A | `src/scenes/biblio/overview.ts:289`, `content/biblio/lessons/overview.json:74`(5절 HTML 방화벽 문장), `content/biblio/lessons/auth.json:57`(3절 표 마지막 행) | "방화벽은 Cloud Run 서브넷에서 오는 연결만 허용"이 틀리다. PostgreSQL은 임베딩 서브넷도 허용하고(임베딩 VM이 `model_release`를 읽음), 두 VM 모두 IAP SSH 대역을 허용한다(B:`infra/terraform/modules/network/main.tf:111-162`) | "PostgreSQL VM은 Cloud Run·임베딩 서브넷, 임베딩 VM은 Cloud Run 서브넷에서 오는 연결을 받는다(관리용 IAP SSH 제외)"로 고친다. auth 표는 "VPC 내부 주소 + 방화벽(서브넷 단위)"로 줄여도 된다. 수정 뒤 `fill:text` 다시 실행 |
| R1-A3 | impl-A | `src/scenes/biblio/overview.ts:21` | "202로 응답한다. 이어서 PREPROCESS_REQUEST를 넣는다"는 순서가 반대다. 코드는 발행한 뒤 응답한다(B:`video_service.py` `create_video`, `complete_video`) | "Core API가 영상 행을 저장하고 PREPROCESS_REQUEST를 PGMQ에 넣은 뒤 접수 응답을 돌려준다"로 고친다(본문 1절 순서와 같게) |
| R1-B1 | impl-B | `content/biblio/lessons/pipeline-recovery.json:68`(2절 "상한이 없는 큐") | 계획서 7절 #16(1차 검수에서 추가)을 "문서와 다름"으로 표기하지 않았다 | 2절 추정 상자 앞에 `box check`: "system-design.md 3.4 1번은 처리 실패 시 실패 단계·코드를 기록하고 FAILED로 바꾼다고 적는다. NORMALIZE_VIDEO에는 실패 기록 경로가 없다." 를 더하고 `fill:text` 다시 실행 |

### 7. 권고 (불합격 아님)

1. feedback-loop 3·4·5절의 추정 상자 3개(PENDING run 미실행, `DEPLOYMENT_BLOCKED` 뒤 `STABLE` 미복귀, 멈춘 롤백 자동 재요청 없음)는 이번 검수에서 저장소 전체 검색으로 코드 경로가 없음을 확인했다. "찾지 못했다"를 "이 커밋에는 그런 코드가 없다"로 바꾸고 `box check`나 본문 사실로 옮겨도 된다. 운영 결과(예: 검색이 계속된다)만 추정으로 남긴다. 담당 impl-C, R1-C1과 함께 처리 가능.
2. video-ingest 5절 등 일부 피동 문장("저장된다")을 능동형으로 바꾸면 9.2절에 더 맞다. 담당 impl-B.

### 8. 계획서 반영

- 계획서 7절에 #14(삭제 순서), #15(데이터셋 30일 창), #16(`NORMALIZE_VIDEO` 실패 기록 없음)을 더했다. #12·#13의 [추정]은 구현 중 확인 결과로 [사실]로 바꿨다.
- 계획서 2.3의 부정확한 서술(데이터셋 기간, `DEPLOYMENT_BLOCKED` 횟수, 멈춘 롤백 이어 하기)과 3.3 pipeline-recovery 5절 제목(삭제 순서)을 코드 기준으로 고쳤다.

---

## 2차 검수

- 검수자: 계획 에이전트 2호 (1차 불합격 5건 수정 담당 에이전트와 별도)
- 기준 커밋: Biblio `bdb2cde`, visual-notes `feat/biblio-track` 브랜치
- 대조 방법: 파일 직접 읽기(`overview.ts`, `feedback-loop.ts`, `pipeline-recovery.json`, `overview.json`, `auth.json`), codebase-memory MCP 보조. 모든 판정은 파일 줄로 근거를 적었다.

### 결론

**전체 합격.** 1차 불합격 5건 모두 수정 확인. 신규 문제 없음. 남은 불합격 항목 0건.

### 1. 1차 불합격 5건 재판정

| ID | 담당 | 수정 근거 (파일:줄) | 판정 |
|---|---|---|---|
| R1-A1 | impl-A | `overview.ts:281` — "사용자 요청 경로에서는 Frontend 서비스 계정이 Core API와 Search Service를 부른다"로 수정("만" 없음). 타일 "frontend만"은 `allUsers` 공개 invoker 한정 서술로 맞음. `overview.json:74` 본문 `<li>Core API와 Search Service는 Frontend 서비스 계정이 부를 수 있다.</li>` + 부하 테스트 계정 언급 추가 | **합격** |
| R1-A2 | impl-A | `overview.ts:289` — "PostgreSQL VM은 Cloud Run·임베딩 서브넷의 연결을 받는다. 임베딩 VM은 Cloud Run 서브넷의 연결을 받는다." 로 수정. `overview.json:74` `<ol>` 6·7·8번 항목에 서브넷 구분과 IAP SSH 각각 기술. `auth.json:57` 표 마지막 행 "VPC 내부 주소와 서브넷 단위 방화벽으로 제한"으로 수정("Cloud Run 서브넷만" 삭제). B:`infra/terraform/modules/network/main.tf:111-162`와 일치 | **합격** |
| R1-A3 | impl-A | `overview.ts:21` — "Core API가 영상 행을 저장하고 PREPROCESS_REQUEST 메시지를 PGMQ에 넣는다. 그 뒤 202로 접수 응답을 돌려준다."로 수정. 발행 → 응답 순서. `overview.json:38` `<ol>` 3번 "Core API가 PREPROCESS_REQUEST 메시지를 PGMQ에 넣는다", 4번 "Core API가 접수 응답을 돌려준다"로 같은 순서 명시 | **합격** |
| R1-B1 | impl-B | `pipeline-recovery.json` 2절 "상한이 없는 큐" 단락 뒤 `<div class="box check"><span class="label">문서와 다름</span>system-design.md 3.4 1번은 처리 실패 시 실패 단계·실패 코드·추적 ID를 영상 레코드에 기록하고 FAILED로 바꾼다고 적는다. NORMALIZE_VIDEO에는 실패 기록 경로가 없다. …`가 삽입됨. 계획서 7절 #16을 "문서와 다름"으로 표기하지 않았던 문제 해결 | **합격** |
| R1-C1 | impl-C | `feedback-loop.ts:330-352` — 4절 `!ok` 분기가 `[...head, {title: "멈춤", body: "배포가 여기서 멈춘다. …"}]`만 돌려줌. 성공 단계("전환", "DEPLOY_COMPLETED") 없음. `feedback-loop.ts:442-463` — 5절 `!same` 분기가 `[...head, {title: "변경 없음", body: "rollback-worker는 프로젝트와 릴리스를 그대로 둔다. …"}]`만 돌려줌. 오래된 롤백 요청이 아무것도 바꾸지 않는 흐름과 일치 | **합격** |

### 2. 신규 문제 확인

수정 과정에서 도입된 모순·장면 겹침을 확인했다.

| 확인 항목 | 결과 |
|---|---|
| R1-A1 수정 — 타일 "frontend만"이 "Core API와 Search Service는 Frontend 서비스 계정이 부를 수 있다" 본문과 모순되는지 | 아님. 타일 label은 "공개 invoker"이고 value는 "frontend만"으로 `allUsers` 호출 권한 한정을 가리킨다. 본문은 Frontend 서비스 계정 외 호출자도 있다는 내용을 추가로 설명한다. 두 서술이 다른 계층(공개 인터넷 invoker vs IAM invoker)을 가리키므로 모순 아님 |
| R1-A2 수정 — `overview.ts:289`와 `overview.json:74` 방화벽 서술이 `auth.json:57` 표와 일치하는지 | 일치. `overview.ts`·`overview.json`는 서브넷 구분을 상세히 적고 `auth.json`은 "서브넷 단위 방화벽"으로 요약. 충돌 없음 |
| R1-A3 수정 — `overview.ts:21` 단계 body와 `overview.json:38` 본문 순서가 같은지 | 같음. 둘 다 발행 먼저, 응답 나중 |
| R1-C1 수정 — 4절 `!ok` 분기의 3단계 "멈춤" `tiles`가 본문 추정 상자와 일치하는지 | 일치. `tiles`의 `release_status (추정): CANDIDATE_REINDEXING`이 `body`의 "(추정)" 표기와 맞음. `feedback-loop.ts:343-350` |
| R1-C1 수정 — 5절 `!same` 분기의 3단계 "변경 없음" `tiles`가 2단계 `stale_request` 서술과 일치하는지 | 일치. 2단계에서 `stale_request`를 명시하고 3단계가 `release_status: STABLE (변경 없음)`, `큐 메시지: 확인 처리됨`을 보여 줌. `feedback-loop.ts:457-461` |

### 3. 참고 사항 판정

**(가) feedback-loop 5절 1단계 큐 이름표와 운영자 이름표 겹침**

`feedback-loop.ts`를 직접 확인했다. 운영자 `S5.admin` 좌표는 `[-3.0, 6.6]`, 큐 `Q5_AT`는 `[2.6, 4.6, 0]`이다. X 차이 5.6 단위, Y 차이 2.0 단위로 충분히 멀다. `check:scenes`도 `issues: []`로 통과했다. 1280px에서 겹침 없음 판정. 390px 모바일 확인은 렌더러 실행 환경이 없어 직접 보지 못했으나 `check:scenes` 도구가 1280px만 보는 것은 기존 제약이다. **불합격 아님.**

**(나) check:scenes 실행 뒤 vite preview 고아 프로세스**

`check:scenes -- biblio/feedback-loop`를 실행 전후로 `pgrep -c 'vite preview'`를 확인했다. 실행 전 0, 실행 후 0. 현재 세션에서 고아 프로세스가 생기지 않는다. 실행 중 PID 592371이 보였으나 `ps` 확인 결과 이전 에이전트 세션(PPID 573320, elapsed 19분)의 잔존 프로세스였다. 이 세션의 `check:scenes` 실행으로 생긴 것이 아님. impl-B가 보고한 문제는 A5(verify-scenes.mjs 수정)에서 이미 고쳐졌고(`detached` + 프로세스 그룹 종료), 현재는 재현되지 않는다. **해결됨.**

### 4. 자동 검사 (2차 검수자 직접 실행)

| 명령 | 결과 | 판정 |
|---|---|---|
| `npm run check:content` | 레슨 22개 · 실패 0 · 경고 0 | 합격 |
| `flock … npm run sync:index && npm run build` | 성공 (청크 크기 경고 1건은 기존과 같음) | 합격 |
| `flock … npm run check:scenes -- biblio/overview biblio/auth biblio/video-ingest biblio/search-rag biblio/feedback-loop biblio/pipeline-recovery` | 6개 레슨 `issues: []`, 종료 코드 0 | 합격 |
| `for f in content/biblio/lessons/*.json; do npm run -s check:style -- "$f" \| tail -1; done` | 6개 모두 80자 초과 0% (문장 152~313개) | 합격 |
| `pgrep -c 'vite preview'` (check:scenes 직후) | 0 | 합격 |
