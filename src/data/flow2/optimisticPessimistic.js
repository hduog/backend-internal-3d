// Optimistic và pessimistic lock: mất cập nhật, SELECT FOR UPDATE, cột version, cách chọn.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const ROW = (stock, ver, tone) => [{ c: ['42', String(stock), String(ver)], tone }];

export const optimisticPessimistic = {
  id: 'lac-quan-bi-quan',
  kind: 'flow',
  m: 'lock',
  map: [-5, -6, 1.1],
  title: 'Optimistic và pessimistic lock',
  sub: 'Hai người cùng sửa một dòng thì cập nhật của ai bị mất. Khoá trước hay kiểm tra sau, và chọn cách nào cho từng tình huống.',
  min: 9,
  legend: ['read', 'req', 'err', 'res'],
  legendNames: { read: 'Đọc dữ liệu', req: 'Ghi dữ liệu', err: 'Phải chờ hoặc thất bại', res: 'Thành công' },

  groups: [],

  nodes: [
    { id: 'ua', icon: 'client', x: 110, y: 145, t: 'Request A', s: 'bán 3 cái' },
    { id: 'ub', icon: 'client', x: 110, y: 350, t: 'Request B', s: 'bán 2 cái' },
    { id: 'row', icon: 'table', x: 480, y: 220, cw: 70, cols: ['id', 'stock', 'version'], rows: ROW(10, 1), t: 'Bảng products' },
    { id: 'lk', icon: 'box', g: 'shield', tint: '#d8453f', x: 480, y: 380, w: 210, h: 54, t: 'Khoá dòng 42', s: 'A đang giữ', o: 0 },
    { id: 'ck', icon: 'box', g: 'check', tint: '#1e9b67', x: 820, y: 150, w: 200, h: 54, t: 'So version', s: 'WHERE version = 1', o: 0 },
    { id: 'rt', icon: 'box', g: 'arrow', tint: '#d98a12', x: 820, y: 330, w: 200, h: 54, t: 'Đọc lại, thử lại', s: 'tối đa 3 lần', o: 0 },
  ],

  links: [
    { id: 'La', a: 'ua', b: 'row', k: 'read' },
    { id: 'Lb', a: 'ub', b: 'row', k: 'read' },
  ],

  steps: [
    {
      name: 'Tồn kho sai',
      tag: 'Vấn đề',
      head: 'Bán 5 cái mà kho chỉ giảm 2',
      say: 'Kho có mười cái áo. Request A bán ba cái, request B bán hai cái, gần như cùng lúc. Đúng ra còn năm. Nhưng database ghi tám. Không có lỗi, không có log cảnh báo, chỉ có con số sai. Chuyện này gọi là lost update, mất cập nhật, và nó xảy ra ở mọi đoạn code kiểu đọc lên, tính trong ứng dụng, rồi ghi xuống.',
      set: { row: { st: 'bad', b: 'stock = 8?' } },
      note: [{ at: [820, 235], t: 'Đúng ra phải còn 5', tone: 'bad', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Hai người sửa một file',
      tag: 'Ví von',
      head: 'Hai người cùng mở một file, ai lưu sau thì đè người trước',
      say: 'Hình dung hai người cùng mở một file Excel trên ổ chung. Cả hai sửa, người lưu sau đè mất phần của người lưu trước. Có hai cách tránh. Cách bi quan: ai mở trước thì khoá file, người sau phải đợi. Cách lạc quan: cứ cho mở thoải mái, lúc lưu thì kiểm tra xem file có ai sửa chưa, có rồi thì bắt mở lại.',
      set: { row: { st: undefined, b: undefined } },
    },
    {
      name: 'Mất cập nhật',
      tag: 'Cơ chế',
      head: 'Đọc cùng một số, tính riêng, ghi đè nhau',
      say: 'Nhìn kỹ từng bước. A đọc stock bằng mười. B cũng đọc stock bằng mười. A tính mười trừ ba bằng bảy rồi ghi bảy. B tính mười trừ hai bằng tám rồi ghi tám, đè lên số của A. Mỗi câu lệnh đều đúng, chỉ có thứ tự là sai. Database không biết em định trừ, nó chỉ thấy em ghi một con số.',
      set: { row: { rows: ROW(8, 1, 'bad'), st: 'bad', b: 'B đè A' }, ua: { s: 'ghi 7' }, ub: { s: 'ghi 8' } },
      go: [
        { a: 'row', b: 'ua', k: 'read', t: 'stock 10', n: 1 },
        { a: 'row', b: 'ub', k: 'read', t: 'stock 10', d: 200 },
        { a: 'ua', b: 'row', k: 'req', t: 'SET 7', n: 2, d: 700 },
        { a: 'ub', b: 'row', k: 'req', t: 'SET 8', n: 3, d: 1100 },
      ],
    },
    {
      name: 'Cách gọn nhất',
      tag: 'Cách sửa',
      head: 'Nếu chỉ là cộng trừ, để database tự tính',
      say: 'Trước khi nói về khoá, cách gọn nhất là đừng tính trong ứng dụng. Viết UPDATE products SET stock bằng stock trừ ba, WHERE id bằng bốn hai và stock lớn hơn hoặc bằng ba. Database tự khoá dòng trong lúc cập nhật, nên hai câu chạy nối tiếp nhau và không mất số nào. Số dòng bị ảnh hưởng bằng không nghĩa là không đủ hàng. Chỉ khi logic phức tạp hơn một phép tính mới cần tới hai kiểu khoá sau.',
      set: { row: { rows: ROW(5, 1, 'ok'), st: 'ok', b: 'còn 5' }, ua: { s: 'stock = stock - 3' }, ub: { s: 'stock = stock - 2' } },
      go: [
        { a: 'ua', b: 'row', k: 'req', t: '-3', n: 1 },
        { a: 'ub', b: 'row', k: 'req', t: '-2', n: 2, d: 400 },
      ],
    },
    {
      name: 'Pessimistic: khoá trước',
      tag: 'Cơ chế',
      head: 'SELECT ... FOR UPDATE: đọc và khoá cùng lúc',
      say: 'Giờ giả sử phải đọc lên để kiểm tra nhiều điều kiện, khuyến mãi, hạn mức, rồi mới ghi. Cách bi quan: trong một giao dịch, A đọc dòng bằng SELECT FOR UPDATE. Database khoá dòng bốn hai cho A tới khi A commit. Đọc thường vẫn đọc được, nhưng ai muốn khoá hay sửa dòng đó phải xếp hàng.',
      set: merge(show('lk'), { row: { rows: ROW(10, 1), st: 'warn', b: 'đang khoá' }, ua: { s: 'FOR UPDATE', st: 'ok' }, ub: { s: 'bán 2 cái' } }),
      go: [{ a: 'ua', b: 'row', k: 'read', t: 'FOR UPDATE', n: 1 }],
    },
    {
      name: 'B xếp hàng',
      tag: 'Cơ chế',
      head: 'B chờ, rồi đọc được số mới nhất',
      say: 'B cũng chạy SELECT FOR UPDATE trên dòng bốn hai và phải chờ. A tính xong, ghi bảy, commit, khoá được nhả. Lúc này B mới đọc được, và nó thấy bảy chứ không phải mười. B ghi năm. Không mất gì. Cái giá là B phải đứng chờ, và nếu A làm lâu thì B chờ lâu.',
      set: { lk: { s: 'B đang chờ', st: 'warn' }, ub: { st: 'warn', b: 'chờ' }, row: { rows: ROW(7, 1) } },
      go: [
        { a: 'ub', b: 'lk', k: 'err', t: 'chờ khoá', n: 1 },
        { a: 'ua', b: 'row', k: 'res', t: 'commit 7', n: 2, d: 600 },
      ],
    },
    {
      name: 'Optimistic: kiểm tra khi ghi',
      tag: 'Cơ chế',
      head: 'Thêm cột version, ghi kèm điều kiện',
      say: 'Cách lạc quan không khoá gì lúc đọc. Bảng có thêm cột version. A và B cùng đọc stock mười, version một. Khi ghi, A viết UPDATE đặt stock bằng bảy, version bằng hai, WHERE id bằng bốn hai và version bằng một. Điều kiện khớp, một dòng được cập nhật, A thành công.',
      set: merge(hide('lk'), show('ck'), { row: { rows: ROW(7, 2, 'ok'), st: 'ok', b: 'version 2' }, ua: { st: 'ok', b: undefined, s: 'WHERE version = 1' }, ub: { st: undefined, b: undefined, s: 'đọc version 1' } }),
      go: [
        { a: 'row', b: 'ua', k: 'read', t: 'v1', n: 1 },
        { a: 'row', b: 'ub', k: 'read', t: 'v1', d: 150 },
        { a: 'ua', b: 'ck', k: 'req', t: 'v1 → v2', n: 2, d: 600 },
        { a: 'ck', b: 'row', k: 'res', t: '1 dòng', d: 1000 },
      ],
    },
    {
      name: 'B thua, thử lại',
      tag: 'Cơ chế',
      head: '0 dòng bị ảnh hưởng nghĩa là có người sửa trước',
      say: 'B cũng ghi với điều kiện version bằng một. Nhưng version giờ là hai, nên câu UPDATE không khớp dòng nào. Số dòng bị ảnh hưởng bằng không. Đó là tín hiệu có người đã sửa trước. B đọc lại, thấy stock bảy, version hai, tính lại và ghi thành công với version ba. Không ai phải chờ khoá, chỉ người thua phải làm lại.',
      set: merge(show('rt'), { ub: { st: 'warn', b: '0 dòng' }, rt: { st: 'warn' } }),
      go: [
        { a: 'ub', b: 'ck', k: 'err', t: 'v1? sai', n: 1 },
        { a: 'ck', b: 'rt', k: 'err', t: '0 dòng', n: 2, d: 500 },
        { a: 'rt', b: 'row', k: 'res', t: 'v2 → v3', n: 3, d: 1000 },
      ],
      note: [{ at: [820, 235], t: 'Số dòng bị ảnh hưởng = 0', tone: 'warn', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Tranh chấp cao',
      tag: 'Lỗi hay gặp',
      head: 'Optimistic khi nhiều người tranh một dòng: thử lại liên miên',
      say: 'Optimistic đẹp khi hiếm khi đụng nhau. Nhưng thử hình dung một nghìn người cùng mua một món flash sale. Mỗi vòng chỉ một người thắng, chín trăm chín mươi chín người còn lại phải đọc lại và thử lại, rồi lại thua. Database bận rộn với những lần ghi thất bại. Lúc tranh chấp cao, khoá trước hoặc cập nhật nguyên tử như cảnh trước sẽ rẻ hơn nhiều.',
      set: { row: { rows: ROW(5, 3), st: 'bad', b: '1000 người' }, rt: { st: 'bad', s: 'thử lại liên miên' }, ck: { st: 'bad' } },
      go: [
        { a: 'rt', b: 'ck', k: 'err', t: 'lại thua', n: 1, fast: true },
        { a: 'rt', b: 'ck', k: 'err', t: 'lại thua', fast: true, d: 250 },
        { a: 'rt', b: 'ck', k: 'err', t: 'lại thua', fast: true, d: 500 },
      ],
    },
    {
      name: 'Khoá giữ quá lâu',
      tag: 'Lỗi hay gặp',
      head: 'Pessimistic mà gọi API bên ngoài trong lúc giữ khoá',
      say: 'Lỗi hay gặp của cách bi quan: khoá dòng rồi gọi sang dịch vụ thanh toán, mất hai giây, có lúc treo ba mươi giây. Suốt thời gian đó mọi request khác vào dòng này đều đứng chờ, pool kết nối cạn dần. Một lỗi nữa: dùng FOR UPDATE nhưng không mở giao dịch. Ở chế độ autocommit, khoá được nhả ngay sau câu SELECT, nên chẳng bảo vệ gì cả.',
      set: merge(hide('ck', 'rt'), show('lk'), { lk: { st: 'bad', s: 'giữ 30 giây', b: 'gọi API' }, row: { st: 'warn', b: undefined }, ua: { st: 'bad', s: 'gọi thanh toán' }, ub: { st: 'warn', b: 'chờ' } }),
      go: [{ a: 'ub', b: 'lk', k: 'err', t: 'chờ...', n: 1 }],
    },
    {
      name: 'Qua nhiều request HTTP',
      tag: 'Cơ chế',
      head: 'Người dùng mở form 10 phút: chỉ optimistic làm được',
      say: 'Có một tình huống mà khoá database không dùng được: người dùng mở form sửa sản phẩm, uống ly cà phê, mười phút sau mới bấm lưu. Không thể giữ giao dịch và khoá mười phút. Ở đây optimistic là lựa chọn tự nhiên. Gửi version kèm form, hoặc dùng ETag trên HTTP: client gửi If Match, server trả 412 nếu dữ liệu đã đổi, và giao diện báo người dùng tải lại.',
      set: merge(hide('lk'), show('ck'), { ck: { st: 'ok', s: 'If-Match: v3', t: 'So ETag' }, ua: { st: undefined, b: undefined, s: 'form mở 10 phút' }, ub: { st: undefined, b: undefined, s: 'đã lưu trước' }, row: { st: 'ok', rows: ROW(5, 3) } }),
      go: [{ a: 'ua', b: 'ck', k: 'err', t: '412', n: 1 }],
      note: [{ at: [820, 235], t: '412 Precondition Failed', tone: 'warn', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Chọn cách nào',
      tag: 'Cách sửa',
      head: 'Phép tính đơn giản, tranh chấp cao hay thấp',
      say: 'Cách chọn. Nếu chỉ là cộng trừ, dùng câu UPDATE nguyên tử có điều kiện. Nếu nhiều người tranh một dòng và thao tác ngắn trong một giao dịch, dùng pessimistic, giữ khoá thật ngắn và đặt lock wait timeout. Nếu hiếm khi đụng nhau, hoặc thao tác kéo dài qua nhiều request, dùng optimistic với cột version, có giới hạn số lần thử lại. Các ORM có sẵn: JPA có chú thích Version, Hibernate ném OptimisticLockException.',
      set: merge(show('lk', 'rt'), { lk: { st: 'ok', s: 'tranh chấp cao, ngắn', b: undefined }, ck: { st: 'ok', t: 'So version', s: 'hiếm đụng, kéo dài' }, rt: { st: 'ok', s: 'tối đa 3 lần' } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Khoá trước thì chờ, kiểm tra sau thì làm lại',
      say: 'Tóm lại. Đọc lên, tính, rồi ghi số tuyệt đối là cách nhanh nhất để mất cập nhật. Pessimistic khoá dòng ngay lúc đọc, người sau phải chờ. Optimistic không khoá, nhưng kiểm tra version lúc ghi, người thua phải làm lại. Tranh chấp cao thì khoá, tranh chấp thấp hoặc qua nhiều request thì version, và nếu chỉ cộng trừ thì để database tự tính.',
      set: merge(hide('lk', 'rt', 'ck'), { row: { st: undefined, b: undefined }, ua: { s: 'bán 3 cái' }, ub: { s: 'bán 2 cái' } }),
    },
  ],

  keys: [
    'Đọc lên, tính trong ứng dụng, ghi số tuyệt đối xuống là mẫu gây lost update.',
    'Phép cộng trừ đơn giản: UPDATE ... SET stock = stock - 3 WHERE stock >= 3, không cần khoá riêng.',
    'Pessimistic: SELECT ... FOR UPDATE trong giao dịch; giữ khoá ngắn, không gọi dịch vụ ngoài khi đang giữ.',
    'Optimistic: cột version, UPDATE ... WHERE version = ?; 0 dòng bị ảnh hưởng thì đọc lại và thử lại.',
    'Tranh chấp cao chọn khoá; hiếm đụng nhau hoặc kéo dài qua nhiều request HTTP chọn version hoặc ETag.',
  ],
  code: `-- Cộng trừ nguyên tử: không cần khoá riêng
UPDATE products SET stock = stock - 3
WHERE id = 42 AND stock >= 3;          -- 0 dòng: không đủ hàng

-- Pessimistic: khoá dòng trong giao dịch
BEGIN;
SELECT stock, promo FROM products WHERE id = 42 FOR UPDATE;
-- ... kiểm tra điều kiện trong ứng dụng ...
UPDATE products SET stock = 7 WHERE id = 42;
COMMIT;

-- Optimistic: kiểm tra version lúc ghi
UPDATE products SET stock = 7, version = version + 1
WHERE id = 42 AND version = 1;         -- 0 dòng: có người sửa trước`,
  quiz: [
    {
      q: 'A và B cùng đọc stock = 10, A ghi 7, B ghi 8. Hiện tượng này gọi là gì?',
      a: ['Dirty read', 'Lost update', 'Phantom read'],
      k: 1,
      why: 'Lần ghi của B đè mất lần ghi của A vì cả hai tính từ cùng một số cũ.',
    },
    {
      q: 'Optimistic lock: UPDATE ... WHERE version = 1 trả về 0 dòng. Nghĩa là gì?',
      a: ['Dòng đã bị người khác sửa trước', 'Database đang bị khoá cả bảng', 'Câu lệnh sai cú pháp ở điều kiện'],
      k: 0,
      why: 'Version đã tăng, điều kiện không khớp; ứng dụng phải đọc lại và thử lại.',
    },
    {
      q: 'Form sửa sản phẩm mở 10 phút mới bấm lưu. Cách nào phù hợp?',
      a: ['SELECT FOR UPDATE giữ suốt 10 phút', 'Khoá cả bảng bằng LOCK TABLES', 'Gửi version hoặc ETag kèm form'],
      k: 2,
      why: 'Không thể giữ giao dịch và khoá database qua nhiều request HTTP.',
    },
    {
      q: 'Chỉ cần trừ tồn kho. Cách nào gọn và an toàn nhất?',
      a: ['UPDATE ... SET stock = stock - 3 WHERE stock >= 3', 'SELECT stock rồi UPDATE bằng số tính ở ứng dụng', 'Đọc version lên rồi ghi lại đúng giá trị version đó'],
      k: 0,
      why: 'Database tự khoá dòng khi cập nhật; điều kiện stock >= 3 chặn bán quá số còn.',
    },
    {
      q: 'Dùng SELECT ... FOR UPDATE khi autocommit đang bật và không mở giao dịch. Chuyện gì xảy ra?',
      a: ['Khoá được giữ tới khi đóng kết nối', 'Khoá nhả ngay sau câu SELECT, chẳng bảo vệ gì', 'Database tự mở một giao dịch dài cho tới câu UPDATE'],
      k: 1,
      why: 'Mỗi câu là một giao dịch riêng; khoá chỉ tồn tại trong câu SELECT đó.',
    },
    {
      q: 'Một nghìn người cùng mua một món flash sale. Optimistic lock gặp vấn đề gì?',
      a: ['Version tăng quá giới hạn của kiểu số nguyên', 'Database tự chuyển sang khoá bi quan', 'Hầu hết thua và thử lại liên miên'],
      k: 2,
      why: 'Mỗi vòng chỉ một người thắng; tranh chấp cao thì khoá trước hoặc cập nhật nguyên tử rẻ hơn.',
    },
    {
      q: 'Đang giữ FOR UPDATE thì gọi API thanh toán mất vài giây. Hậu quả?',
      a: ['Mọi request khác vào dòng đó phải đứng chờ', 'API thanh toán bị chặn vì dòng đó đang bị khoá', 'Database tự nhả khoá sau một giây'],
      k: 0,
      why: 'Khoá giữ suốt giao dịch; thời gian gọi bên ngoài cộng hết vào thời gian chờ của người khác.',
    },
    {
      q: 'Với pessimistic lock, B đọc được giá trị nào sau khi A commit?',
      a: ['Giá trị cũ lúc B bắt đầu chờ', 'Giá trị mới nhất mà A vừa ghi', 'Giá trị ngẫu nhiên tuỳ thứ tự'],
      k: 1,
      why: 'B chỉ đọc được khi lấy được khoá, lúc đó A đã ghi xong.',
    },
    {
      q: 'Trên HTTP, server trả mã nào khi If-Match không khớp ETag hiện tại?',
      a: ['409 Conflict', '428 Precondition Required', '412 Precondition Failed'],
      k: 2,
      why: 'If-Match là điều kiện trước; không khớp thì server từ chối với 412.',
    },
    {
      q: 'Hibernate báo lỗi gì khi optimistic lock thất bại?',
      a: ['OptimisticLockException', 'LockAcquisitionException', 'DeadlockLoserException'],
      k: 0,
      why: 'Thực thể có cột @Version; cập nhật trượt version thì ném OptimisticLockException.',
    },
    {
      q: 'Vì sao optimistic lock cần giới hạn số lần thử lại?',
      a: ['Vì database chỉ cho UPDATE ba lần mỗi giây', 'Vì mỗi lần thử lại làm version bị reset về lại 0', 'Để tranh chấp cao không thành vòng lặp tốn tài nguyên'],
      k: 2,
      why: 'Không giới hạn thì lúc đông người, request có thể quay vòng rất lâu và đè tải lên database.',
    },
    {
      q: 'Đọc thường (SELECT không khoá) có bị chặn khi dòng đang bị FOR UPDATE không?',
      a: ['Có, phải đợi khoá được nhả', 'Không, đọc thường vẫn chạy được', 'Chỉ bị chặn nếu ở READ COMMITTED'],
      k: 1,
      why: 'Ở MySQL InnoDB và PostgreSQL, đọc thường dùng snapshot nên không đợi khoá ghi.',
    },
  ],

  practice: {
    why: 'Mất cập nhật là lỗi âm thầm: không có exception, chỉ có số liệu lệch, và thường bị phát hiện khi kế toán đối soát cuối tháng. Chọn đúng kiểu khoá ngay từ đầu rẻ hơn rất nhiều so với dò lại lịch sử giao dịch.',
    scene: 'Trang quản trị cho phép nhân viên sửa giá và mô tả sản phẩm. Cùng lúc, đơn hàng từ app trừ tồn kho liên tục. Hai nhân viên từng sửa cùng một sản phẩm, người lưu sau đè mất giá khuyến mãi người trước vừa đặt.',
    how: [
      'Tồn kho: cập nhật nguyên tử stock = stock - n với điều kiện stock >= n, kiểm tra số dòng bị ảnh hưởng.',
      'Form quản trị: thêm cột version, gửi kèm form, UPDATE ... WHERE version = ?; trượt thì báo "có người vừa sửa, tải lại".',
      'Nghiệp vụ nhiều bước trên một dòng nóng (ví tiền, ghế): SELECT FOR UPDATE trong giao dịch ngắn, đặt lock_timeout.',
      'Gọi dịch vụ ngoài trước hoặc sau giao dịch, không gọi trong lúc đang giữ khoá.',
    ],
    code: `// JPA: optimistic lock bằng cột version
@Entity
class Product {
  @Id Long id;
  int stock;
  BigDecimal price;
  @Version long version;   // Hibernate tự thêm WHERE version = ?
}

// Spring Data: pessimistic lock cho dòng nóng
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select w from Wallet w where w.id = :id")
Wallet lockById(@Param("id") long id);`,
    mistakes: [
      'Thêm cột version nhưng quên đưa nó vào điều kiện WHERE, hoặc không kiểm tra số dòng bị ảnh hưởng.',
      'Dùng optimistic cho dòng cực nóng như tồn kho flash sale, khiến phần lớn request thử lại rồi thất bại.',
      'Bật FOR UPDATE trong một hàm không chạy trong giao dịch, nên khoá chẳng có tác dụng.',
    ],
  },
};
