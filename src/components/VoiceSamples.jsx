// Trang nghe thử giọng đọc: #/giong-mau
const SAMPLES = [
  { file: 'thien-minh', name: 'Thiện Minh', note: 'Giọng Bắc, kiểu kể chuyện' },
  { file: 'hai-dang', name: 'Hải Đăng', note: 'Giọng Bắc, kiểu nói tự nhiên' },
  { file: 'minh-duc', name: 'Minh Đức', note: 'Giọng Bắc, kiểu đọc tin tức' },
];

export default function VoiceSamples() {
  return (
    <div className="home">
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>Nghe thử giọng đọc</h1>
      <p style={{ color: 'var(--muted)', marginBottom: 18, maxWidth: 640 }}>
        Ba giọng nam tiếng Việt, tạo bằng VieNeu-TTS (mã nguồn mở, miễn phí). Cả ba đọc cùng đoạn mở đầu bài Kafka producer.
      </p>
      <div style={{ display: 'grid', gap: 14, maxWidth: 640 }}>
        {SAMPLES.map((s, i) => (
          <div key={s.file} className="card">
            <h2>
              {i + 1}. {s.name}
            </h2>
            <p style={{ color: 'var(--muted)', marginBottom: 10 }}>{s.note}</p>
            <audio controls preload="metadata" style={{ width: '100%' }} src={import.meta.env.BASE_URL + 'audio/samples/' + s.file + '.mp3'} />
          </div>
        ))}
      </div>
    </div>
  );
}
