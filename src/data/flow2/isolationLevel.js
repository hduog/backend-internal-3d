// Isolation level: các hiện tượng đọc, MVCC snapshot, write skew và SERIALIZABLE.
// Viết lại từ kiến thức chung và tài liệu MySQL, PostgreSQL, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const LV = [
  { c: ['RU', 'co', 'co', 'co'] },
  { c: ['RC', 'khong', 'co', 'co'] },
  { c: ['RR', 'khong', 'khong', 'it'] },
  { c: ['SER', 'khong', 'khong', 'khong'] },
];

export const isolationLevel = {
  id: 'isolation-level',
  kind: 'flow',
  m: 'lock',
  map: [-5, -4.8, 1],
  title: 'Isolation level và write skew',
  sub: 'Hai bác sĩ cùng xin nghỉ, cả hai đều được duyệt, ca trực trống người. Không lỗi, không deadlock. Mức cô lập, MVCC snapshot và vì sao REPEATABLE READ vẫn chưa đủ.',
  min: 10,
  legend: ['read', 'req', 'err', 'res'],
  legendNames: { read: 'Đọc', req: 'Ghi', err: 'Sai hoặc huỷ', res: 'Thành công' },

  groups: [],

  nodes: [
    { id: 'ta', icon: 'box', g: 'code', tint: '#2f6fd0', x: 140, y: 160, w: 210, h: 56, t: 'Giao dịch An', s: 'xin nghỉ ca tối' },
    { id: 'tb', icon: 'box', g: 'code', tint: '#d98a12', x: 140, y: 390, w: 210, h: 56, t: 'Giao dịch Bình', s: 'cũng xin nghỉ' },
    { id: 'db', icon: 'table', x: 480, y: 270, cw: 80, cols: ['bac si', 'truc'], rows: [{ c: ['An', 'co'] }, { c: ['Binh', 'co'] }], t: 'Ca trực tối nay' },
    { id: 'lv', icon: 'table', x: 800, y: 380, cw: 62, cols: ['muc', 'dirty', 'lap', 'phantom'], rows: LV, t: 'Còn xảy ra', o: 0 },
    { id: 'rule', icon: 'box', g: 'shield', tint: '#1f9d63', x: 800, y: 160, w: 210, h: 56, t: 'Quy tắc', s: 'ít nhất 1 người trực' },
  ],

  links: [
    { id: 'La', a: 'ta', b: 'db', k: 'read' },
    { id: 'Lb', a: 'tb', b: 'db', k: 'read' },
  ],

  steps: [
    {
      name: 'Ca trực trống người',
      tag: 'Vấn đề',
      head: 'Mỗi người đều kiểm tra đúng luật, vậy mà không còn ai trực',
      say: 'Bệnh viện có quy tắc: tối nay luôn phải có ít nhất một bác sĩ trực. Code xin nghỉ rất cẩn thận: đếm số người đang trực, nếu lớn hơn một thì cho nghỉ. An và Bình cùng bấm xin nghỉ gần như cùng lúc. Mỗi giao dịch đếm được hai người, cả hai được duyệt. Ca tối không còn ai. Không có lỗi, không deadlock, database chạy đúng mức cô lập mặc định.',
      set: { ta: { st: 'ok', b: 'đã duyệt' }, tb: { st: 'ok', b: 'đã duyệt' }, db: { st: 'bad', b: '0 người trực', rows: [{ c: ['An', 'nghi'], tone: 'bad' }, { c: ['Binh', 'nghi'], tone: 'bad' }] }, rule: { st: 'bad', b: 'bị phá' } },
      go: [
        { a: 'ta', b: 'db', k: 'read', t: 'đếm: 2', n: 1 },
        { a: 'tb', b: 'db', k: 'read', t: 'đếm: 2', n: 2, d: 200 },
      ],
    },
    {
      name: 'Tấm ảnh chụp',
      tag: 'Ví von',
      head: 'Mỗi giao dịch nhìn một tấm ảnh, ảnh đúng nhưng cũ',
      say: 'Hình dung mỗi giao dịch được phát một tấm ảnh chụp bảng phân công lúc nó bắt đầu. Ảnh không sai, chỉ là không biết người khác đang sửa gì. An nhìn ảnh thấy Bình còn trực, Bình nhìn ảnh thấy An còn trực. Cả hai quyết định đúng theo ảnh của mình, và cùng sai theo thực tế.',
      set: { ta: { st: undefined, b: 'ảnh lúc 9:00' }, tb: { st: undefined, b: 'ảnh lúc 9:00' }, db: { st: undefined, b: undefined, rows: [{ c: ['An', 'co'] }, { c: ['Binh', 'co'] }] }, rule: { st: undefined, b: undefined } },
    },
    {
      name: 'Các hiện tượng đọc',
      tag: 'Cơ chế',
      head: 'Bốn mức cô lập, mỗi mức chặn thêm một hiện tượng',
      say: 'Chuẩn SQL định nghĩa bốn mức. Read uncommitted cho đọc cả dữ liệu chưa commit, gọi là dirty read. Read committed chỉ đọc dữ liệu đã commit, nhưng đọc lại một dòng có thể ra giá trị khác. Repeatable read đảm bảo đọc lại một dòng vẫn ra giá trị cũ. Serializable đảm bảo kết quả giống như các giao dịch chạy lần lượt từng cái. MySQL mặc định repeatable read, PostgreSQL mặc định read committed.',
      set: merge(show('lv'), { lv: { st: 'info' }, ta: { b: undefined }, tb: { b: undefined } }),
    },
    {
      name: 'MVCC snapshot',
      tag: 'Cơ chế',
      head: 'Đọc từ snapshot nên không chặn ghi',
      say: 'Cả MySQL InnoDB và PostgreSQL đều dùng MVCC: mỗi dòng có nhiều phiên bản, câu đọc thường chọn phiên bản hợp với snapshot của nó, không cần khoá. Khác nhau ở chỗ lấy snapshot lúc nào. Read committed lấy snapshot mới cho từng câu lệnh. Repeatable read lấy snapshot ở câu đọc đầu tiên và giữ suốt giao dịch. Đó chính là tấm ảnh chụp.',
      set: { lv: { st: undefined, rows: [LV[0], { ...LV[1], tone: 'warn' }, { ...LV[2], tone: 'info' }, LV[3]] }, ta: { st: 'info', b: 'snapshot mỗi câu', s: 'READ COMMITTED' }, tb: { st: 'info', b: 'snapshot cả giao dịch', s: 'REPEATABLE READ' } },
      go: [
        { a: 'ta', b: 'db', k: 'read', t: 'câu 1', n: 1 },
        { a: 'tb', b: 'db', k: 'read', t: 'câu 1', n: 2, d: 300 },
      ],
    },
    {
      name: 'Đọc lại ra số khác',
      tag: 'Lỗi hay gặp',
      head: 'READ COMMITTED: báo cáo đọc hai lần, hai con số',
      say: 'Ở read committed, một báo cáo tính tổng doanh thu, rồi tính chi tiết theo ngày. Giữa hai câu, một đơn mới được commit. Tổng và chi tiết không khớp nhau. Đây là non repeatable read và phantom. Báo cáo cần nhất quán thì chạy trong giao dịch repeatable read, hoặc tính mọi thứ trong một câu lệnh.',
      set: { ta: { st: 'bad', b: 'tổng khác chi tiết', s: 'báo cáo, READ COMMITTED', t: 'Báo cáo' }, tb: { st: 'info', b: 'thêm 1 đơn', s: 'commit giữa chừng', t: 'Đơn mới' }, lv: { rows: [LV[0], { ...LV[1], tone: 'bad' }, LV[2], LV[3]] } },
      go: [
        { a: 'ta', b: 'db', k: 'read', t: 'tổng', n: 1 },
        { a: 'tb', b: 'db', k: 'req', t: 'INSERT', n: 2, d: 400 },
        { a: 'ta', b: 'db', k: 'err', t: 'chi tiết', n: 3, d: 800 },
      ],
    },
    {
      name: 'SELECT và UPDATE thấy khác nhau',
      tag: 'Lỗi hay gặp',
      head: 'MySQL REPEATABLE READ: UPDATE đọc bản mới nhất',
      say: 'Một bẫy riêng của MySQL. Ở repeatable read, câu SELECT thường đọc từ snapshot. Nhưng UPDATE, DELETE và SELECT FOR UPDATE thì đọc bản mới nhất đã commit, gọi là current read. Nên có lúc SELECT đếm ra không dòng, ngay sau đó UPDATE với cùng điều kiện lại sửa ba dòng do người khác vừa thêm. Đừng lấy kết quả SELECT thường để đoán UPDATE sẽ chạm những gì.',
      set: { ta: { st: 'warn', b: 'SELECT: 0 dòng', s: 'MySQL, REPEATABLE READ', t: 'Giao dịch An' }, tb: { st: undefined, b: undefined, s: 'thêm 3 dòng, commit', t: 'Giao dịch Bình' }, db: { st: 'warn', b: 'UPDATE sửa 3 dòng' }, lv: { rows: LV } },
      go: [
        { a: 'ta', b: 'db', k: 'read', t: 'SELECT', n: 1 },
        { a: 'tb', b: 'db', k: 'req', t: 'INSERT x3', n: 2, d: 300 },
        { a: 'ta', b: 'db', k: 'err', t: 'UPDATE', n: 3, d: 700 },
      ],
    },
    {
      name: 'Write skew',
      tag: 'Cơ chế',
      head: 'Đọc cùng một tập, ghi vào hai dòng khác nhau',
      say: 'Quay lại ca trực. Đây là write skew. Hai giao dịch cùng đọc một tập dòng, rồi mỗi bên sửa một dòng khác nhau: An sửa dòng của An, Bình sửa dòng của Bình. Không ai ghi đè lên ai, nên repeatable read không thấy xung đột nào. Mỗi giao dịch đúng một mình, gộp lại thì phá quy tắc. Snapshot isolation, tức repeatable read của PostgreSQL, cũng không chặn được trường hợp này.',
      set: merge(hide('lv'), { ta: { st: 'warn', b: 'sửa dòng An', s: 'xin nghỉ ca tối' }, tb: { st: 'warn', b: 'sửa dòng Bình', s: 'cũng xin nghỉ' }, db: { st: 'bad', b: '0 người trực', rows: [{ c: ['An', 'nghi'], tone: 'warn' }, { c: ['Binh', 'nghi'], tone: 'warn' }] }, rule: { st: 'bad', b: 'bị phá' } }),
      go: [
        { a: 'ta', b: 'db', k: 'read', t: 'đếm: 2', n: 1 },
        { a: 'tb', b: 'db', k: 'read', t: 'đếm: 2', n: 2, d: 200 },
        { a: 'ta', b: 'db', k: 'req', t: 'An nghỉ', n: 3, d: 600 },
        { a: 'tb', b: 'db', k: 'req', t: 'Bình nghỉ', n: 4, d: 800 },
      ],
    },
    {
      name: 'Khoá đúng tập đã đọc',
      tag: 'Cách sửa',
      head: 'SELECT ... FOR UPDATE các dòng mà quyết định dựa vào',
      say: 'Cách sửa thứ nhất: khoá chính những dòng mà quyết định dựa vào. Đếm người trực bằng SELECT FOR UPDATE trên các dòng ca tối. Bình phải chờ An commit, rồi đếm lại thấy chỉ còn một người, bị từ chối. Hoặc dồn quy tắc vào một dòng duy nhất, ví dụ bảng ca có cột số người trực, rồi UPDATE có điều kiện số người lớn hơn một. Khi xung đột rơi vào cùng một dòng, database tự xử lý được.',
      set: { ta: { st: 'ok', b: 'được nghỉ', s: 'FOR UPDATE' }, tb: { st: 'warn', b: 'chờ, rồi bị từ chối', s: 'FOR UPDATE' }, db: { st: 'ok', b: '1 người trực', rows: [{ c: ['An', 'nghi'] }, { c: ['Binh', 'co'], tone: 'ok' }] }, rule: { st: 'ok', b: 'giữ được' } },
      go: [
        { a: 'ta', b: 'db', k: 'read', t: 'FOR UPDATE', n: 1 },
        { a: 'tb', b: 'db', k: 'err', t: 'chờ', n: 2, d: 300 },
        { a: 'db', b: 'tb', k: 'res', t: 'còn 1, từ chối', d: 900 },
      ],
    },
    {
      name: 'SERIALIZABLE',
      tag: 'Cách sửa',
      head: 'PostgreSQL SERIALIZABLE: một bên bị huỷ, phải chạy lại',
      say: 'Cách thứ hai: chạy ở serializable. PostgreSQL dùng serializable snapshot isolation: vẫn không khoá khi đọc, nhưng theo dõi các phụ thuộc đọc ghi. Khi phát hiện kiểu write skew, nó huỷ một giao dịch với lỗi bốn không không không một, could not serialize. Ứng dụng bắt buộc phải chạy lại giao dịch đó. Còn serializable của MySQL biến mọi SELECT thường thành khoá chia sẻ, đúng nhưng chờ và deadlock nhiều hơn hẳn.',
      set: { ta: { st: 'ok', b: 'commit', s: 'SERIALIZABLE' }, tb: { st: 'bad', b: 'lỗi 40001, chạy lại', s: 'SERIALIZABLE' }, db: { st: 'ok', b: undefined, rows: [{ c: ['An', 'nghi'] }, { c: ['Binh', 'co'], tone: 'ok' }] }, rule: { st: 'ok', b: 'giữ được' } },
      go: [
        { a: 'ta', b: 'db', k: 'req', t: 'commit', n: 1 },
        { a: 'db', b: 'tb', k: 'err', t: '40001', n: 2, d: 500 },
      ],
    },
    {
      name: 'Đổi mức mà không biết',
      tag: 'Lỗi hay gặp',
      head: 'Chuyển từ MySQL sang PostgreSQL là đổi luôn mức mặc định',
      say: 'Mức cô lập hay bị đổi mà không ai để ý. Chuyển từ MySQL sang PostgreSQL là đổi mặc định từ repeatable read xuống read committed. Pool kết nối, ORM, hay annotation Transactional có thể tự đặt mức riêng. Và có đội hạ cả MySQL xuống read committed để bớt deadlock, đúng như bài deadlock một dòng gợi ý, mà quên kiểm tra những chỗ đang dựa vào snapshot.',
      set: { ta: { st: 'warn', b: 'MySQL: RR', s: 'mặc định cũ' }, tb: { st: 'warn', b: 'PostgreSQL: RC', s: 'mặc định mới' }, db: { st: undefined, b: undefined, rows: [{ c: ['An', 'co'] }, { c: ['Binh', 'co'] }] }, rule: { st: undefined, b: undefined } },
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Biết mình đang chạy mức nào, và đối soát bất biến',
      say: 'Bước đầu tiên là biết chắc mức đang chạy: SELECT arroba arroba transaction isolation ở MySQL, SHOW transaction isolation ở PostgreSQL, đọc ngay trong ứng dụng chứ không đoán. Rồi tìm các chỗ có mẫu đọc, quyết định, ghi trên một tập dòng: giới hạn tồn kho, hạn mức, lịch trực, phòng đặt trùng giờ. Viết test chạy hai giao dịch song song cho các chỗ đó, và có job đối soát quy tắc hằng ngày.',
      set: merge(show('lv'), { lv: { rows: LV, st: undefined }, ta: { st: 'info', b: 'transaction_isolation' }, tb: { st: 'info', b: 'test song song' }, rule: { st: 'warn', b: 'đối soát hằng ngày' } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Snapshot chống đọc lệch, không chống write skew',
      say: 'Tóm lại. Mức cô lập quyết định giao dịch nhìn thấy gì. MVCC cho mỗi giao dịch một snapshot, read committed lấy mới từng câu, repeatable read giữ cả giao dịch. Nhưng snapshot không chặn write skew, khi hai bên cùng đọc một tập rồi ghi hai dòng khác nhau. Gặp mẫu đó thì khoá đúng tập đã đọc, dồn quy tắc vào một dòng, hoặc dùng serializable và luôn sẵn sàng chạy lại.',
      set: merge(hide('lv'), { ta: { st: 'ok', b: undefined, s: 'xin nghỉ ca tối' }, tb: { st: 'ok', b: undefined, s: 'cũng xin nghỉ' }, db: { st: 'ok', rows: [{ c: ['An', 'nghi'] }, { c: ['Binh', 'co'], tone: 'ok' }] }, rule: { st: 'ok', b: undefined } }),
    },
  ],

  keys: [
    'READ COMMITTED lấy snapshot mới cho từng câu; REPEATABLE READ giữ snapshot cả giao dịch. MySQL mặc định RR, PostgreSQL mặc định RC.',
    'MySQL RR: SELECT thường đọc snapshot, còn UPDATE/DELETE/FOR UPDATE đọc bản mới nhất (current read).',
    'Write skew: hai giao dịch đọc cùng tập dòng rồi ghi hai dòng khác nhau; snapshot isolation không chặn được.',
    'Sửa bằng FOR UPDATE trên tập đã đọc, dồn quy tắc vào một dòng, hoặc SERIALIZABLE kèm chạy lại khi gặp 40001.',
    'Luôn đọc mức cô lập thực tế từ kết nối, và kiểm thử song song những chỗ đọc, quyết định, ghi.',
  ],
  code: `-- Xem mức đang chạy
SELECT @@transaction_isolation;        -- MySQL
SHOW transaction_isolation;            -- PostgreSQL

-- Write skew: cách sai
BEGIN;
SELECT count(*) FROM shifts WHERE day = '2026-12-17' AND on_call;   -- 2
UPDATE shifts SET on_call = false WHERE doctor = 'An' AND day = '2026-12-17';
COMMIT;

-- Cách 1: khoá đúng tập đã đọc
SELECT id FROM shifts WHERE day = '2026-12-17' AND on_call FOR UPDATE;

-- Cách 2: dồn quy tắc vào một dòng
UPDATE shift_days SET on_call_count = on_call_count - 1
WHERE day = '2026-12-17' AND on_call_count > 1;     -- 0 dòng: từ chối

-- Cách 3: PostgreSQL SERIALIZABLE, chạy lại khi 40001
BEGIN ISOLATION LEVEL SERIALIZABLE;`,
  quiz: [
    {
      q: 'Mức cô lập mặc định của MySQL InnoDB và PostgreSQL là gì?',
      a: ['Cả hai đều là SERIALIZABLE để an toàn nhất', 'MySQL REPEATABLE READ, PostgreSQL READ COMMITTED', 'MySQL READ COMMITTED, PostgreSQL REPEATABLE READ'],
      k: 1,
      why: 'Chuyển giữa hai hệ là đổi luôn mức mặc định, dễ làm thay đổi hành vi mà không ai biết.',
    },
    {
      q: 'Ở READ COMMITTED, snapshot được lấy khi nào?',
      a: ['Cho từng câu lệnh', 'Một lần ở câu đọc đầu tiên của giao dịch', 'Một lần lúc mở kết nối tới database'],
      k: 0,
      why: 'Vì vậy hai câu đọc trong cùng giao dịch có thể thấy dữ liệu khác nhau.',
    },
    {
      q: 'Write skew là gì?',
      a: ['Hai giao dịch cùng ghi đè lên một dòng, mất một lần ghi', 'Đọc phải dữ liệu chưa commit của giao dịch khác', 'Hai bên đọc cùng tập, ghi hai dòng khác nhau'],
      k: 2,
      why: 'Không ai ghi đè ai nên snapshot isolation không thấy xung đột, nhưng quy tắc chung bị phá.',
    },
    {
      q: 'REPEATABLE READ của PostgreSQL có chặn được write skew không?',
      a: ['Không, nó là snapshot isolation', 'Có, vì nó khoá mọi dòng đã đọc tới cuối giao dịch', 'Có, nhưng chỉ khi bảng có khoá ngoại tới bảng khác'],
      k: 0,
      why: 'Cần SERIALIZABLE, hoặc tự khoá tập dòng đã đọc.',
    },
    {
      q: 'Trong MySQL REPEATABLE READ, SELECT đếm 0 dòng nhưng UPDATE cùng điều kiện sửa 3 dòng. Vì sao?',
      a: ['Vì MySQL đếm sai khi bảng có nhiều index phụ', 'Vì UPDATE đọc bản mới nhất, không đọc snapshot', 'Vì UPDATE luôn bỏ qua điều kiện WHERE khi có khoá'],
      k: 1,
      why: 'Câu ghi dùng current read; câu SELECT thường dùng snapshot của giao dịch.',
    },
    {
      q: 'Giao dịch SERIALIZABLE trong PostgreSQL nhận lỗi 40001. Ứng dụng nên làm gì?',
      a: ['Bỏ qua lỗi vì dữ liệu đã được lưu một phần', 'Hạ mức xuống READ COMMITTED cho giao dịch đó', 'Chạy lại cả giao dịch'],
      k: 2,
      why: 'Lỗi này là cơ chế bình thường của SERIALIZABLE; chạy lại thường sẽ thành công.',
    },
    {
      q: 'Cách nào sửa bài toán ca trực mà vẫn ở mức mặc định?',
      a: ['Thêm sleep ngẫu nhiên trước khi commit giao dịch', 'Chạy câu đếm hai lần liên tiếp trong cùng giao dịch cho chắc', 'SELECT ... FOR UPDATE các dòng ca trực trước khi đếm'],
      k: 2,
      why: 'Giao dịch thứ hai phải chờ, rồi đếm lại thấy chỉ còn một người.',
    },
    {
      q: 'SERIALIZABLE của MySQL khác PostgreSQL ở điểm nào?',
      a: ['MySQL biến SELECT thường thành khoá chia sẻ', 'MySQL không hỗ trợ mức SERIALIZABLE', 'MySQL tự chạy lại giao dịch khi có xung đột'],
      k: 0,
      why: 'Kết quả đúng nhưng chờ khoá và deadlock nhiều hơn; PostgreSQL dùng SSI, không khoá khi đọc.',
    },
    {
      q: 'Báo cáo tính tổng rồi tính chi tiết, hai số không khớp. Cách sửa hợp lý?',
      a: ['Chạy báo cáo hai lần rồi lấy kết quả trung bình', 'Chạy cả báo cáo trong một giao dịch REPEATABLE READ', 'Tắt MVCC cho bảng đó trong suốt thời gian chạy báo cáo cuối ngày'],
      k: 1,
      why: 'Mọi câu đọc dùng chung một snapshot nên nhất quán với nhau.',
    },
    {
      q: 'Dồn quy tắc vào một dòng nghĩa là gì?',
      a: ['UPDATE có điều kiện trên một dòng đếm', 'Gộp tất cả các bảng liên quan lại thành một bảng', 'Chỉ cho phép một giao dịch chạy trong cả database'],
      k: 0,
      why: 'Xung đột rơi vào cùng một dòng nên database tự xếp hàng và kiểm tra.',
    },
    {
      q: 'MVCC giúp gì cho việc đọc?',
      a: ['Đọc luôn thấy dữ liệu mới nhất kể cả chưa commit', 'Đọc thường không cần khoá, không chặn ghi', 'Đọc được tự động lưu vào cache của database'],
      k: 1,
      why: 'Mỗi dòng có nhiều phiên bản; câu đọc chọn phiên bản hợp với snapshot.',
    },
    {
      q: 'Cách chắc chắn nhất để biết ứng dụng đang chạy mức cô lập nào?',
      a: ['Đọc tài liệu mặc định của database đang dùng', 'Xem file cấu hình trên máy của lập trình viên', 'Đọc transaction_isolation ngay từ kết nối'],
      k: 2,
      why: 'Pool, ORM hay annotation có thể đặt mức khác mặc định.',
    },
  ],

  practice: {
    why: 'Mẫu đọc, quyết định, ghi có mặt ở mọi nơi có quy tắc chung: hạn mức chi tiêu, số chỗ còn lại, lịch không trùng giờ, số dư không âm. Code đúng khi test một người, sai khi hai người cùng lúc, và không có lỗi nào báo ra.',
    scene: 'Ứng dụng đặt phòng họp: một phòng không được có hai cuộc họp chồng giờ. Code kiểm tra "có cuộc họp nào chồng giờ không", không có thì INSERT. Thỉnh thoảng hai người đặt cùng phòng cùng giờ thành công.',
    how: [
      'Liệt kê các quy tắc bất biến và chỗ code đọc, quyết định, ghi cho từng quy tắc.',
      'Ưu tiên ràng buộc trong database: PostgreSQL có exclusion constraint cho khoảng thời gian chồng nhau.',
      'Không có ràng buộc phù hợp thì khoá một dòng đại diện (dòng của phòng) bằng FOR UPDATE trước khi kiểm tra.',
      'Hoặc chạy giao dịch đó ở SERIALIZABLE và bọc bằng hàm chạy lại khi gặp 40001.',
    ],
    code: `-- PostgreSQL: database tự chặn đặt chồng giờ
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE bookings ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&);

-- Không có exclusion constraint: khoá dòng của phòng trước
BEGIN;
SELECT id FROM rooms WHERE id = 7 FOR UPDATE;
SELECT 1 FROM bookings WHERE room_id = 7
  AND starts_at < '2026-12-18 10:00' AND ends_at > '2026-12-18 09:00';
INSERT INTO bookings(room_id, starts_at, ends_at) VALUES (7, '2026-12-18 09:00', '2026-12-18 10:00');
COMMIT;`,
    mistakes: [
      'Tin rằng REPEATABLE READ là đủ an toàn cho mọi quy tắc nghiệp vụ.',
      'Bật SERIALIZABLE mà không viết code chạy lại khi gặp lỗi 40001.',
      'Chuyển từ MySQL sang PostgreSQL mà không rà lại các chỗ dựa vào snapshot của REPEATABLE READ.',
    ],
  },
};
