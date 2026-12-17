// File nội bộ của MySQL (InnoDB) và PostgreSQL: trang, file bảng, redo/WAL, undo, binlog, doublewrite; vì sao đĩa đầy và file không nhỏ lại.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const MY = [
  { c: ['orders.ibd', 'du lieu + index'] },
  { c: ['ibdata1', 'he thong'] },
  { c: ['#innodb_redo', 'redo log'] },
  { c: ['binlog.0042', 'cho replica'] },
];
const PG = [
  { c: ['base/16384/24601', 'bang orders'] },
  { c: ['24601_fsm, _vm', 'cho trong'] },
  { c: ['pg_wal/', 'WAL'] },
  { c: ['pg_xact/', 'trang thai tx'] },
];
const mark = (rows, i, tone) => rows.map((r, j) => (j === i ? { ...r, tone } : r));
const D = (n, tone = 'info') => Array.from({ length: n }, () => ({ v: '■', tone }));

export const dbFiles = {
  id: 'file-noi-bo-db',
  kind: 'flow',
  m: 'ops',
  map: [-8.9, 1.2, 1],
  title: 'File nội bộ của MySQL và PostgreSQL',
  sub: 'Xoá 50 triệu dòng mà đĩa không trống ra. Database thật ra là vài loại file: trang dữ liệu, nhật ký ghi trước, undo, binlog. Biết file nào lớn lên vì sao thì biết cách xử lý khi đĩa đầy.',
  min: 11,
  legend: ['data', 'req', 'err', 'msg'],
  legendNames: { data: 'Ghi xuống đĩa', req: 'Lệnh', err: 'Đầy hoặc hỏng', msg: 'Gửi replica' },

  groups: [],

  nodes: [
    { id: 'ap', icon: 'server', x: 110, y: 160, t: 'Ứng dụng', s: '5 nghìn dòng / giây' },
    { id: 'fs', icon: 'table', x: 470, y: 200, cw: 128, cols: ['file', 'vai tro'], rows: MY, t: 'Dữ liệu MySQL' },
    { id: 'dk', icon: 'log', x: 470, y: 400, cap: 8, t: 'Đĩa', offs: false, arrow: false, items: D(5) },
    { id: 'pg', icon: 'box', g: 'rows', tint: '#7a8a2e', x: 820, y: 160, w: 210, h: 56, t: 'Trang 16 KB', s: 'đơn vị đọc ghi', o: 0 },
    { id: 'rp', icon: 'server', x: 820, y: 390, t: 'Replica', s: 'đọc binlog', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'ap', b: 'fs', k: 'data' },
  ],

  steps: [
    {
      name: 'Đĩa đầy lúc 3 giờ sáng',
      tag: 'Vấn đề',
      head: 'Xoá 50 triệu dòng log cũ, đĩa vẫn đầy',
      say: 'Ba giờ sáng, cảnh báo đĩa của database còn hai phần trăm. Bạn vội xoá năm mươi triệu dòng log cũ trong bảng. Câu DELETE chạy xong, đĩa vẫn đầy, có khi còn đầy hơn. Lý do nằm ở chỗ database lưu dữ liệu xuống đĩa như thế nào. Khi biết từng loại file sinh ra để làm gì, bạn sẽ biết file nào có thể dọn, file nào không được đụng vào.',
      set: { ap: { st: 'warn', b: 'DELETE 50 triệu dòng' }, dk: { st: 'bad', b: 'còn 2%', items: D(8, 'bad') }, fs: { st: 'warn', b: 'không nhỏ đi' } },
      go: [{ a: 'ap', b: 'fs', k: 'req', t: 'DELETE', n: 1 }],
    },
    {
      name: 'Cuốn sổ đóng gáy',
      tag: 'Ví von',
      head: 'Gạch một dòng trong sổ, sổ không mỏng đi',
      say: 'Hình dung kế toán ghi sổ cái đóng gáy. Mỗi trang có nhiều dòng. Xoá một khoản thì gạch dòng đó đi, trang vẫn còn, sau này ghi khoản mới vào chỗ trống. Muốn sổ mỏng lại thì phải chép sang cuốn mới. Ngoài sổ cái, kế toán còn một cuốn nháp ghi nhanh mọi thay đổi trước, để mất điện giữa chừng vẫn biết mình đã làm tới đâu. Database cũng có đúng hai thứ đó.',
      set: { ap: { st: undefined, b: undefined }, dk: { st: undefined, b: undefined, items: D(5) }, fs: { st: undefined, b: undefined } },
    },
    {
      name: 'Bên trong InnoDB',
      tag: 'Cơ chế',
      head: 'Mỗi bảng một file .ibd, chia thành trang 16 KB',
      say: 'Với MySQL InnoDB, mặc định mỗi bảng có một file đuôi i b d, chứa cả dữ liệu lẫn index, chia thành các trang mười sáu kilobyte. File ibdata1 là vùng hệ thống dùng chung. Thư mục redo chứa nhật ký ghi trước, dùng để phục hồi khi sập. Binlog là nhật ký riêng của MySQL để replica sao chép và để khôi phục tới một thời điểm. Ngoài ra còn undo, giữ bản cũ của dòng cho các giao dịch đang đọc.',
      set: merge(show('pg'), { fs: { st: 'info', rows: MY }, pg: { st: 'info', b: 'InnoDB' } }),
    },
    {
      name: 'Bên trong PostgreSQL',
      tag: 'Cơ chế',
      head: 'Mỗi bảng là một file đánh số, trang 8 KB, cắt mỗi 1 GB',
      say: 'PostgreSQL đặt mỗi bảng thành một file mang số định danh trong thư mục base, trang tám kilobyte, file dài quá một gigabyte thì cắt thành đoạn tiếp theo. Mỗi bảng có thêm hai file nhỏ: bản đồ chỗ trống và bản đồ hiển thị, phục vụ vacuum. Giá trị dài được tách ra bảng TOAST riêng. Thư mục pg wal là nhật ký ghi trước, còn pg xact ghi giao dịch nào đã commit.',
      set: { fs: { st: 'info', rows: PG, t: 'Dữ liệu PostgreSQL' }, pg: { st: 'info', b: 'PostgreSQL', t: 'Trang 8 KB' } },
    },
    {
      name: 'Một lần ghi đi đâu',
      tag: 'Cơ chế',
      head: 'Ghi nhật ký trước, trang dữ liệu ghi sau',
      say: 'Khi bạn UPDATE một dòng, database sửa trang trong bộ nhớ, rồi ghi thay đổi vào redo hoặc WAL và đẩy xuống đĩa trước khi báo commit thành công. Trang dữ liệu thật được ghi xuống sau, theo đợt, gọi là checkpoint. Ghi tuần tự vào nhật ký nhanh hơn nhiều so với ghi lung tung vào trang. Nếu sập giữa chừng, database đọc lại nhật ký để làm lại phần chưa kịp ghi.',
      set: merge(show('rp'), { fs: { st: 'ok', rows: mark(MY, 2, 'ok'), t: 'Dữ liệu MySQL' }, pg: { st: undefined, b: undefined, t: 'Trang 16 KB' }, rp: { st: 'info', b: 'nhận binlog' }, ap: { st: 'ok', b: 'commit' } }),
      go: [
        { a: 'ap', b: 'fs', k: 'data', t: '1. redo', n: 1 },
        { a: 'fs', b: 'pg', k: 'data', t: '2. checkpoint', n: 2, d: 700 },
        { a: 'fs', b: 'rp', k: 'msg', t: 'binlog', d: 1000 },
      ],
    },
    {
      name: 'DELETE không trả đĩa',
      tag: 'Lỗi hay gặp',
      head: 'Chỗ trống nằm lại trong file để dùng lại, không trả cho hệ điều hành',
      say: 'Quay lại câu DELETE. Các dòng bị xoá để lại chỗ trống trong trang, file vẫn giữ nguyên kích thước để dùng lại cho dòng mới. Tệ hơn, chính câu DELETE sinh ra rất nhiều redo, undo và binlog, nên đĩa còn đầy hơn. Muốn file nhỏ lại phải dựng lại bảng: MySQL dùng ALTER TABLE FORCE hay OPTIMIZE TABLE, chạy online. PostgreSQL VACUUM FULL khoá cả bảng, nên thực tế người ta dùng pg repack. Cả hai cần thêm chỗ trống bằng kích thước bảng.',
      set: merge(hide('rp'), { ap: { st: 'warn', b: 'DELETE xong' }, fs: { st: 'bad', b: 'vẫn 120 GB', rows: mark(MY, 0, 'warn') }, dk: { st: 'bad', b: 'binlog còn tăng', items: D(8, 'bad') } }),
      go: [{ a: 'ap', b: 'fs', k: 'err', t: 'DELETE', n: 1 }],
    },
    {
      name: 'Nhật ký ăn hết đĩa',
      tag: 'Lỗi hay gặp',
      head: 'Binlog không có hạn xoá; slot replication bị bỏ quên giữ WAL',
      say: 'Hai thủ phạm phổ biến hơn cả bảng to. MySQL: binlog không được đặt thời hạn xoá, tích luỹ hàng tháng. Đặt binlog expire logs seconds, và đừng bao giờ xoá file binlog bằng lệnh rm, hãy dùng PURGE BINARY LOGS. PostgreSQL: một replication slot của replica hoặc công cụ CDC đã ngừng, nhưng slot vẫn bắt giữ toàn bộ WAL chưa được đọc. pg wal cứ thế phình. Đặt max slot wal keep size và cảnh báo slot không hoạt động.',
      set: merge(show('rp'), { rp: { st: 'bad', b: 'đã tắt 2 tuần' }, ap: { st: undefined, b: undefined }, fs: { st: 'bad', b: undefined, rows: mark(MY, 3, 'bad') }, dk: { st: 'bad', b: 'binlog 400 GB', items: D(8, 'bad') } }),
      go: [{ a: 'fs', b: 'rp', k: 'err', t: 'không ai đọc', n: 1 }],
    },
    {
      name: 'ibdata1 chỉ lớn lên',
      tag: 'Lỗi hay gặp',
      head: 'Giao dịch dài làm undo phình, vùng hệ thống không co lại',
      say: 'Ở MySQL bản cũ, undo nằm trong ibdata1. Một giao dịch mở suốt đêm, như trong bài long transaction, buộc database giữ mọi bản cũ, ibdata1 phình lên vài chục gigabyte và không bao giờ nhỏ lại được nữa, trừ khi dump rồi dựng lại cả instance. MySQL tám đã tách undo ra file riêng có thể tự cắt ngắn. PostgreSQL không có undo, bản cũ nằm ngay trong bảng, nên giao dịch dài làm bảng phình thay vào đó.',
      set: merge(hide('rp'), { fs: { st: 'bad', b: 'ibdata1 60 GB', rows: mark(MY, 1, 'bad') }, ap: { st: 'warn', b: 'tx mở 9 giờ' }, dk: { st: 'warn', b: undefined, items: D(7, 'warn') } }),
    },
    {
      name: 'Trang ghi dở',
      tag: 'Cơ chế',
      head: 'Mất điện giữa lúc ghi 16 KB: doublewrite và full page writes',
      say: 'Đĩa thường ghi nguyên tử theo khối bốn kilobyte, còn trang InnoDB là mười sáu. Mất điện đúng lúc ghi, trang có thể nửa cũ nửa mới, nhật ký cũng không cứu được vì nó chỉ ghi phần thay đổi. InnoDB ghi trang vào vùng doublewrite trước rồi mới ghi vào chỗ thật. PostgreSQL ghi nguyên trang vào WAL ở lần sửa đầu tiên sau checkpoint. Thấy nói tắt hai cơ chế này để nhanh hơn thì đừng làm, trừ khi hệ thống file đảm bảo ghi nguyên tử.',
      set: { fs: { st: 'info', b: undefined, rows: MY }, ap: { st: undefined, b: undefined }, pg: { st: 'bad', b: 'nửa cũ nửa mới' }, dk: { st: 'info', b: 'khối 4 KB', items: D(5) } },
      go: [{ a: 'fs', b: 'pg', k: 'err', t: 'mất điện', n: 1 }],
    },
    {
      name: 'Chép thư mục khi đang chạy',
      tag: 'Lỗi hay gặp',
      head: 'Bản sao chép bằng cp hay rsync khi database chạy là bản hỏng',
      say: 'Một cách sao lưu nghe hợp lý: rsync thư mục dữ liệu sang máy khác. Khi database đang chạy, file trang và file nhật ký ở các thời điểm khác nhau, bản sao không khởi động được hoặc âm thầm sai dữ liệu. Dùng công cụ đúng: Percona XtraBackup hoặc MySQL Enterprise Backup, pg basebackup, hoặc snapshot đĩa nhất quán của nhà cung cấp cloud. Và luôn thử khôi phục định kỳ, vì bản sao lưu chưa từng khôi phục thì chưa chắc dùng được.',
      set: merge(show('rp'), { rp: { st: 'bad', b: 'không khởi động', t: 'Bản sao rsync', s: 'chép lúc đang chạy' }, pg: { st: undefined, b: undefined }, dk: { st: undefined, b: undefined } }),
      go: [{ a: 'fs', b: 'rp', k: 'err', t: 'rsync', n: 1 }],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đo dung lượng theo từng loại file, đừng chỉ nhìn tổng đĩa',
      say: 'Cảnh báo theo tổng đĩa là chưa đủ, cần biết phần nào đang lớn. Kích thước từng bảng và phần trống bên trong: information schema tables với data free ở MySQL, pg total relation size ở PostgreSQL. Tổng kích thước binlog hoặc pg wal. Các replication slot và lượng WAL mỗi slot đang giữ. Và tốc độ tăng mỗi ngày, để biết còn bao nhiêu ngày trước khi đầy.',
      set: merge(hide('rp'), { fs: { st: 'info', b: 'data_free, slot', rows: MY }, dk: { st: 'info', b: 'còn 23 ngày', items: D(5) }, ap: { st: undefined, b: undefined } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Trang, nhật ký ghi trước, và những file chỉ lớn lên',
      say: 'Tóm lại. Dữ liệu nằm trong các trang, xoá dòng chỉ để lại chỗ trống, muốn trả đĩa phải dựng lại bảng. Mọi thay đổi đi qua nhật ký ghi trước, rồi trang mới được ghi sau. Binlog và WAL cần thời hạn xoá, slot không hoạt động cần cảnh báo. Giao dịch dài làm undo hoặc bảng phình. Và sao lưu bằng công cụ của database, không chép thư mục khi đang chạy.',
      set: { fs: { st: 'ok', b: undefined }, dk: { st: 'ok', b: undefined, items: D(4, 'ok') }, pg: { st: 'ok', b: undefined } },
    },
  ],

  keys: [
    'InnoDB: mỗi bảng một file .ibd, trang 16 KB; ibdata1 là vùng hệ thống; redo để phục hồi; binlog cho replica và khôi phục theo thời điểm.',
    'PostgreSQL: bảng là file đánh số trong base/, trang 8 KB, cắt mỗi 1 GB; pg_wal là nhật ký ghi trước.',
    'DELETE không trả đĩa; muốn file nhỏ lại phải dựng lại bảng (OPTIMIZE / ALTER FORCE, pg_repack) và cần thêm chỗ trống.',
    'Đặt thời hạn xoá binlog, giới hạn WAL mà slot giữ, cảnh báo slot không hoạt động.',
    'Doublewrite và full_page_writes chống trang ghi dở; sao lưu bằng công cụ của database, không rsync khi đang chạy.',
  ],
  code: `-- MySQL: bảng nào to, bao nhiêu là chỗ trống bên trong
SELECT table_name,
       ROUND((data_length + index_length) / 1024 / 1024 / 1024, 1) AS gb,
       ROUND(data_free / 1024 / 1024 / 1024, 1) AS free_gb
FROM information_schema.tables
WHERE table_schema = 'shop' ORDER BY gb DESC LIMIT 10;

SET PERSIST binlog_expire_logs_seconds = 604800;   -- giữ binlog 7 ngày
PURGE BINARY LOGS BEFORE NOW() - INTERVAL 7 DAY;    -- không dùng rm

-- PostgreSQL: slot nào đang giữ WAL
SELECT slot_name, active,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS giu_lai
FROM pg_replication_slots;

ALTER SYSTEM SET max_slot_wal_keep_size = '50GB';`,
  quiz: [
    {
      q: 'Xoá 50 triệu dòng bằng DELETE, vì sao file của bảng không nhỏ đi?',
      a: ['Vì DELETE chỉ đánh dấu xoá, dữ liệu vẫn đọc được bằng SELECT', 'Vì chỗ trống nằm lại trong file để dùng cho dòng mới', 'Vì hệ điều hành cần khởi động lại mới cập nhật dung lượng'],
      k: 1,
      why: 'Muốn trả đĩa phải dựng lại bảng.',
    },
    {
      q: 'Trong MySQL InnoDB, file .ibd của một bảng chứa gì?',
      a: ['Dữ liệu và các index của bảng đó', 'Chỉ các câu lệnh đã chạy trên bảng để replica đọc', 'Bản sao lưu tự động của bảng mỗi ngày một lần'],
      k: 0,
      why: 'Với innodb_file_per_table, mỗi bảng có một file riêng.',
    },
    {
      q: 'Vì sao database ghi vào redo hoặc WAL trước rồi mới ghi trang dữ liệu?',
      a: ['Vì trang dữ liệu chỉ được ghi khi database tắt máy', 'Vì nhật ký nén tốt hơn nhiều nên tiết kiệm dung lượng đĩa hơn so với trang', 'Vì ghi tuần tự nhanh, và sập thì đọc lại nhật ký để phục hồi'],
      k: 2,
      why: 'Trang được ghi sau theo đợt ở checkpoint.',
    },
    {
      q: 'Cách đúng để xoá binlog cũ của MySQL?',
      a: ['Xoá trực tiếp các file binlog bằng lệnh rm trên máy chủ', 'PURGE BINARY LOGS hoặc đặt binlog_expire_logs_seconds', 'Tắt binlog đi rồi bật lại để database tự dọn sạch'],
      k: 1,
      why: 'rm làm lệch file chỉ mục binlog của MySQL.',
    },
    {
      q: 'pg_wal phình to dù không có giao dịch dài. Nghi ngờ đầu tiên?',
      a: ['Một replication slot không còn ai đọc', 'Bảng thiếu index nên WAL ghi nhiều hơn bình thường', 'Autovacuum đang chạy quá thường xuyên trên bảng lớn'],
      k: 0,
      why: 'Slot giữ mọi WAL mà nó chưa đọc.',
    },
    {
      q: 'PostgreSQL: muốn thu nhỏ bảng mà không khoá bảng lâu, dùng gì?',
      a: ['VACUUM FULL vào giờ cao điểm cho nhanh', 'TRUNCATE rồi chèn lại dữ liệu từ bản sao lưu', 'pg_repack'],
      k: 2,
      why: 'VACUUM FULL khoá cả bảng trong suốt thời gian chạy.',
    },
    {
      q: 'Doublewrite buffer của InnoDB chống lại vấn đề gì?',
      a: ['Hai giao dịch cùng ghi một dòng gây mất cập nhật', 'Trang 16 KB bị ghi dở khi mất điện', 'Replica nhận binlog bị trùng lặp hai lần'],
      k: 1,
      why: 'Đĩa chỉ ghi nguyên tử theo khối nhỏ hơn trang.',
    },
    {
      q: 'Sao lưu bằng rsync thư mục dữ liệu khi database đang chạy có vấn đề gì?',
      a: ['Bản sao có thể không khởi động hoặc sai dữ liệu', 'Chỉ chậm hơn công cụ chuyên dụng, kết quả vẫn đúng', 'Database tự khoá mọi ghi trong lúc rsync đang chạy'],
      k: 0,
      why: 'File trang và nhật ký được chép ở những thời điểm khác nhau.',
    },
    {
      q: 'ibdata1 của MySQL bản cũ phình lên 60 GB sau một giao dịch chạy suốt đêm. Vì sao?',
      a: ['Vì binlog được ghi vào ibdata1 khi giao dịch quá dài', 'Vì index của mọi bảng được chuyển vào ibdata1 khi đầy', 'Vì undo giữ bản cũ của dòng nằm trong ibdata1'],
      k: 2,
      why: 'MySQL 8 tách undo ra file riêng có thể cắt ngắn.',
    },
    {
      q: 'Trang dữ liệu mặc định của PostgreSQL lớn bao nhiêu?',
      a: ['16 KB', '8 KB', '4 KB'],
      k: 1,
      why: 'InnoDB là 16 KB.',
    },
    {
      q: 'Chỉ số nào giúp biết còn bao lâu nữa đĩa database đầy?',
      a: ['Tốc độ tăng dung lượng mỗi ngày theo từng loại file', 'Số kết nối đang mở tới database lúc cao điểm', 'Số câu truy vấn chậm xuất hiện trong slow log mỗi giờ'],
      k: 0,
      why: 'Chia phần còn trống cho tốc độ tăng.',
    },
    {
      q: 'Dựng lại bảng 120 GB để thu nhỏ file cần chuẩn bị gì trước?',
      a: ['Tắt binlog trong lúc chạy để đỡ tốn đĩa', 'Xoá hết index rồi tạo lại sau khi xong', 'Đủ chỗ trống cho một bản sao của bảng'],
      k: 2,
      why: 'Bảng mới được dựng song song trước khi thay bảng cũ.',
    },
  ],

  practice: {
    why: 'Đĩa database đầy là một trong những sự cố hay gặp nhất và gây dừng ghi toàn bộ hệ thống. Người trực mà không biết file nào được phép dọn thường làm tình hình tệ hơn, ví dụ xoá file binlog bằng tay hoặc chạy VACUUM FULL giữa giờ cao điểm.',
    scene: 'Database PostgreSQL 500 GB của hệ thống đặt hàng, đĩa tăng 8 GB mỗi ngày dù lượng đơn không đổi. Có một công cụ CDC đã được thử nghiệm và tắt từ tháng trước.',
    how: [
      'Kiểm pg_replication_slots: slot của công cụ CDC không hoạt động nhưng giữ 180 GB WAL; xoá slot sau khi xác nhận không ai dùng.',
      'Đặt max_slot_wal_keep_size và cảnh báo khi slot không hoạt động quá 1 giờ.',
      'Liệt kê bảng lớn nhất và tỉ lệ dòng chết; bảng log thì chuyển sang phân vùng theo tháng để xoá bằng DROP PARTITION.',
      'Dashboard dung lượng theo loại: bảng, index, pg_wal, và số ngày còn lại trước khi đầy.',
    ],
    code: `-- Xoá dữ liệu cũ mà không làm phình bảng: phân vùng theo tháng
CREATE TABLE events (id bigint, created_at timestamptz, payload jsonb)
  PARTITION BY RANGE (created_at);
CREATE TABLE events_2026_12 PARTITION OF events
  FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');

-- Hết hạn giữ: bỏ cả phân vùng, trả đĩa ngay, không sinh dòng chết
DROP TABLE events_2026_06;

-- Slot bị bỏ quên
SELECT pg_drop_replication_slot('cdc_test');`,
    mistakes: [
      'Xoá file binlog hoặc file trong pg_wal bằng tay khi đĩa đầy.',
      'Chạy VACUUM FULL hoặc DELETE hàng chục triệu dòng giữa giờ cao điểm để "trả đĩa".',
      'Sao lưu bằng cách chép thư mục dữ liệu khi database đang chạy và chưa từng thử khôi phục.',
    ],
  },
};
