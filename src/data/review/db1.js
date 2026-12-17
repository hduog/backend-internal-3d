// Câu ôn tập thêm cho mỗi bài (ghép sau 3 câu kiểm tra nhanh, đủ 12 câu).
// Mỗi câu: q câu hỏi, a ba lựa chọn, k vị trí đáp án đúng, why giải thích ngắn.
export const reviewDb1 = {
  'chon-kieu-id': [
    {
      q: 'Bảng đơn hàng dùng BIGINT tự tăng. Mỗi INSERT mới rơi vào trang nào của clustered index?',
      a: ['Một trang ngẫu nhiên tuỳ giá trị băm của ID', 'Trang lá cuối cùng bên phải', 'Trang gốc, rồi mới đẩy dần xuống lá'],
      k: 1,
      why: 'ID mới luôn lớn nhất nên đi về trang cuối, trang đó nằm sẵn trong RAM nên ghi rất rẻ.',
    },
    {
      q: 'Sau rất nhiều page split do UUIDv4, cùng số dòng nhưng bảng tốn chỗ ra sao?',
      a: ['Gần gấp đôi, vì các trang chỉ đầy khoảng một nửa', 'Như cũ, page split không ảnh hưởng dung lượng', 'Nhỏ hơn, vì InnoDB tự nén các trang bị tách đôi'],
      k: 0,
      why: 'Mỗi lần tách, hai trang chỉ còn đầy khoảng 50 phần trăm, nên tổng số trang tăng gần gấp đôi.',
    },
    {
      q: 'Bảng dùng UUIDv4 lúc nhỏ ghi rất nhanh, vài tháng sau mới chậm dần. Điều gì đã thay đổi?',
      a: ['Lưu lượng ghi mỗi giây tăng lên nên ổ đĩa không theo kịp', 'Index UUID bị khoá nhiều hơn khi có thêm người cùng ghi', 'Bảng lớn hơn buffer pool, trang cần ghi thường phải đọc từ đĩa'],
      k: 2,
      why: 'Khi mọi trang còn trong RAM, ghi rải vẫn rẻ. Bảng vượt RAM thì ghi vào trang ngẫu nhiên kéo theo đọc đĩa.',
    },
    {
      q: 'Bảng có khoá chính UUID 16 byte và ba index phụ. Vì sao đổi sang BIGINT làm cả ba index nhỏ đi?',
      a: ['Vì index phụ trong InnoDB lưu kèm khoá chính ở mỗi mục', 'Vì BIGINT được InnoDB nén tốt hơn trong mọi index', 'Vì index phụ chỉ lưu 8 byte đầu của mỗi giá trị cột'],
      k: 0,
      why: 'Mỗi mục index phụ chứa giá trị cột cộng khoá chính để trỏ về dòng, nên khoá to thì mọi index đều to.',
    },
    {
      q: 'Trong ID Snowflake, vì sao phần thời gian được đặt ở các bit đầu?',
      a: ['Để ID khó đoán hơn với người ngoài nhìn vào URL', 'Để ID tăng dần theo thời gian, ghi dồn về trang cuối', 'Để đọc ID là biết ngay nó được sinh ở máy nào'],
      k: 1,
      why: 'So sánh số nguyên xét bit cao trước, nên thời gian đứng đầu làm ID sau lớn hơn ID trước.',
    },
    {
      q: 'Máy sinh Snowflake vừa đồng bộ giờ và đồng hồ lùi 2 giây. Cách xử lý đúng là gì?',
      a: ['Cứ sinh tiếp, nếu trùng thì database sẽ báo lỗi khoá chính', 'Đổi sang một mã máy ngẫu nhiên khác để khỏi đụng ID cũ', 'Chờ tới khi đồng hồ vượt qua mốc thời gian cũ rồi mới sinh tiếp'],
      k: 2,
      why: 'Sinh tiếp khi giờ lùi sẽ lặp lại các mốc đã dùng và có thể ra ID trùng, nên phải chờ.',
    },
    {
      q: 'Hệ thống chỉ có một database MySQL, mọi ID đều sinh tại đó. Chọn kiểu ID nào?',
      a: ['BIGINT tự tăng', 'UUIDv4', 'Snowflake có cấp mã máy'],
      k: 0,
      why: 'Một nơi sinh ID thì BIGINT tự tăng nhỏ nhất, tăng dần, không cần hạ tầng gì thêm.',
    },
    {
      q: 'Dấu hiệu nào cho thấy kiểu ID đang làm chậm việc ghi?',
      a: ['CPU database tăng vọt đúng giờ cao điểm mỗi ngày', 'INSERT chậm dần theo cỡ bảng dù lưu lượng không đổi', 'Số kết nối tới database tăng dần theo số người dùng'],
      k: 1,
      why: 'Chậm theo kích thước bảng, cộng với đọc đĩa nhiều và page split tăng, là dấu vết của ghi ngẫu nhiên.',
    },
    {
      q: 'UUIDv7 so với UUIDv4 khác ở điểm nào quan trọng nhất cho database?',
      a: ['UUIDv7 chỉ dài 8 byte nên index nhỏ đi một nửa', 'UUIDv7 cần một máy chủ trung tâm cấp phát', 'UUIDv7 đặt thời gian ở đầu nên gần như tăng dần'],
      k: 2,
      why: 'Vẫn 16 byte và máy nào cũng tự sinh được, nhưng gần tăng dần nên ghi dồn về trang cuối.',
    },
  ],
  'btree-clustered': [
    {
      q: 'Bảng 100 triệu dòng, B-tree cao 4 tầng. Tìm một dòng theo khoá chính cần đọc khoảng bao nhiêu trang?',
      a: ['Khoảng 4 trang', 'Khoảng 100 nghìn trang', 'Vài nghìn trang, tuỳ vị trí dòng'],
      k: 0,
      why: 'Mỗi tầng đọc một trang, và gốc với nút trong thường đã nằm sẵn trong RAM.',
    },
    {
      q: 'Vì sao B-tree của bảng trăm triệu dòng vẫn chỉ cao 3 đến 4 tầng?',
      a: ['Database chỉ đánh index cho phần dữ liệu hay được đọc', 'Mỗi nút chứa hàng trăm khoá, nên mỗi tầng chia nhỏ rất mạnh', 'InnoDB cân bằng lại và nén cây mỗi đêm cho thấp đi'],
      k: 1,
      why: 'Độ rẽ nhánh lớn nên số tầng tăng rất chậm theo số dòng, giống từ điển dày vẫn tra vài bước là tới.',
    },
    {
      q: 'Đọc một trang có sẵn trong buffer pool so với phải đọc từ đĩa thì sao?',
      a: ['Gần như nhau trên SSD', 'Đọc đĩa nhanh hơn vì không qua bộ nhớ', 'Trong RAM nhanh hơn cả trăm lần'],
      k: 2,
      why: 'Trong RAM mất micro giây; đọc 16 KB từ đĩa chậm hơn hàng trăm lần, kể cả SSD.',
    },
    {
      q: 'Khi page split xảy ra ở một trang lá, database phải ghi mấy trang?',
      a: ['Một trang: chỉ trang bị đầy được ghi lại', 'Ba trang: cũ, mới và nút cha phía trên', 'Mọi trang lá nằm sau trang bị tách ra'],
      k: 1,
      why: 'Nửa sau dời sang trang mới, và nút cha phải thêm mục trỏ tới trang mới.',
    },
    {
      q: 'Bảng có index unique trên email. Change buffer có giúp INSERT vào index này không?',
      a: ['Không, vì phải đọc trang index để kiểm trùng', 'Có, như mọi index phụ khác trong bảng', 'Có, nhưng chỉ khi trang đó chưa có trong RAM'],
      k: 0,
      why: 'Muốn biết email đã tồn tại chưa thì phải đọc trang thật, nên không hoãn ghi được.',
    },
    {
      q: 'Tỷ lệ Innodb_buffer_pool_reads chia cho read_requests đang cao. Điều đó nghĩa là gì?',
      a: ['Database đang ghi quá nhiều xuống đĩa', 'Index bị hỏng, cần dựng lại', 'Nhiều lần đọc trượt RAM, phải đọc từ đĩa'],
      k: 2,
      why: 'reads là số lần phải ra đĩa; con số này nên rất nhỏ so với tổng yêu cầu đọc.',
    },
    {
      q: 'Bảng phân mảnh nặng, cột data_free lớn. Khi nào nên chạy OPTIMIZE TABLE?',
      a: ['Ngay lúc cao điểm, vì đó là lúc phân mảnh gây chậm nhất', 'Ngoài giờ cao điểm, vì nó đọc ghi lại toàn bộ bảng', 'Không bao giờ, vì InnoDB tự gom chỗ trống khi ghi'],
      k: 1,
      why: 'Dựng lại bảng tốn I/O lớn; làm ngoài giờ cao điểm để không ảnh hưởng người dùng.',
    },
    {
      q: 'Máy chỉ chạy MySQL, RAM 64 GB. Buffer pool nên đặt khoảng bao nhiêu?',
      a: ['Khoảng 45 đến 50 GB', 'Khoảng 4 GB cho an toàn', 'Đúng 64 GB, càng nhiều càng tốt'],
      k: 0,
      why: 'Thường là 70 đến 80 phần trăm RAM, chừa phần còn lại cho hệ điều hành và kết nối.',
    },
    {
      q: 'Vì sao ghi với khoá tăng dần rẻ hơn hẳn ghi với khoá ngẫu nhiên?',
      a: ['Vì khoá tăng dần nhỏ hơn nên mỗi trang chứa nhiều hơn', 'Vì database bỏ qua bước kiểm tra trùng khoá', 'Vì mọi dòng mới vào cùng một trang cuối luôn nằm trong RAM'],
      k: 2,
      why: 'Một trang nóng duy nhất được ghi trong RAM, luồng nền đẩy xuống đĩa theo lô.',
    },
  ],
  'heap-vacuum': [
    {
      q: 'CTID (3,7) của một dòng trong PostgreSQL nghĩa là gì?',
      a: ['Khoá chính bằng 37 trong bảng', 'Trang số 3, ô thứ 7 trong heap', 'Phiên bản thứ 7 của dòng số 3'],
      k: 1,
      why: 'CTID là địa chỉ vật lý: số trang và vị trí trong trang.',
    },
    {
      q: 'Sau UPDATE thường, vì sao mọi index của bảng phải thêm mục mới?',
      a: ['Vì bản mới có CTID mới, index phải trỏ tới nó', 'Vì index PostgreSQL lưu cả nội dung dòng', 'Vì PostgreSQL dựng lại index sau mỗi lệnh ghi'],
      k: 0,
      why: 'Index trỏ theo CTID, nên dòng dời chỗ thì cần mục mới, trừ khi là HOT update.',
    },
    {
      q: 'Bảng có 5 index. Một lệnh UPDATE không phải HOT gây ra khoảng bao nhiêu lần ghi?',
      a: ['Một lần: chỉ ghi bản dòng mới', 'Hai lần: bản dòng mới và index khoá chính', 'Sáu lần: một bản dòng mới và năm mục index'],
      k: 2,
      why: 'Ghi bản mới vào heap, rồi mỗi index thêm một mục trỏ tới CTID mới.',
    },
    {
      q: 'HOT update chỉ xảy ra khi nào?',
      a: ['Bản mới nằm cùng trang và không đổi cột nào có index', 'Bảng không có khoá chính và không có index nào', 'Lệnh UPDATE có WHERE theo khoá chính của bảng'],
      k: 0,
      why: 'Khi đó index vẫn trỏ được qua chuỗi trong trang, không cần thêm mục index nào.',
    },
    {
      q: 'Đặt fillfactor = 90 cho bảng cập nhật nhiều nhằm mục đích gì?',
      a: ['Nén dữ liệu để mỗi trang chứa thêm 10 phần trăm', 'Chừa chỗ trong mỗi trang để bản mới được HOT update', 'Giới hạn bảng chỉ dùng 90 phần trăm dung lượng đĩa'],
      k: 1,
      why: 'Còn chỗ trống trong trang thì bản mới nằm cùng trang, tránh phải ghi thêm vào index.',
    },
    {
      q: 'Chạy VACUUM xong, dung lượng file bảng trên đĩa thường thế nào?',
      a: ['Giảm về đúng phần dữ liệu còn sống trong bảng', 'Tăng lên vì VACUUM ghi thêm bản sao của bảng', 'Gần như giữ nguyên, chỗ trống để dành cho dòng mới'],
      k: 2,
      why: 'VACUUM đánh dấu chỗ trống để tái dùng; muốn trả lại đĩa phải VACUUM FULL hoặc pg_repack.',
    },
    {
      q: 'Bảng production đã phình gấp 3, cần thu nhỏ mà không khoá bảng lâu. Chọn cách nào?',
      a: ['VACUUM FULL giữa ngày', 'pg_repack', 'Xoá rồi tạo lại bảng'],
      k: 1,
      why: 'VACUUM FULL khoá cả bảng suốt lúc chạy; pg_repack dựng lại bảng mà chỉ khoá rất ngắn.',
    },
    {
      q: 'pg_stat_activity có một kết nối ở trạng thái idle in transaction từ 4 tiếng trước. Nên làm gì về lâu dài?',
      a: ['Đặt idle_in_transaction_session_timeout', 'Tăng số worker autovacuum cho dọn kịp', 'Tăng RAM để chứa thêm các bản dòng cũ'],
      k: 0,
      why: 'Giao dịch mở lâu chặn dọn dẹp trên mọi bảng; thêm worker cũng làm không công.',
    },
    {
      q: 'Bảng cập nhật liên tục, autovacuum chạy quá thưa. Chỉnh tham số nào để dọn sớm hơn cho riêng bảng đó?',
      a: ['Tăng shared_buffers của cả cụm database', 'Tăng fillfactor của bảng lên đúng 100', 'Giảm autovacuum_vacuum_scale_factor của bảng'],
      k: 2,
      why: 'Scale factor nhỏ hơn thì chỉ cần ít dòng chết hơn là autovacuum đã chạy.',
    },
  ],
};
