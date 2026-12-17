#!/usr/bin/env node
// Gộp public/audio/<bài>/_part.json (do voice_vieneu.py tạo) vào public/audio/manifest.json rồi xoá file tạm.
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio');
const MAN = join(OUT, 'manifest.json');
let man = { lessons: {} };
try {
  man = JSON.parse(await readFile(MAN, 'utf8'));
} catch {
  /* chưa có */
}
man.lessons ||= {};
let n = 0;
for (const d of await readdir(OUT, { withFileTypes: true })) {
  if (!d.isDirectory()) continue;
  const p = join(OUT, d.name, '_part.json');
  let part;
  try {
    part = JSON.parse(await readFile(p, 'utf8'));
  } catch {
    continue;
  }
  const list = (man.lessons[part.id] ||= []);
  list.length = part.n;
  for (const [i, t] of Object.entries(part.made)) {
    list[+i] = t;
    n++;
  }
  await rm(p);
}
const cfg = JSON.parse(await readFile(join(OUT, '..', '..', 'voice.config.json'), 'utf8'));
man.voice = { id: `vieneu:${cfg.voice}`, name: `${cfg.voice} (VieNeu-TTS)` };
man.model = 'vieneu-v3-turbo';
await writeFile(MAN, JSON.stringify(man));
console.log(`::notice::Đã gộp ${n} cảnh vào manifest`);
