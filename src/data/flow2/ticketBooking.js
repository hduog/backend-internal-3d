// Pattern đặt vé và đơn hàng: giữ chỗ có hạn, UPDATE có điều kiện, SKIP LOCKED, máy trạng thái đơn và ràng buộc unique.
// Viết lại từ kiến thức chung, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const S = {
  free: [{ c: ['A12', 'free', '-'] }, { c: ['A13', 'free', '-'] }, { c: ['A14', 'free', '-'] }],
  dbl: [{ c: ['A12', 'held', 'Lan'], tone: 'bad' }, { c: ['A13', 'free', '-'] }, { c: ['A14', 'free', '-'] }],
  held: [{ c: ['A12', 'held', '10:10'], tone: 'warn' }, { c: ['A13', 'free', '-'] }, { c: ['A14', 'free', '-'] }],
  exp: [{ c: ['A12', 'held', '10:10'], tone: 'bad' }, { c: ['A13', 'held', '10:12'] }, { c: ['A14', 'free', '-'] }],
  skip: [{ c: ['A12', 'held', '10:10'] }, { c: ['A13', 'held', '10:10'] }, { c: ['A14', 'held', '10:10'] }],
  sold: [{ c: ['A12', 'sold', 'don 81'], tone: 'ok' }, { c: ['A13', 'held', '10:12'] }, { c: ['A14', 'free', '-'] }],
};

export const ticketBooking = {
  id: 'dat-ve-don-hang',
  kind: 'flow',
  m: 'lock',
  map: [-3.8, -4.8, 1.1],
  title: 'Pattern đặt vé và đơn hàng',
  sub: '200 nghìn người tranh 5000 ghế. Giữ chỗ có hạn, UPDATE có điều kiện, SKIP LOCKED, máy trạng thái đơn hàng và chốt chặn cuối cùng bằng unique.',
  min: 10,
  legend: ['req', 'res', 'err', 'msg'],
  legendNames: { req: 'Yêu cầu', res: 'Thành công', err: 'Trùng hoặc từ chối', msg: 'Thanh toán' },

  groups: [],

  nodes: [
    { id: 'u1', icon: 'client', x: 110, y: 160, t: 'Lan', s: 'chọn ghế A12' },
    { id: 'u2', icon: 'client', x: 110, y: 390, t: 'Minh', s: 'cũng chọn A12' },
    { id: 'st', icon: 'table', x: 480, y: 270, cw: 78, cols: ['ghe', 'trang thai', 'giu toi'], rows: S.free, t: 'Bảng seats' },
    { id: 'od', icon: 'box', g: 'rows', tint: '#2f6fd0', x: 820, y: 160, w: 210, h: 56, t: 'Đơn hàng 81', s: 'PENDING', o: 0 },
    { id: 'pay', icon: 'box', g: 'send', tint: '#7c55c9', x: 820, y: 390, w: 210, h: 56, t: 'Cổng thanh toán', s: 'gọi lại khi trả xong', o: 0 },
    { id: 'job', icon: 'box', g: 'clock', tint: '#d98a12', x: 480, y: 420, w: 200, h: 54, t: 'Job nhả ghế', s: 'mỗi 30 giây', o: 0 },
  ],

  links: [
    { id: 'L1', a: 'u1', b: 'st', k: 'req' },
    { id: 'L2', a: 'u2', b: 'st', k: 'req' },
  ],

  steps: [
    {
      name: 'Một ghế, hai người',
      tag: 'Vấn đề',
      head: 'Hai người cùng nhận được ghế A12',
      say: 'Mở bán vé concert: năm nghìn ghế, hai trăm nghìn người vào cùng một phút. Lan và Minh cùng bấm ghế A12. Cả hai đều thấy màn hình giữ chỗ thành công, cả hai đều trả tiền. Hoặc ở dạng khác: bán ra năm nghìn lẻ ba vé cho năm nghìn ghế. Đây là bài toán đọc, quyết định, ghi trên tài nguyên có hạn, và nó có một bộ mẫu xử lý khá chuẩn.',
      set: { u1: { st: 'ok', b: 'giữ được' }, u2: { st: 'ok', b: 'giữ được' }, st: { st: 'bad', b: 'trùng ghế', rows: S.dbl } },
      go: [
        { a: 'u1', b: 'st', k: 'req', t: 'giữ A12', n: 1 },
        { a: 'u2', b: 'st', k: 'err', t: 'giữ A12', n: 2, d: 200 },
      ],
    },
    {
      name: 'Tờ giữ chỗ',
      tag: 'Ví von',
      head: 'Ghi tên lên ghế, kèm giờ hết hạn',
      say: 'Ở rạp phim kiểu cũ, nhân viên đặt một tờ giấy lên ghế: tên người giữ, giữ tới mười giờ mười. Ai tới trước đặt giấy trước, người sau thấy có giấy thì chọn ghế khác. Quá giờ mà không trả tiền thì nhân viên gỡ giấy. Toàn bộ pattern đặt vé chỉ là làm tờ giấy đó cho đúng khi có hàng nghìn người cùng giơ tay.',
      set: { u1: { st: undefined, b: undefined }, u2: { st: undefined, b: undefined }, st: { st: undefined, b: undefined, rows: S.free } },
    },
    {
      name: 'Đọc rồi ghi',
      tag: 'Lỗi hay gặp',
      head: 'SELECT thấy trống, rồi UPDATE: cả hai cùng thấy trống',
      say: 'Code đầu tiên ai cũng viết: SELECT trạng thái ghế, nếu là free thì UPDATE thành held. Hai request chạy xen nhau, cả hai cùng đọc thấy free, cả hai cùng ghi held. Người ghi sau đè lên người ghi trước, nhưng cả hai đều đã nhận câu trả lời thành công. Giống hệt lost update trong bài optimistic và pessimistic lock.',
      set: { u1: { st: 'ok', b: 'thấy free' }, u2: { st: 'ok', b: 'thấy free' }, st: { st: 'bad', b: 'Minh đè Lan', rows: S.dbl } },
      go: [
        { a: 'u1', b: 'st', k: 'req', t: 'SELECT', n: 1 },
        { a: 'u2', b: 'st', k: 'req', t: 'SELECT', n: 2, d: 200 },
        { a: 'u1', b: 'st', k: 'req', t: 'UPDATE', n: 3, d: 600 },
        { a: 'u2', b: 'st', k: 'err', t: 'UPDATE', n: 4, d: 800 },
      ],
    },
    {
      name: 'UPDATE có điều kiện',
      tag: 'Cách sửa',
      head: 'Gộp kiểm tra vào câu ghi, đếm số dòng bị sửa',
      say: 'Cách sửa đơn giản và mạnh nhất: một câu UPDATE duy nhất, đặt trạng thái held và giờ hết hạn, với điều kiện WHERE trạng thái đang là free. Database khoá dòng khi ghi, nên chỉ một câu thắng. Câu kia chạy sau, thấy trạng thái đã là held, sửa không dòng nào. Ứng dụng nhìn số dòng bị ảnh hưởng: một là giữ được, không là ghế đã có người.',
      set: { u1: { st: 'ok', b: '1 dòng: giữ được' }, u2: { st: 'warn', b: '0 dòng: hết chỗ' }, st: { st: 'ok', b: undefined, rows: S.held } },
      go: [
        { a: 'u1', b: 'st', k: 'req', t: 'UPDATE ... WHERE free', n: 1 },
        { a: 'u2', b: 'st', k: 'req', t: 'UPDATE ... WHERE free', n: 2, d: 300 },
        { a: 'st', b: 'u2', k: 'err', t: '0 dòng', d: 800 },
      ],
    },
    {
      name: 'Giữ chỗ có hạn',
      tag: 'Cơ chế',
      head: 'Ghế giữ mà không trả tiền phải tự quay về',
      say: 'Giữ chỗ phải có hạn, thường năm tới mười lăm phút. Không có hạn thì người bỏ ngang giữ ghế mãi. Có hai cách nhả. Một job chạy mỗi ba mươi giây đặt lại free cho các ghế quá hạn. Hoặc gộp luôn vào điều kiện giữ chỗ: cho giữ nếu ghế free, hoặc held nhưng giờ hết hạn đã qua. Cách thứ hai không phụ thuộc job, ghế quá hạn có thể giữ lại ngay.',
      set: merge(show('job'), { job: { st: 'ok', b: 'nhả A12' }, u1: { st: 'warn', b: 'bỏ ngang' }, u2: { st: 'ok', b: 'giữ lại được' }, st: { st: 'warn', b: 'quá hạn', rows: S.exp } }),
      go: [
        { a: 'job', b: 'st', k: 'req', t: 'quá hạn: free', n: 1 },
        { a: 'u2', b: 'st', k: 'req', t: 'giữ A12', n: 2, d: 600 },
      ],
    },
    {
      name: 'Ghế bất kỳ trong khu',
      tag: 'Lỗi hay gặp',
      head: 'Ai cũng khoá ghế trống đầu tiên, rồi xếp hàng chờ nhau',
      say: 'Nhiều nơi bán theo khu: chọn khu A, hệ thống tự cấp một ghế trống. Câu lệnh tự nhiên là chọn ghế free đầu tiên trong khu A với FOR UPDATE. Nhưng hàng nghìn request cùng nhắm vào đúng ghế đầu tiên đó, tất cả xếp hàng sau một khoá. Thêm SKIP LOCKED: dòng nào đang bị khoá thì bỏ qua, lấy dòng trống tiếp theo. Mỗi request nhận một ghế khác nhau, không ai chờ ai. MySQL tám và PostgreSQL đều hỗ trợ.',
      set: merge(hide('job'), { u1: { st: 'ok', b: 'nhận A12', s: 'khu A, ghế bất kỳ' }, u2: { st: 'ok', b: 'nhận A13', s: 'khu A, ghế bất kỳ' }, st: { st: 'ok', b: 'SKIP LOCKED', rows: S.skip } }),
      go: [
        { a: 'u1', b: 'st', k: 'req', t: 'SKIP LOCKED', n: 1 },
        { a: 'u2', b: 'st', k: 'req', t: 'SKIP LOCKED', n: 2, d: 150 },
      ],
    },
    {
      name: 'Máy trạng thái đơn',
      tag: 'Cơ chế',
      head: 'PENDING sang PAID hoặc EXPIRED, mỗi bước là một UPDATE có điều kiện',
      say: 'Giữ ghế xong thì tạo đơn hàng ở trạng thái PENDING. Từ đây đơn chỉ đi được vài hướng: PENDING sang PAID khi thanh toán xong, PENDING sang EXPIRED khi hết hạn, PAID sang REFUNDED. Mỗi bước chuyển là một UPDATE có điều kiện trạng thái cũ, y như giữ ghế. Hai sự kiện tranh nhau, ví dụ job hết hạn và tiền về, thì chỉ một bên thắng, không bao giờ có đơn vừa EXPIRED vừa PAID.',
      set: merge(show('od', 'pay'), { od: { st: 'info', b: 'PENDING' }, pay: { st: undefined }, u1: { st: 'info', b: 'đang trả tiền', s: 'chọn ghế A12' }, u2: { st: undefined, b: undefined, s: 'cũng chọn A12' }, st: { st: undefined, b: undefined, rows: S.held } }),
      go: [
        { a: 'u1', b: 'pay', k: 'msg', t: 'trả tiền', n: 1 },
        { a: 'pay', b: 'od', k: 'msg', t: 'PENDING sang PAID', n: 2, d: 700 },
      ],
    },
    {
      name: 'Tiền về muộn, gọi lại hai lần',
      tag: 'Lỗi hay gặp',
      head: 'Thanh toán về sau khi ghế đã nhả; callback tới hai lần',
      say: 'Hai tình huống chắc chắn sẽ gặp. Một: cổng thanh toán gọi lại sau khi giữ chỗ đã hết hạn và ghế đã bán cho người khác. UPDATE sang PAID sửa không dòng nào, vì đơn đã EXPIRED. Lúc đó phải hoàn tiền tự động, không được âm thầm bỏ qua. Hai: cổng gọi lại cùng một giao dịch hai lần. Lưu mã giao dịch của cổng với ràng buộc unique, lần thứ hai thấy đã xử lý thì trả OK ngay.',
      set: { od: { st: 'bad', b: 'đã EXPIRED', s: 'tiền về lúc 10:14' }, pay: { st: 'warn', b: 'gọi lại 2 lần' }, u1: { st: 'warn', b: 'hoàn tiền' }, st: { st: 'warn', rows: S.exp } },
      go: [
        { a: 'pay', b: 'od', k: 'err', t: 'PAID?', n: 1 },
        { a: 'pay', b: 'od', k: 'err', t: 'lại lần 2', n: 2, d: 500 },
      ],
    },
    {
      name: 'Chốt chặn cuối',
      tag: 'Cách sửa',
      head: 'Unique (suất diễn, ghế) trên bảng vé',
      say: 'Dù logic giữ chỗ đúng tới đâu, hãy có một chốt chặn cuối nằm trong database: bảng vé có ràng buộc unique trên cặp suất diễn và mã ghế. Một bug nào đó trong tương lai, một job chạy lại, một lần sửa tay, cũng không thể tạo ra hai vé cho một ghế. Lỗi trùng khoá là tiếng chuông báo động, tốt hơn nhiều so với hai khán giả tranh nhau một chỗ ngồi.',
      set: { od: { st: 'ok', b: 'PAID', s: 'vé A12 đã phát' }, pay: { st: 'ok', b: undefined }, u1: { st: 'ok', b: 'có vé' }, u2: { st: undefined, b: undefined }, st: { st: 'ok', b: 'unique (suất, ghế)', rows: S.sold } },
    },
    {
      name: 'Chịu tải đầu giờ mở bán',
      tag: 'Cơ chế',
      head: 'Phòng chờ ảo, chỉ cho một nhóm vào bước giữ chỗ',
      say: 'Với hai trăm nghìn người trong một phút, database không nên phải chịu hết. Các hệ bán vé lớn dùng phòng chờ ảo: người dùng xếp hàng ở tầng ngoài, chỉ vài nghìn người một lúc được vào bước chọn ghế. Có nơi giữ số vé còn lại trong Redis để từ chối sớm khi đã hết, như bài Lua script. Database vẫn là nơi quyết định cuối cùng, nhưng chỉ nhận lượng tải nó chịu được.',
      set: { u1: { st: 'info', b: 'vào lượt 1', s: 'phòng chờ ảo' }, u2: { st: 'warn', b: 'đang xếp hàng', s: 'vị trí 18 403' }, od: { st: undefined, b: undefined, s: 'PENDING' }, st: { st: undefined, b: undefined, rows: S.held } },
      go: [{ a: 'u1', b: 'st', k: 'req', t: 'giữ chỗ', n: 1 }],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đối soát vé với ghế, đếm giữ chỗ quá hạn',
      say: 'Những gì cần theo dõi. Đối soát: số vé đã phát của một suất không vượt số ghế, mỗi ghế tối đa một vé. Số ghế đang held quá hạn mà chưa nhả: tăng là job nhả ghế có vấn đề. Tỉ lệ UPDATE giữ chỗ trả về không dòng: cao bất thường nghĩa là tranh chấp hoặc giao diện đang hiện ghế đã hết. Số đơn được trả tiền nhưng ở trạng thái EXPIRED: phải bằng số lệnh hoàn tiền.',
      set: merge(show('job'), { job: { st: 'warn', b: 'held quá hạn: 0' }, st: { st: 'info', b: 'vé ≤ ghế' }, od: { st: 'info', b: 'PAID mà EXPIRED' }, pay: { st: 'info', b: 'đối soát hoàn tiền' }, u1: { st: undefined, b: undefined, s: 'chọn ghế A12' }, u2: { st: undefined, b: undefined, s: 'cũng chọn A12' } }),
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Kiểm tra nằm trong câu ghi, mọi thứ có hạn, có chốt chặn',
      say: 'Tóm lại. Không đọc rồi ghi, mà gộp điều kiện vào UPDATE và đếm số dòng. Giữ chỗ luôn có hạn và tự quay về. Cấp ghế bất kỳ thì dùng SKIP LOCKED. Đơn hàng là máy trạng thái, mỗi bước chuyển có điều kiện, callback xử lý được trùng và muộn. Và cuối cùng, unique trong database là chốt chặn mà không bug nào vượt qua được.',
      set: merge(hide('job'), { st: { st: 'ok', b: undefined, rows: S.sold }, od: { st: 'ok', b: undefined, s: 'PAID' }, pay: { st: undefined, b: undefined }, u1: { st: 'ok', b: 'có vé' } }),
    },
  ],

  keys: [
    'Đọc rồi ghi để giữ chỗ là lost update; gộp điều kiện vào UPDATE ... WHERE status = free và đếm số dòng bị sửa.',
    'Giữ chỗ phải có hạn; nhả bằng job hoặc cho phép giữ lại ghế đã quá hạn ngay trong điều kiện.',
    'Cấp "ghế bất kỳ" dùng FOR UPDATE SKIP LOCKED để các request không xếp hàng sau một dòng.',
    'Đơn hàng là máy trạng thái; mỗi bước chuyển là UPDATE có điều kiện trạng thái cũ. Callback thanh toán phải chịu được trùng và muộn.',
    'Unique (suất diễn, ghế) trên bảng vé là chốt chặn cuối trong database.',
  ],
  code: `-- Giữ ghế: chỉ một người thắng
UPDATE seats
SET status = 'held', holder = :user, held_until = now() + interval '10 minutes'
WHERE show_id = :show AND seat = 'A12'
  AND (status = 'free' OR (status = 'held' AND held_until < now()));
-- 1 dòng: giữ được; 0 dòng: ghế đã có người

-- Ghế bất kỳ trong khu A
SELECT seat FROM seats
WHERE show_id = :show AND zone = 'A' AND status = 'free'
ORDER BY seat LIMIT 1
FOR UPDATE SKIP LOCKED;

-- Chuyển trạng thái đơn
UPDATE orders SET status = 'PAID', paid_at = now()
WHERE id = :id AND status = 'PENDING';     -- 0 dòng: đã EXPIRED, hoàn tiền

-- Chốt chặn cuối
ALTER TABLE tickets ADD CONSTRAINT uq_show_seat UNIQUE (show_id, seat);
ALTER TABLE payments ADD CONSTRAINT uq_provider_txn UNIQUE (provider, provider_txn_id);`,
  quiz: [
    {
      q: 'Vì sao SELECT trạng thái rồi mới UPDATE giữ ghế dễ bán trùng?',
      a: ['Vì SELECT luôn đọc từ replica có độ trễ cao', 'Vì hai request cùng đọc thấy free trước khi ai kịp ghi', 'Vì UPDATE không khoá dòng nào cho tới khi giao dịch commit xong'],
      k: 1,
      why: 'Khoảng trống giữa đọc và ghi cho phép cả hai cùng quyết định giữ được.',
    },
    {
      q: 'UPDATE seats ... WHERE status = \'free\' trả về 0 dòng. Nghĩa là gì?',
      a: ['Ghế đã có người giữ hoặc đã bán', 'Câu lệnh bị lỗi cú pháp và cần chạy lại', 'Database đang bận nên tạm thời bỏ qua câu lệnh'],
      k: 0,
      why: 'Điều kiện không còn đúng khi câu lệnh chạy; ứng dụng báo người dùng chọn ghế khác.',
    },
    {
      q: 'Vì sao giữ chỗ phải có thời hạn?',
      a: ['Để database không phải ghi log giao dịch quá lâu', 'Để giảm số dòng trong bảng seats khi bán xong', 'Để ghế người bỏ ngang tự quay về'],
      k: 2,
      why: 'Không có hạn thì người bỏ ngang giữ ghế mãi, suất diễn không bán hết được.',
    },
    {
      q: 'Cấp "một ghế trống bất kỳ trong khu A" cho hàng nghìn người cùng lúc. Dùng gì?',
      a: ['FOR UPDATE SKIP LOCKED', 'SELECT thường rồi UPDATE theo kết quả vừa đọc', 'LOCK TABLES seats WRITE cho mỗi lần cấp ghế'],
      k: 0,
      why: 'Dòng đang bị khoá được bỏ qua, mỗi request nhận một ghế khác, không ai chờ ai.',
    },
    {
      q: 'Job hết hạn và callback thanh toán cùng tới một đơn PENDING. Làm sao để chỉ một bên thắng?',
      a: ['Cho job hết hạn chạy chậm hơn vài phút để tránh nhau', 'Mỗi bên UPDATE có điều kiện status = PENDING', 'Khoá cả bảng orders trong lúc xử lý thanh toán'],
      k: 1,
      why: 'Bên chạy sau sửa 0 dòng vì trạng thái đã đổi.',
    },
    {
      q: 'Tiền về sau khi đơn đã EXPIRED và ghế đã bán người khác. Nên làm gì?',
      a: ['Bỏ qua callback vì đơn đã hết hạn rồi', 'Chuyển đơn về PAID và cấp lại ghế cho người này', 'Tự động hoàn tiền và báo cho người mua'],
      k: 2,
      why: 'Tiền đã bị trừ; im lặng bỏ qua là mất tiền của khách.',
    },
    {
      q: 'Cổng thanh toán gọi lại cùng một giao dịch hai lần. Cách xử lý chuẩn?',
      a: ['Lưu mã giao dịch của cổng với unique, lần sau trả OK ngay', 'Trả lỗi 500 cho lần thứ hai để cổng ngừng gọi lại', 'Xử lý cả hai lần vì cổng thanh toán chắc chắn đã gửi đúng dữ liệu'],
      k: 0,
      why: 'Xử lý idempotent: cùng một sự kiện chỉ tạo tác dụng một lần.',
    },
    {
      q: 'Ràng buộc nào là chốt chặn cuối chống phát hai vé cho một ghế?',
      a: ['Khoá ngoại từ tickets sang bảng shows', 'Unique trên (suất diễn, mã ghế) ở bảng vé', 'Index thường trên cột seat của bảng tickets'],
      k: 1,
      why: 'Mọi đường ghi, kể cả bug và sửa tay, đều phải qua ràng buộc này.',
    },
    {
      q: 'Phòng chờ ảo giúp gì khi mở bán?',
      a: ['Giữ hộ ghế cho người dùng trong lúc họ xếp hàng', 'Thay thế hoàn toàn việc kiểm tra trong database', 'Chỉ cho một nhóm vào bước giữ chỗ mỗi lúc'],
      k: 2,
      why: 'Database vẫn quyết định cuối cùng nhưng chỉ nhận lượng tải nó chịu được.',
    },
    {
      q: 'Điều kiện giữ ghế "status = free OR held_until < now()" có lợi gì?',
      a: ['Ghế quá hạn giữ lại được ngay, không chờ job', 'Giúp câu UPDATE chạy nhanh hơn nhờ dùng index', 'Cho phép hai người cùng giữ một ghế nếu cần'],
      k: 0,
      why: 'Không phụ thuộc vào job nhả ghế chạy kịp hay không.',
    },
    {
      q: 'Chỉ số nào cho thấy job nhả ghế đang có vấn đề?',
      a: ['Số vé đã bán tăng nhanh trong giờ đầu mở bán', 'Số ghế held đã quá hạn tăng dần', 'Số người trong phòng chờ ảo giảm dần'],
      k: 1,
      why: 'Ghế quá hạn đáng lẽ phải quay về free.',
    },
    {
      q: 'Vì sao đơn hàng nên được mô hình như máy trạng thái?',
      a: ['Để giảm bớt số cột cần lưu trong bảng orders khi đơn đã xong', 'Để ORM tự sinh câu lệnh SQL nhanh hơn', 'Để chặn bước chuyển sai như EXPIRED thành PAID'],
      k: 2,
      why: 'Mỗi bước chuyển kiểm tra trạng thái cũ nên không có đơn ở trạng thái mâu thuẫn.',
    },
  ],

  practice: {
    why: 'Bán vé, giữ phòng khách sạn, đặt lịch khám, bán hàng giới hạn số lượng, cấp mã giảm giá có hạn: đều là cùng một bài toán tài nguyên có hạn và nhiều người tranh. Sai ở đây là mất tiền thật và mất uy tín ngay trước mặt khách hàng.',
    scene: 'Phòng khám cho đặt lịch theo khung 15 phút, mỗi bác sĩ một bệnh nhân một khung. Người đặt có 10 phút để trả phí giữ chỗ qua cổng thanh toán. Thỉnh thoảng hai bệnh nhân cùng tới một khung giờ, và có người trả tiền xong mà không có lịch.',
    how: [
      'Bảng slots có trạng thái free, held, booked và held_until; giữ chỗ bằng một UPDATE có điều kiện.',
      'Bảng appointments có unique (doctor_id, slot_start) làm chốt chặn cuối.',
      'Đơn thanh toán là máy trạng thái PENDING, PAID, EXPIRED, REFUNDED; callback lưu mã giao dịch với unique.',
      'Job đối soát mỗi giờ: đơn PAID mà slot không booked thì hoàn tiền và báo nhân viên.',
    ],
    code: `@Transactional
public Hold hold(long slotId, long patientId) {
  int n = jdbc.update("""
      UPDATE slots SET status = 'held', holder = ?, held_until = now() + interval '10 minutes'
      WHERE id = ? AND (status = 'free' OR (status = 'held' AND held_until < now()))
      """, patientId, slotId);
  if (n == 0) throw new SlotTakenException(slotId);
  long orderId = orders.createPending(slotId, patientId);
  return new Hold(slotId, orderId);
}

@Transactional
public void onPaid(String providerTxnId, long orderId) {
  if (!payments.insertIfAbsent(providerTxnId, orderId)) return;   // gọi lại lần 2
  int n = jdbc.update("UPDATE orders SET status = 'PAID' WHERE id = ? AND status = 'PENDING'", orderId);
  if (n == 0) refunds.schedule(orderId);                          // tiền về muộn
  else bookings.confirm(orderId);
}`,
    mistakes: [
      'Kiểm tra ghế trống bằng SELECT rồi mới UPDATE, không đếm số dòng bị sửa.',
      'Giữ chỗ không có hạn, hoặc dựa hoàn toàn vào một job nhả ghế mà không theo dõi nó.',
      'Callback thanh toán không idempotent và không xử lý trường hợp đơn đã hết hạn.',
    ],
  },
};
