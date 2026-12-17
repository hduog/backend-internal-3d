// OOM từ những đoạn code tưởng vô hại: tải cả bảng vào RAM, cache không giới hạn, hàng đợi không đáy, và giới hạn của container.
// Viết lại từ kiến thức chung về JVM và container, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const H = (...vs) => vs.map((v) => (typeof v === 'string' ? { v, tone: 'info' } : v));
const bad = (v) => ({ v, tone: 'bad' });
const warn = (v) => ({ v, tone: 'warn' });

export const oomCode = {
  id: 'oom-code',
  kind: 'flow',
  m: 'job',
  map: [-1.4, 4.6, 1],
  title: 'OOM từ đoạn code tưởng vô hại',
  sub: 'Service chạy êm ba tuần rồi bị giết lúc 2 giờ sáng. findAll, một cái Map làm cache, một thread pool mặc định, và vì sao heap không phải là toàn bộ bộ nhớ.',
  min: 10,
  legend: ['data', 'req', 'err'],
  legendNames: { data: 'Dữ liệu vào RAM', req: 'Công việc', err: 'Ứ đọng' },

  groups: [],

  nodes: [
    { id: 'svc', icon: 'server', x: 110, y: 170, t: 'Service đơn hàng', s: 'JVM, Xmx 2 GB' },
    { id: 'hp', icon: 'log', x: 480, y: 170, cap: 6, t: 'Heap', offs: false, arrow: false, items: H('app', 'req'), s: 'đang dùng 30%' },
    { id: 'db', icon: 'db', x: 820, y: 170, t: 'Database', s: 'orders 2 triệu dòng' },
    { id: 'q', icon: 'log', x: 480, y: 390, cap: 6, t: 'Queue', offs: false, arrow: true, items: [], o: 0 },
    { id: 'mp', icon: 'box', g: 'hash', tint: '#d8453f', x: 820, y: 380, w: 210, h: 56, t: 'static Map cache', s: 'không giới hạn', o: 0 },
    { id: 'ct', icon: 'box', g: 'box', tint: '#2f6fd0', x: 160, y: 390, w: 260, h: 56, t: 'Container 2 GB', s: 'giới hạn của pod', o: 0 },
  ],

  links: [{ id: 'Ld', a: 'db', b: 'hp', k: 'data' }],

  steps: [
    {
      name: 'Bị giết lúc 2 giờ sáng',
      tag: 'Vấn đề',
      head: 'Chạy êm ba tuần, rồi OutOfMemoryError',
      say: 'Service đơn hàng chạy êm ba tuần. Rồi hai giờ sáng nó chết, log ghi OutOfMemoryError, hoặc tệ hơn, không có dòng log nào, Kubernetes chỉ ghi OOMKilled. Đọc lại code thì không có chỗ nào cố tình dùng nhiều bộ nhớ. Thủ phạm thường là vài đoạn code nhìn rất vô hại. Bài này đi qua những đoạn hay gặp nhất.',
      set: { svc: { st: 'bad', b: 'OOM lúc 2 giờ' }, hp: { st: 'bad', s: 'đầy 100%', items: [bad('rows'), bad('rows'), bad('map'), bad('task'), bad('task'), bad('rows')] } },
    },
    {
      name: 'Cái bàn làm việc',
      tag: 'Ví von',
      head: 'Bàn đầy vì bày cả kho, hoặc vì không bao giờ dọn',
      say: 'Heap giống cái bàn làm việc. Có hai cách làm bàn đầy. Một là bê cả kho hàng lên bàn một lần. Hai là mỗi ngày để lại một ít, không ai dọn, ba tuần sau bàn đầy. Và cái bàn lại đặt trong một căn phòng có kích thước cố định: bàn vừa phòng chưa chắc đã vừa khi tính thêm ghế và lối đi.',
      set: { svc: { st: undefined, b: undefined }, hp: { st: undefined, s: 'đang dùng 30%', items: H('app', 'req') } },
    },
    {
      name: 'findAll cả bảng',
      tag: 'Lỗi hay gặp',
      head: 'Tải 2 triệu dòng thành object trong một lần',
      say: 'Đoạn thứ nhất: job báo cáo gọi findAll, hoặc SELECT không có LIMIT, trên bảng hai triệu dòng. Driver đọc hết kết quả, ORM biến mỗi dòng thành một object. Một dòng vài trăm byte trong database thành vài kilobyte trong Java, cộng thêm danh sách chứa chúng. Hai triệu dòng là vài gigabyte. Lúc mới viết, bảng có mười nghìn dòng, chạy ngon. Bảng lớn dần, đến một đêm thì vỡ.',
      set: { svc: { st: 'bad', b: 'findAll()' }, hp: { st: 'bad', s: 'đầy 100%', items: [bad('rows'), bad('rows'), bad('rows'), bad('rows'), bad('rows'), bad('rows')] }, db: { st: 'warn', b: 'trả 2 triệu dòng' } },
      go: [
        { a: 'db', b: 'hp', k: 'data', t: '2 triệu dòng', n: 1 },
        { a: 'db', b: 'hp', k: 'err', t: 'thêm nữa', fast: true, d: 500 },
      ],
    },
    {
      name: 'Đọc theo lô',
      tag: 'Cách sửa',
      head: 'Đọc từng lô, xử lý xong thì bỏ',
      say: 'Sửa bằng cách đọc theo lô. Phân trang theo khoá, mỗi lần một nghìn dòng có id lớn hơn id cuối của lô trước, xử lý xong lô nào thì bỏ lô đó. Hoặc dùng stream với fetch size để driver đọc dần. Với ORM, nhớ xoá persistence context sau mỗi lô, không thì các object vẫn bị giữ. Bộ nhớ dùng giờ phụ thuộc kích thước lô, không phụ thuộc kích thước bảng.',
      set: { svc: { st: 'ok', b: 'lô 1000 dòng' }, hp: { st: 'ok', s: 'đang dùng 35%', items: H('app', 'req', { v: 'lô', tone: 'ok' }) }, db: { st: undefined, b: undefined } },
      go: [
        { a: 'db', b: 'hp', k: 'data', t: '1000 dòng', n: 1 },
        { a: 'db', b: 'hp', k: 'data', t: '1000 dòng', d: 700 },
      ],
    },
    {
      name: 'Map làm cache',
      tag: 'Lỗi hay gặp',
      head: 'static Map: chỉ thêm, không bao giờ bớt',
      say: 'Đoạn thứ hai: một static HashMap dùng làm cache, ví dụ giá đã tính theo mã khách hàng. Không giới hạn kích thước, không hết hạn. Mỗi khách mới là một phần tử mới, không bao giờ bị xoá. Tệ hơn nữa khi key là cả câu truy vấn hay tham số tìm kiếm, gần như mỗi request một key mới. Heap tăng chậm, đều, ba tuần sau thì đầy. Đây là kiểu rò rỉ kinh điển.',
      set: merge(show('mp'), { mp: { st: 'bad', b: '+50 nghìn mỗi ngày' }, svc: { st: 'warn', b: 'ngày 21' }, hp: { st: 'warn', s: 'tăng dần mỗi ngày', items: H('app', 'req', warn('map'), warn('map'), bad('map'), bad('map')) } }),
      go: [{ a: 'mp', b: 'hp', k: 'err', t: 'giữ mãi', n: 1 }],
    },
    {
      name: 'Cache có giới hạn',
      tag: 'Cách sửa',
      head: 'Đặt kích thước tối đa và thời hạn',
      say: 'Cache nào cũng cần hai thứ: kích thước tối đa và thời hạn. Dùng thư viện cache như Caffeine với maximum size và expire after write, phần tử cũ tự bị đẩy ra. Nếu dữ liệu cần dùng chung giữa nhiều máy, đưa sang Redis. Và luôn tự hỏi: key của cache này có giới hạn không, hay mỗi request tạo ra một key mới?',
      set: { mp: { st: 'ok', b: 'tối đa 10 nghìn', t: 'Caffeine cache', s: 'hết hạn sau 10 phút' }, svc: { st: 'ok', b: undefined }, hp: { st: 'ok', s: 'ổn định 40%', items: H('app', 'req', { v: 'map', tone: 'ok' }) } },
    },
    {
      name: 'Hàng đợi không đáy',
      tag: 'Lỗi hay gặp',
      head: 'Thread pool mặc định có hàng đợi không giới hạn',
      say: 'Đoạn thứ ba: Executors new fixed thread pool mười luồng, trông rất gọn. Nhưng bên trong nó là một hàng đợi không giới hạn. Khi dịch vụ phía sau chậm đi, mười luồng xử lý không kịp, task mới vẫn được nhận và xếp hàng trong RAM. Mỗi task giữ cả request và dữ liệu của nó. Hàng đợi dài tới cả triệu phần tử trước khi ai đó nhận ra.',
      set: merge(hide('mp'), show('q'), { q: { st: 'bad', b: 'không giới hạn', items: [warn('task'), warn('task'), bad('task'), bad('task'), bad('task'), bad('task')] }, svc: { st: 'bad', b: 'nhận hết' }, hp: { st: 'bad', s: 'đầy dần', items: H('app', 'req', warn('task'), bad('task'), bad('task'), bad('task')) } }),
      go: [
        { a: 'svc', b: 'q', k: 'req', t: 'task', n: 1, fast: true },
        { a: 'svc', b: 'q', k: 'err', t: 'task', fast: true, d: 300 },
        { a: 'svc', b: 'q', k: 'err', t: 'task', fast: true, d: 600 },
      ],
    },
    {
      name: 'Hàng đợi có giới hạn',
      tag: 'Cách sửa',
      head: 'Giới hạn hàng đợi và quyết định khi nó đầy',
      say: 'Tự tạo ThreadPoolExecutor với hàng đợi có giới hạn, ví dụ một nghìn task. Rồi chọn việc gì xảy ra khi đầy. CallerRunsPolicy bắt luồng gửi task tự chạy task đó, nên nó tự chậm lại, áp lực lan ngược về phía trước. Hoặc từ chối và trả lỗi 503 hay 429 cho client. Từ chối sớm tốt hơn nhiều so với nhận hết rồi chết cả service.',
      set: { q: { st: 'ok', b: 'tối đa 1000', items: H('task', 'task', 'task') }, svc: { st: 'warn', b: '503 khi đầy' }, hp: { st: 'ok', s: 'ổn định 45%', items: H('app', 'req', 'task') } },
      go: [
        { a: 'svc', b: 'q', k: 'req', t: 'task', n: 1 },
        { a: 'q', b: 'svc', k: 'err', t: 'đầy, từ chối', d: 600 },
      ],
    },
    {
      name: 'Những đoạn nhỏ khác',
      tag: 'Lỗi hay gặp',
      head: 'ThreadLocal, listener, đọc cả file vào byte[]',
      say: 'Vài đoạn nhỏ khác cũng hay gặp. ThreadLocal được set mà không remove: trong thread pool, luồng sống mãi nên giá trị cũng sống mãi. Listener hay callback đăng ký mà không bao giờ gỡ. Đọc cả file upload năm trăm megabyte vào một mảng byte: vài người upload cùng lúc là đủ. Build một chuỗi JSON khổng lồ trong bộ nhớ thay vì ghi thẳng ra stream.',
      set: merge(hide('q'), { svc: { st: 'warn', b: 'upload 500 MB' }, hp: { st: 'warn', s: 'nhảy vọt', items: H('app', 'req', bad('file'), bad('file'), warn('TL')) } }),
    },
    {
      name: 'Heap không phải tất cả',
      tag: 'Cơ chế',
      head: 'Xmx bằng giới hạn container: pod bị giết, không có log',
      say: 'Còn một bẫy nằm ngoài code. Container giới hạn hai gigabyte, em đặt Xmx cũng hai gigabyte. Nhưng JVM còn dùng bộ nhớ ngoài heap: metaspace cho class, stack cho mỗi luồng, direct buffer cho mạng, bộ nhớ của chính GC. Tổng vượt hai gigabyte thì kernel giết tiến trình ngay, mã thoát một trăm ba mươi bảy. Không có OutOfMemoryError, không heap dump, không dòng log nào. Đặt MaxRAMPercentage khoảng bảy mươi lăm để chừa chỗ.',
      set: merge(show('ct'), { ct: { st: 'bad', b: 'OOMKilled 137', s: 'heap + ngoài heap > 2 GB' }, svc: { st: 'bad', b: 'bị kill' }, hp: { st: 'warn', s: 'chỉ dùng 70%', items: H('app', 'req', 'meta', 'stk', 'buf') } }),
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Heap dump khi OOM, xem dominator tree, theo dõi heap sau GC',
      say: 'Để bắt thủ phạm. Một: bật HeapDumpOnOutOfMemoryError và chỉ chỗ ghi dump, lần sau chết là có bằng chứng. Mở dump bằng Eclipse MAT, xem dominator tree: ai đang giữ nhiều bộ nhớ nhất, thường là một cái Map hay một danh sách khổng lồ. Hai: theo dõi mức heap sau mỗi lần GC lớn. Răng cưa lên xuống đều là bình thường; đáy răng cưa cứ cao dần là rò rỉ. Ba: kubectl describe pod, thấy OOMKilled thì nghĩ ngay tới phần ngoài heap.',
      set: { ct: { st: 'warn', b: 'describe pod' }, svc: { st: 'warn', b: 'heap dump' }, hp: { st: 'warn', s: 'đáy GC tăng dần', items: H('app', 'req', warn('map'), warn('map')) } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Mọi thứ trong RAM phải có giới hạn',
      say: 'Tóm lại, một quy tắc: mọi thứ em giữ trong bộ nhớ phải có giới hạn. Đọc database theo lô. Cache có kích thước tối đa và thời hạn. Hàng đợi có giới hạn và có cách từ chối. File lớn thì stream. Và heap chỉ là một phần, phải chừa chỗ cho phần còn lại trong container. Bật heap dump từ hôm nay, đừng đợi tới lần chết tiếp theo.',
      set: merge(hide('ct'), { svc: { st: 'ok', b: undefined }, hp: { st: 'ok', s: 'ổn định 45%', items: H('app', 'req', { v: 'lô', tone: 'ok' }) }, db: { st: undefined } }),
    },
  ],

  keys: [
    'findAll hay SELECT không LIMIT trên bảng lớn nạp hết vào heap; đọc theo lô hoặc stream.',
    'Cache tự viết bằng static Map không giới hạn là rò rỉ; dùng cache có maximumSize và thời hạn.',
    'Executors.newFixedThreadPool có hàng đợi không giới hạn; dùng hàng đợi có giới hạn và chính sách khi đầy.',
    'Heap không phải toàn bộ bộ nhớ: Xmx bằng giới hạn container dẫn tới OOMKilled (137) không có log; dùng MaxRAMPercentage ~75.',
    'Bật HeapDumpOnOutOfMemoryError, xem dominator tree, theo dõi mức heap sau GC lớn.',
  ],
  code: `// 1. Đọc theo lô thay vì findAll()
long lastId = 0;
List<Order> batch;
while (!(batch = repo.findTop1000ByIdGreaterThanOrderById(lastId)).isEmpty()) {
  process(batch);
  lastId = batch.get(batch.size() - 1).getId();
  entityManager.clear();               // bỏ các object đã xử lý
}

// 2. Cache có giới hạn
Cache<Long, Price> prices = Caffeine.newBuilder()
    .maximumSize(10_000).expireAfterWrite(Duration.ofMinutes(10)).build();

// 3. Hàng đợi có giới hạn
ExecutorService pool = new ThreadPoolExecutor(10, 10, 0, SECONDS,
    new ArrayBlockingQueue<>(1000), new ThreadPoolExecutor.CallerRunsPolicy());

# 4. JVM trong container
JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps"`,
  quiz: [
    {
      q: 'Job báo cáo gọi findAll() trên bảng 2 triệu dòng rồi OOM. Cách sửa đúng?',
      a: ['Tăng Xmx lên gấp đôi rồi theo dõi thêm vài tuần', 'Đọc theo lô, xử lý xong lô nào bỏ lô đó', 'Dời job sang chạy ban đêm khi ít người dùng'],
      k: 1,
      why: 'Bộ nhớ khi đó phụ thuộc kích thước lô, không phụ thuộc kích thước bảng.',
    },
    {
      q: 'Vì sao static HashMap làm cache dễ gây OOM?',
      a: ['Không giới hạn và không hết hạn', 'HashMap không an toàn khi nhiều luồng cùng đọc một lúc', 'Biến static làm GC chạy chậm hơn bình thường rất nhiều'],
      k: 0,
      why: 'Phần tử chỉ được thêm, không bao giờ bị đẩy ra, nên heap tăng mãi.',
    },
    {
      q: 'Executors.newFixedThreadPool(10) có bẫy gì?',
      a: ['Chỉ chạy được tối đa mười task trong suốt đời ứng dụng', 'Không bao giờ dọn luồng nên rò rỉ luồng theo thời gian', 'Hàng đợi bên trong không giới hạn'],
      k: 2,
      why: 'Khi xử lý không kịp, task cứ xếp hàng trong RAM cho tới khi heap đầy.',
    },
    {
      q: 'Hàng đợi có giới hạn đã đầy. CallerRunsPolicy làm gì?',
      a: ['Luồng gửi task tự chạy task đó', 'Âm thầm bỏ task mới mà không báo cho ai', 'Tự tăng kích thước hàng đợi lên gấp đôi khi cần'],
      k: 0,
      why: 'Luồng gửi bận chạy task nên tự chậm lại, áp lực lan ngược về phía trước.',
    },
    {
      q: 'Pod bị kill với mã thoát 137, log không có OutOfMemoryError. Nguyên nhân thường gặp?',
      a: ['Lỗi trong code khiến JVM tự gọi System.exit với mã đó', 'Tổng bộ nhớ tiến trình vượt giới hạn container', 'Database đóng toàn bộ kết nối một cách đột ngột'],
      k: 1,
      why: 'Kernel giết tiến trình khi vượt giới hạn; JVM không kịp ném lỗi hay ghi dump.',
    },
    {
      q: 'Ngoài heap, JVM còn dùng bộ nhớ cho gì?',
      a: ['Không gì cả, phần còn lại do hệ điều hành lo hết', 'Chỉ dùng cho các file log đang ghi xuống đĩa', 'Metaspace, stack luồng, direct buffer'],
      k: 2,
      why: 'Những phần này cộng thêm vào heap; phải chừa chỗ trong giới hạn container.',
    },
    {
      q: 'Đặt giới hạn heap trong container thế nào cho an toàn?',
      a: ['MaxRAMPercentage khoảng 75', 'Đặt Xmx bằng đúng giới hạn bộ nhớ của container', 'Không đặt gì, để JVM tự lấy hết RAM của máy chủ'],
      k: 0,
      why: 'Chừa khoảng một phần tư cho bộ nhớ ngoài heap.',
    },
    {
      q: 'Trong heap dump, công cụ nào chỉ ra ai giữ nhiều bộ nhớ nhất?',
      a: ['jstack, in ra stack của từng luồng đang chạy', 'Dominator tree trong Eclipse MAT', 'Lệnh top trên máy chủ đang chạy service'],
      k: 1,
      why: 'Dominator tree cho thấy object nào giữ sống phần lớn heap.',
    },
    {
      q: 'Dấu hiệu rò rỉ bộ nhớ trên biểu đồ heap là gì?',
      a: ['Heap lên xuống đều đặn quanh một mức cố định', 'Heap luôn thấp sau mỗi lần deploy phiên bản mới', 'Mức heap sau mỗi lần GC lớn tăng dần'],
      k: 2,
      why: 'Răng cưa là bình thường; đáy răng cưa cao dần nghĩa là có thứ không được giải phóng.',
    },
    {
      q: 'ThreadLocal trong thread pool gây rò rỉ khi nào?',
      a: ['Khi set mà không remove', 'Khi cùng một ThreadLocal được dùng ở nhiều class khác nhau', 'Khi các luồng trong pool kết thúc sớm hơn dự kiến'],
      k: 0,
      why: 'Luồng trong pool sống mãi nên giá trị gắn với nó cũng sống mãi.',
    },
    {
      q: 'Đọc cả file upload 500 MB vào byte[] có vấn đề gì?',
      a: ['Không có vấn đề gì nếu mạng của người dùng đủ nhanh', 'Mỗi request chiếm 500 MB heap', 'Database không lưu được file lớn hơn 100 MB'],
      k: 1,
      why: 'Vài upload đồng thời là đủ làm đầy heap; nên stream thẳng ra đĩa hoặc object storage.',
    },
    {
      q: 'Cờ JVM nào giúp có heap dump khi OOM xảy ra?',
      a: ['-XX:+UseG1GC để đổi sang bộ GC mới hơn', '-Xss512k để giảm kích thước stack mỗi luồng', '-XX:+HeapDumpOnOutOfMemoryError'],
      k: 2,
      why: 'Kèm HeapDumpPath trỏ tới chỗ còn đủ dung lượng và không mất khi pod khởi động lại.',
    },
  ],

  practice: {
    why: 'OOM hiếm khi đến từ một dòng code sai rõ ràng. Nó đến từ code đúng với dữ liệu hôm nay nhưng không có giới hạn cho dữ liệu ngày mai. Mỗi lần service chết là mất request đang xử lý và mất cả bằng chứng nếu chưa bật heap dump.',
    scene: 'Service đơn hàng Spring Boot chạy trên Kubernetes, pod giới hạn 2 GB. Có job xuất báo cáo cuối ngày, một cache giá tự viết, và @Async gửi email qua dịch vụ ngoài thỉnh thoảng chậm vài phút.',
    how: [
      'Job báo cáo đọc theo lô 1000 dòng, ghi thẳng ra file thay vì giữ cả danh sách.',
      'Thay cache tự viết bằng Caffeine có maximumSize và expireAfterWrite.',
      'Khai báo executor riêng cho @Async với hàng đợi có giới hạn và chính sách khi đầy.',
      'Đặt MaxRAMPercentage=75, bật heap dump ra volume bền, cảnh báo khi mức heap sau GC vượt 80%.',
    ],
    code: `@Bean("mailExecutor")
ThreadPoolTaskExecutor mailExecutor() {
  var ex = new ThreadPoolTaskExecutor();
  ex.setCorePoolSize(4);
  ex.setMaxPoolSize(4);
  ex.setQueueCapacity(500);                       // mặc định là không giới hạn
  ex.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
  return ex;
}

@Async("mailExecutor")
public void sendReceipt(long orderId) { ... }`,
    mistakes: [
      'Thấy OOM là tăng Xmx; rò rỉ vẫn còn, chỉ chết chậm hơn và heap dump to hơn.',
      'Dùng @Async với executor mặc định mà không biết nó có hàng đợi giới hạn hay không.',
      'Ghi heap dump vào thư mục tạm của pod; pod khởi động lại là mất bằng chứng.',
    ],
  },
};
