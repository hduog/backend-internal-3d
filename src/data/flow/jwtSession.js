// Bài JWT hay session dạng sơ đồ luồng: lưu trạng thái ở đâu, thu hồi thế nào, khi nào JWT thật sự hợp.
import { hide, merge, show } from './util.js';

const JWT = [
  { v: 'alg', tone: 'info' },
  { v: 'u42', tone: 'warn' },
  { v: 'sig', tone: 'ok' },
];

export const jwtSession = {
  id: 'jwt-session',
  kind: 'flow',
  m: 'sec',
  title: 'JWT hay session',
  sub: 'Trạng thái đăng nhập nằm ở đâu, thu hồi đăng nhập thế nào, và khi nào JWT thật sự đáng dùng.',
  min: 8,
  legend: ['req', 'res', 'data', 'err'],
  legendNames: { data: 'Ghi, xoá trong kho' },

  groups: [],

  nodes: [
    { id: 'br', icon: 'client', x: 92, y: 262, t: 'Trình duyệt', s: 'người dùng 42' },
    { id: 'sv', icon: 'server', x: 330, y: 262, t: 'API', s: 'web server' },
    { id: 'ck', icon: 'box', g: 'code', tint: '#d98a12', x: 112, y: 140, w: 196, h: 52, t: 'Cookie: sid', s: 'chỉ là mã ngẫu nhiên', o: 0 },
    { id: 'tk', icon: 'log', x: 92, y: 140, cap: 3, t: 'JWT', offs: false, arrow: false, items: JWT, s: 'đầu · nội dung · chữ ký', o: 0 },
    { id: 'rd', icon: 'cache', x: 610, y: 150, t: 'Redis', s: 'kho session', o: 0 },
    { id: 'db', icon: 'db', x: 610, y: 360, t: 'Bảng refresh_tokens', s: 'trong database', o: 0 },
    { id: 'at', icon: 'box', g: 'eye', tint: '#d8453f', x: 112, y: 410, w: 196, h: 56, t: 'Kẻ có token', s: 'lấy được từ log', o: 0 },
    { id: 'sv2', icon: 'box', g: 'shield', tint: '#0e8f9e', x: 840, y: 262, w: 164, t: 'Thanh toán', s: 'dịch vụ khác', o: 0 },
  ],

  links: [
    { id: 'Lbs', a: 'br', b: 'sv', k: 'req' },
    { id: 'Lsr', a: 'sv', b: 'rd', k: 'data', o: 0 },
    { id: 'Lsd', a: 'sv', b: 'db', k: 'data', o: 0 },
    { id: 'Las', a: 'at', b: 'sv', k: 'req', o: 0 },
    { id: 'Ls2', a: 'sv', b: 'sv2', k: 'req', o: 0 },
  ],

  steps: [
    {
      name: 'Bạn là ai?',
      tag: 'Vấn đề',
      head: 'HTTP không nhớ ai vừa đăng nhập',
      say: 'Mỗi request đến server như một người lạ. Đăng nhập xong rồi, các request sau phải chứng minh mình là ai bằng cách nào? Có hai cách: server tự giữ trạng thái, gọi là session, hoặc trình duyệt mang theo một tờ giấy có chữ ký, gọi là JWT. Chọn sai thì sau này rất khó đăng xuất hay khoá một tài khoản.',
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'GET /orders', n: 1 },
        { a: 'sv', b: 'br', k: 'err', t: '401: bạn là ai?', n: 2 },
      ],
      note: [{ at: [610, 262], t: 'Server giữ, hay người dùng mang theo?', tone: 'info', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Vé gửi xe và giấy thông hành',
      tag: 'Ví von',
      head: 'Vé gửi xe, hay giấy thông hành có con dấu',
      say: 'Session giống vé gửi xe: tấm vé chỉ là một con số, cuốn sổ ở bãi xe mới ghi xe nào của ai. Mất vé thì bãi gạch dòng đó là xong. JWT giống giấy thông hành có đóng dấu: ai thấy con dấu thật là tin, không cần gọi về hỏi. Nhưng giấy đã phát ra thì không thu lại được cho tới ngày hết hạn.',
      note: [
        { at: [610, 214], t: 'Session: vé chỉ là số, sổ nằm ở server', tone: 'info', dy: 0, line: false, max: 24 },
        { at: [610, 310], t: 'JWT: giấy tự chứng minh bằng chữ ký', tone: 'info', dy: 0, line: false, max: 24 },
      ],
    },
    {
      name: 'Session: đăng nhập',
      tag: 'Cơ chế',
      head: 'Server lưu session, trình duyệt giữ mã',
      say: 'Với session, đăng nhập xong thì server tạo một mã ngẫu nhiên, lưu vào Redis rằng mã này là người dùng 42, rồi gửi mã đó về trình duyệt qua cookie. Cookie nên bật HttpOnly để JavaScript không đọc được, và Secure để chỉ đi qua HTTPS.',
      set: merge(show('rd', 'Lsr', 'ck'), {}),
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'đăng nhập', n: 1 },
        { a: 'sv', b: 'rd', k: 'data', t: 'sid → user 42', n: 2 },
        { a: 'sv', b: 'br', k: 'res', t: 'Set-Cookie: sid', n: 3 },
      ],
    },
    {
      name: 'Session: mỗi request',
      tag: 'Cơ chế',
      head: 'Mỗi request, server tra mã trong kho',
      say: 'Từ đó, trình duyệt tự gửi cookie theo mỗi request. Server tra mã trong Redis để biết đây là người dùng 42. Một lần tra Redis mất khoảng một mili giây, rẻ hơn nhiều so với điều người ta hay lo.',
      set: { sv: { b: 'tra Redis' } },
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'cookie: sid', n: 1 },
        { a: 'sv', b: 'rd', k: 'req', t: 'sid này là ai?', n: 2 },
        { a: 'rd', b: 'sv', k: 'res', t: 'user 42', n: 3 },
      ],
      note: [{ at: [610, 262], t: 'Khoảng 1 ms mỗi lần tra', tone: 'ok', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Session: thu hồi',
      tag: 'Cơ chế',
      head: 'Đăng xuất hay khoá: xoá session, có hiệu lực ngay',
      say: 'Muốn đăng xuất, khoá tài khoản, hay đá mọi thiết bị khác ra sau khi đổi mật khẩu, server chỉ việc xoá session trong Redis. Request kế tiếp mang mã cũ sẽ bị từ chối ngay. Đây là điểm mạnh lớn nhất của session.',
      set: { sv: { b: undefined }, rd: { b: 'đã xoá sid', st: 'ok' } },
      go: [
        { a: 'sv', b: 'rd', k: 'data', t: 'DEL sid', n: 1 },
        { a: 'br', b: 'sv', k: 'req', t: 'cookie: sid cũ', n: 2 },
        { a: 'sv', b: 'br', k: 'err', t: '401', n: 3 },
      ],
      note: [{ at: [610, 262], t: 'Thu hồi có hiệu lực ngay lập tức', tone: 'ok', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'JWT: đăng nhập',
      tag: 'Cơ chế',
      head: 'Server ký một token chứa sẵn người dùng',
      say: 'Với JWT, đăng nhập xong thì server ký một token gồm ba phần: phần đầu ghi thuật toán, phần nội dung ghi người dùng 42 và giờ hết hạn, và chữ ký. Chú ý: phần nội dung chỉ được mã hoá base64, ai cầm token cũng đọc được. Đừng để email, số điện thoại hay quyền nhạy cảm vào đó.',
      set: merge(hide('ck', 'rd', 'Lsr'), show('tk'), { rd: { b: undefined, st: undefined } }),
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'đăng nhập', n: 1 },
        { a: 'sv', b: 'br', k: 'res', t: 'JWT đã ký', n: 2 },
      ],
      note: [{ at: [610, 262], t: 'Nội dung ai cũng đọc được, chỉ không sửa được', tone: 'warn', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'JWT: mỗi request',
      tag: 'Cơ chế',
      head: 'Server chỉ kiểm chữ ký, không tra kho',
      say: 'Mỗi request gửi token trong header Authorization. Server kiểm chữ ký bằng khoá bí mật và xem giờ hết hạn, rồi tin luôn nội dung, không gọi Redis hay database. Sửa một chữ trong nội dung là chữ ký sai ngay.',
      set: { sv: { st: 'ok', b: 'chỉ kiểm chữ ký' } },
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'Bearer JWT', n: 1 },
        { a: 'sv', b: 'br', k: 'res', t: '200', n: 2 },
      ],
    },
    {
      name: 'Không thu hồi được',
      tag: 'Lỗi hay gặp',
      head: 'Token đã phát thì còn dùng được tới lúc hết hạn',
      say: 'Cái giá phải trả: token lỡ lộ ra, ví dụ bị ghi vào log, thì ai cầm nó cũng dùng được tới khi hết hạn. Người dùng đổi mật khẩu, bấm đăng xuất, hay bị khoá tài khoản, server vẫn chấp nhận token cũ, vì server không lưu gì để mà xoá. Token sống hai mươi bốn giờ là hai mươi bốn giờ mở cửa.',
      set: merge(show('at', 'Las'), { sv: { st: 'bad', b: 'vẫn nhận' }, tk: { b: 'còn 24 giờ', st: 'bad' } }),
      go: [
        { a: 'at', b: 'sv', k: 'req', t: 'JWT bị lộ', n: 1 },
        { a: 'sv', b: 'at', k: 'res', t: '200 OK', n: 2 },
      ],
      note: [{ at: [610, 262], t: 'Đổi mật khẩu cũng không chặn được', tone: 'bad', dy: 0, line: false, max: 22 }],
    },
    {
      name: 'Kiểm chữ ký cho đúng',
      tag: 'Lỗi hay gặp',
      head: 'Ba lỗi khi kiểm JWT',
      say: 'Thêm ba lỗi hay gặp khi tự kiểm token. Một: tin trường thuật toán ghi trong token, trong khi có thư viện cũ chấp nhận cả thuật toán none, tức là không cần chữ ký. Hai: quên kiểm giờ hết hạn. Ba: khoá ký ngắn và dễ đoán. Khi kiểm, luôn chỉ định cố định thuật toán bạn chấp nhận.',
      set: merge(hide('at', 'Las'), { sv: { st: 'warn', b: 'chỉ RS256' }, tk: { b: undefined, st: undefined } }),
      note: [
        { at: [610, 214], t: 'Chỉ chấp nhận đúng một thuật toán', tone: 'warn', dy: 0, line: false, max: 24 },
        { at: [610, 310], t: 'Luôn kiểm giờ hết hạn, khoá ký đủ dài', tone: 'warn', dy: 0, line: false, max: 24 },
      ],
    },
    {
      name: 'Access ngắn, refresh lưu server',
      tag: 'Cách sửa',
      head: 'Access token sống ngắn, refresh token lưu ở server',
      say: 'Cách làm phổ biến: access token chỉ sống năm đến mười lăm phút. Hết hạn thì trình duyệt dùng refresh token để xin token mới. Refresh token được lưu ở server, nên thu hồi bằng cách xoá nó. Token cũ còn dùng được tối đa mười lăm phút, không phải hai mươi bốn giờ.',
      set: merge(show('db', 'Lsd'), { sv: { st: undefined, b: undefined }, tk: { b: '15 phút' } }),
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'refresh token', n: 1 },
        { a: 'sv', b: 'db', k: 'req', t: 'còn hiệu lực?', n: 2 },
        { a: 'sv', b: 'br', k: 'res', t: 'access token mới', n: 3 },
      ],
      note: [{ at: [840, 400], t: 'Thu hồi: xoá refresh token', tone: 'ok', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Danh sách chặn',
      tag: 'Cách sửa',
      head: 'Cần chặn ngay: danh sách chặn trong Redis',
      say: 'Nếu cần chặn ngay, ví dụ tài khoản bị chiếm, thì lưu mã jti của token vào Redis, với thời hạn đúng bằng thời gian token còn sống, để Redis tự dọn. Nhưng hãy để ý: giờ mỗi request lại phải tra Redis, nghĩa là bạn đã quay về gần như session.',
      set: merge(show('rd', 'Lsr'), { rd: { s: 'jti bị chặn, có TTL' } }),
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'Bearer JWT', n: 1 },
        { a: 'sv', b: 'rd', k: 'req', t: 'jti bị chặn?', n: 2 },
        { a: 'rd', b: 'sv', k: 'res', t: 'không', n: 3 },
      ],
      note: [{ at: [840, 400], t: 'Lại tra kho mỗi request', tone: 'warn', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Khi nào JWT hợp',
      tag: 'Cơ chế',
      head: 'JWT hợp khi nhiều dịch vụ tự kiểm danh tính',
      say: 'Vậy JWT hợp khi nào? Khi nhiều dịch vụ, có khi của nhiều đội, cần biết người gọi là ai mà không muốn gọi về một chỗ. Dịch vụ thanh toán nhận token, tự kiểm chữ ký bằng khoá công khai, và chạy tiếp. Lúc này JWT đáng giá thật.',
      set: merge(show('sv2', 'Ls2'), { sv2: { st: 'ok', b: 'tự kiểm chữ ký' } }),
      go: [
        { a: 'br', b: 'sv', k: 'req', t: 'Bearer JWT', n: 1 },
        { a: 'sv', b: 'sv2', k: 'req', t: 'chuyển tiếp JWT', n: 2 },
      ],
    },
    {
      name: 'Cách kiểm tra',
      tag: 'Cách phát hiện',
      head: 'Khoá một tài khoản, bao lâu sau nó hết vào được?',
      say: 'Một câu hỏi để kiểm tra hệ thống của bạn: khoá một tài khoản, thì bao lâu sau tài khoản đó hết gọi được API? Hãy thử thật: đăng nhập, lưu token, bấm đăng xuất, rồi gửi lại token cũ. Nếu vẫn được trả hai trăm, thì câu trả lời là tới lúc token hết hạn.',
      set: merge(show('at', 'Las'), { sv2: { b: undefined, st: undefined }, at: { t: 'Gửi lại token cũ', s: 'sau khi đăng xuất' } }),
      go: [
        { a: 'at', b: 'sv', k: 'req', t: 'token cũ', n: 1 },
        { a: 'sv', b: 'at', k: 'res', t: '200?', n: 2 },
      ],
      note: [{ at: [840, 400], t: 'Vẫn 200 là có vấn đề', tone: 'info', dy: 0, line: false, max: 18 }],
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Web thường: session. Nhiều dịch vụ: JWT ngắn hạn',
      say: 'Tóm lại. Một ứng dụng web thông thường thì session đơn giản hơn, an toàn hơn, và thu hồi ngay được. Dùng JWT khi nhiều dịch vụ cần tự kiểm danh tính, và khi đó giữ access token thật ngắn, refresh token lưu ở server, cố định thuật toán khi kiểm.',
      set: merge(hide('at', 'Las'), { sv: { st: undefined } }),
      note: [{ at: [840, 400], t: 'Thu hồi được là điều kiện bắt buộc', tone: 'ok', dy: 0, line: false, max: 18 }],
    },
  ],

  keys: [
    'Session: mã ngẫu nhiên trong cookie, trạng thái nằm ở server, thu hồi ngay bằng cách xoá.',
    'Cookie session nên bật HttpOnly, Secure và SameSite.',
    'JWT: server chỉ kiểm chữ ký, nhưng không thu hồi được trước khi hết hạn.',
    'Nội dung JWT ai cũng đọc được: đừng để dữ liệu nhạy cảm.',
    'Khi kiểm JWT: cố định thuật toán, kiểm giờ hết hạn, khoá ký đủ dài.',
    'Access token 5 đến 15 phút cộng refresh token lưu server; cần chặn ngay thì danh sách jti trong Redis có TTL.',
  ],
  code: `// Kiểm JWT: chỉ chấp nhận đúng thuật toán đã chọn
const payload = jwt.verify(token, PUBLIC_KEY, {
  algorithms: ['RS256'],      // không tin trường alg trong token
  maxAge: '15m',
});

// Cần chặn ngay: lưu jti với TTL bằng thời gian token còn sống
await redis.set(\`revoked:\${payload.jti}\`, '1', { EX: payload.exp - nowSeconds });

// Mỗi request
if (await redis.exists(\`revoked:\${payload.jti}\`)) return res.status(401).end();

// Cookie session
Set-Cookie: sid=9f2c…; HttpOnly; Secure; SameSite=Lax; Path=/`,
  quiz: [
    {
      q: 'Điểm yếu lớn nhất của JWT không lưu trạng thái là gì?',
      a: ['Không ký được bằng khoá bí mật', 'Khó thu hồi trước khi hết hạn', 'Không chứa được user id'],
      k: 1,
      why: 'Server không lưu gì nên không có chỗ để đánh dấu token bị huỷ.',
    },
    {
      q: 'Phần nội dung của JWT có bí mật không?',
      a: ['Có, phần nội dung đã được mã hoá AES', 'Chỉ bí mật khi token được gửi qua HTTPS', 'Không, chỉ là base64, ai cũng đọc được'],
      k: 2,
      why: 'Chữ ký chỉ chống sửa, không chống đọc.',
    },
    {
      q: 'Vì sao TTL của khoá thu hồi trong Redis nên bằng thời gian còn lại của token?',
      a: ['Để Redis tự dọn khi token đằng nào cũng hết hạn', 'Để token bị chặn sống lâu hơn trong Redis', 'Để Redis nhớ mọi token đã từng cấp'],
      k: 0,
      why: 'Sau khi token hết hạn thì không cần nhớ nó nữa.',
    },
  ],
};
