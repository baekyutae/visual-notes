#!/usr/bin/env node
// 콘텐츠 자동 검사. 실패 항목이 하나라도 있으면 종료 코드 1로 끝난다(빌드·CI 중단).
//
//   npm run check:content
//
// 검사 항목은 CONTENT_GUIDE.md의 "자동 검사" 절과 같다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import { createServer } from "vite";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warnings = [];
const fail = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const glossary = YAML.parse(fs.readFileSync(path.join(ROOT, "content", "glossary.yaml"), "utf8"));
const concepts = new Set(Object.keys(glossary.concepts ?? {}));
const seenConcepts = new Map();

const trackDirs = fs
  .readdirSync(path.join(ROOT, "content"), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const REQUIRED = ["slug", "track", "title", "conceptIds", "source", "public", "createdAt", "lede", "sections"];
const lessons = [];
for (const track of trackDirs) {
  const dir = path.join(ROOT, "content", track, "lessons");
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const lesson = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    lessons.push({ file: `content/${track}/lessons/${f}`, lesson });
  }
}

// 링크 검사용: 존재하는 주소 목록
const routes = new Set();
for (const { lesson } of lessons) {
  routes.add(`#/${lesson.track}/${lesson.slug}`);
  routes.add(`#/${lesson.track}/${lesson.slug}/review`);
  for (const s of lesson.sections ?? []) routes.add(`#/${lesson.track}/${lesson.slug}/${s.key}`);
}

for (const { file, lesson } of lessons) {
  // 1. 머리 정보
  for (const k of REQUIRED) {
    if (lesson[k] === undefined || lesson[k] === "" || (Array.isArray(lesson[k]) && !lesson[k].length)) fail(file, `머리 정보 "${k}"가 없다`);
  }
  if (lesson.public !== true) fail(file, "public이 true가 아니다. content/ 아래 문서는 모두 배포되므로 비공개 문서는 두지 않는다");
  if (lesson.source && !lesson.source.kind) fail(file, "출처(source.kind)가 없다");

  // 2. 머리말과 끝맺음
  if (!lesson.lede || lesson.lede.length < 20) fail(file, "머리말(한 줄 요약)이 없거나 너무 짧다");
  if (!Array.isArray(lesson.review) || lesson.review.length < 1) fail(file, "복습 질문이 1개 이상 있어야 한다");

  // 3. 개념 ID
  for (const id of lesson.conceptIds ?? []) {
    if (!concepts.has(id)) fail(file, `개념 ID "${id}"가 content/glossary.yaml에 없다`);
    if (seenConcepts.has(id)) fail(file, `개념 ID "${id}"가 ${seenConcepts.get(id)}에도 있다. 새 페이지 대신 기존 문서에 보강한다`);
    seenConcepts.set(id, file);
  }

  // 절 key 중복
  const keys = new Set();
  for (const s of lesson.sections ?? []) {
    if (keys.has(s.key)) fail(file, `절 key "${s.key}"가 중복된다`);
    keys.add(s.key);
    if (!s.title) fail(`${file}#${s.key}`, "절 제목이 없다");
  }

  const htmls = [
    ...(lesson.sections ?? []).map((s) => [`${file}#${s.key}`, s.html]),
    ...(lesson.review ?? []).map((r, i) => [`${file}#review-${i + 1}`, `${r.q}\n${r.a}`]),
  ];
  for (const [where, html] of htmls) {
    // 5. 내부 링크
    for (const m of html.matchAll(/href="(#[^"]*)"/g)) {
      if (!routes.has(m[1])) fail(where, `깨진 내부 링크 ${m[1]}`);
    }
    // 6. 공개 금지 자료
    for (const m of html.matchAll(/<img\b[^>]*src="([^"]*)"/gi)) {
      // 직접 만든 보충 그림(public/figures)만 허용한다. 강의 화면·판서 캡처는 싣지 않는다.
      if (!m[1].startsWith("/figures/")) fail(where, `허용되지 않은 이미지 ${m[1]}`);
      else if (!fs.existsSync(path.join(ROOT, "public", m[1]))) fail(where, `이미지 파일이 없다 ${m[1]}`);
    }
    // 서명 주소는 실제 값이 붙은 경우만 잡는다. 서명 URL을 설명하는 본문·실습의 파라미터 이름은 허용한다.
    // 서명 값은 base64(+, /, =)나 URL 인코딩(%)이 섞일 수 있다.
    if (/작업자료|\.stt-work|(?:Signature|Policy)=[\w~%+/=-]{20,}|Key-Pair-Id=[A-Z0-9]{8,}/.test(html))
      fail(where, "작업 파일 경로나 서명 주소가 남아 있다");
    if (/id="stt"|대본 오인식 표|<h2>대본 오인식/.test(html)) fail(where, "대본 오인식 표가 남아 있다");
    // 용어 표기 (경고만)
    for (const t of glossary.terms ?? []) {
      for (const bad of t.avoid ?? []) {
        if (html.includes(bad)) warn(where, `"${bad}" 대신 "${t.term}"로 쓴다`);
      }
    }
  }
}

// 4. 장면: 모든 장면이 설명 문장을 가지고, 조작 값마다 그려지는가
const vite = await createServer({ root: ROOT, logLevel: "error", server: { middlewareMode: true }, appType: "custom" });
try {
  const { allScenes } = await vite.ssrLoadModule("/src/scenes/registry.ts");
  const registry = allScenes();
  for (const { file, lesson } of lessons) {
    const id = `${lesson.track}/${lesson.slug}`;
    const scenes = registry[id];
    if (!scenes) {
      warn(file, "장면이 없다 (src/scenes/registry.ts)");
      continue;
    }
    for (const key of Object.keys(scenes.sections)) {
      if (!lesson.sections.some((s) => s.key === key)) fail(`${id} 장면`, `절 "${key}"에 대한 장면이 있지만 레슨에 그 절이 없다`);
    }
    if (scenes.complete) {
      for (const s of lesson.sections) if (!scenes.sections[s.key]) fail(`${id} 장면`, `절 "${s.key}"의 장면이 없다 (complete 레슨)`);
    }
    const defs = [...Object.entries(scenes.sections), ["fallback", scenes.fallback]];
    for (const [key, def] of defs) {
      const controlIds = new Set((def.controls ?? []).map((c) => c.id));
      for (const params of combos(def)) {
        const where = `${id} 장면 ${key} ${JSON.stringify(params)}`;
        let steps;
        try {
          steps = def.steps(params);
        } catch (e) {
          fail(where, `장면을 만들다 오류: ${e.message}`);
          continue;
        }
        if (!steps.length) fail(where, "단계가 없다");
        steps.forEach((st, i) => {
          const w = `${where} 단계 ${i + 1}`;
          if (!st.title) fail(w, "단계 이름이 없다");
          if (!st.body || st.body.length < 15) fail(w, "단계 설명 문장(화면 낭독용)이 없다");
          const ids = new Set();
          for (const e of st.entities) {
            const k = `${e.kind}:${e.id}`;
            if (ids.has(k)) fail(w, `요소 id "${k}"가 중복된다`);
            ids.add(k);
          }
          for (const f of st.focus ?? []) if (![...ids].some((k) => k.endsWith(`:${f}`))) fail(w, `focus "${f}"에 해당하는 요소가 없다`);
          for (const c of st.controls ?? []) if (!controlIds.has(c)) fail(w, `조작 장치 "${c}"가 정의되지 않았다`);
          if (st.entities.filter((e) => e.kind === "flow").length > 3) warn(w, "패킷 흐름이 3개를 넘는다. 단계 하나에는 변화 하나만 둔다");
        });
      }
    }
  }
} finally {
  await vite.close();
}

function combos(def) {
  const base = { ...(def.defaults ?? {}) };
  let list = [base];
  for (const c of def.controls ?? []) {
    const values = c.kind === "toggle" ? c.options.map((o) => o.value) : [c.min, c.max];
    list = list.flatMap((p) => values.map((v) => ({ ...p, [c.id]: v })));
  }
  return list;
}

for (const w of warnings) console.warn(`경고  ${w}`);
for (const e of errors) console.error(`실패  ${e}`);
console.log(`\n레슨 ${lessons.length}개 검사 · 실패 ${errors.length} · 경고 ${warnings.length}`);
process.exit(errors.length ? 1 : 0);
