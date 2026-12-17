// Bài từ sync sang async dạng sơ đồ luồng: bảng jobs, worker, SKIP LOCKED, heartbeat, reaper, checkpoint, idempotent.
import { hide, merge, show } from './util.js';

// Một dòng trong bảng jobs: id, status, worker, heartbeat, attempts
const R = (id, st, w = '—', hb = '—', n = 0, tone) => ({ c: [id, st, w, hb, String(n)], tone });

export const syncToAsync = {
  id: 'sync-sang-async',
  kind: 'flow',
  m: 'job',
  title: 'Từ sync sang async',
  sub: 'Đưa việc nặng ra khỏi request: bảng jobs, worker, SKIP LOCKED, heartbeat, reaper, checkpoint và API trạng thái.',
  min: 9,
  legend: ['req', 'res', 'data', 'read', 'err'],
  legendNames: { data: 'Ghi vào database', read: 'Worker lấy việc' },

  groups: [],

  nodes: [
    { id: 'cl', icon: 'client', x: 92, y: 262, t: 'Trình duyệt', s: 'người dùng' },
    { id: 'api', icon: 'server', x: 262, y: 262, t: 'API', s: 'web server' },
    {
      id: 'tb', icon: 'table', x: 540, y: 262, cw: 74, o: 0,
      cols: ['id', 'status', 'worker', 'heartbeat', 'attempts'],
      rows: [R('#77', 'pending')],
      t: 'Bảng jobs', s: 'trong Postgres',
    },
    { id: 'rp', icon: 'box', g: 'clock', tint: '#7c55c9', x: 540, y: 146, w: 190, h: 54, t: 'Reaper', s: 'chạy mỗi phút', o: 0 },
    { id: 'w1', icon: 'box', g: 'gear', tint: '#2f6fd0', x: 850, y: 210, w: 160, t: 'Worker 1', o: 0 },
    { id: 'w2', icon: 'box', g: 'gear', tint: '#2f6fd0', x: 850, y: 316, w: 160, t: 'Worker 2', o: 0 },
  ],

  links: [
    { id: 'Lca', a: 'cl', b: 'api', k: 'req' },
    { id: 'Lat', a: 'api', b: 'tb', k: 'data', o: 0 },
    { id: 'Lt1', a: 'tb', b: 'w1', k: 'read', o: 0 },
    { id: 'Lt2', a: 'tb', b: 'w2', k: 'read', o: 0 },
    { id: 'Lrp', a: 'rp', b: 'tb', k: 'data', dash: true, o: 0 },
  ],

  steps: [
    {
      name: 'Bấm xuất, chờ mãi',
      tag: 'Vấn đề',
      head: 'Việc nặng chạy ngay trong request',
      say: 'Người dùng bấm xuất báo cáo năm tháng. Server đọc dữ liệu, dựng file, mất hai phút, và làm tất cả ngay trong request đó. Load balancer phía trước thường cắt kết nối sau khoảng sáu mươi giây. Người dùng thấy lỗi, còn server vẫn cặm cụi chạy tới cuối, làm ra một file không ai nhận.',
      set: { api: { st: 'warn', b: 'chạy 2 phút' }, cl: { s: 'đang chờ…' } },
      go: [
        { a: 'cl', b: 'api', k: 'req', t: 'xuất báo cáo', n: 1 },
        { a: 'api', b: 'cl', k: 'err', t: 'hết giờ ở 60 giây', n: 2, d: 900 },
      ],
      note: [{ at: [262, 410], t: 'Người dùng thấy lỗi, server vẫn chạy tiếp', tone: 'bad', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Bấm lại',
      tag: 'Lỗi hay gặp',
      head: 'Bấm lại: hai bản cùng chạy',
      say: 'Thấy lỗi, người dùng bấm lại. Giờ có hai bản cùng chạy, mỗi bản giữ một luồng xử lý và một kết nối database. Vài chục người làm vậy cùng lúc là hết kết nối, và cả những trang nhẹ cũng chậm theo. Code không sai. Cái sai là để một việc dài nằm trong request.',
      set: { api: { st: 'bad', b: '2 bản cùng chạy' }, cl: { s: 'bấm lại' } },
      go: [{ a: 'cl', b: 'api', k: 'req', t: 'bấm lại', n: 1 }],
      note: [{ at: [262, 410], t: 'Mỗi lần bấm lại giữ thêm một kết nối DB', tone: 'bad', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Gửi đồ, nhận phiếu',
      tag: 'Ví von',
      head: 'API ghi việc vào bảng, trả mã ngay',
      say: 'Hãy nghĩ tới tiệm giặt: bạn gửi đồ, nhận phiếu rồi về, chứ không đứng chờ. API làm y như vậy. Nó ghi một dòng vào bảng jobs với trạng thái pending, rồi trả ngay mã 202 kèm job_id. Cả request chỉ mất vài mili giây. Phần nặng để người khác làm.',
      set: merge(show('tb', 'Lat'), {
        api: { st: undefined, b: undefined },
        cl: { s: 'giữ job_id 77' },
        tb: { rows: [R('#77', 'pending', '—', '—', 0, 'warn')] },
      }),
      go: [
        { a: 'cl', b: 'api', k: 'req', t: 'xuất báo cáo', n: 1 },
        { a: 'api', b: 'tb', k: 'data', t: 'INSERT pending', n: 2 },
        { a: 'api', b: 'cl', k: 'res', t: '202 · job 77', n: 3 },
      ],
      note: [{ at: [540, 410], t: 'Request xong trong vài mili giây', tone: 'ok', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Worker lấy việc',
      tag: 'Cơ chế',
      head: 'Worker chạy riêng, tự lấy việc trong bảng',
      say: 'Worker là một tiến trình riêng, chạy một vòng lặp: hỏi bảng jobs xem có việc pending không, có thì nhận một việc, đổi sang running, rồi làm. API và worker tách nhau, nên việc nặng không làm chậm request của người khác, và việc nhiều thì chỉ cần thêm worker.',
      set: merge(show('w1', 'w2', 'Lt1', 'Lt2'), {
        cl: { s: 'người dùng' },
        w1: { s: 'nhận #77' },
        w2: { s: 'chờ việc' },
        tb: { rows: [R('#77', 'running', 'w1', '10:00:00', 1, 'info'), R('#78', 'pending')] },
      }),
      go: [
        { a: 'w1', b: 'tb', k: 'req', t: 'có việc không?', n: 1 },
        { a: 'tb', b: 'w1', k: 'read', t: '#77', n: 2 },
      ],
      note: [{ at: [540, 410], t: 'Thêm worker khi việc nhiều', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Hai worker lấy trùng',
      tag: 'Lỗi hay gặp',
      head: 'Cả hai cùng thấy #77, cả hai cùng làm',
      say: 'Lỗi hay gặp nhất khi tự viết: worker chạy SELECT lấy dòng pending đầu tiên, xong mới UPDATE sang running. Giữa hai câu lệnh đó, worker 2 cũng đọc thấy đúng dòng 77. Cả hai cùng làm, và người dùng nhận hai file, hay khách nhận hai email.',
      set: {
        w1: { st: 'bad', b: '#77', s: undefined },
        w2: { st: 'bad', b: '#77', s: undefined },
        tb: { rows: [R('#77', 'pending', '—', '—', 0, 'bad'), R('#78', 'pending')] },
      },
      focus: ['tb', 'w1', 'w2'],
      go: [
        { a: 'tb', b: 'w1', k: 'read', t: '#77', n: 1 },
        { a: 'tb', b: 'w2', k: 'read', t: '#77', with: true },
      ],
      note: [{ at: [540, 410], t: 'SELECT rồi mới UPDATE: hở một khe', tone: 'bad', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'SKIP LOCKED',
      tag: 'Cách sửa',
      head: 'Khoá dòng ngay khi lấy, worker khác bỏ qua',
      say: 'Cách sửa: lấy việc và khoá dòng trong cùng một câu lệnh, bằng SELECT FOR UPDATE SKIP LOCKED. Dòng đang bị worker 1 khoá thì worker 2 bỏ qua và lấy dòng kế tiếp. Không ai phải chờ ai, và không ai lấy trùng. Postgres có từ bản 9.5, MySQL có từ bản 8.0.',
      set: {
        w1: { st: 'ok', b: '#77' },
        w2: { st: 'ok', b: '#78' },
        tb: { rows: [R('#77', 'running', 'w1', '10:00:00', 1, 'info'), R('#78', 'running', 'w2', '10:00:00', 1, 'info')] },
      },
      go: [
        { a: 'tb', b: 'w1', k: 'read', t: '#77', n: 1 },
        { a: 'tb', b: 'w2', k: 'read', t: '#78', with: true },
      ],
      note: [{ at: [540, 410], t: 'FOR UPDATE SKIP LOCKED', tone: 'ok', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Nhịp tim',
      tag: 'Cơ chế',
      head: 'Worker báo mình còn sống mỗi 30 giây',
      say: 'Việc đang chạy thì ta cần biết worker còn sống không. Worker cập nhật cột heartbeat mỗi ba mươi giây. Đó chỉ là một câu UPDATE nhỏ, nhưng là bằng chứng duy nhất cho thấy việc vẫn đang được làm.',
      set: {
        w1: { st: undefined, s: 'đang làm #77' },
        w2: { st: undefined, s: 'đang làm #78' },
        tb: { rows: [R('#77', 'running', 'w1', '10:00:30', 1, 'info'), R('#78', 'running', 'w2', '10:00:30', 1, 'info')] },
      },
      go: [
        { a: 'w1', b: 'tb', k: 'data', t: 'heartbeat', n: 1 },
        { a: 'w2', b: 'tb', k: 'data', t: 'heartbeat', with: true },
      ],
    },
    {
      name: 'Worker chết',
      tag: 'Lỗi hay gặp',
      head: 'Worker chết, việc kẹt ở running mãi',
      say: 'Rồi đội deploy bản mới, hoặc worker 1 hết bộ nhớ và bị tắt giữa chừng. Dòng 77 vẫn ghi running, nên không worker nào lấy lại. Người dùng chờ mãi một file không bao giờ tới, và không có lỗi nào được ghi lại, vì không còn ai để ghi.',
      set: merge(hide('Lt1'), {
        w1: { st: 'bad', b: 'bị tắt', s: undefined, o: 0.5 },
        tb: { rows: [R('#77', 'running', 'w1', '10:00:30', 1, 'bad'), R('#78', 'running', 'w2', '10:03:00', 1, 'info')] },
      }),
      go: [{ a: 'w2', b: 'tb', k: 'data', t: 'heartbeat', n: 1 }],
      note: [{ at: [540, 410], t: '#77: nhịp tim dừng ở 10:00:30', tone: 'bad', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Reaper',
      tag: 'Cách sửa',
      head: 'Reaper trả việc mất chủ về pending',
      say: 'Cách sửa là một tiến trình nhỏ tên reaper, chạy mỗi phút. Nó tìm việc running có heartbeat cũ hơn hai phút, trả về pending và tăng số lần thử. Ngưỡng hai phút phải lớn hơn vài nhịp tim, để một lần mạng chậm không bị coi là chết.',
      set: merge(show('rp', 'Lrp'), {
        tb: { rows: [R('#77', 'pending', '—', '—', 1, 'warn'), R('#78', 'running', 'w2', '10:03:00', 1, 'info')] },
      }),
      go: [{ a: 'rp', b: 'tb', k: 'data', t: 'heartbeat cũ quá 2 phút?', n: 1 }],
      note: [{ at: [540, 410], t: '#77 về pending, chờ người nhận', tone: 'warn', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Checkpoint',
      tag: 'Cơ chế',
      head: 'Lưu đã làm tới đâu, người sau làm tiếp',
      say: 'Worker 2 xong việc 78 và nhận lại việc 77. Nếu việc dài cả tiếng thì làm lại từ đầu rất phí. Nên mỗi lần gửi heartbeat, worker lưu luôn checkpoint, ví dụ đã xuất xong tới dòng bốn mươi nghìn. Người nhận sau đọc checkpoint và làm tiếp từ đó.',
      set: merge(hide('Lrp'), {
        w2: { st: 'ok', b: '#77', s: 'tiếp từ dòng 40.000' },
        tb: { rows: [R('#77', 'running', 'w2', '10:05:00', 2, 'info'), R('#78', 'done', 'w2', '10:04:40', 1, 'ok')] },
      }),
      go: [{ a: 'tb', b: 'w2', k: 'read', t: '#77 · từ 40.000', n: 1 }],
      note: [{ at: [540, 410], t: 'Không checkpoint: làm lại từ dòng 1', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Idempotent',
      tag: 'Lỗi hay gặp',
      head: 'Chạy lại một bước phải an toàn',
      say: 'Chú ý: phần làm sau lần checkpoint cuối sẽ bị làm lại. Ghi lại một đoạn file thì không sao, nhưng gửi email hay trừ tiền thì khách bị hai lần. Mỗi bước phải chạy lại được an toàn, gọi là idempotent: ghi kèm một khoá duy nhất, hoặc kiểm tra đã gửi chưa rồi mới gửi.',
      set: { w2: { st: 'warn', b: 'làm lại một đoạn' } },
      note: [{ at: [540, 410], t: 'Chạy hai lần, kết quả như một lần', tone: 'warn', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Hỏi trạng thái',
      tag: 'Cơ chế',
      head: 'Trình duyệt hỏi tiến độ bằng job_id',
      say: 'Trong lúc đó, trình duyệt hỏi GET jobs 77 vài giây một lần, và nhận lại trạng thái: pending, running kèm phần trăm, done kèm link tải, hoặc failed kèm lý do. Người dùng thấy thanh tiến độ, và có thể đóng tab rồi quay lại sau.',
      set: { w2: { st: undefined, b: '#77' }, cl: { s: 'running 65%' } },
      go: [
        { a: 'cl', b: 'api', k: 'req', t: 'GET /jobs/77', n: 1 },
        { a: 'tb', b: 'api', k: 'read', t: 'status', n: 2 },
        { a: 'api', b: 'cl', k: 'res', t: 'running · 65%', n: 3 },
      ],
    },
    {
      name: 'Việc lỗi mãi',
      tag: 'Lỗi hay gặp',
      head: 'Việc lỗi mãi thì đừng thử lại mãi',
      say: 'Có việc luôn lỗi, ví dụ dữ liệu đầu vào hỏng. Reaper trả về, worker nhận, lại lỗi, cứ thế mãi, chiếm chỗ của việc khác. Hãy đặt giới hạn số lần thử, ví dụ năm lần, mỗi lần chờ lâu hơn lần trước. Quá giới hạn thì chuyển sang failed, ghi lý do, và báo cho người dùng.',
      set: {
        cl: { s: 'người dùng' },
        w2: { b: undefined, s: undefined },
        tb: { rows: [R('#77', 'done', 'w2', '10:09:10', 2, 'ok'), R('#78', 'done', 'w2', '10:04:40', 1, 'ok'), R('#79', 'failed', 'w1', '10:12:00', 5, 'bad')] },
      },
      note: [{ at: [540, 418], t: '#79: thử 5 lần, chuyển failed', tone: 'bad', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Bốn con số nên vẽ lên dashboard',
      say: 'Bốn con số nên theo dõi. Việc pending lâu nhất đã chờ bao lâu: tăng dần là thiếu worker. Số việc running mà heartbeat cũ: khác không là reaper không chạy. Số việc failed mỗi giờ. Và thời gian chạy của chín mươi lăm phần trăm số việc, để biết khi nào việc bắt đầu chậm đi.',
      set: { w1: { o: 0 } },
      note: [
        { at: [540, 392], t: 'Pending lâu nhất · running mà tim ngừng', tone: 'info', dy: 0, line: false, max: 44 },
        { at: [540, 436], t: 'Failed mỗi giờ · thời gian chạy p95', tone: 'info', dy: 0, line: false, max: 44 },
      ],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Request ghi phiếu, worker làm, reaper dọn',
      say: 'Tóm lại. Request chỉ ghi việc và trả job_id. Worker nhận việc bằng SKIP LOCKED, gửi heartbeat và lưu checkpoint. Reaper trả việc mất chủ về hàng đợi. Mỗi bước idempotent, có giới hạn số lần thử, và có API trạng thái để người dùng khỏi phải chờ.',
      set: { w2: { st: undefined, s: undefined } },
      go: [
        { a: 'api', b: 'tb', k: 'data', t: 'INSERT', n: 1 },
        { a: 'tb', b: 'w2', k: 'read', t: 'SKIP LOCKED', n: 2 },
      ],
      note: [{ at: [540, 418], t: 'Ghi việc · nhận việc · dọn việc kẹt', tone: 'ok', dy: 0, line: false, max: 40 }],
    },
  ],

  keys: [
    'Việc dài hơn vài giây thì đưa ra khỏi request: API ghi job rồi trả 202 kèm job_id.',
    'Lấy việc bằng SELECT … FOR UPDATE SKIP LOCKED để hai worker không nhận trùng.',
    'Worker gửi heartbeat định kỳ; reaper trả việc có heartbeat cũ về pending.',
    'Lưu checkpoint để người sau làm tiếp, và mọi bước phải idempotent.',
    'Giới hạn số lần thử, chờ lâu dần, quá giới hạn thì chuyển failed.',
    'Theo dõi tuổi việc pending, việc running mà heartbeat cũ, số failed và thời gian chạy p95.',
  ],
  code: `-- Bảng việc
CREATE TABLE jobs (
  id           bigserial PRIMARY KEY,
  status       text NOT NULL DEFAULT 'pending',  -- pending, running, done, failed
  locked_by    text,
  heartbeat_at timestamptz,
  attempts     int NOT NULL DEFAULT 0,
  run_after    timestamptz NOT NULL DEFAULT now(),
  checkpoint   jsonb,
  error        text
);

-- Worker nhận việc, không tranh nhau
UPDATE jobs
SET status = 'running', locked_by = $1, heartbeat_at = now(), attempts = attempts + 1
WHERE id = (
  SELECT id FROM jobs
  WHERE status = 'pending' AND run_after <= now()
  ORDER BY id
  FOR UPDATE SKIP LOCKED
  LIMIT 1
)
RETURNING *;

-- Heartbeat kèm checkpoint, mỗi 30 giây
UPDATE jobs SET heartbeat_at = now(), checkpoint = $2 WHERE id = $1 AND locked_by = $3;

-- Reaper, mỗi phút: trả việc mất chủ, chờ lâu dần, quá 5 lần thì failed
UPDATE jobs
SET status = CASE WHEN attempts >= 5 THEN 'failed' ELSE 'pending' END,
    locked_by = NULL,
    run_after = now() + attempts * interval '1 minute'
WHERE status = 'running'
  AND heartbeat_at < now() - interval '2 minutes';`,
  quiz: [
    {
      q: 'Vì sao không nên chạy việc xuất báo cáo hai phút ngay trong request?',
      a: ['Bị cắt kết nối, người dùng bấm lại, chạy trùng', 'Trong request không giữ được kết nối database', 'Trình duyệt không tải được file lớn qua HTTP'],
      k: 0,
      why: 'Request dài bị cắt giữa chừng, nhưng server vẫn làm, và mỗi lần bấm lại giữ thêm một luồng và một kết nối.',
    },
    {
      q: 'FOR UPDATE SKIP LOCKED giúp gì?',
      a: ['Ghi nhanh hơn vì database bỏ qua khoá dòng', 'Worker không nhận trùng việc và không chờ nhau', 'Tự xoá các việc đã quá hạn ra khỏi bảng'],
      k: 1,
      why: 'Dòng đang bị worker khác khoá sẽ bị bỏ qua thay vì phải chờ.',
    },
    {
      q: 'Reaper dựa vào gì để biết worker đã chết?',
      a: ['CPU của máy worker tụt về 0 phần trăm', 'Số dòng pending trong bảng tăng đột ngột', 'Heartbeat của việc đã cũ quá ngưỡng'],
      k: 2,
      why: 'Worker còn sống thì heartbeat luôn được cập nhật đều đặn.',
    },
  ],
};
