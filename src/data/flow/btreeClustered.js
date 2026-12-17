// Bài B-tree và clustered index dạng sơ đồ luồng: đi xuống cây, buffer pool, ghi ngẫu nhiên, page split, change buffer, phân mảnh.
import { merge, show } from './util.js';

const TREE = '#8a5a2b';
const leaf = (id, x, tag) => ({ id, icon: 'page', tag, x, y: 340, t: 'trang lá' });
const calm = (...ids) => Object.fromEntries(ids.map((id) => [id, { st: undefined, b: undefined }]));
const ALL = ['q', 'ix', 'root', 'n1', 'n2', 'l1', 'l2', 'l3', 'l3b', 'l4', 'bp', 'cb', 'dk'];

export const btreeClustered = {
  id: 'btree-clustered',
  kind: 'flow',
  m: 'db',
  title: 'B-tree, clustered index và cái giá của ghi ngẫu nhiên',
  sub: 'Vì sao tìm một dòng trong trăm triệu dòng chỉ mất vài lần đọc, và vì sao ghi ngẫu nhiên lại đắt.',
  min: 9,
  legend: ['read', 'data', 'err'],
  legendNames: { read: 'Đi xuống cây', data: 'Trang di chuyển' },

  groups: [],

  nodes: [
    { id: 'q', icon: 'box', g: 'code', tint: '#2f6fd0', x: 110, y: 130, w: 170, h: 54, t: 'Truy vấn', s: 'id = 250' },
    { id: 'ix', icon: 'box', g: 'hash', tint: '#7c55c9', x: 100, y: 240, w: 150, h: 54, t: 'Index phụ', s: 'cột email', o: 0 },
    { id: 'root', icon: 'box', g: 'rows', tint: TREE, x: 425, y: 130, w: 160, h: 54, t: 'Gốc', s: '<=200 | >200' },
    { id: 'n1', icon: 'box', g: 'rows', tint: TREE, x: 270, y: 240, w: 150, h: 54, t: 'Nút trong', s: 'id 1-200' },
    { id: 'n2', icon: 'box', g: 'rows', tint: TREE, x: 595, y: 240, w: 150, h: 54, t: 'Nút trong', s: 'id 201-400' },
    leaf('l1', 170, '1-100'),
    leaf('l2', 340, '101-200'),
    leaf('l3', 510, '201-300'),
    { id: 'l3b', icon: 'page', tag: '251-300', x: 595, y: 340, t: 'trang mới', o: 0 },
    leaf('l4', 680, '301-400'),
    { id: 'bp', icon: 'box', g: 'bytes', tint: '#1a9a8a', x: 860, y: 200, w: 160, h: 54, t: 'Buffer pool', s: 'vùng RAM', o: 0 },
    { id: 'cb', icon: 'box', g: 'log', tint: '#c9861a', x: 860, y: 290, w: 180, h: 50, t: 'Change buffer', s: 'ghi tạm', o: 0 },
    { id: 'dk', icon: 'disk', x: 860, y: 395, t: 'Ổ đĩa', o: 0 },
  ],

  links: [
    { id: 'Lr1', a: 'root', b: 'n1', k: 'read' },
    { id: 'Lr2', a: 'root', b: 'n2', k: 'read' },
    { id: 'L11', a: 'n1', b: 'l1', k: 'read' },
    { id: 'L12', a: 'n1', b: 'l2', k: 'read' },
    { id: 'L23', a: 'n2', b: 'l3', k: 'read' },
    { id: 'L24', a: 'n2', b: 'l4', k: 'read' },
    { id: 'L2b', a: 'n2', b: 'l3b', k: 'read', o: 0 },
    { id: 'Ldb', a: 'dk', b: 'bp', k: 'data', o: 0 },
  ],

  steps: [
    {
      name: 'Nhanh ở đâu, chậm ở đâu',
      tag: 'Vấn đề',
      head: 'Tìm nhanh trong trăm triệu dòng, nhưng ghi có lúc chậm',
      say: 'Bảng có một trăm triệu dòng, vậy mà tìm một dòng theo ID vẫn chỉ mất khoảng một mili giây. Nhưng cũng bảng đó, có lúc việc ghi chậm hẳn đi, ổ đĩa bận liên tục. Cả hai điều này đến từ cùng một cấu trúc: cây B-tree mà database dùng để lưu bảng và index.',
      note: [{ at: [700, 135], t: 'Đọc nhanh, ghi có lúc chậm: cùng một lý do', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Mục lục từ điển',
      tag: 'Ví von',
      head: 'Tra từ điển: chữ cái, rồi trang, rồi tới từ',
      say: 'Tra một từ trong cuốn từ điển dày, ta không đọc từng trang. Nhìn chữ cái đầu để mở đúng phần, nhìn đầu trang để chọn trang, rồi mới dò tới từ. Mỗi bước loại đi phần lớn cuốn sách. B-tree làm đúng như vậy: gốc và nút trong là các chỉ dẫn, còn trang lá ở dưới cùng chứa dữ liệu thật.',
      set: { root: { b: 'chỉ đường' }, l3: { b: 'dữ liệu' } },
      note: [{ at: [700, 135], t: 'Mỗi tầng loại đi phần lớn bảng', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Đi xuống cây',
      tag: 'Cơ chế',
      head: 'Tìm id 250: ba lần đọc trang',
      say: 'Tìm id hai trăm năm mươi. Ở gốc: lớn hơn hai trăm, rẽ phải. Ở nút trong: nhỏ hơn hoặc bằng ba trăm, xuống trang lá thứ ba. Mỗi nút trong thật chứa hàng trăm khoá, nên bảng một trăm triệu dòng cũng chỉ cao ba tới bốn tầng. Ba bốn lần đọc trang là tới nơi.',
      set: merge(calm('root', 'l3'), { l3: { st: 'ok', b: 'id 250' } }),
      go: [
        { a: 'q', b: 'root', k: 'read', t: 'id = 250', n: 1 },
        { a: 'root', b: 'n2', k: 'read', t: '250 > 200', n: 2, d: 500 },
        { a: 'n2', b: 'l3', k: 'read', t: '250 <= 300', n: 3, d: 1000 },
      ],
    },
    {
      name: 'Clustered index',
      tag: 'Cơ chế',
      head: 'InnoDB: cả dòng nằm ngay trong trang lá',
      say: 'Trong MySQL InnoDB, cây của khoá chính chính là cái bảng, gọi là clustered index. Trang lá chứa trọn cả dòng với mọi cột, xếp theo thứ tự khoá chính. Index phụ, chẳng hạn trên cột email, là một cây khác. Lá của nó chỉ chứa email và khoá chính, nên tìm theo email phải đi hai cây: tìm ra id, rồi tra cây khoá chính lấy dòng.',
      set: merge(show('ix'), calm('l3'), { q: { s: 'email = ?' }, l3: { b: 'đủ mọi cột' }, ix: { b: 'trả về id' } }),
      go: [
        { a: 'q', b: 'ix', k: 'read', t: 'email', n: 1 },
        { a: 'ix', b: 'root', k: 'read', t: 'id = 250', n: 2, d: 500 },
        { a: 'root', b: 'n2', k: 'read', fast: true, d: 1000 },
        { a: 'n2', b: 'l3', k: 'read', fast: true, d: 1300 },
      ],
    },
    {
      name: 'Buffer pool',
      tag: 'Cơ chế',
      head: 'Trang nào cũng phải vào RAM trước',
      say: 'Database không đọc sửa thẳng trên đĩa. Mọi trang phải được nạp vào buffer pool, một vùng RAM lớn, rồi mới đọc hay sửa. Trang có sẵn trong RAM thì mất micro giây. Chưa có thì phải đọc mười sáu KB từ đĩa, chậm hơn cả trăm lần. Gốc và các nút trong được dùng liên tục nên gần như luôn nằm trong RAM.',
      set: merge(show('bp', 'dk', 'Ldb'), { ix: { o: 0, b: undefined }, q: { s: 'id = 250' }, l3: { b: undefined }, root: { st: 'ok', b: 'trong RAM' }, n2: { st: 'ok' }, n1: { st: 'ok' } }),
      go: [{ a: 'dk', b: 'bp', k: 'data', t: 'nạp 16 KB', n: 1 }],
    },
    {
      name: 'Ghi tuần tự',
      tag: 'Cơ chế',
      head: 'Ghi tuần tự: luôn chạm cùng một trang nóng',
      say: 'Khoá chính tăng dần thì mọi dòng mới rơi vào trang lá cuối cùng bên phải. Trang đó được chạm liên tục nên luôn nằm trong buffer pool. Database ghi vào RAM, rồi để luồng nền đẩy xuống đĩa theo lô. Rất rẻ.',
      set: merge(calm('root', 'n1', 'n2'), { l4: { st: 'ok', b: 'trong RAM' } }),
      go: [
        { a: 'n2', b: 'l4', k: 'read', t: 'id 401', n: 1 },
        { a: 'n2', b: 'l4', k: 'read', t: 'id 402', d: 350 },
        { a: 'n2', b: 'l4', k: 'read', t: 'id 403', d: 700 },
      ],
    },
    {
      name: 'Ghi ngẫu nhiên',
      tag: 'Lỗi hay gặp',
      head: 'Ghi ngẫu nhiên: trang lạnh phải đọc từ đĩa',
      say: 'Khoá ngẫu nhiên thì dòng mới rơi vào trang lá bất kỳ. Bảng lớn hơn RAM thì phần lớn trang lá đã bị đẩy ra khỏi buffer pool. Muốn ghi vào trang một, database phải đọc nó từ đĩa lên trước, rồi mới ghi được. Mỗi lần ghi kéo theo một lần đọc đĩa.',
      set: merge(calm('l4'), { l1: { st: 'bad', b: 'ngoài RAM' }, bp: { st: 'warn', b: 'trượt' } }),
      go: [
        { a: 'n1', b: 'l1', k: 'read', t: '04bd…', n: 1 },
        { a: 'dk', b: 'bp', k: 'err', t: 'đọc trang 1', n: 2, d: 500 },
      ],
    },
    {
      name: 'Page split',
      tag: 'Lỗi hay gặp',
      head: 'Chèn vào giữa trang đầy: tách đôi',
      say: 'Trang lá thứ ba đã đầy mà vẫn phải chèn thêm. Database tách nó làm đôi: nửa sau dời sang trang mới, nút trong phía trên thêm một mục trỏ tới trang mới. Hai trang chỉ đầy khoảng một nửa, và phải ghi ba trang thay vì một.',
      set: merge(show('l3b', 'L2b'), calm('l1', 'bp'), { l3: { st: 'bad', b: '50%', tag: '201-250' }, l3b: { b: '50%' }, n2: { st: 'warn', b: 'thêm mục' } }),
      go: [
        { a: 'n2', b: 'l3', k: 'read', t: '9f2c…', n: 1 },
        { a: 'l3', b: 'l3b', k: 'data', t: 'nửa trang', n: 2, d: 500 },
      ],
    },
    {
      name: 'Change buffer',
      tag: 'Cơ chế',
      head: 'Change buffer: hoãn ghi cho index phụ',
      say: 'Với index phụ không unique, InnoDB có một mẹo. Thay vì đọc trang index từ đĩa ngay, nó ghi tạm thay đổi vào change buffer, rồi gộp vào trang khi trang đó được đọc lên vì lý do khác. Mẹo này không dùng được cho khoá chính hay index unique, vì phải đọc trang để biết giá trị có bị trùng không.',
      set: merge(show('cb', 'ix'), calm('l3', 'l3b', 'n2'), { ix: { b: 'không unique' } }),
      go: [{ a: 'ix', b: 'cb', k: 'data', t: 'ghi tạm', n: 1 }],
      note: [{ at: [700, 135], t: 'Không áp dụng cho khoá chính, index unique', tone: 'warn', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Phân mảnh',
      tag: 'Lỗi hay gặp',
      head: 'Lâu dần: nhiều trang rỗng một nửa',
      say: 'Sau hàng triệu lần page split, bảng đầy những trang chỉ chứa năm sáu mươi phần trăm. Cùng số dòng mà tốn nhiều trang hơn, buffer pool chứa được ít dữ liệu hơn, và quét bảng phải đọc nhiều trang hơn. Đó là phân mảnh.',
      set: merge({ cb: { o: 0 }, ix: { o: 0, b: undefined } }, {
        l1: { st: 'warn', b: '60%' }, l2: { st: 'warn', b: '55%' }, l3: { st: 'warn', b: '50%' }, l3b: { st: 'warn', b: '50%' }, l4: { st: 'warn', b: '70%' },
      }),
      note: [{ at: [700, 135], t: 'Cùng số dòng, nhiều trang hơn', tone: 'bad', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Ba con số nên xem',
      say: 'Ba con số nên theo dõi. Một, tỷ lệ đọc trượt buffer pool: lấy Innodb buffer pool reads chia cho read requests, con số này nên rất nhỏ. Hai, cột data free trong information schema tables, cho biết bảng đang giữ bao nhiêu chỗ trống. Ba, thời gian ghi tăng theo kích thước bảng chứ không theo lưu lượng.',
      set: merge(calm('l1', 'l2', 'l3', 'l3b', 'l4'), { bp: { st: 'warn', b: 'tỷ lệ trượt' }, l2: { st: 'warn', b: 'data_free' } }),
      note: [{ at: [700, 135], t: 'Trượt RAM, chỗ trống, độ trễ ghi', tone: 'info', dy: 0, line: false, max: 30 }],
    },
    {
      name: 'Cách sửa',
      tag: 'Cách sửa',
      head: 'Giữ việc ghi tuần tự, đủ RAM cho phần nóng',
      say: 'Cách sửa theo thứ tự ưu tiên. Dùng khoá chính tăng dần để việc ghi dồn về trang cuối. Cho buffer pool đủ lớn để chứa phần dữ liệu hay dùng, trên máy chỉ chạy database thường là khoảng bảy mươi tới tám mươi phần trăm RAM. Khi bảng đã phân mảnh nặng, chạy OPTIMIZE TABLE ngoài giờ cao điểm để dựng lại bảng, vì việc này đọc ghi toàn bộ bảng.',
      set: merge(calm('l2', 'bp'), { bp: { st: 'ok', b: 'đủ lớn' }, l4: { st: 'ok', b: 'nóng' } }),
      go: [{ a: 'n2', b: 'l4', k: 'read', t: 'id tăng dần', n: 1 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Đọc nhanh nhờ cây thấp, ghi rẻ khi chạm trang nóng',
      say: 'Tóm lại: B-tree thấp nên tìm một dòng chỉ cần vài lần đọc trang. Trong InnoDB, cây khoá chính chứa luôn cả dòng, còn index phụ trỏ về khoá chính. Mọi thứ đi qua buffer pool, nên ghi tuần tự thì rẻ, ghi ngẫu nhiên trên bảng lớn hơn RAM thì đắt, và page split lâu dần gây phân mảnh.',
      set: calm(...ALL),
    },
  ],

  keys: [
    'B-tree thấp: bảng trăm triệu dòng chỉ cao 3 đến 4 tầng, tìm một dòng cần vài lần đọc trang.',
    'InnoDB: dữ liệu nằm trong trang lá của clustered index; index phụ chứa khoá chính nên tra theo nó phải đi hai cây.',
    'Mọi đọc ghi đi qua buffer pool. Ghi ngẫu nhiên trên bảng lớn hơn RAM gây đọc đĩa liên tục.',
    'Page split để lại trang rỗng một nửa và gây phân mảnh.',
    'Change buffer chỉ giúp index phụ không unique.',
  ],
  code: `-- Tỷ lệ đọc trượt buffer pool (càng nhỏ càng tốt)
SHOW GLOBAL STATUS LIKE 'Innodb_buffer_pool_read%';
-- trượt ≈ Innodb_buffer_pool_reads / Innodb_buffer_pool_read_requests

-- Chỗ trống do phân mảnh
SELECT table_name, data_free
FROM information_schema.tables
WHERE table_schema = 'shop';

OPTIMIZE TABLE orders;   -- dựng lại bảng, chạy ngoài giờ cao điểm`,
  quiz: [
    {
      q: 'Trong InnoDB, dữ liệu của một dòng nằm ở đâu?',
      a: ['Trong trang lá của clustered index', 'Trong một file heap riêng, index chỉ trỏ tới', 'Chỉ trong buffer pool, ghi đĩa khi tắt máy'],
      k: 0,
      why: 'InnoDB tổ chức bảng theo khoá chính, nên dòng nằm trong trang lá của cây khoá chính.',
    },
    {
      q: 'Change buffer KHÔNG dùng cho loại index nào?',
      a: ['Index phụ thường không unique', 'Index unique và khoá chính', 'Index trên cột kiểu chuỗi'],
      k: 1,
      why: 'Index unique phải đọc trang để kiểm tra trùng, nên không thể hoãn việc đọc.',
    },
    {
      q: 'Tìm theo cột email có index phụ, InnoDB phải làm gì để lấy cả dòng?',
      a: ['Đọc thẳng cả dòng vì index phụ lưu đủ các cột', 'Tìm id trong index phụ, rồi tra tiếp cây khoá chính', 'Quét toàn bảng rồi so email với từng dòng'],
      k: 1,
      why: 'Lá của index phụ chỉ chứa giá trị cột và khoá chính, nên phải tra thêm cây khoá chính.',
    },
  ],
};
