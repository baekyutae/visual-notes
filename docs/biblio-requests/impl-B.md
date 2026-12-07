# impl-B 요청 (video-ingest, pipeline-recovery)

## 용어

- term: 복구 스캔 / avoid: [복구스캔, 리커버리 스캔] / 쓰인 곳: pipeline-recovery#1, #3, video-ingest#6
- term: 배정기 / avoid: [디스패처, 스케줄러] / 쓰인 곳: video-ingest#2~#6, pipeline-recovery#1~#4 (`PipelineWorkScheduler`를 가리킴)
- term: 메시지 판정기 / avoid: [메세지 판정기, 판정 가드] / 쓰인 곳: pipeline-recovery#1, #3, #5 (`stage_message_guard.py`)
- term: 확인 처리 / avoid: [ack 처리, 애크] / 쓰인 곳: pipeline-recovery#2~#5 (`pgmq.archive`)
- term: 배달 횟수 / avoid: [딜리버리 횟수] / 쓰인 곳: pipeline-recovery#2 (`read_ct`)

## 부품

- 요청: 화면 기준 좌표 함수 `P(u, v)` (u 오른쪽, v 앞쪽 → 월드 좌표) / 이유: 노드를 화면 행·열로 배치하기 쉽다 / 지금은 두 장면 파일 안 지역 함수로 대신함
- 요청: 두 점 사이를 가운데에서 들어 올린 경로 `go(a, b, lift)`, 블록 사이 경로 `arc(a, b, lift)` / 이유: 손으로 적은 경유점이 다른 노드를 가로지르는 일이 잦았다 / 지금은 지역 함수로 대신함
- 요청: 선반 칸 윗면 좌표 `cellTop(at, i, cell)` / 이유: 큐 칸으로 가는 흐름 끝점 / 지금은 지역 함수로 대신함

## 공통 코드 문제

- 증상: `scripts/verify-scenes.mjs`가 `npx vite preview`를 띄운 뒤 `server.kill()`로 `npx`만 종료한다. 자식 `vite preview`가 남아 실행할 때마다 프로세스가 쌓인다. / 재현: `npm run check:scenes -- biblio/video-ingest` 뒤 `pgrep -fa "vite preview"` / 막힘 여부: 막지 않음. 제안: `spawn(..., { detached: true })` + `process.kill(-server.pid)`
- 증상: 같은 스크립트가 미리보기 서버 대기 10초(`waitFor` 50회 × 200ms) 안에 응답을 못 받아 `Timeout waiting for http://127.0.0.1:42xx/`로 실패하는 일이 3회 있었다. 같은 명령을 다시 돌리면 통과했다. / 재현: 다른 에이전트가 동시에 작업할 때 `npm run check:scenes -- biblio/video-ingest` 반복 / 막힘 여부: 막지 않음(재시도로 통과)
- 증상: 같은 스크립트가 절 이동 뒤 500ms만 기다려, 이전 절 이름표가 남은 상태를 겹침으로 보고한 일이 1회 있었다(video-ingest 2절 1단계에 1절 이름표 "POST /videos"가 섞임, 2절에 없는 조작 장치 1개로 집계). 다시 돌리면 통과했다. / 막힘 여부: 막지 않음

## 결정

| # | 쟁점 | 계획서·구현 plan | 선택 | 이유 |
|---|---|---|---|---|
| 1 | 삭제 순서 | 계획서 3.3 pipeline-recovery 5절 "DB 먼저·저장소 나중" | 코드대로 "GCS 먼저, DB 나중"으로 쓰고 `system-design.md` 2.5·3.5와의 차이를 "문서와 다름"으로 표기 | `pipeline-worker/src/usecases/delete_video.py`의 `execute`가 `delete_objects` → `delete_videos_artifacts` → `hard_delete_videos` 순서다. 계획서 7절 목록에 없는 불일치다 |
| 2 | 불일치 #13 표기 | "코드 확인 뒤 사실이면 문서와 다름, 아니면 추정" | "문서와 다름"(사실)으로 표기 | 청크 `enrichment_status`를 `READY`로 만드는 곳은 `transcript_assembly.py`의 마지막 flush(`_write_chunks`의 `final_flush` 조건, `_promote_waiting_chunks`)와 복구 스캔(DISPATCHED→READY)뿐이다. 다른 승격 경로가 없다 |
| 3 | `NORMALIZE_VIDEO` 배달 상한 | "코드로 확인, 안 되면 추정" | 상한·실패 기록 경로가 없다는 것은 사실로, 그 결과 영상이 `PROCESSING`에 머문다는 것은 "추정"으로 표기 | `bootstrap.py`의 `normalize_video`는 결과를 돌려주지 않고, `NormalizationService`에 `max_delivery_attempts`·`_handle_failure`가 없다. 정규화를 `FAILED`로 쓰는 코드도 없다. 운영 기록은 보지 않았다 |
| 4 | 복구 스캔 대상 | 계획서 2.1 "워커가 죽어 DISPATCHED가 멈춤 → 복구 스캔" | `DISPATCHED`만 복구 스캔 대상이고, 멈춘 `RUNNING`은 PGMQ 재배달로 되살아난다고 나눠 씀 | `recover_stale_dispatched_work`의 조건이 `DISPATCHED`뿐이고, 판정기 `EXECUTABLE_STATUSES`가 `RUNNING`도 허용한다 |
| 5 | 사용자 재시도의 산출물 재사용 | 계획서 2.1 "[추정: 재사용 안 함]" | 사실로 표기 | 산출물 경로에 run id가 들어가고(`plan_normalization_parts`, `transcription_result_path`), 실패 시 run이 비활성(`is_active=False`)이 되어 재시도는 새 run을 만든다 |
| 6 | `failure_code` 값 | 계획서 2.1에 단계 실패 코드 언급 없음 | 단계 실패의 `failure_code`는 어댑터 오류 코드(예: `TIMEOUT`) 또는 예외 클래스 이름이라고 쓰고, `system-design.md` 2.5 코드 표와의 차이를 불일치 #3 상자에 함께 적음 | `transcription_service.py` 등 `_handle_failure`가 `error.code` 또는 `type(error).__name__`을 쓴다. `classify_pipeline_failure`는 `start_pipeline.py`(다운로드)에서만 쓴다 |
| 7 | 처리권 함수 | 계획서 불일치 #4 | `claim_processing`은 남아 있지만 호출하는 곳이 없다는 사실을 #4 상자에 더함 | `pipeline-worker/src` 안 호출처 검색 결과 0건 |
| 8 | 조작 장치 수 | B1 1개 이상 | B1에 3개(1절 입력 방식 토글, 3절 영상 길이 range, 5절 먼저 끝난 part 토글), B2에 2개(2절 range+토글, 5절 RUNNING 작업 토글) | 3절 range는 `plan_normalization_parts`·`plan_frame_candidates` 규칙을 그대로 계산해 part 수와 프레임 수를 보여 준다 |
| 9 | 두 레슨 사이 링크 | B2 완성 뒤 추가 | video-ingest 4절 → `#/biblio/pipeline-recovery/2`, pipeline-recovery 1절 → `#/biblio/video-ingest` | 같은 에이전트의 두 레슨이 모두 생긴 뒤 넣었다(구현 plan 3절 5번) |

## impl-A 처리 결과 (A5)

| 항목 | 처리 |
|---|---|
| 용어 `복구 스캔` | 반영. `content/glossary.yaml` `terms` |
| 용어 `배정기` | 반영. 단 `avoid`에는 `디스패처`만 넣었다. 미반영: `스케줄러` — Feedback Loop Pipeline의 `scheduler` 역할을 가리킬 때 정상 표기라 오경고가 난다 |
| 용어 `메시지 판정기` | 반영 |
| 용어 `확인 처리` | 반영 |
| 용어 `배달 횟수` | 반영 |
| 부품 `P(u, v)` | 반영. 이름은 `uv(u, v)`로 했다(같은 계산식). `kit.ts`의 다른 export와 겹치지 않는 이름이 필요했다. B 장면 파일은 지역 함수를 그대로 쓴다 |
| 부품 `go(a, b, lift)`, `arc(a, b, lift)` | 반영. `arc`는 블록과 선반(`Shelf`)을 모두 받는다 |
| 부품 `cellTop(at, i, cell)` | 반영. 서명은 `cellTop(shelf, i, lift)`로 했다. 선반의 `at`·`cell`·`dir`·높이를 함께 읽어 좌표가 어긋나지 않게 했다. 큐 윗면 가운데용 `queueTop(shelf)`도 더했다 |
| 공통 코드: `vite preview` 잔존 | 반영. `verify-scenes.mjs`가 서버와 Chromium을 `detached`로 띄우고 끝날 때 프로세스 그룹째 종료한다. 남아 있던 고아 프로세스는 정리했다 |
| 공통 코드: 미리보기 서버 10초 타임아웃 | 반영. 대기 상한을 60초(300회 × 200ms)로 늘렸다 |
| 공통 코드: 절 이동 뒤 500ms 읽기 | 반영. 고정 대기 대신 장면 글자·이름표 위치가 연속 세 번 같아질 때까지 기다린다(`settle`, 최대 5초) |
| 결정 #1~#9 | 확인함. `docs/biblio-plan.md` 결정 기록 #15에 요약하고 이 표를 가리켰다. 레슨 파일은 고치지 않았다 |
