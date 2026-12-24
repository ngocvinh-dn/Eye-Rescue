# Eye Rescue

> Ứng dụng desktop Windows chạy ngầm ở System Tray nhắc nghỉ mắt định kỳ 20-20-20, đếm ngược **20 giây nhìn ra xa** và bật **con mắt khổng lồ** hướng dẫn **6 bài tập mắt theo quỹ đạo** mượt 60fps. **100% offline, không đăng nhập, hoàn toàn miễn phí.**

---

## Tải về cho Windows (v1.0.0)

| Phiên bản | Dung lượng | Khuyên dùng khi | Tải trực tiếp |
| --- | --- | --- | --- |
| **Bản cài đặt (Windows Setup)** | ~123 MB | Muốn cài cố định, có Shortcut Desktop/Start Menu & gỡ cài đặt 1 chạm | [**Tải Eye-Rescue-1.0.0-setup.exe**](https://github.com/ngocvinh-dn/Eye-Rescue/releases/download/v1.0.0/Eye-Rescue-1.0.0-setup.exe) |
| **Bản chạy ngay (Portable)** | ~111 MB | Muốn tải về mở chạy liền, không cần cài đặt | [**Tải Eye-Rescue-1.0.0-portable.exe**](https://github.com/ngocvinh-dn/Eye-Rescue/releases/download/v1.0.0/Eye-Rescue-1.0.0-portable.exe) |

Xem toàn bộ ghi chú phát hành tại trang [**Releases v1.0.0**](https://github.com/ngocvinh-dn/Eye-Rescue/releases/tag/v1.0.0).

### Lưu ý khi mở lần đầu trên Windows 10 / 11
Vì ứng dụng cá nhân chưa mua chứng chỉ ký số trả phí (EV Code Signing), lần đầu chạy Windows SmartScreen có thể hiện màn hình xanh **“Windows protected your PC”**:
1. Bấm **`More info` (Thông tin thêm)**.
2. Bấm **`Run anyway` (Vẫn chạy)**.

---

## Tính năng nổi bật

- **Chạy ngầm gọn nhẹ ở System Tray:** Bấm `X` đóng cửa sổ không tắt app — Eye Rescue thu nhỏ xuống khay hệ thống (mũi tên `^` góc dưới phải gần đồng hồ Windows). Nhấp đúp icon con mắt để mở lại, hoặc chuột phải để *Nghỉ ngay / Hoãn / Tạm dừng / Thoát hoàn toàn*.
- **Cảnh báo nhẹ trước 10 giây:** Toast nhỏ trượt lên góc dưới phải **không cướp focus bàn phím** khi bạn đang gõ code hay nhắn tin.
- **Luồng nghỉ mắt 3 nhịp thú vị:**
  1. **Mở màn (3s):** Con mắt vector khổng lồ mở to biểu cảm kèm 1 trong 8 câu nhắc “bựa bựa” xoay vòng không trùng liền nhau.
  2. **Bước 1 — Nhìn ra xa (20s):** Đồng hồ đếm ngược 20s nhìn ra xa (~6m) kèm tiếng *ting* nhẹ khi hết giờ.
  3. **Bước 2 — Tập mắt theo con mắt khổng lồ (~28s):** Luân phiên thông minh 1 trong 6 quỹ đạo mắt kèm đường mũi tên và chấm sáng dẫn nhịp đồng bộ 100% với đồng tử:
     - **Xoay tròn mắt** *(thuận & ngược chiều kim đồng hồ)*
     - **Liếc ngang** *(phải ↔ trái)*
     - **Liếc dọc** *(lên ↔ xuống)*
     - **Vẽ hình số 8 ngang (`∞`)**
     - **Vẽ hình ziczac** *(trái → phải & ngược lại)*
     - **Đảo mắt hình xoắn ốc** *(ngoài → trong, thuận & ngược chiều)*
- **Tập mắt chuyên sâu bất cứ lúc nào:** Bấm **`Tập đủ 6 bài`** hoặc tự tick chọn các bài muốn tập ngay tại Dashboard.
- **Linh hoạt vs Ép nghỉ (Strict Mode):**
  - Mặc định cho **Hoãn 5 phút** hoặc **Giữ 2 giây để bỏ qua** (tránh bấm tắt theo phản xạ).
  - Bật **Chế độ Ép nghỉ (Strict Mode)** sẽ khóa nút Hoãn và Bỏ qua; tổ hợp phím thoát khẩn cấp luôn sẵn sàng: **`Ctrl + Shift + Alt + E`**.
- **Chạy ngầm thông minh (tùy bật/tắt trong Settings):**
  - Tự tạm dừng & reset chu kỳ khi rời máy (`> 5 phút`), khóa màn hình hoặc sleep.
  - Tự hoãn khi đang chơi game, xem phim hoặc thuyết trình toàn màn hình.
  - Bộ âm thanh nhắc dịu tai tổng hợp hoàn toàn offline + chỉnh âm lượng / nghe thử.
  - Tự khởi động cùng Windows vào System Tray (không cần quyền Admin).
  - Giao diện **Light / Dark mode** dịu mắt *(màn hình Overlay nghỉ mắt luôn giữ nền tối êm để tránh chói)*.
- **Gỡ cài đặt gọn sạch:** Nút **Gỡ cài đặt Eye Rescue** (có xác nhận 2 bước) ngay trong tab *Chạy ngầm & Giao diện* — tự tắt khởi động cùng Windows, xóa cấu hình `%APPDATA%\eye-rescue` và gọi trình gỡ cài đặt Windows (hoặc mở sẵn thư mục chứa file portable).

---

## Phím tắt & Mẹo nhanh
| Thao tác | Cách dùng |
| --- | --- |
| Thoát khẩn cấp khi bật Strict Mode | `Ctrl + Shift + Alt + E` |
| Bỏ qua phiên nghỉ (chế độ Linh hoạt) | Nhấn giữ chuột hoặc giữ phím `Space` trong **2 giây** vào nút `Giữ 2s để bỏ qua` |
| Mở nhanh từ System Tray | Nhấp đúp icon con mắt (hoặc chuột phải để mở menu nhanh) |
| Gỡ cài đặt hoàn toàn | Tab **Chạy ngầm & Giao diện** → **Gỡ cài đặt**, hoặc *Windows Settings → Apps → Eye Rescue* |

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

Tài liệu thiết kế và đặc tả đầy đủ nằm trong thư mục [`docs/`](./docs/) (`prd-eye-rescue.md`, `design-brief.md`, `spec-eye-rescue.md`, `plan-eye-rescue.md`, `security-audit.md`).
