#!/usr/bin/env node
// 강의 노트 HTML(노트정리/{N}강 ….html)을 레슨 JSON(content/net/lessons/{slug}.json)으로 바꾼다.
//
//   node scripts/ingest-notes.mjs [노트 폴더]
//
// 노트 폴더 기본값은 환경 변수 NOTES_DIR, 없으면 ../hls-download/노트정리 이다.
// 공개 사이트에 올리지 않는 것: 강의 화면·판서 캡처 이미지, 대본 오인식 표, 작업 파일 경로가 든 메타 표.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import postcss from "postcss";
import YAML from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NOTES_DIR = path.resolve(
  process.argv[2] ?? process.env.NOTES_DIR ?? path.join(ROOT, "..", "hls-download", "노트정리"),
);
const TRACK_DIR = path.join(ROOT, "content", "net");
const OUT_DIR = path.join(TRACK_DIR, "lessons");
const SRC_DIR = path.join(ROOT, "sources", "net");
// 직접 만든 보충 그림만 공개한다. 강의 화면 캡처와 판서(강사 자료)는 싣지 않는다.
const OWN_FIGURE_DIR = "보충 그림";
const FIG_OUT = path.join(ROOT, "public", "figures", "net");
const FIG_URL = "/figures/net";

const track = YAML.parse(fs.readFileSync(path.join(TRACK_DIR, "lessons.yaml"), "utf8"));
// 노트 템플릿의 규칙은 src/styles/note.css로 옮겨 두었으므로(필요 없는 틀 규칙은 버림),
// 템플릿과 note.css 어디에도 없는 규칙만 레슨별 css로 가져온다.
const templateHtml = fs.readFileSync(path.join(NOTES_DIR, "_템플릿", "강의노트-템플릿.html"), "utf8");
const templateCss = [...templateHtml.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
const baseSelectors = new Set([
  ...collectSelectors(templateCss),
  ...collectSelectors(fs.readFileSync(path.join(ROOT, "src", "styles", "note.css"), "utf8")),
]);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(SRC_DIR, { recursive: true });
fs.mkdirSync(FIG_OUT, { recursive: true });

const noteFiles = fs.readdirSync(NOTES_DIR).filter((f) => /^\d+강 .*\.html$/.test(f));
const fileByLecture = new Map(noteFiles.map((f) => [Number(f.match(/^(\d+)강/)[1]), f]));

const manifest = [];
const index = [];
const search = [];
for (const lesson of track.lessons) {
  const parts = lesson.lectures.map((n, i) => {
    const file = fileByLecture.get(n);
    if (!file) throw new Error(`${n}강 노트를 찾지 못했다 (${NOTES_DIR})`);
    // 여러 강을 합친 레슨은 마지막 강을 본 강의로 두고, 앞선 강의 절에는 "{강}." 접두어를 붙인다.
    const prefix = i < lesson.lectures.length - 1 ? `${n}.` : "";
    return parseNote(path.join(NOTES_DIR, file), n, prefix, lesson);
  });

  const main = parts[parts.length - 1];
  // 다시 수집해도 처음 만든 날짜는 유지한다.
  const outFile = path.join(OUT_DIR, `${lesson.slug}.json`);
  const prevCreated = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")).createdAt : undefined;
  const sections = parts.flatMap((p) => p.sections);
  const out = {
    slug: lesson.slug,
    track: track.track,
    chapter: lesson.chapter,
    title: lesson.title,
    layer: lesson.layer,
    lectures: lesson.lectures,
    conceptIds: [`${track.track}.${lesson.slug}`],
    source: {
      kind: "lecture-note",
      course: track.course,
      files: parts.map((p) => p.file),
    },
    public: true,
    createdAt: prevCreated ?? new Date().toISOString().slice(0, 10),
    kicker: main.kicker,
    noteTitle: main.title,
    lede: main.lede,
    sections,
    review: parts.flatMap((p) => p.review),
    css: [...new Set(parts.map((p) => p.css).filter(Boolean))].join("\n"),
    scripts: parts.flatMap((p) => p.scripts),
    chars: sections.reduce((s, x) => s + x.text.length, 0),
  };
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1) + "\n");
  index.push({
    slug: out.slug,
    chapter: out.chapter,
    title: out.title,
    layer: out.layer,
    lectures: out.lectures,
    lede: out.lede,
    chars: out.chars,
    sections: sections.map(({ key, num, title, kind }) => ({ key, num, title, kind })),
  });
  for (const s of sections) {
    search.push({ slug: out.slug, lesson: out.title, key: s.key, num: s.num, title: s.title, summary: s.summary, text: s.text });
  }
  // 원본 HTML은 대본 오인식 표(질문자 이름)와 작업 파일 경로를 담고 있어 공개 레포에 복사하지 않는다.
  // 어떤 파일을 언제 수집했는지만 남긴다.
  for (const p of parts) {
    manifest.push({ file: p.file, lesson: lesson.slug, lecture: p.lecture, modified: p.modified });
  }
  console.log(
    `${lesson.slug.padEnd(20)} 절 ${String(sections.length).padStart(2)} · 복습 ${String(out.review.length).padStart(2)} · ${out.chars.toLocaleString()}자` +
      (out.scripts.length ? ` · 실습 스크립트 ${out.scripts.length}` : ""),
  );
}

fs.writeFileSync(
  path.join(TRACK_DIR, "track.json"),
  JSON.stringify({ track: track.track, title: track.title, course: track.course, chapters: track.chapters, lessons: index }, null, 1) + "\n",
);
fs.writeFileSync(path.join(TRACK_DIR, "search.json"), JSON.stringify(search) + "\n");

fs.writeFileSync(
  path.join(SRC_DIR, "manifest.yaml"),
  "# 수집한 원본 노트. 출처: 사용자가 정리한 null null network 강의 노트(로컬 노트정리 폴더)\n" +
    YAML.stringify({ collectedAt: new Date().toISOString().slice(0, 10), public: true, items: manifest }),
);

// ---------------------------------------------------------------------------

function parseNote(file, lecture, prefix, lesson) {
  const html = fs.readFileSync(file, "utf8");
  const $ = cheerio.load(html, { decodeEntities: false });
  const route = (key) => `#/${track.track}/${lesson.slug}${key ? `/${key}` : ""}`;

  // 노트 안의 id(#s1, #q1, #lab-…)가 어느 절에 있는지 먼저 모은다.
  const keyOf = new Map();
  $("main > section[id]").each((_, el) => {
    const id = $(el).attr("id");
    const num = $(el).children("h2").first().find(".num").first().text().trim();
    const key = sectionKey(id, num, prefix);
    keyOf.set(id, key);
    $(el)
      .find("[id]")
      .each((_, inner) => keyOf.set($(inner).attr("id"), key));
  });

  const header = $("header.doc").first();
  const kicker = header.find(".kicker").first().text().trim();
  const title = header.find("h1").first().text().trim();
  const lede = cleanText(header.find(".lede").first().clone().children("dl").remove().end().text());

  // 한눈에 보기 표: 절마다 한 줄 요약과 강의 시간
  const overview = new Map();
  $("#overview table tbody tr").each((_, tr) => {
    const tds = $(tr).children("td");
    const href = tds.eq(0).find("a").attr("href") ?? "";
    overview.set(href.replace(/^#/, ""), {
      summary: cleanText(tds.eq(1).text()),
      time: cleanText(tds.eq(2).text()),
    });
  });

  const sections = [];
  let review = [];
  $("main > section[id]").each((_, el) => {
    const $s = $(el);
    const id = $s.attr("id");
    if (id === "overview" || id === "stt") return;

    sanitize($, $s, { keyOf, route, prefix });

    if (id === "review") {
      $s.find("details.q").each((i, d) => {
        const q = $(d).children("summary").first();
        const a = $(d).children(".a").first();
        review.push({
          q: q.html().trim().replace(/^\d+\.\s*/, ""),
          a: (a.html() ?? "").trim(),
          lecture,
        });
      });
      return;
    }

    const h2 = $s.children("h2").first();
    const num = h2.find(".num").first().text().trim();
    h2.find(".num").remove();
    const heading = cleanText(h2.text());
    h2.remove();
    const key = sectionKey(id, num, prefix);
    const ov = overview.get(id) ?? {};
    sections.push({
      key,
      num: prefix ? `${prefix}${num || id}` : num || "",
      title: heading,
      kind: id === "qa" ? "qa" : "body",
      lecture,
      summary: ov.summary ?? "",
      time: ov.time ?? "",
      // 공개하지 않는 대본 오인식 표를 가리키는 문장은 뺀다.
      html: $s.html().trim().replace(/\s*[^.<>]*대본 오인식 표[^.<>]*\./g, ""),
      text: cleanText($s.text()).replace(/\s*[^.]*대본 오인식 표[^.]*\./g, ""),
    });
  });

  // 스타일: 기본 노트 스타일(src/styles/note.css)에 없는 규칙만 .note 아래로 옮긴다.
  const css = $("style")
    .map((_, s) => $(s).html())
    .get()
    .join("\n");
  const extraCss = scopeExtraCss(css);

  // 스크립트: 마지막의 페이지 공통 스크립트(목차·테마)는 버리고 실습 스크립트만 남긴다.
  const scripts = $("script")
    .map((_, s) => $(s).html())
    .get()
    .filter((code) => code && !code.includes("themeBtn"));

  const stat = fs.statSync(file);
  return {
    path: file,
    file: path.basename(file),
    lecture,
    modified: stat.mtime.toISOString().slice(0, 10),
    kicker,
    title,
    lede,
    sections,
    review,
    css: extraCss,
    scripts: prefix ? scripts.map((c) => prefixIds(c, prefix)) : scripts,
  };
}

function sectionKey(id, num, prefix) {
  if (id === "qa") return `${prefix}qa`;
  if (id === "review") return "review";
  return `${prefix}${num || id.replace(/^s/, "")}`;
}

function sanitize($, $s, { keyOf, route, prefix }) {
  // 직접 만든 보충 그림은 public/figures로 복사해 남기고,
  // 강의 화면 캡처·판서 이미지가 든 그림은 공개하지 않는다.
  $s.find("img").each((_, img) => {
    const src = decodeURIComponent($(img).attr("src") ?? "");
    if (!src.includes(`/${OWN_FIGURE_DIR}/`)) return;
    const name = path.basename(src);
    fs.copyFileSync(path.join(NOTES_DIR, src), path.join(FIG_OUT, name));
    const url = `${FIG_URL}/${name}`;
    $(img).attr("src", url).attr("loading", "lazy").attr("data-own", "1");
    const a = $(img).parent("a");
    if (a.length) a.attr("href", url).attr("target", "_blank").attr("rel", "noopener");
  });
  $s.find("figure").each((_, f) => {
    if ($(f).find("img").length && !$(f).find("img[data-own]").length) $(f).remove();
  });
  $s.find("img:not([data-own])").remove();
  $s.find("img[data-own]").removeAttr("data-own");
  // 판서 파일 칩
  $s.find(".chip.f").remove();
  $s.find(".side").each((_, side) => {
    if (!$(side).text().trim()) $(side).remove();
  });
  // 링크 정리
  $s.find("a[href]").each((_, a) => {
    const $a = $(a);
    const href = $a.attr("href");
    if (href.startsWith("#")) {
      const id = href.slice(1);
      if (id === "stt" || !keyOf.has(id)) {
        $a.replaceWith($a.html());
        return;
      }
      const key = keyOf.get(id);
      $a.attr("href", route(key === "overview" ? "" : key));
      return;
    }
    if (href.startsWith(`${FIG_URL}/`)) return;
    if (!/^https?:/.test(href)) {
      $a.replaceWith($a.html());
      return;
    }
    $a.attr("target", "_blank").attr("rel", "noopener");
  });
  // 합친 레슨의 앞 강은 id가 겹치지 않게 접두어를 붙인다.
  if (prefix) {
    const tag = idPrefix(prefix);
    $s.find("[id]").each((_, el) => $(el).attr("id", tag + $(el).attr("id")));
    $s.find("*").each((_, el) => {
      for (const [name, value] of Object.entries(el.attribs ?? {})) {
        if (value.includes("url(#")) $(el).attr(name, value.replaceAll("url(#", `url(#${tag}`));
      }
    });
  }
}

function idPrefix(prefix) {
  return `l${prefix.replace(".", "")}-`;
}

function prefixIds(code, prefix) {
  const tag = idPrefix(prefix);
  return code
    .replace(/getElementById\((["'])/g, `getElementById($1${tag}`)
    .replace(/querySelector(All)?\((["'])#/g, `querySelector$1($2#${tag}`);
}

function cleanText(s) {
  return s.replace(/\s+/g, " ").trim();
}

function collectSelectors(css) {
  const set = new Set();
  postcss.parse(css).walkRules((r) => set.add(normalizeSelector(r.selector)));
  return set;
}

function normalizeSelector(sel) {
  return sel
    .split(",")
    .map((s) => s.trim().replace(/^\.note\s+/, ""))
    .join(", ")
    .replace(/\s+/g, " ");
}

function scopeExtraCss(css) {
  const root = postcss.parse(css);
  root.walkRules((rule) => {
    const parent = rule.parent;
    if (parent.type === "atrule" && /keyframes/.test(parent.name)) return;
    const norm = normalizeSelector(rule.selector);
    // 페이지 틀(:root, html, body, 목차 등)과 기본 스타일에 이미 있는 규칙은 버린다.
    if (
      baseSelectors.has(norm) ||
      /(^|[\s,]):root|(^|[\s,])(html|body|main)\b|nav\.toc|\.layout|\.toolbar|\.gutter|header\.doc/.test(rule.selector)
    ) {
      rule.remove();
      return;
    }
    rule.selectors = rule.selectors.map((s) => `.note ${s}`);
  });
  root.walkAtRules((at) => {
    if (!at.nodes || at.nodes.length === 0) at.remove();
  });
  return root.toString().replace(/\n{3,}/g, "\n\n").trim();
}
