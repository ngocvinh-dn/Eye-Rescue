# Design Brief UI & UX — Eye Rescue (v1)

- **Phạm vi màn hình & luồng:**
  1. Cửa sổ chính **Dashboard & Cài đặt** (Timer trực tiếp, nút Nghỉ ngay / Tập sâu, thanh chỉnh thông số & các công tắc chạy ngầm).
  2. **Pre-break Toast** góc dưới phải (cảnh báo trước 10s).
  3. **Fullscreen Break Overlay** — 3 nhịp: *Mở màn câu nhắc bựa (3s)* → *Nhìn ra xa (20s)* → *Con mắt khổng lồ tập 6 quỹ đạo (25–30s)* → *Hoàn thành*.
  4. **System Tray Menu** gọn nhanh trên Windows.
- **Đối tượng:** Người dùng máy tính Windows nhiều giờ (lập trình viên, văn phòng, sinh viên) cần thư giãn mắt thật sự nhưng vẫn thích cảm giác vui nhộn, sinh động.
- **Thương hiệu & Cảm giác:** **Playful Minimal** — bo tròn thân thiện, sinh động kiểu mascot hiện đại nhưng bảng màu dịu mắt, tương phản vừa phải để *nhìn vào là thấy đỡ mỏi mắt ngay*, hỗ trợ cả **Light mode** và **Dark mode**.
- **Tham khảo pattern (học cấu trúc, không sao chép):**
  - **Duolingo:** Biểu cảm nhân vật giàu cá tính (con mắt trừng to, liếc tinh nghịch, cười híp mắt khi xong), tạo cảm giác vui thay vì bị ép.
  - **Opal:** Vòng tròn đếm ngược thanh lịch và cơ chế *nhấn giữ nút 2 giây* để giảm hành vi bỏ qua theo phản xạ.
  - **LookAway / Stretchly:** Nhịp cảnh báo nhẹ trước 10s, lớp nền mờ toàn màn hình mượt mà và menu System Tray tối giản.

---

## 1. Hành trình người dùng (User Journey)

1. **Đang làm việc bình thường:** App ẩn trong System Tray. Di chuột thấy `Eye Rescue — Còn 14:22`.
2. **T-10 giây (Pre-break Toast):** Thẻ nhỏ bo tròn trượt nhẹ vào góc dưới phải: icon con mắt nháy nhẹ + *"Sắp nghỉ mắt sau 10s"* + 2 nút nhỏ `Nghỉ ngay` | `Hoãn 5p`.
3. **Nhịp 0 — Mở màn gây chú ý (3s):**
   - Toàn màn hình chính phủ lớp nền mờ mềm (`backdrop-filter: blur(18px)` + lớp tint dịu mắt), phần trên để gọn tối giản (chỉ badge `EYE RESCUE` nhỏ, không ghi lặp chữ *"Đến giờ nghỉ mắt"*).
   - **Con mắt khổng lồ** ở trung tâm bật mở to (`scale` nảy nhẹ), đồng tử nhìn thẳng vào người dùng rồi hơi rung tinh nghịch.
   - Bên dưới con mắt chỉ hiển thị **duy nhất 1 câu** in đậm cỡ lớn xoay vòng trong bộ 8 câu nhắc (không hiện ghép 2 câu cùng lúc), ví dụ: *“Mắt chỉ có 1 cặp, hư rồi không có tiền cấy ghép Blindsight của Elon Múk đâu :))”*.
4. **Nhịp 1 — Bước 1: Nhìn ra xa (20s):**
   - Chuyển sang tiêu đề sạch duy nhất **“Nhìn ra xa ngoài cửa sổ (~6m)”** (không lặp lại câu nhắc phụ bên dưới).
   - Con mắt khổng lồ chuyển trạng thái thư giãn (nhắm hờ êm dịu hoặc hướng nhìn ra xa), đặt cạnh vòng tròn tiến trình đếm ngược `20 → 0`.
   - Khi về `0`: phát âm thanh *ting* dịu nhẹ.
5. **Nhịp 2 — Bước 2: Tập theo con mắt khổng lồ (~25–30s):**
   - Hiển thị huy hiệu tên bài tập (ví dụ: `BÀI TẬP • VẼ HÌNH SỐ 8 NGANG`) và chỉ dẫn ngắn 1 dòng.
   - **Con mắt khổng lồ** ở nửa trên liếc mượt `60fps` theo đúng hàm toán học của quỹ đạo; ngay bên dưới là **bản đồ đường quỹ đạo mũi tên** kèm **chấm sáng dẫn nhịp** chạy đồng bộ 100% với đồng tử.
   - Đổi chiều giữa chừng (ví dụ: thuận chiều → ngược chiều kim đồng hồ) có nhãn chuyển mượt (`Đổi chiều ↺`).
   - Nếu đang ở chế độ **Tập đủ 6 bài / Tập tùy chọn**: hiện thanh tiến trình bước nhỏ (`3 / 6`) ở trên cùng.
6. **Hoàn thành (~1.5s):** Con mắt biến hình thành nụ cười híp mắt hạnh phúc (`^ ^`), hiện câu *"Mắt khỏe hơn rồi đó!"*, phát âm thanh hoàn thành êm tai rồi tự mờ dần trả lại màn hình làm việc.
7. **Tùy chỉnh & Tập sâu (Cửa sổ Settings/Home):** Mở từ System Tray → Thấy ngay đồng hồ đếm ngược lớn ở đầu trang, nút `Nghỉ ngay`, thẻ **Tập mắt chuyên sâu** (`Tập đủ 6 bài` + chip chọn từng bài trong 6 động tác + `Tập bài đã chọn`), và các nhóm cài đặt rõ ràng.

---

## 2. Layout từng màn hình

### A. Cửa sổ chính (Dashboard & Settings)
- **Kích thước cửa sổ:** Mặc định `880 × 640px` (tối thiểu `760 × 560px`, co giãn mượt; không cần mobile breakpoint vì là Windows desktop).
- **Cấu trúc 2 cột (Sidebar + Content):**
  - **Sidebar trái (`220px`):** Logo con mắt mini (nháy mắt nhẹ), 3 tab điều hướng rõ ràng:
    1. `Tổng quan & Tập sâu` (Hero timer + nút Nghỉ ngay / Tạm dừng + chế độ Tập đủ 6 bài / chọn bài)
    2. `Bộ đếm & Bài tập` (Chỉnh phút làm việc, 20s nhìn xa, thời lượng tập, bật/tắt 6 bài trong vòng luân phiên)
    3. `Chạy ngầm & Giao diện` (Strict Mode, Tự dừng khi idle, Tự hoãn fullscreen, Âm thanh & âm lượng, Khởi động Windows, Light/Dark mode)
  - **Nội dung phải (padding `28px`, khoảng cách giữa các card `20px`):** Card bo góc `20px`, viền mảnh `1px`, phân cấp rõ ràng bằng cỡ chữ và khoảng trắng rộng.

### B. Pre-break Toast (Góc dưới phải)
- **Kích thước:** `340 × 84px`, cách cạnh màn hình `20px`, bo góc `18px`, đổ bóng mềm.
- **Bố cục:** Trái là icon con mắt mini đang mở tròn → Giữa là tiêu đề *"Sắp đến giờ nghỉ mắt"* + số giây đếm ngược (`9s`) → Phải là nút `Hoãn 5p` và nút chính `Nghỉ ngay`.

### C. Fullscreen Break Overlay (`100vw × 100vh`)
- **Bố cục căn giữa theo trục dọc (max-width nội dung `760px`, padding `40px`):**
  - **Vùng trên (`height: 48px`):** Nhịp 0 chỉ để gọn nhãn `EYE RESCUE` (không ghi *"Đến giờ nghỉ mắt"*); Nhịp 1–2 hiện badge giai đoạn (`BƯỚC 1 • NHÌN RA XA` / `BÀI TẬP • VẼ HÌNH SỐ 8 NGANG`) + chỉ số bài (`1/6` nếu tập sâu).
  - **Vùng trung tâm (Hero):**
    - Con mắt vector khổng lồ (`320 × 210px` ở màn 1080p, tỉ lệ linh hoạt `clamp(240px, 28vw, 380px)`).
    - Ở Nhịp 0: Chỉ duy nhất **1 câu nhắc bựa** cỡ `32–36px` đậm ngay dưới con mắt (không có badge câu thứ 2 bên dưới).
    - Ở Nhịp 1: Số đếm ngược lớn `56px` (tabular-nums) + hướng dẫn 1 dòng nhìn ra xa 6m.
    - Ở Nhịp 2: Khung **bản đồ quỹ đạo SVG** (`340 × 150px`) có nét vẽ đứt đoạn mờ + đường đi sáng dần + mũi tên chỉ hướng + chấm sáng chuyển động đồng bộ với đồng tử.
  - **Vùng dưới (Action Bar):**
    - Chế độ Linh hoạt: Nút `Hoãn 5 phút` + nút `Giữ 2s để bỏ qua` (có thanh nạp tiến độ khi giữ chuột/Space).
    - Chế độ Ép nghỉ: Thay bằng nhãn nhỏ `Chế độ Ép nghỉ đang bật` (không hiện nút bỏ qua).

---

## 3. Component & Trạng thái

| Component | Default | Hover / Focus | Active / Loading / Special | Disabled / Error / Empty |
| --- | --- | --- | --- | --- |
| **GiantEyeSVG** | Đồng tử giữa, chớp tự nhiên mỗi 3–5s | — | `alert` (mở to rung nhẹ), `relax` (nhắm hờ nhìn xa), `track(x,y)` (liếc theo quỹ đạo), `happy` (cười híp mắt) | `reduced-motion`: tắt rung/nảy, chỉ dịch chuyển êm |
| **TrajectoryGuideSVG** | Đường quỹ đạo mảnh + mũi tên hướng | — | Chấm sáng phát quang trượt mượt, badge `Đổi chiều ↺` nháy nhẹ | — |
| **HoldToSkipButton** | Nền trong suốt viền mờ, chữ *"Giữ 2s để bỏ qua"* | Viền sáng hơn, focus ring rõ | Nhấn giữ: thanh nền chạy từ 0% → 100% trong 2000ms rồi mới hủy | Ẩn hoàn toàn khi `strictMode = true` |
| **PrimaryButton** | Nền xanh ngọc dịu, bo tròn `14px` | Sáng nhẹ + nâng `1px` | Nhấn xuống `scale(0.98)` | Mờ `45%`, không nhận click |
| **ExerciseChipCard** | Card chọn bài tập có icon quỹ đạo mini | Viền xanh ngọc nhạt | Viền đậm + dấu tick xanh + nền tint nhẹ | Khi chỉ còn 1 bài bật trong cài đặt: báo nhẹ *"Cần giữ tối thiểu 1 bài tập"* |
| **ToggleSwitch** | Thanh trượt bo tròn `44 × 24px` | Vòng sáng nhẹ quanh nút | Bật: nền xanh ngọc, nút trượt sang phải | Mờ khi phụ thuộc vào mục cha đang tắt |
| **SettingsErrorBanner** | Ẩn mặc định | — | — | Hiện banner vàng dịu đầu trang nếu `settings.json` lỗi định dạng và vừa được khôi phục mặc định |

---

## 4. Typography & Color Tokens

### Typography
- **Font hiển thị (Tiêu đề, câu nhắc bựa, đồng hồ):** `Be Vietnam Pro` (hoặc `Plus Jakarta Sans` fallback `Segoe UI`) — hỗ trợ dấu tiếng Việt cực đẹp, nét bo hiện đại, `font-variant-numeric: tabular-nums` cho mọi số đếm ngược để không bị rung layout.
- **Font nội dung (Cài đặt, mô tả):** `Be Vietnam Pro` / `Inter` / `Segoe UI`.
- **Thang chữ:** Hero Timer `56px / 700` • Câu nhắc bựa `34px / 800` • Tiêu đề mục `20px / 700` • Body `14px / 500` • Nhãn phụ `12px / 600`.

### Color Tokens (Dịu mắt — tránh trắng gắt & đen tuyệt đối)
| Token | Light Mode (Kem ấm dịu mắt) | Dark Mode (Xanh đêm êm dịu) | Vai trò |
| --- | --- | --- | --- |
| `--bg-canvas` | `#F6F8F5` | `#0F171A` | Nền cửa sổ chính |
| `--bg-surface` | `#FFFFFF` | `#162226` | Card cài đặt, sidebar |
| `--bg-overlay` | `rgba(15, 24, 28, 0.84)` | `rgba(9, 15, 18, 0.90)` | Nền mờ overlay nghỉ mắt (luôn dịu tối để bảo vệ mắt!) |
| `--text-primary` | `#17262A` | `#EDF4F2` | Chữ chính |
| `--text-secondary` | `#52666C` | `#96B0B5` | Mô tả, nhãn phụ |
| `--accent-primary` | `#22B59B` (Xanh ngọc dịu) | `#34D3B6` | Nút chính, vòng tiến trình, chấm dẫn mắt |
| `--accent-warm` | `#FFB84D` (Vàng mật ong) | `#FFC46B` | Huy hiệu cảnh báo, câu nhắc nổi bật |
| `--eye-sclera` | `#FBFDFC` | `#F4F8F7` | Tròng trắng con mắt |
| `--eye-iris` | `#22B59B` → `#168A7B` | `#34D3B6` → `#1B9E8A` | Mống mắt nhiều lớp + vòng sáng |
| `--eye-pupil` | `#122026` | `#0E1A1F` | Đồng tử + 2 đốm sáng phản chiếu |
| `--danger-soft` | `#E0635A` | `#F07B72` | Cảnh báo lỗi / nút dừng khẩn |

---

## 5. Motion & Hoạt ảnh (60fps)

| Thành phần | Chuyển động | Thời lượng | Easing |
| --- | --- | --- | --- |
| **Pre-break Toast** | Trượt từ dưới lên + mờ dần (`translateY(16px) → 0`) | `280ms` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| **Overlay nền mờ** | Fade in + blur tăng dần để không gây chói đột ngột | `350ms` | `ease-out` |
| **Con mắt mở màn (Nhịp 0)** | Mí mắt mở bật to + `scale(0.82 → 1.04 → 1)` | `450ms` | `cubic-bezier(0.34, 1.56, 0.64, 1)` |
| **Chớp mắt tự nhiên** | Mí trên khép xuống rồi mở nhanh | `160ms` (mỗi 3.5–5s) | `ease-in-out` |
| **Đồng tử + chấm dẫn đường** | Điều khiển trực tiếp bằng `requestAnimationFrame` theo hàm tham số `(x(t), y(t))` cho 6 quỹ đạo (tròn, ngang, dọc, Lissajous `∞`, ziczac tuyến tính, xoắn ốc Archimedean) | Chu kỳ ~2.5–3.5s/vòng | Hàm mượt `sin/cos` + nội suy mềm |
| **Chuyển giai đoạn** | Cross-fade + slide nhẹ nội dung giữa Nhịp 0 → 1 → 2 → Hoàn thành | `260ms` | `ease-out` |
| **Mắt cười hoàn thành** | Chuyển đường SVG mí mắt sang vòng cung cười híp (`^ ^`) | `300ms` | `cubic-bezier(0.22, 1, 0.36, 1)` |

---

## 6. Ghi chú Accessibility (Khả năng tiếp cận & Bảo vệ mắt)
- **Overlay luôn dùng nền tối dịu** (dù app đang ở Light mode) để khi nghỉ mắt màn hình không phát sáng gắt gây chói.
- **Độ tương phản chữ ≥ 4.5:1** trên cả Light và Dark mode; cỡ chữ overlay đủ lớn để đọc dễ từ khoảng cách 60–80cm.
- **Hỗ trợ bàn phím đầy đủ:** `Tab` chuyển nút rõ focus ring; nhấn giữ phím `Space` kích hoạt nút *Giữ 2s để bỏ qua* (ở chế độ Linh hoạt); `Ctrl + Shift + Alt + E` thoát khẩn cấp ở mọi chế độ.
- **Tôn trọng `prefers-reduced-motion`:** Giảm hiệu ứng nảy/rung, giữ chuyển động dẫn mắt êm và đều để không gây chóng mặt.
- **Âm thanh nhẹ nhàng:** Âm lượng mặc định ở mức `65%`, tần số chuông êm (không giật mình), có nút tắt tiếng 1 chạm.
