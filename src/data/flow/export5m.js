// Bài export 5 triệu dòng dạng sơ đồ luồng: hết RAM, OFFSET chậm và lệch, keyset, stream, checkpoint, replica.
import { hide, merge, show } from './util.js';

const SKIP = (n) => Array.from({ length: n }, () => ({ v: 'x', tone: 'bad' }));
const TAKE = (n) => Array.from({ length: n }, () => ({ v: 'ok', tone: 'ok' }));
const LOT = (n, tone = 'info') => Array.from({ length: n }, () => ({ v: '5k', tone }));

export const export5m = {
  id: 'export-5-trieu-dong',
  kind: 'flow',
  m: 'job',
  title: 'Export 5 triệu dòng',
  sub: 'Xuất bảng lớn ra file mà không hết RAM, không chậm dần, không sót dòng: keyset, stream, checkpoint, replica.',
  min: 8,
  legend: ['data', 'read', 'res', 'err'],
  legendNames: { data: 'Dữ liệu chạy qua', read: 'Đọc checkpoint' },

  groups: [],

  nodes: [
    { id: 'db', icon: 'db', x: 110, y: 262, t: 'Bảng orders', s: '5 triệu dòng' },
    { id: 'wk', icon: 'box', g: 'gear', tint: '#2f6fd0', x: 390, y: 262, w: 180, t: 'Worker export' },
    { id: 'mem', icon: 'log', x: 390, y: 372, cap: 6, t: 'RAM', offs: false, arrow: false, items: [] },
    { id: 'scan', icon: 'log', x: 390, y: 150, cap: 8, t: 'Quét', offs: false, arrow: false, items: [], s: 'database đọc', o: 0 },
    { id: 'fl', icon: 'page', tag: 'csv', x: 690, y: 262, t: 'orders.csv', s: 'file kết quả', o: 0 },
    {
      id: 'ck', icon: 'table', x: 690, y: 136, cw: 96, o: 0,
      cols: ['export_jobs', 'last_id', 'status'],
      rows: [{ c: ['#12', '0', 'running'] }],
    },
  ],

  links: [
    { id: 'Ldw', a: 'db', b: 'wk', k: 'data' },
    { id: 'Lwf', a: 'wk', b: 'fl', k: 'data', o: 0 },
    { id: 'Lwc', a: 'wk', b: 'ck', k: 'data', dash: true, o: 0 },
  ],

  steps: [
    {
      name: 'Hết RAM',
      tag: 'Vấn đề',
      head: 'Một câu SELECT, nạp cả 5 triệu dòng',
      say: 'Yêu cầu: xuất năm triệu đơn hàng ra file CSV. Cách dễ nghĩ nhất là SELECT tất cả, nạp vào một danh sách, rồi mới ghi file. Năm triệu dòng, cộng thêm phần đối tượng mà ngôn ngữ lập trình bọc quanh mỗi dòng, dễ lên tới vài GB. Worker hết RAM và bị hệ điều hành tắt giữa chừng.',
      set: { wk: { st: 'bad', b: 'hết RAM' }, mem: { items: Array.from({ length: 6 }, () => ({ v: 'GB', tone: 'bad' })) } },
      go: [{ a: 'db', b: 'wk', k: 'data', t: '5 triệu dòng', n: 1 }],
      note: [{ at: [390, 438], t: 'Bộ nhớ tăng theo số dòng', tone: 'bad', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Xúc từng xẻng',
      tag: 'Ví von',
      head: 'Đọc một lô, ghi một lô, rồi đọc tiếp',
      say: 'Chuyển một đống cát thì không ai bê cả đống một lần. Ta xúc từng xẻng, đổ xong rồi xúc tiếp. Export cũng vậy: đọc một lô năm nghìn dòng, ghi lô đó ra file, bỏ nó khỏi bộ nhớ, rồi đọc lô kế. Câu hỏi còn lại là lấy lô kế tiếp bằng cách nào.',
      set: { wk: { st: undefined, b: undefined }, mem: { items: LOT(1) } },
      go: [{ a: 'db', b: 'wk', k: 'data', t: 'lô 5.000 dòng', n: 1 }],
      note: [{ at: [390, 438], t: 'Mỗi lúc chỉ giữ một lô', tone: 'ok', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'OFFSET chậm dần',
      tag: 'Lỗi hay gặp',
      head: 'OFFSET: trang càng về sau càng chậm',
      say: 'Cách ai cũng nghĩ tới đầu tiên là LIMIT năm nghìn OFFSET n. Nhưng database không nhảy được tới dòng thứ bốn triệu. Nó phải đọc bốn triệu dòng đầu, vứt đi, rồi mới trả năm nghìn dòng sau. Lô đầu mất vài mili giây, lô cuối có thể mất vài giây, và cả việc export chậm dần.',
      set: merge(show('scan'), {
        scan: { items: [...SKIP(7), ...TAKE(1)], s: 'đọc 4 triệu dòng, vứt đi' },
        wk: { b: 'lô cuối: vài giây', st: 'warn' },
      }),
      go: [{ a: 'wk', b: 'db', k: 'data', t: 'OFFSET 4.000.000', n: 1, back: true }],
      note: [{ at: [690, 262], t: 'Đọc thừa tăng theo số trang', tone: 'bad', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'OFFSET sót dòng',
      tag: 'Lỗi hay gặp',
      head: 'Dữ liệu đổi giữa chừng: sót hoặc lặp dòng',
      say: 'OFFSET còn một lỗi khó thấy hơn. Trong lúc export chạy, có một đơn ở trang đầu bị xoá. Mọi dòng phía sau dịch lên một bậc, nên trang kế tiếp bỏ sót một đơn. Ngược lại, có đơn mới chen vào thì một đơn bị xuất hai lần. File trông đủ, nhưng tổng tiền lệch so với hệ thống.',
      set: {
        scan: {
          items: ['#1', '#2', { v: '#3', tone: 'bad' }, '#4', { v: '#6', tone: 'info' }, { v: '#7', tone: 'info' }, { v: '#8', tone: 'info' }, { v: '#9', tone: 'info' }],
          s: 'trang 2 bắt đầu từ #6',
          b: 'sót #5',
          st: 'bad',
        },
        wk: { b: undefined, st: undefined },
      },
      note: [{ at: [690, 262], t: '#3 bị xoá, #5 trượt sang trang trước', tone: 'bad', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Keyset',
      tag: 'Cách sửa',
      head: 'Keyset: nhớ id cuối, lấy tiếp từ đó',
      say: 'Cách sửa là keyset. Nhớ id cuối cùng của lô trước, lô sau lấy WHERE id lớn hơn id đó, ORDER BY id, LIMIT năm nghìn. Index trên id giúp database nhảy thẳng tới đúng chỗ, nên lô cuối nhanh như lô đầu. Có dòng bị xoá hay thêm ở phía trước cũng không làm lệch lô sau.',
      set: {
        scan: { items: TAKE(8), s: 'nhảy thẳng tới id > 4.000.000', b: undefined, st: 'ok' },
        wk: { b: 'lô nào cũng nhanh', st: 'ok' },
      },
      go: [
        { a: 'wk', b: 'db', k: 'data', t: 'id > 4.000.000', n: 1, back: true },
        { a: 'db', b: 'wk', k: 'data', t: 'lô 5.000 dòng', n: 2 },
      ],
      note: [{ at: [690, 262], t: 'Cần index trên cột sắp xếp', tone: 'ok', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Cột không duy nhất',
      tag: 'Lỗi hay gặp',
      head: 'Sắp theo cột trùng giá trị thì sót dòng',
      say: 'Keyset có một điều kiện: cột để sắp phải duy nhất. Sắp theo created_at mà hai đơn tạo cùng một giây rơi đúng vào ranh giới hai lô, thì lô sau dùng dấu lớn hơn sẽ bỏ qua đơn còn lại. Cách sửa: sắp theo cặp created_at và id, so sánh cả cặp, và có index trên cả hai cột.',
      set: {
        scan: {
          items: [...['#38', '#39', '#40'].map((v) => ({ v, tone: 'ok' })), { v: '#41', tone: 'ok' }, { v: '#42', tone: 'bad' }, ...['#43', '#44', '#45'].map((v) => ({ v, tone: 'ok' }))],
          s: '#41, #42 cùng tạo lúc 10:05:00',
          st: 'warn',
        },
        wk: { b: undefined, st: undefined },
      },
      note: [{ at: [690, 262], t: 'Sắp theo (created_at, id)', tone: 'warn', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Stream ra file',
      tag: 'Cơ chế',
      head: 'Đọc lô nào, ghi ra file lô đó',
      say: 'Ghép lại: đọc một lô, ghi ngay ra file, bỏ lô đó khỏi bộ nhớ, rồi đọc lô kế. RAM chỉ giữ một lô, dù bảng có năm triệu hay năm trăm triệu dòng. Cẩn thận với driver: nhiều driver mặc định nạp hết kết quả vào RAM, kể cả khi code của bạn lặp từng dòng.',
      set: merge(hide('scan'), show('fl', 'Lwf'), {
        scan: { st: undefined },
        mem: { items: LOT(1) },
        fl: { s: 'đang ghi' },
      }),
      go: [
        { a: 'db', b: 'wk', k: 'data', t: 'lô 5.000', n: 1 },
        { a: 'wk', b: 'fl', k: 'data', t: 'ghi', n: 2 },
        { a: 'db', b: 'wk', k: 'data', t: 'lô kế', n: 3 },
        { a: 'wk', b: 'fl', k: 'data', t: 'ghi', n: 4 },
      ],
      note: [{ at: [390, 438], t: 'RAM chỉ giữ một lô', tone: 'ok', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Checkpoint',
      tag: 'Cơ chế',
      head: 'Ghi file xong mới lưu checkpoint',
      say: 'Sau mỗi lô, khi dữ liệu đã ghi xong ra file, worker lưu checkpoint: id cuối cùng đã ghi. Thứ tự này quan trọng. Lưu checkpoint trước khi ghi xong thì lúc lỗi, lô đó coi như đã xong, và file thiếu năm nghìn dòng mà không ai biết.',
      set: merge(show('ck', 'Lwc'), { ck: { rows: [{ c: ['#12', '2.400.000', 'running'], tone: 'info' }] } }),
      go: [
        { a: 'wk', b: 'fl', k: 'data', t: 'ghi lô', n: 1 },
        { a: 'wk', b: 'ck', k: 'data', t: 'last_id = 2.400.000', n: 2 },
      ],
      note: [{ at: [390, 438], t: 'Ghi file trước, checkpoint sau', tone: 'warn', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Chạy tiếp',
      tag: 'Cơ chế',
      head: 'Worker mới đọc checkpoint, đi tiếp',
      say: 'Worker bị tắt khi đang ở dòng hai triệu tư. Worker mới đọc checkpoint, và tiếp tục với id lớn hơn hai triệu bốn trăm nghìn, không phải chạy lại cả năm triệu dòng. Để file không mất theo máy cũ, hãy ghi file lên kho lưu trữ như S3 theo từng phần, mỗi phần là vài lô.',
      set: { wk: { t: 'Worker export (mới)', b: 'tiếp từ 2.400.001', st: 'ok' } },
      go: [
        { a: 'ck', b: 'wk', k: 'read', t: 'last_id', n: 1 },
        { a: 'wk', b: 'db', k: 'data', t: 'id > 2.400.000', n: 2, back: true },
        { a: 'db', b: 'wk', k: 'data', t: 'lô kế', n: 3 },
      ],
      note: [{ at: [390, 438], t: 'Không làm lại từ dòng 1', tone: 'ok', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Đè database chính',
      tag: 'Lỗi hay gặp',
      head: 'Export chạy trên DB chính làm chậm người dùng',
      say: 'Export đọc rất nhiều dữ liệu, đẩy dữ liệu đang dùng ra khỏi bộ nhớ đệm của database, nên truy vấn của người dùng chậm theo. Hãy đọc từ replica, và nghỉ một chút giữa các lô nếu replica cũng đang bận. Nhớ rằng replica có thể chậm vài giây so với bản chính, nên số liệu là của vài giây trước.',
      set: {
        db: { t: 'Replica', s: 'bản sao chỉ đọc', tint: '#0e8f9e', b: 'dành cho export' },
        wk: { t: 'Worker export', b: undefined, st: undefined },
      },
      go: [{ a: 'db', b: 'wk', k: 'data', t: 'lô 5.000', n: 1 }],
      note: [{ at: [390, 438], t: 'DB chính để phục vụ người dùng', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Ba dấu hiệu export đang làm sai',
      say: 'Ba dấu hiệu nên để ý. Thời gian mỗi lô tăng dần theo số lô: đang dùng OFFSET. RAM của worker tăng theo số dòng đã đọc: không stream thật. Truy vấn của người dùng chậm đúng lúc export chạy: đang đọc từ database chính.',
      set: { db: { b: undefined } },
      note: [
        { at: [690, 392], t: 'Mỗi lô chậm dần: OFFSET', tone: 'info', dy: 0, line: false, max: 30 },
        { at: [690, 436], t: 'RAM tăng theo số dòng: chưa stream', tone: 'info', dy: 0, line: false, max: 34 },
      ],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Keyset, stream, checkpoint, đọc replica',
      say: 'Tóm lại. Đọc theo lô bằng keyset trên cột duy nhất có index. Đọc lô nào ghi lô đó, RAM chỉ giữ một lô. Ghi xong mới lưu checkpoint để chạy tiếp khi lỗi. Chạy trong job nền như bài trước, và đọc từ replica.',
      set: {
        fl: { s: 'xong', st: 'ok' },
        ck: { rows: [{ c: ['#12', '5.000.000', 'done'], tone: 'ok' }] },
      },
      go: [{ a: 'wk', b: 'fl', k: 'data', t: 'lô cuối', n: 1 }],
      note: [{ at: [390, 438], t: 'Lô cuối nhanh như lô đầu', tone: 'ok', dy: 0, line: false, max: 30 }],
    },
  ],

  keys: [
    'Đừng nạp cả kết quả vào RAM: đọc và ghi theo lô.',
    'OFFSET lớn chậm vì database phải đọc rồi vứt các dòng phía trước, và có thể sót hoặc lặp dòng khi dữ liệu thay đổi.',
    'Keyset: WHERE id > last_id ORDER BY id LIMIT n, trên cột duy nhất có index.',
    'Sắp theo cột có thể trùng thì dùng cặp (cột đó, id).',
    'Kiểm tra driver có thật sự stream không, hay đang nạp hết vào RAM.',
    'Ghi file xong mới lưu checkpoint; đọc từ replica để không đè database chính.',
  ],
  code: `-- Keyset: mỗi lô nhảy thẳng tới đúng chỗ qua index
SELECT id, user_id, total, created_at
FROM orders
WHERE id > :last_id
ORDER BY id
LIMIT 5000;

-- Sắp theo cột có thể trùng: so sánh cả cặp, index trên (created_at, id)
SELECT id, created_at, total
FROM orders
WHERE (created_at, id) > (:last_created_at, :last_id)
ORDER BY created_at, id
LIMIT 5000;

-- Ghi lô ra file xong mới lưu checkpoint
UPDATE export_jobs SET last_id = :max_id_cua_lo, heartbeat_at = now()
WHERE id = :job_id;`,
  quiz: [
    {
      q: 'Vì sao LIMIT 5000 OFFSET 4000000 chậm?',
      a: ['Vì máy database thiếu RAM để giữ cả bảng', 'Database vẫn phải đọc và bỏ qua 4 triệu dòng trước đó', 'Vì LIMIT 5000 quá nhỏ nên phải gọi nhiều lần'],
      k: 1,
      why: 'OFFSET không nhảy được tới vị trí; nó đếm và vứt từng dòng.',
    },
    {
      q: 'Keyset pagination cần điều kiện gì?',
      a: ['Bảng phải nhỏ hơn 1 triệu dòng mới chạy kịp', 'Bảng không được có index trên cột sắp xếp', 'Sắp theo cột có index và không trùng giá trị'],
      k: 2,
      why: 'Cột trùng giá trị ở ranh giới hai lô làm sót hoặc lặp dòng.',
    },
    {
      q: 'Nên lưu checkpoint lúc nào?',
      a: ['Sau khi lô đó đã ghi xong ra file', 'Trước khi bắt đầu đọc lô đó', 'Chỉ một lần khi export xong'],
      k: 0,
      why: 'Lưu trước khi ghi xong thì khi lỗi, lô đó bị coi là đã xong dù file chưa có.',
    },
  ],
};
