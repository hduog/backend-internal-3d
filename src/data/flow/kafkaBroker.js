// Bài Kafka broker dạng sơ đồ luồng: vì sao ghi đĩa mà vẫn nhanh, bản sao giữ dữ liệu thế nào khi máy chết, dữ liệu cũ đi đâu.
import { hide, merge, show } from './util.js';

const FAST = ['lg', 'c1', 'c2', 'pc', 'dk', 'jvm', 'nic', 'cs', 'mbk', 'Lw', 'Lr1', 'Lr2', 'Lpc', 'Ldk', 'Lj1', 'Lj2', 'Lz1', 'Lz2'];
const REP = ['isr', 'f1', 'f2', 'Lf1', 'Lf2'];
const ISR_ALL = { x: 262, y: 150, w: 640, h: 240, t: 'ISR: các bản sao đang bắt kịp' };

export const kafkaBroker = {
  id: 'kafka-broker',
  kind: 'flow',
  m: 'kafka',
  title: 'Kafka broker',
  sub: 'Vì sao ghi đĩa mà vẫn nhanh, bản sao giữ dữ liệu ra sao khi một máy chết, và dữ liệu cũ đi đâu.',
  min: 9,
  legend: ['msg', 'res', 'data', 'read', 'err'],

  groups: [
    { id: 'mbk', x: 186, y: 108, w: 488, h: 262, t: 'Bên trong máy broker', o: 0 },
    { id: 'isr', ...ISR_ALL, o: 0 },
    { id: 'ga', x: 372, y: 150, w: 296, h: 92, t: 'Trước khi dọn', o: 0 },
    { id: 'gb', x: 372, y: 302, w: 296, h: 92, t: 'Sau khi dọn', o: 0 },
  ],

  nodes: [
    { id: 'pr', icon: 'server', x: 80, y: 262, t: 'Producer', s: 'dịch vụ đơn hàng' },
    { id: 'bk', icon: 'server', tint: '#0e8f9e', x: 290, y: 262, t: 'Broker 1', s: 'Kafka' },
    { id: 'dk', icon: 'disk', x: 560, y: 262, t: 'Ổ đĩa' },
    // log của một partition và các bên đọc
    { id: 'lg', icon: 'log', x: 610, y: 262, t: 'P0', cap: 8, items: [], o: 0 },
    { id: 'c1', icon: 'box', g: 'mail', tint: '#2f6fd0', x: 862, y: 176, t: 'Dịch vụ email', s: 'tới offset 5', w: 176, o: 0 },
    { id: 'c2', icon: 'box', g: 'rows', tint: '#7c55c9', x: 862, y: 350, t: 'Thống kê', s: 'tới offset 2', w: 176, o: 0 },
    // page cache và zero-copy
    { id: 'pc', icon: 'box', g: 'rows', tint: '#0e8f9e', x: 540, y: 262, t: 'Page cache', s: 'RAM của hệ điều hành', w: 200, o: 0 },
    { id: 'jvm', icon: 'box', g: 'gear', x: 430, y: 168, t: 'Bộ nhớ của Kafka', s: 'tiến trình JVM', w: 196, o: 0 },
    { id: 'nic', icon: 'box', g: 'send', x: 560, y: 300, t: 'Card mạng', w: 150, o: 0 },
    { id: 'cs', icon: 'box', g: 'mail', tint: '#2f6fd0', x: 830, y: 300, t: 'Consumer', s: 'đọc sự kiện mới', w: 170, o: 0 },
    // bản sao
    { id: 'f1', icon: 'server', tint: '#7c55c9', x: 600, y: 262, t: 'Broker 2', s: 'follower', o: 0 },
    { id: 'f2', icon: 'server', tint: '#7c55c9', x: 830, y: 262, t: 'Broker 3', s: 'follower', o: 0 },
    // segment
    { id: 'sg0', icon: 'page', x: 470, y: 250, tag: '0…999', t: 'segment 1', o: 0 },
    { id: 'sg1', icon: 'page', x: 590, y: 250, tag: '1000…', t: 'segment 2', o: 0 },
    { id: 'sg2', icon: 'page', x: 710, y: 250, tag: '2000…', t: 'đang ghi', o: 0 },
    // compaction
    { id: 'la', icon: 'log', x: 520, y: 196, cap: 6, arrow: false, items: [], o: 0 },
    { id: 'lb', icon: 'log', x: 520, y: 348, cap: 6, arrow: false, offs: false, items: [], o: 0 },
    { id: 'c3', icon: 'box', g: 'box', tint: '#c0773f', x: 830, y: 348, t: 'Dịch vụ mới', s: 'đọc từ đầu', w: 164, o: 0 },
  ],

  links: [
    { id: 'Lp', a: 'pr', b: 'bk', k: 'msg', t: 'sự kiện' },
    { id: 'Ld', a: 'bk', b: 'dk', k: 'data', t: 'ghi' },
    { id: 'Lw', a: 'bk', b: 'lg', k: 'data', t: 'nối đuôi', o: 0 },
    { id: 'Lr1', a: 'lg', b: 'c1', k: 'read', o: 0 },
    { id: 'Lr2', a: 'lg', b: 'c2', k: 'read', o: 0 },
    { id: 'Lpc', a: 'bk', b: 'pc', k: 'data', t: 'ghi', o: 0 },
    { id: 'Ldk', a: 'pc', b: 'dk', k: 'data', dash: true, t: 'xả dần', o: 0 },
    { id: 'Lj1', a: 'pc', b: 'jvm', k: 'data', dash: true, t: 'cách thường: chép lên', o: 0 },
    { id: 'Lj2', a: 'jvm', b: 'nic', k: 'data', dash: true, t: 'chép xuống', o: 0 },
    { id: 'Lz1', a: 'pc', b: 'nic', k: 'read', t: 'sendfile', o: 0 },
    { id: 'Lz2', a: 'nic', b: 'cs', k: 'read', o: 0 },
    { id: 'Lf1', a: 'bk', b: 'f1', k: 'data', t: 'chép', o: 0 },
    { id: 'Lf2', a: 'bk', b: 'f2', k: 'data', bend: -150, t: 'chép', o: 0 },
    { id: 'Ls', a: 'bk', b: 'sg2', k: 'data', bend: 190, t: 'ghi tiếp', o: 0 },
    { id: 'Lc', a: 'la', b: 'lb', k: 'data', t: 'dọn: giữ bản mới nhất', o: 0 },
    { id: 'Lc3', a: 'lb', b: 'c3', k: 'read', o: 0 },
  ],

  steps: [
    {
      name: 'Ghi đĩa mà nhanh?',
      tag: 'Vấn đề',
      head: 'Kafka ghi mọi thứ xuống đĩa mà vẫn nhanh?',
      say: 'Kafka ghi mọi sự kiện xuống đĩa, vậy mà một cụm nhỏ vẫn nhận hàng trăm nghìn sự kiện mỗi giây. Nghe vô lý, vì ai cũng nói đĩa chậm. Thật ra đĩa chỉ chậm khi phải nhảy tới nhiều chỗ khác nhau để ghi. Bài này mở broker ra xem nó né chuyện đó thế nào, và giữ dữ liệu ra sao khi một máy chết.',
      set: { dk: { st: 'warn', b: 'ghi lung tung: chậm' } },
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #41', n: 1 },
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #42', fast: true },
        { a: 'bk', b: 'dk', k: 'data', n: 2 },
        { a: 'bk', b: 'dk', k: 'data', fast: true },
      ],
      note: [{ at: [560, 384], t: 'Đĩa chậm khi phải tìm chỗ ghi khắp nơi', tone: 'warn', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Cuốn sổ ghi nối đuôi',
      tag: 'Ví von',
      head: 'Log: cuốn sổ chỉ viết tiếp trang cuối',
      say: 'Kafka lưu mỗi partition như một cuốn sổ: chỉ viết tiếp vào trang cuối, không bao giờ sửa trang cũ. Cấu trúc này gọi là log. Vì luôn ghi nối đuôi, đầu ghi của ổ đĩa chỉ việc chạy thẳng một mạch, nên ngay cả ổ cứng thường cũng ghi rất nhanh.',
      set: merge(hide('dk', 'Ld'), show('lg', 'Lw'), { lg: { items: ['#37', '#38', '#39', '#40', '#41', '#42'] } }),
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #42', n: 1 },
        { a: 'bk', b: 'lg', k: 'data', t: '#42', n: 2 },
      ],
      note: [{ at: [610, 370], t: 'Chỉ thêm vào cuối, không sửa bản cũ', tone: 'info', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Đọc không xoá',
      tag: 'Cơ chế',
      head: 'Đọc không xoá, mỗi bên tự nhớ offset',
      say: 'Mỗi bản ghi có một số thứ tự tăng dần gọi là offset. Bên đọc, tức consumer, đọc xong không xoá gì cả. Mỗi bên tự nhớ mình đã đọc tới offset nào. Email đọc tới 5, thống kê mới tới 2, không ai làm phiền ai, và muốn đọc lại từ đầu cũng được.',
      set: merge(show('c1', 'c2', 'Lr1', 'Lr2'), { lg: { items: ['#37', '#38', '#39', '#40', '#41', '#42', '#43'] } }),
      go: [
        { a: 'lg', b: 'c1', k: 'read', t: 'offset 5', n: 1 },
        { a: 'lg', b: 'c2', k: 'read', t: 'offset 2', n: 2, with: true },
      ],
      note: [{ at: [560, 370], t: 'Mỗi bên đọc tự giữ chỗ của mình', tone: 'ok', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Page cache',
      tag: 'Cơ chế',
      head: 'Ghi vào RAM của hệ điều hành trước',
      say: 'Mẹo thứ hai: broker không ghi thẳng xuống đĩa mà ghi vào page cache, tức phần RAM hệ điều hành dùng làm bộ đệm cho file. Ghi vào RAM là xong, hệ điều hành tự xả xuống đĩa sau. Kafka cũng không ép ghi đĩa sau mỗi lần ghi. Độ an toàn đến từ việc có nhiều bản sao trên nhiều máy, phần sau sẽ nói.',
      set: merge(hide('lg', 'c1', 'c2', 'Lw', 'Lr1', 'Lr2'), show('pc', 'dk', 'Lpc', 'Ldk'), { dk: { x: 850, st: undefined, b: undefined } }),
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'lô 500 bản ghi', n: 1 },
        { a: 'bk', b: 'pc', k: 'data', n: 2 },
        { a: 'pc', b: 'dk', k: 'data', n: 3, d: 500 },
      ],
      note: [{ at: 'pc', t: 'Ghi vào RAM là xong, đĩa ghi sau', tone: 'ok', dy: -100, max: 22 }],
    },
    {
      name: 'Zero-copy',
      tag: 'Cơ chế',
      head: 'Zero-copy: từ RAM ra mạng, không đi vòng',
      say: 'Khi consumer đọc dữ liệu vừa ghi, dữ liệu thường vẫn nằm sẵn trong page cache. Cách thông thường là chép lên bộ nhớ của ứng dụng rồi chép ngược xuống để gửi đi. Kafka dùng zero-copy, tức lời gọi sendfile: hệ điều hành đẩy thẳng từ page cache ra card mạng. Lưu ý: bật mã hoá TLS thì mất lợi thế này, vì dữ liệu phải qua ứng dụng để mã hoá.',
      set: merge(hide('pr', 'bk', 'dk', 'Lp', 'Lpc', 'Ldk'), show('mbk', 'jvm', 'nic', 'cs', 'Lj1', 'Lj2', 'Lz1', 'Lz2'), {
        pc: { x: 300, y: 300 },
        jvm: { o: 0.5, b: 'bỏ qua' },
      }),
      go: [
        { a: 'pc', b: 'nic', k: 'read', t: 'sendfile', n: 1 },
        { a: 'nic', b: 'cs', k: 'read', n: 2 },
      ],
      note: [{ at: 'cs', t: 'Không chép qua bộ nhớ của Kafka', tone: 'ok', dy: 104, max: 18 }],
    },
    {
      name: 'Một máy chết',
      tag: 'Vấn đề',
      head: 'Một máy chết thì dữ liệu ở đâu?',
      say: 'Giờ tới câu hỏi đáng sợ hơn: máy chứa dữ liệu chết thì sao? Kafka giữ mỗi partition trên nhiều máy, thường là ba, gọi là replication factor bằng 3. Một máy làm leader, nhận mọi lượt ghi. Các máy còn lại là follower, liên tục hỏi leader có gì mới rồi chép về.',
      set: merge(hide(...FAST), show('pr', 'bk', 'Lp', 'f1', 'f2', 'Lf1', 'Lf2'), { bk: { x: 330, s: 'leader của P0' }, pc: { x: 540, y: 262 } }),
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #42', n: 1 },
        { a: 'bk', b: 'f1', k: 'data', n: 2 },
        { a: 'bk', b: 'f2', k: 'data', with: true },
      ],
      note: [{ at: [600, 424], t: 'Ba máy, ba bản sao của cùng một partition', tone: 'info', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'ISR',
      tag: 'Ví von',
      head: 'ISR: nhóm bản sao đang chép kịp',
      say: 'Những bản sao đang bắt kịp leader tạo thành một nhóm gọi là ISR, viết tắt của in-sync replicas. Hãy nghĩ tới nhóm bạn cùng chép bài: ai chép kịp thì còn trong nhóm, ai tụt lại quá xa thì bị gạch tên. Khi leader chết, chỉ máy trong ISR mới được lên thay.',
      set: merge(show('isr'), { f1: { st: 'ok', b: 'trong ISR' }, f2: { st: 'ok', b: 'trong ISR' } }),
      go: [
        { a: 'bk', b: 'f1', k: 'data', n: 1 },
        { a: 'bk', b: 'f2', k: 'data', with: true },
      ],
      note: [{ at: [600, 424], t: 'Chỉ máy trong ISR được lên làm leader', tone: 'info', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'acks=all',
      tag: 'Cơ chế',
      head: 'acks=all và min.insync.replicas',
      say: 'Producer dùng acks bằng all thì leader chỉ báo xong khi mọi máy trong ISR đã chép. Đi kèm là cấu hình min.insync.replicas bằng 2: ISR phải còn ít nhất hai máy thì mới nhận ghi. Như vậy mỗi đơn hàng đã báo thành công luôn nằm trên ít nhất hai máy.',
      set: { f1: { st: undefined, b: undefined }, f2: { st: undefined, b: undefined }, bk: { b: 'ISR ≥ 2' } },
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #42', n: 1 },
        { a: 'bk', b: 'f1', k: 'data', n: 2 },
        { a: 'bk', b: 'f2', k: 'data', with: true },
        { a: 'pr', b: 'bk', k: 'res', t: 'đủ ISR: xong', back: true, n: 3 },
      ],
      note: [{ at: [600, 424], t: 'Báo xong nghĩa là đã nằm trên ít nhất hai máy', tone: 'ok', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Follower tụt lại',
      tag: 'Lỗi hay gặp',
      head: 'Một follower chậm bị gạch khỏi ISR',
      say: 'Lỗi hay gặp đầu tiên. Broker 3 đầy đĩa hoặc dừng lâu vì dọn rác bộ nhớ, tụt lại quá replica.lag.time.max.ms, mặc định 30 giây. Leader gạch nó khỏi ISR. ISR còn hai máy, vẫn đủ mức tối thiểu, nên producer ghi bình thường. Nhưng lúc này bạn chỉ còn hai bản sao.',
      set: { isr: { w: 430 }, f2: { st: 'bad', b: 'chậm 40 giây' } },
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #43', n: 1 },
        { a: 'bk', b: 'f1', k: 'data', n: 2 },
        { a: 'pr', b: 'bk', k: 'res', t: 'xong', back: true, n: 3 },
      ],
      note: [{ at: [600, 424], t: 'Ra khỏi ISR: leader không chờ nó nữa', tone: 'warn', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Từ chối ghi',
      tag: 'Lỗi hay gặp',
      head: 'ISR dưới mức tối thiểu: Kafka từ chối ghi',
      say: 'Giờ Broker 2 cũng mất kết nối. ISR chỉ còn leader, ít hơn min.insync.replicas. Producer dùng acks bằng all nhận lỗi không đủ bản sao, và Kafka từ chối ghi. Nhiều người tưởng Kafka hỏng, thật ra đó là thiết kế: thà báo lỗi còn hơn nhận dữ liệu rồi làm mất.',
      set: { isr: { w: 140 }, f1: { st: 'bad', b: 'mất kết nối' } },
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #44', n: 1 },
        { a: 'pr', b: 'bk', k: 'err', t: 'NotEnoughReplicas', back: true, n: 2 },
      ],
      note: [{ at: [600, 424], t: 'Thà báo lỗi còn hơn làm mất dữ liệu', tone: 'warn', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Để mặc định = 1',
      tag: 'Lỗi hay gặp',
      head: 'Để mặc định min.insync.replicas = 1',
      say: 'Còn đây là lỗi cấu hình hay gặp nhất. min.insync.replicas mặc định là 1. Khi ISR chỉ còn leader, acks bằng all vẫn báo thành công, dù đơn 44 chỉ nằm trên đúng một máy. Máy đó hỏng ổ đĩa là đơn 44 mất hẳn. acks bằng all mà thiếu min.insync.replicas thì chỉ an toàn trên giấy.',
      set: { bk: { st: 'bad', b: 'ISR ≥ 1' }, f1: { b: 'không có #44' } },
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'đơn #44', n: 1 },
        { a: 'pr', b: 'bk', k: 'res', t: 'xong (chỉ 1 máy)', back: true, n: 2 },
      ],
      note: [{ at: [600, 424], t: 'Chỉ một máy giữ đơn: máy đó hỏng là mất', tone: 'bad', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Cấu hình an toàn',
      tag: 'Cách sửa',
      head: 'Bộ ba đi cùng nhau: 3, 2 và all',
      say: 'Cách sửa là một bộ ba đi cùng nhau cho dữ liệu quan trọng: replication factor bằng 3, min.insync.replicas bằng 2, và producer dùng acks bằng all. Mất một máy vẫn ghi được, mất hai máy thì dừng ghi chứ không mất dữ liệu. Giữ unclean.leader.election.enable bằng false để máy tụt lại không được lên làm leader.',
      set: {
        isr: { w: 640 },
        bk: { st: 'ok', b: 'ISR ≥ 2' },
        f1: { st: 'ok', b: 'trong ISR' },
        f2: { st: 'ok', b: 'trong ISR' },
      },
      go: [
        { a: 'pr', b: 'bk', k: 'msg', t: 'acks=all', n: 1 },
        { a: 'bk', b: 'f1', k: 'data', n: 2 },
        { a: 'bk', b: 'f2', k: 'data', with: true },
        { a: 'pr', b: 'bk', k: 'res', t: 'xong', back: true, n: 3 },
      ],
      note: [{ at: [600, 424], t: 'replication factor 3 · min.insync 2 · acks=all', tone: 'ok', dy: 0, line: false, max: 26 }],
    },
    {
      name: 'Cách phát hiện',
      tag: 'Cách phát hiện',
      head: 'Ba chỉ số báo trước khi mất dữ liệu',
      say: 'Làm sao biết sớm? Theo dõi chỉ số UnderReplicatedPartitions của broker: lớn hơn 0 nghĩa là có bản sao đang tụt lại. UnderMinIsrPartitionCount lớn hơn 0 thì partition đó đã dừng nhận ghi với acks bằng all. Phía producer, lỗi NotEnoughReplicas trong log là dấu hiệu cuối cùng.',
      set: { isr: { w: 430 }, bk: { st: undefined, b: undefined }, f1: { st: undefined, b: undefined }, f2: { st: 'warn', b: 'tụt lại' } },
      note: [
        { at: [770, 424], t: 'UnderReplicatedPartitions > 0: có bản sao tụt lại', tone: 'warn', dy: 0, line: false, max: 26 },
        { at: [490, 424], t: 'UnderMinIsrPartitionCount > 0: đã dừng ghi', tone: 'bad', dy: 0, line: false, max: 26 },
        { at: [112, 424], t: 'Producer gặp lỗi NotEnoughReplicas', tone: 'info', dy: 0, line: false, max: 18 },
      ],
    },
    {
      name: 'Retention',
      tag: 'Cơ chế',
      head: 'Dữ liệu cũ: xoá nguyên file segment',
      say: 'Dữ liệu cũ đi đâu? Log được chia thành nhiều file gọi là segment. Kafka không xoá từng bản ghi mà xoá nguyên file segment cũ khi quá hạn retention.ms, mặc định 7 ngày, hoặc khi vượt retention.bytes. Xoá cả file nên rất rẻ. Lưu ý: consumer dừng lâu hơn hạn đó sẽ mất phần chưa kịp đọc.',
      set: merge(hide(...REP), show('sg0', 'sg1', 'sg2', 'Ls'), {
        bk: { x: 290, s: 'Kafka' },
        f2: { st: undefined, b: undefined },
        sg0: { o: 0.45, st: 'bad' },
      }),
      go: [{ a: 'bk', b: 'sg2', k: 'data', t: '#2001', n: 1 }],
      note: [
        { at: 'sg0', t: 'Quá 7 ngày: xoá cả file, không xoá từng bản ghi', tone: 'info', dy: -122, max: 24 },
        { at: [810, 410], t: 'Consumer dừng quá 7 ngày: mất phần chưa đọc', tone: 'warn', dy: 0, line: false, max: 26 },
      ],
    },
    {
      name: 'Compaction',
      tag: 'Cơ chế',
      head: 'Compaction: mỗi key chỉ giữ bản mới nhất',
      say: 'Còn một cách giữ dữ liệu khác gọi là compaction. Thay vì xoá theo thời gian, Kafka chỉ giữ bản ghi mới nhất của mỗi key. Ví dụ topic lưu trạng thái đơn hàng: đơn A đổi trạng thái ba lần, sau khi dọn chỉ còn trạng thái cuối. Dịch vụ mới khởi động đọc từ đầu là có ngay trạng thái hiện tại.',
      set: merge(hide('pr', 'Lp', 'sg0', 'sg1', 'sg2', 'Ls'), show('ga', 'gb', 'la', 'lb', 'Lc', 'c3', 'Lc3'), {
        bk: { o: 0 },
        sg0: { st: undefined },
        la: {
          items: [
            { v: 'A:1', tone: 'bad' },
            { v: 'B:1', tone: 'bad' },
            { v: 'A:2', tone: 'bad' },
            { v: 'C:1', tone: 'ok' },
            { v: 'B:2', tone: 'ok' },
            { v: 'A:3', tone: 'ok' },
          ],
        },
        lb: { items: [{ v: 'C:1', tone: 'ok' }, { v: 'B:2', tone: 'ok' }, { v: 'A:3', tone: 'ok' }] },
      }),
      go: [
        { a: 'la', b: 'lb', k: 'data', n: 1 },
        { a: 'lb', b: 'c3', k: 'read', t: 'đọc từ đầu', n: 2 },
      ],
      note: [{ at: 'la', t: 'Ô đỏ: đã có bản mới hơn cùng key', tone: 'bad', dx: 300, dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Ba điều nên nhớ về broker',
      say: 'Tóm lại ba điều. Kafka nhanh nhờ ghi nối đuôi, page cache và zero-copy. Dữ liệu an toàn nhờ bộ ba replication factor 3, min.insync.replicas 2 và acks bằng all. Và dữ liệu cũ bị xoá theo segment, hoặc dọn theo key bằng compaction.',
      set: merge(hide('ga', 'gb', 'la', 'lb', 'Lc', 'c3', 'Lc3'), show('pr', 'Lp', 'isr', 'f1', 'f2', 'Lf1', 'Lf2'), {
        bk: { o: 1, x: 330, s: 'leader của P0', st: 'ok', b: 'ISR ≥ 2' },
        isr: { w: 640 },
        f1: { st: 'ok' },
        f2: { st: 'ok' },
      }),
      note: [
        { at: [200, 424], t: 'Nối đuôi + page cache + zero-copy: nhanh', tone: 'ok', dy: 0, line: false, max: 22 },
        { at: [600, 424], t: 'RF 3 + min.insync 2 + acks=all: không mất', tone: 'ok', dy: 0, line: false, max: 24 },
      ],
    },
  ],

  keys: [
    'Mỗi partition là một log chỉ ghi nối đuôi; ghi tuần tự nên ổ đĩa thường cũng nhanh.',
    'Đọc không xoá: mỗi consumer tự nhớ offset của mình.',
    'Broker ghi vào page cache, đọc ra mạng bằng zero-copy (sendfile); bật TLS thì mất zero-copy.',
    'ISR là nhóm bản sao bắt kịp leader; tụt quá replica.lag.time.max.ms thì bị loại.',
    'acks=all chỉ an toàn khi đi cùng min.insync.replicas=2 và replication factor 3.',
    'ISR dưới mức tối thiểu thì Kafka từ chối ghi: đó là thiết kế, không phải sự cố.',
    'Retention xoá nguyên file segment; compaction giữ bản mới nhất của mỗi key.',
  ],
  code: `# Topic quan trọng: không mất dữ liệu khi một máy chết
replication.factor=3
min.insync.replicas=2              # mặc định là 1
unclean.leader.election.enable=false
replica.lag.time.max.ms=30000

# Giữ dữ liệu
retention.ms=604800000             # 7 ngày
cleanup.policy=delete              # hoặc compact

# Producer
acks=all

# Tìm partition đang thiếu bản sao
kafka-topics.sh --bootstrap-server localhost:9092 --describe --under-replicated-partitions
kafka-topics.sh --bootstrap-server localhost:9092 --describe --under-min-isr-partitions`,
  quiz: [
    {
      q: 'Vì sao Kafka nhanh dù ghi xuống đĩa?',
      a: ['Ghi nối đuôi tuần tự và dựa vào page cache', 'Giữ mọi dữ liệu trong RAM, không ghi đĩa', 'Bắt buộc chạy trên ổ SSD tốc độ rất cao'],
      k: 0,
      why: 'Ghi tuần tự rẻ, dữ liệu mới thường còn trong RAM, và zero-copy đưa thẳng ra mạng.',
    },
    {
      q: 'Replication factor 3, min.insync.replicas=2, acks=all. ISR chỉ còn 1 máy thì sao?',
      a: ['Producer nhận lỗi, Kafka không ghi', 'Vẫn ghi bình thường vào leader còn lại', 'Kafka tự thêm một broker mới vào ISR'],
      k: 0,
      why: 'Kafka từ chối ghi để giữ cam kết: đã báo xong là nằm trên ít nhất hai máy.',
    },
    {
      q: 'Đã đặt acks=all nhưng để min.insync.replicas mặc định. Rủi ro là gì?',
      a: ['Không có rủi ro vì acks=all đã đủ an toàn', 'ISR chỉ còn leader vẫn báo ghi xong', 'Producer sẽ không bao giờ ghi được bản nào'],
      k: 1,
      why: 'Mặc định là 1, nên acks=all chỉ chờ đúng một máy khi các follower đã tụt lại.',
    },
  ],
};
