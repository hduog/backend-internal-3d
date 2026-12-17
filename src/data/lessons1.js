// Nhóm bài Cơ sở dữ liệu (5 bài)
const B = (id, p, d, c, t, o = 1) => ({ id, s: 'box', p, d, c, t, o });
const Y = (id, p, d, c, t, o = 1) => ({ id, s: 'cyl', p, d, c, t, o });

const PG = [1.8, 0.7, 1.6];

export const dbLessons = [
  {
    id: 'chon-kieu-id',
    m: 'db',
    title: 'Chọn kiểu ID',
    sub: 'Auto-increment, UUIDv4, Snowflake, ULID và UUIDv7 ảnh hưởng thế nào tới cách database ghi dữ liệu.',
    min: 8,
    map: [-6, -2.2, 1.2],
    ext: [16, 9],
    objs: [
      B('app', [0, 0, 3.4], [2.6, 0.9, 1.2], 'ink', 'Ứng dụng'),
      B('pg0', [-6, 0, 0], PG, 'paper', 'trang 1'),
      B('pg1', [-3.6, 0, 0], PG, 'paper', 'trang 2'),
      B('pg2', [-1.2, 0, 0], PG, 'paper', 'trang 3'),
      B('pg3', [1.2, 0, 0], PG, 'paper', 'trang 4'),
      B('pg4', [3.6, 0, 0], PG, 'paper', 'trang 5'),
      B('pg5', [6, 0, 0], PG, 'paper', 'trang 6', 0),
      B('split', [-3.6, 0, -2.1], [1.8, 0.35, 1.6], 'mag', 'trang tách ra', 0),
      B('k8', [-5, 0, -3.9], [1.6, 0.5, 0.6], 'teal', 'BIGINT: 8 byte', 0),
      B('k16', [-1.8, 0, -3.9], [3.2, 0.5, 0.6], 'red', 'UUID: 16 byte', 0),
      B('sf1', [-3.2, 0, -3.4], [4.1, 0.6, 0.8], 'blue', 'thời gian · 41 bit', 0),
      B('sf2', [0, 0, -3.4], [1.6, 0.6, 0.8], 'brown', 'workerID · 10 bit', 0),
      B('sf3', [2.15, 0, -3.4], [2, 0.6, 0.8], 'sand', 'số thứ tự · 12 bit', 0),
    ],
    steps: [
      { say: 'Bảng InnoDB lưu dữ liệu theo thứ tự khoá chính, trong các trang 16 KB nằm cạnh nhau. Đây là các trang lá của clustered index.' },
      {
        say: 'Với ID tự tăng, bản ghi mới luôn lớn hơn bản ghi trước, nên nó luôn được ghi vào trang cuối cùng bên phải.',
        set: { pg4: { c: 'teal', t: 'trang cuối · đang ghi' } },
        go: [['app', 'pg4', 'teal', 'id 1001'], ['app', 'pg4', 'teal', 'id 1002'], ['app', 'pg4', 'teal', 'id 1003']],
      },
      {
        say: 'Trang cuối luôn nằm sẵn trong bộ nhớ. Khi đầy, InnoDB chỉ việc mở thêm trang mới. Ghi tuần tự như vậy rất rẻ.',
        set: { pg4: { c: 'paper', t: 'trang 5 · đầy' }, pg5: { o: 1, c: 'teal', t: 'trang 6 · mới' } },
        go: [['app', 'pg5', 'teal', 'id 1004']],
        fx: 'ding',
      },
      {
        say: 'Đổi sang UUID phiên bản 4: giá trị hoàn toàn ngẫu nhiên. Bản ghi mới rơi vào bất kỳ trang nào, kể cả trang đã đầy.',
        set: { pg5: { c: 'paper', t: 'trang 6' }, pg0: { c: 'red' }, pg1: { c: 'red' }, pg3: { c: 'red' } },
        go: [['app', 'pg1', 'red', '9f2c…'], ['app', 'pg3', 'red', '1a7e…'], ['app', 'pg0', 'red', '04bd…']],
      },
      {
        say: 'Trang đầy thì phải tách đôi, gọi là page split. Một nửa dữ liệu chuyển sang trang mới, hai trang chỉ còn đầy khoảng một nửa. Trang cũ nào không còn trong bộ nhớ thì phải đọc lại từ đĩa.',
        set: { split: { o: 1 }, pg1: { d: [1.8, 0.35, 1.6], t: 'trang 2 · còn 50%' } },
        fx: 'thud',
      },
      {
        say: 'UUID còn dài 16 byte, gấp đôi BIGINT. Mọi secondary index đều chứa kèm khoá chính, nên index nào cũng phình to theo.',
        set: { k8: { o: 1 }, k16: { o: 1 }, pg0: { c: 'paper' }, pg1: { c: 'paper' }, pg3: { c: 'paper' } },
      },
      {
        say: 'Snowflake ghép ID từ ba phần: thời gian 41 bit, mã máy workerID 10 bit, và số thứ tự trong cùng mili giây 12 bit. ID tăng dần theo thời gian mà không phải hỏi database.',
        set: { k8: { o: 0 }, k16: { o: 0 }, sf1: { o: 1 }, sf2: { o: 1 }, sf3: { o: 1 } },
      },
      {
        say: 'Rủi ro của Snowflake: hai máy dùng trùng workerID, hoặc đồng hồ máy chạy lùi, sẽ sinh ra ID trùng nhau. Phải cấp workerID có quản lý và xử lý trường hợp lùi giờ.',
        set: { sf2: { c: 'red', t: 'workerID trùng?' } },
        fx: 'err',
      },
      {
        say: 'ULID và UUID phiên bản 7 đặt thời gian ở đầu, phần ngẫu nhiên ở sau. Sinh được ở bất kỳ đâu, mà vẫn gần như tăng dần, nên lại ghi về phía bên phải.',
        set: { sf1: { o: 0 }, sf2: { o: 0, c: 'brown', t: 'workerID · 10 bit' }, sf3: { o: 0 }, pg5: { c: 'teal', t: 'UUIDv7 · ghi về cuối' } },
        go: [['app', 'pg5', 'teal', '0193…a1'], ['app', 'pg5', 'teal', '0193…b7']],
      },
      {
        say: 'Tóm lại: một database đơn lẻ thì BIGINT tự tăng là đủ. Cần sinh ID ở nhiều nơi thì chọn UUID phiên bản 7 hoặc ULID. Tránh UUID phiên bản 4 làm khoá chính cho bảng ghi nhiều.',
        fx: 'ding',
      },
    ],
    keys: [
      'Khoá chính tăng dần thì bản ghi mới luôn vào trang cuối, ghi rất rẻ.',
      'UUIDv4 ngẫu nhiên gây page split, buffer pool phải giữ gần cả bảng, index phình vì khoá 16 byte.',
      'Snowflake cần quản lý workerID và đồng hồ hệ thống.',
      'UUIDv7 và ULID sinh phân tán mà vẫn gần như tăng dần.',
    ],
    code: `-- MySQL 8: lưu UUID gọn trong 16 byte
id BINARY(16) PRIMARY KEY   -- UUID_TO_BIN(uuid)

-- PostgreSQL 18 có sẵn hàm uuidv7()
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  ...
);`,
    quiz: [
      {
        q: 'Vì sao UUIDv4 làm khoá chính InnoDB khiến việc ghi chậm dần khi bảng lớn?',
        a: ['UUID không đánh index được', 'Giá trị ngẫu nhiên làm ghi rải khắp các trang, gây page split và đọc đĩa', 'MySQL không hỗ trợ kiểu UUID'],
        k: 1,
        why: 'Mỗi lần ghi chạm một trang ngẫu nhiên. Bảng lớn hơn RAM thì trang đó thường không có sẵn trong buffer pool.',
      },
      {
        q: 'Hai máy Snowflake trùng workerID cùng sinh ID trong một mili giây thì sao?',
        a: ['Có thể sinh ra ID trùng', 'Database tự sửa lại', 'Không sao vì đã có số thứ tự'],
        k: 0,
        why: 'Số thứ tự chỉ duy nhất trong một máy. Hai máy cùng workerID có thể đếm ra cùng một số.',
      },
    ],
  },

  {
    id: 'btree-clustered',
    m: 'db',
    title: 'B-tree, clustered index và cái giá của ghi ngẫu nhiên',
    sub: 'Trang, buffer pool, page split, change buffer và phân mảnh.',
    min: 9,
    map: [-3.8, -0.9, 1.6],
    ext: [17, 9],
    objs: [
      B('root', [-3, 3.3, 0], [2, 0.6, 1.2], 'brown', 'gốc'),
      B('n1', [-5.4, 1.8, 0], [2, 0.6, 1.2], 'brown', 'nút trong: 1–200'),
      B('n2', [-1, 1.8, 0], [2, 0.6, 1.2], 'brown', 'nút trong: 201–400'),
      B('l1', [-6.6, 0, 0], [1.4, 0.7, 1.2], 'paper', '1–100'),
      B('l2', [-4.6, 0, 0], [1.4, 0.7, 1.2], 'paper', '101–200'),
      B('l3', [-2.2, 0, 0], [1.4, 0.7, 1.2], 'paper', '201–300'),
      B('l4', [-0.2, 0, 0], [1.4, 0.7, 1.2], 'paper', '301–400'),
      B('l3b', [-2.2, 0, 2.2], [1.4, 0.35, 1.2], 'mag', 'trang mới', 0),
      B('bp', [4.8, 0, -1.6], [4, 0.25, 2.4], 'teal', 'buffer pool (RAM)'),
      Y('disk', [4.8, 0, 2.5], [2.2, 1.2, 2.2], 'ink', 'đĩa'),
      B('cb', [6.1, 0.25, -1.6], [1, 0.5, 1], 'sand', 'change buffer', 0),
    ],
    steps: [
      { say: 'B-tree là cây nhiều nhánh. Gốc và các nút trong chỉ chứa khoá để chỉ đường, còn các trang lá ở đáy chứa dữ liệu.' },
      {
        say: 'Tìm bản ghi id 250: đi từ gốc, xuống nút trong, tới đúng trang lá. Chỉ ba bốn lần đọc trang, dù bảng có hàng trăm triệu dòng.',
        set: { l3: { c: 'teal', t: '201–300 · id 250 ở đây' } },
        go: [['root', 'n2', 'mag', '250 > 200'], ['n2', 'l3', 'mag', '250 ≤ 300']],
      },
      {
        say: 'Trong InnoDB, khoá chính chính là cây này, gọi là clustered index. Cả dòng dữ liệu nằm ngay trong trang lá, xếp theo thứ tự khoá chính.',
        set: { l3: { c: 'paper', t: '201–300' }, l1: { t: '1–100 · đủ mọi cột' } },
      },
      {
        say: 'Mọi trang phải được nạp vào buffer pool trong RAM trước khi đọc hay sửa. Trang có sẵn trong RAM thì nhanh, chưa có thì phải đọc đĩa.',
        set: { l1: { t: '1–100' } },
        go: [['disk', 'bp', 'blue', 'đọc trang']],
      },
      {
        say: 'Ghi tuần tự chỉ chạm vào trang cuối, mà trang đó luôn nằm sẵn trong buffer pool.',
        set: { l4: { c: 'teal', t: 'trang cuối · luôn trong RAM' } },
        go: [['bp', 'l4', 'teal', 'ghi'], ['bp', 'l4', 'teal', 'ghi']],
      },
      {
        say: 'Ghi ngẫu nhiên chạm vào trang bất kỳ. Bảng lớn hơn RAM thì nhiều trang đã bị đẩy ra ngoài, mỗi lần ghi lại phải đọc đĩa trước.',
        set: { l4: { c: 'paper', t: '301–400' }, l1: { c: 'red', t: 'trang lạnh · phải đọc đĩa' } },
        go: [['disk', 'bp', 'red', 'đọc lại'], ['bp', 'l1', 'red', 'ghi']],
        fx: 'err',
      },
      {
        say: 'Trang đầy mà phải chèn vào giữa thì tách đôi. Cả hai trang chỉ còn đầy một nửa, và nút cha phải cập nhật thêm một mục.',
        set: { l1: { c: 'paper', t: '1–100' }, l3b: { o: 1, t: '251–300 · 50%' }, l3: { d: [1.4, 0.35, 1.2], t: '201–250 · 50%' } },
        go: [['n2', 'l3b', 'mag', 'thêm mục']],
        fx: 'thud',
      },
      {
        say: 'Change buffer giúp secondary index. Thay vì đọc trang từ đĩa ngay, InnoDB ghi tạm thay đổi vào change buffer rồi gộp lại sau. Nó không áp dụng cho khoá chính hay index unique.',
        set: { cb: { o: 1 } },
        go: [['bp', 'cb', 'brown', 'ghi tạm']],
      },
      {
        say: 'Lâu dần, page split để lại nhiều trang rỗng một nửa nằm rải rác: đó là phân mảnh. Bảng tốn chỗ hơn và quét chậm hơn. OPTIMIZE TABLE dựng lại bảng để gom chúng lại.',
        set: { l1: { c: 'sand', t: '1–100 · 60%' }, l2: { c: 'sand', t: '101–200 · 55%' }, l4: { c: 'sand', t: '301–400 · 70%' } },
        fx: 'ding',
      },
    ],
    keys: [
      'InnoDB: dữ liệu nằm trong trang lá của clustered index (khoá chính).',
      'Mọi đọc ghi đi qua buffer pool. Ghi ngẫu nhiên trên bảng lớn hơn RAM gây đọc đĩa liên tục.',
      'Page split để lại trang rỗng một nửa và gây phân mảnh.',
      'Change buffer chỉ giúp secondary index không unique.',
    ],
    code: `-- Dung lượng trống do phân mảnh (MySQL)
SELECT table_name, data_free
FROM information_schema.tables
WHERE table_schema = 'shop';

OPTIMIZE TABLE orders;        -- dựng lại bảng
SHOW ENGINE INNODB STATUS\\G   -- xem buffer pool hit rate`,
    quiz: [
      {
        q: 'Trong InnoDB, dữ liệu của một dòng nằm ở đâu?',
        a: ['Trong trang lá của clustered index', 'Trong một file heap riêng', 'Chỉ trong buffer pool, không ghi đĩa'],
        k: 0,
        why: 'InnoDB tổ chức bảng theo khoá chính, nên dòng nằm trong trang lá của cây khoá chính.',
      },
      {
        q: 'Change buffer KHÔNG dùng cho loại index nào?',
        a: ['Secondary index thường', 'Index unique và khoá chính', 'Mọi loại index'],
        k: 1,
        why: 'Index unique phải đọc trang để kiểm tra trùng, nên không thể hoãn việc đọc.',
      },
    ],
  },

  {
    id: 'heap-vacuum',
    m: 'db',
    title: 'Heap, CTID và VACUUM trong PostgreSQL',
    sub: 'UPDATE thực chất làm gì, vì sao bảng phình to, và index-only scan cần gì.',
    min: 9,
    map: [-6.2, 0.7, 1],
    ext: [16, 9],
    objs: [
      B('h0', [-3.2, 0, 0], [3.2, 0.3, 2.2], 'paper', 'trang 0'),
      B('h1', [1, 0, 0], [3.2, 0.3, 2.2], 'paper', 'trang 1'),
      B('tA', [-4.1, 0.3, -0.35], [1, 0.5, 0.9], 'sand', '(0,1) An'),
      B('tB', [-2.9, 0.3, -0.35], [1, 0.5, 0.9], 'sand', '(0,2) Bình'),
      B('tC', [-4.1, 0.3, 0.65], [1, 0.5, 0.9], 'sand', '(0,3) Chi'),
      B('tB2', [0.1, 0.3, -0.35], [1, 0.5, 0.9], 'sand', '(1,1) Bình v2', 0),
      B('d1', [-2.9, 0.3, 0.65], [1, 0.5, 0.9], 'red', 'dead', 0),
      B('d2', [1.3, 0.3, -0.35], [1, 0.5, 0.9], 'red', 'dead', 0),
      B('d3', [0.1, 0.3, 0.65], [1, 0.5, 0.9], 'red', 'dead', 0),
      B('idx', [-1.2, 0, 3.2], [4.2, 0.45, 1], 'brown', 'index (name) → CTID'),
      Y('vac', [5.3, 0, 2.6], [1.3, 0.9, 1.3], 'teal', 'autovacuum', 0),
      B('vm', [5.3, 0, -2.2], [2, 0.25, 1.4], 'blue', 'visibility map', 0),
    ],
    steps: [
      { say: 'PostgreSQL không xếp bảng theo khoá chính. Bảng là một heap: các trang chứa dòng theo thứ tự được ghi vào, không theo thứ tự nào khác.' },
      {
        say: 'Mỗi dòng có một địa chỉ vật lý gọi là CTID, gồm số trang và vị trí trong trang. Ví dụ không phẩy hai là dòng thứ hai của trang 0.',
        set: { tB: { c: 'mag', t: '(0,2) = trang 0, vị trí 2' } },
      },
      {
        say: 'Index không chứa cả dòng. Nó chỉ lưu giá trị cột kèm CTID để trỏ về heap.',
        set: { tB: { c: 'sand', t: '(0,2) Bình' } },
        go: [['idx', 'tA', 'brown', 'An → (0,1)'], ['idx', 'tB', 'brown', 'Bình → (0,2)']],
      },
      {
        say: 'UPDATE không sửa tại chỗ. PostgreSQL ghi một phiên bản mới của dòng, còn bản cũ được đánh dấu là chết, gọi là dead tuple.',
        set: { tB2: { o: 1 }, tB: { c: 'red', t: '(0,2) bản cũ · dead' } },
        fx: 'thud',
      },
      {
        say: 'Vì CTID đổi, index cũng phải thêm mục mới trỏ tới bản mới. Ngoại lệ là HOT update: bản mới nằm cùng trang và không cột nào có index bị đổi, thì index giữ nguyên.',
        set: { idx: { t: 'index: thêm mục → (1,1)' } },
        go: [['idx', 'tB2', 'brown', 'Bình → (1,1)']],
      },
      {
        say: 'Bản chết vẫn chiếm chỗ. Cập nhật liên tục mà không dọn thì bảng và index phình to, gọi là bloat.',
        set: { d1: { o: 1 }, d2: { o: 1 }, d3: { o: 1 }, h0: { t: 'trang 0 · phình to' }, h1: { t: 'trang 1 · phình to' } },
        fx: 'err',
      },
      {
        say: 'VACUUM đi dọn: đánh dấu chỗ của bản chết là trống để dùng lại. Autovacuum chạy ngầm tự động. VACUUM thường không trả dung lượng cho hệ điều hành, còn VACUUM FULL thì có nhưng khoá cả bảng.',
        set: { vac: { o: 1 }, tB: { o: 0 }, d1: { o: 0 }, d2: { o: 0 }, d3: { o: 0 }, h0: { t: 'trang 0 · có chỗ trống' }, h1: { t: 'trang 1 · có chỗ trống' } },
        go: [['vac', 'd2', 'teal'], ['vac', 'tB', 'teal'], ['vac', 'd1', 'teal']],
      },
      {
        say: 'Lưu ý: một giao dịch mở quá lâu vẫn có thể cần thấy bản cũ, nên VACUUM không được dọn chúng. Đây là nguồn bloat rất hay gặp.',
      },
      {
        say: 'VACUUM cũng cập nhật visibility map: đánh dấu trang nào chỉ chứa dòng mà mọi giao dịch đều thấy được.',
        set: { vm: { o: 1 }, h0: { t: 'trang 0 · all-visible' } },
        go: [['vac', 'vm', 'blue', 'cập nhật']],
      },
      {
        say: 'Nhờ visibility map, index-only scan trả kết quả thẳng từ index mà không cần ghé heap. Bảng ít được vacuum thì index-only scan vẫn phải quay về heap, và chậm đi.',
        go: [['idx', 'vm', 'teal', 'trang all-visible?']],
        fx: 'ding',
      },
    ],
    keys: [
      'UPDATE = ghi bản mới + đánh dấu bản cũ là dead.',
      'HOT update giữ index nguyên nếu cùng trang và không đổi cột có index.',
      'VACUUM dọn bản chết. Giao dịch mở lâu chặn việc dọn.',
      'Index-only scan cần visibility map được cập nhật.',
    ],
    code: `SELECT ctid, * FROM users LIMIT 3;

SELECT n_live_tup, n_dead_tup, last_autovacuum
FROM pg_stat_user_tables
WHERE relname = 'users';

VACUUM (VERBOSE) users;`,
    quiz: [
      {
        q: 'UPDATE một dòng trong PostgreSQL thực chất làm gì?',
        a: ['Sửa trực tiếp dữ liệu tại chỗ', 'Ghi phiên bản mới và đánh dấu bản cũ là dead', 'Xoá dòng rồi khoá bảng'],
        k: 1,
        why: 'Đó là MVCC: các giao dịch khác có thể vẫn cần thấy bản cũ.',
      },
      {
        q: 'Vì sao index-only scan vẫn có thể phải đọc heap?',
        a: ['Trang chưa được đánh dấu all-visible', 'Index thiếu cột', 'PostgreSQL không có index-only scan'],
        k: 0,
        why: 'Không chắc dòng nhìn thấy được thì PostgreSQL phải ghé heap kiểm tra.',
      },
    ],
  },

  {
    id: 'index-mysql',
    m: 'db',
    title: 'Đánh index cho query thực tế',
    sub: 'ORDER BY, điều kiện khoảng, covering index, ICP, skip scan, FORCE INDEX và EXPLAIN.',
    min: 10,
    map: [-4, 1.8, 1.3],
    ext: [16, 9],
    objs: [
      B('s41', [-5.6, 0, 0], [1.8, 0.5, 1.3], 'paper', 'user 41'),
      B('s42', [-2.3, 0, 0], [4, 0.5, 1.3], 'paper', 'index (user_id, created_at) · user 42'),
      B('s43', [1, 0, 0], [1.8, 0.5, 1.3], 'paper', 'user 43'),
      B('rng', [-1.5, 0.5, 0], [2.2, 0.15, 1.3], 'mag', 'created_at > hôm qua', 0),
      B('tbl', [4.8, 0, 0], [2.4, 1.4, 2.4], 'sand', 'bảng orders'),
      B('fs', [-1.5, 0, 3.3], [2.4, 0.8, 1.2], 'red', 'filesort', 0),
      B('res', [-1.5, 0, -3.3], [2.4, 0.6, 1.2], 'teal', '20 dòng kết quả', 0),
    ],
    steps: [
      { say: 'Index là một danh sách đã sắp xếp. Index ghép user_id rồi created_at sắp theo user_id trước, trong cùng một user thì theo created_at.' },
      {
        say: 'Điều kiện user_id bằng 42 nhảy thẳng tới đoạn của user 42. ORDER BY created_at được tặng kèm, vì đoạn đó đã xếp đúng thứ tự, khỏi phải sắp lại.',
        set: { s42: { c: 'teal' }, res: { o: 1 } },
        go: [['s42', 'res', 'teal', 'đã đúng thứ tự']],
      },
      {
        say: 'Điều kiện khoảng, created_at lớn hơn hôm qua, cắt tiếp đoạn đó. Nhưng cột nào đứng sau một cột so sánh khoảng thì không còn dùng để tìm nữa. Thứ tự cột trong index rất quan trọng.',
        set: { rng: { o: 1 } },
      },
      {
        say: 'Nếu index sai thứ tự, MySQL phải gom hết các dòng khớp rồi sắp xếp riêng, gọi là filesort. LIMIT 20 mà phải sắp một triệu dòng thì rất phí.',
        set: { s42: { c: 'paper' }, fs: { o: 1 } },
        go: [['s42', 'fs', 'red', '1 triệu dòng'], ['fs', 'res', 'red', 'lấy 20']],
        fx: 'err',
      },
      {
        say: 'Secondary index chỉ chứa cột của nó và khoá chính. Query cần cột khác thì phải quay về bảng tra từng dòng, mỗi dòng một lần đọc ngẫu nhiên.',
        set: { fs: { o: 0 }, tbl: { c: 'red', t: 'bảng orders · tra từng dòng' } },
        go: [['s42', 'tbl', 'red', 'id 7'], ['s42', 'tbl', 'red', 'id 93'], ['s42', 'tbl', 'red', 'id 4410']],
      },
      {
        say: 'Covering index chứa đủ mọi cột query cần. Không phải quay về bảng, và EXPLAIN hiện Using index.',
        set: { tbl: { c: 'sand', t: 'bảng orders' }, s42: { c: 'teal', t: 'index (user_id, created_at, status) · đủ cột' } },
        go: [['s42', 'res', 'teal', 'Using index']],
        fx: 'ding',
      },
      {
        say: 'Index Condition Pushdown: điều kiện trên cột thuộc index được lọc ngay trong index, trước khi về bảng. EXPLAIN hiện Using index condition.',
        set: { rng: { c: 'blue', t: 'lọc ngay trong index (ICP)' } },
      },
      {
        say: 'Skip scan, có từ MySQL 8.0.13: query không có cột đầu của index, MySQL vẫn nhảy qua từng giá trị của cột đầu, nếu cột đó có ít giá trị khác nhau.',
        set: { rng: { o: 0 }, s42: { c: 'paper', t: 'status = paid' }, s41: { t: 'status = new' }, s43: { t: 'status = done' } },
        go: [['s41', 's42', 'blue', 'nhảy'], ['s42', 's43', 'blue', 'nhảy']],
      },
      {
        say: 'Luôn đọc EXPLAIN: cột type, key, rows và Extra. FORCE INDEX chỉ là cách chữa cháy khi optimizer chọn sai, vì khi dữ liệu thay đổi, lựa chọn bị ép có thể thành sai.',
        set: { s41: { t: 'user 41' }, s42: { t: 'index (user_id, created_at) · user 42' }, s43: { t: 'user 43' } },
        fx: 'ding',
      },
    ],
    keys: [
      'Cột so sánh bằng đứng trước, cột ORDER BY hoặc khoảng đứng sau.',
      'Using filesort với LIMIT nhỏ là dấu hiệu index chưa đúng.',
      'Covering index bỏ được bước quay về bảng.',
      'FORCE INDEX là chữa cháy, không phải giải pháp lâu dài.',
    ],
    code: `CREATE INDEX idx_user_created
  ON orders (user_id, created_at, status);

EXPLAIN
SELECT id, status FROM orders
WHERE user_id = 42 AND created_at > '2026-12-16'
ORDER BY created_at
LIMIT 20;
-- Extra: Using index / Using index condition / Using filesort`,
    quiz: [
      {
        q: 'Index (a, b). Query WHERE a > 10 AND b = 5 dùng được cột nào để tìm?',
        a: ['Cả a và b', 'Chỉ a; b chỉ còn để lọc', 'Không cột nào'],
        k: 1,
        why: 'Sau một điều kiện khoảng trên a, các giá trị b không còn liền nhau trong index.',
      },
      {
        q: 'Using filesort trong EXPLAIN nghĩa là gì?',
        a: ['MySQL phải sắp xếp riêng vì index không cho sẵn thứ tự cần', 'Dữ liệu được ghi ra file', 'Query dùng covering index'],
        k: 0,
        why: 'Filesort là bước sắp xếp thêm, có thể trong RAM hoặc trên đĩa.',
      },
    ],
  },

  {
    id: 'index-postgres',
    m: 'db',
    title: 'Đánh index trên PostgreSQL',
    sub: 'Index scan, bitmap scan, INCLUDE, NULLS FIRST và EXPLAIN ANALYZE.',
    min: 8,
    map: [-6, 3, 0.9],
    ext: [16, 9],
    objs: [
      B('idx', [-4.8, 0, 0], [2.4, 0.6, 3], 'brown', 'B-tree index'),
      B('h1', [-1, 0, -1.2], [1.6, 0.5, 1.6], 'paper', 'trang heap 1'),
      B('h2', [1, 0, -1.2], [1.6, 0.5, 1.6], 'paper', 'trang heap 2'),
      B('h3', [3, 0, -1.2], [1.6, 0.5, 1.6], 'paper', 'trang heap 3'),
      B('h4', [5, 0, -1.2], [1.6, 0.5, 1.6], 'paper', 'trang heap 4'),
      B('bm', [2, 0, 2.4], [6, 0.2, 0.9], 'blue', 'bitmap: trang 1, 2, 4', 0),
      B('res', [-4.8, 0, -3.4], [2.4, 0.5, 1], 'teal', 'kết quả', 0),
      B('nl', [-4.8, 0, 2.3], [2.4, 0.4, 0.6], 'gray', 'NULL ở cuối', 0),
    ],
    steps: [
      { say: 'PostgreSQL có ba cách chính để dùng index: index scan, bitmap scan, và index-only scan.' },
      {
        say: 'Index scan đọc index rồi nhảy về heap cho từng dòng, theo thứ tự của index. Cách này tốt khi chỉ lấy ít dòng.',
        go: [['idx', 'h4', 'blue'], ['idx', 'h1', 'blue'], ['idx', 'h4', 'blue'], ['idx', 'h2', 'blue']],
      },
      {
        say: 'Lấy nhiều dòng thì nhảy qua lại rất tốn. Bitmap index scan đọc index trước, rồi đánh dấu các trang cần đọc vào một bitmap.',
        set: { bm: { o: 1 } },
        go: [['idx', 'bm', 'blue', 'đánh dấu trang']],
      },
      {
        say: 'Sau đó bitmap heap scan đọc các trang theo đúng thứ tự vật lý, mỗi trang đúng một lần. Bitmap còn gộp được nhiều index bằng AND hoặc OR.',
        set: { h1: { c: 'teal' }, h2: { c: 'teal' }, h4: { c: 'teal' } },
        go: [['bm', 'h1', 'teal'], ['bm', 'h2', 'teal'], ['bm', 'h4', 'teal']],
      },
      {
        say: 'INCLUDE thêm cột vào trang lá của index mà không biến nó thành một phần của khoá. Nhờ đó query có thể chạy index-only scan.',
        set: { h1: { c: 'paper' }, h2: { c: 'paper' }, h4: { c: 'paper' }, bm: { o: 0 }, res: { o: 1 }, idx: { t: '(user_id) INCLUDE (status)' } },
        go: [['idx', 'res', 'teal', 'không cần heap']],
        fx: 'ding',
      },
      {
        say: 'Index B-tree tăng dần mặc định đặt NULL ở cuối. Đọc ngược để lấy DESC thì NULL lại lên đầu.',
        set: { nl: { o: 1 }, idx: { t: 'index (score)' } },
      },
      {
        say: 'Query ORDER BY score DESC NULLS LAST không khớp thứ tự đó. Muốn dùng index cho thứ tự này thì phải tạo index score DESC NULLS LAST.',
        set: { nl: { p: [-4.8, 0, -2.3], c: 'mag', t: 'DESC NULLS LAST: NULL đúng chỗ' }, res: { o: 0 } },
      },
      {
        say: 'Đọc EXPLAIN với ANALYZE và BUFFERS: so số dòng ước lượng với thực tế, và xem bao nhiêu trang lấy từ cache, bao nhiêu phải đọc từ đĩa.',
        fx: 'ding',
      },
    ],
    keys: [
      'Ít dòng: index scan. Nhiều dòng rải rác: bitmap scan.',
      'INCLUDE giúp index-only scan mà không làm khoá to ra.',
      'Chiều sắp xếp và vị trí NULL của index phải khớp ORDER BY.',
      'EXPLAIN (ANALYZE, BUFFERS) cho số thật, không chỉ ước lượng.',
    ],
    code: `CREATE INDEX ON orders (user_id) INCLUDE (status);
CREATE INDEX ON players (score DESC NULLS LAST);

EXPLAIN (ANALYZE, BUFFERS)
SELECT status FROM orders WHERE user_id = 42;`,
    quiz: [
      {
        q: 'Khi nào PostgreSQL hay chọn bitmap scan thay vì index scan?',
        a: ['Khi lấy khá nhiều dòng rải trên nhiều trang', 'Khi lấy đúng một dòng', 'Khi bảng không có index'],
        k: 0,
        why: 'Bitmap gom các trang cần đọc để đọc mỗi trang một lần theo thứ tự.',
      },
      {
        q: 'Cột trong INCLUDE dùng để làm gì?',
        a: ['Để tìm kiếm theo cột đó', 'Để có sẵn trong index, phục vụ index-only scan', 'Để bắt buộc unique'],
        k: 1,
        why: 'Cột INCLUDE chỉ nằm ở trang lá, không dùng để tìm hay sắp xếp.',
      },
    ],
  },
];
