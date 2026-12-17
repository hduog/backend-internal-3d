// Bài ID trên URL dạng sơ đồ luồng: IDOR, dò ID tuần tự, cache penetration và cách chặn từng lỗi.
import { hide, merge, show } from './util.js';

const ORD = (bad) => [
  { c: ['1001', 'A', '320k'], tone: bad === 1001 ? 'bad' : undefined },
  { c: ['1002', 'B', '1,2tr'], tone: bad === 1002 ? 'bad' : undefined },
  { c: ['1003', 'C', '85k'] },
];

export const idOnUrl = {
  id: 'id-tren-url',
  kind: 'flow',
  m: 'sec',
  title: 'ID trên URL: IDOR, enumeration, cache penetration',
  sub: 'Ba lỗi hay gặp khi để lộ ID trong đường dẫn, vì sao chúng xảy ra, và cách chặn từng lỗi.',
  min: 8,
  legend: ['req', 'res', 'err'],

  groups: [],

  nodes: [
    { id: 'us', icon: 'client', x: 92, y: 262, t: 'Người dùng A', s: 'đã đăng nhập' },
    { id: 'api', icon: 'server', x: 330, y: 262, t: 'API', s: 'GET /orders/:id' },
    { id: 'ca', icon: 'cache', x: 650, y: 150, t: 'Redis', s: 'cache đơn hàng', o: 0 },
    { id: 'db', icon: 'db', x: 650, y: 360, t: 'Database', s: 'bảng orders' },
    { id: 'od', icon: 'table', x: 830, y: 360, cw: 60, cols: ['id', 'owner', 'total'], rows: ORD() },
    { id: 'at', icon: 'box', g: 'eye', tint: '#d8453f', x: 112, y: 410, w: 196, h: 56, t: 'Kẻ dò ID', s: 'chạy script', o: 0 },
    { id: 'bf', icon: 'box', g: 'hash', tint: '#7c55c9', x: 460, y: 138, w: 200, h: 54, t: 'Bloom filter', s: 'loại ID không có', o: 0 },
  ],

  links: [
    { id: 'Lua', a: 'us', b: 'api', k: 'req' },
    { id: 'Lad', a: 'api', b: 'db', k: 'req' },
    { id: 'Lac', a: 'api', b: 'ca', k: 'req', o: 0 },
    { id: 'Lta', a: 'at', b: 'api', k: 'req', o: 0 },
    { id: 'Lab', a: 'api', b: 'bf', k: 'req', o: 0 },
  ],

  steps: [
    {
      name: 'ID nằm trên URL',
      tag: 'Vấn đề',
      head: 'Đường dẫn để lộ ID tự tăng',
      say: 'Người dùng A mở đơn hàng của mình, đường dẫn là orders 1001. Bình thường. Nhưng con số 1001 nói với người dùng rất nhiều thứ: ID tăng dần, đơn kế tiếp là 1002, và đơn đó của người khác. Từ con số này sinh ra ba lỗi hay gặp. Ta đi từng lỗi một.',
      go: [
        { a: 'us', b: 'api', k: 'req', t: '/orders/1001', n: 1 },
        { a: 'api', b: 'db', k: 'req', t: 'id = 1001', n: 2 },
        { a: 'api', b: 'us', k: 'res', t: 'đơn của A', n: 3 },
      ],
      set: { od: { rows: [{ c: ['1001', 'A', '320k'], tone: 'ok' }, ORD()[1], ORD()[2]] } },
    },
    {
      name: 'IDOR',
      tag: 'Lỗi hay gặp',
      head: 'Đổi 1001 thành 1002: xem được đơn của B',
      say: 'Lỗi thứ nhất, gọi là IDOR. A thử sửa đường dẫn thành 1002. API chỉ kiểm tra A đã đăng nhập chưa, mà quên kiểm tra đơn 1002 có phải của A không. Thế là A xem được tên, địa chỉ và số tiền của B. Đây là một trong những lỗ hổng API bị khai thác nhiều nhất, vì nó chỉ cần sửa một con số.',
      set: { api: { st: 'bad', b: 'chỉ login' }, od: { rows: ORD(1002) } },
      go: [
        { a: 'us', b: 'api', k: 'req', t: '/orders/1002', n: 1 },
        { a: 'api', b: 'db', k: 'req', t: 'id = 1002', n: 2 },
        { a: 'api', b: 'us', k: 'err', t: 'đơn của B!', n: 3 },
      ],
      note: [{ at: [860, 230], t: 'A đọc được dữ liệu của B', tone: 'bad', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Thẻ phòng khách sạn',
      tag: 'Ví von',
      head: 'Lễ tân hỏi "là khách à?", không hỏi "phòng của ai?"',
      say: 'Hãy nghĩ tới khách sạn có khoá cửa chỉ kiểm: thẻ này có phải thẻ của khách không. Thẻ của bạn là thẻ thật, nên mở được cả phòng 1002. Đăng nhập trả lời câu hỏi bạn là ai. Còn câu hỏi bạn có được động vào thứ này không là phân quyền, và phải kiểm ở từng đơn, từng request.',
      set: { api: { b: 'là khách? có' } },
      note: [
        { at: [860, 200], t: 'Đăng nhập: bạn là ai', tone: 'info', dy: 0, line: false, max: 18 },
        { at: [860, 262], t: 'Phân quyền: thứ này có phải của bạn', tone: 'info', dy: 0, line: false, max: 18 },
      ],
    },
    {
      name: 'Lọc theo chủ sở hữu',
      tag: 'Cách sửa',
      head: 'Mọi truy vấn lọc theo người đang đăng nhập',
      say: 'Cách sửa đúng chỗ: mọi truy vấn lấy dữ liệu của người dùng đều phải có điều kiện chủ sở hữu, id bằng tham số và user_id bằng người đang đăng nhập. Không khớp thì trả 404, đừng trả 403, để người ngoài không biết đơn đó có tồn tại. Tốt nhất là đưa điều kiện này vào một hàm dùng chung, để không ai quên.',
      set: { api: { st: 'ok', b: 'id + user_id' }, od: { rows: ORD() } },
      go: [
        { a: 'us', b: 'api', k: 'req', t: '/orders/1002', n: 1 },
        { a: 'api', b: 'db', k: 'req', t: 'id=1002 AND user=A', n: 2 },
        { a: 'api', b: 'us', k: 'err', t: '404', n: 3 },
      ],
      note: [{ at: [860, 230], t: 'Trả 404, không trả 403', tone: 'ok', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Đổi sang UUID là xong?',
      tag: 'Lỗi hay gặp',
      head: 'Đổi sang UUID không sửa được IDOR',
      say: 'Nhiều đội sửa IDOR bằng cách đổi ID sang UUID. Khó đoán hơn thật, nhưng UUID vẫn lộ ra qua link chia sẻ, email, log, ảnh chụp màn hình. Ai có được UUID của người khác mà API không kiểm chủ sở hữu thì vẫn đọc được. UUID chỉ là lớp phụ. Kiểm quyền mới là cách sửa.',
      set: { api: { st: 'warn', b: 'UUID ≠ phân quyền' } },
      note: [{ at: [860, 230], t: 'Khó đoán không phải là được phép', tone: 'warn', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Dò ID tuần tự',
      tag: 'Lỗi hay gặp',
      head: 'Enumeration: đếm và cào theo thứ tự',
      say: 'Lỗi thứ hai là enumeration. Kể cả khi phân quyền đúng, ID tuần tự vẫn để lộ quy mô. Đối thủ tạo một đơn hôm nay, một đơn ngày mai, trừ hai ID là biết bạn bán được bao nhiêu đơn mỗi ngày. Trang công khai như hồ sơ người dùng thì một script chạy từ 1 tới một triệu là cào hết.',
      set: merge(show('at', 'Lta'), { api: { st: undefined, b: undefined }, at: { s: '/users/1, 2, 3…' } }),
      go: [
        { a: 'at', b: 'api', k: 'req', t: '/users/1', n: 1, fast: true },
        { a: 'at', b: 'api', k: 'req', t: '/users/2', fast: true, d: 250 },
        { a: 'at', b: 'api', k: 'req', t: '/users/3', fast: true, d: 500 },
      ],
      note: [{ at: [860, 230], t: 'ID mới trừ ID cũ = số đơn mỗi ngày', tone: 'bad', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Mã ngoài khó đoán',
      tag: 'Cách sửa',
      head: 'Bên trong BIGINT, ra ngoài mã khó đoán',
      say: 'Cách sửa: bên trong database vẫn dùng BIGINT làm khoá chính cho nhanh. Ra ngoài URL thì dùng một mã khác khó đoán, như UUID phiên bản 7 hay chuỗi ngẫu nhiên, lưu ở cột riêng có index. Kèm theo giới hạn tốc độ: một IP gọi quá nhiều thì trả 429.',
      set: {
        od: { cols: ['public_id', 'owner', 'total'], rows: [{ c: ['9f2c41', 'A', '320k'] }, { c: ['b7e01a', 'B', '1,2tr'] }, { c: ['3d88f0', 'C', '85k'] }], cw: 74 },
        api: { st: 'ok', b: 'rate limit' },
      },
      go: [
        { a: 'at', b: 'api', k: 'req', t: '/users/b7e0??', n: 1 },
        { a: 'api', b: 'at', k: 'err', t: '429', n: 2 },
      ],
      note: [{ at: [860, 230], t: 'Không đếm, không đoán được', tone: 'ok', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Cache penetration',
      tag: 'Lỗi hay gặp',
      head: 'ID không tồn tại: cache trượt, đâm thẳng xuống DB',
      say: 'Lỗi thứ ba là cache penetration. Bình thường API hỏi Redis trước, có thì trả luôn. Kẻ xấu gửi hàng loạt ID không tồn tại. Redis không có, vì chẳng có gì để cache, nên request nào cũng đâm thẳng xuống database. Cache đứng đó mà không đỡ được gì.',
      set: merge(show('ca', 'Lac'), {
        api: { st: undefined, b: undefined },
        at: { s: 'ID ngẫu nhiên' },
        db: { st: 'bad', b: 'quá tải' },
      }),
      go: [
        { a: 'at', b: 'api', k: 'req', t: 'id lạ', n: 1 },
        { a: 'api', b: 'ca', k: 'err', t: 'trượt', n: 2 },
        { a: 'api', b: 'db', k: 'req', t: 'không có', n: 3 },
        { a: 'at', b: 'api', k: 'req', t: 'id lạ', fast: true, d: 300 },
      ],
      note: [{ at: [860, 230], t: 'Mọi request đều tới database', tone: 'bad', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Cache cả kết quả rỗng',
      tag: 'Cách sửa',
      head: 'Cache luôn câu trả lời "không có"',
      say: 'Cách thứ nhất: cache luôn câu trả lời không có, với thời hạn ngắn, ví dụ sáu mươi giây. Cùng một ID hỏi lại sẽ được Redis trả ngay. Nhưng nếu kẻ xấu dùng ID ngẫu nhiên mỗi lần thì cách này không đỡ được, và còn làm đầy Redis bằng các khoá rỗng.',
      set: { db: { st: 'warn', b: 'đỡ hơn' }, ca: { b: 'id lạ: NULL, 60s' } },
      go: [
        { a: 'at', b: 'api', k: 'req', t: 'id lạ cũ', n: 1 },
        { a: 'api', b: 'ca', k: 'req', t: 'có: NULL', n: 2 },
        { a: 'api', b: 'at', k: 'err', t: '404 ngay', n: 3 },
      ],
      note: [{ at: [860, 230], t: 'Chỉ đỡ khi ID bị hỏi lặp lại', tone: 'warn', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Bloom filter',
      tag: 'Cách sửa',
      head: 'Bloom filter loại ngay ID chắc chắn không có',
      say: 'Cách thứ hai là Bloom filter: một cấu trúc rất gọn chứa dấu vết của mọi ID đang có. Hỏi nó một ID, nó trả lời chắc chắn không có, hoặc có thể có. Chắc chắn không có thì trả 404 ngay, không đụng Redis lẫn database. Có thể có thì đi tiếp như thường. Nó sai theo một chiều, và tỉ lệ sai chỉ khoảng một phần trăm.',
      set: merge(show('bf', 'Lab'), { db: { st: 'ok', b: undefined }, ca: { b: undefined } }),
      go: [
        { a: 'at', b: 'api', k: 'req', t: 'id lạ', n: 1 },
        { a: 'api', b: 'bf', k: 'req', t: 'có không?', n: 2 },
        { a: 'api', b: 'at', k: 'err', t: '404 ngay', n: 3 },
      ],
      note: [{ at: [860, 230], t: 'Chắc chắn không, hoặc có thể có', tone: 'ok', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Dấu hiệu ai đó đang dò ID',
      say: 'Dấu hiệu nên theo dõi. Tỉ lệ 404 tăng vọt. Tỉ lệ trượt cache tăng mà số người dùng không tăng. Một IP hay một tài khoản gọi lần lượt các ID liền nhau. Và với IDOR, hãy viết test: đăng nhập bằng người dùng A, gọi tài nguyên của B, phải nhận 404.',
      set: { db: { st: undefined }, bf: { st: undefined } },
      note: [
        { at: [860, 200], t: '404 và cache trượt tăng vọt', tone: 'info', dy: 0, line: false, max: 18 },
        { at: [860, 268], t: 'Test: A gọi đơn của B phải 404', tone: 'info', dy: 0, line: false, max: 18 },
      ],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Kiểm quyền, giấu số, chặn ID lạ',
      say: 'Tóm lại. IDOR là lỗi phân quyền: mọi truy vấn lọc theo chủ sở hữu, sai thì 404. ID tuần tự để lộ quy mô: dùng mã ngoài khó đoán và giới hạn tốc độ. ID không tồn tại xuyên qua cache: cache kết quả rỗng thời hạn ngắn, hoặc Bloom filter.',
      set: merge(hide('at', 'Lta'), {}),
      go: [
        { a: 'us', b: 'api', k: 'req', t: '/orders/9f2c41', n: 1 },
        { a: 'api', b: 'us', k: 'res', t: 'đơn của A', n: 2 },
      ],
      note: [{ at: [860, 230], t: 'Ba lỗi, ba lớp chặn khác nhau', tone: 'ok', dy: 0, line: false, max: 18 }],
    },
  ],

  keys: [
    'IDOR là lỗi phân quyền: mọi truy vấn lọc theo chủ sở hữu, không khớp thì trả 404.',
    'Đổi sang UUID không sửa được IDOR; UUID vẫn lộ qua link, email, log.',
    'ID tuần tự lộ quy mô và dễ bị cào: dùng mã ngoài khó đoán, kèm giới hạn tốc độ.',
    'Cache penetration: ID không tồn tại luôn trượt cache và đâm xuống database.',
    'Cache kết quả rỗng thời hạn ngắn chỉ đỡ ID lặp lại; ID ngẫu nhiên thì cần Bloom filter.',
    'Viết test: người dùng A gọi tài nguyên của B phải nhận 404.',
  ],
  code: `-- Luôn lọc theo chủ sở hữu, không khớp thì trả 404
SELECT * FROM orders
WHERE public_id = $1 AND user_id = $2;

-- Bên trong BIGINT, ra ngoài mã khó đoán
ALTER TABLE orders ADD COLUMN public_id uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX ON orders (public_id);

# Redis: cache cả kết quả rỗng, sống 60 giây
SET order:9f2c41 "NULL" EX 60

# Bloom filter (RedisBloom): chắc chắn không có thì trả 404 ngay
BF.RESERVE order_ids 0.01 10000000
BF.ADD order_ids 9f2c41
BF.EXISTS order_ids 0000ff   # 0 = chắc chắn không có`,
  quiz: [
    {
      q: 'Đổi ID tự tăng sang UUID có sửa được lỗi IDOR không?',
      a: ['Có, vì UUID gần như không thể đoán được', 'Chỉ khi chạy kèm HTTPS và có rate limit', 'Không, vẫn phải kiểm tra chủ sở hữu'],
      k: 2,
      why: 'UUID chỉ khó đoán hơn. Ai có được UUID mà API không kiểm quyền thì vẫn đọc được.',
    },
    {
      q: 'Vì sao nên trả 404 thay vì 403 khi đơn không phải của người gọi?',
      a: ['Để người ngoài không biết đơn đó có tồn tại', 'Vì 404 được cache nên trả nhanh hơn', 'Vì trình duyệt không hiển thị được 403'],
      k: 0,
      why: '403 xác nhận rằng đơn có thật, giúp kẻ dò biết ID nào đáng thử.',
    },
    {
      q: 'Kẻ xấu gửi ID ngẫu nhiên mỗi lần. Cách nào chặn tốt nhất?',
      a: ['Tăng thời hạn cache cho mọi đơn lên vài giờ', 'Bloom filter loại ngay ID chắc chắn không có', 'Cache kết quả rỗng trong 60 giây cho mỗi ID'],
      k: 1,
      why: 'ID ngẫu nhiên không bao giờ lặp lại nên cache kết quả rỗng không giúp được.',
    },
  ],
};
