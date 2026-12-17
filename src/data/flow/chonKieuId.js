// Bài chọn kiểu ID dạng sơ đồ luồng: khoá chính quyết định bản ghi mới rơi vào trang nào.
import { hide, merge, show } from './util.js';

const PX = [300, 400, 500, 600, 700, 800];
const RANGE = ['1-80', '81-160', '161-240', '241-320', '321-400', ''];
const pages = PX.map((x, i) => ({
  id: 'p' + (i + 1), icon: 'page', tag: RANGE[i], x, y: 300, t: 'trang ' + (i + 1), o: i === 5 ? 0 : 1,
}));
// Đưa các trang về dáng mặc định, giữ trang 6
const calm = (o6 = 1) => Object.fromEntries(PX.map((_, i) => ['p' + (i + 1), { st: undefined, b: undefined, ...(i === 5 ? { o: o6 } : {}) }]));

export const chonKieuId = {
  id: 'chon-kieu-id',
  kind: 'flow',
  m: 'db',
  title: 'Chọn kiểu ID',
  sub: 'Auto-increment, UUIDv4, Snowflake, ULID và UUIDv7: khoá chính quyết định bản ghi mới rơi vào trang nào trên đĩa.',
  min: 8,
  legend: ['req', 'data', 'read', 'err'],
  legendNames: { req: 'Ghi bản ghi mới', data: 'Dữ liệu dời đi', read: 'Đọc lại từ đĩa' },

  groups: [],

  nodes: [
    { id: 'app', icon: 'server', x: 110, y: 150, t: 'Ứng dụng', s: 'INSERT orders' },
    ...pages,
    { id: 'sp', icon: 'page', tag: 'split', x: 400, y: 150, t: 'trang tách ra', o: 0 },
    { id: 'dk', icon: 'disk', x: 140, y: 380, t: 'Ổ đĩa', o: 0 },
    {
      id: 'sz', icon: 'table', x: 660, y: 422, cw: 92, o: 0,
      cols: ['key', 'bytes', 'index x3'],
      rows: [{ c: ['BIGINT', '8', '24'] }, { c: ['UUID', '16', '48'], tone: 'bad' }],
    },
    {
      id: 'sf', icon: 'table', x: 660, y: 410, cw: 92, o: 0,
      cols: ['time', 'worker', 'seq'],
      rows: [{ c: ['41 bit', '10 bit', '12 bit'] }],
    },
    {
      id: 'cmp', icon: 'table', x: 560, y: 300, cw: 110, o: 0,
      cols: ['type', 'bytes', 'order'],
      rows: [
        { c: ['BIGINT', '8', 'tang'], tone: 'ok' },
        { c: ['UUIDv4', '16', 'random'], tone: 'bad' },
        { c: ['Snowflake', '8', 'tang'] },
        { c: ['UUIDv7', '16', '~tang'], tone: 'ok' },
      ],
    },
  ],

  links: [],

  steps: [
    {
      name: 'Ghi chậm dần',
      tag: 'Vấn đề',
      head: 'Bảng mới thì ghi nhanh, bảng lớn thì ghi chậm',
      say: 'Một bảng đơn hàng dùng UUID ngẫu nhiên làm khoá chính. Lúc bảng còn nhỏ, mỗi lần INSERT chỉ mất vài mili giây. Khi bảng vượt quá bộ nhớ của database, thời gian ghi tăng dần, ổ đĩa bận liên tục, dù số đơn mỗi giây không đổi. Thủ phạm nằm ở chỗ ít ai để ý: kiểu của cột ID.',
      set: { app: { st: 'warn', b: 'ghi chậm dần' } },
      go: [{ a: 'app', b: 'p3', k: 'req', t: 'INSERT', n: 1 }],
      note: [{ at: [550, 440], t: 'Số đơn không đổi, thời gian ghi lại tăng', tone: 'bad', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Kệ hồ sơ',
      tag: 'Ví von',
      head: 'Kệ hồ sơ xếp theo số',
      say: 'Hình dung một kệ hồ sơ xếp theo số, mỗi ngăn chứa được tám mươi tờ. Nếu số hồ sơ luôn tăng dần, nhân viên chỉ việc đặt tờ mới vào ngăn cuối. Nếu số là ngẫu nhiên, mỗi tờ phải chen vào giữa một ngăn nào đó. Ngăn đầy thì phải chia đôi, dồn một nửa sang ngăn mới. Database cũng làm đúng như vậy.',
      set: { app: { st: undefined, b: undefined } },
      note: [{ at: [550, 440], t: 'Mỗi trang là một ngăn kệ', tone: 'info', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Trang 16 KB',
      tag: 'Cơ chế',
      head: 'InnoDB xếp cả bảng theo khoá chính',
      say: 'Trong MySQL InnoDB, cả bảng được lưu theo thứ tự khoá chính, trong các trang mười sáu KB. Gọi là clustered index. Trang một chứa ID một đến tám mươi, trang hai chứa tám mươi mốt đến một trăm sáu mươi, và cứ thế. Muốn thêm một dòng, database phải tìm đúng trang có khoảng ID đó rồi chèn vào.',
      set: { p1: { b: '16 KB' } },
      note: [{ at: [550, 440], t: 'Thứ tự trên đĩa = thứ tự khoá chính', tone: 'info', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'ID tự tăng',
      tag: 'Cơ chế',
      head: 'ID tự tăng: luôn ghi vào trang cuối',
      say: 'Với ID tự tăng, dòng mới luôn lớn hơn mọi dòng trước, nên nó luôn rơi vào trang cuối bên phải. Trang này được ghi liên tục nên lúc nào cũng nằm sẵn trong RAM. Không phải tìm, không phải đọc đĩa.',
      set: { p1: { b: undefined }, p5: { st: 'ok', b: 'đang ghi', tag: '321-403' } },
      go: [
        { a: 'app', b: 'p5', k: 'req', t: 'id 401', n: 1 },
        { a: 'app', b: 'p5', k: 'req', t: 'id 402', d: 350 },
        { a: 'app', b: 'p5', k: 'req', t: 'id 403', d: 700 },
      ],
    },
    {
      name: 'Mở trang mới',
      tag: 'Cơ chế',
      head: 'Trang cuối đầy thì mở thêm trang mới',
      say: 'Trang cuối đầy thì InnoDB chỉ việc mở trang mới bên phải và ghi tiếp. Các trang cũ đầy gần trọn, không ai đụng lại. Ghi tuần tự kiểu này là việc rẻ nhất mà một database có thể làm.',
      set: merge(show('p6'), { p5: { st: undefined, b: 'đầy', tag: '321-400' }, p6: { st: 'ok', b: 'mới', tag: '401-' } }),
      go: [{ a: 'app', b: 'p6', k: 'req', t: 'id 404', n: 1 }],
      note: [{ at: [550, 440], t: 'Ghi tuần tự: rẻ nhất', tone: 'ok', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'UUIDv4 rơi lung tung',
      tag: 'Lỗi hay gặp',
      head: 'UUIDv4: dòng mới rơi vào trang bất kỳ',
      say: 'Đổi sang UUID phiên bản bốn. Giá trị hoàn toàn ngẫu nhiên, nên mỗi dòng mới rơi vào một trang bất kỳ, kể cả những trang đã đầy từ lâu. Thay vì một trang nóng, giờ cả bảng đều là nơi ghi.',
      set: merge(calm(1), { p1: { st: 'warn' }, p3: { st: 'warn' }, p2: { st: 'warn' }, p6: { tag: '' } }),
      go: [
        { a: 'app', b: 'p3', k: 'req', t: '9f2c…', n: 1 },
        { a: 'app', b: 'p1', k: 'req', t: '04bd…', d: 350 },
        { a: 'app', b: 'p2', k: 'req', t: '1a7e…', d: 700 },
      ],
      note: [{ at: [550, 440], t: 'Không còn trang nào là trang cuối', tone: 'bad', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Page split',
      tag: 'Lỗi hay gặp',
      head: 'Trang đầy phải tách đôi',
      say: 'Trang hai đã đầy mà vẫn phải chèn thêm. Database tách nó làm đôi, gọi là page split: một nửa dữ liệu dời sang trang mới, rồi mới chèn được dòng mới. Sau đó cả hai trang chỉ đầy khoảng một nửa, nên bảng tốn gần gấp đôi chỗ cho cùng số dòng.',
      set: merge(show('sp'), { p2: { st: 'bad', b: 'còn 50%' }, sp: { b: '50%' }, p1: { st: undefined }, p3: { st: undefined } }),
      go: [
        { a: 'app', b: 'p2', k: 'req', t: '1b03…', n: 1 },
        { a: 'p2', b: 'sp', k: 'data', t: 'nửa trang', n: 2, d: 500 },
      ],
    },
    {
      name: 'Đọc lại từ đĩa',
      tag: 'Lỗi hay gặp',
      head: 'Bảng lớn hơn RAM: mỗi lần ghi là một lần đọc đĩa',
      say: 'Khi bảng còn nhỏ, mọi trang nằm gọn trong RAM, nên ghi rải cũng chưa sao. Bảng lớn hơn RAM thì trang được chọn ngẫu nhiên thường không có sẵn. Database phải đọc trang đó từ đĩa lên rồi mới ghi được. Đây chính là lý do ghi chậm dần theo kích thước bảng.',
      set: merge(show('dk'), { sp: { o: 0 }, p2: { st: undefined, b: undefined }, p4: { st: 'bad', b: 'ngoài RAM' } }),
      go: [
        { a: 'app', b: 'p4', k: 'req', t: 'c41e…', n: 1 },
        { a: 'dk', b: 'p4', k: 'read', t: 'đọc 16 KB', n: 2, d: 500 },
      ],
    },
    {
      name: 'Khoá 16 byte',
      tag: 'Lỗi hay gặp',
      head: 'UUID dài gấp đôi, mọi index phình theo',
      say: 'UUID dài mười sáu byte, BIGINT chỉ tám. Mỗi index phụ trong InnoDB đều chứa kèm khoá chính để trỏ về dòng gốc. Bảng có ba index phụ thì phần khoá chính lặp lại ba lần. Index to hơn thì RAM chứa được ít trang hơn, và vòng đọc đĩa ở cảnh trước càng tệ.',
      set: merge(show('sz'), { dk: { o: 0 }, p4: { st: undefined, b: undefined } }),
      note: [{ at: [290, 420], t: 'Thêm 8 byte cho mỗi dòng, ở mỗi index', tone: 'bad', dy: 0, line: false, max: 42 }],
    },
    {
      name: 'Snowflake',
      tag: 'Cách sửa',
      head: 'Snowflake: ID tăng dần mà không cần hỏi database',
      say: 'Khi nhiều dịch vụ cùng phải sinh ID, ta không muốn hỏi database mỗi lần. Snowflake ghép ID từ ba phần: bốn mươi mốt bit thời gian, mười bit mã máy, mười hai bit số thứ tự trong cùng một mili giây. Phần thời gian đứng đầu nên ID vẫn tăng dần, lại vừa tám byte.',
      set: merge(show('sf'), { sz: { o: 0 }, p6: { st: 'ok', b: 'đang ghi', tag: '401-' } }),
      go: [
        { a: 'app', b: 'p6', k: 'req', t: '7140…001', n: 1 },
        { a: 'app', b: 'p6', k: 'req', t: '7140…002', d: 350 },
      ],
      note: [{ at: [290, 420], t: 'Thời gian đứng đầu: vẫn ghi về cuối', tone: 'ok', dy: 0, line: false, max: 42 }],
    },
    {
      name: 'Rủi ro Snowflake',
      tag: 'Lỗi hay gặp',
      head: 'Trùng mã máy hoặc đồng hồ lùi: ID trùng',
      say: 'Snowflake có hai bẫy. Hai máy được cấp trùng mã máy sẽ đếm ra cùng một ID trong cùng một mili giây. Đồng hồ máy chạy lùi, chẳng hạn sau khi đồng bộ giờ, cũng sinh lại ID cũ. Phải cấp mã máy có quản lý, và khi thấy giờ lùi thì chờ cho tới khi đồng hồ vượt qua mốc cũ.',
      set: { sf: { rows: [{ c: ['41 bit', '10 bit', '12 bit'], tone: 'bad' }] }, app: { st: 'bad', b: 'ID trùng' }, p6: { st: undefined, b: undefined } },
      note: [{ at: [290, 420], t: 'Cùng worker, cùng mili giây: cùng ID', tone: 'bad', dy: 0, line: false, max: 42 }],
    },
    {
      name: 'UUIDv7 và ULID',
      tag: 'Cách sửa',
      head: 'UUIDv7, ULID: sinh ở đâu cũng được, vẫn gần tăng dần',
      say: 'UUID phiên bản bảy và ULID đặt thời gian ở đầu, phần ngẫu nhiên ở sau. Máy nào cũng tự sinh được, không cần cấp mã máy, mà ID vẫn gần như tăng dần nên lại ghi về trang cuối. Đổi lại vẫn tốn mười sáu byte. PostgreSQL mười tám có sẵn hàm uuidv7.',
      set: merge({ sf: { o: 0, rows: [{ c: ['41 bit', '10 bit', '12 bit'] }] }, app: { st: undefined, b: undefined }, p6: { st: 'ok', b: 'đang ghi' } }),
      go: [
        { a: 'app', b: 'p6', k: 'req', t: '0193…a1', n: 1 },
        { a: 'app', b: 'p6', k: 'req', t: '0193…b7', d: 350 },
      ],
      note: [{ at: [550, 440], t: 'Thời gian trước, ngẫu nhiên sau', tone: 'ok', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Dấu hiệu khoá chính đang làm chậm việc ghi',
      say: 'Ba dấu hiệu nên xem. Thời gian INSERT tăng theo kích thước bảng chứ không theo lưu lượng. Tỷ lệ đọc trúng buffer pool giảm, ổ đĩa đọc nhiều dù đang chủ yếu ghi. Và số page split tăng, xem trong bảng information_schema.innodb_metrics. Với PostgreSQL, bảng không xếp theo khoá chính, nhưng index khoá chính vẫn bị ghi rải và phình to.',
      set: { p6: { st: undefined, b: undefined }, p3: { st: 'warn', b: 'split nhiều' } },
      note: [
        { at: [290, 420], t: 'INSERT chậm theo kích thước bảng', tone: 'info', dy: 0, line: false, max: 42 },
        { at: [690, 420], t: 'Page split và đọc đĩa tăng', tone: 'info', dy: 0, line: false, max: 42 },
      ],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Chọn ID theo nơi sinh ra nó',
      say: 'Tóm lại: một database duy nhất sinh ID thì BIGINT tự tăng là đủ, nhỏ và nhanh nhất. Cần sinh ID ở nhiều nơi thì chọn UUID phiên bản bảy hoặc ULID, hay Snowflake nếu muốn giữ tám byte và chịu quản lý mã máy. Tránh UUID phiên bản bốn làm khoá chính cho bảng ghi nhiều.',
      set: merge(show('cmp'), hide('p1', 'p2', 'p3', 'p4', 'p5', 'p6')),
    },
  ],

  keys: [
    'InnoDB xếp cả bảng theo khoá chính; khoá tăng dần thì dòng mới luôn vào trang cuối, ghi rất rẻ.',
    'UUIDv4 ngẫu nhiên gây page split, bảng tốn gần gấp đôi chỗ, và bảng lớn hơn RAM thì mỗi lần ghi kéo theo một lần đọc đĩa.',
    'Khoá 16 byte lặp lại trong mọi index phụ, làm index phình và RAM chứa được ít trang hơn.',
    'Snowflake tăng dần, 8 byte, nhưng cần quản lý mã máy và xử lý đồng hồ lùi.',
    'UUIDv7 và ULID sinh ở đâu cũng được mà vẫn gần tăng dần.',
  ],
  code: `-- MySQL 8: lưu UUID gọn trong 16 byte, giữ thứ tự thời gian
id BINARY(16) PRIMARY KEY      -- UUID_TO_BIN(uuid, 1)

-- PostgreSQL 18 có sẵn hàm uuidv7()
CREATE TABLE orders (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  ...
);

-- Theo dõi page split trong MySQL
SET GLOBAL innodb_monitor_enable = 'index_page_splits';
SELECT name, count FROM information_schema.innodb_metrics
WHERE name = 'index_page_splits';`,
  quiz: [
    {
      q: 'Vì sao UUIDv4 làm khoá chính InnoDB khiến việc ghi chậm dần khi bảng lớn?',
      a: ['UUID dài 36 ký tự nên mỗi lần so sánh khoá tốn CPU gấp nhiều lần', 'Giá trị ngẫu nhiên làm ghi rải khắp các trang, gây page split và đọc đĩa', 'InnoDB phải khoá cả bảng mỗi lần chèn khoá không theo thứ tự'],
      k: 1,
      why: 'Mỗi lần ghi chạm một trang ngẫu nhiên. Bảng lớn hơn RAM thì trang đó thường không có sẵn trong buffer pool.',
    },
    {
      q: 'Hai máy Snowflake bị cấp trùng mã máy cùng sinh ID trong một mili giây thì sao?',
      a: ['Có thể sinh ra ID trùng', 'Database tự phát hiện và sửa lại cho khỏi trùng', 'Không sao vì phần số thứ tự đã đủ phân biệt hai máy'],
      k: 0,
      why: 'Số thứ tự chỉ duy nhất trong một máy. Hai máy cùng mã có thể đếm ra cùng một số.',
    },
    {
      q: 'Dịch vụ của bạn chạy trên nhiều máy và cần tự sinh ID mà không hỏi database. Chọn kiểu nào là hợp lý nhất?',
      a: ['UUIDv4 sinh ở ứng dụng', 'UUIDv7 hoặc ULID', 'BIGINT tự tăng của database'],
      k: 1,
      why: 'UUIDv7 và ULID sinh được ở bất kỳ đâu, mà phần thời gian đứng đầu giữ cho việc ghi gần như tuần tự.',
    },
  ],
};
