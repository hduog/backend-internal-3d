// Bài heap, CTID và VACUUM trong PostgreSQL dạng sơ đồ luồng: UPDATE ghi bản mới, bloat, giao dịch mở lâu, visibility map.
import { hide, merge, show } from './util.js';

const COLS = ['ctid', 'name', 'state'];
const R = (ctid, name, st, tone) => ({ c: [ctid, name, st], tone });
const H0 = {
  start: [R('(0,1)', 'An', 'live'), R('(0,2)', 'Binh', 'live'), R('(0,3)', 'Chi', 'live')],
  upd: [R('(0,1)', 'An', 'live'), R('(0,2)', 'Binh', 'dead', 'bad'), R('(0,3)', 'Chi', 'live')],
  bloat: [R('(0,1)', 'An', 'dead', 'bad'), R('(0,2)', 'Binh', 'dead', 'bad'), R('(0,3)', 'Chi', 'dead', 'bad')],
  clean: [R('(0,1)', '', 'free', 'ok'), R('(0,2)', '', 'free', 'ok'), R('(0,3)', '', 'free', 'ok')],
};
const H1 = {
  start: [R('(1,1)', 'Dung', 'live'), R('(1,2)', '', 'free')],
  upd: [R('(1,1)', 'Dung', 'live'), R('(1,2)', 'Binh2', 'live', 'ok')],
  bloat: [R('(1,1)', 'Dung', 'live'), R('(1,2)', 'Binh2', 'dead', 'bad'), R('(1,3)', 'An2', 'live'), R('(1,4)', 'Binh3', 'live')],
};
const IDX = {
  start: [{ c: ['An', '(0,1)'] }, { c: ['Binh', '(0,2)'] }, { c: ['Chi', '(0,3)'] }],
  upd: [{ c: ['An', '(0,1)'] }, { c: ['Binh', '(0,2)'], tone: 'bad' }, { c: ['Binh2', '(1,2)'], tone: 'ok' }, { c: ['Chi', '(0,3)'] }],
};

export const heapVacuum = {
  id: 'heap-vacuum',
  kind: 'flow',
  m: 'db',
  title: 'Heap, CTID và VACUUM trong PostgreSQL',
  sub: 'UPDATE thực chất làm gì, vì sao bảng phình to dù không thêm dòng, và index-only scan cần gì.',
  min: 9,
  legend: ['req', 'read', 'data', 'err'],
  legendNames: { req: 'Câu lệnh ghi', read: 'Index trỏ về heap', data: 'VACUUM dọn' },

  groups: [],

  nodes: [
    { id: 'q', icon: 'box', g: 'code', tint: '#2f6fd0', x: 140, y: 140, w: 190, h: 54, t: 'UPDATE users', s: 'đổi tên Binh' },
    { id: 'idx', icon: 'table', x: 140, y: 310, cw: 64, cols: ['name', 'ctid'], rows: IDX.start, t: 'Index trên name' },
    { id: 'h0', icon: 'table', x: 440, y: 200, cw: 66, cols: COLS, rows: H0.start, t: 'Heap: trang 0' },
    { id: 'h1', icon: 'table', x: 730, y: 200, cw: 66, cols: COLS, rows: H1.start, t: 'Heap: trang 1' },
    { id: 'vac', icon: 'box', g: 'gear', tint: '#1a9a8a', x: 860, y: 340, w: 170, h: 54, t: 'Autovacuum', s: 'chạy ngầm', o: 0 },
    { id: 'tx', icon: 'box', g: 'clock', tint: '#d8453f', x: 440, y: 410, w: 200, h: 54, t: 'Giao dịch mở', s: 'từ 3 giờ trước', o: 0 },
    { id: 'vm', icon: 'table', x: 440, y: 410, cw: 92, cols: ['vm page', 'all visible'], rows: [{ c: ['0', 'yes'], tone: 'ok' }, { c: ['1', 'no'] }], o: 0 },
  ],

  links: [
    { id: 'Li0', a: 'idx', b: 'h0', k: 'read' },
    { id: 'Li1', a: 'idx', b: 'h1', k: 'read', bend: 90, o: 0 },
  ],

  steps: [
    {
      name: 'Bảng phình to',
      tag: 'Vấn đề',
      head: 'Không thêm dòng nào, bảng vẫn to gấp ba',
      say: 'Bảng users có một triệu dòng. Cả tháng chỉ có UPDATE, không INSERT dòng mới nào. Vậy mà dung lượng bảng tăng gấp ba, index cũng phình theo, và truy vấn chậm dần. Muốn hiểu vì sao, phải biết UPDATE trong PostgreSQL thực chất làm gì.',
      set: { h0: { st: 'warn', b: 'to gấp ba' }, q: { st: 'warn' } },
      go: [{ a: 'q', b: 'h0', k: 'req', t: 'UPDATE', n: 1 }],
    },
    {
      name: 'Sổ ghi bằng mực',
      tag: 'Ví von',
      head: 'Sổ viết bằng mực: không tẩy, chỉ gạch và viết dòng mới',
      say: 'Hình dung một cuốn sổ viết bằng bút mực. Muốn sửa một dòng, ta không tẩy được, chỉ gạch dòng cũ rồi viết dòng mới vào chỗ trống. Người khác đang đọc dở vẫn còn thấy dòng cũ. Sửa nhiều thì sổ đầy dòng gạch và dày lên. Phải có người định kỳ đi dọn những dòng gạch không ai còn cần, để lấy chỗ viết tiếp.',
      set: { h0: { st: undefined, b: undefined }, q: { st: undefined } },
    },
    {
      name: 'Heap và CTID',
      tag: 'Cơ chế',
      head: 'Bảng là một heap, mỗi dòng có địa chỉ CTID',
      say: 'PostgreSQL không xếp bảng theo khoá chính như MySQL. Bảng là một heap: các trang chứa dòng theo thứ tự được ghi vào. Mỗi dòng có một địa chỉ vật lý gọi là CTID, gồm số trang và vị trí trong trang. Không phẩy hai nghĩa là trang không, ô thứ hai.',
      set: { h0: { b: '(trang, ô)' } },
      note: [{ at: [590, 330], t: 'CTID = địa chỉ vật lý của dòng', tone: 'info', dy: 0, line: false, max: 34 }],
    },
    {
      name: 'Index trỏ CTID',
      tag: 'Cơ chế',
      head: 'Index chỉ lưu giá trị và CTID',
      say: 'Index không chứa cả dòng. Nó chỉ lưu giá trị của cột được đánh index, kèm CTID để trỏ về heap. Tìm theo tên Binh: index cho biết dòng nằm ở không phẩy hai, rồi database ghé đúng ô đó trong heap để lấy cả dòng.',
      set: { h0: { b: undefined } },
      go: [{ a: 'idx', b: 'h0', k: 'read', t: 'Binh: (0,2)', n: 1 }],
    },
    {
      name: 'UPDATE ghi bản mới',
      tag: 'Cơ chế',
      head: 'UPDATE không sửa tại chỗ',
      say: 'Đổi tên Binh. PostgreSQL không sửa ô không phẩy hai. Nó ghi một phiên bản mới của dòng vào chỗ trống, ở đây là ô một phẩy hai, còn bản cũ được đánh dấu là chết, gọi là dead tuple. Giao dịch nào bắt đầu trước lệnh UPDATE vẫn đọc được bản cũ. Cơ chế này gọi là MVCC.',
      set: { h0: { rows: H0.upd }, h1: { rows: H1.upd } },
      go: [
        { a: 'q', b: 'h1', k: 'req', t: 'bản mới', n: 1 },
        { a: 'q', b: 'h0', k: 'err', t: 'bản cũ: dead', n: 2, d: 500 },
      ],
    },
    {
      name: 'Index thêm mục',
      tag: 'Cơ chế',
      head: 'CTID đổi thì index cũng phải ghi thêm',
      say: 'Bản mới có CTID mới, nên mọi index của bảng phải thêm một mục trỏ tới một phẩy hai. Mục cũ vẫn nằm đó cho tới khi được dọn. Bảng có năm index thì một lệnh UPDATE thành sáu lần ghi. Ngoại lệ là HOT update, ta sẽ nói ở phần cách sửa.',
      set: merge(show('Li1'), { idx: { rows: IDX.upd, b: 'thêm mục' } }),
      go: [{ a: 'idx', b: 'h1', k: 'read', t: 'Binh2: (1,2)', n: 1 }],
    },
    {
      name: 'Bloat',
      tag: 'Lỗi hay gặp',
      head: 'Bản chết chồng chất: bảng và index phình to',
      say: 'Bản chết vẫn chiếm chỗ trên đĩa và trong RAM. Cập nhật liên tục mà không ai dọn thì trang đầy dần những dòng chết. Bảng và index phình to, gọi là bloat. Mỗi lần quét phải đọc qua cả dòng sống lẫn dòng chết, nên truy vấn chậm dần.',
      set: { idx: { b: 'phình to' }, h0: { rows: H0.bloat, st: 'bad', b: 'toàn dòng chết' }, h1: { rows: H1.bloat } },
      go: [
        { a: 'q', b: 'h1', k: 'req', t: 'UPDATE', n: 1, fast: true },
        { a: 'q', b: 'h1', k: 'req', t: 'UPDATE', fast: true, d: 300 },
      ],
    },
    {
      name: 'VACUUM',
      tag: 'Cơ chế',
      head: 'VACUUM dọn bản chết để dùng lại chỗ',
      say: 'VACUUM đi qua từng trang, đánh dấu chỗ của bản chết là trống, và xoá các mục index trỏ tới chúng. Autovacuum chạy việc này ngầm và tự động. Lưu ý: VACUUM thường không trả dung lượng lại cho hệ điều hành, nó chỉ để dành chỗ cho dòng mới. VACUUM FULL thì trả, nhưng khoá cả bảng suốt lúc chạy.',
      set: merge(show('vac'), {
        idx: { rows: [{ c: ['An', '(0,1)'] }, { c: ['Binh2', '(1,2)'] }, { c: ['Chi', '(0,3)'] }], b: undefined },
        h0: { rows: H0.clean, st: 'ok', b: 'có chỗ trống' },
        h1: { rows: [R('(1,1)', 'Dung', 'live'), R('(1,2)', '', 'free', 'ok'), R('(1,3)', 'An2', 'live'), R('(1,4)', 'Binh3', 'live')] },
      }),
      go: [
        { a: 'vac', b: 'h0', k: 'data', t: 'dọn', n: 1 },
        { a: 'vac', b: 'h1', k: 'data', t: 'dọn', d: 400 },
      ],
    },
    {
      name: 'Giao dịch mở lâu',
      tag: 'Lỗi hay gặp',
      head: 'Một giao dịch quên đóng chặn cả việc dọn',
      say: 'Bẫy hay gặp nhất. Một giao dịch mở từ ba giờ trước mà chưa đóng, chẳng hạn một kết nối bị treo ở trạng thái idle in transaction. Về lý thuyết nó vẫn có thể cần đọc bản cũ, nên VACUUM không được dọn mọi dòng chết sinh ra sau thời điểm đó, ở bất kỳ bảng nào. Autovacuum vẫn chạy, nhưng làm không công.',
      set: merge(show('tx'), {
        tx: { st: 'bad', b: 'chưa đóng' },
        vac: { st: 'warn', b: 'bị chặn' },
        h0: { rows: H0.bloat, st: 'bad', b: 'vẫn phình' },
        h1: { rows: H1.bloat },
      }),
      go: [{ a: 'vac', b: 'h0', k: 'err', t: 'bị chặn', n: 1 }],
    },
    {
      name: 'Visibility map',
      tag: 'Cơ chế',
      head: 'Visibility map: trang nào ai cũng thấy hết',
      say: 'VACUUM còn làm một việc nữa: cập nhật visibility map, ghi lại trang nào chỉ chứa dòng mà mọi giao dịch đều thấy được. Nhờ đó, index-only scan trả kết quả thẳng từ index mà không cần ghé heap. Trang chưa được đánh dấu thì database vẫn phải ghé heap để kiểm tra, và index-only scan chậm đi.',
      set: merge(hide('tx'), show('vm'), {
        vac: { st: undefined, b: undefined },
        h0: { rows: H0.clean, st: 'ok', b: 'all visible' },
        h1: { rows: H1.upd, st: undefined },
      }),
      go: [
        { a: 'vac', b: 'vm', k: 'data', t: 'cập nhật', n: 1 },
        { a: 'idx', b: 'vm', k: 'read', t: 'trang 0 sạch?', n: 2, d: 500 },
      ],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Ba câu hỏi để soi bloat',
      say: 'Ba câu hỏi nên đặt ra. Bảng có nhiều dòng chết không: xem cột n dead tup trong pg stat user tables. Autovacuum chạy lần cuối khi nào: cột last autovacuum. Có giao dịch nào mở quá lâu không: xem pg stat activity, sắp theo xact start. Một giao dịch mở hàng giờ là nghi phạm số một.',
      set: merge(hide('vm'), show('tx'), { h0: { st: 'warn', b: 'n_dead_tup' }, tx: { st: 'warn', b: 'xact_start' }, vac: { st: 'warn', b: 'last_autovacuum' } }),
    },
    {
      name: 'Cách sửa',
      tag: 'Cách sửa',
      head: 'Đóng giao dịch treo, chỉnh autovacuum, chừa chỗ cho HOT',
      say: 'Cách sửa. Một, đặt idle in transaction session timeout để kết nối treo tự bị cắt. Hai, với bảng cập nhật nhiều, giảm autovacuum vacuum scale factor để dọn sớm hơn. Ba, đặt fillfactor khoảng chín mươi để mỗi trang chừa chỗ: khi bản mới nằm cùng trang và không đổi cột có index, đó là HOT update, index không phải ghi thêm. Bảng đã phình nặng thì dùng pg repack thay cho VACUUM FULL để khỏi khoá bảng.',
      set: merge(hide('tx'), { h0: { st: 'ok', b: 'fillfactor 90' }, vac: { st: 'ok', b: 'dọn sớm' }, idx: { b: 'HOT: không đổi' } }),
      go: [{ a: 'vac', b: 'h0', k: 'data', t: 'dọn', n: 1 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'UPDATE là ghi mới cộng một dòng chết',
      say: 'Tóm lại: trong PostgreSQL, UPDATE là ghi một bản mới và để lại một dòng chết. Index trỏ theo CTID nên thường cũng phải ghi thêm, trừ khi là HOT update. VACUUM dọn dòng chết và cập nhật visibility map cho index-only scan. Một giao dịch mở quá lâu là đủ để chặn tất cả.',
      set: { h0: { st: undefined, b: undefined }, vac: { st: undefined, b: undefined }, idx: { b: undefined } },
    },
  ],

  keys: [
    'UPDATE = ghi bản mới + đánh dấu bản cũ là dead; mọi index thường phải thêm mục mới.',
    'HOT update giữ index nguyên nếu bản mới cùng trang và không đổi cột có index; fillfactor chừa chỗ cho việc này.',
    'VACUUM dọn bản chết nhưng thường không trả dung lượng cho hệ điều hành; VACUUM FULL khoá bảng.',
    'Một giao dịch mở lâu chặn việc dọn trên mọi bảng.',
    'Index-only scan cần visibility map được cập nhật.',
  ],
  code: `-- Xem CTID của từng dòng
SELECT ctid, * FROM users LIMIT 3;

-- Dòng chết và lần vacuum gần nhất
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 10;

-- Giao dịch mở lâu nhất
SELECT pid, state, now() - xact_start AS open_for, query
FROM pg_stat_activity
WHERE xact_start IS NOT NULL ORDER BY xact_start LIMIT 5;

-- Cắt kết nối treo trong giao dịch, chừa chỗ cho HOT update
ALTER DATABASE app SET idle_in_transaction_session_timeout = '5min';
ALTER TABLE users SET (fillfactor = 90, autovacuum_vacuum_scale_factor = 0.02);`,
  quiz: [
    {
      q: 'UPDATE một dòng trong PostgreSQL thực chất làm gì?',
      a: ['Sửa trực tiếp dữ liệu tại chỗ trong trang', 'Ghi phiên bản mới và đánh dấu bản cũ là dead', 'Xoá dòng cũ ngay rồi ghi lại vào cuối bảng'],
      k: 1,
      why: 'Đó là MVCC: các giao dịch khác có thể vẫn cần thấy bản cũ.',
    },
    {
      q: 'Autovacuum vẫn chạy đều mà bảng vẫn phình. Nghi phạm số một là gì?',
      a: ['Ổ đĩa quá chậm nên vacuum không kịp', 'Một giao dịch mở quá lâu chưa đóng', 'Bảng có quá nhiều cột và index'],
      k: 1,
      why: 'Giao dịch còn mở có thể cần thấy bản cũ, nên VACUUM không được dọn các dòng chết sinh ra sau nó.',
    },
    {
      q: 'Vì sao index-only scan vẫn có thể phải đọc heap?',
      a: ['Trang chưa được đánh dấu all-visible', 'Index thiếu cột cần cho SELECT', 'Query có ORDER BY ngược chiều index'],
      k: 0,
      why: 'Không chắc dòng nhìn thấy được thì PostgreSQL phải ghé heap kiểm tra.',
    },
  ],
};
