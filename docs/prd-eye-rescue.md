# PRD — Eye Rescue (v1)

- **Tính năng:** Ứng dụng desktop chạy ngầm nhắc nghỉ mắt định kỳ, đếm 20 giây nhìn ra xa và hiển thị con mắt khổng lồ hướng dẫn tập mắt theo quỹ đạo trực quan.
- **Người dùng:** Cá nhân tác giả và bạn bè (dân văn phòng, lập trình viên, sinh viên dùng máy tính Windows nhiều giờ liên tục), sử dụng 100% offline, không cần tài khoản.
- **Stack:** Electron + TypeScript + React + SVG/CSS (chạy bằng Node.js 24, đóng gói `.exe` trên Windows, cấu hình lưu JSON local).

---

## 1. Vấn đề cần giải quyết & Success Metrics

### Vấn đề
Người làm việc máy tính liên tục thường quên quy tắc 20-20-20, dẫn đến mỏi mắt, khô mắt và tăng độ cận. Các app nhắc nghỉ mắt truyền thống thường quá khô khan nên dễ bị tắt thẳng tay, hoặc thiếu hướng dẫn chuyển động mắt trực quan khi nghỉ.

### Success Metrics (v1)
- **Tốc độ mở & chạy ngầm nhẹ:** Mở cửa sổ Settings trong `< 500ms`; ứng dụng nằm gọn ở System Tray khi đóng cửa sổ.
- **Độ mượt chuyển động:** Con mắt khổng lồ và chấm dẫn đường đạt `60fps` ổn định trên cả 6 quỹ đạo tập mắt.
- **Độ chính xác bộ đếm:** Sai lệch timer `< 1s` qua chu kỳ 20 phút; tự dừng/reset chuẩn xác khi máy idle, khóa màn hình hoặc sleep.
- **Trải nghiệm nghỉ thực tế:** Hoàn thành trọn luồng *Cảnh báo 10s → Mở màn câu nhắc (3s) → Nhìn ra xa (20s) → Tập theo con mắt (25–30s)* mà không gây văng lỗi hay kẹt overlay.
- **Phân phối gọn:** Build ra file chạy/cài đặt `.exe` Windows hoạt động offline hoàn toàn trên máy bạn bè.

---

## 2. User Stories & Acceptance Criteria

### US-01: Chạy ngầm & điều khiển nhanh từ System Tray
Là người dùng máy tính, tôi muốn app chạy ẩn trên System Tray để không chiếm thanh tác vụ nhưng vẫn biết sắp đến giờ nghỉ.
- **AC1:** Đóng cửa sổ chính sẽ thu nhỏ app xuống System Tray (không thoát hẳn).
- **AC2:** Tooltip/menu chuột phải System Tray hiển thị thời gian đếm ngược còn lại và các nút: *Nghỉ ngay*, *Hoãn 5 phút*, *Tạm dừng / Tiếp tục*, *Mở cài đặt*, *Thoát*.
- **AC3:** Công tắc *Tự khởi động cùng Windows* bật/tắt việc mở ẩn vào System Tray khi đăng nhập Windows.

### US-02: Luồng nghỉ mắt 3 nhịp kèm con mắt khổng lồ
Là người dùng đến giờ nghỉ, tôi muốn được nhắc một cách hài hước rồi lần lượt nhìn ra xa và tập mắt theo hướng dẫn trực quan.
- **AC1:** Trước khi nghỉ 10 giây, hiện thông báo nhỏ góc màn hình (có nút *Nghỉ ngay* và *Hoãn 5 phút*).
- **AC2 — Mở màn (3s):** Bung overlay mờ toàn màn hình chính, con mắt khổng lồ mở to biểu cảm kèm 1 câu nhắc xoay vòng không lặp liền nhau trong bộ 8 câu:
  1. `Hãy tha thứ cho đôi mắt của b`
  2. `Nghỉ ngơi đi !!!`
  3. `Đôi mắt của b sắp nộp đơn xin nghỉ việc rồi đấy ! :D`
  4. `Tạm tha cho cái màn hình 20 giây đi fen!`
  5. `Mắt chỉ có 1 cặp, hư rồi không có tiền cấy ghép Blindsight của Elon Múk đâu :))`
  6. `Deadline không chạy mất đâu, còn mắt của m thì có :))`
  7. `Cày gì cày lắm vậy fen, cho đôi mắt thở miếng coi!`
  8. `Đứng hình! Rời mắt khỏi màn hình ngay và luôn!`
- **AC3 — Bước 1 (Nhìn ra xa — mặc định 20s):** Đếm ngược 20s kèm nhắc nhìn vật ở xa ~6m; phát tiếng *ting* nhẹ khi hết giờ.
- **AC4 — Bước 2 (Tập theo con mắt — mặc định 25–30s):** Luân phiên thông minh 1 bài trong bộ 6 động tác (*Xoay tròn*, *Liếc ngang*, *Liếc dọc*, *Số 8 ngang ∞*, *Ziczac*, *Xoắn ốc*), hiển thị con mắt di chuyển đồng tử khớp theo đường quỹ đạo mũi tên + chấm sáng dẫn mắt. Hoàn tất hiện con mắt cười híp mắt và tự đóng overlay.

### US-03: Chế độ Linh hoạt vs Ép nghỉ (Strict Mode)
Là người dùng, tôi muốn tránh bấm bỏ qua theo thói quen nhưng vẫn linh hoạt khi đang bận gấp.
- **AC1:** Mặc định (*Linh hoạt*): overlay có nút *Hoãn 5 phút* và nút *Bỏ qua* (phải **nhấn giữ 2 giây** mới hủy phiên nghỉ).
- **AC2:** Khi bật *Chế độ Ép nghỉ (Strict Mode)* trong Settings: ẩn/khóa nút *Hoãn* và *Bỏ qua*, chỉ cho thoát khẩn cấp bằng tổ hợp phím ẩn (`Ctrl + Shift + Alt + E`).

### US-04: Tập sâu chủ động & Tùy chỉnh toàn bộ trong UI
Là người dùng, tôi muốn tự chỉnh thời lượng, chọn bài tập, bật chế độ tập sâu và đổi giao diện Sáng/Tối.
- **AC1:** Cửa sổ UI cho chỉnh: chu kỳ làm việc (phút), thời gian nhìn ra xa (giây), thời gian tập mắt (giây), bật/tắt từng bước, chọn danh sách bài tập đưa vào vòng luân phiên.
- **AC2:** Có nút **“Tập đủ 6 bài”** (chạy trọn chuỗi 6 bài: Xoay tròn → Liếc ngang → Liếc dọc → Số 8 ngang → Ziczac → Xoắn ốc) và nút **“Tập bài đã chọn”** để mở overlay tập ngay.
- **AC3:** Có công tắc bật/tắt riêng cho: *Chế độ Ép nghỉ*, *Tự dừng khi rời máy (>5 phút/khóa màn hình)*, *Tự hoãn khi mở app toàn màn hình*, *Âm thanh nhắc* (+ thanh trượt âm lượng), *Tự khởi động cùng Windows*, và chuyển đổi *Light / Dark mode*.

---

## 3. Scope (v1 vs Ngoài phạm vi)

| Lên v1 (In-scope) | Không lên v1 (Out-of-scope / v2) |
| --- | --- |
| App desktop Windows Electron + System Tray + build `.exe` | Hỗ trợ macOS / Linux |
| Overlay toàn màn hình chính, pre-break toast 10s | Phủ overlay đồng thời nhiều màn hình (multi-monitor) |
| 3 nhịp nghỉ: Mở màn (8 câu nhắc) → Nhìn xa 20s → Tập 6 quỹ đạo SVG | Video/webcam AI theo dõi mắt thật bằng camera |
| Nút *Tập đủ 6 bài* & tự chọn bài tập sâu trong UI | Cơ sở dữ liệu SQLite, lịch sử nghỉ, biểu đồ thống kê / streak |
| 4 hành vi chạy ngầm thông minh có công tắc trong Settings | Đăng nhập tài khoản, đồng bộ cloud (Supabase) |
| Âm thanh tổng hợp/tệp nhẹ offline + Light/Dark mode | Cho phép sửa/thêm câu nhắc tuỳ chỉnh trên UI *(có thể nâng cấp v2)* |
| Lưu cài đặt vào file JSON local | Auto-updater trực tuyến |

---

## 4. Data Model (Local JSON Settings)

Lưu tại `%APPDATA%\eye-rescue\settings.json` (ghi nguyên tử `write temp → rename` và validate schema bằng `zod` khi đọc):

```ts
export type ExerciseId =
  | 'circle'       // Xoay tròn mắt (thuận & ngược)
  | 'horizontal'   // Liếc ngang (phải <-> trái)
  | 'vertical'     // Liếc dọc (lên <-> xuống)
  | 'figure8'      // Vẽ hình số 8 ngang (∞)
  | 'zigzag'       // Vẽ hình ziczac
  | 'spiral';      // Đảo mắt hình xoắn ốc

export interface AppSettings {
  schemaVersion: 1;
  workIntervalMinutes: number;        // 1..180, mặc định 20
  preBreakWarningSeconds: number;     // 0..30, mặc định 10
  introMessageSeconds: number;        // 2..6, mặc định 3
  lookAwayEnabled: boolean;           // mặc định true
  lookAwaySeconds: number;            // 10..60, mặc định 20
  exerciseEnabled: boolean;           // mặc định true
  exerciseSeconds: number;            // 15..90, mặc định 28
  enabledExercises: ExerciseId[];     // tối thiểu 1 bài nếu exerciseEnabled = true
  lastExerciseIndex: number;          // xoay vòng thông minh không lặp lại
  lastQuoteIndex: number;             // xoay vòng 8 câu nhắc không lặp liền nhau
  strictMode: boolean;                // mặc định false
  snoozeMinutes: number;              // 1..30, mặc định 5
  autoPauseOnIdle: boolean;           // mặc định true (>5 phút / lock / sleep)
  idleThresholdMinutes: number;       // mặc định 5
  deferOnFullscreenApp: boolean;      // mặc định true
  soundEnabled: boolean;              // mặc định true
  soundVolume: number;                // 0..1, mặc định 0.65
  launchAtStartup: boolean;           // mặc định true
  theme: 'light' | 'dark' | 'system'; // mặc định 'system'
}
```

---

## 5. Edge Cases & Trạng thái lỗi

- **File `settings.json` hỏng hoặc bị sửa sai kiểu:** Tự sao lưu file hỏng (`settings.corrupt.json`), khôi phục cấu hình mặc định và báo nhẹ trên UI thay vì crash app.
- **Người dùng tắt cả Bước 1 (Nhìn xa) lẫn Bước 2 (Tập mắt):** UI chặn không cho tắt cả hai cùng lúc (hiển thị thông báo ràng buộc rõ ràng) hoặc bắt buộc giữ ít nhất 1 bước bật.
- **Đang chạy game/họp/xem phim toàn màn hình (`deferOnFullscreenApp = true`):** Không bung overlay đè màn hình; giữ trạng thái *Đang hoãn do toàn màn hình*, kiểm tra định kỳ mỗi 15s và chỉ nhắc khi thoát toàn màn hình.
- **Máy bị khóa (`lock-screen`), ngủ (`suspend`) hoặc không thao tác `> 5 phút` (`autoPauseOnIdle = true`):** Tạm dừng bộ đếm ngay lập tức; khi người dùng quay lại (`unlock-screen` / `resume` / có thao tác), reset sạch chu kỳ làm việc về 20 phút.
- **Kẹt overlay trong Chế độ Ép nghỉ:** Luôn có tổ hợp phím thoát khẩn cấp `Ctrl + Shift + Alt + E` và watchdog tự đóng overlay nếu renderer mất kết nối quá 5s sau khi hết giờ.
- **Mở ứng dụng 2 lần (second instance):** Khóa single-instance (`app.requestSingleInstanceLock`); lần mở thứ 2 chỉ hiện lại cửa sổ Settings đang chạy.
- **Thiếu/lỗi thiết bị âm thanh:** Bắt lỗi Web Audio/audio playback im lặng, không làm gián đoạn đồng hồ hay animation.

---

## 6. Quyết định đã chốt ở Mốc 1
1. **Bộ 8 câu nhắc:** Đã duyệt giữ nguyên từng chữ trong `US-02`; Nhịp 0 chỉ hiển thị **1 câu duy nhất**, bỏ chữ *"Đến giờ nghỉ mắt"* ở pill trên cùng; Bước 1 *Nhìn ra xa* bỏ câu phụ bên dưới tiêu đề *"Nhìn ra xa ngoài cửa sổ (~6m)"*.
2. **Nút “Tập đủ 6 bài”:** Chạy trọn cả 6 động tác (*Xoay tròn, Liếc ngang, Liếc dọc, Số 8 ngang, Ziczac, Xoắn ốc*); đồng thời vẫn có chip tự chọn từng bài và nút *"Tập bài đã chọn"*.
