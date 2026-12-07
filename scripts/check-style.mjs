#!/usr/bin/env node
// 문장 길이 검사(경고 도구). 레슨 JSON의 절 본문을 문장으로 나눠 80자 초과 문장과 비율을 출력한다.
// 종료 코드는 항상 0이다. 기준은 CONTENT_GUIDE.md 9절(서술 문장 80자 이하, 초과 비율 5% 이하).
//
//   npm run check:style -- content/{트랙}/lessons/{slug}.json [다른 파일 ...]
//
// 문장 나누기:
//   div.side 제거 → pre 제거 → <code>…</code>를 1자로 → 블록 끝 태그와 <br>를 줄바꿈으로
//   → 나머지 태그 제거 → 줄마다 "다." / "요." 뒤에서 나눈다 → 5자 미만 조각은 세지 않는다.
import fs from "node:fs";
import * as cheerio from "cheerio";

const LIMIT = 80;
const MIN = 5;
const BLOCK_TAGS = "p, li, td, th, div, h3, h4, figcaption, summary";
const CODE_MARK = "□";

function sentencesOf(html = "") {
  const $ = cheerio.load(html, null, false);
  $("div.side").remove();
  $("pre").remove();
  $("code").replaceWith(CODE_MARK);
  $("br").replaceWith("\n");
  $(BLOCK_TAGS).each((_, el) => {
    $(el).append("\n");
  });
  const text = $.root().text();
  const out = [];
  for (const line of text.split("\n")) {
    const clean = line.replace(/\s+/g, " ").trim();
    if (!clean) continue;
    for (const piece of clean.split(/(?<=다\.|요\.)/)) {
      const s = piece.trim();
      if (s.length >= MIN) out.push(s);
    }
  }
  return out;
}

const files = process.argv.slice(2);
if (!files.length) {
  console.error("사용법: npm run check:style -- content/{트랙}/lessons/{slug}.json");
  process.exit(0);
}

let total = 0;
let over = 0;
for (const file of files) {
  let lesson;
  try {
    lesson = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    console.error(`읽기 실패  ${file}: ${e.message}`);
    continue;
  }
  for (const s of lesson.sections ?? []) {
    for (const sent of sentencesOf(s.html)) {
      total++;
      if (sent.length > LIMIT) {
        over++;
        console.log(`${file}#${s.key} ${sent.length}자: ${sent.slice(0, 40)}…`);
      }
    }
  }
}
const pct = total ? ((over / total) * 100).toFixed(1) : "0.0";
console.log(`문장 ${total} · ${LIMIT}자 초과 ${over} (${pct}%)`);
process.exit(0);
