#!/usr/bin/env node
// content/{트랙}/lessons/*.json을 스캔해 각 트랙의 track.json과 search.json을 자동 갱신한다.
//
//   npm run sync:index
//
// 새 트랙을 추가할 때는 content/{트랙}/track.yaml(선택)과 content/{트랙}/lessons/{slug}.json을 두고
// 이 스크립트를 실행하면 홈 카드·사이드바 목차·Ctrl+K 검색 색인이 자동으로 맞춰진다.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as cheerio from "cheerio";
import YAML from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_DIR = path.join(ROOT, "content");

function stripHtml(html = "") {
  const $ = cheerio.load(html);
  return $.text().replace(/\s+/g, " ").trim();
}

function readTrackConfig(trackDir, trackId) {
  const trackYaml = path.join(trackDir, "track.yaml");
  const lessonsYaml = path.join(trackDir, "lessons.yaml");
  const trackJson = path.join(trackDir, "track.json");

  let cfg = {};
  if (fs.existsSync(trackYaml)) cfg = YAML.parse(fs.readFileSync(trackYaml, "utf8")) ?? {};
  else if (fs.existsSync(lessonsYaml)) cfg = YAML.parse(fs.readFileSync(lessonsYaml, "utf8")) ?? {};
  else if (fs.existsSync(trackJson)) cfg = JSON.parse(fs.readFileSync(trackJson, "utf8")) ?? {};

  return {
    track: cfg.track ?? trackId,
    title: cfg.title ?? trackId,
    course: cfg.course,
    subtitle: cfg.subtitle,
    order: cfg.order,
    chapters: Array.isArray(cfg.chapters) ? cfg.chapters.map((c) => ({ id: c.id, title: c.title })) : [],
    lessonOrder: Array.isArray(cfg.lessons) ? cfg.lessons.map((l) => (typeof l === "string" ? l : l.slug)) : [],
  };
}

const trackDirs = fs
  .readdirSync(CONTENT_DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

let totalTracks = 0;
let totalLessons = 0;
let totalEntries = 0;

for (const trackId of trackDirs) {
  const trackDir = path.join(CONTENT_DIR, trackId);
  const lessonsDir = path.join(trackDir, "lessons");
  if (!fs.existsSync(lessonsDir)) continue;

  const files = fs.readdirSync(lessonsDir).filter((f) => f.endsWith(".json")).sort();
  if (!files.length) continue;

  const cfg = readTrackConfig(trackDir, trackId);
  const loaded = files.map((f) => JSON.parse(fs.readFileSync(path.join(lessonsDir, f), "utf8")));

  const orderMap = new Map(cfg.lessonOrder.map((slug, i) => [slug, i]));
  loaded.sort((a, b) => {
    const oa = orderMap.has(a.slug) ? orderMap.get(a.slug) : Number.MAX_SAFE_INTEGER;
    const ob = orderMap.has(b.slug) ? orderMap.get(b.slug) : Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    const da = String(a.createdAt ?? "");
    const db = String(b.createdAt ?? "");
    if (da !== db) return da.localeCompare(db);
    return String(a.slug).localeCompare(String(b.slug));
  });

  const chapters = [...cfg.chapters];
  const seenCh = new Set(chapters.map((c) => c.id));
  for (const l of loaded) {
    if (l.chapter && !seenCh.has(l.chapter)) {
      seenCh.add(l.chapter);
      chapters.push({ id: l.chapter, title: l.chapter });
    }
  }

  const indexLessons = [];
  const searchEntries = [];

  for (const l of loaded) {
    const sections = l.sections ?? [];
    const chars =
      typeof l.chars === "number" && l.chars > 0
        ? l.chars
        : sections.reduce((sum, s) => sum + (s.text ? s.text.length : stripHtml(s.html).length), 0);

    const entry = {
      slug: l.slug,
      chapter: l.chapter,
      title: l.title,
      ...(l.layer ? { layer: l.layer } : {}),
      ...(Array.isArray(l.lectures) && l.lectures.length ? { lectures: l.lectures } : {}),
      ...(l.label ? { label: l.label } : {}),
      lede: l.lede,
      chars,
      sections: sections.map((s) => ({
        key: s.key,
        num: s.num,
        title: s.title,
        kind: s.kind ?? "body",
      })),
    };
    indexLessons.push(entry);

    for (const s of sections) {
      searchEntries.push({
        slug: l.slug,
        lesson: l.title,
        key: s.key,
        num: s.num,
        title: s.title,
        summary: s.summary ?? "",
        text: s.text || stripHtml(s.html),
      });
    }
  }

  const trackOut = {
    track: cfg.track,
    title: cfg.title,
    ...(cfg.course ? { course: cfg.course } : {}),
    ...(cfg.subtitle ? { subtitle: cfg.subtitle } : {}),
    ...(typeof cfg.order === "number" ? { order: cfg.order } : {}),
    chapters,
    lessons: indexLessons,
  };

  fs.writeFileSync(path.join(trackDir, "track.json"), JSON.stringify(trackOut, null, 1) + "\n", "utf8");
  fs.writeFileSync(path.join(trackDir, "search.json"), JSON.stringify(searchEntries) + "\n", "utf8");

  totalTracks++;
  totalLessons += indexLessons.length;
  totalEntries += searchEntries.length;
}

console.log(`색인 갱신 완료 · 트랙 ${totalTracks}개 · 레슨 ${totalLessons}개 · 검색 절 ${totalEntries}개`);
