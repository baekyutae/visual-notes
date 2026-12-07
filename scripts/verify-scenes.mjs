#!/usr/bin/env node
// 헤드리스 Chromium으로 2.5D 장면의 런타임 에러·라벨/타일 겹침·텍스트 넘침·폴백 배지를 검사한다.
//
//   npm run check:scenes -- net/tcp-state net/arp
//   npm run check:scenes -- tcp-state             (트랙 생략 시 net)
//   npm run check:scenes                           (모든 트랙의 모든 레슨)
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_DIR = path.join(ROOT, "content");

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const pwDir = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(pwDir)) {
    const dirs = fs.readdirSync(pwDir).filter((d) => d.startsWith("chromium-")).sort().reverse();
    for (const d of dirs) {
      const bin = path.join(pwDir, d, "chrome-linux64", "chrome");
      if (fs.existsSync(bin)) return bin;
    }
  }
  for (const cand of ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"]) {
    if (fs.existsSync(cand)) return cand;
  }
  return null;
}

const CHROME = findChrome();
if (!CHROME) {
  console.error("Chromium 실행 파일을 찾지 못했습니다. CHROME_PATH 환경변수로 경로를 지정하세요.");
  process.exit(1);
}

// 모든 트랙 로드
const tracks = new Map();
for (const d of fs.readdirSync(CONTENT_DIR, { withFileTypes: true }).filter((x) => x.isDirectory())) {
  const tp = path.join(CONTENT_DIR, d.name, "track.json");
  if (fs.existsSync(tp)) tracks.set(d.name, JSON.parse(fs.readFileSync(tp, "utf8")));
}

const rawArgs = process.argv.slice(2);
const targets = [];
if (rawArgs.length) {
  for (const a of rawArgs) {
    const [track, slug] = a.includes("/") ? a.split("/") : ["net", a];
    const t = tracks.get(track);
    const lesson = t?.lessons.find((l) => l.slug === slug);
    if (!lesson) {
      console.error(`레슨을 찾지 못했습니다: ${track}/${slug}`);
      process.exit(2);
    }
    targets.push({ track, lesson });
  }
} else {
  for (const [track, t] of tracks) {
    for (const lesson of t.lessons) targets.push({ track, lesson });
  }
}

const PORT = 4210 + Math.floor(Math.random() * 70);
const CDP_PORT = 9280 + Math.floor(Math.random() * 70);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// detached: 자식(vite, chrome 하위 프로세스)까지 한 프로세스 그룹으로 묶어 끝날 때 함께 정리한다.
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort", "--host", "127.0.0.1"], {
  cwd: ROOT,
  stdio: "ignore",
  detached: true,
});
const chrome = spawn(
  CHROME,
  ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${CDP_PORT}`, "--window-size=1280,860", "about:blank"],
  { stdio: "ignore", detached: true },
);
function killGroup(child) {
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    try { child.kill(); } catch {}
  }
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { killGroup(chrome); killGroup(server); process.exit(130); });

// 다른 작업이 함께 돌 때 미리보기 서버가 10초 안에 뜨지 않는 일이 있어 60초까지 기다린다.
async function waitFor(url, tries = 300) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
    } catch {}
    await sleep(200);
  }
  throw new Error(`Timeout waiting for ${url}`);
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.method === "Runtime.exceptionThrown") this.errors.push(m.params?.exceptionDetails?.text || "Runtime exception");
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) reject(new Error(JSON.stringify(m.error)));
        else resolve(m.result);
      }
    };
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
    return res.result?.value;
  }
}

let exitCode = 0;
let report = "";
try {
  await waitFor(`http://127.0.0.1:${PORT}/`);
  const listRes = await waitFor(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const page = (await listRes.json()).find((p) => p.type === "page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const cdp = new CDP(ws);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false });

  // 절 이동·단계 전환 직후에는 이전 장면의 이름표가 남아 있거나 움직이는 중이다.
  // 장면 글자와 이름표 위치가 연속 세 번 같아질 때까지 기다린 뒤 잰다.
  async function settle(min = 250, max = 5000) {
    await sleep(min);
    const t0 = Date.now();
    let last = null;
    let same = 0;
    while (Date.now() - t0 < max) {
      const sig = await cdp.eval(`(() => {
        const s = document.querySelector('.vn-stage');
        if (!s) return location.hash;
        // 전환은 퇴장 → 카메라 이동 → 차례로 등장 순서로 진행된다. 새 이름표는 투명한 채로 먼저 자리를 잡고,
        // 사라지는 이름표는 잠깐 DOM에 남는다. 카메라(viewBox)가 멈추고 모든 이름표가 완전히 보일 때까지 기다린다.
        const vb = s.querySelector('svg.vn-stage-svg')?.getAttribute('viewBox') ?? '';
        let fading = false;
        const pills = [...s.querySelectorAll('.vn-pill-l')].map(e => {
          const r = e.getBoundingClientRect();
          if (parseFloat(getComputedStyle(e.parentElement).opacity) < 0.98) fading = true;
          return e.textContent + '@' + Math.round(r.x / 3) + ',' + Math.round(r.y / 3);
        }).join(';');
        if (fading) return 'fading:' + Math.random();
        return location.hash + '|' + document.querySelectorAll('.vn-steplist button').length + '|' + s.innerText + '|' + vb + '|' + pills;
      })()`);
      if (sig === last) {
        if (++same >= 2) return;
      } else {
        same = 0;
        last = sig;
      }
      await sleep(150);
    }
  }

  const results = [];
  for (const { track, lesson } of targets) {
    const issues = [];
    const warnings = [];
    let controlsFound = 0;
    for (const sec of lesson.sections) {
      await cdp.send("Page.navigate", { url: `http://127.0.0.1:${PORT}/#/${track}/${lesson.slug}/${encodeURIComponent(sec.key)}` });
      await settle(400);
      const stepCount = await cdp.eval(`document.querySelectorAll('.vn-steplist button').length`);
      const visit = stepCount > 1 ? [0, stepCount - 1] : [0];
      let secHasCtrl = false;
      for (const st of visit) {
        if (st > 0) {
          await cdp.eval(`document.querySelectorAll('.vn-steplist button')[${st}]?.click()`);
          await settle(250);
        }
        const a = await cdp.eval(`(() => {
          const stage = document.querySelector('.vn-stage');
          if (!stage) return { missingStage: true };
          if (stage.querySelector('.vn-stage-empty')) return { emptyStage: true };
          const svg = stage.querySelector('svg.vn-stage-svg');
          if (!svg) return { missingSvg: true };
          const sr = stage.getBoundingClientRect();
          const tiles = [...stage.querySelectorAll('.vn-tile')].map(el => {
            const r = el.getBoundingClientRect();
            return { text: el.textContent, x: r.x - sr.x, y: r.y - sr.y, w: r.width, h: r.height };
          });
          const tr = stage.querySelector('.vn-stage-tools')?.getBoundingClientRect();
          const tools = tr ? { x: tr.x - sr.x, y: tr.y - sr.y, w: tr.width, h: tr.height } : null;
          const pills = [...svg.querySelectorAll('.vn-pill-l')].map(el => {
            const r = el.getBoundingClientRect();
            const rect = el.querySelector('rect')?.getBoundingClientRect();
            const texts = [...el.querySelectorAll('text')].map(t => ({ text: t.textContent, w: t.getBoundingClientRect().width }));
            return {
              text: texts.map(t => t.text).join(' / '),
              x: r.x - sr.x, y: r.y - sr.y, w: r.width, h: r.height,
              overflow: rect && rect.width > 0 ? texts.some(t => t.w > rect.width - 1) : false,
            };
          });
          const ov = (a, b, p = 2) => a && b && a.w > 0 && b.w > 0 && a.x + p < b.x + b.w && a.x + a.w > b.x + p && a.y + p < b.y + b.h && a.y + a.h > b.y + p;
          const pillCollisions = [];
          for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) if (ov(pills[i], pills[j])) pillCollisions.push([pills[i].text, pills[j].text]);
          const tilePillCollisions = [];
          for (const t of tiles) for (const p of pills) if (ov(t, p)) tilePillCollisions.push([t.text, p.text]);
          const toolPillCollisions = pills.filter(p => ov(tools, p)).map(p => p.text);
          const overflowTexts = pills.filter(p => p.overflow).map(p => p.text);
          // 블록끼리 화면에서 겹치면 뒤 블록이 가려진다. 외곽선 상자가 작은 쪽 넓이의 25% 넘게 겹치면 보고한다.
          // 선반(큐·칸)도 블록 위에 얹히면 가려지므로 함께 본다.
          const blocks = [...svg.querySelectorAll('.vn-block[data-id], .vn-shelf[data-id]')].map(el => {
            const r = (el.querySelector(':scope > path.outline') ?? el).getBoundingClientRect();
            return { id: el.dataset.id, x: r.x, y: r.y, w: r.width, h: r.height };
          }).filter(b => b.w > 0);
          const blockOverlaps = [];
          for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) {
            const A = blocks[i], B = blocks[j];
            const ix = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
            const iy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
            if (ix > 0 && iy > 0 && ix * iy > 0.25 * Math.min(A.w * A.h, B.w * B.h)) blockOverlaps.push([A.id, B.id]);
          }
          return {
            isFallbackBadge: Boolean(document.querySelector('.vn-scene-rep')),
            controlsCount: document.querySelectorAll('.vn-controls-bar .vn-control').length,
            pillCollisions, tilePillCollisions, toolPillCollisions, overflowTexts, blockOverlaps,
          };
        })()`);
        if (a.controlsCount > 0) secHasCtrl = true;
        if (a.missingStage || a.emptyStage || a.missingSvg || a.isFallbackBadge || a.pillCollisions?.length || a.tilePillCollisions?.length || a.toolPillCollisions?.length || a.overflowTexts?.length) {
          issues.push({ section: sec.key, step: st + 1, ...a });
        } else if (a.blockOverlaps?.length) {
          // 블록 겹침은 net 트랙처럼 일부러 겹친 장면(호스트 안 프로세스, 계층판)이 있어 실패가 아닌 경고로 둔다.
          warnings.push({ section: sec.key, step: st + 1, blockOverlaps: a.blockOverlaps });
        }
      }
      if (secHasCtrl) controlsFound++;
    }
    results.push({ id: `${track}/${lesson.slug}`, sections: lesson.sections.length, controlsFound, issues, warnings });
    if (issues.length) exitCode = 1;
  }
  if (cdp.errors.length) exitCode = 1;
  report = JSON.stringify({ checked: results.length, runtimeErrors: cdp.errors, results }, null, 2) + "\n";
} finally {
  killGroup(chrome);
  killGroup(server);
}
// 결과가 64KB를 넘으면 파이프 버퍼가 비기 전에 process.exit가 출력을 잘라 먹는다. 다 쓴 뒤에 끝낸다.
process.stdout.write(report, () => process.exit(exitCode));
