// Deadlock khi chỉ đụng một bản ghi trong MySQL InnoDB: gap lock, insert intention, READ COMMITTED.
// Viết lại từ kiến thức chung và tài liệu InnoDB, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const IX = {
  start: [{ c: ['KM05', '3'] }, { c: ['...', ''] }, { c: ['KM20', '7'] }],
  gap: [{ c: ['KM05', '3'] }, { c: ['gap', 'A+B'], tone: 'warn' }, { c: ['KM20', '7'] }],
  ok: [{ c: ['KM05', '3'] }, { c: ['KM10', '8'], tone: 'ok' }, { c: ['KM20', '7'] }],
};
const LK = {
  a: [{ c: ['A', 'X,gap', 'giu'] }],
  ab: [{ c: ['A', 'X,gap', 'giu'] }, { c: ['B', 'X,gap', 'giu'] }],
  wa: [{ c: ['A', 'X,gap', 'giu'] }, { c: ['B', 'X,gap', 'giu'] }, { c: ['A', 'ins int', 'cho B'], tone: 'warn' }],
  dl: [{ c: ['A', 'X,gap', 'giu'] }, { c: ['B', 'X,gap', 'giu'] }, { c: ['A', 'ins int', 'cho B'], tone: 'bad' }, { c: ['B', 'ins int', 'cho A'], tone: 'bad' }],
  s: [{ c: ['A', 'S', 'giu'] }, { c: ['B', 'S', 'giu'] }, { c: ['A', 'X', 'cho B'], tone: 'bad' }, { c: ['B', 'X', 'cho A'], tone: 'bad' }],
};

export const deadlockOneRow = {
  id: 'deadlock-mot-dong',
  kind: 'flow',
  m: 'lock',
  map: [-6.2, -6, 1.2],
  title: 'Deadlock chỉ với một bản ghi',
  sub: 'Hai request cùng "tìm, chưa có thì tạo" một mã. Gap lock, insert intention và vì sao READ COMMITTED làm lỗi biến mất.',
  min: 9,
  legend: ['req', 'err', 'res'],
  legendNames: { req: 'Câu lệnh gửi tới', err: 'Phải chờ hoặc bị huỷ', res: 'Thành công' },

  groups: [],

  nodes: [
    { id: 'ta', icon: 'box', g: 'code', tint: '#2f6fd0', x: 140, y: 150, w: 200, h: 56, t: 'Giao dịch A', s: 'tạo mã KM10' },
    { id: 'tb', icon: 'box', g: 'code', tint: '#d98a12', x: 140, y: 350, w: 200, h: 56, t: 'Giao dịch B', s: 'cũng tạo KM10' },
    { id: 'ix', icon: 'table', x: 470, y: 150, cw: 66, cols: ['code', 'id'], rows: IX.start, t: 'Unique index trên code' },
    { id: 'lk', icon: 'table', x: 470, y: 350, cw: 58, cols: ['tx', 'mode', 'state'], rows: LK.a, t: 'Khoá InnoDB đang giữ', o: 0 },
    { id: 'det', icon: 'box', g: 'gear', tint: '#d8453f', x: 800, y: 150, w: 190, h: 56, t: 'Dò deadlock', s: 'InnoDB tự chạy', o: 0 },
    { id: 'er', icon: 'box', g: 'x', tint: '#d8453f', x: 800, y: 350, w: 190, h: 56, t: 'B nhận lỗi 1213', s: 'bị rollback', o: 0 },
  ],

  links: [
    { id: 'La', a: 'ta', b: 'ix', k: 'req' },
    { id: 'Lb', a: 'tb', b: 'ix', k: 'req' },
  ],

  steps: [
    {
      name: 'Deadlock lạ',
      tag: 'Vấn đề',
      head: 'Chỉ đụng một mã giảm giá mà vẫn deadlock',
      say: 'Em viết API tạo mã giảm giá: tìm mã KM10, chưa có thì tạo mới. Chạy thử một mình thì ổn. Lên production, hai request tới cùng lúc với cùng một mã, log báo Deadlock found when trying to get lock. Em sẽ thắc mắc: chỉ có một dòng, thậm chí dòng đó còn chưa tồn tại, thì lấy đâu ra hai thứ để khoá chéo nhau?',
      set: { ta: { st: 'warn' }, tb: { st: 'warn' } },
      go: [
        { a: 'ta', b: 'ix', k: 'req', t: 'KM10?', n: 1 },
        { a: 'tb', b: 'ix', k: 'req', t: 'KM10?', d: 200 },
      ],
      note: [{ at: [800, 250], t: 'Deadlock found when trying to get lock', tone: 'bad', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Giữ chỗ trên kệ',
      tag: 'Ví von',
      head: 'Hai người cùng đặt tay giữ một khoảng trống',
      say: 'Hình dung một cái kệ, giữa hai món hàng có một khoảng trống. Anh A đặt tay lên khoảng trống để không ai nhét đồ vào. Anh B cũng đặt tay lên đúng khoảng đó, và luật cho phép, vì giữ chỗ không làm hỏng gì. Giờ cả hai muốn đặt hàng vào. Nhưng muốn đặt thì người kia phải bỏ tay ra. Không ai bỏ, cả hai đứng chờ nhau mãi.',
      set: { ta: { st: undefined }, tb: { st: undefined } },
    },
    {
      name: 'Đoạn code quen thuộc',
      tag: 'Cơ chế',
      head: 'Tìm bằng FOR UPDATE, không thấy thì INSERT',
      say: 'Đoạn code thường trông thế này. Mở giao dịch, SELECT mã KM10 kèm FOR UPDATE để khoá lại cho chắc, không thấy thì INSERT, rồi commit. Ý định rất tốt: khoá trước để không ai chen vào. Vấn đề nằm ở chỗ khoá một thứ chưa tồn tại thì InnoDB phải khoá cái gì.',
      set: { ta: { s: 'SELECT ... FOR UPDATE' }, tb: { s: 'SELECT ... FOR UPDATE' } },
      note: [{ at: [800, 250], t: 'MySQL mặc định REPEATABLE READ', tone: 'info', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'A khoá khoảng trống',
      tag: 'Cơ chế',
      head: 'Không có dòng để khoá, InnoDB khoá khoảng trống',
      say: 'Ở mức REPEATABLE READ, mặc định của MySQL, InnoDB phải chặn dòng ma: không cho ai chèn KM10 vào giữa lúc A đang làm. Dòng KM10 chưa có, nên nó khoá khoảng trống giữa KM05 và KM20 trong index. Khoá này gọi là gap lock. A nhận về kết quả rỗng và tin rằng mình được quyền tạo.',
      set: merge(show('lk'), { ix: { rows: IX.gap }, lk: { rows: LK.a }, ta: { st: 'ok', b: 'không thấy' } }),
      go: [{ a: 'ta', b: 'ix', k: 'req', t: 'FOR UPDATE', n: 1 }],
    },
    {
      name: 'B cũng khoá được',
      tag: 'Cơ chế',
      head: 'Gap lock không chặn gap lock',
      say: 'B chạy đúng câu đó. Điều bất ngờ: B cũng lấy được gap lock trên cùng khoảng trống. Gap lock chỉ có một nhiệm vụ là chặn việc chèn, nên hai gap lock không xung đột với nhau. Giờ cả A và B cùng giữ khoảng trống, cùng thấy rỗng, cùng chuẩn bị INSERT.',
      set: { lk: { rows: LK.ab }, tb: { st: 'ok', b: 'không thấy' } },
      go: [{ a: 'tb', b: 'ix', k: 'req', t: 'FOR UPDATE', n: 1 }],
    },
    {
      name: 'A chèn phải chờ',
      tag: 'Cơ chế',
      head: 'INSERT cần khoá ý định chèn, bị gap lock của B chặn',
      say: 'A chạy INSERT KM10. Trước khi chèn, InnoDB xin một khoá đặc biệt tên là insert intention lock trên khoảng trống đó. Khoá này xung đột với gap lock của người khác. B đang giữ gap lock, nên A phải đứng chờ B.',
      set: { lk: { rows: LK.wa }, ta: { st: 'warn', b: 'chờ B' } },
      go: [{ a: 'ta', b: 'ix', k: 'err', t: 'INSERT: chờ', n: 1 }],
    },
    {
      name: 'B chèn, vòng tròn khép',
      tag: 'Lỗi hay gặp',
      head: 'B cũng INSERT và chờ A: vòng chờ khép lại',
      say: 'Rồi B cũng INSERT KM10. B cần insert intention lock, nhưng A đang giữ gap lock, nên B chờ A. A chờ B, B chờ A. Không ai tự nhả được, vì mỗi bên chỉ nhả khoá khi giao dịch kết thúc. Đó là deadlock, và chỉ quanh một khoảng trống, một mã duy nhất.',
      set: { lk: { rows: LK.dl }, tb: { st: 'bad', b: 'chờ A' }, ta: { st: 'bad', b: 'chờ B' } },
      go: [{ a: 'tb', b: 'ix', k: 'err', t: 'INSERT: chờ', n: 1 }],
    },
    {
      name: 'InnoDB cắt vòng',
      tag: 'Cơ chế',
      head: 'InnoDB phát hiện vòng chờ và huỷ một bên',
      say: 'InnoDB có bộ dò deadlock chạy ngay khi có ai phải chờ. Nó thấy vòng A chờ B chờ A, chọn một giao dịch để huỷ, thường là bên đã sửa ít dữ liệu hơn. Ở đây B bị rollback và nhận lỗi 1213. Khoá của B được nhả, A chèn được KM10 và commit bình thường.',
      set: merge(show('det', 'er'), {
        det: { st: 'warn', b: 'thấy vòng' },
        er: { st: 'bad' },
        tb: { st: 'bad', b: 'rollback' },
        ta: { st: 'ok', b: 'commit' },
        ix: { rows: IX.ok },
        lk: { rows: [{ c: ['A', 'X', 'giu'], tone: 'ok' }] },
      }),
      go: [
        { a: 'det', b: 'er', k: 'err', t: 'huỷ B', n: 1 },
        { a: 'ta', b: 'ix', k: 'res', t: 'chèn KM10', n: 2, d: 500 },
      ],
    },
    {
      name: 'Một dòng, hai khoá đọc',
      tag: 'Lỗi hay gặp',
      head: 'Biến thể khác: cùng giữ khoá đọc rồi cùng muốn ghi',
      say: 'Còn một kiểu deadlock một dòng nữa, lần này dòng có thật. A và B cùng đọc dòng đó với khoá chia sẻ, chẳng hạn SELECT FOR SHARE, hoặc ngầm qua việc kiểm tra khoá ngoại khi chèn bảng con. Khoá chia sẻ đi chung được với nhau. Sau đó cả hai cùng UPDATE dòng đó. Mỗi bên cần khoá ghi, mà khoá ghi phải đợi bên kia bỏ khoá đọc. Lại một vòng chờ.',
      set: merge(hide('er', 'det'), { det: { st: undefined, b: undefined }, ix: { rows: IX.ok }, lk: { rows: LK.s }, ta: { st: 'bad', b: 'S rồi X' }, tb: { st: 'bad', b: 'S rồi X' } }),
      go: [
        { a: 'ta', b: 'ix', k: 'err', t: 'UPDATE: chờ', n: 1 },
        { a: 'tb', b: 'ix', k: 'err', t: 'UPDATE: chờ', d: 300 },
      ],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đọc LATEST DETECTED DEADLOCK',
      say: 'Muốn biết chuyện gì xảy ra, chạy SHOW ENGINE INNODB STATUS và đọc mục LATEST DETECTED DEADLOCK. Em sẽ thấy hai câu lệnh, khoá mỗi bên giữ và khoá mỗi bên chờ. Dòng có chữ locks gap before rec insert intention waiting là dấu hiệu của kiểu gap lock vừa xem. Mục này chỉ giữ vụ mới nhất, nên bật innodb print all deadlocks để mọi vụ đều vào error log.',
      set: merge(show('det'), hide('er'), { det: { st: 'warn', b: 'INNODB STATUS', s: 'đọc mục deadlock' }, ta: { st: undefined, b: undefined }, tb: { st: undefined, b: undefined }, lk: { rows: LK.dl } }),
      note: [{ at: [800, 250], t: 'locks gap before rec insert intention waiting', tone: 'warn', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Sửa: bỏ tìm rồi chèn',
      tag: 'Cách sửa',
      head: 'Để unique index làm trọng tài',
      say: 'Cách sửa gọn nhất là bỏ kiểu tìm trước rồi mới chèn. Đặt unique index trên cột code, rồi INSERT thẳng. Ai chèn trước thì thắng, người sau nhận lỗi trùng khoá, ứng dụng bắt lỗi đó rồi đọc lại dòng đã có. Muốn gộp một câu thì dùng INSERT ON DUPLICATE KEY UPDATE. Database đã có sẵn cơ chế chống trùng, đừng tự làm lại bằng khoá.',
      set: merge(hide('det'), { ix: { rows: IX.ok, st: 'ok', b: 'UNIQUE' }, lk: { rows: [{ c: ['A', 'X', 'giu'], tone: 'ok' }, { c: ['B', 'dup', '1062'] }] }, ta: { st: 'ok', s: 'INSERT thẳng' }, tb: { st: 'ok', s: 'bắt lỗi trùng' } }),
      go: [
        { a: 'ta', b: 'ix', k: 'res', t: 'INSERT', n: 1 },
        { a: 'tb', b: 'ix', k: 'err', t: 'trùng: đọc lại', n: 2, d: 400 },
      ],
    },
    {
      name: 'Sửa: READ COMMITTED và thử lại',
      tag: 'Cách sửa',
      head: 'READ COMMITTED bớt gap lock, và luôn có đường thử lại',
      say: 'Cách thứ hai: chuyển giao dịch sang READ COMMITTED. Ở mức này, câu tìm kiếm gần như không lấy gap lock, nên vòng chờ vừa rồi không thành hình. Nhiều đội đặt hẳn READ COMMITTED cho cả hệ thống. Dù chọn cách nào, deadlock vẫn có thể xảy ra ở chỗ khác. Vì vậy code phải bắt lỗi 1213 và chạy lại cả giao dịch, có giới hạn số lần và chờ ngắn giữa các lần.',
      set: { ix: { st: 'ok', b: 'READ COMMITTED' }, ta: { s: 'thử lại khi 1213' }, tb: { s: 'thử lại khi 1213' } },
      note: [{ at: [800, 250], t: 'Bắt 1213, chạy lại cả giao dịch', tone: 'ok', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Khoá thứ chưa tồn tại là khoá khoảng trống',
      say: 'Tóm lại. Khi tìm một dòng chưa có với FOR UPDATE ở REPEATABLE READ, InnoDB khoá khoảng trống. Hai gap lock đi chung được, nhưng INSERT thì phải chờ gap lock của người kia, nên hai bên khoá chéo nhau. Hãy để unique index làm trọng tài, cân nhắc READ COMMITTED, giữ giao dịch ngắn, và luôn thử lại khi gặp lỗi 1213.',
      set: { ix: { st: undefined, b: undefined }, ta: { st: undefined, s: 'tạo mã KM10' }, tb: { st: undefined, s: 'cũng tạo KM10' } },
    },
  ],

  keys: [
    'Ở REPEATABLE READ, SELECT ... FOR UPDATE không tìm thấy dòng sẽ khoá khoảng trống (gap lock) trong index.',
    'Gap lock không xung đột với nhau, nhưng INSERT cần insert intention lock, và khoá này phải chờ gap lock của giao dịch khác.',
    'Mẫu "tìm, chưa có thì tạo" chạy song song dễ thành deadlock; để unique index quyết định ai thắng.',
    'Hai bên cùng giữ khoá chia sẻ (FOR SHARE, kiểm tra khoá ngoại) rồi cùng UPDATE một dòng cũng là deadlock.',
    'Luôn bắt lỗi 1213 và chạy lại cả giao dịch; bật innodb_print_all_deadlocks để có log.',
  ],
  code: `-- Mẫu dễ deadlock khi hai request chạy song song
START TRANSACTION;
SELECT id FROM coupons WHERE code = 'KM10' FOR UPDATE;  -- rỗng: khoá khoảng trống
INSERT INTO coupons(code, percent) VALUES ('KM10', 10); -- chờ gap lock của người kia
COMMIT;

-- Cách gọn hơn: unique index quyết định
ALTER TABLE coupons ADD UNIQUE KEY uk_code (code);
INSERT INTO coupons(code, percent) VALUES ('KM10', 10)
  ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id);

-- Xem vụ deadlock gần nhất và ghi mọi vụ vào error log
SHOW ENGINE INNODB STATUS;
SET GLOBAL innodb_print_all_deadlocks = ON;

-- Mức cô lập cho phiên hoặc cả server
SET SESSION transaction_isolation = 'READ-COMMITTED';`,
  quiz: [
    {
      q: 'SELECT ... FOR UPDATE tìm mã chưa tồn tại ở REPEATABLE READ. InnoDB khoá gì?',
      a: ['Không khoá gì vì chưa có dòng nào để khoá', 'Khoá khoảng trống quanh vị trí của mã đó', 'Khoá toàn bộ bảng cho tới khi commit'],
      k: 1,
      why: 'Gap lock chặn người khác chèn dòng vào khoảng đó, để lần đọc sau vẫn ra cùng kết quả.',
    },
    {
      q: 'A và B cùng giữ gap lock trên một khoảng. Vì sao cả hai đều lấy được?',
      a: ['Gap lock chỉ chặn chèn, không chặn gap lock', 'InnoDB cho B mượn tạm khoá mà A đang giữ', 'B chạy sau nên được ưu tiên hơn A'],
      k: 0,
      why: 'Gap lock thuần tuý mang tính ngăn chặn chèn, nên nhiều giao dịch giữ cùng lúc được.',
    },
    {
      q: 'Cách nào gọn nhất để bỏ deadlock của mẫu "tìm, chưa có thì tạo"?',
      a: ['Tăng innodb_lock_wait_timeout lên vài phút', 'Thêm sleep ngẫu nhiên trước câu SELECT FOR UPDATE', 'Đặt unique index rồi INSERT thẳng, bắt lỗi trùng'],
      k: 2,
      why: 'Unique index quyết định ai chèn trước; người sau nhận lỗi trùng chứ không khoá chéo.',
    },
    {
      q: 'Trong deadlock gap lock, A đang chờ khoá nào khi chạy INSERT?',
      a: ['Khoá ghi trên dòng KM05 nằm ngay bên cạnh', 'Insert intention lock trên khoảng trống', 'Khoá metadata của cả bảng coupons'],
      k: 1,
      why: 'INSERT xin insert intention lock, và khoá này xung đột với gap lock của B.',
    },
    {
      q: 'InnoDB phát hiện deadlock xong thì làm gì?',
      a: ['Huỷ một giao dịch, bên kia chạy tiếp', 'Đợi hết lock_wait_timeout rồi huỷ cả hai', 'Khởi động lại luồng xử lý của MySQL'],
      k: 0,
      why: 'Bộ dò deadlock chọn một nạn nhân, thường là bên đã sửa ít hơn, và trả lỗi 1213 cho nó.',
    },
    {
      q: 'Ứng dụng nhận lỗi 1213. Nên xử lý thế nào?',
      a: ['Chỉ chạy lại đúng câu lệnh vừa bị lỗi', 'Ghi log rồi trả lỗi 500 ngay cho người dùng', 'Chạy lại cả giao dịch, có giới hạn số lần'],
      k: 2,
      why: 'Giao dịch đã bị rollback toàn bộ, nên phải chạy lại từ đầu chứ không chỉ một câu.',
    },
    {
      q: 'Vì sao chuyển sang READ COMMITTED làm deadlock kiểu này gần như biến mất?',
      a: ['Vì READ COMMITTED khoá cả bảng nên không ai chen', 'Vì câu tìm kiếm ở mức này gần như không lấy gap lock', 'Vì READ COMMITTED tắt luôn việc kiểm tra trùng unique key'],
      k: 1,
      why: 'Không có gap lock thì không có hai bên cùng giữ khoảng trống rồi chờ nhau.',
    },
    {
      q: 'A và B cùng SELECT FOR SHARE một dòng, rồi cùng UPDATE dòng đó. Kết quả?',
      a: ['Deadlock: mỗi bên chờ bên kia bỏ khoá đọc', 'Cả hai cập nhật được vì khoá đọc dùng chung', 'B tự nâng khoá đọc thành khoá ghi trước A'],
      k: 0,
      why: 'Khoá ghi phải đợi mọi khoá đọc khác nhả ra; hai bên cùng đợi nhau.',
    },
    {
      q: 'Thao tác nào có thể ngầm lấy khoá chia sẻ trên dòng ở bảng cha?',
      a: ['Đọc bảng cha bằng SELECT thường không khoá', 'Tạo index mới trên bảng con bằng online DDL', 'Chèn dòng vào bảng con có khoá ngoại tới nó'],
      k: 2,
      why: 'InnoDB kiểm tra khoá ngoại bằng khoá chia sẻ trên dòng cha để dòng đó không bị xoá giữa chừng.',
    },
    {
      q: 'Muốn mọi vụ deadlock đều vào error log thay vì chỉ vụ mới nhất, bật gì?',
      a: ['innodb_print_all_deadlocks', 'innodb_deadlock_detect = ON', 'log_error_verbosity = 1'],
      k: 0,
      why: 'SHOW ENGINE INNODB STATUS chỉ giữ vụ gần nhất; biến này ghi tất cả vào error log.',
    },
    {
      q: 'Trong log deadlock, dòng nào chỉ thẳng ra kiểu gap lock và INSERT?',
      a: ['Lock wait timeout exceeded; try restarting transaction', 'Table is full, cannot insert any more rows', 'locks gap before rec insert intention waiting'],
      k: 2,
      why: 'Dòng này cho biết giao dịch đang chờ chèn vào khoảng trống mà người khác giữ gap lock.',
    },
    {
      q: 'Thói quen nào giảm khả năng deadlock ở mọi loại khoá?',
      a: ['Gom nhiều request vào một giao dịch dài', 'Giữ giao dịch ngắn, khoá theo cùng một thứ tự', 'Luôn dùng LOCK TABLES cho mọi bảng trước khi cập nhật'],
      k: 1,
      why: 'Giao dịch ngắn giữ khoá ít thời gian; cùng thứ tự thì không tạo được vòng chờ.',
    },
  ],

  practice: {
    why: 'Mẫu "tìm, chưa có thì tạo" có mặt ở khắp nơi: tạo ví cho người dùng mới, tạo giỏ hàng, nhận webhook trùng. Nó chạy ổn khi thử một mình và chỉ vỡ khi có tải thật, đúng lúc khó tái hiện nhất.',
    scene: 'Dịch vụ thanh toán nhận webhook từ cổng thanh toán. Cổng gửi lại cùng một sự kiện hai, ba lần trong vài mili giây. Code xử lý tìm bản ghi theo mã giao dịch bằng FOR UPDATE, không thấy thì tạo. Mỗi ngày có vài chục lỗi deadlock và đôi khi một sự kiện bị bỏ qua.',
    how: [
      'Đặt unique index trên khoá nghiệp vụ, ở đây là mã giao dịch của cổng thanh toán.',
      'INSERT thẳng; gặp lỗi trùng (1062 ở MySQL, 23505 ở PostgreSQL) thì đọc lại dòng đã có và coi như đã xử lý.',
      'Bọc mọi giao dịch ghi bằng một hàm chạy lại khi gặp 1213 hoặc 40001, tối đa vài lần, chờ ngắn có ngẫu nhiên.',
      'Bật innodb_print_all_deadlocks và đếm số deadlock trên dashboard để biết khi nào có mẫu mới.',
    ],
    code: `// Chạy lại cả giao dịch khi deadlock
async function withRetry(fn, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      return await db.transaction(fn);
    } catch (e) {
      if (e.errno !== 1213 || i >= tries) throw e;
      await sleep(20 * i + Math.random() * 30);
    }
  }
}

// Nhận webhook: để unique index quyết định
try {
  await db.query('INSERT INTO payments(provider_txn_id, amount) VALUES (?, ?)', [id, amount]);
} catch (e) {
  if (e.errno !== 1062) throw e; // đã có rồi: sự kiện gửi lại
}`,
    mistakes: [
      'Chỉ chạy lại câu lệnh vừa lỗi thay vì cả giao dịch, trong khi giao dịch đã bị rollback hết.',
      'Tăng lock wait timeout với hy vọng hết deadlock; deadlock được dò ngay, timeout không liên quan.',
      'Thêm khoá ở tầng ứng dụng (mutex trong bộ nhớ) rồi quên rằng có nhiều máy chạy cùng lúc.',
    ],
  },
};
