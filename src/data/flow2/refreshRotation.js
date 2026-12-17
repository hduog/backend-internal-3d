// Refresh token rotation: access token ngắn, refresh token dài, đổi mới sau mỗi lần dùng và phát hiện dùng lại.
// Viết lại từ kiến thức chung (OAuth 2.0, khuyến nghị bảo mật hiện hành), không chép nội dung bài gốc.
import { hide, merge, show } from '../flow/util.js';

const T = {
  one: [{ c: ['rt1', 'F7', 'active'], tone: 'ok' }],
  rot: [{ c: ['rt1', 'F7', 'used'] }, { c: ['rt2', 'F7', 'active'], tone: 'ok' }],
  reuse: [{ c: ['rt1', 'F7', 'used'], tone: 'bad' }, { c: ['rt2', 'F7', 'active'] }],
  dead: [{ c: ['rt1', 'F7', 'revoked'], tone: 'bad' }, { c: ['rt2', 'F7', 'revoked'], tone: 'bad' }],
  race: [{ c: ['rt2', 'F7', 'used'] }, { c: ['rt3', 'F7', 'active'], tone: 'ok' }, { c: ['rt3b', 'F7', 'active'], tone: 'bad' }],
  hash: [{ c: ['9f2c..', 'F7', 'used'] }, { c: ['a41e..', 'F7', 'active'], tone: 'ok' }],
};

export const refreshRotation = {
  id: 'refresh-rotation',
  kind: 'flow',
  m: 'sec',
  map: [-0.2, -4.4, 1],
  title: 'Refresh token rotation',
  sub: 'Access token sống 15 phút, refresh token sống 30 ngày. Đổi refresh token sau mỗi lần dùng, phát hiện token cũ bị dùng lại, và không tự đăng xuất người dùng khi hai tab cùng làm mới.',
  min: 10,
  legend: ['req', 'res', 'err'],
  legendNames: { req: 'Gửi token', res: 'Cặp token mới', err: 'Bị từ chối' },

  groups: [],

  nodes: [
    { id: 'cl', icon: 'client', x: 110, y: 160, t: 'App của Lan', s: 'access còn 15 phút' },
    { id: 'th', icon: 'client', x: 110, y: 390, t: 'Kẻ trộm', s: 'có bản sao rt1', o: 0 },
    { id: 'api', icon: 'server', x: 480, y: 160, t: 'API', s: 'chỉ nhận access token' },
    { id: 'au', icon: 'server', x: 480, y: 390, t: 'Auth server', s: '/token/refresh' },
    { id: 'tb', icon: 'table', x: 790, y: 300, cw: 72, cols: ['token', 'ho', 'status'], rows: T.one, t: 'refresh_tokens' },
  ],

  links: [
    { id: 'L1', a: 'cl', b: 'api', k: 'req' },
    { id: 'L2', a: 'cl', b: 'au', k: 'req' },
    { id: 'L3', a: 'au', b: 'tb', k: 'data' },
  ],

  steps: [
    {
      name: 'Token sống 30 ngày',
      tag: 'Vấn đề',
      head: 'Ai cầm được refresh token là vào được suốt 30 ngày',
      say: 'Access token nên sống ngắn, khoảng mười lăm phút, để nếu lộ thì thiệt hại ít. Nhưng không ai muốn đăng nhập lại mỗi mười lăm phút, nên app giữ thêm một refresh token sống ba mươi ngày để xin access token mới. Vấn đề là refresh token đó cũng có thể bị lộ: qua log, qua một máy bị nhiễm mã độc, qua bản sao lưu điện thoại. Nếu nó dùng được mãi trong ba mươi ngày, kẻ trộm cũng được ba mươi ngày.',
      set: merge(show('th'), { th: { st: 'bad', b: 'dùng 30 ngày' }, cl: { st: 'ok', b: 'đăng nhập' }, tb: { st: 'warn', b: 'không bao giờ đổi' } }),
      go: [
        { a: 'cl', b: 'au', k: 'req', t: 'rt1', n: 1 },
        { a: 'th', b: 'au', k: 'req', t: 'rt1', n: 2, d: 400 },
      ],
    },
    {
      name: 'Vé gửi xe đổi mỗi lần',
      tag: 'Ví von',
      head: 'Mỗi lần lấy xe, bãi thu vé cũ và đưa vé mới',
      say: 'Hình dung bãi gửi xe tháng: mỗi lần bạn lấy xe ra, bảo vệ thu vé cũ và đưa vé mới. Nếu một hôm có người cầm tấm vé cũ tới, bảo vệ biết ngay có chuyện: vé đó đã bị thu rồi, chắc chắn có bản sao. Lúc đó bảo vệ khoá luôn cả xe, chờ chủ xe tới xác minh. Refresh token rotation đúng là như vậy.',
      set: merge(hide('th'), { cl: { st: undefined, b: undefined }, tb: { st: undefined, b: undefined } }),
    },
    {
      name: 'Hai loại token',
      tag: 'Cơ chế',
      head: 'Access token đi khắp API, refresh token chỉ tới một chỗ',
      say: 'Access token gửi kèm mọi request tới API, thường là JWT, API tự kiểm chữ ký mà không cần hỏi database. Refresh token thì khác: chỉ gửi tới đúng một endpoint của auth server, và auth server luôn tra database. Vì refresh token đi ít chỗ hơn nên khó lộ hơn, và vì nó được tra database nên ta có quyền thu hồi nó bất cứ lúc nào.',
      set: { cl: { st: 'info', b: 'access + refresh' }, api: { st: 'ok', b: 'kiểm chữ ký' }, au: { st: 'info', b: 'tra database' } },
      go: [
        { a: 'cl', b: 'api', k: 'req', t: 'access', n: 1 },
        { a: 'cl', b: 'au', k: 'req', t: 'refresh', n: 2, d: 500 },
        { a: 'au', b: 'tb', k: 'read', t: 'tra', d: 900 },
      ],
    },
    {
      name: 'Xoay vòng',
      tag: 'Cơ chế',
      head: 'Mỗi lần làm mới: cặp token mới, token cũ thành đã dùng',
      say: 'Với rotation, mỗi lần app gửi refresh token, auth server trả về một access token mới và một refresh token mới. Token cũ được đánh dấu đã dùng, không đổi được nữa. Tất cả các token sinh ra nối tiếp nhau từ một lần đăng nhập thuộc cùng một họ, ở đây là họ F7. Nhờ vậy, mỗi refresh token chỉ có giá trị một lần.',
      set: { cl: { st: 'ok', b: 'nhận rt2', s: 'access mới 15 phút' }, api: { st: undefined, b: undefined }, au: { st: 'ok', b: 'rt1 sang rt2' }, tb: { st: 'ok', rows: T.rot } },
      go: [
        { a: 'cl', b: 'au', k: 'req', t: 'rt1', n: 1 },
        { a: 'au', b: 'tb', k: 'data', t: 'rt1 used', d: 500 },
        { a: 'au', b: 'cl', k: 'res', t: 'access + rt2', n: 2, d: 900 },
      ],
    },
    {
      name: 'Phát hiện dùng lại',
      tag: 'Cơ chế',
      head: 'Token đã dùng xuất hiện lần nữa: thu hồi cả họ',
      say: 'Giờ kẻ trộm cầm bản sao rt1 tới. Auth server thấy rt1 đã được dùng rồi. Nó không biết ai là chủ thật, Lan hay kẻ trộm, nhưng biết chắc có hai người đang giữ cùng một token. Phản ứng đúng là thu hồi toàn bộ họ F7, kể cả rt2 mà Lan đang giữ. Lan phải đăng nhập lại một lần, còn kẻ trộm mất quyền truy cập ngay.',
      set: merge(show('th'), { th: { st: 'bad', b: 'bị chặn' }, cl: { st: 'warn', b: 'đăng nhập lại', s: 'rt2 đã bị thu hồi' }, au: { st: 'bad', b: 'rt1 dùng lại!' }, tb: { st: 'bad', b: 'thu hồi họ F7', rows: T.dead } }),
      go: [
        { a: 'th', b: 'au', k: 'err', t: 'rt1 (cũ)', n: 1 },
        { a: 'au', b: 'tb', k: 'err', t: 'revoke F7', n: 2, d: 600 },
      ],
    },
    {
      name: 'Hai tab cùng làm mới',
      tag: 'Lỗi hay gặp',
      head: 'Người dùng thật bị coi là kẻ trộm',
      say: 'Lỗi hay gặp nhất khi bật rotation: Lan mở hai tab, access token hết hạn cùng lúc, cả hai tab cùng gửi rt2. Tab một đổi thành công, nhận rt3. Tab hai tới sau vài mili giây với rt2, lúc này đã là token đã dùng. Auth server tưởng có trộm, thu hồi cả họ, Lan bị đăng xuất giữa chừng. Mạng chập chờn trên điện thoại cũng gây đúng chuyện này: request đi tới nơi nhưng phản hồi bị mất.',
      set: merge(hide('th'), { cl: { st: 'bad', b: 'bị đăng xuất', s: 'tab 1 và tab 2' }, au: { st: 'warn', b: 'tưởng có trộm' }, tb: { st: 'warn', b: undefined, rows: T.reuse } }),
      go: [
        { a: 'cl', b: 'au', k: 'req', t: 'tab 1: rt2', n: 1 },
        { a: 'cl', b: 'au', k: 'err', t: 'tab 2: rt2', n: 2, d: 150 },
      ],
    },
    {
      name: 'Khoảng ân hạn',
      tag: 'Cách sửa',
      head: 'Phía client gom một lần làm mới; phía server cho vài giây ân hạn',
      say: 'Sửa ở cả hai đầu. Phía client: chỉ cho một lần làm mới chạy tại một thời điểm, các request khác chờ kết quả của lần đó; trên web có thể dùng khoá giữa các tab. Phía server: trong vài giây sau khi đổi, nếu token vừa dùng được gửi lại từ cùng thiết bị, trả lại đúng cặp token vừa cấp thay vì báo trộm. Khoảng ân hạn phải ngắn, vài giây chứ không phải vài phút.',
      set: { cl: { st: 'ok', b: 'một lần làm mới', s: 'tab 2 chờ tab 1' }, au: { st: 'ok', b: 'ân hạn 5 giây' }, tb: { st: 'ok', b: undefined, rows: T.rot } },
      go: [
        { a: 'cl', b: 'au', k: 'req', t: 'rt2', n: 1 },
        { a: 'au', b: 'cl', k: 'res', t: 'rt3 cho cả 2 tab', n: 2, d: 700 },
      ],
    },
    {
      name: 'Đổi không nguyên tử',
      tag: 'Lỗi hay gặp',
      head: 'Hai request đổi cùng lúc, sinh ra hai nhánh token',
      say: 'Một lỗi khó thấy hơn nằm trong code đổi token: đọc token, thấy active, tạo token mới, rồi mới đánh dấu token cũ đã dùng. Hai request song song cùng đọc thấy active, cùng tạo token mới. Họ F7 giờ có hai nhánh còn sống, và phát hiện dùng lại mất tác dụng. Cách sửa giống bài đặt vé: UPDATE có điều kiện trạng thái đang active, chỉ ai sửa được một dòng mới được cấp token mới.',
      set: { cl: { st: undefined, b: undefined, s: 'access còn 15 phút' }, au: { st: 'bad', b: 'đọc rồi ghi' }, tb: { st: 'bad', b: 'hai nhánh sống', rows: T.race } },
      go: [
        { a: 'au', b: 'tb', k: 'req', t: 'SELECT active', n: 1 },
        { a: 'au', b: 'tb', k: 'err', t: 'SELECT active', n: 2, d: 150 },
      ],
    },
    {
      name: 'Lưu dạng băm',
      tag: 'Cách sửa',
      head: 'Database chỉ giữ giá trị băm của refresh token',
      say: 'Refresh token là một chuỗi ngẫu nhiên đủ dài, không cần là JWT. Database chỉ lưu giá trị băm SHA 256 của nó, giống cách lưu mật khẩu nhưng không cần thuật toán chậm vì chuỗi đã đủ ngẫu nhiên. Nếu bản sao lưu database bị lộ, kẻ lấy được cũng không dùng được token nào. Mỗi dòng nên kèm họ token, người dùng, thiết bị, thời hạn và token cha.',
      set: { au: { st: 'ok', b: 'so khớp hash' }, tb: { st: 'ok', b: 'chỉ lưu hash', rows: T.hash } },
    },
    {
      name: 'Đăng xuất và đổi mật khẩu',
      tag: 'Cơ chế',
      head: 'Thu hồi refresh token ngay; access token sống nốt vài phút',
      say: 'Khi người dùng đăng xuất, đổi mật khẩu, hoặc quản trị viên khoá tài khoản, thu hồi cả họ refresh token. Nhưng access token đã cấp vẫn dùng được tới khi hết hạn, vì API không tra database. Đó là lý do access token phải ngắn. Nếu cần chặn ngay, thêm danh sách đen theo mã token, chỉ cần giữ trong Redis tới đúng lúc token đó hết hạn.',
      set: { cl: { st: 'warn', b: 'đổi mật khẩu' }, api: { st: 'warn', b: 'access còn 9 phút' }, au: { st: 'ok', b: 'thu hồi họ' }, tb: { st: 'ok', b: undefined, rows: T.dead } },
      go: [
        { a: 'cl', b: 'au', k: 'req', t: 'logout', n: 1 },
        { a: 'cl', b: 'api', k: 'req', t: 'access cũ', n: 2, d: 600 },
      ],
    },
    {
      name: 'Phát hiện',
      tag: 'Cách phát hiện',
      head: 'Đếm số lần dùng lại, số lần đăng xuất ngoài ý muốn',
      say: 'Theo dõi ba con số. Số lần phát hiện dùng lại mỗi ngày: tăng đột ngột có thể là bị tấn công, cũng có thể là bug hai tab. Số phiên bị thu hồi mà người dùng đăng nhập lại ngay trong một phút: cao nghĩa là đang đăng xuất nhầm người thật. Và tần suất làm mới của mỗi người dùng: một tài khoản làm mới hàng trăm lần một giờ là bất thường.',
      set: { cl: { st: 'info', b: 'đăng nhập lại < 1 phút' }, api: { st: undefined, b: undefined }, au: { st: 'info', b: 'reuse mỗi ngày' }, tb: { st: 'info', b: 'làm mới / giờ', rows: T.rot } },
    },
    {
      name: 'Tóm lại',
      tag: 'Tóm lại',
      head: 'Ngắn, dùng một lần, có họ, có ân hạn',
      say: 'Tóm lại. Access token ngắn, kiểm bằng chữ ký. Refresh token dài nhưng chỉ dùng được một lần, mỗi lần làm mới sinh cặp mới. Token đã dùng mà xuất hiện lại thì thu hồi cả họ. Đổi token bằng một câu ghi có điều kiện, lưu dạng băm, và đừng quên gom các lần làm mới trên client cùng một khoảng ân hạn ngắn, để không đăng xuất nhầm người dùng thật.',
      set: { cl: { st: 'ok', b: undefined }, au: { st: 'ok', b: undefined }, tb: { st: 'ok', b: undefined, rows: T.hash } },
    },
  ],

  keys: [
    'Access token ngắn (khoảng 15 phút), API kiểm bằng chữ ký; refresh token dài, chỉ gửi tới auth server và luôn được tra database.',
    'Rotation: mỗi lần làm mới cấp cặp mới, token cũ thành đã dùng; các token cùng một lần đăng nhập thuộc một họ.',
    'Token đã dùng xuất hiện lại thì thu hồi cả họ, vì chắc chắn có hai người giữ cùng một token.',
    'Gom làm mới về một lần trên client và cho vài giây ân hạn trên server để không đăng xuất nhầm người dùng.',
    'Đổi token bằng UPDATE có điều kiện; chỉ lưu giá trị băm của refresh token.',
  ],
  code: `-- Đổi refresh token: chỉ một request thắng
UPDATE refresh_tokens
SET status = 'used', used_at = now()
WHERE token_hash = :hash AND status = 'active' AND expires_at > now()
RETURNING family_id, user_id, device_id;
-- 0 dòng: token đã dùng, hết hạn, hoặc không tồn tại

-- Token đã dùng xuất hiện lại, ngoài khoảng ân hạn: thu hồi cả họ
UPDATE refresh_tokens SET status = 'revoked'
WHERE family_id = :family AND status <> 'revoked';

// Client: chỉ một lần làm mới tại một thời điểm
let pending = null;
function refreshOnce() {
  pending ??= fetch('/token/refresh', { method: 'POST', credentials: 'include' })
    .finally(() => { pending = null; });
  return pending;
}`,
  quiz: [
    {
      q: 'Vì sao access token nên sống ngắn?',
      a: ['Vì token ngắn giúp API kiểm tra chữ ký nhanh hơn nhiều lần', 'Vì API không tra database nên khó thu hồi giữa chừng', 'Vì trình duyệt tự xoá token sau 15 phút không dùng'],
      k: 1,
      why: 'Lộ access token thì thiệt hại giới hạn trong vài phút còn lại.',
    },
    {
      q: 'Refresh token rotation nghĩa là gì?',
      a: ['Mỗi lần làm mới cấp refresh token mới, token cũ hết giá trị', 'Đổi khoá dùng để ký JWT của server theo lịch cố định mỗi tháng một lần', 'Gửi refresh token luân phiên qua nhiều API khác nhau'],
      k: 0,
      why: 'Mỗi refresh token chỉ dùng được một lần.',
    },
    {
      q: 'Auth server nhận một refresh token đã bị đánh dấu "đã dùng". Phản ứng đúng?',
      a: ['Bỏ qua và cấp cặp token mới như bình thường', 'Chỉ từ chối request đó, các token khác giữ nguyên', 'Thu hồi toàn bộ họ token đó'],
      k: 2,
      why: 'Không biết ai là chủ thật, nhưng chắc chắn token đã bị sao chép.',
    },
    {
      q: 'Lan mở hai tab, cả hai cùng làm mới bằng một refresh token và Lan bị đăng xuất. Vì sao?',
      a: ['Tab thứ hai gửi token đã dùng nên bị coi là dùng lại', 'Trình duyệt tự chặn cookie khi người dùng mở từ hai tab trở lên', 'Access token của tab đầu đã bị server thu hồi trước'],
      k: 0,
      why: 'Một lần làm mới hợp lệ, lần thứ hai trông giống kẻ trộm.',
    },
    {
      q: 'Cách nào giảm đăng xuất nhầm khi nhiều tab cùng làm mới?',
      a: ['Tăng thời hạn của access token lên vài ngày để ít phải làm mới hơn', 'Tắt luôn tính năng phát hiện dùng lại trên server', 'Gom một lần làm mới trên client, ân hạn vài giây trên server'],
      k: 2,
      why: 'Sửa ở cả hai đầu mà vẫn giữ được phát hiện dùng lại.',
    },
    {
      q: 'Code đổi token đọc trạng thái active rồi mới đánh dấu used. Rủi ro gì?',
      a: ['Database bị khoá toàn bộ bảng refresh_tokens trong suốt lúc đổi token', 'Hai request song song cùng đổi được, họ token có hai nhánh sống', 'Token mới sinh ra trùng giá trị với token cũ'],
      k: 1,
      why: 'Giống lost update; sửa bằng UPDATE có điều kiện status = active.',
    },
    {
      q: 'Vì sao chỉ lưu giá trị băm của refresh token trong database?',
      a: ['Để lộ bản sao database cũng không dùng được token', 'Để câu truy vấn tìm token chạy nhanh hơn nhờ index', 'Để token ngắn hơn và tiết kiệm dung lượng lưu trữ'],
      k: 0,
      why: 'Giống lưu mật khẩu: kẻ đọc được bảng không có chuỗi gốc.',
    },
    {
      q: 'Lưu băm refresh token có cần thuật toán chậm như bcrypt không?',
      a: ['Có, vì mọi chuỗi bí mật đều phải băm bằng bcrypt', 'Có, vì SHA 256 đã bị phá và không còn an toàn', 'Không, chuỗi ngẫu nhiên đủ dài nên SHA 256 là đủ'],
      k: 2,
      why: 'Thuật toán chậm chống đoán mật khẩu yếu; token ngẫu nhiên không đoán được.',
    },
    {
      q: 'Người dùng đổi mật khẩu. Access token đã cấp trước đó thì sao?',
      a: ['Tự mất hiệu lực ngay lập tức vì chữ ký của token đã thay đổi theo mật khẩu', 'Vẫn dùng được tới khi hết hạn, trừ khi có danh sách đen', 'Bị trình duyệt xoá ngay khi trang tải lại'],
      k: 1,
      why: 'API chỉ kiểm chữ ký; muốn chặn ngay thì cần denylist theo mã token.',
    },
    {
      q: 'Refresh token nên được gửi tới đâu?',
      a: ['Chỉ tới endpoint làm mới của auth server', 'Kèm mọi request tới API như access token', 'Tới cả API và auth server để tiện kiểm tra'],
      k: 0,
      why: 'Đi ít chỗ thì ít cơ hội lộ qua log hay proxy.',
    },
    {
      q: 'Chỉ số nào gợi ý hệ thống đang đăng xuất nhầm người dùng thật?',
      a: ['Số lượng access token được cấp ra mỗi giờ tăng dần đều theo thời gian', 'Số người dùng đăng ký tài khoản mới mỗi ngày giảm', 'Nhiều phiên bị thu hồi rồi đăng nhập lại trong một phút'],
      k: 2,
      why: 'Kẻ trộm hiếm khi đăng nhập lại bằng mật khẩu ngay sau đó.',
    },
    {
      q: 'Vì sao các token nối tiếp từ một lần đăng nhập được gom vào một họ?',
      a: ['Để mỗi người dùng chỉ đăng nhập được trên đúng một thiết bị tại một thời điểm', 'Để thu hồi được mọi token của phiên khi phát hiện dùng lại', 'Để rút ngắn độ dài của từng refresh token'],
      k: 1,
      why: 'Thu hồi theo họ chặn luôn token mới nhất đang nằm trong tay kẻ trộm.',
    },
  ],

  practice: {
    why: 'App di động, SPA và mọi hệ có đăng nhập lâu dài đều cần refresh token. Làm sai thì hoặc token bị lộ dùng được hàng tháng, hoặc người dùng thật bị đăng xuất liên tục và gọi tổng đài.',
    scene: 'App đặt lịch spa có bản web và bản điện thoại. Người dùng than bị đăng xuất vài lần mỗi tuần, chủ yếu khi mở app lúc mạng yếu. Đội bảo mật lại yêu cầu token bị lộ phải bị chặn trong vài phút.',
    how: [
      'Access token 10 phút; refresh token 30 ngày, ngẫu nhiên 32 byte, chỉ lưu SHA 256 kèm family_id, device_id, parent_id.',
      'Đổi token bằng UPDATE có điều kiện status = active; dùng lại ngoài 10 giây ân hạn thì thu hồi cả họ.',
      'Client gom làm mới về một promise duy nhất; trên web dùng khoá giữa các tab.',
      'Dashboard: số lần dùng lại, số phiên thu hồi rồi đăng nhập lại trong một phút, tần suất làm mới mỗi người dùng.',
    ],
    code: `@Transactional
public TokenPair refresh(String raw, String deviceId) {
  String hash = sha256(raw);
  Optional<Row> used = repo.markUsed(hash);            // UPDATE ... WHERE status = 'active' RETURNING ...
  if (used.isPresent()) return issueNext(used.get());  // cặp mới, parent = token cũ

  Row old = repo.findByHash(hash).orElseThrow(Unauthorized::new);
  if (old.status() == USED && old.deviceId().equals(deviceId)
      && old.usedAt().isAfter(now().minusSeconds(10))) {
    return repo.childOf(old.id());                     // ân hạn: trả lại cặp vừa cấp
  }
  repo.revokeFamily(old.familyId());                   // dùng lại thật sự
  alerts.reuseDetected(old.userId());
  throw new Unauthorized();
}`,
    mistakes: [
      'Refresh token không bao giờ đổi, sống 30 ngày và dùng được vô hạn lần.',
      'Bật phát hiện dùng lại mà không gom làm mới trên client, khiến người dùng bị đăng xuất khi mở nhiều tab.',
      'Lưu refresh token dạng thô trong database, hoặc ghi nó vào log request.',
    ],
  },
};
