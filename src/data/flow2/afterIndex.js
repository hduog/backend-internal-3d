// Sau khi index đã đúng mà vẫn chậm: N+1 query, cách join (nested loop, hash join), chèn hàng loạt.
// Viết lại từ kiến thức chung và tài liệu MySQL, PostgreSQL, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

export const afterIndex = {
  id: 'sau-khi-index',
  kind: 'flow',
  m: 'ops',
  map: [-10, 0.2, 1.2],
  title: 'Sau khi index đã đúng: N+1, hash join, bulk insert',
  sub: 'EXPLAIN đẹp, query nào cũng 1 ms, mà API vẫn mất 400 ms. Số vòng đi về, cách database ghép hai bảng, và vì sao chèn từng dòng rất chậm.',
  min: 10,
  legend: ['req', 'res', 'data', 'err'],
  legendNames: { req: 'Câu lệnh', res: 'Kết quả', data: 'Dữ liệu chép', err: 'Chậm hoặc thừa' },

  groups: [],

  nodes: [
    { id: 'app', icon: 'server', x: 110, y: 180, t: 'API danh sách đơn', s: '100 đơn mỗi trang' },
    { id: 'db', icon: 'db', x: 480, y: 180, t: 'Database' },
    { id: 'cnt', icon: 'box', g: 'hash', tint: '#d8453f', x: 820, y: 150, w: 200, h: 56, t: 'Số query', s: '101 mỗi request', o: 0 },
    { id: 'pl', icon: 'table', x: 480, y: 390, cw: 92, cols: ['join', 'loops', 'time'], rows: [{ c: ['nested', '1', '-'] }], t: 'EXPLAIN ANALYZE', o: 0 },
    { id: 'hs', icon: 'box', g: 'bytes', tint: '#7c55c9', x: 820, y: 330, w: 200, h: 56, t: 'Bảng băm', s: 'customers trong RAM', o: 0 },
    { id: 'imp', icon: 'box', g: 'rows', tint: '#2f6fd0', x: 150, y: 400, w: 240, h: 56, t: 'Job nhập dữ liệu', s: '1 triệu dòng', o: 0 },
  ],

  links: [{ id: 'La', a: 'app', b: 'db', k: 'req' }],

  steps: [
    {
      name: 'Index đúng mà vẫn chậm',
      tag: 'Vấn đề',
      head: 'Mọi query đều 1 ms, API vẫn mất 400 ms',
      say: 'Em đã thêm index đúng chỗ, EXPLAIN cho thấy index được dùng, slow log trống trơn vì không câu nào quá một mili giây. Vậy mà API danh sách đơn hàng vẫn mất bốn trăm mili giây. Còn job nhập một triệu dòng thì chạy cả tiếng. Khi index đã đúng, cái chậm nằm ở chỗ khác: bao nhiêu lần đi về, cách database ghép bảng, và cách em ghi.',
      set: { app: { st: 'bad', b: '400 ms' }, db: { st: 'ok', b: 'mỗi query 1 ms' } },
      go: [{ a: 'app', b: 'db', k: 'req', t: 'query', n: 1 }],
    },
    {
      name: 'Đi chợ 100 lần',
      tag: 'Ví von',
      head: 'Mua 100 món bằng 100 chuyến đi chợ',
      say: 'Hình dung em cần mua một trăm món. Mỗi món chỉ mất một phút chọn. Nhưng nếu mỗi món là một chuyến đi chợ riêng, đường đi đường về mới là thứ ngốn thời gian. Viết một danh sách rồi đi một chuyến thì nhanh hơn gấp nhiều lần, dù việc chọn hàng vẫn y như cũ.',
      set: { app: { st: undefined, b: undefined }, db: { st: undefined, b: undefined } },
    },
    {
      name: 'N+1 query',
      tag: 'Lỗi hay gặp',
      head: '1 query lấy đơn, 100 query lấy khách',
      say: 'Đây là N cộng một. Code lấy một trăm đơn hàng bằng một query. Rồi trong vòng lặp, mỗi đơn gọi order chấm customer, ORM tự chạy thêm một query lấy khách hàng. Tổng cộng một trăm lẻ một query. Mỗi câu một mili giây chạy trong database, cộng thêm thời gian mạng, lấy kết nối, chuyển dữ liệu. Nhân lên một trăm lần là ra vài trăm mili giây.',
      set: merge(show('cnt'), { cnt: { st: 'bad', b: 'N+1' }, app: { st: 'bad', b: 'vòng lặp' } }),
      go: [
        { a: 'app', b: 'db', k: 'req', t: 'orders', n: 1 },
        { a: 'app', b: 'db', k: 'err', t: 'customer 1', fast: true, d: 400 },
        { a: 'app', b: 'db', k: 'err', t: 'customer 2', fast: true, d: 600 },
        { a: 'app', b: 'db', k: 'err', t: 'customer 3', fast: true, d: 800 },
      ],
    },
    {
      name: 'Vì sao slow log không thấy',
      tag: 'Cách phát hiện',
      head: 'Đếm số query mỗi request, đừng chỉ nhìn query chậm',
      say: 'N cộng một không bao giờ hiện trong slow log, vì từng câu đều nhanh. Cách phát hiện là đếm số query trên mỗi request. Công cụ APM vẽ ra từng span, một trăm thanh nhỏ giống nhau xếp hàng là dấu hiệu rõ nhất. Hibernate có thống kê số câu lệnh, Django có debug toolbar. Có đội viết hẳn test: request này không được chạy quá năm query.',
      set: { cnt: { st: 'warn', b: 'đếm mỗi request' }, app: { st: 'warn', b: undefined } },
      note: [{ at: [820, 245], t: 'Slow log trống vẫn có thể chậm', tone: 'info', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Sửa N+1',
      tag: 'Cách sửa',
      head: 'JOIN, hoặc gom thành WHERE id IN',
      say: 'Có hai cách sửa. Một: lấy đơn kèm khách trong một câu JOIN, ORM gọi là fetch join hay eager loading. Hai: lấy một trăm đơn, gom một trăm customer id lại, chạy một câu WHERE id IN danh sách đó, rồi ghép trong ứng dụng. Cách hai hợp với GraphQL, nơi DataLoader làm đúng việc gom này. Từ một trăm lẻ một xuống còn hai query.',
      set: { cnt: { st: 'ok', b: '2 query', s: 'mỗi request' }, app: { st: 'ok', b: '15 ms' } },
      go: [
        { a: 'app', b: 'db', k: 'req', t: 'orders', n: 1 },
        { a: 'app', b: 'db', k: 'req', t: 'IN (100 id)', n: 2, d: 400 },
        { a: 'db', b: 'app', k: 'res', t: 'xong', d: 800 },
      ],
    },
    {
      name: 'Database ghép bảng thế nào',
      tag: 'Cơ chế',
      head: 'Nested loop: mỗi dòng bên ngoài tra một lần bên trong',
      say: 'Giờ nói về JOIN, vì JOIN cũng có lúc chậm dù index đúng. Cách ghép phổ biến nhất là nested loop: với mỗi dòng của bảng ngoài, tra index của bảng trong một lần. Bảng ngoài một trăm dòng thì một trăm lần tra, rất nhanh. Bảng ngoài một triệu dòng thì một triệu lần tra index, mỗi lần nhảy tới một chỗ khác trên đĩa.',
      set: merge(hide('cnt'), show('pl'), { app: { st: undefined, b: undefined, t: 'Báo cáo doanh thu', s: '1 triệu đơn' }, pl: { rows: [{ c: ['nested', '1000000', '9 s'], tone: 'bad' }] }, db: { st: 'warn', b: '1 triệu lần tra' } }),
      go: [{ a: 'app', b: 'db', k: 'req', t: 'JOIN', n: 1 }],
    },
    {
      name: 'Hash join',
      tag: 'Cơ chế',
      head: 'Hash join: dựng bảng băm từ bảng nhỏ, quét bảng lớn một lượt',
      say: 'Hash join làm khác. Database đọc bảng nhỏ hơn, ví dụ năm mươi nghìn khách hàng, dựng một bảng băm trong bộ nhớ theo customer id. Rồi quét bảng đơn hàng một lượt từ đầu tới cuối, mỗi dòng tra bảng băm trong bộ nhớ. Không có một triệu lần nhảy lung tung trên đĩa. Với phép ghép bằng nhau trên lượng dữ liệu lớn, hash join thường nhanh hơn hẳn. MySQL có hash join từ bản tám chấm không mười tám, PostgreSQL có từ lâu, kèm cả merge join.',
      set: merge(show('hs'), { hs: { st: 'ok', b: '50 nghìn khách' }, pl: { rows: [{ c: ['nested', '1000000', '9 s'] }, { c: ['hash', '1', '0.8 s'], tone: 'ok' }] }, db: { st: 'ok', b: 'quét 1 lượt' } }),
      go: [
        { a: 'db', b: 'hs', k: 'data', t: 'customers', n: 1 },
        { a: 'hs', b: 'db', k: 'res', t: 'tra băm', n: 2, d: 600 },
      ],
    },
    {
      name: 'Planner chọn sai',
      tag: 'Lỗi hay gặp',
      head: 'Thống kê cũ làm planner chọn nested loop cho 1 triệu dòng',
      say: 'Database tự chọn cách join dựa trên ước lượng số dòng. Nếu thống kê đã cũ, nó tưởng bảng ngoài chỉ có một trăm dòng và chọn nested loop, trong khi thực tế là một triệu. Đọc EXPLAIN ANALYZE, so cột rows ước lượng với rows thực tế và số loops. Lệch hàng nghìn lần là dấu hiệu. Chạy ANALYZE để cập nhật thống kê. Ngoài ra, bộ nhớ cho hash quá nhỏ, như work mem ở PostgreSQL, sẽ làm bảng băm tràn ra đĩa và chậm.',
      set: { pl: { st: 'bad', b: 'ước 100, thật 1 triệu', rows: [{ c: ['nested', '1000000', '9 s'], tone: 'bad' }] }, hs: { st: 'warn', b: 'work_mem nhỏ' }, db: { st: 'bad', b: 'thống kê cũ' } },
      note: [{ at: [820, 245], t: 'rows ước lượng vs rows thật', tone: 'warn', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Chèn từng dòng',
      tag: 'Lỗi hay gặp',
      head: '1 triệu câu INSERT, 1 triệu lần commit',
      say: 'Phía ghi cũng có chuyện tương tự. Job nhập một triệu dòng bằng một triệu câu INSERT, mỗi câu tự commit. Mỗi lần commit là một lần đi về qua mạng, cộng một lần ép WAL hay redo log xuống đĩa. Một nghìn dòng mỗi giây là đã tốt, nghĩa là mười bảy phút cho một triệu dòng, và database bận suốt thời gian đó.',
      set: merge(hide('hs', 'pl'), show('imp'), { app: { t: 'API danh sách đơn', s: '100 đơn mỗi trang' }, imp: { st: 'bad', b: '1 triệu commit' }, db: { st: 'bad', b: 'fsync liên tục' } }),
      go: [
        { a: 'imp', b: 'db', k: 'err', t: 'INSERT', n: 1, fast: true },
        { a: 'imp', b: 'db', k: 'err', t: 'INSERT', fast: true, d: 200 },
        { a: 'imp', b: 'db', k: 'err', t: 'INSERT', fast: true, d: 400 },
      ],
    },
    {
      name: 'Chèn theo lô',
      tag: 'Cách sửa',
      head: 'Gom nhiều dòng một câu, nhiều câu một giao dịch',
      say: 'Cách sửa. Một câu INSERT chứa năm trăm tới một nghìn dòng, và mỗi giao dịch bọc vài câu như vậy. Số lần đi về và số lần ép log giảm cả nghìn lần. Với MySQL Connector J, nhớ bật rewrite batched statements bằng true, không thì addBatch vẫn gửi từng câu một. Nhanh nhất là lệnh nạp chuyên dụng: COPY ở PostgreSQL, LOAD DATA ở MySQL.',
      set: { imp: { st: 'ok', b: '1000 dòng mỗi câu', s: 'INSERT theo lô' }, db: { st: 'ok', b: undefined } },
      go: [
        { a: 'imp', b: 'db', k: 'data', t: '1000 dòng', n: 1 },
        { a: 'imp', b: 'db', k: 'data', t: '1000 dòng', d: 400 },
      ],
      note: [{ at: [820, 245], t: 'Nhanh nhất: COPY', tone: 'ok', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Lô quá to cũng hại',
      tag: 'Lỗi hay gặp',
      head: 'Một giao dịch một triệu dòng: khoá lâu, replica trễ',
      say: 'Đừng đi quá đà. Gom cả một triệu dòng vào một giao dịch thì giữ khoá lâu, undo phình to, replica phải làm lại cả khối và trễ, lỗi giữa chừng thì phải làm lại từ đầu. Câu lệnh quá dài còn có thể vượt max allowed packet của MySQL. Lô vài trăm tới vài nghìn dòng, mỗi lô một giao dịch ngắn, là vùng an toàn. Với lần nạp đầu cực lớn, có đội tạo index phụ sau khi nạp xong cho nhanh.',
      set: { imp: { st: 'warn', b: '1 giao dịch khổng lồ', s: 'quá đà' }, db: { st: 'warn', b: 'replica trễ' } },
    },
    {
      name: 'Kiểm tra theo thứ tự',
      tag: 'Cách phát hiện',
      head: 'Số query, cách join, cách ghi',
      say: 'Khi index đã đúng mà vẫn chậm, kiểm tra theo thứ tự này. Một: mỗi request chạy bao nhiêu query, có vòng lặp nào gọi database không. Hai: EXPLAIN ANALYZE của câu JOIN lớn, xem cách join, số loops, ước lượng có lệch không. Ba: đường ghi có đang chèn từng dòng, commit từng dòng không. Phần lớn các vụ chậm khó hiểu nằm ở ba chỗ này.',
      set: merge(show('cnt', 'pl'), { cnt: { st: 'warn', b: '1', s: 'số query mỗi request' }, pl: { st: 'warn', b: '2', rows: [{ c: ['hash', '1', '0.8 s'], tone: 'ok' }] }, imp: { st: 'warn', b: '3' }, db: { st: undefined, b: undefined } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Ít vòng đi về, cách join hợp lý, ghi theo lô',
      say: 'Tóm lại. Index đúng mới là bước đầu. N cộng một làm một request thành cả trăm vòng đi về, sửa bằng JOIN hoặc gom WHERE IN. Join lớn trên dữ liệu nhiều thì hash join thường hơn nested loop, và thống kê phải mới để planner chọn đúng. Ghi thì gom lô vừa phải, dùng COPY hoặc LOAD DATA khi nạp lớn.',
      set: merge(hide('cnt', 'pl', 'imp'), { app: { st: undefined, b: undefined } }),
    },
  ],

  keys: [
    'N+1: một query lấy danh sách rồi một query cho mỗi phần tử. Không hiện trong slow log; phát hiện bằng đếm query mỗi request.',
    'Sửa N+1 bằng JOIN (eager loading) hoặc gom thành WHERE id IN (...) (DataLoader).',
    'Nested loop hợp với bảng ngoài nhỏ; hash join hợp với phép ghép bằng nhau trên dữ liệu lớn (MySQL 8.0.18+, PostgreSQL).',
    'Thống kê cũ làm planner chọn sai cách join; so rows ước lượng và thực tế trong EXPLAIN ANALYZE, chạy ANALYZE.',
    'Chèn theo lô vài trăm tới vài nghìn dòng mỗi câu và mỗi giao dịch; nạp lớn dùng COPY hoặc LOAD DATA.',
  ],
  code: `-- N+1 sửa bằng gom id
SELECT * FROM orders WHERE created_at >= ? ORDER BY id LIMIT 100;
SELECT * FROM customers WHERE id IN (?, ?, ?, /* ... */ ?);

-- Xem cách join, số loops và ước lượng
EXPLAIN ANALYZE
SELECT c.region, sum(o.amount)
FROM orders o JOIN customers c ON c.id = o.customer_id
GROUP BY c.region;

-- Cập nhật thống kê
ANALYZE orders;                 -- PostgreSQL
ANALYZE TABLE orders;           -- MySQL

-- Chèn theo lô
INSERT INTO events(user_id, kind, at) VALUES
  (1, 'view', now()), (2, 'view', now()), /* ... ~1000 dòng ... */ (3, 'buy', now());

-- JDBC MySQL: gửi batch thành câu nhiều dòng
jdbc:mysql://db/shop?rewriteBatchedStatements=true`,
  quiz: [
    {
      q: 'Vì sao N+1 query thường không xuất hiện trong slow query log?',
      a: ['Vì ORM tự tắt slow log trong lúc chạy các câu lệnh', 'Vì từng câu đều nhanh, chỉ số lượng là nhiều', 'Vì các câu đó chạy trên replica'],
      k: 1,
      why: 'Slow log bắt câu chậm; N+1 là nhiều câu nhanh, cái chậm nằm ở tổng số vòng đi về.',
    },
    {
      q: 'Cách nào sửa N+1 khi lấy khách hàng của 100 đơn?',
      a: ['Gom 100 customer_id thành một câu WHERE id IN', 'Thêm index cho cột customers.id', 'Tăng pool kết nối lên 100 để chạy song song cả trăm câu'],
      k: 0,
      why: 'Từ 100 câu xuống một câu; JOIN hoặc eager loading cũng cho kết quả tương tự.',
    },
    {
      q: 'Hash join hoạt động thế nào?',
      a: ['Sắp xếp cả hai bảng rồi trộn hai danh sách', 'Với mỗi dòng ngoài, tra index bảng trong', 'Dựng bảng băm từ bảng nhỏ, quét bảng lớn một lượt'],
      k: 2,
      why: 'Mỗi dòng của bảng lớn chỉ tra trong bộ nhớ, không nhảy lung tung trên đĩa.',
    },
    {
      q: 'Khi nào nested loop join là lựa chọn tốt?',
      a: ['Bảng ngoài nhỏ và bảng trong có index trên cột ghép', 'Cả hai bảng đều hàng chục triệu dòng', 'Không có index nào trên cột ghép của cả hai bảng lớn'],
      k: 0,
      why: 'Ít dòng ngoài thì ít lần tra; mỗi lần tra index rất rẻ.',
    },
    {
      q: 'EXPLAIN ANALYZE cho thấy rows ước lượng 100 nhưng thực tế 1 triệu. Nên làm gì trước?',
      a: ['Thêm index mới cho mọi cột trong JOIN', 'Viết lại câu bằng subquery lồng nhau', 'Chạy ANALYZE để cập nhật thống kê'],
      k: 2,
      why: 'Planner chọn cách join theo ước lượng; thống kê cũ dẫn tới kế hoạch sai.',
    },
    {
      q: 'Chèn 1 triệu dòng bằng 1 triệu câu INSERT tự commit chậm chủ yếu vì đâu?',
      a: ['Vì index phải sắp xếp lại sau mỗi dòng', 'Vì mỗi câu là một vòng mạng và một lần ép log', 'Vì database giới hạn 1000 câu INSERT mỗi giây'],
      k: 1,
      why: 'Chi phí cố định của mỗi lần đi về và mỗi lần commit lớn hơn nhiều so với việc ghi một dòng.',
    },
    {
      q: 'Dùng addBatch với MySQL Connector/J mà vẫn chậm. Thiếu gì?',
      a: ['rewriteBatchedStatements=true', 'cachePrepStmts=true và useServerPrepStmts=true', 'autoReconnect=true'],
      k: 0,
      why: 'Không bật thì driver vẫn gửi từng câu INSERT riêng lẻ.',
    },
    {
      q: 'Vì sao không nên chèn cả 1 triệu dòng trong một giao dịch duy nhất?',
      a: ['Vì database không cho giao dịch quá 1000 dòng', 'Vì index sẽ bị tắt cho tới khi commit', 'Vì giữ khoá lâu, undo phình và replica trễ'],
      k: 2,
      why: 'Lô vừa phải, mỗi lô một giao dịch ngắn, cân bằng giữa tốc độ và an toàn.',
    },
    {
      q: 'Cách nạp dữ liệu lớn nhanh nhất vào PostgreSQL?',
      a: ['INSERT từng dòng trong vòng lặp', 'COPY từ file hoặc luồng dữ liệu', 'INSERT ... SELECT từ bảng tạm trên ứng dụng'],
      k: 1,
      why: 'COPY bỏ qua phần lớn chi phí phân tích và gửi từng câu lệnh.',
    },
    {
      q: 'Trong APM, một request có 100 thanh span nhỏ giống nhau gọi database. Đó là dấu hiệu gì?',
      a: ['N+1 query', 'Deadlock giữa các request', 'Pool kết nối quá lớn'],
      k: 0,
      why: 'Cùng một câu lặp lại cho từng phần tử của danh sách.',
    },
    {
      q: 'work_mem quá nhỏ ảnh hưởng hash join trong PostgreSQL thế nào?',
      a: ['Hash join bị tắt hoàn toàn', 'Planner luôn chọn merge join thay thế', 'Bảng băm tràn ra đĩa, join chậm đi'],
      k: 2,
      why: 'Không đủ bộ nhớ thì bảng băm chia thành nhiều phần ghi tạm ra đĩa.',
    },
    {
      q: 'Trong GraphQL, công cụ nào thường dùng để tránh N+1?',
      a: ['Apollo Federation', 'DataLoader', 'Persisted queries'],
      k: 1,
      why: 'DataLoader gom các lần lấy theo id trong cùng một vòng xử lý thành một lần gọi.',
    },
  ],

  practice: {
    why: 'Sau khi đã có index, phần lớn thời gian chờ database đến từ số lần đi về và cách ghi, không phải từng câu lệnh. Sửa N+1 và chèn theo lô thường là thay đổi nhỏ nhất mang lại nhiều tốc độ nhất trong cả dự án.',
    scene: 'Trang quản trị liệt kê 50 đơn hàng, mỗi đơn hiện tên khách, tên shipper và số món. Trang mất 600 ms dù slow log trống. Song song đó, job đồng bộ sản phẩm từ nhà cung cấp mỗi đêm chạy 2 tiếng để ghi 3 triệu dòng.',
    how: [
      'Bật đếm query mỗi request ở môi trường dev (Hibernate statistics, Django debug toolbar, middleware tự viết) và đặt ngưỡng cảnh báo.',
      'Viết test chặn hồi quy: endpoint danh sách không được chạy quá vài query, bất kể số phần tử.',
      'Danh sách dùng JOIN hoặc gom WHERE IN; GraphQL dùng DataLoader.',
      'Job ghi dùng lô 500 tới 2000 dòng, mỗi lô một giao dịch; nạp đầu dùng COPY hoặc LOAD DATA.',
    ],
    code: `// Spring Data JPA: lấy đơn kèm khách và shipper trong một câu
@EntityGraph(attributePaths = {"customer", "shipper"})
Page<Order> findByStatus(String status, Pageable page);

// Test chặn N+1 (Hibernate statistics)
stats.clear();
mvc.perform(get("/admin/orders"));
assertThat(stats.getPrepareStatementCount()).isLessThanOrEqualTo(4);

// Ghi theo lô
for (List<Row> chunk : Lists.partition(rows, 1000)) {
  tx.execute(s -> { jdbc.batchUpdate(SQL, chunk, 1000, SETTER); return null; });
}`,
    mistakes: [
      'Chỉ nhìn slow log và kết luận database không có vấn đề, trong khi mỗi request chạy hàng trăm câu nhỏ.',
      'Bật eager loading cho mọi quan hệ để tránh N+1, rồi mỗi query kéo về cả cây dữ liệu không cần.',
      'Dùng addBatch mà quên rewriteBatchedStatements, hoặc gom cả triệu dòng vào một giao dịch.',
    ],
  },
};
