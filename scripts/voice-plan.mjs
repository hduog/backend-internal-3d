#!/usr/bin/env node
// Lập danh sách cảnh cần tạo giọng VieNeu-TTS (miễn phí, chạy trên GitHub).
//   node scripts/voice-plan.mjs            in JSON các bài cần làm (để chia việc song song)
//   node scripts/voice-plan.mjs <bài>      ghi /tmp/voice-<bài>.json: từng cảnh, lời đã tách câu
// Bài lấy từ "ready" của voice.config.json. Cảnh đã có file khớp lời và đúng giọng thì bỏ qua.
import { readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LESSONS } from '../src/data/index.js';
import { hash, sentences, spoken } from '../src/engine/text.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CFG = JSON.parse(await readFile(join(ROOT, 'voice.config.json'), 'utf8'));
const V = `vieneu:${CFG.voice}`;
let man = { lessons: {} };
try {
  man = JSON.parse(await readFile(join(ROOT, 'public/audio/manifest.json'), 'utf8'));
} catch {
  /* chưa có */
}
const pad = (i) => String(i + 1).padStart(2, '0');
const exists = async (f) => {
  try {
    return (await stat(join(ROOT, 'public', f))).size > 0;
  } catch {
    return false;
  }
};

async function plan(L) {
  const old = (man.lessons && man.lessons[L.id]) || [];
  const steps = [];
  for (let i = 0; i < L.steps.length; i++) {
    const text = L.steps[i].say;
    const h = hash(text);
    const f = `audio/${L.id}/${pad(i)}.mp3`;
    const o = old[i];
    const keep = !!(o && o.h === h && o.v === V && (await exists(f)));
    steps.push({ i, f, h, keep, parts: sentences(text).map(spoken) });
  }
  return steps;
}

const want = process.argv[2];
const ready = LESSONS.filter((l) => CFG.engine === 'vieneu' && (CFG.ready || []).includes(l.id));
if (want) {
  const L = ready.find((l) => l.id === want);
  if (!L) throw new Error('Bài không nằm trong ready: ' + want);
  await writeFile(`/tmp/voice-${want}.json`, JSON.stringify({ id: want, voice: CFG.voice, v: V, steps: await plan(L) }));
} else {
  const todo = [];
  for (const L of ready) if ((await plan(L)).some((s) => !s.keep)) todo.push(L.id);
  console.log(JSON.stringify(todo));
}
