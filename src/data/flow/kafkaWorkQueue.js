// Bài Kafka làm hàng đợi việc dạng sơ đồ luồng: consumer group, job chậm chặn partition, rebalance, và share group.
import { hide, merge, show } from './util.js';

const JOBS = ['#1', '#4', '#7', '#10', '#13'];

export const kafkaWorkQueue = {
  id: 'kafka-work-queue',
  kind: 'flow',
  m: 'kafka',
  title: 'Kafka làm work queue',
  sub: 'Dùng Kafka chia việc cho nhiều worker: consumer group, job chậm, rebalance, và share group từ Kafka 4.2.',
  min: 8,
  legend: ['msg', 'read', 'res', 'err'],

  groups: [
    { id: 'tp', x: 238, y: 112, w: 300, h: 290, t: 'Topic gửi email: 3 partition' },
    { id: 'cg', x: 640, y: 112, w: 240, h: 330, t: 'Consumer group', o: 0 },
    { id: 'sg', x: 640, y: 112, w: 240, h: 330, t: 'Share group', o: 0 },
  ],

  nodes: [
    { id: 'api', icon: 'server', x: 92, y: 262, t: 'Dịch vụ đơn hàng', s: 'đẩy việc vào' },
    { id: 'p0', icon: 'log', x: 390, y: 165, t: 'P0', cap: 5, items: JOBS },
    { id: 'p1', icon: 'log', x: 390, y: 255, t: 'P1', cap: 5, items: ['#2', '#5', '#8', '#11'] },
    { id: 'p2', icon: 'log', x: 390, y: 345, t: 'P2', cap: 5, items: ['#3', '#6', '#9'] },
    { id: 'c1', icon: 'box', g: 'mail', tint: '#2f6fd0', x: 760, y: 160, t: 'Worker 1', w: 168, o: 0 },
    { id: 'c2', icon: 'box', g: 'mail', tint: '#2f6fd0', x: 760, y: 236, t: 'Worker 2', w: 168, o: 0 },
    { id: 'c3', icon: 'box', g: 'mail', tint: '#2f6fd0', x: 760, y: 312, t: 'Worker 3', w: 168, o: 0 },
    { id: 'c4', icon: 'box', g: 'mail', tint: '#2f6fd0', x: 760, y: 388, t: 'Worker 4', w: 168, o: 0 },
  ],

  links: [
    { id: 'La0', a: 'api', b: 'p0', k: 'msg' },
    { id: 'La1', a: 'api', b: 'p1', k: 'msg' },
    { id: 'La2', a: 'api', b: 'p2', k: 'msg' },
    { id: 'L01', a: 'p0', b: 'c1', k: 'read', o: 0 },
    { id: 'L12', a: 'p1', b: 'c2', k: 'read', o: 0 },
    { id: 'L23', a: 'p2', b: 'c3', k: 'read', o: 0 },
    { id: 'L04', a: 'p0', b: 'c4', k: 'read', o: 0 },
    { id: 'L02', a: 'p0', b: 'c2', k: 'read', o: 0 },
    { id: 'L03', a: 'p0', b: 'c3', k: 'read', o: 0 },
  ],

  steps: [
    {
      name: 'Cần chia việc',
      tag: 'Vấn đề',
      head: 'Mười nghìn email cần gửi, một máy không kịp',
      say: 'Chuyện thật: mỗi đơn hàng sinh ra một việc gửi email, cao điểm có mười nghìn việc một lúc. Một máy làm không kịp, nên ta muốn nhiều worker cùng lấy việc. Nhiều đội đã có sẵn Kafka nên dùng luôn nó làm hàng đợi việc. Làm được, nhưng Kafka không phải hàng đợi kiểu truyền thống, và đó là nguồn của nhiều sự cố.',
      go: [
        { a: 'api', b: 'p0', k: 'msg', t: '#13', n: 1 },
        { a: 'api', b: 'p1', k: 'msg', t: '#11', with: true },
        { a: 'api', b: 'p2', k: 'msg', t: '#9', with: true },
      ],
      note: [{ at: [760, 262], t: 'Cần nhiều worker cùng lấy việc', tone: 'info', dy: 0, line: false, max: 16 }],
    },
    {
      name: 'Mỗi quầy một người',
      tag: 'Ví von',
      head: 'Consumer group: mỗi quầy chỉ một nhân viên',
      say: 'Các worker cùng tên nhóm tạo thành một consumer group. Hãy nghĩ tới ngân hàng có ba quầy, mỗi quầy là một partition. Kafka giao mỗi quầy cho đúng một nhân viên trong nhóm. Nhân viên đó xử lý hàng người ở quầy mình theo đúng thứ tự, không ai chen vào.',
      set: merge(show('cg', 'c1', 'c2', 'c3', 'L01', 'L12', 'L23'), {
        c1: { s: 'giữ P0' },
        c2: { s: 'giữ P1' },
        c3: { s: 'giữ P2' },
      }),
      go: [
        { a: 'p0', b: 'c1', k: 'read', t: '#1', n: 1 },
        { a: 'p1', b: 'c2', k: 'read', t: '#2', with: true },
        { a: 'p2', b: 'c3', k: 'read', t: '#3', with: true },
      ],
    },
    {
      name: 'Thêm worker vô ích',
      tag: 'Lỗi hay gặp',
      head: 'Ba partition thì tối đa ba worker làm việc',
      say: 'Hệ quả đầu tiên hay bị bỏ qua: số worker chạy song song tối đa bằng số partition. Topic có ba partition mà bạn bật thêm worker thứ tư, nó chỉ ngồi chơi. Muốn tăng lên mười worker thì phải có ít nhất mười partition, và nên tính chuyện này từ lúc tạo topic.',
      set: merge(show('c4'), { c4: { st: 'warn', b: 'không có việc', s: 'ngồi chơi' } }),
      note: [{ at: [390, 436], t: 'Song song tối đa = số partition', tone: 'warn', dy: 0, line: false, max: 34 }],
    },
    {
      name: 'Commit offset',
      tag: 'Cơ chế',
      head: 'Kafka ghi nhớ tiến độ, không xác nhận từng việc',
      say: 'Kafka không đánh dấu từng việc là xong. Mỗi worker chỉ báo một con số: tôi đã làm tới offset nào trong partition này, gọi là commit offset. Hàng đợi truyền thống xoá từng việc khi xong, còn Kafka chỉ dời một vạch mốc. Cách làm này rất nhanh, nhưng sinh ra hai vấn đề ở hai cảnh sau.',
      set: {
        c4: { st: undefined, b: undefined, s: undefined, o: 0 },
        p0: { items: [{ v: '#1', tone: 'ok' }, { v: '#4', tone: 'ok' }, '#7', '#10', '#13'], b: 'đã commit tới 2' },
      },
      focus: ['p0', 'c1'],
      go: [
        { a: 'p0', b: 'c1', k: 'read', t: '#4', n: 1 },
        { a: 'c1', b: 'p0', k: 'res', t: 'commit offset 2', n: 2, no: -24 },
      ],
      note: [{ at: [390, 436], t: 'Một vạch mốc cho cả partition', tone: 'info', dy: 0, line: false, max: 34 }],
    },
    {
      name: 'Job chậm chặn hàng',
      tag: 'Lỗi hay gặp',
      head: 'Một việc chậm chặn mọi việc phía sau',
      say: 'Vấn đề thứ nhất: việc số 7 gọi sang nhà cung cấp email bị treo ba mươi phút. Worker 1 kẹt ở đó, và việc 10, việc 13 trong cùng partition phải chờ, dù worker 2 và 3 đang rảnh. Vạch mốc chỉ dời được khi việc trước xong, nên Kafka không thể giao việc phía sau cho người khác.',
      set: {
        p0: { items: [{ v: '#1', tone: 'ok' }, { v: '#4', tone: 'ok' }, { v: '#7', tone: 'bad' }, { v: '#10', tone: 'warn' }, { v: '#13', tone: 'warn' }], b: undefined },
        c1: { st: 'bad', b: '#7: kẹt 30 phút' },
        c2: { b: 'rảnh' },
        c3: { b: 'rảnh' },
      },
      go: [{ a: 'p0', b: 'c1', k: 'read', t: '#7', n: 1 }],
      note: [{ at: [390, 436], t: '#10 và #13 phải chờ #7', tone: 'bad', dy: 0, line: false, max: 34 }],
    },
    {
      name: 'Rebalance',
      tag: 'Lỗi hay gặp',
      head: 'Quá hạn poll: bị coi là chết, việc bị làm lại',
      say: 'Vấn đề thứ hai đến ngay sau. Worker 1 không gọi poll trong max.poll.interval.ms, mặc định năm phút, nên Kafka coi nó đã chết và chia lại partition, gọi là rebalance. P0 chuyển sang worker 4, bắt đầu lại từ vạch mốc cũ. Việc 7 bị làm hai lần: khách có thể nhận hai email.',
      set: merge(show('c4', 'L04'), hide('L01'), {
        c1: { st: 'bad', b: 'quá 5 phút', o: 0.5, y: 388 },
        c4: { st: 'ok', b: 'nhận P0', s: 'làm lại từ #7', y: 160 },
        c2: { b: undefined },
        c3: { b: undefined },
      }),
      go: [{ a: 'p0', b: 'c4', k: 'read', t: '#7 lần 2', n: 1 }],
      note: [{ at: [390, 436], t: 'Làm lại từ vạch mốc đã commit', tone: 'warn', dy: 0, line: false, max: 34 }],
    },
    {
      name: 'Kiểu chia lại',
      tag: 'Cơ chế',
      head: 'Chia lại kiểu cũ làm cả nhóm dừng',
      say: 'Rebalance kiểu cũ thu hồi mọi partition rồi chia lại từ đầu, nên cả nhóm dừng trong lúc đó, kể cả worker không liên quan. Nếu worker cứ bị đá ra rồi vào lại, cả nhóm dừng liên tục. Cách chia cooperative chỉ dời đúng partition cần dời, những worker khác chạy tiếp.',
      set: {
        c1: { o: 0, st: undefined, b: undefined },
        c2: { st: 'ok', b: 'vẫn chạy' },
        c3: { st: 'ok', b: 'vẫn chạy' },
        c4: { s: 'giữ P0' },
      },
      go: [
        { a: 'p1', b: 'c2', k: 'read', t: '#5', n: 1 },
        { a: 'p2', b: 'c3', k: 'read', t: '#6', with: true },
      ],
      note: [{ at: [390, 436], t: 'Cooperative: chỉ dời P0, còn lại chạy tiếp', tone: 'info', dy: 0, line: false, max: 34 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Lag dồn ở một partition và rebalance liên tục',
      say: 'Làm sao biết đang dính lỗi này? Xem consumer lag theo từng partition: một partition tăng mãi trong khi các partition khác về 0 là dấu hiệu việc chậm chặn hàng. Log của worker có nhiều dòng rebalance hoặc rời nhóm. Và phía khách phàn nàn nhận email trùng.',
      set: {
        c2: { st: undefined, b: undefined },
        c3: { st: undefined, b: undefined },
        c4: { st: 'warn', b: 'đang kẹt #7' },
        p0: { b: 'lag 4.000', st: 'bad' },
        p1: { b: 'lag 0', st: 'ok' },
        p2: { b: 'lag 0', st: 'ok' },
      },
      note: [{ at: [390, 436], t: 'Xem cột LAG theo từng partition', tone: 'info', dy: 0, line: false, max: 34 }],
    },
    {
      name: 'Cách sửa',
      tag: 'Cách sửa',
      head: 'Việc ngắn, xử lý trùng không sao, chia kiểu cooperative',
      say: 'Với consumer group, sửa theo ba hướng. Giảm max.poll.records để mỗi lần lấy ít việc, và đặt thời hạn cho lời gọi ra ngoài để không việc nào treo quá lâu. Viết xử lý sao cho làm hai lần vẫn đúng, ví dụ ghi lại mã việc đã gửi. Và dùng cách chia cooperative để rebalance không làm dừng cả nhóm.',
      set: {
        c4: { st: 'ok', b: 'hết hạn sau 10 giây' },
        p0: { b: undefined, st: undefined, items: [{ v: '#1', tone: 'ok' }, { v: '#4', tone: 'ok' }, { v: '#7', tone: 'ok' }, { v: '#10', tone: 'ok' }, '#13'] },
        p1: { b: undefined, st: undefined },
        p2: { b: undefined, st: undefined },
      },
      go: [{ a: 'p0', b: 'c4', k: 'read', t: '#13', n: 1 }],
      note: [{ at: [390, 436], t: 'Lưu mã việc đã gửi để bỏ qua bản trùng', tone: 'ok', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Share group',
      tag: 'Cơ chế',
      head: 'Share group: nhiều worker cùng lấy việc từ một partition',
      say: 'Từ Kafka 4.2, share group đã dùng được cho môi trường thật. Đây là hàng đợi đúng nghĩa: nhiều worker cùng lấy việc từ một partition. Mỗi bản ghi được khoá cho một worker trong một khoảng thời gian, worker khác lấy bản ghi kế tiếp. Số worker không còn bị giới hạn bởi số partition.',
      set: merge(hide('cg', 'p1', 'p2', 'La1', 'La2', 'L12', 'L23'), show('sg', 'c1', 'c2', 'c3', 'c4', 'L01', 'L02', 'L03', 'L04'), {
        tp: { t: 'Topic gửi email', y: 196, h: 140 },
        p0: { y: 262, items: [{ v: '#1', tone: 'info' }, { v: '#4', tone: 'info' }, { v: '#7', tone: 'info' }, { v: '#10', tone: 'info' }, '#13'] },
        c1: { o: 1, y: 160, st: undefined, b: 'khoá #1', s: undefined },
        c2: { b: 'khoá #4', s: undefined },
        c3: { b: 'khoá #7', s: undefined },
        c4: { y: 388, st: undefined, b: 'khoá #10', s: undefined },
      }),
      go: [
        { a: 'p0', b: 'c1', k: 'read', t: '#1', n: 1 },
        { a: 'p0', b: 'c2', k: 'read', t: '#4', with: true },
        { a: 'p0', b: 'c3', k: 'read', t: '#7', with: true },
        { a: 'p0', b: 'c4', k: 'read', t: '#10', with: true },
      ],
      note: [{ at: [390, 380], t: 'Ô xanh dương: đang khoá cho một worker', tone: 'ok', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Xác nhận từng việc',
      tag: 'Cơ chế',
      head: 'Xác nhận từng bản ghi: xong, trả lại, hoặc bỏ',
      say: 'Mỗi worker báo kết quả cho từng bản ghi. Accept là xong. Release là trả lại để worker khác làm. Reject là bỏ hẳn vì không thể xử lý. Worker im lặng quá thời gian khoá, mặc định ba mươi giây, thì bản ghi tự được giao lại. Một bản ghi giao quá năm lần thì bị bỏ, để việc hỏng không quay vòng mãi.',
      set: {
        p0: { items: [{ v: '#1', tone: 'ok' }, { v: '#4', tone: 'warn' }, { v: '#7', tone: 'bad' }, { v: '#10', tone: 'info' }, '#13'] },
        c1: { b: 'accept', st: 'ok' },
        c2: { b: 'release', st: 'warn' },
        c3: { b: 'reject', st: 'bad' },
        c4: { b: 'quá 30 giây' },
      },
      go: [
        { a: 'c1', b: 'p0', k: 'res', t: 'accept', n: 1 },
        { a: 'c2', b: 'p0', k: 'msg', t: 'release', n: 2 },
        { a: 'c3', b: 'p0', k: 'err', t: 'reject', n: 3 },
      ],
      note: [{ at: [390, 380], t: 'Xanh lá: xong · cam: giao lại · đỏ: bỏ', tone: 'info', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Không giữ thứ tự',
      tag: 'Lỗi hay gặp',
      head: 'Share group không giữ thứ tự',
      say: 'Cái giá phải trả: share group không giữ thứ tự. Việc 4 bị trả lại có thể được làm sau việc 10. Với gửi email thì không sao. Nhưng nếu các sự kiện của cùng một đơn hàng phải theo đúng thứ tự tạo, trả tiền, giao hàng, thì vẫn dùng consumer group với key là mã đơn.',
      set: {
        c1: { b: '#10 xong', st: 'ok' },
        c2: { b: '#4 làm lại', st: 'warn' },
        c3: { b: undefined, st: undefined },
        c4: { b: undefined },
        p0: { items: [{ v: '#1', tone: 'ok' }, { v: '#4', tone: 'warn' }, { v: '#7', tone: 'bad' }, { v: '#10', tone: 'ok' }, '#13'] },
      },
      go: [
        { a: 'p0', b: 'c2', k: 'read', t: '#4 lần 2', n: 1 },
      ],
      note: [{ at: [390, 380], t: '#10 xong trước #4: thứ tự bị đảo', tone: 'warn', dy: 0, line: false, max: 40 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Chọn đúng kiểu nhóm cho đúng việc',
      say: 'Tóm lại. Consumer group chia theo partition, giữ thứ tự, nhưng song song tối đa bằng số partition và một việc chậm chặn cả hàng. Giữ việc ngắn và xử lý trùng không sao. Cần hàng đợi việc thật sự, không cần thứ tự, thì dùng share group từ Kafka 4.2.',
      set: {
        c1: { b: undefined, st: undefined },
        c2: { b: undefined, st: undefined },
        p0: { items: [{ v: '#1', tone: 'ok' }, { v: '#4', tone: 'ok' }, { v: '#7', tone: 'bad' }, { v: '#10', tone: 'ok' }, '#13'] },
      },
      note: [
        { at: [390, 376], t: 'Cần thứ tự: consumer group + key', tone: 'ok', dy: 0, line: false, max: 40 },
        { at: [390, 424], t: 'Chỉ cần chia việc: share group', tone: 'ok', dy: 0, line: false, max: 40 },
      ],
    },
  ],

  keys: [
    'Mỗi partition chỉ thuộc một consumer trong nhóm: song song tối đa bằng số partition.',
    'Kafka nhớ tiến độ bằng offset đã commit, không xác nhận từng message.',
    'Một việc chậm chặn mọi việc phía sau trong cùng partition.',
    'Quá max.poll.interval.ms thì bị coi là chết, rebalance, và việc dở bị làm lại.',
    'Cooperative rebalance chỉ dời partition cần dời, không dừng cả nhóm.',
    'Share group (Kafka 4.2): nhiều worker trên một partition, accept, release, reject từng bản ghi, không giữ thứ tự.',
  ],
  code: `# Consumer group thường
max.poll.interval.ms=300000        # 5 phút
max.poll.records=50                # lấy ít việc mỗi lần
partition.assignment.strategy=\\
  org.apache.kafka.clients.consumer.CooperativeStickyAssignor

# Xem lag theo từng partition
kafka-consumer-groups.sh --bootstrap-server localhost:9092 \\
  --describe --group gui-email

# Share group (Kafka 4.2+): KafkaShareConsumer
# group.share.record.lock.duration.ms=30000
# group.share.delivery.count.limit=5
consumer.acknowledge(record, AcknowledgeType.ACCEPT);   // hoặc RELEASE, REJECT`,
  quiz: [
    {
      q: 'Topic 3 partition, group có 5 consumer. Bao nhiêu consumer có việc?',
      a: ['3', '5', '1'],
      k: 0,
      why: 'Mỗi partition chỉ giao cho một consumer trong nhóm, hai consumer còn lại ngồi chơi.',
    },
    {
      q: 'Một việc xử lý lâu hơn max.poll.interval.ms. Chuyện gì xảy ra?',
      a: ['Kafka bỏ qua việc đó và giao việc tiếp theo', 'Bị coi là chết, rebalance, việc có thể làm lại', 'Kafka tự gia hạn thêm cho việc đang chạy'],
      k: 1,
      why: 'Partition chuyển sang consumer khác và bắt đầu lại từ offset đã commit.',
    },
    {
      q: 'Khi nào không nên dùng share group?',
      a: ['Khi cần nhiều worker hơn số partition', 'Khi các sự kiện phải xử lý đúng thứ tự', 'Khi việc có thể làm hai lần'],
      k: 1,
      why: 'Share group giao bản ghi cho nhiều worker cùng lúc và giao lại khi lỗi, nên không giữ thứ tự.',
    },
  ],
};
