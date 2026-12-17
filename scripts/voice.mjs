#!/usr/bin/env node
// Tạo sẵn file thuyết minh bằng ElevenLabs cho mọi cảnh của mọi bài.
//
//   npm run voice:dry                    đếm số ký tự sẽ gửi, không cần khoá, không tốn credit
//   npm run voice -- --list-voices       liệt kê giọng nam tiếng Việt trong thư viện chung
//   npm run voice                        tạo file cho các cảnh chưa có hoặc đã đổi lời
//   npm run voice -- --only=jwt-session  chỉ tạo cho một vài bài (cách nhau bằng dấu phẩy)
//   npm run voice -- --force             tạo lại tất cả
//   node scripts/voice.mjs --from-config đọc voice.config.json: mô hình và danh sách bài đã chốt lời
//
// Khoá chỉ đọc từ biến môi trường ELEVENLABS_API_KEY, không ghi vào file nào.
// Tuỳ chọn: ELEVENLABS_VOICE_ID (mặc định giọng "Huy Le"), ELEVENLABS_MODEL (mặc định eleven_v3).
// Kết quả: public/audio/<bài>/NN.mp3 và public/audio/manifest.json, trang web tự dùng khi có.

import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LESSONS } from '../src/data/index.js';
import { hash, sentences, spoken } from '../src/engine/text.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'audio');
const MAN = join(OUT, 'manifest.json');
const API = 'https://api.elevenlabs.io';

const args = process.argv.slice(2);
const flag = (k) => args.includes('--' + k);
const opt = (k) => (args.find((a) => a.startsWith('--' + k + '=')) || '').split('=')[1];

// voice.config.json: { "model": "...", "ready": ["bài đã chốt lời", ...] }
let CFG = null;
if (flag('from-config')) {
  CFG = JSON.parse(await readFile(join(ROOT, 'voice.config.json'), 'utf8'));
  if (CFG.engine && CFG.engine !== 'elevenlabs') {
    console.log(`voice.config.json đang dùng ${CFG.engine}, không tạo bằng ElevenLabs.`);
    process.exit(0);
  }
  if (!CFG.ready || !CFG.ready.length) {
    console.log('voice.config.json chưa có bài nào được chốt lời, không tạo gì.');
    process.exit(0);
  }
}

const KEY = process.env.ELEVENLABS_API_KEY || '';
const VOICE = process.env.ELEVENLABS_VOICE_ID || 'eZ248pfac00g3092s7h8';
const VOICE_NAME = process.env.ELEVENLABS_VOICE_NAME || (VOICE === 'eZ248pfac00g3092s7h8' ? 'Huy Le' : '');
const MODEL = (CFG && CFG.model) || process.env.ELEVENLABS_MODEL || 'eleven_v3';
const SETTINGS = { stability: 0.5, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: 1 };

const only = CFG ? new Set(CFG.ready) : opt('only') ? new Set(opt('only').split(',')) : null;
const lessons = LESSONS.filter((l) => !only || only.has(l.id));

// Trên GitHub Actions, in thêm dạng ::error:: / ::notice:: để lỗi hiện thành chú thích đọc được qua API
const GHA = !!process.env.GITHUB_ACTIONS;
const oneLine = (m) => String(m).replace(/\s+/g, ' ').replace(/%/g, '%25');
function die(msg) {
  console.error('\n✗ ' + msg);
  if (GHA) console.log('::error::' + oneLine(msg));
  process.exit(1);
}
function notice(msg) {
  console.log(msg);
  if (GHA) console.log('::notice::' + oneLine(msg));
}
process.on('unhandledRejection', (e) => die(e?.message || String(e)));
process.on('uncaughtException', (e) => die(String(e?.stack || e).split('\n').slice(0, 3).join(' | ')));

async function api(path, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { 'xi-api-key': KEY, 'content-type': 'application/json', ...(init.headers || {}) } });
  if (r.ok) return r;
  let body = '';
  try {
    body = await r.text();
  } catch {
    /* bỏ qua */
  }
  const err = new Error(`ElevenLabs trả lỗi ${r.status} cho ${path.split('?')[0]}: ${body.slice(0, 400)}`);
  err.status = r.status;
  err.body = body;
  throw err;
}

// ----- đếm ký tự -----
const all = [];
for (const L of lessons) L.steps.forEach((s, i) => all.push({ L, i, text: s.say }));
const chars = all.reduce((a, x) => a + spoken(x.text).length, 0);

if (flag('dry')) {
  console.log(`${lessons.length} bài, ${all.length} cảnh, ${chars.toLocaleString('vi-VN')} ký tự.`);
  console.log(`Mô hình ${MODEL}: khoảng ${chars.toLocaleString('vi-VN')} credit (eleven_v3 tính 1 credit/ký tự; eleven_flash_v2_5 rẻ khoảng một nửa).`);
  process.exit(0);
}

if (!KEY) die('Chưa có biến môi trường ELEVENLABS_API_KEY. Đặt nó trong terminal hoặc trong GitHub Secrets, đừng ghi vào file.');

// ----- kiểm tra khoá và credit, không tốn credit -----
if (flag('check')) {
  try {
    const sub = await (await api('/v1/user/subscription')).json();
    notice(`Khoá hợp lệ. Gói ${sub.tier}: đã dùng ${sub.character_count}/${sub.character_limit} credit.`);
  } catch (e) {
    if (e.status !== 401) die(`Không đọc được thông tin tài khoản (${e.status}): ${(e.body || e.message).slice(0, 200)}`);
    notice(`Không xem được số credit: khoá thiếu quyền đọc tài khoản (user_read). Vẫn thử tiếp.`);
  }
}

// ----- liệt kê giọng -----
if (flag('list-voices')) {
  const r = await api('/v1/shared-voices?language=vi&gender=male&page_size=50' + (opt('search') ? '&search=' + encodeURIComponent(opt('search')) : ''));
  const j = await r.json();
  for (const v of j.voices || []) console.log(`${v.voice_id}  ${v.name}  (${v.accent || '?'})  ${(v.description || '').slice(0, 80)}`);
  process.exit(0);
}

// ----- bảo đảm giọng có trong tài khoản -----
async function ensureVoice() {
  try {
    const r = await api('/v1/voices/' + VOICE);
    const v = await r.json();
    return v.name || VOICE_NAME || VOICE;
  } catch (e) {
    if (e.status === 401) die(`Khoá API bị từ chối khi đọc giọng (401): ${(e.body || '').slice(0, 220)}`);
    if (e.status !== 404 && e.status !== 400) throw e;
  }
  // chưa có: tìm trong thư viện chung và thêm vào tài khoản
  for (let page = 0; page < 5; page++) {
    const r = await api(`/v1/shared-voices?language=vi&gender=male&page_size=100&page=${page}`);
    const j = await r.json();
    const v = (j.voices || []).find((x) => x.voice_id === VOICE);
    if (v) {
      console.log(`Thêm giọng "${v.name}" từ thư viện chung vào tài khoản…`);
      try {
        await api(`/v1/voices/add/${v.public_owner_id}/${v.voice_id}`, { method: 'POST', body: JSON.stringify({ new_name: v.name }) });
      } catch (e) {
        die(`Không thêm được giọng vào tài khoản (${e.status}). Thư viện giọng qua API thường cần gói trả phí. Chi tiết: ${e.body?.slice(0, 200)}`);
      }
      return v.name;
    }
    if (!j.has_more) break;
  }
  console.warn(`! Không thấy giọng ${VOICE} trong tài khoản hay thư viện chung; vẫn thử tạo, nếu lỗi hãy đổi ELEVENLABS_VOICE_ID.`);
  return VOICE_NAME || VOICE;
}

// mốc thời gian từng câu, lấy từ thời điểm của từng ký tự
function cuesFrom(text, al) {
  const ss = sentences(text);
  if (!al || !al.character_start_times_seconds?.length) return null;
  const st = al.character_start_times_seconds, en = al.character_end_times_seconds;
  const n = st.length;
  const out = [];
  let from = 0;
  for (const s of ss) {
    let a = text.indexOf(s, from);
    if (a < 0) a = from;
    const b = Math.min(text.length, a + s.length) - 1;
    from = b + 1;
    // ánh xạ theo tỉ lệ phòng khi ElevenLabs chuẩn hoá vài ký tự
    const ia = Math.min(n - 1, Math.round((a / text.length) * n));
    const ib = Math.min(n - 1, Math.round((b / text.length) * n));
    out.push([+st[ia].toFixed(2), +en[ib].toFixed(2)]);
  }
  return out;
}

const pad = (i) => String(i + 1).padStart(2, '0');
let man = { lessons: {} };
try {
  man = JSON.parse(await readFile(MAN, 'utf8'));
} catch {
  /* chưa có manifest */
}
const voiceName = await ensureVoice();
if (flag('check')) {
  notice(`Giọng dùng được: ${voiceName}. Mô hình ${MODEL}.`);
  process.exit(0);
}
man.voice = { id: VOICE, name: voiceName };
man.model = MODEL;
man.lessons ||= {};

let made = 0, kept = 0, spent = 0;
try {
for (const L of lessons) {
  const list = (man.lessons[L.id] ||= []);
  list.length = L.steps.length;
  for (let i = 0; i < L.steps.length; i++) {
    const text = L.steps[i].say;
    const h = hash(text);
    const f = `audio/${L.id}/${pad(i)}.mp3`;
    const old = list[i];
    let exists = false;
    try {
      exists = (await stat(join(ROOT, 'public', f))).size > 0;
    } catch {
      /* chưa có file */
    }
    if (!flag('force') && exists && old && old.h === h && old.v === VOICE && old.m === MODEL) {
      kept++;
      continue;
    }
    const say = spoken(text);
    process.stdout.write(`${L.id} cảnh ${i + 1}/${L.steps.length} (${say.length} ký tự)… `);
    let j;
    for (let tryNo = 1; ; tryNo++) {
      try {
        const r = await api(`/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`, {
          method: 'POST',
          body: JSON.stringify({ text: say, model_id: MODEL, language_code: 'vi', voice_settings: SETTINGS }),
        });
        j = await r.json();
        break;
      } catch (e) {
        if (e.status === 401) die(`Khoá API bị từ chối khi tạo giọng (401): ${(e.body || '').slice(0, 220)}`);
        if (e.status === 402 || /quota|credits/i.test(e.body || '')) die(`ElevenLabs từ chối (${e.status}), những cảnh đã tạo vẫn được giữ. Chi tiết: ${(e.body || '').slice(0, 300)}`);
        if (tryNo >= 3 || (e.status && e.status < 429)) die(e.message);
        await new Promise((ok) => setTimeout(ok, 2000 * tryNo));
      }
    }
    const buf = Buffer.from(j.audio_base64, 'base64');
    await mkdir(join(OUT, L.id), { recursive: true });
    await writeFile(join(ROOT, 'public', f), buf);
    const al = j.alignment || j.normalized_alignment;
    const end = al?.character_end_times_seconds?.length ? al.character_end_times_seconds.at(-1) : (buf.length * 8) / 128000;
    list[i] = { f, dur: +end.toFixed(2), h, v: VOICE, m: MODEL, cues: cuesFrom(text, al) };
    made++;
    spent += say.length;
    console.log(`${end.toFixed(1)} giây`);
    // ghi manifest sau mỗi cảnh để lỡ dừng giữa chừng vẫn giữ được phần đã làm
    await writeFile(MAN, JSON.stringify(man));
  }
}
} catch (e) {
  die('Lỗi khi tạo: ' + String(e?.stack || e).split('\n').slice(0, 3).join(' | '));
}
await mkdir(OUT, { recursive: true });
await writeFile(MAN, JSON.stringify(man));
notice(`Xong: tạo ${made} cảnh (${spent.toLocaleString('vi-VN')} ký tự), giữ nguyên ${kept} cảnh. Giọng: ${voiceName}, mô hình ${MODEL}.`);
