import { dbLessons } from './lessons1.js';
import { moreLessons } from './lessons2.js';
import { TITLES } from './titles.js';
import { kafkaProducer } from './flow/kafkaProducer.js';
import { kafkaBroker } from './flow/kafkaBroker.js';
import { kafkaWorkQueue } from './flow/kafkaWorkQueue.js';
import { syncToAsync } from './flow/syncToAsync.js';
import { export5m } from './flow/export5m.js';
import { jwtSession } from './flow/jwtSession.js';
import { idOnUrl } from './flow/idOnUrl.js';
import { chonKieuId } from './flow/chonKieuId.js';
import { btreeClustered } from './flow/btreeClustered.js';
import { heapVacuum } from './flow/heapVacuum.js';
import { indexMysql } from './flow/indexMysql.js';
import { indexPostgres } from './flow/indexPostgres.js';
import { reviewDb1 } from './review/db1.js';
import { review2 } from './review/r2.js';
import { review3 } from './review/r3.js';
import { review4 } from './review/r4.js';
import { PRACTICE } from './review/practice.js';
import { NEW_LESSONS } from './flow2/index.js';

// Câu ôn tập thêm: ghép sau 3 câu kiểm tra nhanh để mỗi bài đủ 12 câu.
const REVIEW = { ...reviewDb1, ...review2, ...review3, ...review4 };

// Bài đã làm lại dạng sơ đồ luồng thay cho bản cũ (giữ toạ độ trên bản đồ trang chủ)
const FLOW = Object.fromEntries([kafkaProducer, kafkaBroker, kafkaWorkQueue, syncToAsync, export5m, jwtSession, idOnUrl, chonKieuId, btreeClustered, heapVacuum, indexMysql, indexPostgres].map((l) => [l.id, l]));

export const SOURCE = {
  title: 'Backend Internal: kiến thức phỏng vấn và production mà 2 năm đi làm chưa chắc dạy bạn',
  author: 'ZemIT',
  url: 'https://zemit.substack.com/p/backend-internal-kien-thuc-phong',
};

export const MODULES = {
  db: { name: 'Cơ sở dữ liệu', color: 'brown' },
  lock: { name: 'Khoá và giao dịch', color: 'red' },
  ops: { name: 'Vận hành database', color: 'olive' },
  sec: { name: 'Bảo mật và API', color: 'mag' },
  job: { name: 'Xử lý nền và tài nguyên', color: 'blue' },
  app: { name: 'Redis và tìm kiếm', color: 'orange' },
  kafka: { name: 'Kafka', color: 'teal' },
};

// Bài mới (đợt 2 trở đi) tự mang toạ độ bản đồ, 12 câu hỏi và phần ứng dụng thực tế trong cùng một file.
export const LESSONS = [...[...dbLessons, ...moreLessons].map((l) => (FLOW[l.id] ? { ...FLOW[l.id], map: l.map } : l)), ...NEW_LESSONS]
  .map((l) => ({ ...l, quiz: [...l.quiz, ...(REVIEW[l.id] || [])], practice: PRACTICE[l.id] || l.practice || null }));
export const byId = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

// Lộ trình theo ý tưởng ba nhóm người đọc của bài gốc; thứ tự do trang này sắp.
export const PATHS = [
  {
    id: 'moi-ra-truong',
    name: 'Mới ra trường',
    note: 'Bắt đầu từ những lỗi hay gặp trong API, rồi tới index và việc chạy nền.',
    ids: ['jwt-session', 'id-tren-url', 'chon-kieu-id', 'btree-clustered', 'index-mysql', 'lac-quan-bi-quan', 'sync-sang-async', 'export-5-trieu-dong'],
  },
  {
    id: 'di-lam-1-2-nam',
    name: 'Đi làm 1–2 năm',
    note: 'Đi sâu vào database bạn dùng hằng ngày, xử lý dữ liệu lớn, rồi Kafka.',
    ids: ['chon-kieu-id', 'btree-clustered', 'index-mysql', 'index-postgres', 'lac-quan-bi-quan', 'deadlock-mot-dong', 'pg-khoa-update', 'sync-sang-async', 'export-5-trieu-dong', 'kafka-broker', 'kafka-producer', 'kafka-work-queue'],
  },
  {
    id: 'hieu-ben-duoi',
    name: 'Muốn hiểu bên dưới',
    note: 'Cấu trúc lưu trữ của MySQL và PostgreSQL, rồi Kafka từ broker trở ra.',
    ids: ['btree-clustered', 'heap-vacuum', 'pg-khoa-update', 'deadlock-mot-dong', 'chon-kieu-id', 'index-postgres', 'kafka-broker', 'kafka-producer', 'kafka-work-queue'],
  },
];

export const UPCOMING = [
  { g: 'Khoá và giao dịch', items: ['Long transaction và chuỗi chờ MDL lock', 'Isolation level'] },
  { g: 'Vận hành database', items: ['WAL và replication', 'Online DDL: gh-ost, pt-osc', 'Sau khi index đã đúng: hash join, N+1, bulk insert', 'File nội bộ của MySQL và PostgreSQL', 'Migration và khoá ngoại'] },
  { g: 'Redis và ứng dụng', items: ['Lua script trong Redis', 'Chặn spam trên Redis Cluster', 'OOM từ đoạn code tưởng vô hại', 'Pattern đơn hàng và bán vé', 'Fulltext và Elasticsearch', 'Phân trang không xác định thứ tự'] },
  { g: 'Kafka nâng cao', items: ['Kafka consumer', 'Kafka Streams', 'Outbox và exactly-once'] },
  { g: 'Token và đồng thời', items: ['Refresh token rotation', 'Lưu token phía client', 'Thread, green thread, event loop', 'Blocking và non-blocking I/O, backpressure'] },
];

// Trạng thái tích luỹ của cảnh sau từng bước
export function states(L) {
  if (L.kind === 'flow') return flowStates(L);
  let cur = {};
  L.objs.forEach((o) => (cur[o.id] = { p: o.p, d: o.d, c: o.c, o: o.o ?? 1, t: o.t || '' }));
  return L.steps.map((s) => {
    const nx = {};
    for (const k in cur) nx[k] = { ...cur[k] };
    for (const k in s.set || {}) if (nx[k]) Object.assign(nx[k], s.set[k]);
    cur = nx;
    return nx;
  });
}

export const mapOf = (L) => L.map;

// Bài dạng sơ đồ luồng: cộng dồn thuộc tính của nút, đường nối, khung; _s là thứ chỉ thuộc cảnh đó
function flowStates(L) {
  let cur = {};
  [...(L.groups || []), ...(L.links || []), ...(L.nodes || [])].forEach((o) => (cur[o.id] = { ...o, o: o.o ?? 1 }));
  return L.steps.map((s) => {
    const nx = {};
    for (const k in cur) nx[k] = { ...cur[k] };
    for (const k in s.set || {}) if (nx[k]) Object.assign(nx[k], s.set[k]);
    cur = nx;
    return { ...nx, _s: { tag: s.tag, head: s.head, note: s.note, focus: s.focus } };
  });
}

export function flowDef(L) {
  return { kind: 'flow', groups: L.groups, links: L.links, nodes: L.nodes, legend: L.legend, legendNames: L.legendNames };
}

// Tên cảnh ghi ngay trong dữ liệu bài thì dùng tên đó
for (const L of LESSONS) if (L.steps.every((s) => s.name)) TITLES[L.id] = L.steps.map((s) => s.name);
