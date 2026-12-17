// Phân trang khi thứ tự không xác định: ORDER BY trùng giá trị, OFFSET sâu, dữ liệu đổi giữa hai trang, keyset/cursor.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const P = (...vs) => vs.map((v) => (typeof v === 'string' ? { v, tone: 'info' } : v));
const dup = (v) => ({ v, tone: 'bad' });
const ok = (v) => ({ v, tone: 'ok' });

const T = {
  ties: [
    { c: ['101', '10:00', 'Ao'], tone: 'warn' },
    { c: ['102', '10:00', 'Mu'], tone: 'warn' },
    { c: ['103', '10:00', 'Giay'], tone: 'warn' },
    { c: ['104', '09:58', 'Tui'] },
  ],
  plain: [
    { c: ['101', '10:00', 'Ao'] },
    { c: ['102', '10:00', 'Mu'] },
    { c: ['103', '10:00', 'Giay'] },
    { c: ['104', '09:58', 'Tui'] },
  ],
  ins: [
    { c: ['105', '10:01', 'Moi'], tone: 'bad' },
    { c: ['101', '10:00', 'Ao'] },
    { c: ['102', '10:00', 'Mu'] },
    { c: ['103', '10:00', 'Giay'] },
  ],
  key: [
    { c: ['103', '10:00', 'Giay'], tone: 'ok' },
    { c: ['102', '10:00', 'Mu'], tone: 'ok' },
    { c: ['101', '10:00', 'Ao'] },
    { c: ['104', '09:58', 'Tui'] },
  ],
};

export const pagination = {
  id: 'phan-trang-thu-tu',
  kind: 'flow',
  m: 'app',
  map: [8.4, -5, 1],
  title: 'Phân trang không xác định thứ tự',
  sub: 'Lướt danh sách thấy một sản phẩm hai lần, một sản phẩm khác thì không bao giờ thấy. ORDER BY có giá trị trùng, OFFSET sâu, dữ liệu đổi giữa hai lần tải, và phân trang bằng con trỏ.',
  min: 10,
  legend: ['req', 'res', 'err', 'read'],
  legendNames: { req: 'Tải trang', res: 'Kết quả', err: 'Trùng hoặc thiếu', read: 'Đọc index' },

  groups: [],

  nodes: [
    { id: 'ap', icon: 'client', x: 110, y: 160, t: 'App', s: '2 dòng mỗi trang' },
    { id: 'tb', icon: 'table', x: 470, y: 260, cw: 72, cols: ['id', 'created', 'ten'], rows: T.plain, t: 'products' },
    { id: 'p1', icon: 'log', x: 820, y: 170, cap: 4, t: 'Tr.1', offs: false, arrow: false, items: [] },
    { id: 'p2', icon: 'log', x: 820, y: 390, cap: 4, t: 'Tr.2', offs: false, arrow: false, items: [] },
  ],

  links: [
    { id: 'L1', a: 'ap', b: 'tb', k: 'req' },
  ],

  steps: [
    {
      name: 'Thấy hai lần, có cái không bao giờ thấy',
      tag: 'Vấn đề',
      head: 'Trang 2 lặp lại sản phẩm đã có ở trang 1',
      say: 'App hiển thị sản phẩm mới nhất, mỗi lần cuộn tải thêm một trang. Người dùng báo: chiếc mũ xuất hiện ở cả trang một lẫn trang hai, còn đôi giày thì không bao giờ thấy. Dữ liệu không đổi gì giữa hai lần tải. Câu truy vấn là ORDER BY created at giảm dần LIMIT hai OFFSET gì đó. Trông hoàn toàn đúng, nhưng có một chỗ hở.',
      set: { ap: { st: 'bad', b: 'Mũ hiện 2 lần' }, tb: { st: 'warn', b: 'ORDER BY created' }, p1: { st: 'info', items: P('Ao', 'Mu') }, p2: { st: 'bad', items: P(dup('Mu'), 'Tui') } },
      go: [
        { a: 'ap', b: 'tb', k: 'req', t: 'OFFSET 0', n: 1 },
        { a: 'tb', b: 'p1', k: 'res', t: 'trang 1', d: 500 },
        { a: 'ap', b: 'tb', k: 'req', t: 'OFFSET 2', n: 2, d: 900 },
        { a: 'tb', b: 'p2', k: 'err', t: 'trang 2', d: 1400 },
      ],
    },
    {
      name: 'Xếp hàng theo giờ đến',
      tag: 'Ví von',
      head: 'Ba người cùng đến lúc 10 giờ, ai đứng trước?',
      say: 'Hình dung nhân viên xếp khách theo giờ đến, rồi gọi hai người một lượt. Ba người cùng đến lúc mười giờ đúng. Lần gọi đầu, nhân viên tiện tay xếp Lan, Minh, Hoa. Lần sau xếp lại từ đầu, lần này là Hoa, Minh, Lan. Gọi người thứ ba và tư, Minh bị gọi lần nữa, còn Hoa không bao giờ được gọi. Không ai sai quy tắc, quy tắc chỉ là chưa đủ để xếp thứ tự duy nhất.',
      set: { ap: { st: undefined, b: undefined }, tb: { st: undefined, b: undefined }, p1: { st: undefined, items: [] }, p2: { st: undefined, items: [] } },
    },
    {
      name: 'Thứ tự không duy nhất',
      tag: 'Cơ chế',
      head: 'Các dòng bằng nhau ở cột sắp xếp có thể ra theo bất kỳ thứ tự nào',
      say: 'SQL chỉ hứa sắp xếp đúng theo những cột bạn ghi trong ORDER BY. Ba dòng có cùng created at là mười giờ thì thứ tự giữa chúng do database tuỳ chọn, phụ thuộc kế hoạch thực thi, dữ liệu nằm ở trang nào, có chạy song song không. Mỗi câu truy vấn là một lần sắp xếp riêng. Hai lần chạy với OFFSET khác nhau có thể xếp ba dòng đó khác nhau. Không có ORDER BY thì còn tệ hơn: không có thứ tự nào được hứa cả.',
      set: { tb: { st: 'warn', b: '3 dòng cùng 10:00', rows: T.ties }, ap: { st: 'info', b: 'mỗi lần xếp khác' } },
    },
    {
      name: 'Thêm cột phân định',
      tag: 'Cách sửa',
      head: 'ORDER BY created_at DESC, id DESC: không còn hai dòng bằng nhau',
      say: 'Cách sửa đơn giản: thêm một cột duy nhất vào cuối ORDER BY, thường là khoá chính. Sắp theo created at giảm dần, rồi id giảm dần. Giờ không còn hai dòng nào bằng nhau hoàn toàn, thứ tự là duy nhất, mọi lần chạy đều giống nhau. Tạo index đúng theo hai cột này để database đọc theo thứ tự có sẵn thay vì sắp lại mỗi lần.',
      set: { tb: { st: 'ok', b: 'created DESC, id DESC', rows: T.key }, ap: { st: 'ok', b: 'không còn trùng' }, p1: { st: 'ok', items: P(ok('Giay'), ok('Mu')) }, p2: { st: 'ok', items: P(ok('Ao'), ok('Tui')) } },
      go: [
        { a: 'ap', b: 'tb', k: 'req', t: 'trang 1', n: 1 },
        { a: 'tb', b: 'p1', k: 'res', t: '103, 102', d: 500 },
        { a: 'tb', b: 'p2', k: 'res', t: '101, 104', n: 2, d: 900 },
      ],
    },
    {
      name: 'Có hàng mới chen vào',
      tag: 'Lỗi hay gặp',
      head: 'Giữa hai lần tải có sản phẩm mới, mọi dòng bị đẩy xuống một bậc',
      say: 'Thứ tự đã duy nhất, nhưng còn vấn đề thứ hai. Người dùng đang xem trang một, ai đó đăng thêm một sản phẩm mới. Lúc tải trang hai với OFFSET hai, mọi dòng đã bị đẩy xuống một bậc, nên dòng cuối của trang một xuất hiện lại ở đầu trang hai. Ngược lại, khi có dòng bị xoá, một dòng sẽ bị bỏ qua. OFFSET đếm vị trí, mà vị trí thì thay đổi theo dữ liệu.',
      set: { tb: { st: 'bad', b: '105 vừa thêm', rows: T.ins }, ap: { st: 'bad', b: 'Mũ lại hiện 2 lần' }, p1: { st: 'info', items: P('Giay', 'Mu') }, p2: { st: 'bad', items: P(dup('Mu'), 'Ao') } },
      go: [{ a: 'ap', b: 'tb', k: 'err', t: 'OFFSET 2', n: 1 }],
    },
    {
      name: 'OFFSET sâu',
      tag: 'Lỗi hay gặp',
      head: 'OFFSET 100000 vẫn phải đọc và vứt đi 100 nghìn dòng',
      say: 'OFFSET còn có vấn đề về tốc độ. OFFSET một trăm nghìn LIMIT hai mươi không nhảy thẳng tới dòng một trăm nghìn. Database đọc một trăm nghìn lẻ hai mươi dòng theo thứ tự, vứt đi phần đầu, trả hai mươi dòng cuối. Trang càng sâu càng chậm, và bot thu thập dữ liệu rất thích lật tới trang cuối. Đếm tổng số trang bằng COUNT trên bảng lớn cũng tốn không kém.',
      set: { tb: { st: 'bad', b: 'đọc 100 020 dòng', rows: T.plain }, ap: { st: 'warn', b: 'trang 5000: 2,4 s' }, p1: { st: undefined, items: [] }, p2: { st: 'warn', items: P('...', '...') } },
      go: [{ a: 'ap', b: 'tb', k: 'err', t: 'OFFSET 100000', n: 1 }],
    },
    {
      name: 'Phân trang bằng con trỏ',
      tag: 'Cách sửa',
      head: 'Lấy các dòng đứng sau dòng cuối cùng đã thấy',
      say: 'Thay vì bỏ qua N dòng, hãy nhớ dòng cuối cùng của trang trước, rồi hỏi các dòng đứng sau nó: WHERE created at cộng id nhỏ hơn cặp giá trị của dòng cuối. Có index trên hai cột này, database nhảy thẳng tới đúng chỗ, trang một và trang năm nghìn nhanh như nhau. Có dòng mới chen vào phía trước cũng không ảnh hưởng, vì ta không đếm vị trí nữa. Cách này gọi là keyset hay cursor pagination.',
      set: { tb: { st: 'ok', b: '(created, id) < (10:00, 102)', rows: T.key }, ap: { st: 'ok', b: 'gửi cursor' }, p1: { st: 'ok', items: P(ok('Giay'), ok('Mu')) }, p2: { st: 'ok', items: P(ok('Ao'), ok('Tui')) } },
      go: [
        { a: 'ap', b: 'tb', k: 'read', t: 'sau (10:00, 102)', n: 1 },
        { a: 'tb', b: 'p2', k: 'res', t: '101, 104', d: 600 },
      ],
    },
    {
      name: 'Con trỏ mờ',
      tag: 'Cơ chế',
      head: 'Gói giá trị của dòng cuối thành một chuỗi, client chỉ việc gửi lại',
      say: 'API trả về danh sách kèm một chuỗi next cursor, là giá trị created at và id của dòng cuối, mã hoá base64 hoặc ký để client không tự sửa. Client không cần hiểu nó, chỉ gửi lại khi tải trang tiếp. Server giải mã và dựng điều kiện WHERE. Đổi lại, client không nhảy thẳng tới trang bốn mươi hai được, chỉ có trang tiếp theo, rất hợp với cuộn vô hạn và với API cho đối tác đồng bộ dữ liệu.',
      set: { ap: { st: 'info', b: 'next_cursor=eyJ0Ijo...' }, tb: { st: 'info', b: undefined } },
      go: [{ a: 'ap', b: 'tb', k: 'req', t: 'cursor', n: 1 }],
    },
    {
      name: 'Sắp theo cột có thể đổi',
      tag: 'Lỗi hay gặp',
      head: 'Sắp theo giá hay lượt bán: giá trị đổi giữa hai lần tải',
      say: 'Sắp theo created at thì giá trị không đổi. Sắp theo giá, theo lượt bán, theo điểm thì khác: một sản phẩm giảm giá giữa hai lần tải sẽ nhảy sang vị trí khác, có thể hiện lại hoặc biến mất. Con trỏ vẫn đúng với ý nghĩa đứng sau dòng cuối theo giá trị hiện tại, nhưng không thể có ảnh chụp cố định. Nếu bắt buộc cần ảnh chụp, như xuất báo cáo, hãy đọc trong một giao dịch REPEATABLE READ, hoặc dùng point in time của Elasticsearch.',
      set: { tb: { st: 'warn', b: 'Mũ giảm giá', cols: ['id', 'gia', 'ten'] }, ap: { st: 'warn', b: 'sắp theo giá' }, p2: { st: 'warn', items: P('Ao', dup('Mu')) } },
      go: [{ a: 'ap', b: 'tb', k: 'err', t: 'ORDER BY price', n: 1 }],
    },
    {
      name: 'Ở Elasticsearch và API ngoài',
      tag: 'Cơ chế',
      head: 'search_after kèm trường phân định; đừng sắp theo điểm mà không có id',
      say: 'Cùng ý đó trên Elasticsearch: dùng search after với mảng giá trị sắp xếp của kết quả cuối, và luôn thêm một trường duy nhất vào sort. Nhiều kết quả có cùng điểm liên quan, sắp theo điểm không thôi là gặp lại đúng lỗi lặp và thiếu. Khi tự viết API cho đối tác, trả con trỏ thay vì số trang, và ghi rõ trong tài liệu rằng thứ tự là ổn định.',
      set: { tb: { st: 'ok', b: 'sort: _score, id', cols: ['id', 'created', 'ten'], rows: T.key }, ap: { st: 'ok', b: 'search_after' }, p2: { st: 'ok', items: P(ok('Ao'), ok('Tui')) } },
      go: [{ a: 'ap', b: 'tb', k: 'read', t: 'search_after', n: 1 }],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Tìm ORDER BY thiếu cột duy nhất, và OFFSET lớn trong slow log',
      say: 'Soát mã nguồn: mọi truy vấn có LIMIT phải có ORDER BY, và ORDER BY phải kết thúc bằng một cột duy nhất. Trong slow log, tìm các câu có OFFSET lớn, thường là bot. Viết một test tự động: tạo nhiều dòng có cùng giá trị sắp xếp, tải lần lượt hết các trang, kiểm tra mỗi id xuất hiện đúng một lần. Test này bắt được lỗi ngay, trước khi người dùng thấy.',
      set: { tb: { st: 'info', b: 'ORDER BY ... id?' }, ap: { st: 'info', b: 'test: mỗi id 1 lần' }, p1: { st: 'info' }, p2: { st: 'info' } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Thứ tự duy nhất, không đếm vị trí',
      say: 'Tóm lại. ORDER BY phải tạo ra thứ tự duy nhất, thêm khoá chính ở cuối. OFFSET đếm vị trí nên lặp hoặc thiếu khi dữ liệu thay đổi, và chậm dần khi trang sâu. Phân trang bằng con trỏ hỏi các dòng đứng sau dòng cuối đã thấy, có index đúng thứ tự thì nhanh ở mọi trang. Sắp theo cột hay thay đổi thì chấp nhận không có ảnh chụp, hoặc dùng snapshot khi thật cần.',
      set: { tb: { st: 'ok', b: undefined, rows: T.key }, ap: { st: 'ok', b: undefined }, p1: { st: 'ok', items: P(ok('Giay'), ok('Mu')) }, p2: { st: 'ok', items: P(ok('Ao'), ok('Tui')) } },
    },
  ],

  keys: [
    'Các dòng bằng nhau ở cột ORDER BY có thể ra theo bất kỳ thứ tự nào, khác nhau giữa các lần chạy.',
    'Luôn kết thúc ORDER BY bằng một cột duy nhất (thường là id), và có index theo đúng thứ tự đó.',
    'OFFSET đếm vị trí: lặp hoặc thiếu khi có dòng thêm hay xoá, và chậm dần khi trang sâu.',
    'Keyset/cursor: WHERE (created_at, id) < (giá trị dòng cuối); trả con trỏ mờ cho client.',
    'Elasticsearch: search_after với trường phân định duy nhất; cần ảnh chụp cố định thì dùng snapshot hoặc point in time.',
  ],
  code: `-- Index đúng thứ tự phân trang
CREATE INDEX idx_products_created ON products (created_at DESC, id DESC);

-- Trang đầu
SELECT id, created_at, name FROM products
ORDER BY created_at DESC, id DESC
LIMIT 20;

-- Trang tiếp: các dòng đứng sau dòng cuối đã thấy
SELECT id, created_at, name FROM products
WHERE (created_at, id) < (:last_created_at, :last_id)
ORDER BY created_at DESC, id DESC
LIMIT 20;`,
  quiz: [
    {
      q: 'ORDER BY created_at DESC LIMIT 20 OFFSET 20, có nhiều dòng cùng created_at. Rủi ro gì?',
      a: ['Database báo lỗi ngay vì giá trị cột sắp xếp trùng nhau', 'Một dòng có thể hiện ở hai trang, dòng khác bị thiếu', 'Kết quả luôn đúng nhưng chậm hơn một chút ở trang sau'],
      k: 1,
      why: 'Thứ tự giữa các dòng bằng nhau không được hứa.',
    },
    {
      q: 'Cách đơn giản nhất để thứ tự trở thành duy nhất?',
      a: ['Thêm khoá chính vào cuối ORDER BY', 'Bỏ ORDER BY để database tự giữ thứ tự chèn', 'Tăng LIMIT lên để mỗi trang có nhiều dòng hơn'],
      k: 0,
      why: 'Không còn hai dòng nào bằng nhau hoàn toàn.',
    },
    {
      q: 'Truy vấn có LIMIT mà không có ORDER BY thì thứ tự thế nào?',
      a: ['Luôn theo thứ tự khoá chính tăng dần', 'Luôn theo thứ tự các dòng được chèn vào bảng', 'Không có thứ tự nào được hứa'],
      k: 2,
      why: 'Có thể đổi theo kế hoạch thực thi hoặc vị trí dữ liệu.',
    },
    {
      q: 'Có sản phẩm mới chèn vào giữa lúc tải trang 1 và trang 2 với OFFSET. Hậu quả?',
      a: ['Trang 2 bỏ qua sản phẩm mới, mọi thứ khác giữ nguyên', 'Database khoá bảng cho tới khi người dùng tải xong', 'Dòng cuối trang 1 xuất hiện lại ở đầu trang 2'],
      k: 2,
      why: 'OFFSET đếm vị trí, mọi dòng bị đẩy xuống một bậc.',
    },
    {
      q: 'Vì sao OFFSET 100000 LIMIT 20 chậm?',
      a: ['Database phải đọc rồi vứt đi 100 nghìn dòng', 'Database phải đếm tổng số dòng của bảng trước', 'Database phải tạo bảng tạm cho mỗi trang'],
      k: 0,
      why: 'Không nhảy thẳng tới vị trí được.',
    },
    {
      q: 'Keyset pagination lấy trang tiếp như thế nào?',
      a: ['Tính OFFSET bằng số trang nhân với kích thước trang', 'Lấy các dòng đứng sau giá trị của dòng cuối đã thấy', 'Đọc toàn bộ bảng rồi cắt ở phía ứng dụng'],
      k: 1,
      why: 'WHERE (created_at, id) < (giá trị dòng cuối).',
    },
    {
      q: 'Điều kiện để keyset nhanh ở mọi trang?',
      a: ['Bảng phải có ít hơn một triệu dòng', 'Phải bật cache truy vấn của database', 'Có index theo đúng các cột sắp xếp'],
      k: 2,
      why: 'Database nhảy thẳng tới vị trí trong index.',
    },
    {
      q: 'Nhược điểm của phân trang bằng con trỏ?',
      a: ['Không nhảy thẳng tới một số trang bất kỳ', 'Chậm hơn OFFSET rất nhiều ở những trang đầu tiên', 'Không dùng được với bảng đã có sẵn khoá chính'],
      k: 0,
      why: 'Chỉ có trang tiếp theo, hợp với cuộn vô hạn.',
    },
    {
      q: 'Vì sao nên mã hoá con trỏ thay vì để client gửi created_at và id rõ ràng?',
      a: ['Để con trỏ ngắn hơn và tiết kiệm băng thông mạng di động', 'Để client không phụ thuộc hay tự sửa cấu trúc bên trong', 'Để database đọc nhanh hơn khi nhận chuỗi base64 đã mã hoá'],
      k: 1,
      why: 'Server được đổi cách sắp xếp mà không phá client.',
    },
    {
      q: 'Sắp theo giá, một sản phẩm giảm giá giữa hai lần tải. Điều gì có thể xảy ra?',
      a: ['Database từ chối truy vấn trang sau vì giá đã bị đổi', 'Sản phẩm luôn giữ vị trí cũ cho tới hết phiên xem trang', 'Sản phẩm nhảy vị trí, có thể hiện lại hoặc biến mất'],
      k: 2,
      why: 'Cần ảnh chụp cố định thì dùng snapshot.',
    },
    {
      q: 'Trên Elasticsearch, phân trang sâu ổn định dùng gì?',
      a: ['search_after kèm một trường duy nhất trong sort', 'from và size với size thật lớn để lấy một lần', 'Sắp chỉ theo _score để giữ nguyên thứ tự độ liên quan'],
      k: 0,
      why: 'Nhiều kết quả có cùng điểm, cần trường phân định.',
    },
    {
      q: 'Test tự động nào bắt được lỗi phân trang lặp và thiếu?',
      a: ['Đo thời gian tải của trang đầu tiên và trang cuối cùng', 'Tạo nhiều dòng trùng giá trị, duyệt hết trang, đếm từng id', 'Kiểm số dòng trả về của mỗi trang luôn đúng bằng page size đã đặt'],
      k: 1,
      why: 'Lỗi chỉ lộ ra khi có giá trị sắp xếp trùng nhau.',
    },
  ],

  practice: {
    why: 'Mọi danh sách có cuộn vô hạn, mọi API trả danh sách cho đối tác, mọi job đọc dữ liệu theo trang đều có thể gặp lỗi này. Với API đồng bộ cho đối tác, một dòng bị bỏ qua là một đơn hàng không bao giờ được xử lý.',
    scene: 'API /orders cho đối tác vận chuyển lấy đơn mới theo trang, sắp theo updated_at, 500 đơn mỗi trang. Đối tác báo thỉnh thoảng thiếu đơn, chủ yếu vào giờ cao điểm khi nhiều đơn được cập nhật cùng một giây.',
    how: [
      'Đổi thứ tự thành ORDER BY updated_at, id và tạo index (updated_at, id).',
      'Bỏ page và offset; trả next_cursor mã hoá cặp (updated_at, id) của dòng cuối.',
      'Ghi rõ trong tài liệu: đơn được cập nhật lại sẽ xuất hiện lại ở lần đọc sau, đối tác xử lý theo id.',
      'Thêm test tạo 2000 đơn cùng updated_at, đọc hết các trang, kiểm mỗi id đúng một lần.',
    ],
    code: `public Page<Order> next(String cursor, int size) {
  Cursor c = cursor == null ? Cursor.START : Cursor.decode(cursor);   // base64 + chữ ký
  List<Order> rows = jdbc.query("""
      SELECT * FROM orders
      WHERE (updated_at, id) > (?, ?)
      ORDER BY updated_at, id
      LIMIT ?
      """, mapper, c.updatedAt(), c.id(), size);
  String nextCursor = rows.isEmpty() ? cursor : Cursor.of(rows.get(rows.size() - 1)).encode();
  return new Page<>(rows, nextCursor);
}`,
    mistakes: [
      'ORDER BY một cột không duy nhất như created_at hoặc updated_at.',
      'Dùng OFFSET cho API đồng bộ hoặc job đọc dữ liệu đang thay đổi.',
      'Không có index theo đúng thứ tự sắp xếp, nên mỗi trang phải sắp lại cả bảng.',
    ],
  },
};
