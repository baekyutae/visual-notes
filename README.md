# visual-notes

학습한 개념을 텍스트, 시각화 및 인터랙티브 요소를 활용해 정리하는 페이지.

공부한 내용을 2.5D 장면과 기술 문서 수준의 설명으로 함께 보여 준다. 왼쪽 문서를 읽어 내려가면 오른쪽 장면이 지금 읽는 절로 바뀐다. 첫 트랙은 null null network 강의 노트(1~17강, 레슨 16개)이고, 13강 「TCP 세션과 상태」는 절마다 장면을 따로 만들었다. 두 번째 트랙 「Biblio 시스템 구조」는 영상 검색 RAG 서비스 Biblio 저장소(커밋 `bdb2cde`)를 읽고 동작 원리와 데이터 흐름을 레슨 6개로 정리했다. 모든 절에 장면이 있다.

## 실행

```bash
npm install
npm run dev            # http://localhost:5173
npm run build          # 검사 → 타입 검사 → dist/
```

## 구조

| 경로 | 내용 |
|---|---|
| `content/net/lessons.yaml` | 레슨 목록 (강 → 레슨, 장 구분) |
| `content/net/lessons/*.json` | 수집 스크립트가 만든 레슨 본문 |
| `content/biblio/track.yaml` | Biblio 트랙 정보와 레슨 순서 |
| `content/biblio/lessons/*.json` | Biblio 레슨 본문 (손으로 작성, `npm run fill:text`로 검색 글자 채움) |
| `content/glossary.yaml` | 개념 ID와 용어 표기 |
| `src/scenes/` | 2.5D 장면 (`kit.ts` 부품, `Stage.tsx` 렌더러, `net/`·`biblio/` 레슨별 장면) |
| `sources/biblio/manifest.yaml` | Biblio 근거 커밋과 레슨별 근거 파일 목록 |
| `src/components/` | 화면 (목차, 레슨, 장면 패널, 검색) |
| `scripts/ingest-notes.mjs` | 노트 HTML → 레슨 JSON |
| `scripts/check-content.mjs` | 콘텐츠 자동 검사 |
| `scripts/fill-lesson-text.mjs`, `scripts/check-style.mjs` | 레슨 `text`·`chars` 채우기, 문장 길이 검사 |
| `docs/planning.md` | 기획서 (목표, 정보 구조, 화면 배치, 파이프라인, 결정 사항) |
| `CONTENT_GUIDE.md` | 작성 규칙, 학습 형식, 색의 의미 |
| `templates/` | 형식별 뼈대 |
| `.claude/skills/` | 수집(`ingest`)·작성(`write-lesson`) 스킬 |

## 노트 다시 수집

```bash
npm run ingest:net                      # 기본: ../hls-download/노트정리
NOTES_DIR=/path/to/노트정리 npm run ingest:net
npm run check:content
```

## 조작

`←` `→` 절 이동 · `R` 다시 재생 · `Space` 일시정지 · `F` 장면 전체 화면 · `Ctrl K` 검색

## 배포

Vercel에서 이 저장소를 가져오면(Framework: Vite) `main`에 푸시할 때마다 배포된다. 설정은 `vercel.json`에 있다.
