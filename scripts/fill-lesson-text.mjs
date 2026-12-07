#!/usr/bin/env node
// 레슨 JSON의 sections[].text와 chars를 html에서 다시 채운다. 인자로 받은 파일만 고친다.
//
//   npm run fill:text -- content/{트랙}/lessons/{slug}.json [다른 파일 ...]
//
// text  = 절 html에서 태그를 뺀 본문(공백 정리). 검색 색인(sync:index)이 이 값을 쓴다.
// chars = 모든 절 text 길이의 합. 읽기 시간 표시에 쓴다.
// 다른 키의 순서와 들여쓰기(1칸)는 기존 레슨 파일과 같게 둔다.
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

const files = process.argv.slice(2);
if (!files.length) {
  console.error("사용법: npm run fill:text -- content/{트랙}/lessons/{slug}.json");
  process.exit(1);
}

function stripHtml(html = "") {
  const $ = cheerio.load(html);
  return $.text().replace(/\s+/g, " ").trim();
}

let failed = 0;
for (const file of files) {
  const abs = path.resolve(file);
  let lesson;
  try {
    lesson = JSON.parse(fs.readFileSync(abs, "utf8"));
  } catch (e) {
    console.error(`실패  ${file}: ${e.message}`);
    failed++;
    continue;
  }
  if (!Array.isArray(lesson.sections)) {
    console.error(`실패  ${file}: sections 배열이 없다`);
    failed++;
    continue;
  }
  for (const s of lesson.sections) s.text = stripHtml(s.html);
  lesson.chars = lesson.sections.reduce((sum, s) => sum + s.text.length, 0);
  fs.writeFileSync(abs, JSON.stringify(lesson, null, 1) + "\n", "utf8");
  console.log(`${file} · 절 ${lesson.sections.length}개 · ${lesson.chars.toLocaleString()}자`);
}
process.exit(failed ? 1 : 0);
