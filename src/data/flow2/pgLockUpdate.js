// PostgreSQL khoá gì khi UPDATE: khoá bảng ROW EXCLUSIVE, khoá dòng nằm ở xmax, chờ theo mã giao dịch,
// bốn mức khoá dòng và khoá ngoại, hàng đợi khoá khi chạy DDL. Viết lại từ tài liệu PostgreSQL.
import { hide, merge, show } from '../flow/util.js';

const TUP = {
  start: [{ c: ['(0,7)', '100', '0', 'new'] }],
  upd: [{ c: ['(0,7)', '100', '105', 'new'], tone: 'warn' }, { c: ['(3,2)', '105', '0', 'paid'], tone: 'ok' }],
};
const PL = {
  a: [{ c: ['A', 'bang', 'RowExcl', 't'] }],
  ab: [{ c: ['A', 'bang', 'RowExcl', 't'] }, { c: ['B', 'txid 105', 'Share', 'f'], tone: 'bad' }],
  ddl: [{ c: ['A', 'bang', 'RowExcl', 't'] }, { c: ['D', 'bang', 'AccExcl', 'f'], tone: 'bad' }, { c: ['R', 'bang', 'AccShr', 'f'], tone: 'bad' }],
};

export const pgLockUpdate = {
  id: 'pg-khoa-update',
  kind: 'flow',
  m: 'lock',
  map: [-3.8, -6, 1.3],
  title: 'PostgreSQL khoá gì khi UPDATE',
  sub: 'Khoá bảng tên đáng sợ nhưng hiền, khoá dòng ghi ngay trong xmax, bốn mức khoá dòng và khoá ngoại, và vì sao một câu ALTER TABLE làm treo cả bảng.',
  min: 10,
  legend: ['req', 'read', 'err', 'res'],
  legendNames: { req: 'Câu lệnh ghi', read: 'Đọc', err: 'Phải chờ', res: 'Được đi tiếp' },

  groups: [],

  nodes: [
    { id: 'ua', icon: 'box', g: 'code', tint: '#2f6fd0', x: 130, y: 140, w: 210, h: 56, t: 'Giao dịch A', s: 'txid 105, đổi status' },
    { id: 'ub', icon: 'box', g: 'code', tint: '#d98a12', x: 130, y: 285, w: 210, h: 56, t: 'Giao dịch B', s: 'UPDATE cùng dòng', o: 0 },
    { id: 'rd', icon: 'box', g: 'eye', tint: '#0e8f9e', x: 130, y: 420, w: 210, h: 56, t: 'SELECT thường', s: 'đọc đơn số 7', o: 0 },
    { id: 'tl', icon: 'box', g: 'shield', tint: '#7c55c9', x: 480, y: 140, w: 220, h: 56, t: 'Khoá bảng orders', s: 'ROW EXCLUSIVE', o: 0 },
    { id: 'tup', icon: 'table', x: 480, y: 285, cw: 62, cols: ['ctid', 'xmin', 'xmax', 'status'], rows: TUP.start, t: 'Dòng đơn số 7 trong heap' },
    { id: 'pl', icon: 'table', x: 820, y: 285, cw: 64, cols: ['ai', 'loai', 'mode', 'ok'], rows: PL.a, t: 'pg_locks', o: 0 },
    { id: 'ch', icon: 'box', g: 'code', tint: '#1e9b67', x: 820, y: 140, w: 210, h: 56, t: 'INSERT order_items', s: 'khoá ngoại tới đơn 7', o: 0 },
    { id: 'ddl', icon: 'box', g: 'gear', tint: '#d8453f', x: 820, y: 420, w: 210, h: 56, t: 'ALTER TABLE orders', s: 'ACCESS EXCLUSIVE', o: 0 },
  ],

  links: [{ id: 'La', a: 'ua', b: 'tup', k: 'req' }],

  steps: [
    {
      name: 'UPDATE treo',
      tag: 'Vấn đề',
      head: 'Một câu UPDATE đứng im, cả hàng request chờ theo',
      say: 'Một buổi sáng, câu UPDATE đổi trạng thái đơn hàng bỗng đứng im vài chục giây, kéo theo hàng loạt request khác. Nhiều bạn đoán UPDATE khoá cả bảng. Có bạn lại nghĩ PostgreSQL giữ một danh sách khoá dòng trong RAM như nhiều database khác. Cả hai đều chưa đúng. Muốn gỡ được chuyện này, phải biết chính xác UPDATE khoá những gì, và khoá nằm ở đâu.',
      set: { ua: { st: 'warn', b: 'treo' } },
      note: [{ at: [480, 412], t: 'UPDATE có khoá cả bảng không?', tone: 'info', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Tờ ghi chú trên trang sổ',
      tag: 'Ví von',
      head: 'Ghi tên người đang sửa ngay trên dòng, không cần sổ đăng ký',
      say: 'Hình dung một văn phòng không có sổ đăng ký trung tâm. Ai đang sửa dòng nào thì ghi số nhân viên của mình ngay bên lề dòng đó. Người khác tới, thấy số một trăm lẻ năm bên lề, biết dòng đang có người sửa, liền ra đứng xếp hàng trước bàn của nhân viên một trăm lẻ năm. Người đó xong việc, cả hàng được đi. Người chỉ đọc thì không cần xếp hàng, họ xem bản cũ.',
      set: { ua: { st: undefined, b: undefined } },
    },
    {
      name: 'Khoá bảng nhẹ nhàng',
      tag: 'Cơ chế',
      head: 'ROW EXCLUSIVE: tên đáng sợ nhưng gần như không chặn ai',
      say: 'Đầu tiên, UPDATE có lấy một khoá ở mức bảng, tên là ROW EXCLUSIVE. Nghe đáng sợ, nhưng nó đi chung được với chính nó, với khoá của SELECT và của SELECT FOR UPDATE. Nghĩa là nhiều giao dịch cùng UPDATE các dòng khác nhau, người khác vẫn đọc bình thường. Nó chỉ xung đột với những thao tác nặng như CREATE INDEX không có CONCURRENTLY, hay ALTER TABLE.',
      set: merge(show('tl'), { tl: { st: 'ok', b: 'hiền' }, ua: { s: 'UPDATE ... WHERE id = 7' } }),
      go: [{ a: 'ua', b: 'tl', k: 'req', t: 'RowExclusive', n: 1 }],
    },
    {
      name: 'Khoá dòng nằm ở xmax',
      tag: 'Cơ chế',
      head: 'Khoá dòng không nằm trong RAM, mà ghi vào xmax của chính dòng',
      say: 'Giờ tới khoá dòng. A cập nhật đơn số bảy. PostgreSQL ghi bản mới của dòng, và ở bản cũ nó điền xmax bằng một trăm lẻ năm, là mã giao dịch của A. Chính con số đó là khoá dòng. Nó nằm trên trang dữ liệu, không nằm trong bảng khoá chung trên bộ nhớ. Vì thế khoá một triệu dòng cũng không tốn thêm RAM cho khoá.',
      set: { tup: { rows: TUP.upd, b: 'xmax = 105' }, tl: { st: undefined, b: undefined } },
      go: [{ a: 'ua', b: 'tup', k: 'req', t: 'xmax = 105', n: 1 }],
      note: [{ at: [480, 412], t: 'xmax = mã giao dịch đang giữ dòng', tone: 'info', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Người đọc không phải chờ',
      tag: 'Cơ chế',
      head: 'SELECT thường đọc bản cũ, không đợi ai',
      say: 'Một request khác chạy SELECT đơn số bảy. Nó thấy bản cũ có xmax một trăm lẻ năm, nhưng giao dịch đó chưa commit, nên với nó bản cũ vẫn còn hiệu lực. Nó đọc trạng thái new và đi tiếp, không chờ ai. Đây là MVCC: người đọc không chặn người ghi, người ghi không chặn người đọc.',
      set: merge(show('rd'), { rd: { st: 'ok', b: 'thấy new' } }),
      go: [{ a: 'tup', b: 'rd', k: 'read', t: 'status new', n: 1 }],
    },
    {
      name: 'B chờ theo mã giao dịch',
      tag: 'Cơ chế',
      head: 'B thấy xmax còn sống, xếp hàng chờ giao dịch 105',
      say: 'Giao dịch B cũng muốn UPDATE đơn số bảy. Nó đọc dòng, thấy xmax một trăm lẻ năm vẫn đang chạy. B không chờ một khoá dòng nào cả, mà xin khoá trên chính mã giao dịch một trăm lẻ năm. Trong pg locks em sẽ thấy B có một dòng loại transactionid, mode Share, cột granted bằng false. Đây là hình dạng quen thuộc của chờ khoá dòng.',
      set: merge(show('ub', 'pl'), { rd: { st: undefined, b: undefined }, ub: { st: 'warn', b: 'chờ 105' }, pl: { rows: PL.ab } }),
      go: [
        { a: 'ub', b: 'tup', k: 'read', t: 'xmax 105?', n: 1 },
        { a: 'ub', b: 'pl', k: 'err', t: 'chờ txid 105', n: 2, d: 500 },
      ],
    },
    {
      name: 'A commit, B chạy lại',
      tag: 'Cơ chế',
      head: 'A xong thì B được đi, nhưng tuỳ mức cô lập',
      say: 'A commit, khoá trên mã giao dịch được nhả, B tỉnh dậy. Ở READ COMMITTED, mặc định của PostgreSQL, B lấy bản mới nhất của dòng, kiểm tra lại điều kiện WHERE trên bản đó, rồi cập nhật tiếp. Ở REPEATABLE READ thì khác: B nhận lỗi could not serialize access due to concurrent update, và ứng dụng phải chạy lại cả giao dịch.',
      set: { ua: { st: 'ok', b: 'commit' }, ub: { st: 'ok', b: 'chạy tiếp' }, pl: { rows: [{ c: ['B', 'bang', 'RowExcl', 't'], tone: 'ok' }] } },
      go: [
        { a: 'ua', b: 'pl', k: 'res', t: 'commit', n: 1 },
        { a: 'pl', b: 'ub', k: 'res', t: 'đi tiếp', n: 2, d: 500 },
      ],
      note: [{ at: [480, 412], t: 'REPEATABLE READ: lỗi, phải chạy lại', tone: 'warn', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Bốn mức khoá dòng',
      tag: 'Cơ chế',
      head: 'FOR UPDATE, NO KEY UPDATE, SHARE, KEY SHARE',
      say: 'Khoá dòng có bốn mức, từ mạnh tới nhẹ: FOR UPDATE, FOR NO KEY UPDATE, FOR SHARE và FOR KEY SHARE. Một câu UPDATE bình thường, không đổi cột khoá, chỉ lấy FOR NO KEY UPDATE. Cột khoá ở đây là khoá chính và các cột có unique index mà khoá ngoại có thể trỏ tới. DELETE, hoặc UPDATE đổi giá trị cột khoá, thì lấy mức mạnh nhất là FOR UPDATE.',
      set: merge(hide('rd', 'ub'), { ua: { st: undefined, b: 'NO KEY UPDATE', s: 'chỉ đổi status' }, tup: { b: 'khoá: NO KEY UPDATE' }, pl: { rows: PL.a } }),
    },
    {
      name: 'Khoá ngoại không bị chặn',
      tag: 'Cơ chế',
      head: 'Thêm order_items vẫn chạy trong lúc đơn đang bị cập nhật',
      say: 'Bảng order items có khoá ngoại tới orders. Khi chèn một món vào đơn số bảy, PostgreSQL lấy khoá FOR KEY SHARE trên dòng đơn số bảy, để không ai xoá đơn hay đổi mã đơn giữa chừng. KEY SHARE đi chung được với NO KEY UPDATE. Nên A đổi trạng thái đơn, cùng lúc request khác vẫn thêm món vào đơn đó, không ai chờ ai.',
      set: merge(show('ch'), { ch: { st: 'ok', b: 'KEY SHARE' }, ua: { st: 'ok' } }),
      go: [{ a: 'ch', b: 'tup', k: 'res', t: 'KEY SHARE', n: 1 }],
      note: [{ at: [480, 412], t: 'KEY SHARE đi chung với NO KEY UPDATE', tone: 'ok', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Đổi cột khoá',
      tag: 'Lỗi hay gặp',
      head: 'UPDATE đổi cột khoá thì chặn luôn bảng con',
      say: 'Chuyện thay đổi khi câu UPDATE đổi giá trị một cột khoá, chẳng hạn mã đơn có unique index, hoặc khi DELETE dòng cha. Lúc đó PostgreSQL lấy FOR UPDATE, xung đột với KEY SHARE, và mọi lệnh chèn bảng con phải chờ. Thêm nữa, khi nhiều giao dịch cùng giữ KEY SHARE trên một dòng cha, xmax phải trỏ tới một nhóm gọi là MultiXact. Bảng con ghi rất nhiều vào một dòng cha nóng có thể làm MultiXact phình và chậm.',
      set: { ua: { st: 'bad', b: 'FOR UPDATE', s: 'đổi mã đơn' }, ch: { st: 'bad', b: 'chờ' }, tup: { b: 'khoá: FOR UPDATE' } },
      go: [{ a: 'ch', b: 'tup', k: 'err', t: 'chờ', n: 1 }],
    },
    {
      name: 'ALTER TABLE làm treo bảng',
      tag: 'Lỗi hay gặp',
      head: 'DDL chờ khoá, mọi câu đến sau xếp hàng sau DDL',
      say: 'Bẫy nguy hiểm nhất. A còn đang mở giao dịch. Ai đó chạy ALTER TABLE orders thêm cột. ALTER cần ACCESS EXCLUSIVE, xung đột với mọi thứ, nên phải chờ A. Tệ hơn, các khoá được cấp theo hàng đợi: mọi câu SELECT tới sau phải xếp sau ALTER, dù chúng chẳng xung đột gì với A. Chỉ một câu DDL đứng chờ là đủ làm cả bảng đứng im.',
      set: merge(show('ddl', 'rd'), hide('ch'), { ua: { st: 'warn', b: 'chưa commit', s: 'đổi status' }, ddl: { st: 'bad', b: 'đang chờ' }, rd: { st: 'bad', b: 'xếp sau ALTER' }, pl: { rows: PL.ddl }, tup: { b: undefined } }),
      go: [
        { a: 'ddl', b: 'pl', k: 'err', t: 'chờ A', n: 1 },
        { a: 'rd', b: 'pl', k: 'err', t: 'chờ ALTER', n: 2, d: 500 },
      ],
      note: [{ at: [480, 412], t: 'Một câu DDL đang chờ chặn mọi câu đến sau', tone: 'bad', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Ai đang chặn ai: pg_blocking_pids',
      say: 'Để tìm thủ phạm, xem pg stat activity, lọc wait event type bằng Lock. Hàm pg blocking pids nhận một pid và trả về danh sách pid đang chặn nó. Lần ngược chuỗi đó sẽ gặp kẻ đầu sỏ, thường là một giao dịch idle in transaction mở từ lâu. Trong pg locks, dòng có granted bằng false cho biết ai đang chờ, chờ mã giao dịch nào hay chờ khoá bảng nào.',
      set: { pl: { st: 'warn', b: 'granted = false' }, ua: { st: 'bad', b: 'đầu chuỗi' } },
      note: [{ at: [480, 412], t: 'pg_blocking_pids(pid)', tone: 'info', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Cách sửa',
      tag: 'Cách sửa',
      head: 'lock_timeout cho DDL, giao dịch ngắn, không đổi cột khoá',
      say: 'Cách sửa. Trước mọi câu DDL, đặt lock timeout vài giây: chờ không được thì tự bỏ cuộc và thử lại sau, thay vì làm treo bảng. Đặt idle in transaction session timeout để giao dịch quên đóng tự bị cắt. Đừng cập nhật cột khoá nếu không thật cần, và khi chỉ định sửa cột thường, dùng SELECT FOR NO KEY UPDATE thay cho FOR UPDATE. Với hàng đợi công việc, dùng FOR UPDATE SKIP LOCKED để các worker không đứng chờ nhau.',
      set: merge(hide('rd'), { ddl: { st: 'ok', b: 'lock_timeout 3s' }, ua: { st: 'ok', b: 'giao dịch ngắn' }, pl: { st: 'ok', b: undefined, rows: PL.a } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Khoá bảng hiền, khoá dòng nằm ở xmax, DDL mới là kẻ nguy hiểm',
      say: 'Tóm lại. UPDATE lấy khoá bảng ROW EXCLUSIVE, gần như không chặn ai. Khoá dòng là mã giao dịch ghi trong xmax, ai muốn sửa cùng dòng thì chờ chính giao dịch đó, còn người đọc thì không chờ. UPDATE thường chỉ lấy NO KEY UPDATE nên không chặn khoá ngoại. Và một câu ALTER TABLE đang chờ có thể làm cả bảng đứng im, nên luôn đặt lock timeout.',
      set: merge(hide('ddl', 'pl'), { ua: { st: undefined, b: undefined, s: 'txid 105, đổi status' }, tup: { b: undefined } }),
    },
  ],

  keys: [
    'UPDATE lấy khoá bảng ROW EXCLUSIVE: không chặn SELECT hay UPDATE các dòng khác, chỉ xung đột với DDL và CREATE INDEX thường.',
    'Khoá dòng được ghi vào xmax của dòng, không tốn bộ nhớ chung; người chờ sẽ chờ trên mã giao dịch (transactionid).',
    'Đọc thường không bao giờ chờ khoá dòng nhờ MVCC.',
    'UPDATE không đổi cột khoá lấy FOR NO KEY UPDATE, đi chung được với FOR KEY SHARE của khoá ngoại.',
    'DDL đang chờ ACCESS EXCLUSIVE chặn mọi câu đến sau; luôn SET lock_timeout trước khi chạy DDL.',
  ],
  code: `-- Ai đang chờ khoá, ai đang chặn
SELECT pid, pg_blocking_pids(pid) AS blocked_by, state,
       now() - xact_start AS tx_age, left(query, 60) AS query
FROM pg_stat_activity
WHERE wait_event_type = 'Lock';

-- Khoá chưa được cấp
SELECT pid, locktype, transactionid, relation::regclass, mode, granted
FROM pg_locks WHERE NOT granted;

-- Chạy DDL an toàn: chờ không được thì bỏ, thử lại sau
SET lock_timeout = '3s';
ALTER TABLE orders ADD COLUMN note text;

-- Chỉ sửa cột thường: khoá nhẹ hơn FOR UPDATE
SELECT * FROM orders WHERE id = 7 FOR NO KEY UPDATE;`,
  quiz: [
    {
      q: 'UPDATE một dòng trong PostgreSQL lấy khoá gì ở mức bảng?',
      a: ['ACCESS EXCLUSIVE, chặn mọi truy vấn khác', 'ROW EXCLUSIVE, gần như không chặn ai', 'Không lấy khoá bảng nào cả'],
      k: 1,
      why: 'ROW EXCLUSIVE đi chung với SELECT và với UPDATE khác; chỉ xung đột với DDL và vài thao tác nặng.',
    },
    {
      q: 'Khoá dòng của PostgreSQL được lưu ở đâu?',
      a: ['Trong bảng khoá chung đặt trên bộ nhớ dùng chung', 'Trong file log riêng của từng bảng', 'Trong xmax của chính dòng trên trang dữ liệu'],
      k: 2,
      why: 'Vì nằm trên dòng nên khoá hàng triệu dòng không tốn thêm bộ nhớ chung.',
    },
    {
      q: 'Một câu ALTER TABLE đang chờ khoá. Vì sao SELECT đến sau cũng bị treo?',
      a: ['Vì khoá được cấp theo hàng đợi, SELECT xếp sau ALTER', 'Vì ALTER đã lấy xong khoá cả bảng từ trước đó rồi', 'Vì SELECT cũng cần ACCESS EXCLUSIVE'],
      k: 0,
      why: 'ACCESS SHARE của SELECT không xung đột với A, nhưng phải đợi ALTER đứng trước trong hàng.',
    },
    {
      q: 'B muốn UPDATE dòng mà A đang giữ. Trong pg_locks, B đang chờ thứ gì?',
      a: ['Khoá bảng ACCESS EXCLUSIVE của orders', 'Khoá trên mã giao dịch của A (transactionid)', 'Khoá trên trang đĩa đang chứa dòng số 7 đó'],
      k: 1,
      why: 'B thấy xmax là giao dịch của A còn chạy, nên xin khoá Share trên transactionid đó.',
    },
    {
      q: 'A đang UPDATE dòng 7 chưa commit. Một SELECT thường đọc dòng 7 thấy gì?',
      a: ['Phải chờ A commit xong rồi mới đọc được', 'Báo lỗi vì dòng đang bị khoá', 'Đọc bản cũ trước khi A sửa, không chờ'],
      k: 2,
      why: 'MVCC: thay đổi chưa commit của A không hiện ra với người khác, và người đọc không chờ khoá.',
    },
    {
      q: 'Ở READ COMMITTED, B chờ xong thì làm gì với dòng A vừa sửa?',
      a: ['Lấy bản mới nhất, kiểm tra lại WHERE rồi cập nhật', 'Báo lỗi serialize và dừng giao dịch', 'Ghi đè bằng giá trị mà B đã tính từ trước lúc chờ'],
      k: 0,
      why: 'PostgreSQL đánh giá lại điều kiện trên bản mới; nếu không còn khớp thì bỏ qua dòng đó.',
    },
    {
      q: 'UPDATE chỉ đổi cột status (không phải cột khoá) lấy mức khoá dòng nào?',
      a: ['FOR UPDATE', 'FOR NO KEY UPDATE', 'FOR SHARE trên dòng'],
      k: 1,
      why: 'Không đụng cột khoá nên không cần mức mạnh nhất; nhờ vậy không chặn khoá ngoại.',
    },
    {
      q: 'Chèn order_items có khoá ngoại tới orders lấy khoá gì trên dòng cha?',
      a: ['FOR KEY SHARE', 'FOR NO KEY UPDATE', 'ROW EXCLUSIVE trên dòng'],
      k: 0,
      why: 'Đủ để không ai xoá dòng cha hay đổi khoá của nó giữa chừng, và nhẹ nhất trong bốn mức.',
    },
    {
      q: 'Thao tác nào trên bảng cha sẽ chặn việc chèn vào bảng con?',
      a: ['UPDATE đổi cột ghi chú của đơn', 'SELECT đơn hàng có kèm JOIN với bảng con order_items', 'UPDATE đổi giá trị cột mã đơn có unique index'],
      k: 2,
      why: 'Đổi cột khoá cần FOR UPDATE, xung đột với FOR KEY SHARE của việc kiểm tra khoá ngoại.',
    },
    {
      q: 'Nên làm gì trước khi chạy ALTER TABLE trên bảng đang có tải?',
      a: ['Tăng max_connections để đủ chỗ xếp hàng', 'SET lock_timeout vài giây rồi thử lại nếu hết giờ', 'Tắt autovacuum trên bảng đó trong lúc chạy migration'],
      k: 1,
      why: 'Chờ không được thì DDL tự bỏ, không giữ chỗ đầu hàng làm treo mọi câu đến sau.',
    },
    {
      q: 'Hàm nào cho biết pid nào đang chặn một pid khác?',
      a: ['pg_terminate_backend(pid)', 'pg_stat_get_activity(pid)', 'pg_blocking_pids(pid)'],
      k: 2,
      why: 'Lần theo danh sách này sẽ tìm ra giao dịch đứng đầu chuỗi chờ.',
    },
    {
      q: 'Nhiều giao dịch cùng giữ KEY SHARE trên một dòng cha. xmax của dòng đó chứa gì?',
      a: ['Mã của một MultiXact gom các giao dịch đó', 'Mã giao dịch nhỏ nhất trong nhóm đang giữ khoá', 'Số 0 vì khoá chia sẻ không ghi vào xmax'],
      k: 0,
      why: 'Một ô xmax không chứa được nhiều mã, nên PostgreSQL dùng MultiXact để trỏ tới cả nhóm.',
    },
  ],

  practice: {
    why: 'Phần lớn sự cố "database bị treo" trên PostgreSQL không phải do tải cao mà do một chuỗi chờ khoá: một giao dịch quên đóng, rồi một câu migration chen vào. Biết khoá nằm ở đâu và ai chờ ai giúp em gỡ sự cố trong vài phút thay vì khởi động lại cả database.',
    scene: 'Đội chạy migration thêm cột vào bảng orders lúc 10 giờ sáng. Câu ALTER TABLE đứng chờ vì một job báo cáo mở giao dịch từ đêm qua. Trong 2 phút, mọi API đọc đơn hàng đều timeout, pool kết nối cạn sạch.',
    how: [
      'Mọi migration chạy với SET lock_timeout ngắn (2 đến 5 giây) và tự thử lại vài lần.',
      'Đặt idle_in_transaction_session_timeout và statement_timeout theo từng role, không để mặc định vô hạn.',
      'Có sẵn một câu truy vấn pg_blocking_pids trong runbook để tìm đầu chuỗi chờ khi có sự cố.',
      'Hàng đợi công việc trên bảng dùng FOR UPDATE SKIP LOCKED; chỉ sửa cột thường thì dùng FOR NO KEY UPDATE.',
    ],
    code: `-- Đầu migration
SET lock_timeout = '3s';
SET statement_timeout = '15min';
ALTER TABLE orders ADD COLUMN note text;

-- Cấu hình theo role của ứng dụng
ALTER ROLE app SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app SET statement_timeout = '30s';

-- Worker lấy việc mà không chờ nhau
SELECT id FROM jobs WHERE status = 'new'
ORDER BY id LIMIT 10 FOR UPDATE SKIP LOCKED;`,
    mistakes: [
      'Chạy migration trong giờ cao điểm mà không đặt lock_timeout, để một câu DDL đứng đầu hàng chờ.',
      'Huỷ câu ALTER đang chờ mà không tìm giao dịch đầu chuỗi, lần chạy sau lại treo y như cũ.',
      'Dùng SELECT ... FOR UPDATE theo thói quen dù chỉ sửa cột thường; FOR UPDATE chặn luôn việc chèn vào bảng con.',
    ],
  },
};
