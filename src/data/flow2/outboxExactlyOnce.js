// Outbox và exactly-once: ghi hai nơi, bảng outbox cùng giao dịch, relay polling hoặc CDC, thứ tự, consumer idempotent, giao dịch Kafka.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const M = (...vs) => vs.map((v) => (typeof v === 'string' ? { v, k: 'msg' } : v));
const ok = (v) => ({ v, tone: 'ok' });
const bad = (v) => ({ v, tone: 'bad' });
const warn = (v) => ({ v, tone: 'warn' });

const O = {
  one: [{ c: ['e1', 'tao don', 'chua'], tone: 'warn' }],
  sent: [
    { c: ['e1', 'tao don', 'roi'], tone: 'ok' },
    { c: ['e2', 'thanh toan', 'chua'], tone: 'warn' },
  ],
  resend: [
    { c: ['e1', 'tao don', 'roi'] },
    { c: ['e2', 'thanh toan', 'chua'], tone: 'bad' },
  ],
  order: [
    { c: ['e1', 'tao don', 'chua'] },
    { c: ['e2', 'huy don', 'chua'] },
  ],
  done: [
    { c: ['e1', 'tao don', 'roi'], tone: 'ok' },
    { c: ['e2', 'thanh toan', 'roi'], tone: 'ok' },
  ],
};

export const outboxExactlyOnce = {
  id: 'outbox-exactly-once',
  kind: 'flow',
  m: 'kafka',
  map: [7.4, 2.6, 1.1],
  title: 'Outbox và exactly-once',
  sub: 'Lưu đơn thành công nhưng gửi sự kiện sang Kafka thất bại, kho không bao giờ biết có đơn. Bảng outbox ghi cùng giao dịch, relay bằng polling hoặc CDC, giữ thứ tự, consumer chịu được trùng, và exactly-once của Kafka thật ra bao được tới đâu.',
  min: 12,
  legend: ['req', 'data', 'msg', 'err'],
  legendNames: { req: 'Request', data: 'Ghi database', msg: 'Sự kiện', err: 'Lỗi / lệch' },

  groups: [],

  nodes: [
    { id: 'sv', icon: 'server', x: 130, y: 160, t: 'Dịch vụ đơn hàng', s: 'POST /orders' },
    { id: 'db', icon: 'db', x: 480, y: 160, t: 'Database', s: 'bảng orders' },
    { id: 'kf', icon: 'log', x: 820, y: 160, s: 'Kafka: topic orders', cap: 4, items: [] },
    { id: 'wh', icon: 'box', g: 'box', tint: '#2f6fd0', x: 130, y: 390, w: 200, h: 56, t: 'Dịch vụ kho', s: 'giữ hàng khi có đơn' },
    { id: 'ob', icon: 'table', x: 480, y: 390, cw: 86, cols: ['id', 'loai', 'gui'], rows: O.one, t: 'outbox', o: 0 },
    { id: 'rl', icon: 'box', g: 'send', tint: '#0e8f9e', x: 820, y: 390, w: 200, h: 56, t: 'Relay', s: 'outbox sang Kafka', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'sv', b: 'db', k: 'data' },
    { id: 'L3', a: 'kf', b: 'wh', k: 'msg' },
  ],

  steps: [
    {
      name: 'Đơn có mà sự kiện không',
      tag: 'Vấn đề',
      head: 'Lưu đơn xong, gửi Kafka bị timeout: kho không bao giờ biết có đơn',
      say: 'Dịch vụ đơn hàng làm hai việc: lưu đơn vào database, rồi gửi sự kiện đơn đã tạo sang Kafka để kho giữ hàng. Database commit thành công. Đúng lúc đó Kafka chập chờn, lệnh gửi hết thời gian chờ, hoặc pod bị kill vì deploy. Đơn đã nằm trong database, khách đã thấy mã đơn, nhưng kho không nhận được gì. Không có lỗi nào hiện ra ở phía kho, chỉ có một đơn không bao giờ được giao.',
      set: { db: { st: 'ok', b: 'đơn #81 đã lưu' }, sv: { st: 'bad', b: 'gửi Kafka timeout' }, kf: { st: 'bad', items: [] }, wh: { st: 'bad', b: 'không biết đơn #81' } },
      go: [
        { a: 'sv', b: 'db', k: 'data', t: 'COMMIT', n: 1 },
        { a: 'sv', b: 'kf', k: 'err', t: 'timeout', n: 2, d: 700 },
      ],
    },
    {
      name: 'Hộp thư đi',
      tag: 'Ví von',
      head: 'Viết thư bỏ vào hộp thư đi cùng lúc ghi sổ, người đưa thư lấy sau',
      say: 'Hình dung bạn ghi sổ bán hàng rồi tự chạy ra bưu điện gửi thư báo cho kho. Ghi sổ xong mà bưu điện đóng cửa thì thư không đi, sổ thì đã ghi. Cách chắc hơn: ngay trên bàn có một hộp thư đi. Bạn ghi sổ và bỏ thư vào hộp trong cùng một lần, không bao giờ làm một nửa. Người đưa thư cứ đều đặn ghé lấy thư trong hộp đi gửi. Hộp thư đi đó chính là bảng outbox.',
      set: { db: { st: undefined, b: undefined }, sv: { st: undefined, b: undefined }, kf: { st: undefined, items: [] }, wh: { st: undefined, b: undefined } },
    },
    {
      name: 'Gửi trước, lưu sau',
      tag: 'Lỗi hay gặp',
      head: 'Đảo thứ tự: sự kiện đã đi nhưng database rollback, kho giữ hàng cho đơn ma',
      say: 'Nhiều người đảo lại: gửi Kafka trước, thành công rồi mới commit. Bây giờ lỗi chiều ngược lại. Sự kiện đã đi, rồi database rollback vì đụng ràng buộc, hết hàng, hoặc mất kết nối. Kho giữ hàng cho một đơn không tồn tại. Gửi trong lúc giao dịch còn mở cũng vậy, Kafka không tham gia giao dịch database của bạn. Hai hệ thống khác nhau, không có lệnh commit chung nào cho cả hai.',
      set: { sv: { st: 'bad', b: 'gửi trước' }, kf: { st: 'bad', items: M(bad('#81')) }, db: { st: 'bad', b: 'ROLLBACK' }, wh: { st: 'bad', b: 'giữ hàng đơn ma' } },
      go: [
        { a: 'sv', b: 'kf', k: 'msg', t: 'đơn #81', n: 1 },
        { a: 'sv', b: 'db', k: 'err', t: 'ROLLBACK', d: 600 },
        { a: 'kf', b: 'wh', k: 'msg', t: 'đơn #81', n: 2, d: 1000 },
      ],
    },
    {
      name: 'Gửi sau khi commit',
      tag: 'Lỗi hay gặp',
      head: 'Lắng nghe sự kiện sau commit rồi gửi: chết giữa hai bước vẫn mất',
      say: 'Bước tiếp theo người ta hay nghĩ tới: chỉ gửi sau khi commit thành công, ví dụ dùng sự kiện after commit của framework. Đỡ được đơn ma, nhưng vẫn còn khe hở. Pod bị kill giữa lúc commit xong và lúc gửi, hoặc gửi thất bại và hết số lần thử lại, sự kiện vẫn mất. Không có chỗ nào ghi lại rằng còn một sự kiện chưa gửi. Muốn không mất thì ý định gửi phải được lưu bền, cùng chỗ với đơn.',
      set: { sv: { st: 'bad', b: 'chết sau commit' }, db: { st: 'ok', b: 'đơn #81 đã lưu' }, kf: { st: 'warn', items: [] }, wh: { st: 'warn', b: 'không nhận' } },
      go: [
        { a: 'sv', b: 'db', k: 'data', t: 'COMMIT', n: 1 },
        { a: 'sv', b: 'kf', k: 'err', t: 'pod chết', n: 2, d: 700 },
      ],
    },
    {
      name: 'Bảng outbox',
      tag: 'Cách sửa',
      head: 'Ghi đơn và dòng outbox trong cùng một giao dịch database',
      say: 'Thay vì gửi Kafka, dịch vụ chèn thêm một dòng vào bảng outbox: id sự kiện, loại, khoá là mã đơn, nội dung JSON. Lưu đơn và chèn dòng outbox nằm trong cùng một giao dịch, nên hoặc cả hai cùng có, hoặc cả hai cùng không. Request trả về ngay, không phụ thuộc Kafka đang sống hay chết. Việc gửi sang Kafka để cho một tiến trình khác làm sau, chậm vài trăm mili giây cũng không sao.',
      set: merge(show('ob'), { ob: { st: 'ok', b: 'cùng giao dịch', rows: O.one }, sv: { st: 'ok', b: '1 giao dịch' }, db: { st: 'ok', b: 'orders + outbox' }, kf: { st: undefined, items: [] }, wh: { st: undefined, b: undefined } }),
      go: [
        { a: 'sv', b: 'db', k: 'data', t: 'INSERT order', n: 1 },
        { a: 'db', b: 'ob', k: 'data', t: 'INSERT outbox', d: 400 },
        { a: 'sv', b: 'db', k: 'data', t: 'COMMIT', n: 2, d: 900 },
      ],
    },
    {
      name: 'Relay đọc và gửi',
      tag: 'Cơ chế',
      head: 'Relay đọc dòng chưa gửi, gửi Kafka, đánh dấu: chết ở giữa là gửi lại',
      say: 'Một tiến trình relay đều đặn đọc các dòng chưa gửi theo thứ tự id, gửi sang Kafka, chờ broker xác nhận, rồi đánh dấu đã gửi hoặc xoá dòng. Nếu relay chết sau khi gửi mà chưa kịp đánh dấu, lần chạy sau sẽ gửi lại dòng đó. Không mất, nhưng có trùng. Outbox cho bạn ít nhất một lần, không phải đúng một lần. Nhiều bản relay chạy song song thì dùng khoá FOR UPDATE SKIP LOCKED để không giành cùng dòng.',
      set: merge(show('rl'), { rl: { st: 'warn', b: 'chết trước đánh dấu' }, ob: { st: 'warn', rows: O.resend }, kf: { st: 'warn', items: M(ok('e1'), 'e2', warn('e2')) }, sv: { st: undefined, b: undefined }, db: { st: undefined, b: 'orders + outbox' } }),
      go: [
        { a: 'ob', b: 'rl', k: 'data', t: 'đọc e2', n: 1 },
        { a: 'rl', b: 'kf', k: 'msg', t: 'e2', d: 500 },
        { a: 'rl', b: 'kf', k: 'err', t: 'e2 lần 2', n: 2, d: 1100 },
      ],
    },
    {
      name: 'CDC thay cho polling',
      tag: 'Cơ chế',
      head: 'Đọc binlog hoặc WAL của bảng outbox thay vì truy vấn liên tục',
      say: 'Polling mỗi trăm mili giây thì tốn truy vấn, giãn ra thì chậm. Cách thứ hai là CDC: một công cụ như Debezium đọc binlog của MySQL hay WAL của PostgreSQL, thấy dòng outbox mới là gửi sang Kafka ngay, theo đúng thứ tự commit. Không cần cột đã gửi, có thể xoá dòng ngay sau khi chèn vì nhật ký đã ghi lại. Đổi lại phải vận hành thêm Kafka Connect, và CDC vẫn là ít nhất một lần khi connector khởi động lại.',
      set: { rl: { st: 'ok', b: 'Debezium', t: 'CDC', s: 'đọc binlog / WAL' }, db: { st: 'ok', b: 'binlog' }, ob: { st: 'ok', rows: O.done }, kf: { st: 'ok', items: M(ok('e1'), ok('e2')) } },
      go: [
        { a: 'db', b: 'rl', k: 'data', t: 'binlog', n: 1 },
        { a: 'rl', b: 'kf', k: 'msg', t: 'e1, e2', d: 600 },
      ],
    },
    {
      name: 'Huỷ đến trước tạo',
      tag: 'Lỗi hay gặp',
      head: 'Gửi không theo thứ tự hoặc sai key: sự kiện huỷ tới trước sự kiện tạo',
      say: 'Đơn vừa tạo đã bị khách huỷ. Hai dòng outbox. Nếu nhiều relay chia nhau dòng, hoặc sự kiện không mang key là mã đơn nên rơi vào hai partition khác nhau, kho có thể nhận huỷ trước tạo, bỏ qua lệnh huỷ vì chưa thấy đơn, rồi giữ hàng khi tạo tới. Giữ thứ tự cho cùng một đơn: key Kafka là mã đơn, và các dòng của một đơn được gửi theo đúng thứ tự id, bởi một relay.',
      set: { rl: { st: 'bad', b: '2 relay song song', t: 'Relay', s: 'outbox sang Kafka' }, ob: { st: 'warn', rows: O.order }, kf: { st: 'bad', items: M(bad('huy'), warn('tao')) }, wh: { st: 'bad', b: 'giữ hàng đơn đã huỷ' }, db: { st: undefined, b: undefined } },
      go: [
        { a: 'rl', b: 'kf', k: 'err', t: 'huỷ', n: 1 },
        { a: 'rl', b: 'kf', k: 'msg', t: 'tạo', d: 500 },
        { a: 'kf', b: 'wh', k: 'err', t: 'huỷ, tạo', n: 2, d: 1000 },
      ],
    },
    {
      name: 'Bên nhận chịu được trùng',
      tag: 'Cách sửa',
      head: 'Mỗi sự kiện mang id, kho ghi id đã xử lý cùng giao dịch với thay đổi',
      say: 'Vì relay và CDC đều có thể gửi trùng, bên nhận phải chịu được trùng. Mỗi sự kiện mang id lấy từ dòng outbox. Dịch vụ kho, trong cùng giao dịch giữ hàng, chèn id vào bảng đã xử lý có ràng buộc unique. Gặp lại id cũ thì bỏ qua. Outbox ở bên gửi cộng consumer chịu được trùng ở bên nhận là cách đạt được kết quả như đúng một lần, dù đường truyền ở giữa là ít nhất một lần.',
      set: { rl: { st: 'ok', b: '1 relay, theo id' }, ob: { st: 'ok', rows: O.done }, kf: { st: 'ok', items: M(ok('e1'), ok('e2'), warn('e2')) }, wh: { st: 'ok', b: 'e2 đã có: bỏ qua' } },
      go: [
        { a: 'kf', b: 'wh', k: 'msg', t: 'e2 lần 2', n: 1 },
      ],
    },
    {
      name: 'Exactly-once của Kafka',
      tag: 'Cơ chế',
      head: 'Giao dịch Kafka: đọc topic, ghi topic, commit offset cùng một lần',
      say: 'Kafka có exactly once thật, nhưng phạm vi hẹp. Một producer giao dịch có thể ghi nhiều bản ghi ra nhiều topic và commit offset đầu vào bằng send offsets to transaction, tất cả trong một giao dịch. Bên đọc đặt read committed thì không thấy giao dịch bị huỷ. Nó áp dụng cho luồng đọc từ Kafka, ghi lại vào Kafka. Ghi database, gọi API thanh toán hay gửi email nằm ngoài giao dịch đó, vẫn cần outbox và id chống trùng.',
      set: merge(hide('ob'), { rl: { st: 'info', b: 'transactional.id', t: 'Producer', s: 'có giao dịch Kafka' }, kf: { st: 'ok', items: M(ok('e1'), ok('e2')) }, wh: { st: 'info', b: 'read_committed' }, db: { st: 'warn', b: 'ngoài giao dịch' } }),
      go: [
        { a: 'kf', b: 'rl', k: 'msg', t: 'đọc', n: 1 },
        { a: 'rl', b: 'kf', k: 'msg', t: 'ghi + offset', d: 600 },
        { a: 'rl', b: 'db', k: 'err', t: 'không bao gồm', n: 2, d: 1100 },
      ],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Tuổi dòng outbox cũ nhất chưa gửi, số dòng, số bản trùng ở bên nhận',
      say: 'Chỉ số quan trọng nhất: tuổi của dòng outbox cũ nhất chưa gửi. Vài giây là bình thường, vài phút là relay đang chết hoặc Kafka có vấn đề. Theo dõi số dòng trong bảng outbox, bảng phình to vì quên dọn sẽ làm chính truy vấn của relay chậm lại. Với CDC, theo dõi độ trễ của connector và dung lượng WAL bị giữ lại. Bên nhận, đếm số lần bỏ qua vì trùng. Và đối soát định kỳ: đơn nào trong database không có sự kiện tương ứng.',
      set: merge(show('ob'), { rl: { st: 'info', b: 'tuổi dòng cũ nhất', t: 'Relay', s: 'outbox sang Kafka' }, ob: { st: 'info', b: 'số dòng', rows: O.sent }, wh: { st: 'info', b: 'đếm bản trùng' }, db: { st: 'info', b: 'đối soát hằng ngày' }, kf: { st: undefined, items: M('e1') } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Lưu ý định gửi cùng dữ liệu, gửi ít nhất một lần, bên nhận chịu được trùng',
      say: 'Tóm lại. Không có commit chung cho database và Kafka, nên gửi trước hay gửi sau đều có khe hở. Ghi dòng outbox trong cùng giao dịch với dữ liệu, rồi để relay hoặc CDC gửi sang Kafka. Đường truyền đó là ít nhất một lần, nên mỗi sự kiện mang id và bên nhận bỏ qua bản trùng. Giữ thứ tự bằng key là mã thực thể. Exactly once của Kafka chỉ bao luồng đọc ghi trong Kafka, không bao database hay API ngoài.',
      set: { sv: { st: 'ok', b: undefined }, db: { st: 'ok', b: undefined }, ob: { st: 'ok', b: undefined, rows: O.done }, rl: { st: 'ok', b: undefined }, kf: { st: 'ok', items: M(ok('e1'), ok('e2')) }, wh: { st: 'ok', b: undefined } },
    },
  ],

  keys: [
    'Database và Kafka không có commit chung: gửi trước có sự kiện ma, gửi sau commit có thể mất.',
    'Outbox: chèn sự kiện vào bảng outbox trong cùng giao dịch với dữ liệu.',
    'Relay polling hoặc CDC (Debezium) gửi outbox sang Kafka; cả hai đều là ít nhất một lần.',
    'Giữ thứ tự: key Kafka là mã thực thể, các dòng của một thực thể gửi theo thứ tự id.',
    'Bên nhận chịu được trùng: id sự kiện vào bảng unique, cùng giao dịch với thay đổi.',
    'Exactly-once của Kafka chỉ bao đọc topic, ghi topic, commit offset; không bao database hay API ngoài.',
  ],
  code: `-- Cùng một giao dịch
BEGIN;
INSERT INTO orders (id, customer_id, total) VALUES (81, 7, 450000);
INSERT INTO outbox (id, aggregate_id, type, payload)
VALUES (gen_random_uuid(), '81', 'OrderCreated', '{"orderId":81,"total":450000}');
COMMIT;

-- Relay polling: nhiều bản chạy song song không giành cùng dòng
SELECT * FROM outbox
WHERE sent_at IS NULL
ORDER BY created_at, id
LIMIT 100
FOR UPDATE SKIP LOCKED;`,
  quiz: [
    {
      q: 'Lưu đơn vào database rồi mới gửi sự kiện sang Kafka. Rủi ro gì?',
      a: ['Kafka nhận sự kiện của một đơn đã bị rollback', 'Đơn đã lưu nhưng sự kiện có thể không bao giờ được gửi', 'Database bị khoá toàn bảng cho tới khi Kafka xác nhận đã nhận xong'],
      k: 1,
      why: 'Chết hoặc lỗi giữa commit và gửi thì không còn gì nhắc rằng còn sự kiện chưa gửi.',
    },
    {
      q: 'Gửi sự kiện sang Kafka trước rồi mới commit database. Rủi ro gì?',
      a: ['Sự kiện đã đi nhưng database rollback, sinh đơn ma', 'Database từ chối commit vì Kafka đã nhận dữ liệu trước đó', 'Sự kiện bị Kafka giữ lại cho tới khi có commit'],
      k: 0,
      why: 'Kafka không tham gia giao dịch database, không có cách thu hồi sự kiện đã gửi.',
    },
    {
      q: 'Điểm mấu chốt của mẫu outbox là gì?',
      a: ['Gửi Kafka bằng acks=all và thử lại nhiều lần hơn', 'Dùng giao thức hai pha commit chung giữa database và Kafka cluster', 'Ghi sự kiện vào bảng outbox trong cùng giao dịch với dữ liệu'],
      k: 2,
      why: 'Hoặc cả đơn và sự kiện cùng được lưu, hoặc không cái nào.',
    },
    {
      q: 'Relay gửi một dòng sang Kafka rồi chết trước khi đánh dấu đã gửi. Hậu quả?',
      a: ['Lần chạy sau gửi lại dòng đó, bên nhận thấy trùng', 'Dòng đó bị mất vĩnh viễn khỏi bảng outbox', 'Kafka từ chối bản ghi đó vì relay chưa đánh dấu là đã gửi'],
      k: 0,
      why: 'Outbox cho bạn ít nhất một lần, không phải đúng một lần.',
    },
    {
      q: 'Nhiều bản relay chạy song song cần gì để không giành cùng một dòng?',
      a: ['Mỗi bản relay dùng một bảng outbox hoàn toàn riêng biệt của nó', 'SELECT ... FOR UPDATE SKIP LOCKED khi lấy dòng chưa gửi', 'Đặt isolation level SERIALIZABLE cho cả bảng outbox'],
      k: 1,
      why: 'Mỗi bản bỏ qua các dòng đã bị bản khác khoá.',
    },
    {
      q: 'Ưu điểm của CDC (Debezium) so với relay polling?',
      a: ['Đảm bảo mỗi sự kiện chỉ được gửi đúng một lần', 'Không cần Kafka Connect hay bất kỳ hạ tầng nào chạy thêm', 'Không phải truy vấn liên tục, gửi theo thứ tự commit'],
      k: 2,
      why: 'Đọc binlog hoặc WAL, thấy dòng mới là gửi. Vẫn có thể trùng khi connector khởi động lại.',
    },
    {
      q: 'Kho nhận sự kiện huỷ đơn trước sự kiện tạo đơn. Nguyên nhân hay gặp?',
      a: ['Sự kiện không có key là mã đơn hoặc nhiều relay gửi lẫn', 'Bảng outbox quá lớn nên truy vấn của relay trả về sai thứ tự', 'Consumer bên kho đặt isolation.level là read_committed'],
      k: 0,
      why: 'Cùng key thì cùng partition và giữ thứ tự; các dòng một đơn phải gửi theo thứ tự id.',
    },
    {
      q: 'Vì sao bên nhận vẫn cần chống trùng khi đã dùng outbox?',
      a: ['Vì Kafka luôn ghi mỗi bản ghi ra đĩa thành hai bản', 'Vì relay và CDC đều có thể gửi lại một sự kiện', 'Vì bảng outbox không có khoá chính duy nhất'],
      k: 1,
      why: 'Outbox chống mất, không chống trùng. Id sự kiện và bảng unique ở bên nhận lo phần trùng.',
    },
    {
      q: 'Giao dịch của Kafka (transactional producer) bao gồm những gì?',
      a: ['Mọi thao tác ghi database xảy ra trong lúc xử lý', 'Lời gọi API ngoài nằm trong cùng một hàm xử lý', 'Ghi ra các topic và commit offset đầu vào'],
      k: 2,
      why: 'Chỉ trong phạm vi Kafka. Hiệu ứng ra ngoài vẫn cần idempotency.',
    },
    {
      q: 'Bên đọc topic được ghi bằng giao dịch Kafka cần đặt gì để không thấy giao dịch bị huỷ?',
      a: ['isolation.level=read_committed', 'enable.idempotence=true ở producer', 'acks=all'],
      k: 0,
      why: 'Mặc định read_uncommitted, bên đọc thấy cả bản ghi của giao dịch đã abort.',
    },
    {
      q: 'Chỉ số nào cho biết relay outbox đang có vấn đề sớm nhất?',
      a: ['Số đơn mới được tạo trong mỗi phút', 'Tuổi của dòng outbox cũ nhất chưa gửi', 'Dung lượng đĩa đã dùng của các broker Kafka'],
      k: 1,
      why: 'Vài giây là bình thường; vài phút là relay chết hoặc Kafka có vấn đề.',
    },
    {
      q: 'Quên dọn bảng outbox sau khi gửi thì sao?',
      a: ['Kafka từ chối nhận sự kiện từ bảng quá lớn', 'Các dòng cũ tự động được gửi lại mỗi ngày', 'Bảng phình to, truy vấn của relay chậm dần'],
      k: 2,
      why: 'Xoá hoặc chuyển đi các dòng đã gửi theo lịch.',
    },
  ],

  practice: {
    why: 'Bất cứ khi nào một thay đổi trong database cần báo cho hệ thống khác, như đơn hàng sang kho, thanh toán sang kế toán, người dùng mới sang email, bạn đang ghi hai nơi. Lỗi ở đây không ồn ào: một đơn không được giao, một khoản không được ghi sổ, và chỉ lộ ra khi đối soát.',
    scene: 'Dịch vụ thanh toán lưu giao dịch vào PostgreSQL rồi gọi kafkaTemplate.send trong cùng hàm. Kế toán phát hiện mỗi tháng có vài chục giao dịch không có bút toán. Log cho thấy các lần đó trùng với lúc deploy hoặc Kafka bầu lại leader.',
    how: [
      'Tạo bảng outbox(id uuid, aggregate_id, type, payload jsonb, created_at); chèn trong cùng giao dịch với payment.',
      'Bỏ lời gọi kafkaTemplate.send khỏi luồng request; dùng Debezium Outbox Event Router với key là payment_id.',
      'Bên kế toán: bảng processed_event(event_id unique) chèn cùng giao dịch với bút toán.',
      'Cảnh báo khi độ trễ connector vượt 1 phút; đối soát hằng ngày payment không có bút toán.',
    ],
    code: `@Transactional
public Payment pay(PayCommand cmd) {
  Payment p = payments.save(Payment.from(cmd));
  outbox.save(new OutboxEvent(
      UUID.randomUUID(),
      "payment", p.getId().toString(),          // aggregate_id = key Kafka
      "PaymentCaptured",
      json.write(new PaymentCaptured(p.getId(), p.getAmount()))));
  return p;                                       // không gọi Kafka ở đây
}`,
    mistakes: [
      'Gọi Kafka trong hoặc ngay sau giao dịch và tin rằng thử lại là đủ.',
      'Tin rằng exactly-once của Kafka bao luôn ghi database và gọi API ngoài.',
      'Không đặt key là mã thực thể, nên các sự kiện của cùng một đơn đến lệch thứ tự.',
    ],
  },
};
