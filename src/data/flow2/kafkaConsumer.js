// Kafka consumer: commit offset trước hay sau xử lý, xử lý trùng, message độc, DLQ, auto commit, auto.offset.reset, lag.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const M = (...vs) => vs.map((v) => (typeof v === 'string' ? { v, k: 'msg' } : v));
const ok = (v) => ({ v, tone: 'ok' });
const bad = (v) => ({ v, tone: 'bad' });
const warn = (v) => ({ v, tone: 'warn' });
const ALL = M('m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7');

export const kafkaConsumer = {
  id: 'kafka-consumer',
  kind: 'flow',
  m: 'kafka',
  map: [7.6, -1, 1.1],
  title: 'Kafka consumer',
  sub: 'Mỗi lần deploy khách lại nhận hai email xác nhận, có lúc lại mất hẳn một đơn. Commit offset trước hay sau khi xử lý, consumer xử lý trùng an toàn, message độc, retry và DLQ, auto commit và theo dõi lag.',
  min: 11,
  legend: ['read', 'data', 'req', 'err'],
  legendNames: { read: 'Poll', data: 'Commit / ghi', req: 'Gọi ra ngoài', err: 'Lỗi / bỏ' },

  groups: [],

  nodes: [
    { id: 'pt', icon: 'log', x: 240, y: 160, t: 'P0', cap: 8, items: ALL },
    { id: 'cs', icon: 'server', x: 560, y: 160, t: 'Consumer', s: 'nhóm gui-email' },
    { id: 'db', icon: 'db', x: 850, y: 160, t: 'Database', s: 'đơn và email đã gửi' },
    { id: 'co', icon: 'box', g: 'check', tint: '#1e9b67', x: 240, y: 390, w: 220, h: 56, t: 'Offset đã commit', s: 'đọc tiếp từ 0' },
    { id: 'dl', icon: 'log', x: 560, y: 390, t: 'DLQ', cap: 4, items: [], o: 0 },
    { id: 'ex', icon: 'box', g: 'send', tint: '#2f6fd0', x: 850, y: 390, w: 200, h: 56, t: 'Gửi email', s: 'dịch vụ bên ngoài' },
  ],

  links: [
    { id: 'L1', a: 'pt', b: 'cs', k: 'read' },
    { id: 'L2', a: 'cs', b: 'db', k: 'data' },
    { id: 'L3', a: 'cs', b: 'ex', k: 'req' },
    { id: 'L4', a: 'cs', b: 'co', k: 'data' },
  ],

  steps: [
    {
      name: 'Deploy là gửi trùng',
      tag: 'Vấn đề',
      head: 'Sau mỗi lần deploy, vài khách nhận hai email xác nhận đơn',
      say: 'Dịch vụ gửi email đọc topic orders, mỗi đơn gửi một email xác nhận. Ngày thường không sao. Nhưng cứ mỗi lần deploy, vài khách nhận hai email giống hệt nhau. Có một lần khác còn tệ hơn: một đơn không có email nào cả. Kafka không mất message, broker không lỗi. Vấn đề nằm ở chỗ consumer báo với Kafka rằng mình đã đọc tới đâu, và báo vào lúc nào.',
      set: { cs: { st: 'bad', b: 'vừa restart' }, ex: { st: 'bad', b: 'gửi 2 lần' }, pt: { items: M('m0', 'm1', bad('m2'), bad('m3'), 'm4', 'm5', 'm6', 'm7') } },
      go: [
        { a: 'pt', b: 'cs', k: 'read', t: 'm2, m3', n: 1 },
        { a: 'cs', b: 'ex', k: 'err', t: 'email lần 2', d: 700 },
      ],
    },
    {
      name: 'Kẹp trang sách',
      tag: 'Ví von',
      head: 'Kẹp trang trước khi đọc hay sau khi đọc?',
      say: 'Hình dung bạn đọc sách và dùng kẹp đánh dấu. Nếu kẹp sang trang mười trước rồi mới đọc, lỡ ngủ gật ở trang tám, hôm sau mở ra trang mười, hai trang bị bỏ qua. Nếu đọc xong mới kẹp, lỡ ngủ gật trước khi kịp kẹp, hôm sau đọc lại vài trang. Không có cách kẹp nào vừa không mất vừa không lặp. Consumer Kafka cũng y như vậy, cái kẹp chính là offset đã commit.',
      set: { cs: { st: undefined, b: undefined }, ex: { st: undefined, b: undefined }, pt: { items: ALL } },
    },
    {
      name: 'Poll rồi commit',
      tag: 'Cơ chế',
      head: 'Poll một lô, xử lý, rồi commit offset tiếp theo cần đọc',
      say: 'Consumer gọi poll, nhận một lô message, ví dụ offset không tới ba. Xử lý xong, nó commit offset bốn, nghĩa là lần sau hãy đọc tiếp từ bốn. Kafka không xác nhận từng message, chỉ nhớ một con số cho mỗi partition và mỗi nhóm, lưu trong topic nội bộ consumer offsets. Khi consumer restart hoặc partition chuyển sang máy khác, việc đọc tiếp bắt đầu từ con số đã commit gần nhất.',
      set: { pt: { items: M(ok('m0'), ok('m1'), ok('m2'), ok('m3'), 'm4', 'm5', 'm6', 'm7') }, cs: { st: 'ok', b: 'xử lý 0..3' }, co: { st: 'ok', b: 'commit 4', s: 'đọc tiếp từ 4' } },
      go: [
        { a: 'pt', b: 'cs', k: 'read', t: 'poll 0..3', n: 1 },
        { a: 'cs', b: 'db', k: 'data', t: 'lưu', d: 600 },
        { a: 'cs', b: 'co', k: 'data', t: 'commit 4', n: 2, d: 1100 },
      ],
    },
    {
      name: 'Commit trước',
      tag: 'Lỗi hay gặp',
      head: 'Commit trước rồi mới xử lý: chết giữa chừng là mất message',
      say: 'Giả sử consumer poll offset bốn tới bảy, commit tám ngay, rồi mới xử lý. Nó gửi xong bốn và năm thì bị kill vì deploy. Máy mới lên, đọc từ tám. Sáu và bảy không bao giờ được xử lý. Đây là kiểu nhiều nhất một lần, at most once. Nó chỉ chấp nhận được khi mất vài message không sao, như số liệu theo dõi. Với đơn hàng, thanh toán hay email xác nhận thì không được.',
      set: { pt: { items: M(ok('m0'), ok('m1'), ok('m2'), ok('m3'), ok('m4'), ok('m5'), bad('m6'), bad('m7')) }, cs: { st: 'bad', b: 'chết sau m5' }, co: { st: 'warn', b: 'commit 8', s: 'đọc tiếp từ 8' }, ex: { st: 'bad', b: 'm6, m7 mất' } },
      go: [
        { a: 'cs', b: 'co', k: 'data', t: 'commit 8', n: 1 },
        { a: 'cs', b: 'ex', k: 'req', t: 'm4, m5', d: 600 },
        { a: 'cs', b: 'ex', k: 'err', t: 'chết', n: 2, d: 1100 },
      ],
    },
    {
      name: 'Xử lý trước',
      tag: 'Cơ chế',
      head: 'Xử lý xong mới commit: chết giữa chừng là làm lại vài message',
      say: 'Đảo lại: xử lý xong cả lô rồi mới commit. Consumer gửi email cho bốn, năm, sáu, bảy, rồi bị kill ngay trước khi commit tám. Máy mới đọc từ offset bốn đã commit trước đó, và gửi lại bốn email. Không mất gì, nhưng có trùng. Đây là ít nhất một lần, at least once, mặc định đúng cho hầu hết hệ thống. Từ giờ hãy coi việc nhận trùng là chuyện chắc chắn xảy ra, không phải chuyện hiếm.',
      set: { pt: { items: M(ok('m0'), ok('m1'), ok('m2'), ok('m3'), warn('m4'), warn('m5'), warn('m6'), warn('m7')) }, cs: { st: 'warn', b: 'chết trước commit' }, co: { st: 'info', b: 'vẫn là 4', s: 'đọc tiếp từ 4' }, ex: { st: 'warn', b: 'gửi lại 4..7' } },
      go: [
        { a: 'cs', b: 'ex', k: 'req', t: 'm4..m7', n: 1 },
        { a: 'cs', b: 'co', k: 'err', t: 'chưa commit', d: 700 },
        { a: 'pt', b: 'cs', k: 'read', t: 'lại từ 4', n: 2, d: 1200 },
      ],
    },
    {
      name: 'Auto commit và luồng riêng',
      tag: 'Lỗi hay gặp',
      head: 'Auto commit cộng xử lý trên thread pool: commit cả việc chưa làm',
      say: 'Mặc định enable auto commit bật, cứ năm giây consumer tự commit vị trí của lần poll gần nhất. Nếu bạn xử lý ngay trong vòng poll thì vẫn là ít nhất một lần. Nhưng nhiều người đẩy message sang một thread pool cho nhanh rồi poll tiếp. Lúc này offset được commit cho cả những message còn nằm trong hàng đợi của pool. App chết là chúng mất. Muốn xử lý song song thì tắt auto commit, và chỉ commit tới offset mà mọi message phía trước đã xong.',
      set: { cs: { st: 'bad', b: 'pool còn 3 việc' }, co: { st: 'bad', b: 'auto commit 8', s: 'mỗi 5 giây' }, ex: { st: undefined, b: undefined }, pt: { items: M(ok('m0'), ok('m1'), ok('m2'), ok('m3'), ok('m4'), bad('m5'), bad('m6'), bad('m7')) } },
      go: [
        { a: 'pt', b: 'cs', k: 'read', t: 'poll 4..7', n: 1 },
        { a: 'cs', b: 'co', k: 'err', t: 'auto commit', d: 700 },
      ],
    },
    {
      name: 'Consumer chịu được trùng',
      tag: 'Cách sửa',
      head: 'Ghi id message vào bảng đã xử lý, trong cùng giao dịch với thay đổi',
      say: 'Đã chấp nhận nhận trùng thì phải làm cho việc xử lý trùng vô hại. Mỗi sự kiện mang một id duy nhất. Consumer mở giao dịch database, chèn id vào bảng processed có ràng buộc unique, rồi ghi thay đổi, rồi commit. Gặp lại id cũ thì lệnh chèn đụng unique, bỏ qua. Với việc gọi ra ngoài như gửi email, truyền id làm idempotency key nếu nhà cung cấp hỗ trợ, hoặc ghi trạng thái đã gửi trước rồi kiểm tra.',
      set: merge(
        { cs: { st: 'ok', b: 'bỏ qua m4 đã có' }, db: { st: 'ok', b: 'processed: unique' }, co: { st: 'ok', b: 'commit 8', s: 'đọc tiếp từ 8' }, ex: { st: 'ok', b: 'mỗi đơn 1 email' } },
        { pt: { items: M(ok('m0'), ok('m1'), ok('m2'), ok('m3'), ok('m4'), ok('m5'), ok('m6'), ok('m7')) } },
      ),
      go: [
        { a: 'pt', b: 'cs', k: 'read', t: 'm4 lần 2', n: 1 },
        { a: 'cs', b: 'db', k: 'data', t: 'INSERT id', d: 600 },
        { a: 'db', b: 'cs', k: 'err', t: 'đã có', d: 1100 },
      ],
    },
    {
      name: 'Message độc',
      tag: 'Lỗi hay gặp',
      head: 'Một message lỗi mãi, consumer thử lại mãi, cả partition đứng yên',
      say: 'Một đơn có địa chỉ email sai định dạng, hoặc JSON thiếu trường. Consumer ném lỗi, không commit, poll lại đúng message đó, lại lỗi. Vòng lặp này không bao giờ dừng. Mọi đơn phía sau trong cùng partition bị kẹt, lag tăng đều, còn dashboard báo consumer vẫn sống. Thử lại chỉ có ích với lỗi tạm thời như mạng chập chờn, không có ích với dữ liệu hỏng.',
      set: { pt: { items: M(ok('m0'), ok('m1'), ok('m2'), bad('m3'), warn('m4'), warn('m5'), warn('m6'), warn('m7')) }, cs: { st: 'bad', b: 'm3 lỗi lần 4000' }, db: { st: undefined, b: undefined }, co: { st: 'warn', b: 'kẹt ở 3', s: 'lag tăng mãi' }, ex: { st: undefined, b: undefined } },
      go: [
        { a: 'pt', b: 'cs', k: 'err', t: 'm3', n: 1 },
        { a: 'pt', b: 'cs', k: 'err', t: 'm3', fast: true, d: 500 },
        { a: 'pt', b: 'cs', k: 'err', t: 'm3', fast: true, d: 900 },
      ],
    },
    {
      name: 'Retry có giới hạn và DLQ',
      tag: 'Cách sửa',
      head: 'Thử lại vài lần, rồi đẩy sang DLQ, commit và đi tiếp',
      say: 'Phân biệt hai loại lỗi. Lỗi tạm thời thì thử lại vài lần, giãn thời gian giữa các lần, hoặc chuyển sang một topic retry để không chặn partition chính. Lỗi dữ liệu thì đẩy message kèm lý do lỗi sang topic dead letter, rồi commit và xử lý message tiếp theo. Có cảnh báo khi DLQ có message mới, và có công cụ đẩy lại từ DLQ sau khi sửa lỗi. Lưu ý: đi vòng qua retry topic sẽ không còn giữ thứ tự.',
      set: merge(show('dl'), { dl: { st: 'warn', b: 'm3: email sai', items: M(bad('m3')) }, pt: { items: M(ok('m0'), ok('m1'), ok('m2'), warn('m3'), ok('m4'), ok('m5'), ok('m6'), ok('m7')) }, cs: { st: 'ok', b: 'thử 3 lần' }, co: { st: 'ok', b: 'commit 8', s: 'đi tiếp' } }),
      go: [
        { a: 'cs', b: 'dl', k: 'err', t: 'm3 + lý do', n: 1 },
        { a: 'cs', b: 'co', k: 'data', t: 'commit', d: 700 },
        { a: 'pt', b: 'cs', k: 'read', t: 'm4..m7', n: 2, d: 1100 },
      ],
    },
    {
      name: 'Nhóm mới bắt đầu từ đâu',
      tag: 'Lỗi hay gặp',
      head: 'auto.offset.reset=latest: nhóm mới bỏ qua mọi message đã có',
      say: 'Nhóm consumer mới, hoặc nhóm có offset đã hết hạn, chưa có gì để đọc tiếp. Kafka dùng auto offset reset. Mặc định latest: bắt đầu từ cuối, mọi message đã có bị bỏ qua. Ngược lại earliest đọc lại toàn bộ những gì còn trong retention, có thể là hàng triệu message. Lỗi hay gặp: đổi tên group khi deploy, vô tình reset. Và nhóm dừng quá bảy ngày thì offset đã commit có thể bị xoá theo cấu hình offsets retention.',
      set: merge(hide('dl'), { pt: { items: M('m0', 'm1', 'm2', 'm3', 'm4', 'm5', warn('m6'), warn('m7')) }, cs: { st: 'warn', b: 'group mới' }, co: { st: 'warn', b: 'chưa có offset', s: 'latest: từ cuối' } }),
      go: [{ a: 'pt', b: 'cs', k: 'err', t: 'chỉ từ m8', n: 1 }],
      note: [{ at: [240, 250], t: 'm0..m7 bị bỏ qua', tone: 'warn', dy: 0, line: false, max: 24 }],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Lag theo partition, số lần bỏ qua trùng, DLQ và rebalance',
      say: 'Theo dõi consumer lag cho từng partition, không chỉ tổng: một partition lag tăng đều trong khi các partition khác bằng không là dấu hiệu message độc. Đếm số lần bỏ qua vì trùng id, nó tăng vọt sau mỗi deploy là bình thường, tăng liên tục là có vấn đề. Cảnh báo khi DLQ có message mới. Ghi log mỗi lần rebalance. Và trong môi trường thử, kill consumer giữa lô để chắc chắn không mất, không gửi trùng.',
      set: merge(show('dl'), { cs: { st: 'info', b: 'lag theo partition' }, co: { st: 'info', b: 'rebalance / giờ', s: 'đọc tiếp từ 8' }, dl: { st: 'info', b: 'cảnh báo khi có', items: M(warn('m3')) }, db: { st: 'info', b: 'đếm bản trùng' }, pt: { items: ALL } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Xử lý xong mới commit, chịu được trùng, có lối thoát cho message hỏng',
      say: 'Tóm lại. Offset đã commit là chỗ đọc tiếp, Kafka không biết từng message đã xong hay chưa. Commit trước xử lý thì có thể mất, xử lý trước commit thì có thể trùng, hãy chọn trùng. Làm cho trùng vô hại bằng id sự kiện và bảng đã xử lý trong cùng giao dịch. Tắt auto commit khi xử lý song song. Thử lại có giới hạn rồi đẩy sang DLQ. Đặt auto offset reset có chủ ý, và theo dõi lag theo từng partition.',
      set: { cs: { st: 'ok', b: undefined }, db: { st: 'ok', b: undefined }, co: { st: 'ok', b: undefined, s: 'sau khi xử lý' }, ex: { st: 'ok', b: undefined }, dl: { st: 'ok', b: undefined }, pt: { items: M(ok('m0'), ok('m1'), ok('m2'), ok('m3'), ok('m4'), ok('m5'), ok('m6'), ok('m7')) } },
    },
  ],

  keys: [
    'Offset đã commit là vị trí đọc tiếp của cả nhóm trên mỗi partition, không phải xác nhận từng message.',
    'Commit trước xử lý: có thể mất (at most once). Xử lý xong mới commit: có thể trùng (at least once).',
    'Consumer phải chịu được trùng: id sự kiện, bảng processed unique, ghi trong cùng giao dịch với thay đổi.',
    'Xử lý trên thread pool thì tắt auto commit và chỉ commit tới chỗ mọi message trước đã xong.',
    'Message độc: thử lại có giới hạn, rồi đẩy sang DLQ kèm lý do, commit và đi tiếp.',
    'auto.offset.reset mặc định latest; theo dõi lag theo từng partition.',
  ],
  code: `enable.auto.commit=false
auto.offset.reset=earliest         # nhóm mới đọc từ đầu thay vì bỏ qua
max.poll.records=100

while (running) {
  var records = consumer.poll(Duration.ofMillis(500));
  for (var r : records) {
    try {
      handle(r);                    // giao dịch: INSERT processed(id) + thay đổi
    } catch (RetriableException e) {
      retryProducer.send(toRetryTopic(r, e));
    } catch (Exception e) {
      dlqProducer.send(toDlq(r, e)); // kèm lý do lỗi
    }
  }
  consumer.commitSync();            // chỉ sau khi cả lô đã xử lý
}`,
  quiz: [
    {
      q: 'Offset mà một consumer group commit cho partition có nghĩa là gì?',
      a: ['Số message mà nhóm đã xử lý thành công trong ngày', 'Vị trí mà nhóm sẽ đọc tiếp khi bắt đầu lại', 'Offset của message cuối cùng mà broker đang lưu'],
      k: 1,
      why: 'Kafka chỉ nhớ một con số cho mỗi nhóm và partition, không theo dõi từng message.',
    },
    {
      q: 'Consumer commit offset ngay sau poll rồi mới xử lý, và chết giữa lô. Hậu quả?',
      a: ['Những message chưa xử lý trong lô bị mất', 'Cả lô được xử lý lại từ đầu sau khi restart', 'Broker tự giao lại phần còn lại cho máy khác'],
      k: 0,
      why: 'Lần sau đọc từ offset đã commit, phía sau phần chưa làm. Đây là at most once.',
    },
    {
      q: 'Xử lý xong cả lô rồi mới commit. Điều gì có thể xảy ra khi chết trước lúc commit?',
      a: ['Một phần lô bị mất vì offset đã nhảy qua', 'Broker từ chối lô này cho mọi consumer khác', 'Một số message được xử lý thêm lần nữa'],
      k: 2,
      why: 'Máy mới đọc lại từ offset đã commit trước đó: at least once, có trùng.',
    },
    {
      q: 'Cách làm cho việc nhận trùng trở nên vô hại?',
      a: ['Lưu id sự kiện vào bảng unique cùng giao dịch với thay đổi', 'Tăng session timeout để consumer ít khi bị rebalance hơn', 'Chạy đúng một consumer trong nhóm để không có xử lý song song'],
      k: 0,
      why: 'Gặp lại id cũ thì lệnh chèn đụng unique và được bỏ qua.',
    },
    {
      q: 'Vì sao ghi id vào bảng processed và ghi thay đổi phải nằm trong cùng giao dịch?',
      a: ['Để database chạy hai lệnh nhanh hơn so với khi chạy riêng lẻ', 'Để không có lúc đã ghi id mà thay đổi chưa được lưu', 'Để Kafka đọc được bảng processed khi rebalance'],
      k: 1,
      why: 'Nếu tách ra, chết ở giữa sẽ đánh dấu đã xong một việc chưa làm, hoặc làm hai lần.',
    },
    {
      q: 'Auto commit đang bật, message được đẩy sang thread pool để xử lý. Rủi ro gì?',
      a: ['Thread pool xử lý trùng mỗi message đúng hai lần', 'Kafka chặn lệnh poll tiếp theo cho tới khi pool xử lý xong cả lô', 'Offset được commit cho cả việc còn trong hàng đợi của pool'],
      k: 2,
      why: 'Auto commit lấy vị trí poll, không biết pool đã xử lý tới đâu.',
    },
    {
      q: 'Một message có dữ liệu hỏng làm consumer lỗi mãi. Triệu chứng hay gặp?',
      a: ['Lag của đúng partition đó tăng đều, các partition khác vẫn ổn', 'Broker tự xoá message hỏng sau ba lần thử lại liên tiếp', 'Cả consumer group chuyển sang trạng thái đã dừng hẳn và không đọc nữa'],
      k: 0,
      why: 'Consumer poll lại đúng message đó, mọi thứ phía sau trong partition bị kẹt.',
    },
    {
      q: 'Lỗi dữ liệu không thể sửa bằng thử lại. Nên làm gì?',
      a: ['Thử lại vô hạn cho tới khi người vận hành vào xoá tay', 'Đẩy sang DLQ kèm lý do, commit rồi đi tiếp', 'Restart consumer để nó tự bỏ qua message hỏng'],
      k: 1,
      why: 'Partition được giải phóng, message hỏng vẫn còn để điều tra và đẩy lại sau.',
    },
    {
      q: 'Đánh đổi khi chuyển message lỗi sang một retry topic riêng?',
      a: ['Retry topic không giữ được message quá một giờ', 'Message trên retry topic không thể đẩy lại vào topic chính', 'Thứ tự giữa các message cùng key không còn được giữ'],
      k: 2,
      why: 'Message sau đã được xử lý trong khi message trước còn đợi ở retry topic.',
    },
    {
      q: 'Nhóm consumer mới với auto.offset.reset mặc định sẽ đọc từ đâu?',
      a: ['Từ cuối, bỏ qua mọi message đang có', 'Từ đầu, đọc lại toàn bộ retention', 'Từ offset mà nhóm cũ đã commit gần nhất'],
      k: 0,
      why: 'Mặc định là latest. Muốn đọc message đã có thì đặt earliest có chủ ý.',
    },
    {
      q: 'Đội đổi group.id khi deploy phiên bản mới. Điều gì có thể xảy ra?',
      a: ['Kafka tự sao chép offset từ nhóm cũ sang nhóm mới', 'Nhóm mới bắt đầu lại theo auto.offset.reset, mất hoặc đọc lại', 'Consumer từ chối khởi động cho tới khi người vận hành xoá nhóm cũ đi'],
      k: 1,
      why: 'Offset gắn với group.id. Tên mới là một nhóm chưa có offset nào.',
    },
    {
      q: 'Chỉ số nào phát hiện sớm consumer bị kẹt ở một message?',
      a: ['Tổng số message được ghi vào topic mỗi giây', 'Số broker còn trong danh sách ISR', 'Lag theo từng partition của nhóm consumer'],
      k: 2,
      why: 'Lag tổng có thể che mất một partition đang đứng yên.',
    },
  ],

  practice: {
    why: 'Mọi hệ thống dùng Kafka để kích hoạt việc thật như gửi email, trừ tiền, giữ hàng đều gặp câu hỏi này. Chọn sai thì hoặc mất việc trong im lặng, hoặc làm việc hai lần với khách hàng. Lỗi thường chỉ lộ ra lúc deploy hay rebalance, khi không ai đang nhìn.',
    scene: 'Dịch vụ thông báo đọc topic orders, 12 partition, 4 pod, gửi email và SMS qua nhà cung cấp ngoài. Sau mỗi lần deploy có vài chục khách nhận hai SMS. Tuần trước một đơn có số điện thoại rỗng làm partition 7 đứng 40 phút.',
    how: [
      'Tắt enable.auto.commit, commit đồng bộ sau khi cả lô đã xử lý xong.',
      'Thêm bảng notification_sent(event_id unique); chèn trước khi gọi nhà cung cấp, truyền event_id làm idempotency key.',
      'Phân loại lỗi: lỗi mạng thử lại có giãn cách, lỗi dữ liệu đẩy sang orders.dlq kèm lý do rồi commit.',
      'Cảnh báo khi lag một partition tăng liên tục 5 phút, hoặc DLQ có message mới.',
    ],
    code: `@Transactional
public void handle(OrderEvent e) {
  int inserted = jdbc.update(
      "INSERT INTO notification_sent(event_id, order_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
      e.id(), e.orderId());
  if (inserted == 0) return;                       // đã gửi rồi, bỏ qua
  if (e.phone() == null || e.phone().isBlank())
    throw new InvalidEventException("thiếu số điện thoại");
  sms.send(e.phone(), text(e), e.id());            // event_id làm idempotency key
}`,
    mistakes: [
      'Để auto commit mặc định trong khi xử lý bất đồng bộ trên thread pool.',
      'Thử lại vô hạn với lỗi dữ liệu, chặn cả partition phía sau.',
      'Đổi group.id hoặc để auto.offset.reset mặc định mà không biết nhóm mới sẽ đọc từ đâu.',
    ],
  },
};
