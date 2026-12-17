// Migration không dừng hệ thống (expand và contract, backfill theo lô) và khoá ngoại: index, CASCADE, NOT VALID, tranh chấp khoá.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const U = {
  old: [{ c: ['1', 'Lan', '-'] }, { c: ['2', 'Minh', '-'] }, { c: ['3', 'Hoa', '-'] }],
  add: [{ c: ['1', 'Lan', 'null'] }, { c: ['2', 'Minh', 'null'] }, { c: ['3', 'Hoa', 'null'] }],
  half: [{ c: ['1', 'Lan', 'Lan'], tone: 'ok' }, { c: ['2', 'Minh', 'null'], tone: 'warn' }, { c: ['3', 'Hoa', 'Hoa'], tone: 'ok' }],
  full: [{ c: ['1', 'Lan', 'Lan'], tone: 'ok' }, { c: ['2', 'Minh', 'Minh'], tone: 'ok' }, { c: ['3', 'Hoa', 'Hoa'], tone: 'ok' }],
  gone: [{ c: ['1', 'Lan', '-'], tone: 'bad' }, { c: ['2', 'Minh', '-'], tone: 'bad' }, { c: ['3', 'Hoa', '-'], tone: 'bad' }],
};
const O = [{ c: ['81', 'Lan', 'PAID'] }, { c: ['82', 'Minh', 'NEW'] }, { c: ['83', 'Hoa', 'NEW'] }];
const I = {
  ok: [{ c: ['501', '81'] }, { c: ['502', '81'] }, { c: ['503', '82'] }],
  scan: [{ c: ['501', '81'], tone: 'warn' }, { c: ['502', '81'], tone: 'warn' }, { c: ['503', '82'], tone: 'warn' }],
  orphan: [{ c: ['501', '81'] }, { c: ['502', '99'], tone: 'bad' }, { c: ['503', '82'] }],
};

export const migrationFk = {
  id: 'migration-khoa-ngoai',
  kind: 'flow',
  m: 'ops',
  map: [-10, 2.3, 1],
  title: 'Migration và khoá ngoại',
  sub: 'Đổi tên một cột mà sập nửa số pod; thêm một khoá ngoại mà chặn ghi 20 phút. Đổi schema theo kiểu mở rộng rồi thu gọn, backfill theo lô, và những điều khoá ngoại làm sau lưng bạn.',
  min: 11,
  legend: ['req', 'data', 'err', 'read'],
  legendNames: { req: 'Ghi', data: 'Migration', err: 'Lỗi hoặc bị chặn', read: 'Kiểm tra' },

  groups: [],

  nodes: [
    { id: 'v1', icon: 'server', x: 110, y: 160, t: 'App bản 1', s: 'đọc cột name' },
    { id: 'v2', icon: 'server', x: 110, y: 390, t: 'App bản 2', s: 'đọc cột full_name', o: 0 },
    { id: 'tb', icon: 'table', x: 480, y: 190, cw: 86, cols: ['id', 'name', 'full_name'], rows: U.old, t: 'Bảng users' },
    { id: 'mg', icon: 'box', g: 'code', tint: '#7a8a2e', x: 480, y: 400, w: 220, h: 56, t: 'Migration', s: 'chạy lúc deploy' },
    { id: 'ch', icon: 'table', x: 810, y: 290, cw: 80, cols: ['id', 'order_id'], rows: I.ok, t: 'order_items', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'v1', b: 'tb', k: 'req' },
  ],

  steps: [
    {
      name: 'Đổi tên một cột',
      tag: 'Vấn đề',
      head: 'Migration chạy xong, nửa số pod bắt đầu báo lỗi',
      say: 'Bạn đổi tên cột name thành full name. Một file migration, một bản code mới đọc full name, deploy cùng lúc. Migration chạy xong trong một giây. Nhưng Kubernetes thay pod từ từ, mười phút đó bản cũ vẫn đang chạy và vẫn đọc cột name, giờ đã không còn. Nửa số request báo lỗi. Cùng tuần đó, một migration khác thêm khoá ngoại vào bảng hai trăm triệu dòng và chặn mọi lệnh ghi hai mươi phút.',
      set: merge(show('v2'), { v1: { st: 'bad', b: 'cột name đâu?' }, v2: { st: 'ok', b: 'chạy được' }, tb: { st: 'warn', b: 'đổi tên cột', rows: U.gone }, mg: { st: 'warn', b: 'xong trong 1 giây' } }),
      go: [
        { a: 'mg', b: 'tb', k: 'data', t: 'RENAME', n: 1 },
        { a: 'v1', b: 'tb', k: 'err', t: 'SELECT name', n: 2, d: 600 },
        { a: 'v2', b: 'tb', k: 'req', t: 'SELECT full_name', d: 800 },
      ],
    },
    {
      name: 'Sửa đường khi xe vẫn chạy',
      tag: 'Ví von',
      head: 'Mở làn mới, chuyển xe sang, rồi mới đóng làn cũ',
      say: 'Sửa một con đường mà không cấm xe thì không ai đào làn cũ trước. Người ta làm làn mới bên cạnh, cho xe đi được cả hai làn, dần dần chuyển hết xe sang làn mới, chắc chắn không còn ai đi làn cũ rồi mới đóng nó. Migration không dừng hệ thống làm đúng như vậy, gọi là mở rộng rồi thu gọn, expand và contract.',
      set: merge(hide('v2'), { v1: { st: undefined, b: undefined }, tb: { st: undefined, b: undefined, rows: U.old }, mg: { st: undefined, b: undefined } }),
    },
    {
      name: 'Mở rộng',
      tag: 'Cách sửa',
      head: 'Thêm cột mới cho phép null; code mới ghi cả hai cột',
      say: 'Bước một, chỉ thêm, không xoá: thêm cột full name cho phép null. Bản cũ không biết cột này tồn tại, vẫn chạy bình thường. Bước hai, deploy bản code ghi vào cả cột cũ lẫn cột mới, nhưng vẫn đọc cột cũ. Từ giờ mọi dòng được ghi mới hoặc sửa đều có đủ cả hai cột. Mỗi bước tương thích với bản code đang chạy ngay trước nó.',
      set: merge(show('v2'), { v1: { st: 'ok', b: 'vẫn chạy' }, v2: { st: 'ok', b: 'ghi cả hai cột', s: 'vẫn đọc cột name' }, tb: { st: 'ok', b: 'thêm cột', rows: U.add }, mg: { st: 'ok', b: 'chỉ thêm' } }),
      go: [
        { a: 'mg', b: 'tb', k: 'data', t: 'ADD COLUMN', n: 1 },
        { a: 'v2', b: 'tb', k: 'req', t: 'ghi name + full_name', n: 2, d: 600 },
      ],
    },
    {
      name: 'Backfill theo lô',
      tag: 'Lỗi hay gặp',
      head: 'Một câu UPDATE cả bảng: khoá dài, replica trễ, nhật ký phình',
      say: 'Bước ba, điền dữ liệu cho các dòng cũ. Cách tự nhiên là một câu UPDATE cả bảng. Với hai trăm triệu dòng đó là một giao dịch khổng lồ: giữ khoá trên hàng triệu dòng, sinh hàng trăm gigabyte nhật ký, replica trễ cả giờ. Hãy chạy theo lô: mỗi lần vài nghìn dòng theo khoảng khoá chính, commit, nghỉ một chút, theo dõi độ trễ replica rồi chạy tiếp. Lô nào lỗi thì chạy lại lô đó.',
      set: { v1: { st: undefined, b: undefined }, v2: { st: undefined, b: undefined }, tb: { st: 'warn', b: 'lô 41 / 40 nghìn', rows: U.half }, mg: { st: 'warn', b: '5 nghìn dòng mỗi lô', s: 'nghỉ 100 ms giữa lô' } },
      go: [
        { a: 'mg', b: 'tb', k: 'data', t: 'id 1..5000', n: 1 },
        { a: 'mg', b: 'tb', k: 'data', t: 'id 5001..10000', n: 2, d: 600 },
      ],
    },
    {
      name: 'Thu gọn',
      tag: 'Cách sửa',
      head: 'Chuyển đọc sang cột mới, chờ, rồi mới xoá cột cũ',
      say: 'Bước bốn, deploy bản đọc cột mới. Bước năm, khi không còn bản nào đọc cột cũ, thường chờ thêm một chu kỳ deploy cho chắc, mới xoá cột name. Năm bước, ba lần deploy, thay vì một. Nghe chậm, nhưng không lần nào có bản code đang chạy mà không tương thích với schema. Đổi kiểu dữ liệu, tách bảng, gộp cột cũng đi đúng quy trình này.',
      set: merge(hide('v1'), { v2: { st: 'ok', b: 'đọc full_name', s: 'bản cuối cùng' }, tb: { st: 'ok', b: 'xoá cột sau', rows: U.full }, mg: { st: 'ok', b: 'contract', s: 'chạy lúc deploy' } }),
      go: [{ a: 'v2', b: 'tb', k: 'req', t: 'SELECT full_name', n: 1 }],
    },
    {
      name: 'Khoá ngoại làm gì',
      tag: 'Cơ chế',
      head: 'Ghi con thì kiểm cha; xoá cha thì kiểm con',
      say: 'Giờ sang khoá ngoại. order items có cột order id trỏ tới bảng orders. Mỗi lần thêm một dòng order items, database tra bảng orders xem đơn đó có tồn tại không. Ngược lại, mỗi lần xoá hoặc đổi khoá của một đơn, database phải tìm trong order items xem còn dòng con nào trỏ tới không. Chiều thứ hai này là chỗ hay gây chậm mà ít ai để ý.',
      set: merge(hide('v2'), show('v1', 'ch'), { v1: { st: 'info', b: 'thêm dòng con', t: 'App đơn hàng', s: 'ghi order_items' }, tb: { st: 'info', b: 'tra cha', t: 'Bảng orders', cols: ['id', 'khach', 'trang thai'], rows: O }, ch: { st: 'info', b: 'FK order_id' }, mg: { st: undefined, b: undefined } }),
      go: [
        { a: 'v1', b: 'ch', k: 'req', t: 'INSERT order_items', n: 1 },
        { a: 'ch', b: 'tb', k: 'read', t: 'đơn 81 có không?', n: 2, d: 600 },
      ],
    },
    {
      name: 'Bảng con thiếu index',
      tag: 'Lỗi hay gặp',
      head: 'Xoá một đơn mà quét cả bảng order_items',
      say: 'MySQL tự tạo index cho cột khoá ngoại. PostgreSQL thì không, bạn phải tự tạo. Thiếu index trên order id, mỗi lần xoá một đơn là một lần quét cả bảng order items, vừa chậm vừa khoá rộng. Thêm ON DELETE CASCADE thì một lệnh xoá khách hàng có thể kéo theo xoá hàng triệu dòng con trong một giao dịch duy nhất. Hãy index mọi cột khoá ngoại, và xoá dữ liệu lớn theo lô thay vì trông vào CASCADE.',
      set: { v1: { st: 'warn', b: 'DELETE đơn 82' }, tb: { st: 'warn', b: undefined }, ch: { st: 'bad', b: 'quét toàn bảng', rows: I.scan } },
      go: [
        { a: 'v1', b: 'tb', k: 'req', t: 'DELETE 82', n: 1 },
        { a: 'tb', b: 'ch', k: 'err', t: 'tìm con: seq scan', n: 2, d: 600 },
      ],
    },
    {
      name: 'Thêm khoá ngoại vào bảng lớn',
      tag: 'Cách sửa',
      head: 'PostgreSQL: NOT VALID trước, VALIDATE sau',
      say: 'Thêm khoá ngoại vào bảng có sẵn hai trăm triệu dòng, PostgreSQL phải kiểm từng dòng cũ, và trong lúc đó giữ khoá chặn ghi trên cả hai bảng. Cách an toàn là tách làm hai: thêm ràng buộc với NOT VALID, chỉ áp cho dòng mới và xong ngay. Sau đó chạy VALIDATE CONSTRAINT, kiểm dữ liệu cũ dưới một khoá nhẹ hơn, không chặn ghi. Luôn đặt lock timeout để migration tự bỏ cuộc thay vì xếp hàng chặn mọi người.',
      set: { v1: { st: 'ok', b: 'vẫn ghi được' }, tb: { st: 'ok', b: undefined }, ch: { st: 'ok', b: 'NOT VALID, rồi VALIDATE', rows: I.ok }, mg: { st: 'ok', b: 'lock_timeout 3s', s: 'hai bước' } },
      go: [
        { a: 'mg', b: 'ch', k: 'data', t: 'ADD ... NOT VALID', n: 1 },
        { a: 'mg', b: 'ch', k: 'read', t: 'VALIDATE', n: 2, d: 700 },
      ],
    },
    {
      name: 'Khoá ngoại cũng lấy khoá',
      tag: 'Lỗi hay gặp',
      head: 'Thêm dòng con giữ khoá chia sẻ trên dòng cha',
      say: 'Khi chèn dòng con, database khoá chia sẻ dòng cha để không ai xoá nó trước khi bạn commit. Với một đơn hot có hàng nghìn dòng con được thêm cùng lúc, trong khi một tiến trình khác cập nhật chính đơn đó, các giao dịch bắt đầu chờ nhau, thậm chí deadlock. PostgreSQL dùng khoá FOR KEY SHARE nhẹ hơn, như trong bài khoá khi UPDATE, nhưng chỉ khi bạn không sửa cột khoá chính của dòng cha.',
      set: { v1: { st: 'warn', b: '1000 INSERT con' }, tb: { st: 'warn', b: 'đơn 81 bị giữ' }, ch: { st: 'info', b: undefined }, mg: { st: 'bad', b: 'UPDATE đơn 81 chờ', t: 'Job cập nhật', s: 'sửa trạng thái đơn' } },
      go: [
        { a: 'ch', b: 'tb', k: 'read', t: 'khoá chia sẻ 81', n: 1 },
        { a: 'mg', b: 'tb', k: 'err', t: 'chờ khoá', n: 2, d: 600 },
      ],
    },
    {
      name: 'Có nên dùng khoá ngoại',
      tag: 'Cơ chế',
      head: 'Chốt chặn rất tốt, nhưng có nơi bỏ nó đi vì lý do thật',
      say: 'Khoá ngoại là chốt chặn mà không bug nào vượt qua, và với phần lớn hệ thống bạn nên dùng. Nhưng có nơi bỏ nó đi, vì lý do cụ thể: dữ liệu chia sang nhiều database nên không thể tham chiếu, hoặc công cụ đổi schema online như gh-ost không hỗ trợ bảng có khoá ngoại. Bỏ khoá ngoại thì phải bù: ứng dụng kiểm khi ghi, và một job đối soát định kỳ tìm dòng mồ côi.',
      set: { v1: { st: undefined, b: undefined }, tb: { st: undefined, b: undefined }, ch: { st: 'warn', b: 'dòng mồ côi', rows: I.orphan }, mg: { st: 'info', b: 'tìm mồ côi mỗi đêm', t: 'Job đối soát', s: 'khi không có khoá ngoại' } },
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đo thời gian giữ khoá của migration, tìm khoá ngoại thiếu index',
      say: 'Mỗi migration nên được kiểm trước trên bản sao dữ liệu thật, đo xem nó giữ khoá loại gì và bao lâu. Đặt lock timeout và statement timeout cho phiên chạy migration. Chạy định kỳ một câu truy vấn tìm khoá ngoại mà cột không có index. Trong lúc backfill, theo dõi độ trễ replica và số phiên đang chờ khoá; vượt ngưỡng thì tạm dừng.',
      set: { tb: { st: 'info', b: 'thời gian giữ khoá' }, ch: { st: 'info', b: 'FK thiếu index?', rows: I.ok }, mg: { st: 'info', b: 'lock_timeout, độ trễ replica', t: 'Migration', s: 'thử trên bản sao' } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Mỗi bước tương thích với code đang chạy, mỗi khoá đều có hạn',
      say: 'Tóm lại. Đổi schema theo kiểu mở rộng rồi thu gọn: thêm trước, ghi cả hai, backfill theo lô, chuyển đọc, xoá sau. Index mọi cột khoá ngoại, cẩn thận với CASCADE trên bảng lớn. Thêm khoá ngoại vào bảng lớn bằng NOT VALID rồi VALIDATE. Mọi migration đều chạy với lock timeout. Và nếu bỏ khoá ngoại, hãy có job đối soát thay cho nó.',
      set: { v1: { st: 'ok', b: undefined }, tb: { st: 'ok', b: undefined }, ch: { st: 'ok', b: undefined }, mg: { st: 'ok', b: undefined } },
    },
  ],

  keys: [
    'Expand và contract: thêm cột cho phép null, code ghi cả hai, backfill, chuyển đọc, rồi mới xoá cột cũ.',
    'Backfill theo lô theo khoá chính, commit từng lô, theo dõi độ trễ replica.',
    'Khoá ngoại: ghi con kiểm cha, xoá cha kiểm con. PostgreSQL không tự index cột khoá ngoại.',
    'Bảng lớn: ADD CONSTRAINT ... NOT VALID rồi VALIDATE CONSTRAINT; mọi migration có lock_timeout.',
    'Bỏ khoá ngoại thì phải có kiểm tra ở ứng dụng và job tìm dòng mồ côi.',
  ],
  code: `-- Expand
ALTER TABLE users ADD COLUMN full_name text;          -- cho phép null, xong ngay

-- Backfill theo lô (chạy lặp tới khi hết)
UPDATE users SET full_name = name
WHERE id BETWEEN :from AND :from + 4999 AND full_name IS NULL;

-- Contract (sau khi không còn code đọc name)
ALTER TABLE users DROP COLUMN name;

-- Khoá ngoại trên bảng lớn, PostgreSQL
SET lock_timeout = '3s';
CREATE INDEX CONCURRENTLY idx_items_order ON order_items (order_id);
ALTER TABLE order_items
  ADD CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders (id) NOT VALID;
ALTER TABLE order_items VALIDATE CONSTRAINT fk_items_order;`,
  quiz: [
    {
      q: 'Đổi tên cột và deploy code mới cùng lúc gây lỗi vì sao?',
      a: ['Vì database cần khởi động lại sau khi đổi tên cột', 'Vì các pod bản cũ vẫn chạy và vẫn đọc tên cột cũ', 'Vì ORM luôn lưu cache schema trong suốt một ngày'],
      k: 1,
      why: 'Rolling deploy để hai bản code cùng chạy trong vài phút.',
    },
    {
      q: 'Bước đầu tiên của expand và contract là gì?',
      a: ['Thêm cột mới cho phép null', 'Xoá cột cũ rồi thêm cột mới', 'Dừng toàn bộ ứng dụng trong vài phút'],
      k: 0,
      why: 'Chỉ thêm, không phá gì của bản đang chạy.',
    },
    {
      q: 'Vì sao không backfill 200 triệu dòng bằng một câu UPDATE?',
      a: ['Vì UPDATE không hỗ trợ điều kiện WHERE trên cột vừa mới được thêm vào', 'Vì câu UPDATE lớn luôn bị database từ chối ngay', 'Vì giao dịch khổng lồ giữ khoá lâu và làm replica trễ'],
      k: 2,
      why: 'Chạy theo lô theo khoá chính, commit từng lô.',
    },
    {
      q: 'Khi nào an toàn để xoá cột cũ?',
      a: ['Ngay sau khi chạy xong migration thêm cột mới vào bảng users', 'Khi không còn bản code nào đang đọc hoặc ghi cột cũ', 'Khi backfill được khoảng một nửa số dòng của bảng'],
      k: 1,
      why: 'Thường chờ thêm một chu kỳ deploy cho chắc.',
    },
    {
      q: 'Xoá một dòng ở bảng cha thì database phải làm gì với khoá ngoại?',
      a: ['Tìm trong bảng con xem còn dòng nào trỏ tới không', 'Không cần làm gì cả, vì khoá ngoại chỉ được kiểm khi chèn', 'Khoá toàn bộ database cho tới khi xoá xong'],
      k: 0,
      why: 'Chiều này cần index trên cột khoá ngoại ở bảng con.',
    },
    {
      q: 'PostgreSQL có tự tạo index cho cột khoá ngoại ở bảng con không?',
      a: ['Có, giống hệt như MySQL InnoDB vẫn làm', 'Có, nhưng chỉ khi bảng con có trên một triệu dòng', 'Không, bạn phải tự tạo'],
      k: 2,
      why: 'Thiếu index thì xoá cha phải quét cả bảng con.',
    },
    {
      q: 'Thêm khoá ngoại vào bảng lớn trong PostgreSQL mà không chặn ghi lâu?',
      a: ['ADD CONSTRAINT NOT VALID rồi VALIDATE CONSTRAINT', 'Tắt kiểm tra ràng buộc của database trong lúc thêm', 'Chạy ADD CONSTRAINT vào lúc ít người dùng nhất'],
      k: 0,
      why: 'VALIDATE kiểm dữ liệu cũ dưới khoá nhẹ, không chặn ghi.',
    },
    {
      q: 'Vì sao mọi migration nên đặt lock_timeout?',
      a: ['Để migration chạy nhanh hơn nhờ bỏ qua bước kiểm tra', 'Để database tự chia migration thành nhiều lô nhỏ', 'Để migration bỏ cuộc thay vì xếp hàng chặn mọi người'],
      k: 2,
      why: 'Một lệnh chờ khoá đứng đầu hàng chặn luôn các lệnh sau nó.',
    },
    {
      q: 'ON DELETE CASCADE trên bảng lớn có rủi ro gì?',
      a: ['Dòng con bị giữ lại trong bảng sau khi dòng cha đã bị xoá đi hoàn toàn', 'Một lệnh xoá có thể kéo theo hàng triệu dòng trong một giao dịch', 'Database không cho thêm dòng con mới vào bảng'],
      k: 1,
      why: 'Xoá dữ liệu lớn nên chạy theo lô.',
    },
    {
      q: 'Chèn dòng con giữ loại khoá nào trên dòng cha?',
      a: ['Khoá chia sẻ, để không ai xoá dòng cha trước khi commit', 'Khoá độc quyền chặn cả đọc lẫn ghi dòng cha tới hết giao dịch', 'Không giữ khoá nào vì chỉ đọc dòng cha'],
      k: 0,
      why: 'Đơn hot có nhiều dòng con thêm cùng lúc có thể tranh chấp với cập nhật dòng cha.',
    },
    {
      q: 'Một lý do thật để có hệ thống bỏ khoá ngoại?',
      a: ['Khoá ngoại làm mọi câu SELECT trên bảng con chậm đi rất nhiều lần', 'Khoá ngoại tốn quá nhiều dung lượng đĩa để lưu trữ', 'Dữ liệu chia ra nhiều database nên không tham chiếu được'],
      k: 2,
      why: 'Khi đó cần kiểm ở ứng dụng và job tìm dòng mồ côi.',
    },
    {
      q: 'Trong lúc backfill theo lô, nên theo dõi gì để biết khi nào tạm dừng?',
      a: ['Số người dùng đang đăng nhập vào hệ thống', 'Độ trễ replica và số phiên đang chờ khoá', 'Dung lượng RAM trống trên máy chạy ứng dụng'],
      k: 1,
      why: 'Vượt ngưỡng thì dừng, để hệ thống chính không bị ảnh hưởng.',
    },
  ],

  practice: {
    why: 'Mọi hệ thống sống lâu đều phải đổi schema khi đang có người dùng. Đội nào cũng có ít nhất một lần sự cố vì migration, và phần lớn rơi vào ba kiểu: đổi tên hoặc xoá cột quá sớm, backfill một câu, và thêm ràng buộc trên bảng lớn mà không tính khoá.',
    scene: 'Bảng payments 150 triệu dòng trên PostgreSQL. Cần đổi cột amount từ integer sang numeric để hỗ trợ tiền lẻ, và thêm khoá ngoại tới bảng merchants. Hệ thống chạy 24/7, deploy bằng rolling update.',
    how: [
      'Thêm cột amount_v2 numeric cho phép null; deploy code ghi cả amount và amount_v2.',
      'Backfill theo lô 10 nghìn dòng theo id, dừng khi độ trễ replica vượt 5 giây.',
      'Deploy code đọc amount_v2; sau một tuần xoá amount và đổi tên trong một migration riêng có lock_timeout.',
      'Tạo index CONCURRENTLY trên merchant_id, thêm khoá ngoại NOT VALID, rồi VALIDATE vào ngày hôm sau.',
    ],
    code: `// Job backfill theo lô, tự dừng khi replica trễ
long from = 0;
while (from <= maxId) {
  if (replicaLagSeconds() > 5) { Thread.sleep(10_000); continue; }
  jdbc.update("""
      UPDATE payments SET amount_v2 = amount
      WHERE id >= ? AND id < ? AND amount_v2 IS NULL
      """, from, from + 10_000);
  from += 10_000;
  Thread.sleep(50);
}`,
    mistakes: [
      'Đổi tên hoặc xoá cột cùng lần deploy với code mới.',
      'Backfill bằng một câu UPDATE trên cả bảng.',
      'Thêm khoá ngoại hoặc NOT NULL trên bảng lớn mà không tách bước và không đặt lock_timeout.',
    ],
  },
};
