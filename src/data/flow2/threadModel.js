// Thread, green thread, event loop; blocking và non-blocking I/O; backpressure.
// Viết lại từ kiến thức chung về JVM, Node.js và Go, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const W = (n) => Array.from({ length: n }, () => ({ v: 'chờ', tone: 'warn' }));
const B = (n) => Array.from({ length: n }, () => ({ v: 'chờ', tone: 'bad' }));
const R = (n) => Array.from({ length: n }, () => ({ v: 'chạy', tone: 'ok' }));

export const threadModel = {
  id: 'thread-event-loop',
  kind: 'flow',
  m: 'job',
  map: [0.1, 4.0, 1.1],
  title: 'Thread, event loop và backpressure',
  sub: 'CPU 5% mà server không trả lời ai. Thread mỗi request, blocking và non-blocking I/O, event loop, virtual thread, và cách bảo bên gửi chậm lại khi bên nhận không theo kịp.',
  min: 11,
  legend: ['req', 'res', 'err', 'msg'],
  legendNames: { req: 'Request', res: 'Trả lời', err: 'Kẹt hoặc từ chối', msg: 'Báo chậm lại' },

  groups: [],

  nodes: [
    { id: 'cl', icon: 'client', x: 110, y: 160, t: 'Người dùng', s: '300 request mỗi giây' },
    { id: 'sv', icon: 'server', x: 480, y: 160, t: 'Service A', s: 'Tomcat, 200 thread' },
    { id: 'dn', icon: 'server', x: 820, y: 160, t: 'Service B', s: 'trả lời sau 50 ms' },
    { id: 'th', icon: 'log', x: 480, y: 390, cap: 6, t: 'Pool', offs: false, arrow: false, items: R(2) },
    { id: 'el', icon: 'box', g: 'gear', tint: '#2f6fd0', x: 160, y: 390, w: 240, h: 56, t: 'Event loop', s: '1 thread, không chờ ai', o: 0 },
    { id: 'pl', icon: 'box', g: 'db', tint: '#d98a12', x: 820, y: 390, w: 210, h: 56, t: 'Pool kết nối DB', s: '20 kết nối', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'cl', b: 'sv', k: 'req' },
    { id: 'L2', a: 'sv', b: 'dn', k: 'req' },
  ],

  steps: [
    {
      name: 'CPU 5% mà không ai được trả lời',
      tag: 'Vấn đề',
      head: 'Service B chậm đi, Service A ngừng trả lời mọi người',
      say: 'Service A gọi sang Service B. Một hôm Service B chậm đi, từ năm mươi mili giây lên hai giây. Vài phút sau, Service A ngừng trả lời mọi request, kể cả những API không hề gọi sang B. Nhìn biểu đồ thì CPU chỉ năm phần trăm, bộ nhớ bình thường. Máy không bận, nhưng không còn ai rảnh để nhận việc. Để hiểu vì sao, phải nhìn vào thread.',
      set: { cl: { st: 'bad', b: 'timeout' }, sv: { st: 'bad', b: 'CPU 5%' }, dn: { st: 'warn', b: 'chậm 2 giây', s: 'trả lời sau 2 giây' }, th: { st: 'bad', b: '200/200 đang chờ', items: B(6) } },
      go: [
        { a: 'cl', b: 'sv', k: 'err', t: 'request', n: 1 },
        { a: 'sv', b: 'dn', k: 'req', t: 'chờ...', n: 2, d: 400, fast: false },
      ],
    },
    {
      name: 'Người phục vụ đứng chờ bếp',
      tag: 'Ví von',
      head: 'Phục vụ đứng chờ món, hay ghi order rồi đi bàn khác',
      say: 'Hình dung nhà hàng có hai mươi người phục vụ. Kiểu thứ nhất: mỗi người nhận order xong thì đứng cạnh bếp chờ món nấu xong mới quay lại. Bếp chậm một chút là cả hai mươi người đứng chờ, khách mới vào không ai đón. Kiểu thứ hai: ghi order, đưa vào bếp, đi phục vụ bàn khác, khi bếp gọi thì quay lại bưng món. Kiểu thứ nhất là blocking I/O, kiểu thứ hai là non-blocking.',
      set: { cl: { st: undefined, b: undefined }, sv: { st: undefined, b: undefined }, dn: { st: undefined, b: undefined, s: 'trả lời sau 50 ms' }, th: { st: undefined, b: undefined, items: R(2) } },
    },
    {
      name: 'Một thread mỗi request',
      tag: 'Cơ chế',
      head: 'Thread gọi I/O rồi ngủ cho tới khi có kết quả',
      say: 'Tomcat hay Spring MVC truyền thống dùng mô hình một thread mỗi request. Thread gọi Service B hoặc database, rồi ngủ trên socket cho tới khi có dữ liệu trả về. Lúc ngủ nó không tốn CPU, nhưng vẫn chiếm chỗ trong pool và giữ khoảng một megabyte stack. Code viết từ trên xuống dưới, rất dễ đọc. Mỗi thread hệ điều hành đủ đắt nên pool thường chỉ vài trăm.',
      set: { sv: { st: 'info', b: '1 thread / request' }, th: { st: 'info', b: '2 chạy, 2 chờ I/O', items: [...R(2), ...W(2)] } },
      go: [
        { a: 'cl', b: 'sv', k: 'req', t: 'request', n: 1 },
        { a: 'sv', b: 'dn', k: 'req', t: 'gọi B', n: 2, d: 400 },
        { a: 'dn', b: 'sv', k: 'res', t: '50 ms', d: 900 },
      ],
    },
    {
      name: 'Định luật Little',
      tag: 'Lỗi hay gặp',
      head: '200 thread chia 2 giây mỗi request: tối đa 100 request mỗi giây',
      say: 'Có một công thức rất đáng nhớ: số việc đang xử lý cùng lúc bằng lưu lượng nhân thời gian mỗi việc. Khi B trả lời trong năm mươi mili giây, ba trăm request mỗi giây chỉ cần mười lăm thread. Khi B chậm lên hai giây, cần sáu trăm thread. Pool chỉ có hai trăm, nên hai trăm thread đều đang ngủ chờ B, request mới xếp hàng rồi timeout. Kể cả những API không gọi B cũng không còn thread để chạy.',
      set: { cl: { st: 'bad', b: 'timeout' }, sv: { st: 'bad', b: 'cần 600, có 200' }, dn: { st: 'warn', b: 'chậm 2 giây', s: 'trả lời sau 2 giây' }, th: { st: 'bad', b: 'hết thread', items: B(6) } },
      go: [
        { a: 'cl', b: 'sv', k: 'err', t: 'xếp hàng', n: 1 },
        { a: 'sv', b: 'dn', k: 'req', t: '200 đang chờ', n: 2, d: 300 },
      ],
    },
    {
      name: 'Event loop',
      tag: 'Cơ chế',
      head: 'Vài thread, I/O không chặn, xong thì gọi lại',
      say: 'Node.js, Netty, Spring WebFlux, nginx dùng cách khác: một hoặc vài thread chạy một vòng lặp sự kiện. Gửi request sang B xong, thread không chờ, nó đăng ký với hệ điều hành rằng khi có dữ liệu thì báo, rồi đi xử lý việc khác. Khi dữ liệu về, vòng lặp chạy tiếp phần còn lại. Một thread phục vụ được hàng chục nghìn kết nối đang chờ, vì chờ không còn chiếm thread nữa.',
      set: merge(show('el'), { el: { st: 'ok', b: '10 nghìn kết nối' }, cl: { st: 'ok', b: undefined }, sv: { st: 'ok', b: 'Netty, 4 thread', s: 'event loop' }, th: { st: 'ok', b: 'không ai chờ', items: R(4) } }),
      go: [
        { a: 'cl', b: 'sv', k: 'req', t: 'request', n: 1 },
        { a: 'sv', b: 'dn', k: 'req', t: 'gửi rồi đi', n: 2, d: 300 },
        { a: 'dn', b: 'sv', k: 'res', t: 'báo khi xong', d: 1100 },
      ],
    },
    {
      name: 'Chặn event loop',
      tag: 'Lỗi hay gặp',
      head: 'Một đoạn code đồng bộ làm đứng mọi request',
      say: 'Đổi lại, event loop có một luật sắt: không bao giờ được chặn nó. Một vòng lặp tính toán nặng, một lần đọc file đồng bộ, một lần băm mật khẩu bằng hàm đồng bộ, một lời gọi JDBC trong WebFlux, đều giữ thread của vòng lặp. Trong lúc đó mười nghìn kết nối khác đều đứng im. Việc nặng hoặc blocking phải đẩy sang pool thread riêng, hoặc worker thread.',
      set: { el: { st: 'bad', b: 'bcrypt đồng bộ 300 ms' }, cl: { st: 'bad', b: 'tất cả đứng' }, sv: { st: 'bad', b: 'loop lag 300 ms' }, th: { st: 'bad', b: 'loop bị chiếm', items: [{ v: 'tính', tone: 'bad' }, ...B(3)] } },
      go: [{ a: 'cl', b: 'sv', k: 'err', t: 'chờ loop', n: 1 }],
    },
    {
      name: 'Green thread và virtual thread',
      tag: 'Cơ chế',
      head: 'Viết code kiểu blocking, runtime tự làm non-blocking',
      say: 'Green thread là thread do runtime quản lý chứ không phải hệ điều hành. Goroutine của Go và virtual thread của Java hai mươi mốt là ví dụ. Bạn vẫn viết code từ trên xuống, gọi B rồi chờ. Nhưng khi virtual thread chờ I/O, runtime tháo nó khỏi thread thật, gọi là carrier, và cho carrier chạy virtual thread khác. Tạo một triệu virtual thread vẫn được, vì mỗi cái chỉ tốn vài kilobyte.',
      set: merge(hide('el'), { cl: { st: 'ok', b: undefined }, sv: { st: 'ok', b: 'virtual thread', s: 'Java 21, 8 carrier' }, dn: { st: 'warn', b: 'vẫn chậm 2 giây' }, th: { st: 'ok', b: '10 nghìn đang chờ, rẻ', items: [...R(2), ...W(4)] } }),
      go: [
        { a: 'cl', b: 'sv', k: 'req', t: 'request', n: 1 },
        { a: 'sv', b: 'dn', k: 'req', t: 'chờ, nhưng rẻ', n: 2, d: 300 },
      ],
    },
    {
      name: 'Nút cổ chai dời xuống dưới',
      tag: 'Lỗi hay gặp',
      head: '10 nghìn virtual thread tranh 20 kết nối database',
      say: 'Virtual thread không làm tài nguyên phía sau rộng ra. Mười nghìn virtual thread cùng xin kết nối từ một pool hai mươi kết nối database, phần lớn sẽ xếp hàng chờ kết nối rồi timeout. Trước đây giới hạn hai trăm thread vô tình bảo vệ database, giờ giới hạn đó biến mất. Với Java hai mươi mốt tới hai mươi ba còn có chuyện pinning: chờ I/O bên trong khối synchronized giữ luôn carrier.',
      set: merge(show('pl'), { pl: { st: 'bad', b: '9 980 đang xếp hàng' }, sv: { st: 'warn', b: 'không giới hạn' }, th: { st: 'warn', b: 'chờ kết nối', items: W(6) } }),
      go: [{ a: 'sv', b: 'pl', k: 'err', t: 'xin kết nối', n: 1 }],
    },
    {
      name: 'Bên gửi nhanh hơn bên nhận',
      tag: 'Vấn đề',
      head: 'Không ai bảo bên gửi chậm lại, hàng đợi phình tới khi OOM',
      say: 'Mọi mô hình ở trên đều gặp chung một câu hỏi: khi bên nhận không theo kịp thì sao. Nếu bên nhận cứ nhận hết vào một hàng đợi không giới hạn, hàng đợi phình to, độ trễ tăng tới vài phút, rồi bộ nhớ đầy, như trong bài OOM. Lúc đó người dùng đã bỏ đi từ lâu, server vẫn cặm cụi xử lý những request không ai chờ nữa.',
      set: merge(hide('pl'), { cl: { st: 'warn', b: '300 / giây' }, sv: { st: 'bad', b: 'queue 50 nghìn', s: 'hàng đợi không đáy' }, dn: { st: 'warn', b: 'xử lý 100 / giây' }, th: { st: 'bad', b: 'trễ 4 phút', items: B(6) } }),
      go: [
        { a: 'cl', b: 'sv', k: 'req', t: '300 / giây', n: 1 },
        { a: 'sv', b: 'dn', k: 'err', t: '100 / giây', n: 2, d: 400 },
      ],
    },
    {
      name: 'Backpressure',
      tag: 'Cách sửa',
      head: 'Giới hạn chỗ chờ, từ chối sớm, để bên nhận quyết định tốc độ',
      say: 'Backpressure là để bên nhận báo cho bên gửi chậm lại. Có nhiều mức. Hàng đợi có giới hạn, đầy thì trả 503 hoặc 429 ngay thay vì để người dùng chờ timeout. Giới hạn số lời gọi đồng thời sang B bằng semaphore, gọi là bulkhead, để B chậm không kéo cả service. Đặt timeout cho mọi lời gọi ra ngoài. Ở tầng luồng dữ liệu, reactive streams và Kafka consumer theo kiểu kéo: bên nhận xin bao nhiêu thì bên gửi đưa bấy nhiêu.',
      set: { cl: { st: 'warn', b: 'một phần nhận 503' }, sv: { st: 'ok', b: 'bulkhead 50, timeout 1 s', s: 'hàng đợi có đáy' }, dn: { st: 'ok', b: 'không bị dồn' }, th: { st: 'ok', b: 'hàng đợi tối đa 100', items: [...R(3), ...W(2)] } },
      go: [
        { a: 'sv', b: 'cl', k: 'msg', t: '503, thử lại sau', n: 1 },
        { a: 'sv', b: 'dn', k: 'req', t: 'tối đa 50 cùng lúc', n: 2, d: 400 },
      ],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Thread dump, độ trễ của event loop, độ dài hàng đợi',
      say: 'Khi service đứng mà CPU thấp, lấy thread dump bằng jstack hoặc jcmd. Hàng trăm thread cùng nằm ở socket read tới cùng một host là câu trả lời. Với Node hay Netty, đo độ trễ của event loop: vượt vài chục mili giây là có code chặn. Luôn có biểu đồ số thread đang bận so với tối đa của pool, độ dài hàng đợi, và độ trễ p99 của từng lời gọi ra ngoài.',
      set: { cl: { st: undefined, b: undefined }, sv: { st: 'info', b: 'jstack: 200 ở socketRead', s: 'Tomcat, 200 thread' }, dn: { st: 'info', b: 'p99 theo host' }, th: { st: 'info', b: 'bận / tối đa', items: [...R(2), ...W(2)] } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Chờ phải rẻ, và chỗ chờ phải có giới hạn',
      say: 'Tóm lại. Thread mỗi request dễ viết nhưng chờ thì đắt, pool cạn theo định luật Little. Event loop chờ rất rẻ nhưng tuyệt đối không được chặn. Virtual thread và goroutine cho bạn cả hai, nhưng giới hạn dời xuống database và các service phía sau. Dù chọn mô hình nào, luôn có timeout, giới hạn số lời gọi đồng thời, hàng đợi có đáy, và từ chối sớm khi quá tải.',
      set: { cl: { st: 'ok', b: undefined }, sv: { st: 'ok', b: undefined, s: 'Tomcat, 200 thread' }, dn: { st: 'ok', b: undefined, s: 'trả lời sau 50 ms' }, th: { st: 'ok', b: undefined, items: R(3) } },
    },
  ],

  keys: [
    'Blocking I/O: thread ngủ chờ dữ liệu, không tốn CPU nhưng chiếm chỗ trong pool. Định luật Little: số việc cùng lúc = lưu lượng × thời gian mỗi việc.',
    'Event loop (Node, Netty, WebFlux): vài thread phục vụ hàng nghìn kết nối, nhưng một đoạn code đồng bộ làm đứng tất cả.',
    'Virtual thread và goroutine: viết kiểu blocking, runtime treo khi chờ I/O; giới hạn dời xuống pool kết nối và service phía sau.',
    'Backpressure: hàng đợi có giới hạn, từ chối sớm bằng 429/503, bulkhead, timeout, và mô hình kéo.',
    'Service đứng mà CPU thấp: lấy thread dump; với event loop thì đo độ trễ của vòng lặp.',
  ],
  code: `// Java 21: virtual thread cho mỗi request, nhưng vẫn giới hạn lời gọi sang B
ExecutorService exec = Executors.newVirtualThreadPerTaskExecutor();
Semaphore toB = new Semaphore(50);                 // bulkhead

String callB(String id) throws Exception {
  if (!toB.tryAcquire(100, TimeUnit.MILLISECONDS)) throw new Overloaded(); // trả 503
  try {
    return http.send(req(id).timeout(Duration.ofSeconds(1)), ofString()).body();
  } finally {
    toB.release();
  }
}

// Node.js: đừng chặn event loop
app.post('/login', async (req, res) => {
  const ok = await bcrypt.compare(req.body.pw, hash);  // bản bất đồng bộ, chạy ở thread pool
  res.json({ ok });
});`,
  quiz: [
    {
      q: 'Service đứng, không trả lời ai, nhưng CPU chỉ 5%. Nguyên nhân hay gặp nhất?',
      a: ['Máy chủ thiếu RAM nên hệ điều hành tạm dừng tiến trình của service', 'Mọi thread trong pool đang ngủ chờ một lời gọi I/O chậm', 'Bộ thu gom rác đang chạy liên tục trên mọi lõi CPU'],
      k: 1,
      why: 'Thread chờ I/O không tốn CPU nhưng giữ chỗ trong pool.',
    },
    {
      q: 'Lưu lượng 300 request/giây, mỗi request mất 2 giây. Cần bao nhiêu thread theo định luật Little?',
      a: ['600', '150', '300'],
      k: 0,
      why: 'Số việc cùng lúc = lưu lượng × thời gian = 300 × 2.',
    },
    {
      q: 'Event loop xử lý được nhiều kết nối với ít thread vì sao?',
      a: ['Vì mỗi kết nối được xử lý trên một lõi CPU riêng biệt', 'Vì nó bỏ qua các request chậm và chỉ trả lời request nhanh', 'Vì khi chờ I/O thread không đứng chờ mà đi làm việc khác'],
      k: 2,
      why: 'Hệ điều hành báo khi có dữ liệu, vòng lặp chạy tiếp phần còn lại.',
    },
    {
      q: 'Trong ứng dụng Node.js, gọi hàm băm mật khẩu đồng bộ mất 300 ms. Hậu quả?',
      a: ['Chỉ request đăng nhập đó chậm thêm 300 ms', 'Mọi request khác cũng đứng trong 300 ms đó', 'Node tự chuyển hàm đó sang một thread khác'],
      k: 1,
      why: 'Event loop bị chiếm, không xử lý được sự kiện nào khác.',
    },
    {
      q: 'Virtual thread của Java 21 khác thread hệ điều hành ở điểm nào?',
      a: ['Do JVM quản lý, khi chờ I/O được tháo khỏi thread thật', 'Chạy nhanh hơn cho các phép tính nặng trên CPU', 'Không cần đồng bộ hoá gì khi nhiều thread truy cập dữ liệu dùng chung'],
      k: 0,
      why: 'Carrier thread được giải phóng để chạy virtual thread khác.',
    },
    {
      q: 'Chuyển sang virtual thread xong, database bắt đầu báo lỗi hết kết nối. Vì sao?',
      a: ['Virtual thread mở kết nối database riêng cho từng thread', 'Virtual thread không tương thích với driver JDBC mà ứng dụng đang dùng hiện tại', 'Giới hạn 200 thread cũ vô tình bảo vệ pool kết nối, giờ không còn'],
      k: 2,
      why: 'Hàng nghìn virtual thread cùng tranh một pool nhỏ.',
    },
    {
      q: 'Backpressure là gì?',
      a: ['Bên nhận báo cho bên gửi chậm lại khi không theo kịp', 'Tăng số thread để xử lý kịp mọi request đang tới', 'Nén dữ liệu để gửi được nhiều hơn trong cùng thời gian'],
      k: 0,
      why: 'Tốc độ do bên nhận quyết định.',
    },
    {
      q: 'Hàng đợi không giới hạn trước một service chậm dẫn tới gì?',
      a: ['Mọi request đều được xử lý nên không mất dữ liệu', 'Độ trễ tăng vô hạn rồi hết bộ nhớ', 'Service phía sau tự động tăng tốc để theo kịp'],
      k: 1,
      why: 'Server xử lý những request mà người dùng đã bỏ đi từ lâu.',
    },
    {
      q: 'Bulkhead (giới hạn số lời gọi đồng thời sang một service) giúp gì?',
      a: ['Làm service phía sau trả lời nhanh hơn bình thường', 'Giảm bớt số lượng request mà người dùng gửi lên server mỗi giây', 'Một service chậm không kéo hết thread của cả hệ thống'],
      k: 2,
      why: 'Chỉ phần gọi sang B bị ảnh hưởng, các API khác vẫn chạy.',
    },
    {
      q: 'Quá tải, nên làm gì với request vượt giới hạn hàng đợi?',
      a: ['Trả 503 hoặc 429 ngay để bên gọi thử lại sau', 'Giữ lại chờ tới khi có thread rảnh, dù mất vài phút', 'Lặng lẽ bỏ qua và không trả lời gì cho bên gọi'],
      k: 0,
      why: 'Từ chối sớm tốt hơn để người dùng chờ timeout.',
    },
    {
      q: 'Lấy thread dump và thấy 200 thread cùng nằm ở socketRead tới một host. Kết luận?',
      a: ['Có deadlock giữa các thread bên trong chính service này', 'Bộ thu gom rác đang tạm dừng toàn bộ JVM', 'Host đó đang chậm và giữ hết thread của pool'],
      k: 2,
      why: 'Cần timeout và bulkhead cho lời gọi sang host đó.',
    },
    {
      q: 'Kafka consumer và reactive streams hỗ trợ backpressure theo cách nào?',
      a: ['Bên gửi đẩy dữ liệu nhanh nhất có thể rồi bên nhận tự lọc', 'Bên nhận kéo hoặc xin đúng số lượng nó xử lý được', 'Dữ liệu được nén lại khi bên nhận chậm hơn bình thường'],
      k: 1,
      why: 'Mô hình kéo: bên nhận quyết định tốc độ.',
    },
  ],

  practice: {
    why: 'Mọi service có gọi ra ngoài đều sẽ có ngày phía bên kia chậm. Sự cố kiểu "một service chậm kéo sập cả hệ thống" xảy ra vì thiếu timeout, thiếu giới hạn đồng thời và hàng đợi không đáy, chứ hiếm khi vì thiếu CPU.',
    scene: 'API thanh toán viết bằng Spring Boot, gọi sang dịch vụ chống gian lận của bên thứ ba. Mỗi tối thứ sáu dịch vụ đó chậm lên 3 giây, và cả API thanh toán, kể cả trang xem lịch sử đơn, ngừng trả lời.',
    how: [
      'Đặt timeout kết nối và đọc cho client gọi dịch vụ chống gian lận, ví dụ 800 ms.',
      'Bulkhead: tối đa 40 lời gọi đồng thời; vượt thì trả kết quả dự phòng hoặc 503 cho riêng luồng đó.',
      'Pool Tomcat có hàng đợi giới hạn; đầy thì từ chối ngay.',
      'Dashboard: thread bận so với tối đa, độ dài hàng đợi, p99 của từng host gọi ra ngoài.',
    ],
    code: `# application.yml
server:
  tomcat:
    threads.max: 200
    accept-count: 100          # hàng đợi có giới hạn
resilience4j:
  bulkhead:
    instances:
      fraud: { maxConcurrentCalls: 40, maxWaitDuration: 50ms }
  timelimiter:
    instances:
      fraud: { timeoutDuration: 800ms }`,
    mistakes: [
      'Gọi ra ngoài không có timeout, hoặc timeout mặc định vô hạn.',
      'Dùng chung một pool thread cho mọi API, để một phụ thuộc chậm chiếm hết.',
      'Gọi code blocking, như JDBC hay đọc file đồng bộ, ngay trong event loop.',
    ],
  },
};
