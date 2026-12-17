// Long transaction và chuỗi chờ metadata lock (MDL) trong MySQL: vì sao một câu ALTER làm treo cả API.
// Viết lại từ kiến thức chung và tài liệu MySQL, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const MDL = {
  t: [{ c: ['tx 77', 'SHARED', 'giu'] }],
  ta: [{ c: ['tx 77', 'SHARED', 'giu'] }, { c: ['ALTER', 'EXCL', 'cho'], tone: 'warn' }],
  tq: [{ c: ['tx 77', 'SHARED', 'giu'] }, { c: ['ALTER', 'EXCL', 'cho'], tone: 'bad' }, { c: ['SELECT', 'SHARED', 'cho'], tone: 'bad' }, { c: ['SELECT', 'SHARED', 'cho'], tone: 'bad' }],
  ok: [{ c: ['ALTER', 'EXCL', 'xong'], tone: 'ok' }],
};

export const longTransaction = {
  id: 'long-transaction',
  kind: 'flow',
  m: 'lock',
  map: [-6.2, -4.8, 1],
  title: 'Long transaction và chuỗi chờ MDL',
  sub: 'Một giao dịch quên commit cộng một câu ALTER TABLE là đủ làm cả API đứng im. Metadata lock, hàng đợi khoá và lịch sử undo phình to.',
  min: 9,
  legend: ['req', 'err', 'res'],
  legendNames: { req: 'Câu lệnh', err: 'Phải chờ', res: 'Chạy tiếp' },

  groups: [],

  nodes: [
    { id: 'tx', icon: 'box', g: 'clock', tint: '#d98a12', x: 140, y: 150, w: 210, h: 56, t: 'Giao dịch tx 77', s: 'SELECT orders, chưa commit' },
    { id: 'al', icon: 'box', g: 'gear', tint: '#d8453f', x: 140, y: 290, w: 210, h: 56, t: 'ALTER TABLE orders', s: 'thêm cột note', o: 0 },
    { id: 'api', icon: 'server', x: 140, y: 420, t: 'API đơn hàng', s: 'SELECT orders', o: 0 },
    { id: 'tb', icon: 'db', x: 480, y: 170, t: 'Bảng orders' },
    { id: 'mdl', icon: 'table', x: 480, y: 360, cw: 64, cols: ['ai', 'MDL', 'state'], rows: MDL.t, t: 'Metadata lock trên orders', o: 0 },
    { id: 'pool', icon: 'box', g: 'rows', tint: '#d8453f', x: 820, y: 150, w: 200, h: 56, t: 'Pool kết nối', s: '20/20 đang chờ', o: 0 },
    { id: 'undo', icon: 'log', x: 820, y: 330, cap: 5, t: 'undo', offs: false, arrow: false, items: [], s: 'History list length', o: 0 },
  ],

  links: [{ id: 'Lt', a: 'tx', b: 'tb', k: 'req' }],

  steps: [
    {
      name: 'Migration làm sập API',
      tag: 'Vấn đề',
      head: 'Thêm một cột rỗng mà API đơn hàng đứng im',
      say: 'Mười hai giờ trưa, đội chạy migration thêm một cột vào bảng orders. Bảng không lớn, câu ALTER lẽ ra xong trong một giây. Nhưng API đơn hàng bắt đầu timeout hàng loạt. Mở SHOW PROCESSLIST ra thì thấy cả trăm dòng cùng một trạng thái: Waiting for table metadata lock. Thủ phạm không phải câu ALTER, mà là một giao dịch đã mở từ sáng.',
      set: { tb: { st: 'bad', b: 'đứng im' } },
      note: [{ at: [820, 245], t: 'Waiting for table metadata lock', tone: 'bad', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Thợ sửa đứng chặn cửa',
      tag: 'Ví von',
      head: 'Người ngồi lì trong phòng và thợ sửa đứng chắn cửa',
      say: 'Hình dung một phòng họp. Một người vào ngồi từ sáng, quên đi ra. Thợ tới sửa phòng, cần phòng trống, nên đứng chờ ở cửa. Để không bị chen mãi, thợ chắn luôn cửa: ai tới sau cũng phải xếp hàng sau thợ, dù họ chỉ muốn vào lấy cái bút. Thế là cả hành lang ùn lại, chỉ vì một người ngồi lì.',
      set: { tb: { st: undefined, b: undefined } },
    },
    {
      name: 'Metadata lock là gì',
      tag: 'Cơ chế',
      head: 'Mọi câu lệnh đụng bảng đều giữ một khoá metadata',
      say: 'MySQL có một loại khoá ít ai để ý: metadata lock, viết tắt MDL. Mỗi câu lệnh đọc hay ghi bảng orders đều lấy một MDL dạng chia sẻ, để không ai đổi cấu trúc bảng ngay dưới chân nó. Điểm quan trọng: MDL được giữ tới khi cả giao dịch kết thúc, chứ không phải khi câu lệnh chạy xong.',
      set: merge(show('mdl'), { mdl: { rows: MDL.t }, tx: { st: 'ok', b: 'SHARED' } }),
      go: [{ a: 'tx', b: 'tb', k: 'req', t: 'SELECT', n: 1 }],
      note: [{ at: [820, 245], t: 'Giữ tới khi giao dịch kết thúc', tone: 'info', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Giao dịch ngồi lì',
      tag: 'Cơ chế',
      head: 'tx 77 đọc xong nhưng không commit',
      say: 'Giao dịch số bảy mươi bảy mở lúc chín giờ sáng, chạy một câu SELECT trên orders rồi đứng im. Có thể là code mở giao dịch rồi đi gọi một dịch vụ khác bị treo. Có thể là một bạn mở công cụ quản trị database với autocommit tắt, chạy thử một câu rồi đi ăn trưa. Câu SELECT xong từ lâu, nhưng MDL chia sẻ vẫn còn đó.',
      set: { tx: { st: 'warn', b: 'mở từ 9 giờ' } },
    },
    {
      name: 'ALTER phải chờ',
      tag: 'Cơ chế',
      head: 'ALTER cần MDL độc quyền, đợi tx 77',
      say: 'Câu ALTER TABLE cần MDL dạng độc quyền, không ai khác được giữ bất kỳ MDL nào trên bảng. Kể cả online DDL, vốn cho đọc ghi trong lúc chạy, cũng cần khoá độc quyền một thoáng ở đầu và ở cuối. tx bảy mươi bảy đang giữ MDL chia sẻ, nên ALTER đứng chờ.',
      set: merge(show('al'), { al: { st: 'warn', b: 'chờ' }, mdl: { rows: MDL.ta } }),
      go: [{ a: 'al', b: 'mdl', k: 'err', t: 'cần EXCL', n: 1 }],
    },
    {
      name: 'Mọi câu mới xếp sau ALTER',
      tag: 'Lỗi hay gặp',
      head: 'Yêu cầu khoá độc quyền được ưu tiên: SELECT mới cũng phải chờ',
      say: 'Giờ mới tới phần tệ. Để câu ALTER không bị chen mãi, yêu cầu khoá độc quyền đang chờ được ưu tiên hơn các yêu cầu chia sẻ đến sau. Nên mọi câu SELECT mới từ API, dù chẳng xung đột gì với tx bảy mươi bảy, đều phải xếp hàng sau ALTER. Bảng orders coi như đóng cửa.',
      set: merge(show('api'), { api: { st: 'bad', b: 'chờ' }, al: { st: 'bad' }, mdl: { rows: MDL.tq } }),
      go: [
        { a: 'api', b: 'mdl', k: 'err', t: 'chờ', n: 1 },
        { a: 'api', b: 'mdl', k: 'err', t: 'chờ', fast: true, d: 300 },
      ],
    },
    {
      name: 'Pool kết nối cạn',
      tag: 'Lỗi hay gặp',
      head: 'Kết nối bị giữ hết, request khác cũng chết theo',
      say: 'Mỗi request bị kẹt giữ một kết nối database. Pool chỉ có hai mươi kết nối, vài giây là hết sạch. Lúc này cả những API không đụng bảng orders cũng không lấy được kết nối, và toàn bộ dịch vụ trông như đã sập. Một giao dịch quên commit, cộng một câu ALTER vô hại, thành ra sự cố cả hệ thống.',
      set: merge(show('pool'), { pool: { st: 'bad', b: 'cạn' } }),
      go: [{ a: 'api', b: 'pool', k: 'err', t: 'hết kết nối', n: 1 }],
    },
    {
      name: 'Undo không được dọn',
      tag: 'Lỗi hay gặp',
      head: 'Không có ALTER, giao dịch dài vẫn làm hệ thống chậm dần',
      say: 'Kể cả không có ALTER nào, giao dịch dài vẫn có hại. InnoDB phải giữ các phiên bản cũ của dữ liệu trong undo log, phòng khi giao dịch đó cần đọc. Tiến trình purge không được dọn. Chỉ số History list length tăng dần từ vài nghìn lên vài triệu, truy vấn phải lội qua nhiều phiên bản cũ hơn và chậm đi. Ở PostgreSQL, cùng một nguyên nhân chặn VACUUM, như ta đã thấy ở bài heap.',
      set: merge(hide('pool', 'api', 'al'), show('undo'), { undo: { items: [{ v: 'v1', tone: 'warn' }, { v: 'v2', tone: 'warn' }, { v: 'v3', tone: 'warn' }, { v: 'v4', tone: 'bad' }, { v: 'v5', tone: 'bad' }], st: 'bad' }, mdl: { rows: MDL.t }, tb: { st: 'warn', b: 'chậm dần' } }),
      go: [{ a: 'tb', b: 'undo', k: 'err', t: 'bản cũ', n: 1 }],
    },
    {
      name: 'Giao dịch dài từ đâu ra',
      tag: 'Lỗi hay gặp',
      head: 'Gọi API trong giao dịch, job lớn, công cụ quản trị',
      say: 'Giao dịch dài thường đến từ vài chỗ quen thuộc. Một: mở giao dịch rồi gọi dịch vụ bên ngoài, hoặc gửi email, trong lúc vẫn giữ giao dịch. Hai: framework bọc cả request trong một giao dịch, request chậm thì giao dịch dài theo. Ba: job xử lý một triệu dòng trong một giao dịch duy nhất. Bốn: kết nối trả về pool khi giao dịch còn mở. Năm: công cụ quản trị tắt autocommit.',
      set: { tx: { st: 'bad', b: '3 giờ', s: 'gọi API trong giao dịch' } },
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Tìm giao dịch già nhất và ai đang giữ MDL',
      say: 'Cách phát hiện. Bảng information schema innodb trx liệt kê giao dịch đang mở, sắp theo trx started để thấy ông già nhất. Bảng performance schema metadata locks cho biết ai giữ và ai chờ MDL. View sys schema table lock waits nối sẵn hai phía, có cả câu lệnh để kill kẻ chặn. Nên có cảnh báo khi có giao dịch mở quá vài phút, và khi History list length tăng bất thường.',
      set: merge(show('mdl'), { mdl: { st: 'warn', b: 'metadata_locks' }, tx: { b: 'trx_started' }, undo: { b: 'history list' } }),
      note: [{ at: [820, 245], t: 'sys.schema_table_lock_waits', tone: 'info', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Cách sửa migration',
      tag: 'Cách sửa',
      head: 'lock_wait_timeout ngắn cho câu DDL, thử lại nhiều lần',
      say: 'Với migration: trước câu ALTER, đặt lock wait timeout của phiên chỉ vài giây. Mặc định của biến này là một năm, nghĩa là ALTER sẵn sàng đứng chờ cả năm và chặn mọi người suốt thời gian đó. Chờ quá vài giây thì ALTER tự bỏ, API chạy lại bình thường, công cụ migration thử lại sau. Trước khi chạy, kiểm tra không có giao dịch dài nào đang mở trên bảng.',
      set: merge(show('al'), hide('undo'), { al: { st: 'ok', b: 'timeout 5s', s: 'tự bỏ, thử lại sau' }, mdl: { st: 'ok', b: undefined, rows: MDL.ok }, tb: { st: 'ok', b: undefined }, tx: { st: undefined, b: undefined, s: 'đã commit' } }),
      go: [{ a: 'al', b: 'tb', k: 'res', t: 'ALTER', n: 1 }],
    },
    {
      name: 'Cách sửa trong code',
      tag: 'Cách sửa',
      head: 'Giao dịch ngắn, chia lô, có giới hạn thời gian',
      say: 'Với code: giữ giao dịch thật ngắn, chỉ bọc đúng những câu ghi cần đi cùng nhau. Gọi dịch vụ bên ngoài trước hoặc sau giao dịch. Job lớn chia lô, ví dụ một nghìn dòng một lần commit. Đặt thời gian tối đa cho câu lệnh và cho kết nối rảnh. Còn tài khoản dùng cho người, đừng tắt autocommit nếu không thật cần.',
      set: merge(show('api', 'pool'), { api: { st: 'ok', b: undefined }, pool: { st: 'ok', b: undefined, s: 'còn trống' }, tx: { s: 'commit mỗi 1000 dòng', st: 'ok' } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'MDL giữ tới hết giao dịch, DDL chờ thì mọi người chờ',
      say: 'Tóm lại. Mọi câu lệnh giữ metadata lock tới hết giao dịch. Câu ALTER cần khoá độc quyền nên phải chờ giao dịch dài, và trong lúc chờ nó chặn mọi câu đến sau, kéo theo cạn pool kết nối. Giao dịch dài còn làm undo phình và hệ thống chậm dần. Giữ giao dịch ngắn, theo dõi giao dịch già nhất, và luôn đặt lock wait timeout ngắn cho DDL.',
      set: merge(hide('api', 'pool', 'al'), { mdl: { st: undefined, rows: MDL.t }, tx: { st: undefined, s: 'SELECT orders, chưa commit' } }),
    },
  ],

  keys: [
    'Mọi câu lệnh đụng bảng giữ metadata lock (MDL) chia sẻ tới khi giao dịch kết thúc, không phải khi câu lệnh xong.',
    'ALTER TABLE cần MDL độc quyền, kể cả online DDL ở đầu và cuối.',
    'Yêu cầu MDL độc quyền đang chờ chặn mọi câu lệnh đến sau trên bảng đó; pool kết nối cạn rất nhanh.',
    'Giao dịch dài còn chặn purge, History list length tăng và truy vấn chậm dần.',
    'Đặt lock_wait_timeout vài giây cho phiên chạy DDL (mặc định là một năm); giữ giao dịch ngắn, chia lô job lớn.',
  ],
  code: `-- Giao dịch mở lâu nhất
SELECT trx_mysql_thread_id AS id, trx_started,
       TIMESTAMPDIFF(SECOND, trx_started, NOW()) AS age_s, trx_query
FROM information_schema.innodb_trx ORDER BY trx_started LIMIT 5;

-- Ai đang chặn ai trên metadata lock (cần sys schema)
SELECT object_name, waiting_pid, waiting_query,
       blocking_pid, sql_kill_blocking_connection
FROM sys.schema_table_lock_waits;

-- Chạy migration an toàn hơn
SET SESSION lock_wait_timeout = 5;   -- mặc định 31536000 giây
ALTER TABLE orders ADD COLUMN note VARCHAR(255), ALGORITHM=INSTANT;`,
  quiz: [
    {
      q: 'Metadata lock của một câu SELECT trong giao dịch được giữ tới khi nào?',
      a: ['Tới khi câu SELECT trả xong kết quả cho ứng dụng', 'Tới khi giao dịch commit hoặc rollback', 'Tới khi đọc hết các trang dữ liệu cần'],
      k: 1,
      why: 'MDL bảo vệ cấu trúc bảng cho cả giao dịch, nên chỉ nhả khi giao dịch kết thúc.',
    },
    {
      q: 'ALTER TABLE đang chờ MDL. Vì sao SELECT mới, không xung đột với ai, cũng bị treo?',
      a: ['Vì SELECT mới cũng cần MDL độc quyền', 'Vì MySQL tự khoá cả database mỗi khi có câu DDL nào', 'Vì yêu cầu độc quyền đang chờ được xếp trước'],
      k: 2,
      why: 'Để DDL không bị chen mãi, yêu cầu khoá độc quyền đang chờ được ưu tiên hơn yêu cầu chia sẻ đến sau.',
    },
    {
      q: 'Giá trị mặc định của lock_wait_timeout trong MySQL là bao lâu?',
      a: ['Một năm', '50 giây', '5 phút'],
      k: 0,
      why: 'Mặc định 31536000 giây, nên câu DDL sẵn sàng chờ rất lâu và chặn mọi người.',
    },
    {
      q: 'Online DDL (ALGORITHM=INPLACE) có cần MDL độc quyền không?',
      a: ['Không, online thì không cần khoá gì', 'Có, nhưng chỉ một thoáng ở đầu và cuối', 'Có, và giữ khoá độc quyền suốt quá trình chạy'],
      k: 1,
      why: 'Phần lớn thời gian cho đọc ghi song song, nhưng vẫn cần khoá độc quyền ngắn để chuyển trạng thái.',
    },
    {
      q: 'Không có DDL nào, giao dịch dài vẫn làm hệ thống chậm dần. Vì sao?',
      a: ['Vì giao dịch dài chiếm hết bộ nhớ đệm', 'Vì MySQL tự giảm ưu tiên của mọi kết nối khác đang mở', 'Vì purge không dọn được undo, History list tăng'],
      k: 2,
      why: 'Các phiên bản cũ phải giữ lại cho giao dịch đó, truy vấn khác phải đi qua nhiều phiên bản hơn.',
    },
    {
      q: 'Bảng nào cho biết giao dịch InnoDB nào đang mở và mở từ lúc nào?',
      a: ['information_schema.innodb_trx', 'performance_schema.threads', 'mysql.innodb_table_stats'],
      k: 0,
      why: 'Sắp theo trx_started để thấy giao dịch già nhất và câu lệnh nó đang chạy.',
    },
    {
      q: 'Thói quen nào dễ tạo giao dịch dài nhất?',
      a: ['Dùng index phủ cho câu SELECT', 'Gọi dịch vụ bên ngoài khi giao dịch còn mở', 'Bật autocommit cho tài khoản mà ứng dụng dùng để kết nối'],
      k: 1,
      why: 'Thời gian chờ mạng và dịch vụ khác cộng hết vào thời gian giữ giao dịch và khoá.',
    },
    {
      q: 'Vì sao một câu ALTER bị kẹt có thể làm sập cả những API không đụng bảng đó?',
      a: ['Vì ALTER khoá luôn mọi bảng khác', 'Vì MySQL dừng nhận kết nối mới khi có DDL', 'Vì request kẹt giữ hết kết nối trong pool'],
      k: 2,
      why: 'Pool có hạn; khi mọi kết nối đều đang chờ, request nào cũng phải đợi lấy kết nối.',
    },
    {
      q: 'Job cập nhật một triệu dòng nên commit thế nào?',
      a: ['Chia lô, ví dụ mỗi 1000 dòng commit một lần', 'Một giao dịch duy nhất để đảm bảo toàn vẹn', 'Commit sau từng dòng để không giữ khoá'],
      k: 0,
      why: 'Chia lô giữ giao dịch ngắn mà không phải trả giá commit cho từng dòng một.',
    },
    {
      q: 'View sys.schema_table_lock_waits giúp gì?',
      a: ['Liệt kê index thiếu trên các bảng lớn', 'Chỉ ra ai đang chờ và ai đang chặn metadata lock', 'Tính thời gian chạy dự kiến của câu ALTER trên bảng lớn'],
      k: 1,
      why: 'Nó nối người chờ với người chặn, kèm sẵn câu KILL để gỡ.',
    },
    {
      q: 'Đặt lock_wait_timeout = 5 trước câu ALTER mang lại gì?',
      a: ['ALTER chạy nhanh hơn năm lần', 'Mọi giao dịch khác đang mở bị cắt ngang sau đúng năm giây', 'Chờ quá năm giây thì ALTER tự bỏ, không chặn ai'],
      k: 2,
      why: 'Thà migration thất bại và thử lại còn hơn làm treo bảng trong lúc chờ.',
    },
    {
      q: 'Ở PostgreSQL, giao dịch mở quá lâu gây ra hậu quả tương tự nào?',
      a: ['VACUUM không dọn được dòng chết, bảng phình', 'Index của bảng bị đánh dấu hỏng và phải tạo lại từ đầu', 'Replica tự ngắt khỏi primary'],
      k: 0,
      why: 'Giao dịch cũ có thể cần đọc phiên bản cũ, nên VACUUM phải giữ lại các dòng chết.',
    },
  ],

  practice: {
    why: 'Sự cố "chạy migration làm sập production" gần như luôn có cùng một hình dạng: một giao dịch dài ở đâu đó, cộng một câu DDL không có timeout. Biết hình dạng này giúp em phòng trước bằng hai dòng cấu hình thay vì học qua một buổi trưa mất đơn hàng.',
    scene: 'Hệ thống deploy tự động chạy migration Flyway trước khi khởi động bản mới. Một job đối soát chạy cả đêm trong một giao dịch duy nhất. Sáng hôm sau, migration thêm cột vào bảng payments treo đúng lúc giờ cao điểm.',
    how: [
      'Mọi migration chạy với lock_wait_timeout vài giây (MySQL) hoặc lock_timeout (PostgreSQL), công cụ migration tự thử lại.',
      'Bước kiểm tra trước deploy: không có giao dịch nào mở quá vài phút trên bảng sắp đổi.',
      'Cảnh báo khi giao dịch già nhất vượt ngưỡng, và khi History list length tăng liên tục.',
      'Job lớn chia lô và commit định kỳ; không gọi dịch vụ ngoài trong giao dịch; tắt autocommit chỉ khi thật cần.',
    ],
    code: `# Flyway: đặt timeout cho phiên chạy migration (MySQL)
flyway.initSql=SET SESSION lock_wait_timeout = 5

# Spring: giao dịch chỉ bọc phần ghi, có giới hạn thời gian
@Transactional(timeout = 10)
public void confirm(long orderId) { ... }

-- Job chia lô
UPDATE payments SET reconciled = 1
WHERE reconciled = 0 AND id BETWEEN ? AND ?;   -- mỗi lô 1000 dòng, commit sau mỗi lô`,
    mistakes: [
      'Kill câu ALTER đang chờ rồi chạy lại ngay, trong khi giao dịch dài vẫn còn đó.',
      'Bọc cả request HTTP trong một giao dịch theo mặc định của framework, kể cả phần gọi dịch vụ khác.',
      'Chỉ theo dõi truy vấn chậm mà không theo dõi giao dịch mở lâu, nên không thấy kẻ chặn đang ngồi im.',
    ],
  },
};
