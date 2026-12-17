// Kafka Streams: đếm theo key có trạng thái, state store và changelog, khôi phục, repartition, cửa sổ thời gian, sự kiện đến muộn, exactly-once.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const M = (...vs) => vs.map((v) => (typeof v === 'string' ? { v, k: 'msg' } : v));
const ok = (v) => ({ v, tone: 'ok' });
const bad = (v) => ({ v, tone: 'bad' });
const warn = (v) => ({ v, tone: 'warn' });

const IN = M('u1', 'u2', 'u1', 'u3', 'u1', 'u2');
const S = {
  full: [
    { c: ['u1', '10:00', '3'] },
    { c: ['u2', '10:00', '2'] },
    { c: ['u3', '10:00', '1'] },
  ],
  okr: [
    { c: ['u1', '10:00', '3'], tone: 'ok' },
    { c: ['u2', '10:00', '2'], tone: 'ok' },
    { c: ['u3', '10:00', '1'], tone: 'ok' },
  ],
  empty: [
    { c: ['u1', '10:00', '0'], tone: 'bad' },
    { c: ['u2', '10:00', '0'], tone: 'bad' },
    { c: ['u3', '10:00', '0'], tone: 'bad' },
  ],
  half: [
    { c: ['u1', '10:00', '2'], tone: 'warn' },
    { c: ['u2', '10:00', '1'], tone: 'warn' },
    { c: ['u3', '10:00', '1'] },
  ],
  late: [
    { c: ['u1', '10:00', '3'] },
    { c: ['u2', '10:00', '2'] },
    { c: ['u1', '10:01', '1'], tone: 'warn' },
  ],
};

export const kafkaStreams = {
  id: 'kafka-streams',
  kind: 'flow',
  m: 'kafka',
  map: [7.8, 0.8, 1.1],
  title: 'Kafka Streams',
  sub: 'Đếm click mỗi người theo phút, restart là số về không, chạy hai máy thì mỗi máy đếm một nửa. State store và changelog, khôi phục trạng thái, repartition, cửa sổ thời gian, sự kiện đến muộn và exactly-once.',
  min: 12,
  legend: ['read', 'data', 'msg', 'err'],
  legendNames: { read: 'Đọc vào', data: 'Ghi trạng thái', msg: 'Ghi ra topic', err: 'Lỗi / bỏ' },

  groups: [],

  nodes: [
    { id: 'in', icon: 'log', x: 230, y: 160, t: 'click', cap: 6, items: IN },
    { id: 'ap', icon: 'server', x: 560, y: 160, t: 'App đếm click', s: 'theo người, mỗi phút' },
    { id: 'out', icon: 'log', x: 840, y: 160, t: 'Ra', cap: 4, items: [] },
    { id: 'cl', icon: 'log', x: 230, y: 390, t: 'Log', cap: 6, items: [], o: 0 },
    { id: 'ss', icon: 'table', x: 560, y: 390, cw: 70, cols: ['user', 'phut', 'dem'], rows: S.full, t: 'State store' },
    { id: 'rp', icon: 'box', g: 'arrow', tint: '#0e8f9e', x: 850, y: 390, w: 200, h: 56, t: 'Topic repartition', s: 'chia lại theo key', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'in', b: 'ap', k: 'read' },
    { id: 'L2', a: 'ap', b: 'out', k: 'msg' },
    { id: 'L3', a: 'ap', b: 'ss', k: 'data' },
  ],

  steps: [
    {
      name: 'Số đếm về không',
      tag: 'Vấn đề',
      head: 'Đếm trong HashMap: restart là mất, hai máy thì mỗi máy một nửa',
      say: 'Cần dashboard số click của mỗi người dùng theo từng phút. Cách nhanh nhất: viết một consumer, giữ một HashMap trong RAM, mỗi click cộng một. Deploy lại là cả map biến mất, số đếm về không. Chạy hai máy cho đủ tải thì Kafka chia partition cho hai máy, mỗi máy chỉ thấy một phần click, mỗi máy báo một con số khác nhau. Trạng thái nằm trong RAM của một tiến trình là trạng thái sẽ mất.',
      set: { ap: { st: 'bad', b: 'vừa restart' }, ss: { st: 'bad', t: 'HashMap', rows: S.empty }, out: { st: 'bad', items: M(bad('0')) } },
      go: [
        { a: 'in', b: 'ap', k: 'read', t: 'click', n: 1 },
        { a: 'ap', b: 'out', k: 'err', t: 'u1: 0', d: 700 },
      ],
    },
    {
      name: 'Sổ tay và bản sao',
      tag: 'Ví von',
      head: 'Mỗi người giữ một sổ tay, mỗi dòng ghi đều chụp gửi về kho',
      say: 'Hình dung mỗi nhân viên giữ một cuốn sổ tay để đếm nhanh, không phải chạy lên kho mỗi lần. Nhưng mỗi dòng ghi vào sổ đều được chụp lại gửi về kho lưu trữ. Ai nghỉ việc, người thay chỉ cần lấy các bản chụp ra chép lại là có đúng cuốn sổ cũ. Kafka Streams làm y như vậy: sổ tay là state store nằm cạnh ứng dụng, bản chụp là một topic changelog trong Kafka.',
      set: { ap: { st: undefined, b: undefined }, ss: { st: undefined, t: 'State store', rows: S.full }, out: { st: undefined, items: [] } },
    },
    {
      name: 'Một topology đếm',
      tag: 'Cơ chế',
      head: 'Đọc stream, nhóm theo key, cửa sổ một phút, đếm, ghi kết quả ra topic',
      say: 'Bạn mô tả việc cần làm như một chuỗi bước: đọc topic click, nhóm theo user id, chia cửa sổ một phút, đếm. Kafka Streams là một thư viện chạy ngay trong ứng dụng Java của bạn, không phải một cụm riêng. Số đếm hiện tại nằm trong state store, mặc định là RocksDB trên đĩa cục bộ. Mỗi khi số đếm thay đổi, kết quả mới được ghi ra một topic khác để dashboard đọc.',
      set: { ap: { st: 'ok', b: 'groupBy, window, count' }, ss: { st: 'ok', rows: S.okr }, out: { st: 'ok', items: M(ok('u1:3'), ok('u2:2'), ok('u3:1')) } },
      go: [
        { a: 'in', b: 'ap', k: 'read', t: 'u1', n: 1 },
        { a: 'ap', b: 'ss', k: 'data', t: 'u1 +1', d: 500 },
        { a: 'ap', b: 'out', k: 'msg', t: 'u1: 3', n: 2, d: 1000 },
      ],
    },
    {
      name: 'Changelog',
      tag: 'Cơ chế',
      head: 'Mỗi thay đổi của state store được ghi kèm vào một topic changelog',
      say: 'Mỗi lần state store thay đổi, Kafka Streams ghi kèm bản ghi key và giá trị mới vào một topic changelog, bật compaction để chỉ giữ giá trị mới nhất của mỗi key. Khi máy chết hay task chuyển sang máy khác, máy mới đọc changelog từ đầu và dựng lại state store. RocksDB trên đĩa chỉ là bản cục bộ để đọc nhanh, nguồn sự thật nằm trong Kafka.',
      set: merge(show('cl'), { cl: { st: 'ok', b: 'compacted', items: M(ok('u1'), ok('u2'), ok('u3')) }, ss: { st: 'ok', rows: S.okr }, ap: { st: 'ok', b: 'ghi kèm changelog' } }),
      go: [
        { a: 'ap', b: 'ss', k: 'data', t: 'u1 = 3', n: 1 },
        { a: 'ss', b: 'cl', k: 'data', t: 'u1 = 3', d: 600 },
      ],
    },
    {
      name: 'Khôi phục lâu',
      tag: 'Lỗi hay gặp',
      head: 'State lớn: máy mới đọc lại changelog hàng chục phút mới chạy được',
      say: 'Khôi phục đúng nhưng có thể rất lâu. State chục gigabyte thì máy mới phải đọc lại cả changelog, trong lúc đó partition ấy không được xử lý, lag tăng. Pod trên Kubernetes mà dùng đĩa tạm thì mỗi lần deploy đều phải khôi phục từ đầu. Cách giảm: gắn ổ lưu trữ bền cho RocksDB để chỉ phải đọc phần thiếu, bật standby replicas để có máy dự phòng giữ sẵn bản sao, và chia nhiều partition để mỗi phần nhỏ hơn.',
      set: { ap: { st: 'warn', b: 'đang khôi phục 18 phút' }, ss: { st: 'warn', rows: S.half }, cl: { st: 'info', b: '12 GB', items: M('u1', 'u2', 'u3', 'u4', 'u5', 'u6') }, out: { st: 'warn', items: [] } },
      go: [
        { a: 'cl', b: 'ss', k: 'read', t: 'đọc lại', n: 1 },
        { a: 'cl', b: 'ss', k: 'read', t: 'đọc lại', fast: true, d: 500 },
        { a: 'cl', b: 'ss', k: 'read', t: 'đọc lại', fast: true, d: 900 },
      ],
    },
    {
      name: 'Đổi key là chia lại',
      tag: 'Cơ chế',
      head: 'Đổi key thì dữ liệu phải đi qua một topic repartition',
      say: 'Mỗi task xử lý một partition và giữ state cho đúng các key nằm trong partition đó. Nếu topic click có key là session id mà bạn muốn đếm theo user id, cùng một user sẽ nằm rải rác nhiều partition. Kafka Streams tự tạo một topic repartition: ghi lại mọi bản ghi với key mới, rồi đọc lại để mọi click của một user về đúng một task. Đúng, nhưng tốn gấp đôi lượt ghi và đọc.',
      set: merge(show('rp'), hide('cl'), { rp: { st: 'info', b: 'key = user_id' }, ap: { st: 'info', b: 'selectKey(user)' }, ss: { st: 'ok', rows: S.okr }, out: { st: undefined, items: [] }, in: { items: M('s9', 's4', 's7', 's9', 's2', 's4') } }),
      go: [
        { a: 'in', b: 'ap', k: 'read', t: 'key = session', n: 1 },
        { a: 'ap', b: 'rp', k: 'msg', t: 'key = user', d: 600 },
        { a: 'rp', b: 'ap', k: 'read', t: 'đọc lại', n: 2, d: 1100 },
      ],
    },
    {
      name: 'Join lệch partition',
      tag: 'Lỗi hay gặp',
      head: 'Join hai topic có số partition khác nhau, hoặc đổi key không cần thiết',
      say: 'Hai lỗi hay gặp quanh chuyện này. Một là join hai topic mà số partition khác nhau, hoặc producer hai bên chia key theo cách khác nhau: bản ghi cùng key nằm ở hai task khác nhau, join không bao giờ khớp, ứng dụng báo lỗi khi khởi động hoặc âm thầm trả thiếu. Hai là gọi selectKey hay groupBy với key mới khi không cần, thêm một topic repartition và gấp đôi tải. Hãy để producer ghi đúng key ngay từ đầu.',
      set: { rp: { st: 'bad', b: '12 với 8 partition' }, ap: { st: 'bad', b: 'join không khớp' }, ss: { st: 'warn', rows: S.half } },
      go: [{ a: 'rp', b: 'ap', k: 'err', t: 'u1 ở task khác', n: 1 }],
    },
    {
      name: 'Thời gian của sự kiện',
      tag: 'Cơ chế',
      head: 'Cửa sổ tính theo lúc sự kiện xảy ra, không phải lúc nó tới máy',
      say: 'Một click lúc mười giờ không phẩy năm mươi chín có thể tới Kafka lúc mười giờ một phút, vì điện thoại mất sóng. Kafka Streams xếp nó vào cửa sổ theo thời gian của bản ghi, mặc định là timestamp producer gắn vào, tức là vẫn vào phút mười giờ. Đó là event time. Nếu bạn đếm theo giờ máy nhận, gọi là processing time, số liệu sẽ dồn sai sang phút sau mỗi khi mạng chậm.',
      set: merge(hide('rp'), { ap: { st: 'info', b: 'event time' }, ss: { st: 'info', rows: S.full }, in: { items: M('u1', 'u2', 'u1', 'u3', 'u1', warn('u1')) } }),
      go: [{ a: 'in', b: 'ap', k: 'read', t: 'click 9:59:58', n: 1 }],
    },
    {
      name: 'Sự kiện đến muộn',
      tag: 'Lỗi hay gặp',
      head: 'Tới sau thời gian ân hạn thì bị bỏ, không báo lỗi gì',
      say: 'Cửa sổ không mở mãi. Sau khi phút đã qua cộng thêm thời gian ân hạn, gọi là grace period, cửa sổ đóng. Bản ghi thuộc phút đó tới muộn hơn sẽ bị bỏ, chỉ tăng một chỉ số dropped records. Không ai nhìn chỉ số đó thì số liệu thiếu mà không biết. Một chuyện nữa: mỗi bản ghi đến lại phát ra một kết quả mới. Muốn chỉ phát một kết quả cuối khi cửa sổ đóng, dùng suppress.',
      set: { ap: { st: 'bad', b: 'bỏ: quá grace' }, ss: { st: 'warn', rows: S.late }, out: { st: 'warn', items: M('u1:3', warn('u1:1')) }, in: { items: M('u1', 'u2', 'u1', 'u3', 'u1', bad('u1')) } },
      go: [
        { a: 'in', b: 'ap', k: 'err', t: 'trễ 10 phút', n: 1 },
        { a: 'ap', b: 'out', k: 'msg', t: 'kết quả mỗi lần', n: 2, d: 800 },
      ],
    },
    {
      name: 'Exactly-once trong Kafka',
      tag: 'Cơ chế',
      head: 'Ghi kết quả, changelog và offset trong cùng một giao dịch Kafka',
      say: 'Mặc định Kafka Streams là ít nhất một lần: chết giữa chừng thì xử lý lại vài bản ghi, số đếm có thể cộng hai lần. Bật processing guarantee exactly once v2, nó ghi kết quả ra topic, ghi changelog và commit offset đầu vào trong cùng một giao dịch Kafka. Hoặc tất cả, hoặc không gì cả. Bên đọc topic kết quả phải đặt isolation level read committed. Bảo đảm này chỉ trong phạm vi Kafka, gọi ra API ngoài thì không có.',
      set: merge(show('cl'), { ap: { st: 'ok', b: 'exactly_once_v2' }, ss: { st: 'ok', rows: S.okr }, cl: { st: 'ok', b: 'cùng giao dịch', items: M(ok('u1'), ok('u2'), ok('u3')) }, out: { st: 'ok', items: M(ok('u1:3'), ok('u2:2'), ok('u3:1')) }, in: { items: IN } }),
      go: [
        { a: 'ap', b: 'out', k: 'msg', t: 'kết quả', n: 1 },
        { a: 'ss', b: 'cl', k: 'data', t: 'changelog', d: 300 },
        { a: 'ap', b: 'in', k: 'data', t: 'offset', d: 600 },
      ],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Lag, thời gian khôi phục, bản ghi bị bỏ vì muộn, kích thước state',
      say: 'Theo dõi lag đầu vào của ứng dụng như mọi consumer. Theo dõi trạng thái REBALANCING kéo dài và thời gian khôi phục state sau mỗi deploy. Đặt cảnh báo cho chỉ số dropped records, vì đó là dữ liệu bị bỏ âm thầm. Theo dõi dung lượng RocksDB trên đĩa và số topic repartition, changelog tự sinh. Và so số liệu với một nguồn khác, như đếm lại từ database mỗi ngày, để biết kết quả có lệch không.',
      set: { ap: { st: 'info', b: 'dropped-records' }, ss: { st: 'info', rows: S.full }, cl: { st: 'info', b: 'thời gian khôi phục' }, out: { st: 'info', items: M('u1:3', 'u2:2') } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Trạng thái nằm cạnh ứng dụng, bản sao nằm trong Kafka',
      say: 'Tóm lại. Đừng giữ trạng thái đếm trong RAM của consumer. Kafka Streams giữ state cục bộ trong RocksDB và ghi mọi thay đổi vào changelog để khôi phục khi máy chết. State lớn thì dùng đĩa bền và standby replicas để khôi phục nhanh. Đổi key là sinh topic repartition, join cần cùng số partition và cùng cách chia. Cửa sổ theo event time, đặt grace hợp lý và theo dõi bản ghi bị bỏ. Cần chính xác tuyệt đối trong Kafka thì bật exactly once v2.',
      set: { ap: { st: 'ok', b: undefined }, ss: { st: 'ok', rows: S.okr }, cl: { st: 'ok', b: undefined }, out: { st: 'ok', items: M(ok('u1:3'), ok('u2:2'), ok('u3:1')) } },
    },
  ],

  keys: [
    'Kafka Streams là thư viện chạy trong ứng dụng; mỗi task giữ state cho đúng các key của partition nó xử lý.',
    'State store (RocksDB) ghi mọi thay đổi vào topic changelog đã bật compaction; khôi phục bằng cách đọc lại changelog.',
    'State lớn: dùng đĩa bền và standby replicas để không phải khôi phục từ đầu mỗi lần deploy.',
    'Đổi key sinh topic repartition; join cần hai topic cùng số partition và cùng cách chia key.',
    'Cửa sổ theo event time; bản ghi tới sau grace period bị bỏ âm thầm, hãy theo dõi dropped records.',
    'exactly_once_v2: kết quả, changelog và offset trong một giao dịch Kafka; bên đọc dùng read_committed.',
  ],
  code: `StreamsBuilder b = new StreamsBuilder();
b.stream("clicks", Consumed.with(Serdes.String(), clickSerde))     // key = user_id
 .groupByKey()
 .windowedBy(TimeWindows.ofSizeAndGrace(Duration.ofMinutes(1), Duration.ofMinutes(2)))
 .count(Materialized.as("clicks-per-minute"))
 .suppress(Suppressed.untilWindowCloses(Suppressed.BufferConfig.unbounded()))
 .toStream()
 .to("clicks-per-minute-out");

props.put(StreamsConfig.PROCESSING_GUARANTEE_CONFIG, StreamsConfig.EXACTLY_ONCE_V2);
props.put(StreamsConfig.NUM_STANDBY_REPLICAS_CONFIG, 1);
props.put(StreamsConfig.STATE_DIR_CONFIG, "/data/streams");      // ổ lưu trữ bền`,
  quiz: [
    {
      q: 'Consumer tự đếm click trong một HashMap trong RAM. Vấn đề chính là gì?',
      a: ['HashMap không đủ nhanh để đếm vài nghìn click mỗi giây', 'Restart là mất số, nhiều máy thì mỗi máy đếm một phần', 'Kafka không cho consumer giữ dữ liệu trong bộ nhớ'],
      k: 1,
      why: 'Trạng thái chỉ nằm trong một tiến trình, và mỗi máy chỉ thấy một số partition.',
    },
    {
      q: 'Kafka Streams chạy ở đâu?',
      a: ['Như một thư viện ngay trong ứng dụng của bạn', 'Trên chính các broker Kafka, nằm ngay cạnh dữ liệu', 'Trên một cụm xử lý riêng do Kafka quản lý'],
      k: 0,
      why: 'Thêm máy chạy ứng dụng là thêm năng lực xử lý, không cần cụm riêng.',
    },
    {
      q: 'Topic changelog của một state store dùng để làm gì?',
      a: ['Gửi kết quả đếm cho dashboard đọc trực tiếp', 'Ghi lại lịch sử các lỗi xử lý để đội vận hành điều tra về sau', 'Dựng lại state store khi máy chết hay task chuyển đi'],
      k: 2,
      why: 'Mọi thay đổi của state được ghi kèm vào changelog, nguồn sự thật nằm trong Kafka.',
    },
    {
      q: 'Vì sao topic changelog thường bật compaction?',
      a: ['Để chỉ giữ giá trị mới nhất của mỗi key, khôi phục nhanh hơn', 'Để Kafka nén toàn bộ dữ liệu bằng gzip và tiết kiệm được nhiều đĩa', 'Để changelog tự xoá hết sau mỗi lần deploy mới'],
      k: 0,
      why: 'Không cần đọc lại mọi giá trị cũ của một key, chỉ cần giá trị cuối.',
    },
    {
      q: 'Sau mỗi lần deploy, ứng dụng mất 20 phút mới xử lý lại được. Nguyên nhân hay gặp?',
      a: ['Broker phải bầu lại leader cho mọi partition của các topic đầu vào', 'State store nằm trên đĩa tạm, phải đọc lại cả changelog', 'Topology phải biên dịch lại toàn bộ trước khi chạy'],
      k: 1,
      why: 'Đĩa bền và standby replicas giúp không phải khôi phục từ đầu.',
    },
    {
      q: 'Topic click có key là session_id nhưng bạn đếm theo user_id. Kafka Streams làm gì?',
      a: ['Báo lỗi và yêu cầu người vận hành tạo topic mới bằng tay trước', 'Đếm theo session_id và gộp kết quả ở phía dashboard', 'Tạo topic repartition, ghi lại với key user_id rồi đọc lại'],
      k: 2,
      why: 'Mọi bản ghi của một user phải về cùng một task.',
    },
    {
      q: 'Join hai topic có số partition khác nhau thì sao?',
      a: ['Bản ghi cùng key nằm ở task khác nhau, join không khớp', 'Kafka tự chia lại topic nhỏ hơn cho bằng nhau', 'Join vẫn cho kết quả đúng nhưng chậm hơn khoảng một nửa'],
      k: 0,
      why: 'Join cần co-partitioning: cùng số partition và cùng cách chia key.',
    },
    {
      q: 'Click xảy ra lúc 9:59:58, tới Kafka lúc 10:00:40. Với event time, nó vào cửa sổ nào?',
      a: ['Cửa sổ 10:00, vì đó là lúc máy nhận được', 'Cửa sổ 9:59, theo thời gian của bản ghi', 'Bị bỏ qua vì đã tới sau cửa sổ của nó'],
      k: 1,
      why: 'Cửa sổ xếp theo timestamp của bản ghi, miễn là còn trong grace period.',
    },
    {
      q: 'Bản ghi tới sau khi cửa sổ đã đóng và hết grace period. Chuyện gì xảy ra?',
      a: ['Ứng dụng dừng lại và báo lỗi để người vận hành xử lý', 'Bản ghi được cộng vào cửa sổ hiện tại thay vì cửa sổ cũ', 'Bị bỏ âm thầm, chỉ tăng chỉ số dropped records'],
      k: 2,
      why: 'Không theo dõi chỉ số đó thì số liệu thiếu mà không ai biết.',
    },
    {
      q: 'suppress(untilWindowCloses) dùng khi nào?',
      a: ['Khi chỉ muốn phát một kết quả cuối cho mỗi cửa sổ', 'Khi muốn bỏ hẳn các bản ghi đến muộn', 'Khi muốn tắt hẳn changelog cho state store đang dùng đó'],
      k: 0,
      why: 'Không có nó, mỗi bản ghi đến lại phát ra một kết quả cập nhật.',
    },
    {
      q: 'exactly_once_v2 bảo đảm điều gì?',
      a: ['Mỗi lời gọi API ngoài trong ứng dụng chỉ chạy đúng một lần duy nhất', 'Kết quả, changelog và offset được ghi trong cùng giao dịch Kafka', 'Broker không bao giờ lưu trùng một bản ghi trên đĩa'],
      k: 1,
      why: 'Bảo đảm chỉ trong phạm vi Kafka. Hiệu ứng bên ngoài vẫn cần idempotency.',
    },
    {
      q: 'Bật exactly_once_v2, bên đọc topic kết quả cần đặt gì?',
      a: ['enable.auto.commit=false trên consumer', 'auto.offset.reset=earliest', 'isolation.level=read_committed'],
      k: 2,
      why: 'Nếu không, bên đọc thấy cả bản ghi của giao dịch đã bị huỷ.',
    },
  ],

  practice: {
    why: 'Dashboard thời gian thực, phát hiện gian lận theo cửa sổ, tính tồn kho từ dòng sự kiện, gộp dữ liệu từ hai topic: đây là những việc người ta hay tự viết bằng consumer và HashMap rồi gặp lỗi mất số. Kafka Streams giải quyết trạng thái, nhưng mang theo chi phí khôi phục và vài cái bẫy về key và thời gian.',
    scene: 'Hệ thống chống gian lận đếm số lần thanh toán thất bại của mỗi thẻ trong 10 phút, quá 5 lần thì khoá. Mỗi lần deploy, ứng dụng mất 25 phút khôi phục, trong lúc đó không khoá được thẻ nào. Thỉnh thoảng thanh toán từ ứng dụng di động tới muộn và không được đếm.',
    how: [
      'Gắn ổ lưu trữ bền cho state.dir và bật num.standby.replicas=1 để chuyển task không phải khôi phục từ đầu.',
      'Đảm bảo producer ghi key là mã thẻ ngay từ đầu, bỏ bước selectKey sinh topic repartition.',
      'Đặt grace period 5 phút theo độ trễ đo được của ứng dụng di động, cảnh báo khi dropped records tăng.',
      'Bật exactly_once_v2 và cho dịch vụ khoá thẻ đọc topic kết quả với read_committed.',
    ],
    code: `builder.stream("payment-failed", Consumed.with(Serdes.String(), failSerde))   // key = card_id
  .groupByKey()
  .windowedBy(SlidingWindows.ofTimeDifferenceAndGrace(Duration.ofMinutes(10), Duration.ofMinutes(5)))
  .count(Materialized.as("card-fail-count"))
  .toStream()
  .filter((w, n) -> n > 5)
  .map((w, n) -> KeyValue.pair(w.key(), new BlockCard(w.key(), n)))
  .to("card-block-commands");`,
    mistakes: [
      'Để state.dir trên đĩa tạm của pod, mỗi lần deploy khôi phục lại từ đầu.',
      'Đổi key giữa topology khi producer có thể ghi đúng key ngay từ đầu.',
      'Không theo dõi dropped records nên bản ghi đến muộn bị bỏ mà không ai biết.',
    ],
  },
};
