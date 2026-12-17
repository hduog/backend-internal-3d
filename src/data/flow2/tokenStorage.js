// Lưu token phía client: localStorage, bộ nhớ, cookie HttpOnly, SameSite, CSRF, BFF và kho bảo mật trên điện thoại.
// Viết lại từ kiến thức chung về bảo mật web, không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const O = {
  all: [
    { c: ['localStorage', 'lo', 'an toan'] },
    { c: ['bo nho JS', 'lo', 'an toan'] },
    { c: ['HttpOnly', 'khong doc', 'can chan'] },
  ],
  ls: [
    { c: ['localStorage', 'lo', 'an toan'], tone: 'bad' },
    { c: ['bo nho JS', 'lo', 'an toan'] },
    { c: ['HttpOnly', 'khong doc', 'can chan'] },
  ],
  mem: [
    { c: ['localStorage', 'lo', 'an toan'] },
    { c: ['bo nho JS', 'lo', 'an toan'], tone: 'warn' },
    { c: ['HttpOnly', 'khong doc', 'can chan'] },
  ],
  ck: [
    { c: ['localStorage', 'lo', 'an toan'] },
    { c: ['bo nho JS', 'lo', 'an toan'] },
    { c: ['HttpOnly', 'khong doc', 'can chan'], tone: 'ok' },
  ],
  csrf: [
    { c: ['localStorage', 'lo', 'an toan'] },
    { c: ['bo nho JS', 'lo', 'an toan'] },
    { c: ['HttpOnly', 'khong doc', 'can chan'], tone: 'bad' },
  ],
  fix: [
    { c: ['localStorage', 'lo', 'an toan'] },
    { c: ['bo nho JS', 'lo', 'an toan'] },
    { c: ['HttpOnly', 'khong doc', 'SameSite'], tone: 'ok' },
  ],
};

export const tokenStorage = {
  id: 'luu-token-client',
  kind: 'flow',
  m: 'sec',
  map: [1.6, -4.0, 1],
  title: 'Lưu token phía client',
  sub: 'localStorage, bộ nhớ hay cookie HttpOnly. Mỗi chỗ chặn được một kiểu tấn công và mở cửa cho kiểu khác. XSS, CSRF, SameSite, BFF và kho bảo mật trên điện thoại.',
  min: 10,
  legend: ['req', 'res', 'err', 'data'],
  legendNames: { req: 'Gọi API', res: 'Trả về', err: 'Tấn công', data: 'Đọc token' },

  groups: [],

  nodes: [
    { id: 'br', icon: 'page', x: 120, y: 160, t: 'shop.vn', s: 'SPA của bạn' },
    { id: 'xs', icon: 'box', g: 'code', tint: '#d8453f', x: 150, y: 400, w: 220, h: 56, t: 'Script lạ', s: 'chạy trong trang', o: 0 },
    { id: 'ev', icon: 'page', x: 480, y: 400, t: 'trang-xau.com', s: 'tab khác', o: 0 },
    { id: 'api', icon: 'server', x: 820, y: 160, t: 'API shop.vn', s: 'nhận token' },
    { id: 'st', icon: 'table', x: 470, y: 230, cw: 96, cols: ['noi luu', 'XSS', 'CSRF'], rows: O.all, t: 'Ba chỗ lưu' },
    { id: 'bff', icon: 'server', x: 820, y: 390, t: 'BFF', s: 'giữ token phía server', o: 0 },
  ],

  links: [{ id: 'L1', a: 'br', b: 'api', k: 'req' }],

  steps: [
    {
      name: 'Cất token ở đâu',
      tag: 'Vấn đề',
      head: 'Đăng nhập xong, SPA nhận token. Cất nó ở đâu?',
      say: 'Trang web của bạn là một ứng dụng chạy hoàn toàn trên trình duyệt. Đăng nhập xong, server trả về token. Câu hỏi tưởng nhỏ: cất token ở đâu. Hướng dẫn trên mạng thì mỗi bài một kiểu, có bài bảo localStorage, có bài bảo tuyệt đối không. Thật ra không có chỗ nào an toàn tuyệt đối. Mỗi chỗ chặn được một kiểu tấn công và để hở một kiểu khác.',
      set: { br: { st: 'info', b: 'có token' }, st: { st: 'info', b: '?' } },
      go: [{ a: 'br', b: 'api', k: 'req', t: 'đăng nhập', n: 1 }, { a: 'api', b: 'br', k: 'res', t: 'token', d: 500 }],
    },
    {
      name: 'Chìa khoá nhà',
      tag: 'Ví von',
      head: 'Để chìa dưới thảm, trong túi, hay gửi bảo vệ toà nhà',
      say: 'Hình dung chìa khoá nhà. Để dưới thảm thì tiện nhưng ai cúi xuống cũng thấy. Để trong túi thì an toàn hơn, nhưng kẻ móc túi đứng cạnh bạn vẫn lấy được. Gửi bảo vệ toà nhà thì bạn không cầm chìa nữa, nhưng phải đảm bảo bảo vệ chỉ mở cửa cho đúng bạn, chứ không phải cho bất kỳ ai nói tên bạn. Ba chỗ lưu token giống hệt ba cách này.',
      set: { br: { st: undefined, b: undefined }, st: { st: undefined, b: undefined } },
    },
    {
      name: 'localStorage và XSS',
      tag: 'Lỗi hay gặp',
      head: 'Mọi script chạy trong trang đều đọc được localStorage',
      say: 'localStorage tiện nhất: lưu một lần, tải lại trang vẫn còn. Nhưng mọi đoạn JavaScript chạy trong trang của bạn đều đọc được nó. Chỉ cần một lỗ XSS, ví dụ một bình luận không được lọc, hoặc một thư viện bên thứ ba bị chèn mã độc, script lạ đọc token và gửi về máy kẻ tấn công. Token đó dùng được từ bất kỳ đâu, kể cả khi bạn đã đóng trình duyệt.',
      set: merge(show('xs'), { xs: { st: 'bad', b: 'đọc localStorage' }, br: { st: 'bad', b: 'token bị lấy' }, st: { st: 'bad', b: undefined, rows: O.ls } }),
      go: [
        { a: 'xs', b: 'st', k: 'data', t: 'getItem', n: 1 },
        { a: 'xs', b: 'api', k: 'err', t: 'gửi token đi', n: 2, d: 600 },
      ],
    },
    {
      name: 'Chỉ trong bộ nhớ',
      tag: 'Cơ chế',
      head: 'Biến JavaScript: khó lấy hơn, nhưng mất khi tải lại trang',
      say: 'Giữ token trong một biến JavaScript, không ghi xuống đâu cả. Script lạ khó đọc trộm hơn, nhưng không phải không thể: nó vẫn chạy trong cùng trang, có thể chặn fetch hoặc gọi API thay bạn. Và token mất mỗi lần tải lại trang, nên phải kèm một cách lấy lại, thường là refresh token nằm trong cookie. Đây là cách nhiều SPA chọn: access token trong bộ nhớ, refresh token trong cookie HttpOnly.',
      set: { xs: { st: 'warn', b: 'vẫn gọi API thay bạn' }, br: { st: 'warn', b: 'tải lại: mất token' }, st: { st: 'warn', rows: O.mem } },
      go: [{ a: 'xs', b: 'api', k: 'err', t: 'fetch thay bạn', n: 1 }],
    },
    {
      name: 'Cookie HttpOnly',
      tag: 'Cơ chế',
      head: 'JavaScript không đọc được, trình duyệt tự gửi kèm',
      say: 'Cookie có cờ HttpOnly thì JavaScript không đọc được, kể cả script của chính bạn. Kèm cờ Secure để chỉ đi qua HTTPS. Trình duyệt tự gửi cookie kèm mỗi request tới đúng tên miền. XSS không lấy được chuỗi token mang đi chỗ khác nữa. Nhưng chính việc trình duyệt tự gửi kèm lại mở ra một kiểu tấn công khác.',
      set: merge(hide('xs'), { br: { st: 'ok', b: 'cookie HttpOnly' }, api: { st: 'ok', b: 'đọc cookie' }, st: { st: 'ok', rows: O.ck } }),
      go: [{ a: 'br', b: 'api', k: 'req', t: 'tự kèm cookie', n: 1 }],
    },
    {
      name: 'CSRF',
      tag: 'Lỗi hay gặp',
      head: 'Trang khác gửi form tới API, trình duyệt kèm luôn cookie của bạn',
      say: 'Bạn đang đăng nhập shop chấm vn, rồi mở một tab sang trang xấu. Trang đó có một form ẩn tự gửi lệnh đổi địa chỉ giao hàng tới API của shop. Trình duyệt thấy request đi tới shop chấm vn, kèm luôn cookie của bạn. API thấy cookie hợp lệ và làm theo. Đó là CSRF: kẻ tấn công không cần đọc token, chỉ cần mượn trình duyệt của bạn gửi request.',
      set: merge(show('ev'), { ev: { st: 'bad', b: 'form ẩn' }, br: { st: undefined, b: undefined }, api: { st: 'bad', b: 'làm theo' }, st: { st: 'bad', rows: O.csrf } }),
      go: [{ a: 'ev', b: 'api', k: 'err', t: 'POST + cookie', n: 1 }],
    },
    {
      name: 'SameSite và kiểm Origin',
      tag: 'Cách sửa',
      head: 'SameSite chặn cookie đi kèm request từ trang khác',
      say: 'Cờ SameSite bằng Lax hoặc Strict bảo trình duyệt không gửi cookie kèm request khởi phát từ trang khác. Các trình duyệt hiện nay mặc định Lax, nhưng đừng trông vào mặc định, hãy đặt rõ. Thêm một lớp nữa: API từ chối request thay đổi dữ liệu nếu header Origin không phải tên miền của bạn. Với cookie đặt cho đúng đường dẫn làm mới token, phạm vi lộ còn hẹp hơn.',
      set: { ev: { st: 'ok', b: 'bị chặn' }, api: { st: 'ok', b: 'kiểm Origin' }, st: { st: 'ok', b: 'SameSite=Lax', rows: O.fix } },
      go: [{ a: 'ev', b: 'api', k: 'err', t: 'không kèm cookie', n: 1 }],
    },
    {
      name: 'Backend cho frontend',
      tag: 'Cách sửa',
      head: 'Token không bao giờ xuống trình duyệt',
      say: 'Với ứng dụng cần an toàn cao như ngân hàng, mẫu thường dùng là BFF, backend cho frontend. Một server nhỏ cùng tên miền giữ access token và refresh token ở phía server. Trình duyệt chỉ có một cookie phiên HttpOnly, SameSite Strict. Mọi lời gọi API đi qua BFF, BFF gắn token vào. Token không bao giờ nằm trong trình duyệt, XSS chỉ có thể gọi API khi trang còn mở.',
      set: merge(hide('ev'), show('bff'), { bff: { st: 'ok', b: 'giữ token' }, br: { st: 'ok', b: 'chỉ cookie phiên' }, api: { st: undefined, b: undefined }, st: { st: undefined, b: undefined } }),
      go: [
        { a: 'br', b: 'bff', k: 'req', t: 'cookie phiên', n: 1 },
        { a: 'bff', b: 'api', k: 'req', t: 'Bearer token', n: 2, d: 600 },
      ],
    },
    {
      name: 'Trên điện thoại',
      tag: 'Cơ chế',
      head: 'Keychain và Keystore, không phải file cấu hình',
      say: 'App di động không có cookie hay localStorage theo nghĩa trên. Chỗ đúng là kho bảo mật của hệ điều hành: Keychain trên iOS, Keystore trên Android, hoặc thư viện bọc nó như EncryptedSharedPreferences. Lỗi hay gặp là lưu token trong file cấu hình thường hoặc SharedPreferences không mã hoá, rồi bản sao lưu điện thoại mang token theo.',
      set: merge(hide('bff'), { br: { st: 'info', b: 'Keychain / Keystore', t: 'App điện thoại', s: 'iOS và Android' } }),
    },
    {
      name: 'Rò qua đường khác',
      tag: 'Lỗi hay gặp',
      head: 'Token trong URL, trong log, trong công cụ theo dõi lỗi',
      say: 'Chọn đúng chỗ lưu vẫn chưa đủ. Token hay bị rò qua những đường không ai để ý: đặt trong query string thì nằm trong lịch sử trình duyệt và log của proxy. Công cụ theo dõi lỗi ghi lại toàn bộ header request. Log của server in cả header Authorization. Hãy lọc các trường này trước khi ghi log, và đừng bao giờ đặt token trên URL.',
      set: { br: { st: 'warn', b: '?token= trên URL', t: 'shop.vn', s: 'SPA của bạn' }, api: { st: 'warn', b: 'log in Authorization' } },
      go: [{ a: 'br', b: 'api', k: 'err', t: '/cb?token=...', n: 1 }],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Soát cờ cookie, CSP, và tìm token trong log',
      say: 'Những thứ kiểm được ngay: mở công cụ phát triển, xem cookie phiên có đủ HttpOnly, Secure, SameSite không. Tìm trong mã nguồn mọi chỗ gọi localStorage với chữ token. Đặt Content Security Policy để hạn chế script lạ, và theo dõi báo cáo vi phạm của nó. Cuối cùng, tìm chuỗi Bearer và eyJ, đầu của JWT, trong log và công cụ theo dõi lỗi.',
      set: { br: { st: 'info', b: 'soát cờ cookie' }, api: { st: 'info', b: 'tìm eyJ trong log' }, st: { st: 'info', b: 'CSP', rows: O.fix } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Chọn chỗ lưu theo kiểu tấn công bạn chặn',
      say: 'Tóm lại. localStorage dễ dùng nhưng lộ hết khi có XSS. Bộ nhớ khó lấy hơn nhưng mất khi tải lại. Cookie HttpOnly chặn đọc trộm nhưng cần SameSite và kiểm Origin để chặn CSRF. Ứng dụng nhạy cảm thì dùng BFF để token không xuống trình duyệt. Trên điện thoại dùng kho bảo mật của hệ điều hành. Và chặn XSS vẫn là việc quan trọng nhất, vì không chỗ lưu nào cứu được trang đã bị chèn mã.',
      set: { br: { st: 'ok', b: undefined }, api: { st: 'ok', b: undefined }, st: { st: 'ok', b: undefined, rows: O.fix } },
    },
  ],

  keys: [
    'localStorage: mọi script trong trang đọc được, một lỗ XSS là mất token.',
    'Bộ nhớ JavaScript: khó đọc trộm hơn nhưng mất khi tải lại; thường đi kèm refresh token trong cookie HttpOnly.',
    'Cookie HttpOnly + Secure: JavaScript không đọc được, nhưng tự đi kèm request nên phải chặn CSRF bằng SameSite và kiểm Origin.',
    'BFF giữ token ở server, trình duyệt chỉ có cookie phiên; app di động dùng Keychain hoặc Keystore.',
    'Không đặt token trên URL, lọc Authorization khỏi log và công cụ theo dõi lỗi.',
  ],
  code: `// Server đặt refresh token vào cookie
res.cookie('rt', refreshToken, {
  httpOnly: true,          // JavaScript không đọc được
  secure: true,            // chỉ đi qua HTTPS
  sameSite: 'lax',         // không đi kèm request từ trang khác
  path: '/auth/refresh',   // chỉ gửi tới endpoint làm mới
  maxAge: 30 * 24 * 3600 * 1000,
});

// Chặn CSRF thêm một lớp: kiểm Origin cho request thay đổi dữ liệu
app.use((req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method) && req.get('Origin') !== 'https://shop.vn') {
    return res.status(403).end();
  }
  next();
});

// Client: access token chỉ nằm trong bộ nhớ
let accessToken = null;`,
  quiz: [
    {
      q: 'Vì sao lưu token trong localStorage nguy hiểm khi có lỗ XSS?',
      a: ['Vì localStorage bị xoá mỗi lần người dùng tải lại trang', 'Vì mọi script chạy trong trang đều đọc được nó', 'Vì trình duyệt gửi localStorage kèm mọi request đi ra'],
      k: 1,
      why: 'Script lạ đọc token rồi gửi đi, token dùng được từ máy khác.',
    },
    {
      q: 'Cờ HttpOnly trên cookie làm gì?',
      a: ['Không cho JavaScript đọc cookie', 'Chỉ cho cookie đi qua kết nối HTTPS', 'Chặn cookie đi kèm request từ trang khác'],
      k: 0,
      why: 'Secure là chỉ HTTPS; SameSite là chặn request chéo trang.',
    },
    {
      q: 'Lưu token trong cookie HttpOnly thì phải lo thêm kiểu tấn công nào?',
      a: ['SQL injection vào bảng lưu phiên người dùng', 'Tấn công dò mật khẩu bằng từ điển trên trang đăng nhập', 'CSRF, vì trình duyệt tự gửi cookie kèm request'],
      k: 2,
      why: 'Kẻ tấn công không cần đọc token, chỉ cần mượn trình duyệt gửi request.',
    },
    {
      q: 'SameSite=Lax chặn được gì?',
      a: ['Cookie đi kèm request POST khởi phát từ trang khác', 'Script chạy trong trang đọc được giá trị của cookie phiên', 'Cookie bị gửi qua kết nối HTTP không mã hoá'],
      k: 0,
      why: 'Lax vẫn cho cookie đi khi người dùng bấm link điều hướng GET từ trang khác.',
    },
    {
      q: 'Giữ access token chỉ trong biến JavaScript có nhược điểm gì?',
      a: ['Server không đọc được token gửi lên từ biến JavaScript', 'Mất token mỗi lần tải lại trang', 'Token bị gửi kèm mọi request tới mọi tên miền'],
      k: 1,
      why: 'Thường kèm refresh token trong cookie để lấy lại access token.',
    },
    {
      q: 'Mẫu BFF (backend cho frontend) giải quyết gì?',
      a: ['Tăng tốc độ tải trang nhờ cache phía server', 'Cho phép frontend gọi API của nhiều tên miền', 'Token không bao giờ xuống trình duyệt'],
      k: 2,
      why: 'Trình duyệt chỉ có cookie phiên, BFF gắn token khi gọi API.',
    },
    {
      q: 'App iOS nên lưu refresh token ở đâu?',
      a: ['Keychain của hệ điều hành', 'File cấu hình plist trong thư mục của app', 'UserDefaults để đọc nhanh khi mở app lên'],
      k: 0,
      why: 'Keychain được hệ điều hành bảo vệ; file thường đi theo bản sao lưu.',
    },
    {
      q: 'Vì sao không nên đặt token trong query string của URL?',
      a: ['Vì URL có giới hạn độ dài nên token dài sẽ bị cắt mất một phần', 'Vì nó nằm lại trong lịch sử trình duyệt và log proxy', 'Vì server không đọc được tham số trên URL'],
      k: 1,
      why: 'URL được ghi lại ở rất nhiều chỗ ngoài tầm kiểm soát.',
    },
    {
      q: 'Kiểm header Origin ở API giúp gì?',
      a: ['Tăng tốc xử lý request nhờ bỏ qua xác thực', 'Ngăn mọi script chạy trong trang đọc được cookie phiên của người dùng', 'Từ chối request thay đổi dữ liệu đến từ trang khác'],
      k: 2,
      why: 'Một lớp chặn CSRF ngoài SameSite.',
    },
    {
      q: 'Có chỗ lưu token nào an toàn ngay cả khi trang đã bị XSS không?',
      a: ['Không, script lạ vẫn có thể gọi API thay người dùng', 'Có, cookie HttpOnly chặn được hoàn toàn mọi tác hại của XSS', 'Có, localStorage được mã hoá sẵn nên an toàn'],
      k: 0,
      why: 'HttpOnly chặn mang token đi, nhưng không chặn script gọi API khi trang đang mở.',
    },
    {
      q: 'Tìm chuỗi nào trong log để phát hiện JWT bị ghi ra?',
      a: ['Chuỗi bắt đầu bằng "SELECT" trong log truy vấn', 'Chuỗi "eyJ" và "Bearer"', 'Chuỗi "200 OK" trong log truy cập của nginx'],
      k: 1,
      why: 'JWT mã hoá base64 của {" nên luôn bắt đầu bằng eyJ.',
    },
    {
      q: 'Đặt path=/auth/refresh cho cookie refresh token có lợi gì?',
      a: ['Cookie tự hết hạn sau mỗi lần làm mới thành công', 'JavaScript chỉ đọc được cookie khi ở trang đăng nhập', 'Cookie chỉ đi kèm request tới endpoint làm mới'],
      k: 2,
      why: 'Ít request mang token thì ít cơ hội lộ.',
    },
  ],

  practice: {
    why: 'Mọi SPA và app di động có đăng nhập đều phải trả lời câu hỏi này. Chọn sai thì một thư viện bên thứ ba bị chèn mã là đủ làm lộ phiên của hàng nghìn người dùng.',
    scene: 'Trang quản trị cửa hàng viết bằng React, đang để access token và refresh token trong localStorage. Đợt kiểm tra bảo mật phát hiện một trường ghi chú đơn hàng có thể chèn HTML.',
    how: [
      'Sửa lỗ XSS trước: escape đầu ra, bật Content Security Policy chặn script nội tuyến.',
      'Access token chỉ trong bộ nhớ; refresh token chuyển sang cookie HttpOnly, Secure, SameSite=Lax, path /auth/refresh.',
      'API kiểm Origin cho mọi request thay đổi dữ liệu.',
      'Lọc header Authorization và cookie khỏi log server và công cụ theo dõi lỗi.',
    ],
    code: `// Spring: cookie refresh token
ResponseCookie rt = ResponseCookie.from("rt", refreshToken)
    .httpOnly(true)
    .secure(true)
    .sameSite("Lax")
    .path("/auth/refresh")
    .maxAge(Duration.ofDays(30))
    .build();
response.addHeader(HttpHeaders.SET_COOKIE, rt.toString());

// Header bảo mật
response.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'");`,
    mistakes: [
      'Lưu refresh token sống 30 ngày trong localStorage.',
      'Chuyển sang cookie mà quên SameSite và không kiểm Origin, mở cửa cho CSRF.',
      'Truyền token qua query string ở trang callback, hoặc để log ghi cả header Authorization.',
    ],
  },
};
