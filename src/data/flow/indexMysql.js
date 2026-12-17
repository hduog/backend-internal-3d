// Bài đánh index cho query thực tế (MySQL) dạng sơ đồ luồng: index ghép, filesort, quay về bảng, covering index, ICP, skip scan, EXPLAIN.
import { hide, merge, show } from './util.js';

const r = (c, tone) => ({ c, tone });
const GOOD = (hi) => [
  r(['41', '12-10', '7']),
  r(['42', '12-14', '93'], hi),
  r(['42', '12-15', '4410'], hi),
  r(['42', '12-16', '15'], hi),
  r(['43', '12-11', '88']),
];
const BYDATE = [
  r(['12-10', '41', '7']),
  r(['12-11', '43', '88']),
  r(['12-14', '42', '93'], 'warn'),
  r(['12-15', '42', '4410'], 'warn'),
  r(['12-16', '42', '15'], 'warn'),
];
const COVER = (tone) => [
  r(['41', '12-10', 'new']),
  r(['42', '12-14', 'paid'], tone),
  r(['42', '12-15', 'new'], tone === 'ok' ? 'ok' : tone === 'icp' ? 'bad' : tone),
  r(['42', '12-16', 'paid'], tone === 'icp' ? 'ok' : tone),
  r(['43', '12-11', 'done']),
].map((x, i) => (tone === 'icp' && i === 1 ? r(x.c, 'ok') : x));
const SKIP = [
  r(['done', '12-11', '88']),
  r(['new', '12-10', '7']),
  r(['new', '12-15', '4410'], 'ok'),
  r(['paid', '12-14', '93'], 'ok'),
  r(['paid', '12-16', '15'], 'ok'),
];

export const indexMysql = {
  id: 'index-mysql',
  kind: 'flow',
  m: 'db',
  title: 'Đánh index cho query thực tế',
  sub: 'Thứ tự cột, ORDER BY, điều kiện khoảng, covering index, ICP, skip scan và cách đọc EXPLAIN trong MySQL.',
  min: 10,
  legend: ['req', 'read', 'res', 'err'],
  legendNames: { req: 'Query đi tìm', read: 'Quay về bảng', res: 'Trả kết quả' },

  groups: [],

  nodes: [
    { id: 'q', icon: 'box', g: 'code', tint: '#2f6fd0', x: 150, y: 140, w: 230, h: 58, t: 'Đơn mới của user 42', s: 'ORDER BY created_at LIMIT 20' },
    {
      id: 'ix', icon: 'table', x: 450, y: 270, cw: 84,
      cols: ['user_id', 'created_at', 'id'], rows: GOOD(), t: 'Index (user_id, created_at)',
    },
    { id: 'tbl', icon: 'db', x: 800, y: 280, t: 'Bảng orders', s: 'đủ mọi cột' },
    { id: 'fs', icon: 'box', g: 'gear', tint: '#d8453f', x: 790, y: 140, w: 170, h: 54, t: 'Filesort', s: 'sắp xếp riêng', o: 0 },
    { id: 'res', icon: 'box', g: 'check', tint: '#1f9a5a', x: 150, y: 400, w: 190, h: 54, t: 'Kết quả', s: '20 dòng', o: 0 },
  ],

  links: [
    { id: 'Lqi', a: 'q', b: 'ix', k: 'req' },
    { id: 'Lit', a: 'ix', b: 'tbl', k: 'read', o: 0 },
    { id: 'Lir', a: 'ix', b: 'res', k: 'res', o: 0 },
    { id: 'Lif', a: 'ix', b: 'fs', k: 'err', o: 0 },
  ],

  steps: [
    {
      name: 'Có index mà vẫn chậm',
      tag: 'Vấn đề',
      head: 'Đã có index mà query vẫn mất hai giây',
      say: 'Trang lịch sử đơn hàng cần hai mươi đơn mới nhất của một người dùng. Bảng có index trên user id rồi, vậy mà với khách mua nhiều, query vẫn mất hai giây. Có index chưa đủ. Index phải khớp với cách query lọc, sắp xếp và lấy cột.',
      set: { q: { st: 'warn', b: '2 giây' } },
      note: [{ at: [790, 440], t: 'Có index chưa chắc đã nhanh', tone: 'bad', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Danh bạ họ tên',
      tag: 'Ví von',
      head: 'Danh bạ xếp theo họ, rồi theo tên',
      say: 'Hình dung danh bạ điện thoại xếp theo họ, cùng họ thì xếp theo tên. Tìm người họ Nguyễn tên An thì lật thẳng tới phần Nguyễn, rồi dò tới An. Nhưng tìm mọi người tên An, bất kể họ gì, thì danh bạ này không giúp được, phải lật hết. Index ghép cũng vậy: thứ tự cột quyết định nó giúp được câu hỏi nào.',
      set: { q: { st: undefined, b: undefined } },
      note: [{ at: [790, 440], t: 'Thứ tự cột = thứ tự họ rồi tên', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Index là danh sách đã sắp',
      tag: 'Cơ chế',
      head: 'Sắp theo user_id, cùng user thì theo created_at',
      say: 'Index ghép user id rồi created at là một danh sách đã sắp sẵn: trước hết theo user id, trong cùng một user thì theo thời gian tạo. Mọi đơn của user bốn mươi hai nằm liền nhau một đoạn, và trong đoạn đó đã xếp sẵn theo thời gian. Cột id ở cuối là khoá chính, InnoDB tự gắn vào để trỏ về bảng.',
      set: { ix: { rows: GOOD('info'), b: 'đã sắp sẵn' } },
    },
    {
      name: 'Nhảy thẳng, dừng sớm',
      tag: 'Cơ chế',
      head: 'Bằng ở cột đầu, sắp xếp ở cột sau: không phải sắp lại',
      say: 'Điều kiện user id bằng bốn mươi hai nhảy thẳng tới đoạn của user đó. ORDER BY created at được tặng kèm, vì đoạn đó đã đúng thứ tự. Đọc ngược từ cuối đoạn, lấy đủ hai mươi dòng là dừng, không cần đọc phần còn lại.',
      set: merge(show('res', 'Lir'), { ix: { st: 'ok', b: 'đúng thứ tự', rows: GOOD('ok') }, res: { st: 'ok' } }),
      go: [
        { a: 'q', b: 'ix', k: 'req', t: 'user_id = 42', n: 1 },
        { a: 'ix', b: 'res', k: 'res', t: '20 dòng, khỏi sắp', n: 2, d: 500 },
      ],
    },
    {
      name: 'Filesort',
      tag: 'Lỗi hay gặp',
      head: 'Index sai thứ tự: gom hết rồi sắp lại',
      say: 'Giờ đảo thứ tự: index created at rồi user id. Các đơn của user bốn mươi hai không còn nằm liền nhau mà rải khắp danh sách. MySQL phải gom mọi đơn của user đó, đưa qua một bước sắp xếp riêng gọi là filesort, rồi mới lấy hai mươi dòng đầu. Khách có một triệu đơn thì sắp một triệu dòng chỉ để lấy hai mươi.',
      set: merge(show('fs', 'Lif'), hide('Lir'), {
        ix: { cols: ['created_at', 'user_id', 'id'], rows: BYDATE, t: 'Index (created_at, user_id)', st: 'bad', b: 'sai thứ tự' },
        res: { st: undefined },
        fs: { st: 'bad', b: 'Using filesort' },
      }),
      go: [
        { a: 'ix', b: 'fs', k: 'err', t: '1 triệu dòng', n: 1 },
        { a: 'fs', b: 'res', k: 'res', t: 'lấy 20', n: 2, d: 600 },
      ],
    },
    {
      name: 'Điều kiện khoảng',
      tag: 'Lỗi hay gặp',
      head: 'Sau một cột so sánh khoảng, cột phía sau chỉ còn để lọc',
      say: 'Quy tắc đi kèm: cột nào đứng sau một điều kiện khoảng, như lớn hơn, nhỏ hơn, BETWEEN, thì không còn dùng để tìm nữa. Với index created at rồi user id, điều kiện created at lớn hơn hôm qua cắt ra một khoảng, nhưng trong khoảng đó user id lại nằm lộn xộn, nên chỉ lọc được từng dòng. Cột so sánh bằng phải đứng trước, cột khoảng hoặc ORDER BY đứng sau.',
      set: merge(hide('fs', 'Lif'), { ix: { b: 'chỉ lọc' } }),
      go: [{ a: 'q', b: 'ix', k: 'req', t: 'created_at > hôm qua', n: 1 }],
      note: [{ at: [790, 160], t: 'Bằng trước, khoảng và ORDER BY sau', tone: 'warn', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Quay về bảng',
      tag: 'Lỗi hay gặp',
      head: 'Thiếu cột: mỗi dòng một lần quay về bảng',
      say: 'Quay lại index đúng thứ tự. Query còn cần cột status và total, mà index phụ chỉ chứa cột của nó cộng khoá chính. Với mỗi dòng tìm được, MySQL phải cầm id quay về bảng, đi xuống cây khoá chính để lấy cả dòng. Hai mươi dòng thì không sao. Mười nghìn dòng là mười nghìn lần đọc ngẫu nhiên.',
      set: merge(show('Lit'), {
        ix: { cols: ['user_id', 'created_at', 'id'], rows: GOOD('info'), t: 'Index (user_id, created_at)', st: undefined, b: 'thiếu status' },
        tbl: { st: 'warn', b: 'tra từng dòng' },
      }),
      go: [
        { a: 'ix', b: 'tbl', k: 'read', t: 'id 93', n: 1 },
        { a: 'ix', b: 'tbl', k: 'read', t: 'id 4410', d: 350 },
        { a: 'ix', b: 'tbl', k: 'read', t: 'id 15', d: 700 },
      ],
    },
    {
      name: 'Covering index',
      tag: 'Cách sửa',
      head: 'Covering index: index chứa đủ mọi cột query cần',
      say: 'Thêm status vào cuối index. Giờ index chứa đủ mọi cột mà query cần, nên trả kết quả thẳng từ index, không phải quay về bảng. EXPLAIN hiện Using index ở cột Extra. Chỉ thêm những cột thật sự cần, vì index càng rộng thì mỗi lần ghi càng tốn.',
      set: merge(hide('Lit'), show('Lir'), {
        ix: { cols: ['user_id', 'created_at', 'status'], rows: COVER('ok'), t: 'Index (user_id, created_at, status)', st: 'ok', b: 'Using index' },
        tbl: { st: undefined, b: undefined },
        res: { st: 'ok' },
      }),
      go: [
        { a: 'q', b: 'ix', k: 'req', t: 'user_id = 42', n: 1 },
        { a: 'ix', b: 'res', k: 'res', t: 'đủ cột', n: 2, d: 500 },
      ],
    },
    {
      name: 'ICP',
      tag: 'Cơ chế',
      head: 'Index Condition Pushdown: lọc ngay trong index',
      say: 'Thêm điều kiện status bằng paid. Vì status nằm trong index, MySQL lọc luôn ở đây, bỏ những dòng không khớp trước khi quay về bảng. Đây gọi là Index Condition Pushdown, EXPLAIN hiện Using index condition. Dòng bị loại sớm là một lần đọc bảng được tiết kiệm.',
      set: { ix: { rows: COVER('icp'), b: 'Using index condition' }, res: { s: 'chỉ đơn paid' } },
      go: [
        { a: 'q', b: 'ix', k: 'req', t: "status = 'paid'", n: 1 },
        { a: 'ix', b: 'res', k: 'res', t: '2 dòng', n: 2, d: 500 },
      ],
    },
    {
      name: 'Skip scan',
      tag: 'Cơ chế',
      head: 'Skip scan: thiếu cột đầu vẫn dùng được, nếu cột đầu ít giá trị',
      say: 'Từ MySQL tám chấm không chấm mười ba có skip scan. Index status rồi created at, mà query chỉ lọc created at. Vì status chỉ có vài giá trị như new, paid, done, MySQL nhảy qua từng giá trị đó, tìm khoảng thời gian trong từng nhóm. Cột đầu có hàng triệu giá trị khác nhau thì cách này vô dụng.',
      set: merge(hide('Lir'), {
        ix: { cols: ['status', 'created_at', 'id'], rows: SKIP, t: 'Index (status, created_at)', st: 'info', b: 'nhảy 3 nhóm' },
        res: { st: undefined, s: '20 dòng' },
        q: { s: 'created_at từ 12-14' },
      }),
      go: [{ a: 'q', b: 'ix', k: 'req', t: 'created_at = 12-16', n: 1 }],
      note: [{ at: [790, 440], t: 'Chỉ đáng khi cột đầu có ít giá trị', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Đọc EXPLAIN',
      tag: 'Cách phát hiện',
      head: 'EXPLAIN: bốn cột nên nhìn trước',
      say: 'Trước khi đoán, chạy EXPLAIN. Cột type cho biết cách đọc: ALL là quét cả bảng, ref hay range là có dùng index. Cột key là index được chọn. Cột rows là số dòng MySQL ước phải đọc. Cột Extra có các chữ quan trọng nhất: Using filesort và Using temporary là dấu hiệu xấu, Using index là tốt. EXPLAIN ANALYZE còn chạy thật và cho thời gian thật.',
      set: {
        ix: { cols: ['user_id', 'created_at', 'id'], rows: GOOD(), t: 'Index (user_id, created_at)', st: undefined, b: undefined },
        q: { s: 'EXPLAIN ...', st: 'info', b: 'type, key, rows, Extra' },
      },
      note: [{ at: [790, 440], t: 'Using filesort + LIMIT nhỏ: index chưa đúng', tone: 'warn', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'FORCE INDEX',
      tag: 'Lỗi hay gặp',
      head: 'FORCE INDEX chỉ là chữa cháy',
      say: 'Đôi khi optimizer chọn sai index và ta muốn ép bằng FORCE INDEX. Làm vậy được trong lúc khẩn, nhưng khi dữ liệu thay đổi, lựa chọn bị ép có thể trở thành sai mà không ai để ý. Thử trước ANALYZE TABLE để cập nhật thống kê, rồi sửa index cho khớp query. Lựa chọn đúng nên đến từ index đúng.',
      set: { q: { st: 'warn', b: 'FORCE INDEX', s: 'ép dùng index' } },
      note: [{ at: [790, 440], t: 'Dữ liệu đổi, lựa chọn bị ép thành sai', tone: 'warn', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Bằng trước, khoảng và sắp xếp sau, đủ cột thì khỏi về bảng',
      say: 'Tóm lại: index ghép là danh sách đã sắp theo thứ tự cột. Cột so sánh bằng đứng trước, cột khoảng hoặc ORDER BY đứng sau. Thêm cột query cần để thành covering index. Luôn đọc EXPLAIN, và coi Using filesort với LIMIT nhỏ là dấu hiệu index chưa khớp.',
      set: merge(show('Lir'), {
        q: { st: undefined, b: undefined, s: 'ORDER BY created_at LIMIT 20' },
        ix: { cols: ['user_id', 'created_at', 'status'], rows: COVER('ok'), t: 'Index (user_id, created_at, status)', st: 'ok', b: undefined },
        res: { st: 'ok' },
      }),
    },
  ],

  keys: [
    'Index ghép sắp theo thứ tự cột: cột so sánh bằng đứng trước, cột khoảng hoặc ORDER BY đứng sau.',
    'Sau một điều kiện khoảng, các cột phía sau chỉ còn dùng để lọc.',
    'Using filesort với LIMIT nhỏ là dấu hiệu index chưa đúng.',
    'Covering index bỏ được bước quay về bảng; ICP lọc sớm trong index.',
    'FORCE INDEX là chữa cháy, không phải giải pháp lâu dài.',
  ],
  code: `CREATE INDEX idx_user_created
  ON orders (user_id, created_at, status);

EXPLAIN
SELECT id, status FROM orders
WHERE user_id = 42
ORDER BY created_at DESC
LIMIT 20;
-- Extra: Using index            → tốt, không về bảng
--        Using index condition  → ICP, lọc trong index
--        Using filesort         → phải sắp lại, xem lại index

ANALYZE TABLE orders;   -- cập nhật thống kê trước khi nghĩ tới FORCE INDEX`,
  quiz: [
    {
      q: 'Index (a, b). Query WHERE a > 10 AND b = 5 dùng được cột nào để tìm?',
      a: ['Cả a và b, theo đúng thứ tự index', 'Chỉ a; b chỉ còn để lọc', 'Chỉ b, vì b là điều kiện bằng'],
      k: 1,
      why: 'Sau một điều kiện khoảng trên a, các giá trị b không còn liền nhau trong index.',
    },
    {
      q: 'Using filesort trong EXPLAIN nghĩa là gì?',
      a: ['MySQL phải sắp xếp riêng vì index không cho sẵn thứ tự cần', 'Kết quả được ghi tạm ra file trên đĩa rồi mới trả về', 'Query đang dùng covering index nên không quay về bảng'],
      k: 0,
      why: 'Filesort là bước sắp xếp thêm, có thể trong RAM hoặc trên đĩa.',
    },
    {
      q: 'Query cần user_id, created_at và status. Index nào giúp nó không phải quay về bảng?',
      a: ['(user_id) kèm (created_at) riêng', '(user_id, created_at)', '(user_id, created_at, status)'],
      k: 2,
      why: 'Index chứa đủ mọi cột query cần là covering index, EXPLAIN hiện Using index.',
    },
  ],
};
