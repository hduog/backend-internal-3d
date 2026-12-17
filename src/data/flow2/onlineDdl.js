// Online DDL trên bảng lớn: ALGORITHM của MySQL, pt-online-schema-change, gh-ost, và PostgreSQL.
// Viết lại từ tài liệu MySQL, Percona Toolkit, gh-ost và PostgreSQL, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

export const onlineDdl = {
  id: 'online-ddl',
  kind: 'flow',
  m: 'ops',
  map: [-8.9, -0.9, 1.1],
  title: 'Online DDL: gh-ost, pt-osc',
  sub: 'Đổi cấu trúc bảng 200 triệu dòng mà không dừng hệ thống: bảng bóng, chép từng khúc, theo kịp thay đổi và đổi tên trong chớp mắt.',
  min: 10,
  legend: ['req', 'data', 'msg', 'err'],
  legendNames: { req: 'Ghi từ ứng dụng', data: 'Chép dữ liệu', msg: 'Thay đổi được bám theo', err: 'Bị chặn hoặc trễ' },

  groups: [],

  nodes: [
    { id: 'app', icon: 'server', x: 110, y: 180, t: 'Ứng dụng', s: 'ghi orders liên tục' },
    { id: 'old', icon: 'db', x: 400, y: 180, t: 'orders', s: '200 triệu dòng' },
    { id: 'gh', icon: 'db', x: 720, y: 180, tint: '#2f6fd0', t: '_orders_gho', s: 'bảng bóng', o: 0 },
    { id: 'tool', icon: 'box', g: 'gear', tint: '#7c55c9', x: 560, y: 360, w: 210, h: 56, t: 'Công cụ chép', s: 'từng khúc 1000 dòng', o: 0 },
    { id: 'bl', icon: 'log', x: 220, y: 380, cap: 5, t: 'log', offs: false, arrow: true, items: [], o: 0 },
    { id: 'rep', icon: 'box', g: 'clock', tint: '#d98a12', x: 860, y: 380, w: 170, h: 54, t: 'Replica', s: 'độ trễ', o: 0 },
  ],

  links: [
    { id: 'La', a: 'app', b: 'old', k: 'req' },
    { id: 'Lc', a: 'old', b: 'tool', k: 'data', o: 0 },
    { id: 'Lg', a: 'tool', b: 'gh', k: 'data', o: 0 },
  ],

  steps: [
    {
      name: 'Thêm cột vào bảng khủng',
      tag: 'Vấn đề',
      head: 'ALTER trên bảng 200 triệu dòng: chặn ghi, replica trễ hàng giờ',
      say: 'Bảng orders có hai trăm triệu dòng, cần đổi kiểu một cột và thêm index. Chạy ALTER TABLE thẳng thì sao? Tuỳ loại thay đổi, MySQL có thể chép lại cả bảng và chặn ghi suốt mấy tiếng. Kể cả loại cho ghi song song, câu ALTER chạy ba tiếng trên primary thì sang replica cũng chạy ba tiếng, trong lúc đó replica đứng yên. Và không có nút tạm dừng.',
      set: { old: { st: 'bad', b: 'ALTER 3 giờ' }, app: { st: 'warn', b: 'chờ' } },
      go: [{ a: 'app', b: 'old', k: 'err', t: 'bị chặn', n: 1 }],
    },
    {
      name: 'Xây nhà bên cạnh',
      tag: 'Ví von',
      head: 'Xây nhà mới bên cạnh, chuyển đồ dần, cuối cùng đổi biển số',
      say: 'Hình dung phải sửa móng một căn nhà đang có người ở. Thay vì đuổi mọi người ra, ta xây một căn giống hệt ngay bên cạnh với móng mới. Chuyển đồ sang từng thùng một. Đồ nào trong nhà cũ vừa thay đổi thì sửa theo bên nhà mới. Khi hai nhà giống nhau, chỉ cần đổi biển số nhà trong một khoảnh khắc. Người đưa thư không hề biết.',
      set: { old: { st: undefined, b: undefined }, app: { st: undefined, b: undefined } },
    },
    {
      name: 'Thử cách sẵn có trước',
      tag: 'Cơ chế',
      head: 'MySQL: INSTANT, INPLACE, COPY. Luôn ghi rõ ALGORITHM',
      say: 'Trước khi dùng công cụ ngoài, hãy xem MySQL tự làm được không. Từ bản tám, thêm cột thường là INSTANT, chỉ sửa metadata, xong ngay. Thêm index là INPLACE, cho đọc ghi song song. Đổi kiểu cột thường phải COPY, chép lại cả bảng và chặn ghi. Luôn viết rõ ALGORITHM bằng INSTANT hoặc INPLACE và LOCK bằng NONE. Nếu MySQL không làm được theo cách đó, câu lệnh báo lỗi ngay thay vì âm thầm chép cả bảng.',
      set: { old: { st: 'ok', b: 'INSTANT?' } },
      note: [{ at: [720, 300], t: 'ALGORITHM=INSTANT, LOCK=NONE', tone: 'info', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Tạo bảng bóng',
      tag: 'Cơ chế',
      head: 'Tạo bảng mới rỗng với cấu trúc mới',
      say: 'Khi phải chép, gh ost và pt online schema change cùng một ý tưởng. Bước một: tạo một bảng bóng rỗng có cấu trúc giống orders, rồi ALTER bảng bóng đó. Bảng rỗng nên ALTER xong ngay. Ứng dụng vẫn ghi vào orders như thường, không biết gì.',
      set: merge(show('gh'), { old: { st: undefined, b: undefined }, gh: { st: 'ok', b: 'cấu trúc mới' } }),
    },
    {
      name: 'Chép từng khúc',
      tag: 'Cơ chế',
      head: 'Chép dữ liệu cũ sang theo từng khúc nhỏ',
      say: 'Bước hai: chép dữ liệu cũ sang bảng bóng theo khúc, mỗi khúc chừng một nghìn dòng theo khoá chính. Mỗi khúc là một giao dịch ngắn, khoá rất ít và rất nhanh. Giữa các khúc, công cụ có thể nghỉ, nên tải lên database nằm trong tầm kiểm soát.',
      set: merge(show('tool', 'Lc', 'Lg'), { tool: { st: 'ok', b: 'khúc 1/200000' } }),
      go: [
        { a: 'old', b: 'tool', k: 'data', t: '1000 dòng', n: 1 },
        { a: 'tool', b: 'gh', k: 'data', t: '1000 dòng', d: 500 },
      ],
    },
    {
      name: 'pt-osc: trigger',
      tag: 'Cơ chế',
      head: 'pt-osc: trigger chép mọi thay đổi mới sang bảng bóng',
      say: 'Trong lúc chép, ứng dụng vẫn ghi vào orders. Làm sao bảng bóng theo kịp? pt online schema change gắn ba trigger lên orders, cho INSERT, UPDATE và DELETE. Mỗi lần ứng dụng ghi, trigger ghi luôn sang bảng bóng trong cùng giao dịch. Đơn giản, nhưng mỗi lần ghi của ứng dụng giờ thành hai lần, và trigger chạy ngay trong giao dịch của ứng dụng.',
      set: { tool: { t: 'pt-osc', s: 'trigger trên orders', b: 'x2 lần ghi', st: 'warn' } },
      go: [
        { a: 'app', b: 'old', k: 'req', t: 'INSERT', n: 1 },
        { a: 'old', b: 'gh', k: 'msg', t: 'trigger', n: 2, d: 500 },
      ],
    },
    {
      name: 'gh-ost: đọc binlog',
      tag: 'Cơ chế',
      head: 'gh-ost: không trigger, đọc binlog rồi áp sang bảng bóng',
      say: 'gh ost chọn cách khác: không trigger nào cả. Nó đóng vai một replica, đọc binlog dạng row của MySQL, thấy thay đổi nào trên orders thì tự áp sang bảng bóng, xen kẽ với việc chép khúc. Ghi của ứng dụng không nặng thêm. Vì mọi việc nằm trong tay công cụ, nó có thể tạm dừng, chạy chậm lại, thậm chí chạy thử trên replica trước.',
      set: merge(show('bl'), { tool: { t: 'gh-ost', s: 'đọc binlog', b: 'không trigger', st: 'ok' }, bl: { items: [{ v: 'ins', k: 'msg' }, { v: 'upd', k: 'msg' }, { v: 'del', k: 'msg' }] } }),
      go: [
        { a: 'app', b: 'old', k: 'req', t: 'UPDATE', n: 1 },
        { a: 'bl', b: 'tool', k: 'msg', t: 'binlog', n: 2, d: 500 },
        { a: 'tool', b: 'gh', k: 'msg', t: 'áp', d: 900 },
      ],
    },
    {
      name: 'Tự giảm tốc',
      tag: 'Cơ chế',
      head: 'Replica trễ hay tải cao thì tự chậm lại',
      say: 'Chép hai trăm triệu dòng sinh ra rất nhiều binlog, và replica phải làm lại tất cả. gh ost theo dõi độ trễ của replica và tải của primary. Trễ quá ngưỡng, ví dụ một giây rưỡi, thì nó tạm ngừng chép cho replica đuổi kịp. Em cũng có thể ra lệnh dừng hẳn giữa giờ cao điểm rồi cho chạy tiếp ban đêm.',
      set: merge(show('rep'), { rep: { st: 'warn', b: 'trễ 1.5 s' }, tool: { st: 'warn', b: 'tạm ngừng' } }),
      go: [{ a: 'rep', b: 'tool', k: 'err', t: 'chậm lại', n: 1 }],
    },
    {
      name: 'Đổi tên trong chớp mắt',
      tag: 'Cơ chế',
      head: 'Cut-over: đổi tên hai bảng trong một câu',
      say: 'Khi bảng bóng đã đuổi kịp, tới bước cut over. Công cụ chạy một câu RENAME đổi tên hai bảng cùng lúc: orders thành bảng cũ, bảng bóng thành orders. Câu rename này nguyên tử, ứng dụng chỉ khựng trong một thoáng. Bảng cũ được giữ lại để quay lui nếu cần, rồi xoá sau.',
      set: merge(hide('bl', 'rep', 'Lc', 'Lg'), { tool: { st: 'ok', b: 'RENAME', s: 'cut-over' }, gh: { t: 'orders', s: 'cấu trúc mới', st: 'ok', b: 'đang dùng' }, old: { t: '_orders_del', s: 'giữ để quay lui', st: undefined } }),
      go: [{ a: 'app', b: 'gh', k: 'req', t: 'ghi tiếp', n: 1 }],
    },
    {
      name: 'Bẫy khi cut-over',
      tag: 'Lỗi hay gặp',
      head: 'Cut-over vẫn cần khoá metadata, khoá ngoại thì rắc rối',
      say: 'Ba bẫy cần biết. Một: câu rename vẫn cần metadata lock độc quyền. Có một giao dịch dài đang mở trên orders thì cut over đứng chờ, và chặn cả ứng dụng như bài long transaction. Hai: gh ost không hỗ trợ bảng có khoá ngoại; pt osc thì có, nhưng phải chọn cách xử lý khoá ngoại rất cẩn thận. Ba: cần dung lượng trống bằng cả một bảng nữa, cộng thêm binlog.',
      set: merge(show('rep'), { tool: { st: 'bad', b: 'chờ MDL' }, rep: { t: 'Khoá ngoại', s: 'gh-ost không hỗ trợ', st: 'bad', b: undefined } }),
      note: [{ at: [860, 300], t: 'Cần trống gấp đôi', tone: 'warn', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Còn PostgreSQL',
      tag: 'Cơ chế',
      head: 'PostgreSQL: nhiều thay đổi đã rẻ, chỉ cần đúng cách viết',
      say: 'Với PostgreSQL, nhiều thay đổi vốn đã rẻ. Thêm cột có giá trị mặc định cố định chỉ sửa metadata, từ bản mười một. Tạo index thì dùng CREATE INDEX CONCURRENTLY để không chặn ghi. Thêm ràng buộc thì thêm với NOT VALID trước, rồi VALIDATE sau, bước sau không chặn ghi. Riêng đổi kiểu cột thường phải viết lại cả bảng, lúc đó dùng mẫu expand contract: thêm cột mới, ghi song song, chép dần, đổi sang đọc cột mới, rồi bỏ cột cũ.',
      set: merge(hide('tool', 'rep'), { old: { t: 'orders', s: 'PostgreSQL', st: 'ok', b: 'CONCURRENTLY' }, gh: { o: 0 } }),
      note: [{ at: [720, 300], t: 'NOT VALID rồi VALIDATE', tone: 'ok', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Quy trình an toàn',
      tag: 'Cách sửa',
      head: 'Chạy thử, đặt ngưỡng, hẹn giờ cut-over',
      say: 'Quy trình nhiều đội dùng. Thử ALGORITHM INSTANT hoặc INPLACE trước. Phải chép thì chạy gh ost trên replica để thử, sau đó chạy thật với ngưỡng độ trễ, bật chế độ hoãn cut over để người chọn thời điểm đổi tên vào giờ thấp điểm. Trước cut over, kiểm tra không có giao dịch dài nào trên bảng. Kiểm tra số dòng hai bên. Giữ bảng cũ vài ngày rồi mới xoá.',
      set: merge(show('gh', 'tool'), { tool: { t: 'gh-ost', s: 'ngưỡng trễ 1.5 s', st: 'ok', b: 'hoãn cut-over' }, gh: { t: '_orders_gho', s: 'bảng bóng', st: 'ok', b: undefined }, old: { t: 'orders', s: '200 triệu dòng', st: undefined, b: undefined } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Bảng bóng, chép từng khúc, bám thay đổi, đổi tên',
      say: 'Tóm lại. Trên bảng lớn, đừng chạy ALTER mù. Thử INSTANT hoặc INPLACE với ALGORITHM ghi rõ. Phải chép bảng thì dùng gh ost hoặc pt online schema change: tạo bảng bóng, chép từng khúc, bám theo thay đổi bằng binlog hoặc trigger, rồi đổi tên trong chớp mắt. Nhớ là cut over vẫn cần metadata lock, nên giao dịch dài vẫn là kẻ thù.',
      set: merge(hide('tool'), { gh: { st: undefined }, old: { st: undefined } }),
    },
  ],

  keys: [
    'MySQL 8: thêm cột thường là INSTANT, thêm index là INPLACE, đổi kiểu cột thường là COPY. Ghi rõ ALGORITHM và LOCK=NONE để lỗi sớm thay vì âm thầm chép bảng.',
    'gh-ost và pt-osc: tạo bảng bóng, chép từng khúc theo khoá chính, bám thay đổi mới, cut-over bằng RENAME nguyên tử.',
    'pt-osc bám thay đổi bằng trigger (thêm tải ghi); gh-ost đọc binlog dạng row, có thể tạm dừng và tự giảm tốc theo độ trễ replica.',
    'Cut-over vẫn cần metadata lock độc quyền; gh-ost không hỗ trợ khoá ngoại; cần trống gấp đôi dung lượng bảng.',
    'PostgreSQL: CREATE INDEX CONCURRENTLY, ADD CONSTRAINT ... NOT VALID rồi VALIDATE, expand-contract khi phải đổi kiểu cột.',
  ],
  code: `-- MySQL: để database báo lỗi nếu không làm được theo cách nhẹ
ALTER TABLE orders ADD COLUMN note VARCHAR(255), ALGORITHM=INSTANT;
ALTER TABLE orders ADD INDEX idx_user (user_id), ALGORITHM=INPLACE, LOCK=NONE;

# gh-ost: có ngưỡng trễ, hoãn cut-over cho tới khi xoá file cờ
gh-ost --database=shop --table=orders \\
  --alter="MODIFY amount DECIMAL(14,2) NOT NULL" \\
  --max-lag-millis=1500 \\
  --postpone-cut-over-flag-file=/tmp/ghost.postpone \\
  --execute

-- PostgreSQL
CREATE INDEX CONCURRENTLY idx_orders_user ON orders(user_id);
ALTER TABLE orders ADD CONSTRAINT fk_user
  FOREIGN KEY (user_id) REFERENCES users(id) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT fk_user;`,
  quiz: [
    {
      q: 'Vì sao nên ghi rõ ALGORITHM=INSTANT hoặc INPLACE trong câu ALTER của MySQL?',
      a: ['Để câu lệnh chạy nhanh gấp đôi', 'Để báo lỗi ngay nếu MySQL phải chép bảng', 'Để replica bỏ qua câu ALTER này và không bị trễ'],
      k: 1,
      why: 'Không ghi rõ thì MySQL tự chọn cách được, kể cả COPY chặn ghi hàng giờ.',
    },
    {
      q: 'gh-ost bám các thay đổi mới trên bảng gốc bằng cách nào?',
      a: ['Đọc binlog dạng row như một replica', 'Gắn trigger cho INSERT, UPDATE, DELETE', 'Chặn ghi ngắn sau mỗi khúc dữ liệu'],
      k: 0,
      why: 'Không trigger nên ghi của ứng dụng không nặng thêm, và công cụ tự kiểm soát nhịp áp dụng.',
    },
    {
      q: 'Bước cut-over của gh-ost và pt-osc là gì?',
      a: ['Xoá bảng cũ rồi tạo lại từ bảng bóng', 'Chép nốt phần còn lại trong một giao dịch lớn', 'Đổi tên hai bảng trong một câu RENAME'],
      k: 2,
      why: 'RENAME nguyên tử nên ứng dụng chỉ khựng một thoáng, bảng cũ được giữ để quay lui.',
    },
    {
      q: 'Nhược điểm chính của cách dùng trigger trong pt-osc?',
      a: ['Không chạy được trên MySQL từ bản 8 trở đi nữa', 'Mỗi lần ghi của ứng dụng thành hai lần ghi', 'Không xử lý được câu DELETE'],
      k: 1,
      why: 'Trigger chạy trong chính giao dịch của ứng dụng, nên làm chậm mọi lần ghi.',
    },
    {
      q: 'Vì sao cut-over vẫn có thể làm treo ứng dụng?',
      a: ['Vì RENAME phải chép lại toàn bộ bảng', 'Vì gh-ost tắt binlog trong lúc đổi tên', 'Vì RENAME cần metadata lock độc quyền'],
      k: 2,
      why: 'Một giao dịch dài trên bảng làm RENAME chờ, và mọi câu đến sau xếp hàng theo.',
    },
    {
      q: 'Chạy ALTER ba giờ trên primary ảnh hưởng replica thế nào?',
      a: ['Replica cũng chạy ba giờ, trễ suốt thời gian đó', 'Replica bỏ qua câu ALTER cho nhẹ', 'Replica chạy song song nhiều luồng nên chỉ mất vài phút'],
      k: 0,
      why: 'Câu DDL được làm lại trên replica như một khối, các thay đổi sau nó phải đợi.',
    },
    {
      q: 'gh-ost thấy replica trễ vượt ngưỡng --max-lag-millis thì làm gì?',
      a: ['Báo lỗi và xoá bảng bóng', 'Tạm ngừng chép cho tới khi replica đuổi kịp', 'Chuyển sang dùng trigger thay cho binlog'],
      k: 1,
      why: 'Tự giảm tốc giữ cho replica không bị bỏ xa trong lúc chép bảng lớn.',
    },
    {
      q: 'Giới hạn nào của gh-ost cần kiểm tra trước khi dùng?',
      a: ['Không chạy được với bảng trên 100 triệu dòng', 'Không dùng được khi bật GTID', 'Không hỗ trợ bảng có khoá ngoại'],
      k: 2,
      why: 'Bảng có khoá ngoại phải chọn cách khác, ví dụ pt-osc với tuỳ chọn khoá ngoại phù hợp.',
    },
    {
      q: 'Trên PostgreSQL, tạo index cho bảng đang có tải ghi thế nào cho an toàn?',
      a: ['CREATE INDEX CONCURRENTLY', 'CREATE INDEX rồi VACUUM FULL', 'Dùng gh-ost cho PostgreSQL'],
      k: 0,
      why: 'CONCURRENTLY không chặn ghi, đổi lại chạy lâu hơn và có thể để lại index lỗi nếu thất bại.',
    },
    {
      q: 'Thêm khoá ngoại trên bảng lớn PostgreSQL mà không chặn ghi lâu, làm sao?',
      a: ['Tắt kiểm tra khoá ngoại cho toàn bộ database rồi bật lại sau', 'Thêm với NOT VALID, sau đó VALIDATE CONSTRAINT', 'Tạo khoá ngoại trên replica trước'],
      k: 1,
      why: 'NOT VALID chỉ kiểm tra dòng mới; VALIDATE kiểm tra dòng cũ mà không chặn ghi.',
    },
    {
      q: 'Mẫu expand-contract khi đổi kiểu cột gồm những bước nào?',
      a: ['Đổi kiểu ngay rồi sửa code cho khớp sau', 'Khoá bảng, đổi kiểu, mở khoá trong giờ thấp điểm', 'Thêm cột mới, ghi song song, chép dần, đổi đọc, bỏ cột cũ'],
      k: 2,
      why: 'Mỗi bước nhỏ và quay lui được, không có lúc nào cần viết lại cả bảng dưới khoá.',
    },
    {
      q: 'Trước khi chạy gh-ost trên bảng 500 GB, cần chắc chắn điều gì về đĩa?',
      a: ['Còn trống ít nhất bằng một bảng nữa, cộng binlog', 'Ổ đĩa của máy chủ là SSD chứ không phải ổ HDD cũ', 'Đã tắt binlog để tiết kiệm chỗ'],
      k: 0,
      why: 'Bảng bóng là một bản sao đầy đủ, và việc chép sinh thêm rất nhiều binlog.',
    },
  ],

  practice: {
    why: 'Bảng lớn nhất thường cũng là bảng quan trọng nhất, và nó sẽ cần đổi cấu trúc. Một câu ALTER chạy sai cách có thể chặn ghi hàng giờ hoặc làm replica trễ cả buổi; chọn đúng cách giúp thay đổi diễn ra giữa ngày mà không ai để ý.',
    scene: 'Bảng payments trên MySQL có 300 triệu dòng, cột amount đang là DECIMAL(10,2) và sắp tràn cho khách doanh nghiệp. Cần đổi sang DECIMAL(14,2) và thêm index theo merchant_id, trong khi hệ thống nhận thanh toán 24/7.',
    how: [
      'Thử từng thay đổi với ALGORITHM=INSTANT hoặc INPLACE, LOCK=NONE; cái nào báo lỗi mới đưa sang công cụ.',
      'Chạy gh-ost với --test-on-replica trước, đo thời gian và độ trễ, kiểm tra số dòng hai bảng.',
      'Chạy thật với --max-lag-millis, giới hạn theo tải, và hoãn cut-over bằng file cờ để chọn giờ thấp điểm.',
      'Trước cut-over: tìm và xử lý giao dịch dài trên bảng; sau cut-over giữ bảng cũ vài ngày rồi mới xoá.',
    ],
    code: `# Chạy thử trên replica, không đụng primary
gh-ost --host=replica-1 --database=pay --table=payments \\
  --alter="MODIFY amount DECIMAL(14,2) NOT NULL, ADD INDEX idx_merchant(merchant_id)" \\
  --test-on-replica --execute

# Chạy thật: tự giảm tốc, hoãn cut-over
gh-ost --host=primary --database=pay --table=payments \\
  --alter="MODIFY amount DECIMAL(14,2) NOT NULL, ADD INDEX idx_merchant(merchant_id)" \\
  --max-lag-millis=1500 --max-load=Threads_running=30 \\
  --postpone-cut-over-flag-file=/tmp/payments.postpone --execute
# Giờ thấp điểm: rm /tmp/payments.postpone`,
    mistakes: [
      'Chạy ALTER không ghi ALGORITHM, MySQL lặng lẽ chọn COPY và chặn ghi suốt nhiều giờ.',
      'Cut-over đúng giờ cao điểm khi có job báo cáo đang giữ giao dịch dài trên bảng.',
      'Quên rằng bảng bóng cần dung lượng bằng cả bảng, ổ đầy giữa chừng làm hỏng cả lần chạy.',
    ],
  },
};
