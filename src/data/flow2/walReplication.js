// WAL và replication: ghi nhật ký trước, checkpoint, phục hồi sau sự cố, replica trễ và các bẫy khi failover.
// Viết lại từ tài liệu PostgreSQL và MySQL, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const W = (n, tone) => Array.from({ length: n }, (_, i) => ({ v: 'r' + (i + 1), tone: tone && i >= n - 2 ? tone : undefined, k: 'data' }));

export const walReplication = {
  id: 'wal-replication',
  kind: 'flow',
  m: 'ops',
  map: [-10, -1.8, 1.3],
  title: 'WAL và replication',
  sub: 'Commit xong trong 2 mili giây mà mất điện vẫn không mất dữ liệu. Replica trễ, đọc lại thấy dữ liệu cũ, và failover làm mất giao dịch đã commit.',
  min: 10,
  legend: ['req', 'data', 'read', 'err'],
  legendNames: { req: 'Ghi từ ứng dụng', data: 'Bản ghi WAL', read: 'Đọc', err: 'Trễ hoặc mất' },

  groups: [],

  nodes: [
    { id: 'app', icon: 'server', x: 110, y: 180, t: 'Ứng dụng', s: 'UPDATE rồi COMMIT' },
    { id: 'mem', icon: 'box', g: 'rows', tint: '#2f6fd0', x: 420, y: 150, w: 210, h: 56, t: 'Trang trong RAM', s: 'shared buffers' },
    { id: 'wal', icon: 'log', x: 420, y: 285, cap: 6, t: 'WAL', offs: false, arrow: false, items: [] },
    { id: 'dsk', icon: 'disk', x: 420, y: 405, t: 'File dữ liệu', s: 'ghi sau', o: 0 },
    { id: 'usr', icon: 'client', x: 820, y: 140, t: 'Người dùng', s: 'xem lại hồ sơ', o: 0 },
    { id: 'rep', icon: 'db', x: 820, y: 300, tint: '#1a9a8a', t: 'Replica', o: 0 },
    { id: 'slot', icon: 'box', g: 'log', tint: '#d8453f', x: 120, y: 410, w: 200, h: 54, t: 'Replication slot', s: 'giữ WAL chờ người đọc', o: 0 },
  ],

  links: [
    { id: 'Lw', a: 'mem', b: 'wal', k: 'data', o: 0 },
    { id: 'Lr', a: 'wal', b: 'rep', k: 'data', o: 0 },
  ],

  steps: [
    {
      name: 'Hai câu hỏi',
      tag: 'Vấn đề',
      head: 'Commit mất 2 mili giây, mất điện ngay sau đó thì sao?',
      say: 'Hai câu hỏi hay gặp khi phỏng vấn. Một: COMMIT trả về trong hai mili giây, nhưng ghi một trang dữ liệu ngẫu nhiên xuống đĩa thường lâu hơn thế. Vậy nếu mất điện ngay sau khi nhận OK, dữ liệu có mất không? Hai: người dùng đổi ảnh đại diện, tải lại trang thì vẫn thấy ảnh cũ. Cả hai đều xoay quanh một thứ: write ahead log, gọi tắt là WAL.',
      set: { app: { st: 'warn', b: 'OK sau 2 ms' } },
      note: [{ at: [640, 205], t: 'Mất điện ngay sau OK thì sao?', tone: 'info', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Sổ nhật ký và sổ cái',
      tag: 'Ví von',
      head: 'Ghi nhật ký trước, cập nhật sổ cái sau',
      say: 'Hình dung một thủ quỹ. Mỗi khoản thu chi, anh ghi ngay một dòng vào sổ nhật ký, viết nối tiếp ở cuối, rất nhanh. Còn sổ cái chia theo từng tài khoản thì để cuối ngày mới cập nhật. Lỡ sổ cái bị ướt, chỉ cần lật nhật ký ra ghi lại. Chi nhánh khác muốn có sổ giống hệt, chỉ cần nhận bản sao của nhật ký rồi chép theo.',
      set: { app: { st: undefined, b: undefined } },
    },
    {
      name: 'Sửa trang và ghi WAL',
      tag: 'Cơ chế',
      head: 'UPDATE sửa trang trong RAM và ghi một bản ghi WAL',
      say: 'Khi em UPDATE, database sửa trang dữ liệu ngay trong bộ nhớ. Trang đó giờ khác với bản trên đĩa, gọi là trang bẩn. Đồng thời nó ghi một bản ghi WAL mô tả thay đổi: trang nào, chỗ nào, giá trị mới là gì. WAL là một file chỉ ghi nối vào cuối.',
      set: merge(show('Lw'), { mem: { st: 'warn', b: 'trang bẩn' }, wal: { items: W(1) } }),
      go: [
        { a: 'app', b: 'mem', k: 'req', t: 'UPDATE', n: 1 },
        { a: 'mem', b: 'wal', k: 'data', t: 'bản ghi', n: 2, d: 500 },
      ],
    },
    {
      name: 'COMMIT ép WAL xuống đĩa',
      tag: 'Cơ chế',
      head: 'COMMIT chỉ chờ WAL được ghi chắc xuống đĩa',
      say: 'Khi em COMMIT, database ép phần WAL đó xuống đĩa bằng fsync, rồi mới trả OK. Trang dữ liệu vẫn nằm trong RAM, chưa ghi. Ghi nối vào cuối một file nhanh hơn nhiều so với ghi ngẫu nhiên nhiều trang. Thêm nữa, nhiều giao dịch commit cùng lúc được gom chung một lần fsync, gọi là group commit. Đó là lý do commit nhanh mà vẫn bền.',
      set: merge(show('dsk'), { wal: { items: W(3), st: 'ok', b: 'fsync' }, app: { st: 'ok', b: 'OK' }, dsk: { b: 'chưa ghi' } }),
      go: [
        { a: 'wal', b: 'dsk', k: 'data', t: 'fsync WAL', n: 1 },
        { a: 'wal', b: 'app', k: 'res', t: 'OK', n: 2, d: 500 },
      ],
    },
    {
      name: 'Checkpoint',
      tag: 'Cơ chế',
      head: 'Checkpoint ghi trang bẩn xuống file dữ liệu',
      say: 'Định kỳ, tiến trình checkpoint đi ghi các trang bẩn xuống file dữ liệu. Sau một checkpoint, phần WAL cũ hơn không còn cần cho việc phục hồi và có thể được tái sử dụng. Checkpoint thưa thì ghi ít hơn nhưng phục hồi lâu hơn. Ngay sau checkpoint, lần đầu sửa mỗi trang phải ghi cả trang vào WAL, nên dung lượng WAL thường nhảy lên ngay sau mỗi checkpoint.',
      set: { mem: { st: 'ok', b: 'đã sạch' }, dsk: { st: 'ok', b: 'checkpoint' }, wal: { items: W(3), st: undefined, b: undefined }, app: { st: undefined, b: undefined } },
      go: [{ a: 'mem', b: 'dsk', k: 'data', t: 'trang bẩn', n: 1 }],
    },
    {
      name: 'Mất điện và phục hồi',
      tag: 'Cơ chế',
      head: 'Khởi động lại: đọc WAL từ checkpoint cuối, làm lại',
      say: 'Giờ mất điện. Mọi thứ trong RAM biến mất, kể cả trang bẩn chưa kịp ghi. Khi khởi động lại, database đọc WAL từ checkpoint gần nhất và làm lại từng thay đổi. Giao dịch đã commit thì WAL đã nằm trên đĩa, nên được khôi phục đủ. MySQL InnoDB làm giống hệt với redo log. Riêng binlog của MySQL là một nhật ký khác, dùng cho replication.',
      set: { mem: { st: 'bad', b: 'mất hết', s: 'mất điện' }, dsk: { st: 'warn', b: 'làm lại từ WAL' }, wal: { st: 'ok', b: 'còn trên đĩa' } },
      go: [{ a: 'wal', b: 'mem', k: 'data', t: 'replay', n: 1 }],
      note: [{ at: [640, 205], t: 'Đã commit thì không mất', tone: 'ok', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Đổi bền lấy nhanh',
      tag: 'Lỗi hay gặp',
      head: 'Tắt fsync khi commit: nhanh hơn nhưng có thể mất vài giao dịch cuối',
      say: 'Có những cấu hình cho commit trả OK trước khi WAL xuống đĩa: synchronous commit bằng off ở PostgreSQL, hoặc innodb flush log at trx commit bằng hai ở MySQL. Ghi nhanh hơn hẳn. Đổi lại, mất điện có thể làm mất những giao dịch commit trong khoảng một giây cuối, dù dữ liệu không bị hỏng. Hợp với log hay số liệu thống kê, không hợp với tiền.',
      set: { mem: { st: undefined, b: undefined, s: 'shared buffers' }, dsk: { st: undefined, b: undefined }, wal: { st: 'warn', b: 'chưa fsync', items: W(4, 'warn') }, app: { st: 'warn', b: 'OK sớm' } },
      note: [{ at: [640, 205], t: 'Có thể mất ~1 giây cuối', tone: 'warn', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Replica chép theo WAL',
      tag: 'Cơ chế',
      head: 'Primary gửi WAL sang replica, replica làm lại y hệt',
      say: 'Replication dựa trên chính nhật ký này. PostgreSQL gửi luồng WAL sang replica, MySQL gửi các sự kiện binlog. Replica nhận và làm lại theo đúng thứ tự, nên dữ liệu giống primary. Mặc định là bất đồng bộ: primary trả OK cho ứng dụng mà không đợi replica nhận được.',
      set: merge(show('rep', 'Lr'), { app: { st: undefined, b: undefined }, wal: { st: undefined, b: undefined, items: W(5) }, rep: { st: 'ok', b: 'làm lại WAL' } }),
      go: [
        { a: 'wal', b: 'rep', k: 'data', t: 'WAL', n: 1 },
        { a: 'wal', b: 'rep', k: 'data', t: 'WAL', d: 300 },
      ],
    },
    {
      name: 'Đọc lại thấy dữ liệu cũ',
      tag: 'Lỗi hay gặp',
      head: 'Ghi vào primary, đọc từ replica đang trễ',
      say: 'Người dùng đổi ảnh đại diện, lệnh ghi vào primary. Trang tải lại, lệnh đọc được chuyển sang replica cho nhẹ primary. Nhưng replica đang trễ ba trăm mili giây, chưa làm tới bản ghi đó, nên trả ảnh cũ. Cách sửa: sau khi ghi, đọc của chính người đó đi vào primary trong vài giây. Hoặc chỉ đọc từ replica khi nó đã làm tới vị trí WAL của lần ghi, dùng LSN ở PostgreSQL hay GTID ở MySQL.',
      set: merge(show('usr'), { usr: { st: 'bad', b: 'ảnh cũ' }, rep: { st: 'warn', b: 'trễ 300 ms' } }),
      go: [
        { a: 'app', b: 'mem', k: 'req', t: 'đổi ảnh', n: 1 },
        { a: 'rep', b: 'usr', k: 'read', t: 'ảnh cũ', n: 2, d: 500 },
      ],
    },
    {
      name: 'Failover mất giao dịch',
      tag: 'Lỗi hay gặp',
      head: 'Primary chết trước khi WAL tới replica',
      say: 'Bẫy lớn hơn. Primary vừa trả OK cho một đơn hàng, chưa kịp gửi WAL thì chết. Replica được nâng lên làm primary mới, và đơn hàng đó không tồn tại. Muốn không mất, dùng replication đồng bộ: PostgreSQL với synchronous standby names, MySQL với semi sync. Commit phải đợi ít nhất một replica xác nhận. Cái giá là mỗi commit chậm thêm một vòng mạng, và cần nghĩ trước chuyện gì xảy ra khi replica đồng bộ chết.',
      set: merge(hide('usr'), { mem: { st: 'bad', b: 'primary chết' }, wal: { items: W(6, 'bad'), st: 'bad', b: 'chưa gửi' }, rep: { st: 'warn', b: 'lên primary' } }),
      go: [{ a: 'wal', b: 'rep', k: 'err', t: 'không tới', n: 1 }],
      note: [{ at: [640, 205], t: 'Đã trả OK nhưng mất', tone: 'bad', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Vì sao replica trễ',
      tag: 'Lỗi hay gặp',
      head: 'Giao dịch khổng lồ, áp dụng một luồng, truy vấn dài trên replica',
      say: 'Replica trễ thường vì ba lý do. Một: một giao dịch khổng lồ, như UPDATE mười triệu dòng, phải làm lại cả khối trên replica. Hai: replica áp dụng thay đổi bằng một luồng trong khi primary ghi bằng nhiều luồng; MySQL có replica parallel workers để chạy song song. Ba: ở PostgreSQL, truy vấn dài trên replica có thể bắt việc làm lại WAL phải đợi, hoặc bị huỷ.',
      set: { mem: { st: undefined, b: undefined }, wal: { st: undefined, b: undefined, items: W(6) }, rep: { st: 'bad', b: 'trễ 40 giây' } },
      go: [{ a: 'wal', b: 'rep', k: 'err', t: 'khối lớn', n: 1 }],
    },
    {
      name: 'Slot bị bỏ quên',
      tag: 'Lỗi hay gặp',
      head: 'Replication slot không ai đọc: WAL đầy ổ đĩa',
      say: 'Ở PostgreSQL, replica hoặc công cụ CDC như Debezium thường dùng replication slot. Slot bảo primary giữ WAL cho tới khi người đọc xác nhận đã nhận. Nếu người đọc chết hoặc bị gỡ mà slot vẫn còn, WAL cứ tích lại, vài ngày sau ổ đĩa đầy và primary ngừng nhận ghi. Đặt max slot wal keep size để có giới hạn, và xoá slot không còn dùng.',
      set: merge(show('slot'), { slot: { st: 'bad', b: 'ổ đầy' }, rep: { st: 'bad', b: 'đã gỡ' }, wal: { st: 'bad', b: 'tích lại', items: W(6, 'bad') }, dsk: { st: 'bad', b: '100%' } }),
      go: [{ a: 'slot', b: 'wal', k: 'err', t: 'giữ lại', n: 1 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đo độ trễ và WAL bị giữ',
      say: 'Cách theo dõi. Ở PostgreSQL, pg stat replication cho biết write lag, flush lag và replay lag của từng replica. pg replication slots kèm hàm pg wal lsn diff cho biết mỗi slot đang giữ bao nhiêu WAL. Ở MySQL, SHOW REPLICA STATUS có Seconds Behind Source, nhưng con số này có thể sai khi luồng nhận bị đứt, nên nhiều đội dùng bảng nhịp tim ghi mỗi giây để đo thật. Đặt cảnh báo cho cả độ trễ lẫn dung lượng WAL.',
      set: merge(hide('slot'), { slot: { st: undefined, b: undefined }, rep: { st: 'warn', b: 'replay_lag' }, wal: { st: 'warn', b: 'lsn diff', items: W(4) }, dsk: { st: undefined, b: undefined } }),
      note: [{ at: [640, 205], t: 'pg_stat_replication', tone: 'info', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'WAL làm commit vừa nhanh vừa bền, và là gốc của replication',
      say: 'Tóm lại. Database ghi nhật ký WAL trước, ép xuống đĩa lúc commit, còn trang dữ liệu thì ghi sau qua checkpoint. Mất điện thì làm lại WAL. Replica chép theo WAL, mặc định bất đồng bộ nên có thể trễ, đọc lại thấy dữ liệu cũ, và failover có thể mất giao dịch đã commit. Chọn đồng bộ hay bất đồng bộ là chọn giữa độ trễ và rủi ro mất dữ liệu.',
      set: { rep: { st: undefined, b: undefined }, wal: { st: undefined, b: undefined }, app: { st: undefined, b: undefined } },
    },
  ],

  keys: [
    'Commit chỉ chờ WAL được fsync; trang dữ liệu được ghi sau bởi checkpoint. Ghi nối tiếp và group commit làm commit nhanh.',
    'Sau sự cố, database làm lại WAL từ checkpoint cuối; giao dịch đã commit không mất.',
    'synchronous_commit=off hoặc innodb_flush_log_at_trx_commit=2: nhanh hơn nhưng có thể mất khoảng một giây giao dịch cuối.',
    'Replica mặc định bất đồng bộ: đọc lại thấy dữ liệu cũ, failover có thể mất giao dịch đã trả OK.',
    'Replication slot không ai đọc giữ WAL mãi; giới hạn bằng max_slot_wal_keep_size và theo dõi.',
  ],
  code: `-- PostgreSQL: độ trễ từng replica
SELECT application_name, write_lag, flush_lag, replay_lag
FROM pg_stat_replication;

-- Slot đang giữ bao nhiêu WAL
SELECT slot_name, active,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained
FROM pg_replication_slots;

-- Giới hạn WAL mà slot được giữ (PostgreSQL 13+)
ALTER SYSTEM SET max_slot_wal_keep_size = '50GB';

-- MySQL: trạng thái replica
SHOW REPLICA STATUS\\G   -- Seconds_Behind_Source, Replica_SQL_Running`,
  quiz: [
    {
      q: 'Khi COMMIT, database chắc chắn đã ghi gì xuống đĩa?',
      a: ['Toàn bộ các trang dữ liệu vừa sửa', 'Bản ghi WAL của giao dịch đó', 'Cả trang dữ liệu lẫn index liên quan'],
      k: 1,
      why: 'Chỉ WAL cần xuống đĩa lúc commit; trang dữ liệu được ghi sau, mất thì làm lại từ WAL.',
    },
    {
      q: 'Vì sao ghi WAL nhanh hơn ghi thẳng các trang dữ liệu?',
      a: ['WAL được nén mạnh nên nhỏ hơn nhiều', 'WAL nằm hẳn trên RAM nên không cần chờ ghi xuống đĩa', 'WAL chỉ ghi nối vào cuối, và gom nhiều commit'],
      k: 2,
      why: 'Ghi tuần tự cộng group commit rẻ hơn nhiều so với ghi ngẫu nhiên từng trang.',
    },
    {
      q: 'Người dùng đổi ảnh rồi tải lại vẫn thấy ảnh cũ. Nguyên nhân hay gặp?',
      a: ['Đọc từ replica chưa làm tới lần ghi đó', 'Primary chưa fsync WAL của lần ghi', 'Checkpoint chưa chạy nên dữ liệu chưa có'],
      k: 0,
      why: 'Replica bất đồng bộ có độ trễ; lần đọc ngay sau khi ghi dễ rơi vào khoảng trễ đó.',
    },
    {
      q: 'Primary chết ngay sau khi trả OK, replica lên thay. Với replication bất đồng bộ, đơn hàng đó?',
      a: ['Luôn còn vì đã commit trên primary', 'Có thể mất nếu WAL chưa kịp gửi đi', 'Được replica tự lấy lại từ ứng dụng'],
      k: 1,
      why: 'Bất đồng bộ nghĩa là primary không đợi replica nhận trước khi trả OK.',
    },
    {
      q: 'innodb_flush_log_at_trx_commit = 2 đổi lấy tốc độ bằng rủi ro gì?',
      a: ['Dữ liệu trên đĩa có thể bị hỏng tới mức không đọc được nữa', 'Replica sẽ không nhận được thay đổi', 'Mất điện có thể mất khoảng một giây commit cuối'],
      k: 2,
      why: 'Log chỉ được ghi vào bộ đệm hệ điều hành mỗi lần commit, fsync khoảng mỗi giây.',
    },
    {
      q: 'Replication slot của một công cụ CDC đã bị gỡ mà slot vẫn còn. Hậu quả?',
      a: ['Primary giữ WAL mãi, ổ đĩa đầy dần', 'Replica khác bị ngắt kết nối ngay', 'Không sao, slot tự hết hạn sau một giờ'],
      k: 0,
      why: 'Slot giữ WAL cho tới khi người đọc xác nhận; không ai đọc thì WAL không bao giờ được xoá.',
    },
    {
      q: 'Sau khi khởi động lại vì mất điện, database phục hồi bằng cách nào?',
      a: ['Đọc lại toàn bộ dữ liệu từ bản sao lưu đêm qua', 'Làm lại WAL từ checkpoint gần nhất', 'Hỏi lại replica phần dữ liệu bị thiếu'],
      k: 1,
      why: 'Mọi thay đổi từ checkpoint cuối đều có trong WAL trên đĩa.',
    },
    {
      q: 'Replication đồng bộ (semi-sync, synchronous_standby_names) có cái giá gì?',
      a: ['Replica không còn dùng để đọc được', 'Primary phải tắt group commit', 'Mỗi commit chậm thêm một vòng mạng'],
      k: 2,
      why: 'Commit phải đợi ít nhất một replica xác nhận đã nhận WAL.',
    },
    {
      q: 'Một UPDATE mười triệu dòng trong một giao dịch ảnh hưởng replica thế nào?',
      a: ['Replica trễ lớn vì phải làm lại cả khối', 'Replica bỏ qua để giữ độ trễ thấp', 'Replica chia nhỏ ra và làm song song ngay'],
      k: 0,
      why: 'Thay đổi chỉ hiện trên replica khi cả giao dịch được làm lại xong.',
    },
    {
      q: 'Muốn đọc từ replica mà vẫn thấy lần ghi của mình, có thể làm gì?',
      a: ['Tăng số replica lên gấp đôi', 'Chờ replica làm tới LSN hoặc GTID của lần ghi', 'Tắt checkpoint trên primary để replica chạy kịp'],
      k: 1,
      why: 'Biết vị trí WAL của lần ghi thì kiểm tra được replica đã làm tới đó chưa.',
    },
    {
      q: 'Vì sao dung lượng WAL thường tăng vọt ngay sau checkpoint?',
      a: ['Checkpoint xoá WAL cũ rồi ghi lại toàn bộ', 'Replica yêu cầu gửi lại từ đầu', 'Lần đầu sửa mỗi trang phải ghi cả trang vào WAL'],
      k: 2,
      why: 'Full page write chống trang bị ghi dở; nó chỉ cần cho lần sửa đầu tiên sau mỗi checkpoint.',
    },
    {
      q: 'Trong MySQL, nhật ký nào dùng để gửi thay đổi sang replica?',
      a: ['Binlog', 'Redo log của InnoDB', 'Undo log'],
      k: 0,
      why: 'Redo log dùng cho phục hồi sau sự cố; binlog dùng cho replication và khôi phục theo thời điểm.',
    },
  ],

  practice: {
    why: 'Hầu hết hệ thống có tải đọc lớn đều thêm replica, và gần như chắc chắn sẽ gặp lỗi "vừa sửa xong mà không thấy". Hiểu WAL và độ trễ giúp em quyết định truy vấn nào được đọc replica, và biết mình đang chấp nhận mất bao nhiêu dữ liệu khi failover.',
    scene: 'Một app thương mại điện tử dùng PostgreSQL một primary và hai replica. Mọi câu SELECT được chuyển sang replica. Khách đặt hàng xong, trang "Đơn của tôi" thỉnh thoảng không hiện đơn vừa đặt; khách bấm đặt lại và bị trừ tiền hai lần.',
    how: [
      'Tách luồng: đọc ngay sau khi ghi (trang xác nhận, trang hồ sơ vừa sửa) đi primary; báo cáo, tìm kiếm, danh sách công khai đi replica.',
      'Lưu LSN của lần ghi cuối vào phiên người dùng; chỉ đọc replica khi pg_last_wal_replay_lsn() đã vượt LSN đó.',
      'Theo dõi replay_lag và dung lượng WAL bị slot giữ; đặt max_slot_wal_keep_size.',
      'Dữ liệu tiền dùng replication đồng bộ tới ít nhất một replica; chấp nhận commit chậm hơn một chút.',
    ],
    code: `-- Sau khi ghi: lấy vị trí WAL hiện tại
SELECT pg_current_wal_lsn();          -- lưu vào phiên, ví dụ 0/3A2B1C8

-- Trước khi đọc từ replica: đã làm tới đó chưa?
SELECT pg_last_wal_replay_lsn() >= '0/3A2B1C8'::pg_lsn AS caught_up;

-- Commit chờ một replica xác nhận
ALTER SYSTEM SET synchronous_standby_names = 'ANY 1 (replica_a, replica_b)';
ALTER SYSTEM SET synchronous_commit = 'on';`,
    mistakes: [
      'Chuyển mọi SELECT sang replica bằng một cấu hình chung, kể cả trang xác nhận ngay sau khi ghi.',
      'Tin Seconds_Behind_Source bằng 0 là hết trễ, trong khi luồng nhận đã đứt.',
      'Tạo replication slot để thử Debezium rồi quên xoá, vài tuần sau ổ đĩa primary đầy.',
    ],
  },
};
