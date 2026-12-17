// Bài đánh index trên PostgreSQL dạng sơ đồ luồng: index scan, bitmap scan, INCLUDE, NULLS LAST, EXPLAIN (ANALYZE, BUFFERS).
import { hide, merge, show } from './util.js';

const page = (i, x) => ({ id: 'h' + i, icon: 'page', tag: 'heap', x, y: 200, t: 'trang ' + i });
const UID = [{ c: ['42', '(4,1)'] }, { c: ['42', '(1,3)'] }, { c: ['42', '(4,2)'] }, { c: ['42', '(2,5)'] }, { c: ['43', '(3,1)'] }];
const UIDHI = UID.map((r, i) => (i < 4 ? { ...r, tone: 'ok' } : r));
const INC = [
  { c: ['42', 'paid'], tone: 'ok' },
  { c: ['42', 'new'], tone: 'ok' },
  { c: ['42', 'paid'], tone: 'ok' },
  { c: ['42', 'done'], tone: 'ok' },
  { c: ['43', 'new'] },
];
const SC_ASC = [{ c: ['40'] }, { c: ['75'] }, { c: ['98'] }, { c: ['NULL'], tone: 'warn' }];
const SC_BACK = [{ c: ['NULL'], tone: 'bad' }, { c: ['98'] }, { c: ['75'] }, { c: ['40'] }];
const SC_FIX = [{ c: ['98'], tone: 'ok' }, { c: ['75'], tone: 'ok' }, { c: ['40'], tone: 'ok' }, { c: ['NULL'] }];
const BM = [{ c: ['1', 'yes'], tone: 'ok' }, { c: ['2', 'yes'], tone: 'ok' }, { c: ['3', 'no'] }, { c: ['4', 'yes'], tone: 'ok' }];
const clearPages = { h1: { st: undefined, b: undefined, o: 1 }, h2: { st: undefined, b: undefined, o: 1 }, h3: { st: undefined, b: undefined, o: 1 }, h4: { st: undefined, b: undefined, o: 1 } };

export const indexPostgres = {
  id: 'index-postgres',
  kind: 'flow',
  m: 'db',
  title: 'Đánh index trên PostgreSQL',
  sub: 'Index scan, bitmap scan, INCLUDE, NULLS LAST và cách đọc EXPLAIN (ANALYZE, BUFFERS).',
  min: 9,
  legend: ['req', 'read', 'data', 'err'],
  legendNames: { req: 'Query đi tìm', read: 'Ghé trang heap', data: 'Trả kết quả', err: 'Đọc thừa' },

  groups: [],

  nodes: [
    { id: 'q', icon: 'box', g: 'code', tint: '#2f6fd0', x: 150, y: 140, w: 230, h: 58, t: 'Đơn của user 42', s: 'WHERE user_id = 42' },
    { id: 'idx', icon: 'table', x: 150, y: 330, cw: 78, cols: ['user_id', 'ctid'], rows: UID, t: 'Index (user_id)' },
    page(1, 440),
    page(2, 570),
    page(3, 700),
    page(4, 830),
    { id: 'bm', icon: 'table', x: 640, y: 390, cw: 70, cols: ['page', 'read'], rows: BM, o: 0 },
    { id: 'res', icon: 'box', g: 'check', tint: '#1f9a5b', x: 410, y: 410, w: 170, h: 54, t: 'Kết quả', s: '4 dòng', o: 0 },
    { id: 'srt', icon: 'box', g: 'gear', tint: '#d8453f', x: 820, y: 400, w: 160, h: 54, t: 'Sort', s: 'sắp xếp riêng', o: 0 },
  ],

  links: [
    { id: 'Lqi', a: 'q', b: 'idx', k: 'req' },
    { id: 'Lir', a: 'idx', b: 'res', k: 'data', o: 0 },
  ],

  steps: [
    {
      name: 'Lúc nhanh lúc chậm',
      tag: 'Vấn đề',
      head: 'Cùng một index, lấy ít dòng thì nhanh, lấy nhiều thì chậm',
      say: 'Bảng orders có index trên user id. Lấy đơn của một user ít mua thì mất vài mili giây. Lấy đơn của một khách sỉ có năm mươi nghìn đơn thì chậm hơn cả quét hết bảng. Cùng một index, cùng một câu query. Muốn hiểu vì sao, phải biết PostgreSQL có mấy cách dùng index.',
      set: { q: { st: 'warn', b: '50 nghìn dòng' } },
      go: [{ a: 'q', b: 'idx', k: 'req', t: 'user_id = 42', n: 1 }],
    },
    {
      name: 'Mục lục và kệ sách',
      tag: 'Ví von',
      head: 'Mượn vài cuốn thì tra từng cuốn, mượn cả trăm cuốn thì đánh dấu kệ trước',
      say: 'Hình dung thư viện. Mục lục ghi mỗi cuốn nằm ở kệ nào. Mượn ba cuốn thì tra mục lục, đi lấy từng cuốn là xong. Mượn hai trăm cuốn mà cứ tra một cuốn đi một chuyến thì chạy qua chạy lại mỏi chân. Khôn hơn là tra hết mục lục trước, đánh dấu những kệ cần ghé, rồi đi một vòng từ đầu đến cuối.',
      set: { q: { st: undefined, b: undefined } },
    },
    {
      name: 'Index scan',
      tag: 'Cơ chế',
      head: 'Index scan: theo thứ tự index, mỗi dòng ghé heap một lần',
      say: 'Cách thứ nhất là index scan. PostgreSQL đọc index theo thứ tự, gặp dòng nào khớp thì lấy CTID, tức địa chỉ trang và ô, rồi nhảy về heap đọc đúng dòng đó. Dòng đầu ở trang bốn, dòng sau ở trang một, rồi lại trang bốn. Lấy vài dòng thì cách này nhanh nhất.',
      set: { idx: { rows: UIDHI, b: 'theo thứ tự' } },
      go: [
        { a: 'idx', b: 'h4', k: 'read', t: '(4,1)', n: 1 },
        { a: 'idx', b: 'h1', k: 'read', t: '(1,3)', n: 2, d: 500 },
        { a: 'idx', b: 'h4', k: 'read', t: '(4,2)', n: 3, d: 1000 },
        { a: 'idx', b: 'h2', k: 'read', t: '(2,5)', n: 4, d: 1500 },
      ],
    },
    {
      name: 'Nhảy qua lại',
      tag: 'Lỗi hay gặp',
      head: 'Lấy nhiều dòng bằng index scan: đọc đi đọc lại cùng một trang',
      say: 'Với năm mươi nghìn dòng rải khắp bảng, index scan nhảy qua lại liên tục, và một trang có thể bị đọc lại nhiều lần. Mỗi lần nhảy là một lần đọc ngẫu nhiên. Trang không có sẵn trong RAM thì phải đọc từ đĩa, nên tổng thời gian còn tệ hơn đọc tuần tự cả bảng.',
      set: { h4: { st: 'warn', b: 'đọc 2 lần' }, h1: { st: 'warn' }, h2: { st: 'warn' } },
      go: [
        { a: 'idx', b: 'h4', k: 'err', t: 'lại trang 4', fast: true },
        { a: 'idx', b: 'h1', k: 'err', fast: true, d: 250 },
        { a: 'idx', b: 'h4', k: 'err', fast: true, d: 500 },
        { a: 'idx', b: 'h2', k: 'err', fast: true, d: 750 },
      ],
    },
    {
      name: 'Bitmap index scan',
      tag: 'Cơ chế',
      head: 'Bitmap index scan: đọc hết index, đánh dấu trang cần đọc',
      say: 'Cách thứ hai là bitmap scan, chia làm hai bước. Bước một, bitmap index scan đọc hết các mục khớp trong index nhưng chưa đụng vào heap. Nó chỉ ghi lại những trang nào có dòng cần lấy vào một bảng đánh dấu gọi là bitmap. Ở đây là trang một, hai và bốn. Trang ba không có dòng nào nên bỏ qua.',
      set: merge(clearPages, { idx: { b: undefined }, bm: { o: 1, st: 'info', b: 'bitmap' } }),
      go: [{ a: 'idx', b: 'bm', k: 'req', t: 'đánh dấu trang', n: 1 }],
    },
    {
      name: 'Bitmap heap scan',
      tag: 'Cơ chế',
      head: 'Bitmap heap scan: đọc từng trang đúng một lần, theo thứ tự trên đĩa',
      say: 'Bước hai, bitmap heap scan đi một vòng qua các trang đã đánh dấu, theo đúng thứ tự trên đĩa, mỗi trang đọc đúng một lần. Đọc theo thứ tự thì đĩa làm việc nhẹ hơn nhiều. Cái giá là kết quả không còn theo thứ tự của index nữa, nên nếu query có ORDER BY thì phải sắp xếp thêm.',
      set: { h1: { st: 'ok' }, h2: { st: 'ok' }, h3: { o: 0.35 }, h4: { st: 'ok' } },
      go: [
        { a: 'bm', b: 'h1', k: 'read', t: 'trang 1', n: 1 },
        { a: 'bm', b: 'h2', k: 'read', t: 'trang 2', n: 2, d: 500 },
        { a: 'bm', b: 'h4', k: 'read', t: 'trang 4', n: 3, d: 1000 },
      ],
      note: [{ at: [820, 330], t: 'Mỗi trang đọc một lần', tone: 'ok', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Gộp nhiều index',
      tag: 'Cơ chế',
      head: 'Bitmap gộp được nhiều index bằng AND hoặc OR',
      say: 'Bitmap còn một điểm mạnh: gộp được nhiều index. Query lọc user id bằng bốn mươi hai và status bằng paid, mà có hai index riêng, thì PostgreSQL tạo hai bitmap rồi lấy phần chung, gọi là BitmapAnd. Với điều kiện OR thì lấy phần hợp, gọi là BitmapOr. Index scan thường chỉ dùng được một index.',
      set: { bm: { b: 'BitmapAnd' }, q: { s: "AND status = 'paid'" } },
      note: [{ at: [820, 330], t: 'Hai index, một bitmap', tone: 'info', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'INCLUDE',
      tag: 'Cách sửa',
      head: 'INCLUDE: cất thêm cột vào index để khỏi về heap',
      say: 'Cách thứ ba nhanh nhất là index-only scan: index có đủ mọi cột query cần, nên không phải ghé heap. Query chỉ lấy status theo user id. Tạo index trên user id và INCLUDE status. Cột status chỉ được cất ở trang lá của index, không làm khoá dài ra, không dùng để tìm. Như bài heap và VACUUM đã nói, trang phải được đánh dấu all visible thì mới bỏ qua heap được.',
      set: merge(show('Lir', 'res'), hide('bm'), clearPages, {
        h1: { o: 0.35 },
        h2: { o: 0.35 },
        h3: { o: 0.35 },
        h4: { o: 0.35 },
        q: { s: 'SELECT status', st: 'ok' },
        idx: { cols: ['user_id', 'status'], rows: INC, t: 'Index (user_id) INCLUDE (status)', st: 'ok', b: 'đủ cột' },
        res: { st: 'ok', s: 'không cần heap' },
      }),
      go: [{ a: 'idx', b: 'res', k: 'data', t: '4 dòng', n: 1 }],
    },
    {
      name: 'NULL nằm ở đâu',
      tag: 'Cơ chế',
      head: 'B-tree tăng dần mặc định đặt NULL ở cuối',
      say: 'Chuyển sang bảng điểm. Index trên cột score, mặc định sắp tăng dần và đặt NULL ở cuối. Đọc ngược index để lấy thứ tự giảm dần thì NULL lại nhảy lên đầu. Nghĩa là index score bình thường cho sẵn hai thứ tự: tăng dần NULL cuối, và giảm dần NULL đầu.',
      set: merge(hide('Lir', 'res'), {
        q: { t: 'Bảng xếp hạng', s: 'ORDER BY score', st: undefined },
        idx: { cols: ['score'], rows: SC_ASC, t: 'Index (score)', st: undefined, b: 'NULL ở cuối', cw: 90 },
      }),
    },
    {
      name: 'DESC NULLS LAST',
      tag: 'Lỗi hay gặp',
      head: 'ORDER BY score DESC NULLS LAST không khớp index: phải sắp xếp riêng',
      say: 'Bảng xếp hạng cần điểm cao nhất trước và người chưa có điểm xuống cuối: ORDER BY score DESC NULLS LAST. Đọc ngược index thì NULL lại ở đầu, không khớp. PostgreSQL đành đọc hết rồi sắp xếp riêng, và LIMIT mười cũng không cứu được. Trong EXPLAIN bạn sẽ thấy một nút Sort nằm trên index scan.',
      set: { q: { s: 'DESC NULLS LAST LIMIT 10', st: 'warn' }, idx: { rows: SC_BACK, st: 'bad', b: 'đọc ngược' }, srt: { o: 1, st: 'bad' } },
      go: [{ a: 'idx', b: 'srt', k: 'err', t: 'sắp xếp lại', n: 1 }],
    },
    {
      name: 'Index đúng chiều',
      tag: 'Cách sửa',
      head: 'Tạo index đúng chiều và đúng chỗ của NULL',
      say: 'Cách sửa là tạo index với đúng thứ tự query cần: score DESC NULLS LAST. Giờ index đã sắp sẵn điểm cao nhất ở đầu và NULL ở cuối. PostgreSQL đọc mười mục đầu rồi dừng, không cần nút Sort nữa. Quy tắc chung: chiều sắp xếp và vị trí NULL của index phải khớp ORDER BY.',
      set: merge(show('Lir', 'res'), hide('srt'), {
        q: { st: 'ok' },
        idx: { rows: SC_FIX, st: 'ok', t: 'Index (score DESC NULLS LAST)', b: 'khớp' },
        res: { st: 'ok', s: 'top 10, khỏi sort', w: 190 },
      }),
      go: [{ a: 'idx', b: 'res', k: 'data', t: 'top 10', n: 1 }],
    },
    {
      name: 'EXPLAIN ANALYZE BUFFERS',
      tag: 'Cách phát hiện',
      head: 'EXPLAIN (ANALYZE, BUFFERS): xem số thật, không chỉ ước lượng',
      say: 'Muốn biết query thực sự đi đường nào, chạy EXPLAIN với ANALYZE và BUFFERS. Nhìn ba thứ. Một là tên nút: Index Scan, Bitmap Heap Scan hay Index Only Scan. Hai là so rows ước lượng với rows thực tế, lệch hàng chục lần thì planner đang đoán sai và có thể chọn sai đường. Ba là shared hit, số trang lấy từ RAM, so với read, số trang phải đọc từ đĩa.',
      set: merge(hide('Lir', 'res'), clearPages, {
        q: { t: 'EXPLAIN', s: '(ANALYZE, BUFFERS)', st: 'info', b: 'rows, hit, read' },
        idx: { cols: ['user_id', 'ctid'], rows: UIDHI, t: 'Index (user_id)', st: undefined, b: undefined, cw: 78 },
        h1: { st: 'ok', b: 'hit' },
        h2: { st: 'ok', b: 'hit' },
        h4: { st: 'warn', b: 'read' },
      }),
      go: [
        { a: 'idx', b: 'h1', k: 'read', t: 'RAM', n: 1 },
        { a: 'idx', b: 'h4', k: 'read', t: 'đĩa', n: 2, d: 600 },
      ],
      note: [{ at: [640, 400], t: 'Ước lượng lệch thật nhiều lần: chạy ANALYZE bảng', tone: 'warn', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Ít dòng: index scan. Nhiều dòng: bitmap. Đủ cột: index-only',
      say: 'Tóm lại. Lấy ít dòng thì index scan nhảy thẳng tới từng dòng. Lấy nhiều dòng rải rác thì bitmap scan đánh dấu trang rồi đọc mỗi trang một lần. Index có đủ cột nhờ INCLUDE thì index-only scan khỏi về heap. Thứ tự và vị trí NULL của index phải khớp ORDER BY. Và luôn kiểm bằng EXPLAIN ANALYZE BUFFERS, đừng đoán.',
      set: merge(clearPages, { q: { t: 'Đơn của user 42', s: 'WHERE user_id = 42', st: 'ok', b: undefined } }),
    },
  ],

  keys: [
    'Ít dòng: index scan. Nhiều dòng rải rác: bitmap scan, mỗi trang đọc một lần.',
    'Bitmap gộp được nhiều index bằng BitmapAnd và BitmapOr.',
    'INCLUDE giúp index-only scan mà không làm khoá to ra.',
    'Chiều sắp xếp và vị trí NULL của index phải khớp ORDER BY.',
    'EXPLAIN (ANALYZE, BUFFERS): so rows ước lượng với thực tế, xem shared hit và read.',
  ],
  code: `CREATE INDEX ON orders (user_id) INCLUDE (status);
CREATE INDEX ON players (score DESC NULLS LAST);

EXPLAIN (ANALYZE, BUFFERS)
SELECT status FROM orders WHERE user_id = 42;

-- Ước lượng lệch nhiều: cập nhật thống kê
ANALYZE orders;`,
  quiz: [
    {
      q: 'Khi nào PostgreSQL hay chọn bitmap scan thay vì index scan?',
      a: ['Khi lấy khá nhiều dòng rải nhiều trang', 'Khi chỉ lấy đúng một dòng theo khoá chính', 'Khi bảng không có index nào dùng được'],
      k: 0,
      why: 'Bitmap gom các trang cần đọc để đọc mỗi trang một lần theo thứ tự.',
    },
    {
      q: 'Cột trong INCLUDE dùng để làm gì?',
      a: ['Để tìm kiếm và sắp xếp theo cột đó', 'Có sẵn trong index cho index-only scan', 'Để bắt buộc giá trị của cột là unique'],
      k: 1,
      why: 'Cột INCLUDE chỉ nằm ở trang lá, không dùng để tìm hay sắp xếp.',
    },
    {
      q: 'Index (score) có sẵn, query ORDER BY score DESC NULLS LAST vẫn có nút Sort. Vì sao?',
      a: ['Đọc ngược index thì NULL nằm đầu, không khớp NULLS LAST', 'Index B-tree của PostgreSQL không đọc ngược được', 'Query thiếu LIMIT nên planner luôn chọn Sort'],
      k: 0,
      why: 'Index (score) cho sẵn ASC NULLS LAST và DESC NULLS FIRST; cần index score DESC NULLS LAST.',
    },
  ],
};
