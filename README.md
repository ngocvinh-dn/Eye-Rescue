# Eye Rescue

> Ứng dụng desktop Windows chạy ngầm ở System Tray nhắc nghỉ mắt định kỳ 20-20-20, bật khung thông báo gọn bo góc ở góc phải kèm **nhạc báo nghỉ tự chọn (cắt 30s)** và **con mắt khổng lồ** hướng dẫn **6 bài tập mắt theo quỹ đạo** mượt 60fps. **100% offline, không đăng nhập, hoàn toàn miễn phí.**

---

## Tải về cho Windows (v1.1.3)

| Phiên bản | Dung lượng | Khuyên dùng khi | Tải trực tiếp |
| --- | --- | --- | --- |
| **Bản cài đặt (Windows Setup)** | ~123 MB | Muốn cài cố định, có Shortcut Desktop/Start Menu & gỡ cài đặt 1 chạm | [**Tải Eye-Rescue-1.1.3-setup.exe**](https://github.com/ngocvinh-dn/Eye-Rescue/releases/download/v1.1.3/Eye-Rescue-1.1.3-setup.exe) |
| **Bản chạy ngay (Portable)** | ~111 MB | Muốn tải về mở chạy liền, không cần cài đặt | [**Tải Eye-Rescue-1.1.3-portable.exe**](https://github.com/ngocvinh-dn/Eye-Rescue/releases/download/v1.1.3/Eye-Rescue-1.1.3-portable.exe) |

Xem toàn bộ các phiên bản tại trang [**Releases**](https://github.com/ngocvinh-dn/Eye-Rescue/releases).

### Lưu ý khi mở lần đầu trên Windows 10 / 11
Vì ứng dụng cá nhân chưa mua chứng chỉ ký số trả phí (EV Code Signing), lần đầu chạy Windows SmartScreen có thể hiện màn hình xanh **“Windows protected your PC”**:
1. Bấm **`More info` (Thông tin thêm)**.
2. Bấm **`Run anyway` (Vẫn chạy)**.

---

## Tính năng nổi bật (v1.1.3)

- **Khung thông báo góc dưới phải gọn nhẹ, kéo thả & cài đặt nhanh tại chỗ:**
  - Hết giờ làm việc, một khung thông báo bo góc tinh gọn *(không cướp con trỏ gõ phím, hiển thị cao hơn thanh taskbar, nền dịu đồng đều không viền xám và kéo thả vị trí tự do)* hiện lên với 1 trong 8 câu nhắc “bựa bựa” xoay vòng, nút **Cài đặt nhanh (⚙️)** góc trên trái (chỉnh ngay chu kỳ nghỉ, tốc độ tập, âm báo, ép nghỉ, 5 theme hoặc nhảy thẳng sang Dashboard), nút tắt nhạc nhanh và các nút **`Bắt đầu`**, **`Hoãn 5p`**, **`Bỏ qua`**.
  - Bấm **`Bắt đầu`** mới mở màn hình nghỉ mắt và đi thẳng vào **Bước 1 (Nhìn ra xa 20s)** → **Bước 2 (Tập các bài đã chọn)** → **Hoàn thành**.
  - Khi bật **Chế độ Ép nghỉ (Strict Mode)**: khung góc phải đếm ngược 10s rồi tự bung ép nghỉ *(thoát khẩn cấp bất cứ lúc nào: `Ctrl + Shift + Alt + E`)*.
- **Nhạc báo nghỉ tùy chỉnh & Trình cắt nhạc 30s (100% offline):**
  - Tải lên file `.mp3`, `.wav`, `.ogg`, `.m4a`, `.flac` → kéo chọn đúng **30 giây hay nhất trên dạng sóng (waveform)** → nghe thử → cắt & lưu gọn trong máy.
  - Chọn **1 bài** để phát cố định hoặc tick **nhiều bài** để hệ thống chọn **random** không lặp liền nhau. Nhạc tự dừng ngay khi bạn bấm `Bắt đầu` / `Hoãn` / `Bỏ qua` hoặc tối đa 30s.
- **Tập trọn bộ tất cả bài tập đã chọn + Trộn ngẫu nhiên + Âm báo chuyển bài/đổi chiều + Tốc độ `0.5x → 2x`:**
  - Chạy lần lượt **toàn bộ các bài đã tick** trong bộ 6 quỹ đạo (*Xoay tròn, Liếc ngang, Liếc dọc, Số 8 ngang ∞, Ziczac, Xoắn ốc*), có thêm ô checkbox **Tập ngẫu nhiên các bài đã chọn** (trộn thứ tự thay vì chạy mặc định) và mục **Tập đủ 6 bài** bất cứ lúc nào.
  - Có **âm thanh báo hiệu dịu nhẹ (offline)** khi chuyển sang bài tập mắt tiếp theo ở Bước 2 và mỗi khi bài tập **đổi chiều** (*Xoay tròn, Ziczac, Xoắn ốc*).
  - Chỉnh **tốc độ hoạt ảnh** (`0.5x | 0.75x | 1x | 1.5x | 2x`, mặc định **`1.5x`**) độc lập với thời gian bài tập — chỉnh được cả trong Settings, bảng Cài đặt nhanh lẫn đổi nhanh ngay trên màn hình tập mắt.
- **5 Bảng màu dịu mắt:** *Sage Mist*, *Midnight Pine*, *Warm Apricot* (lọc ánh sáng xanh), *Twilight Lavender*, và *Nordic Ocean* — đồng bộ toàn bộ giao diện, khung góc phải, màu mống mắt và đường quỹ đạo.
- **Chấm hướng dẫn biến hóa thành icon Facebook (`run.vn`):**
  - Đổi chấm sáng trên đường quỹ đạo thành 23 icon kiểu Facebook có sẵn hoặc dán trực tiếp bất kỳ 1 icon nào copy từ `run.vn` ngay ngoài Dashboard UI (giữ kích thước gọn gàng tương đương chấm mặc định).
- **Chạy ngầm thông minh & Gỡ cài đặt gọn sạch:**
  - System Tray, tự tạm dừng & reset khi rời máy (`>5 phút`/khóa màn hình), tự hoãn khi chơi game/xem phim toàn màn hình, tự khởi động cùng Windows.
  - Có nút **Gỡ cài đặt Eye Rescue** (xác nhận 2 bước) ngay trong app — tự tắt khởi động cùng Windows, dọn sạch cấu hình + nhạc đã cắt và mở trình gỡ cài đặt chuẩn Windows.

---

## Phím tắt & Mẹo nhanh
| Thao tác | Cách dùng |
| --- | --- |
| Thoát khẩn cấp khi bật Strict Mode | `Ctrl + Shift + Alt + E` |
| Bỏ qua phiên nghỉ (chế độ Linh hoạt) | Nhấn giữ chuột hoặc giữ phím `Space` trong **2 giây** vào nút `Giữ 2s để bỏ qua` |
| Đổi nhanh tốc độ hoạt ảnh lúc đang tập | Bấm vào nút pill tốc độ (`1x`) ngay dưới đồng hồ bài tập |
| Mở nhanh từ System Tray | Nhấp đúp icon con mắt (hoặc chuột phải mở menu nhanh) |
| Gỡ cài đặt hoàn toàn | Tab **Nhạc, Theme & Hệ thống** → **Gỡ cài đặt**, hoặc *Windows Settings → Apps → Eye Rescue* |

---

## Phát triển & Tự build từ mã nguồn

Yêu cầu: **Node.js 22+ / 24+** trên Windows 10/11.

```bash
git clone https://github.com/ngocvinh-dn/Eye-Rescue.git
cd Eye-Rescue
npm install

npm run dev        # Chạy dev mode có HMR
npm run typecheck  # Kiểm tra TypeScript (main + renderer)
npm run lint       # Kiểm tra ESLint
npm test           # Chạy Unit Test (Vitest)
npm run build      # Build bundle production
npm run test:e2e   # Chạy Playwright E2E trên app Electron thật
npm run dist:win   # Đóng gói setup.exe & portable.exe vào thư mục dist/
```
