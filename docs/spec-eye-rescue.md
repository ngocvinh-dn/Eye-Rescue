# Spec Kỹ Thuật & Hành Vi — Eye Rescue (v1)

> **Quy tắc nguồn chân lý (Prompt 04):** Spec này là nguồn chân lý cho toàn bộ mã nguồn Eye Rescue v1. Trong quá trình triển khai, nếu thực tế kỹ thuật buộc phải thay đổi hành vi, IPC hoặc schema, phải dừng lại, cập nhật spec này và xác nhận với người dùng trước khi tiếp tục.

## 1. Bối cảnh
- **Người dùng:** Tác giả và bạn bè dùng Windows nhiều giờ liên tục, muốn một ứng dụng chạy ngầm gọn nhẹ, 100% offline, không đăng nhập, đóng gói được `.exe`.
- **Lý do xây dựng lúc này:** Mốc 1 (PRD [prd-eye-rescue.md](file:///E:/Vibe%20Projects/eye-rescue/docs/prd-eye-rescue.md), Design Brief [design-brief.md](file:///E:/Vibe%20Projects/eye-rescue/docs/design-brief.md) và 4 màn hình mockup trên Stitch) đã được duyệt. Spec này khóa chặt mọi hành vi, hợp đồng IPC, công thức quỹ đạo mắt và edge case trước khi viết code.

---

## 2. Hành vi chi tiết (Given / When / Then)

### 2.1. Vòng đời ứng dụng, Single-Instance & System Tray
1. **Single-Instance Lock**
   - **Given** Eye Rescue đang chạy ngầm ở System Tray.
   - **When** người dùng mở file `.exe` lần thứ 2.
   - **Then** tiến trình thứ 2 thoát ngay lập tức; tiến trình gốc mở (hoặc focus) cửa sổ Dashboard.
2. **Đóng cửa sổ chính → Chạy ngầm**
   - **Given** cửa sổ Dashboard đang mở.
   - **When** người dùng bấm nút đóng (`X`).
   - **Then** cửa sổ ẩn đi (`hide()`, không thoát app), bộ đếm tiếp tục chạy bình thường dưới System Tray.
3. **Menu chuột phải System Tray**
   - **Given** app đang chạy trong System Tray.
   - **When** người dùng di chuột hoặc nhấp chuột phải vào icon Tray.
   - **Then** tooltip hiển thị trạng thái hiện tại (`Eye Rescue — Còn MM:SS` / `Đang tạm dừng` / `Đang hoãn vì toàn màn hình`); menu hiển thị:
     - Dòng trạng thái đếm ngược (disabled)
     - `Nghỉ ngay`
     - `Hoãn 5 phút` *(theo `snoozeMinutes`)*
     - `Tạm dừng` / `Tiếp tục`
     - `Mở Dashboard & Cài đặt`
     - `Thoát hoàn toàn` (dọn sạch timer, globalShortcut, tray và `app.quit()`).
4. **Tự khởi động cùng Windows**
   - **Given** người dùng bật công tắc `launchAtStartup = true`.
   - **When** Windows đăng nhập và chạy `eye-rescue.exe --hidden`.
   - **Then** app khởi động thẳng vào System Tray, KHÔNG bật cửa sổ Dashboard.

---

### 2.2. Máy trạng thái bộ đếm (Timer State Machine)
Các trạng thái hợp lệ:
`running` | `paused` | `idle_paused` | `deferred_fullscreen` | `pre_break` | `break_active`

1. **Happy path chu kỳ làm việc**
   - **Given** trạng thái là `running` với `remainingSeconds = workIntervalMinutes * 60` (mặc định `1200s`).
   - **When** mỗi giây trôi qua (tính theo mốc thời gian thực `Date.now()` chống drift, không chỉ đếm `setInterval` thuần).
   - **Then** `remainingSeconds` giảm đều; khi còn đúng `preBreakWarningSeconds` (mặc định `10s`):
     - Nếu `deferOnFullscreenApp = true` và hệ thống phát hiện có ứng dụng toàn màn hình → chuyển sang `deferred_fullscreen` (không hiện toast hay overlay).
     - Ngược lại, nếu `preBreakWarningSeconds > 0` → chuyển sang `pre_break` và mở Pre-break Toast.
     - Nếu `preBreakWarningSeconds === 0` → chuyển thẳng sang `break_active`.
2. **Pre-break Toast (T-10s)**
   - **Given** trạng thái `pre_break`, Toast trượt vào góc dưới phải **không cướp focus bàn phím** (`focusable: false` / `showInactive()`).
   - **When** người dùng bấm `Hoãn 5 phút` → đóng Toast, đặt `remainingSeconds = snoozeMinutes * 60`, về `running`.
   - **When** người dùng bấm `Nghỉ ngay` hoặc đếm về `0s` → đóng Toast, chuyển sang `break_active` và mở Fullscreen Overlay.
3. **Tự tạm dừng & Reset khi rời máy (`autoPauseOnIdle = true`)**
   - **Given** trạng thái `running` hoặc `pre_break`.
   - **When** `powerMonitor.getSystemIdleTime() >= idleThresholdMinutes * 60` (mặc định `300s`) HOẶC nhận sự kiện `lock-screen` / `suspend`.
   - **Then** đóng Toast (nếu có) và chuyển sang `idle_paused`.
   - **When** người dùng quay lại (`unlock-screen`, `resume`, hoặc idle time `< 5s`).
   - **Then** tự động reset sạch `remainingSeconds = workIntervalMinutes * 60` và chuyển về `running`.
   - **Edge case:** Nếu `autoPauseOnIdle = false`, bỏ qua sự kiện idle/lock (nhưng vẫn bảo vệ không để timer bị âm khi máy vừa wake từ sleep).
4. **Tự hoãn khi có ứng dụng toàn màn hình (`deferOnFullscreenApp = true`)**
   - **Given** đến thời điểm nghỉ và hệ thống phát hiện ứng dụng toàn màn hình (game, video fullscreen, thuyết trình, DND/Busy trên Windows).
   - **When** chuyển sang `deferred_fullscreen`.
   - **Then** kiểm tra lại mỗi `15s`; ngay khi người dùng thoát toàn màn hình, chờ thêm `3s` ổn định rồi bắt đầu `pre_break` (hoặc `break_active` nếu `preBreakWarningSeconds === 0`).
   - **Error fallback:** Nếu lệnh kiểm tra fullscreen Windows bị timeout (`> 1500ms`) hoặc lỗi quyền → coi như `isFullscreen = false` (fail-open an toàn) và log cảnh báo, không làm đứng timer.

---

### 2.3. Luồng Fullscreen Break Overlay (3 nhịp + Hoàn thành)
1. **Nhịp 0 — Mở màn gây chú ý (`intro`, mặc định 3s)** *(chỉ chạy trong phiên nghỉ định kỳ hoặc `Nghỉ ngay`, không chạy khi bấm Tập sâu)*
   - **Given** phiên nghỉ thường bắt đầu.
   - **When** Fullscreen Overlay mở trên màn hình chính (`primaryDisplay`, nền tối dịu, `alwaysOnTop: 'screen-saver'`).
   - **Then**:
     - Pill trên cùng chỉ hiển thị `EYE RESCUE` (không ghi *"Đến giờ nghỉ mắt"*).
     - Con mắt khổng lồ bật mở to với trạng thái `alert`.
     - Hiển thị **duy nhất 1 câu** xoay vòng trong bộ 8 câu verbatim sau (không lặp lại câu ngay trước đó `lastQuoteIndex`):
       1. `Hãy tha thứ cho đôi mắt của b`
       2. `Nghỉ ngơi đi !!!`
       3. `Đôi mắt của b sắp nộp đơn xin nghỉ việc rồi đấy ! :D`
       4. `Tạm tha cho cái màn hình 20 giây đi fen!`
       5. `Mắt chỉ có 1 cặp, hư rồi không có tiền cấy ghép Blindsight của Elon Múk đâu :))`
       6. `Deadline không chạy mất đâu, còn mắt của m thì có :))`
       7. `Cày gì cày lắm vậy fen, cho đôi mắt thở miếng coi!`
       8. `Đứng hình! Rời mắt khỏi màn hình ngay và luôn!`
     - Phát âm thanh mở màn (`break-start`) nếu `soundEnabled = true`.
     - Hết `introMessageSeconds` (3s) → chuyển sang Nhịp 1 (nếu `lookAwayEnabled = true`) hoặc thẳng Nhịp 2 (nếu `lookAwayEnabled = false`).
2. **Nhịp 1 — Bước 1: Nhìn ra xa (`look_away`, mặc định 20s)**
   - **Given** `lookAwayEnabled = true`.
   - **When** bước vào Nhịp 1.
   - **Then**:
     - Top badge: `BƯỚC 1 • NHÌN RA XA`.
     - Hiển thị con mắt thư giãn (`relax`) cạnh vòng tròn đếm ngược `MM:SS` (`00:20` → `00:00`).
     - Tiêu đề sạch duy nhất: `Nhìn ra xa ngoài cửa sổ (~6m)` (không có câu phụ bên dưới).
     - Khi đếm về `0`: phát tiếng `look-away-done` (*ting* dịu nhẹ), chuyển sang Nhịp 2 (nếu `exerciseEnabled = true`) hoặc sang `complete`.
3. **Nhịp 2 — Bước 2: Tập theo con mắt khổng lồ (`exercise`)**
   - **Given** phiên nghỉ thường (`exerciseEnabled = true`) → chọn **1 bài** kế tiếp theo vòng tròn từ `enabledExercises` (lưu lại `lastExerciseIndex`).
   - **Given** người dùng bấm **`Tập đủ 6 bài`** từ Dashboard → nạp hàng đợi đầy đủ 6 bài theo thứ tự: `circle → horizontal → vertical → figure8 → zigzag → spiral` (mặc định `exerciseSeconds` mỗi bài, hiển thị badge `1 / 6` … `6 / 6`).
   - **Given** người dùng bấm **`Tập bài đã chọn`** từ Dashboard → nạp đúng danh sách chip bài đang chọn theo thứ tự chuẩn (nếu danh sách rỗng thì nút bị vô hiệu hóa).
   - **When** từng bài tập đang chạy:
     - Top bar hiện tên bài (ví dụ `BÀI TẬP • VẼ HÌNH SỐ 8 NGANG`) + tiến trình (`3 / 6` khi tập từ 2 bài trở lên).
     - Con mắt khổng lồ (`track`) di chuyển đồng tử mượt `60fps` khớp 100% tọa độ `(nx, ny)` với chấm sáng trên `TrajectoryGuideSVG` ngay bên dưới.
     - Với các bài có 2 chiều (`circle`, `zigzag`, `spiral`), tại mốc 50% thời lượng tự đảo chiều chuyển động và hiện badge chuyển nhẹ `Đổi chiều ↺`.
     - Khi kết thúc bài cuối cùng → chuyển sang nhịp `complete`.
4. **Nhịp Hoàn thành (`complete`, 1.5s)**
   - **Given** toàn bộ bước đã chạy hết.
   - **Then** con mắt chuyển biểu cảm `happy` (cười híp mắt), hiện thông điệp `Mắt khỏe hơn rồi đó!`, phát âm thanh `break-complete` dịu nhẹ, sau `1.5s` tự đóng Overlay, reset `remainingSeconds = workIntervalMinutes * 60` và chuyển về `running`.

---

### 2.4. Chế độ Linh hoạt vs Ép nghỉ (Strict Mode) & An toàn chống kẹt
1. **Linh hoạt (`strictMode = false`)**
   - **Given** Overlay đang mở (mọi nhịp trừ `complete`).
   - **When** người dùng bấm `Hoãn 5 phút` → đóng Overlay, đặt `remainingSeconds = snoozeMinutes * 60`, về `running`.
   - **When** người dùng nhấn giữ chuột trái (hoặc nhấn giữ phím `Space`) trên nút `Giữ 2s để bỏ qua`:
     - Thanh tiến trình lấp đầy tuyến tính từ `0%` → `100%` trong `2000ms`.
     - Nếu thả trước `2000ms` → reset về `0%`, phiên nghỉ tiếp tục.
     - Nếu giữ đủ `2000ms` → hủy phiên nghỉ, đóng Overlay, reset chu kỳ làm việc về `workIntervalMinutes * 60`, về `running`.
2. **Ép nghỉ (`strictMode = true`)**
   - **Given** Overlay đang mở trong phiên nghỉ định kỳ.
   - **When** người dùng nhìn thanh đáy → ẩn cả nút `Hoãn 5 phút` và `Giữ 2s để bỏ qua`, thay bằng nhãn nhỏ `Chế độ Ép nghỉ đang bật`.
   - **When** người dùng bấm `Escape` hoặc `Alt + F4` → bị chặn không cho đóng cửa sổ.
   - **When** người dùng nhấn tổ hợp phím khẩn cấp `Ctrl + Shift + Alt + E` → thoát ngay Overlay, reset chu kỳ về `running`.
   - **Lưu ý UX:** Khi người dùng chủ động mở **Tập đủ 6 bài** hoặc **Tập bài đã chọn** từ Dashboard, luôn cho phép nút `Dừng tập` (hoặc `Giữ 2s để bỏ qua`) ngay cả khi `strictMode = true` để tránh tự nhốt mình khi đang thử bài tập!
3. **Watchdog chống kẹt Overlay**
   - **Given** Overlay đang mở.
   - **When** quá `(tổng thời lượng dự kiến + 5s)` mà renderer chưa báo hoàn thành (hoặc renderer bị crash `render-process-gone`).
   - **Then** Main process tự hủy Overlay an toàn và đưa timer về `running`.

---

## 3. Toán học 6 Quỹ Đạo Mắt (Trajectory Engine — Nguồn chân lý chung)

Cả `GiantEyeSVG` (vị trí đồng tử) và `TrajectoryGuideSVG` (chấm sáng dẫn đường) đều đọc từ **cùng 1 hàm thuần**:
`evaluateTrajectory(exerciseId: ExerciseId, progress: number): { nx: number; ny: number; reversed: boolean }`
với `progress ∈ [0, 1]` và `(nx, ny) ∈ [-1, 1] × [-1, 1]`.

| `ExerciseId` | Tên tiếng Việt | Chỉ dẫn 1 dòng | Quỹ đạo toán học (chu kỳ mượt `60fps`) | Đảo chiều ở `p = 0.5` |
| --- | --- | --- | --- | --- |
| `circle` | Xoay tròn mắt | Xoay mắt chậm theo vòng tròn, rồi xoay ngược lại | `θ = 2π·cycles·u`, `nx = cos(θ)`, `ny = sin(θ)` | Có (thuận → ngược kim đồng hồ) |
| `horizontal` | Liếc ngang | Liếc mắt sang phải, rồi sang trái nhịp nhàng | `nx = sin(2π·cycles·p)`, `ny = 0` | Không cần |
| `vertical` | Liếc dọc | Liếc mắt lên trên, rồi xuống dưới nhịp nhàng | `nx = 0`, `ny = -sin(2π·cycles·p)` | Không cần |
| `figure8` | Vẽ hình số 8 ngang | Tưởng tượng hình số 8 ngang và đưa mắt vẽ theo chậm rãi | Lissajous `∞`: `nx = sin(θ)`, `ny = sin(2θ) * 0.72` | Không cần (tự khép kín 2 cánh) |
| `zigzag` | Vẽ hình ziczac | Đưa mắt vẽ đường ziczac từ trái sang phải rồi ngược lại | Nội suy mượt (smoothstep) qua 7 đỉnh răng cưa đều trên `[-1, 1] × [-0.75, 0.75]` | Có (trái→phải rồi phải→trái) |
| `spiral` | Đảo mắt hình xoắn ốc | Đảo mắt xoắn ốc từ ngoài vào trong, rồi đảo chiều ngược lại | Xoắn ốc Archimedean `r(u) = 1 - 0.85·u`, `θ = 2π·2.5·u` (ngoài → trong thuận, sau đó ngược chiều) | Có |

---

## 4. Hợp đồng IPC (Electron Main ↔ Preload ↔ Renderer)

Tất cả các lời gọi từ Renderer đi qua `window.eyeRescue` (khai báo bởi `contextBridge.exposeInMainWorld`), với `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Mọi input gửi từ Renderer lên Main đều được validate bằng `zod` trước khi xử lý.

### Kiểu trả về chuẩn
```ts
export type IpcErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_STATE'
  | 'STORAGE_ERROR'
  | 'OS_INTEGRATION_ERROR'
  | 'INTERNAL_ERROR';

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: IpcErrorCode; message: string; field?: string } };
```

### Danh sách kênh IPC (`invoke` — Request/Response)
| Channel | Input | Output (`IpcResult<T>`) | Ghi chú / Lỗi |
| --- | --- | --- | --- |
| `app:get-state` | *(none)* | `{ settings: AppSettings; timer: TimerSnapshot; breakSession: BreakSession \| null; settingsRecovered: boolean }` | Khởi tạo trạng thái cho mọi cửa sổ |
| `settings:update` | `Partial<AppSettings>` (validate bằng Zod) | `AppSettings` | Trả `VALIDATION_ERROR` nếu tắt cả `lookAwayEnabled` & `exerciseEnabled`, hoặc `enabledExercises` rỗng khi `exerciseEnabled = true`, hoặc số ngoài biên |
| `settings:reset` | *(none)* | `AppSettings` | Khôi phục toàn bộ cài đặt mặc định |
| `timer:pause` | *(none)* | `TimerSnapshot` | Chuyển `running → paused` |
| `timer:resume` | *(none)* | `TimerSnapshot` | Chuyển `paused → running` |
| `timer:snooze` | `{ minutes?: number }` | `TimerSnapshot` | Đóng Toast/Overlay (nếu không phải `strictMode` nghỉ thường), đặt lại `remainingSeconds` |
| `timer:start-break-now` | *(none)* | `BreakSession` | Kích hoạt phiên nghỉ thường ngay (Nhịp 0 → 1 → 2) |
| `timer:start-custom-exercises` | `{ exercises: ExerciseId[] }` (`min 1`, `max 6`) | `BreakSession` | Dùng cho nút **Tập đủ 6 bài** và **Tập bài đã chọn**; trả `VALIDATION_ERROR` nếu mảng rỗng |
| `break:skip` | `{ reason: 'hold_skip' \| 'emergency' \| 'custom_stop' }` | `TimerSnapshot` | Trả `INVALID_STATE` nếu `reason === 'hold_skip'` trong phiên nghỉ thường có `strictMode = true` |
| `break:complete` | `{ sessionId: string }` | `TimerSnapshot` | Đóng Overlay, lưu tiến độ xoay vòng (`lastQuoteIndex`, `lastExerciseIndex`), reset timer |
| `window:minimize-to-tray` | *(none)* | `void` | Ẩn Dashboard xuống Tray |
| `app:uninstall` | *(none)* | `{ mode: 'nsis_launched' \| 'portable_cleaned' \| 'dev_cleanup' }` | Tắt tự khởi động Windows, dọn `%APPDATA%\eye-rescue`; chạy `Uninstall Eye Rescue.exe` nếu cài bằng setup, hoặc mở Explorer trỏ file portable rồi thoát app |

### Danh sách sự kiện đẩy từ Main → Renderer (`ipcRenderer.on` qua wrapper unsubscribe)
- `state:timer-tick` → `TimerSnapshot` (đẩy mỗi 1s khi Dashboard hoặc Toast đang hiện, hoặc ngay khi đổi trạng thái).
- `state:settings-changed` → `AppSettings`.
- `state:break-session-changed` → `BreakSession | null`.

---

## 5. Dữ liệu & Lưu trữ Local (`settings.json`)

- **Đường dẫn:** `path.join(app.getPath('userData'), 'settings.json')` (tức `%APPDATA%\eye-rescue\settings.json`).
- **Schema v1 (Zod):**
  - `schemaVersion`: literal `1`
  - `workIntervalMinutes`: int `1..180` (mặc định `20`)
  - `preBreakWarningSeconds`: int `0..30` (mặc định `10`)
  - `introMessageSeconds`: int `2..6` (mặc định `3`)
  - `lookAwayEnabled`: boolean (mặc định `true`)
  - `lookAwaySeconds`: int `10..60` (mặc định `20`)
  - `exerciseEnabled`: boolean (mặc định `true`)
  - `exerciseSeconds`: int `15..90` (mặc định `28`)
  - `enabledExercises`: unique array of `ExerciseId` (mặc định đủ cả 6 bài `['circle','horizontal','vertical','figure8','zigzag','spiral']`)
  - `lastExerciseIndex`: int `-1..5` (mặc định `-1`)
  - `lastQuoteIndex`: int `-1..7` (mặc định `-1`)
  - `strictMode`: boolean (mặc định `false`)
  - `snoozeMinutes`: int `1..30` (mặc định `5`)
  - `autoPauseOnIdle`: boolean (mặc định `true`)
  - `idleThresholdMinutes`: int `1..60` (mặc định `5`)
  - `deferOnFullscreenApp`: boolean (mặc định `true`)
  - `soundEnabled`: boolean (mặc định `true`)
  - `soundVolume`: number `0..1` (mặc định `0.65`)
  - `launchAtStartup`: boolean (mặc định `true`)
  - `theme`: `'light' | 'dark' | 'system'` (mặc định `'system'`)
- **Ràng buộc liên trường (Cross-field refinement):**
  - `lookAwayEnabled || exerciseEnabled` phải luôn `true`.
  - Nếu `exerciseEnabled === true` thì `enabledExercises.length >= 1`.
- **Ghi nguyên tử & Phục hồi lỗi:**
  - Khi lưu: ghi vào `settings.json.tmp` rồi `fs.renameSync` thay thế `settings.json` (tránh file rỗng nếu máy tắt đột ngột).
  - Khi đọc thất bại (JSON hỏng / sai schema): sao lưu bản hỏng sang `settings.corrupt-<timestamp>.json`, tạo lại mặc định hợp lệ và bật cờ `settingsRecovered = true`.
- **Migration:** Khi lên `schemaVersion: 2` ở các phiên bản tương lai, hàm `migrateSettings(raw)` chạy tuần tự `v1 -> v2` trước khi parse bằng schema mới nhất.

---

## 6. Trạng thái UI

| Màn hình | `loading` | `empty` | `error` | `success / active` |
| --- | --- | --- | --- | --- |
| **Dashboard & Cài đặt** | Skeleton nhẹ cho card timer & cài đặt khi chờ `app:get-state` (`<150ms`) | Khi bỏ chọn toàn bộ chip Tập sâu: nút `Tập bài đã chọn` mờ + dòng gợi ý *"Chọn ít nhất 1 bài để bắt đầu"* | Banner vàng dịu nếu `settingsRecovered = true`; lỗi inline đỏ dịu ngay dưới control vi phạm ràng buộc (ví dụ thử tắt cả Bước 1 & Bước 2) | Hiển thị đồng hồ trực tiếp + badge trạng thái (`Đang chạy ngầm`, `Đang tạm dừng`, `Tạm dừng vì rời máy`, `Đang hoãn vì toàn màn hình`); lưu cài đặt tự động kèm chữ `Đã lưu` |
| **Pre-break Toast** | Không hiện cho tới khi nhận xong `TimerSnapshot` | — | Tự ẩn an toàn nếu mất trạng thái `pre_break` | Đếm ngược `10s → 1s` + 2 nút `Hoãn 5p`, `Nghỉ ngay` |
| **Break Overlay** | Hiện nền tối dịu trước khi mount SVG (`<100ms`) | — | Nếu Web Audio bị chặn/lỗi thiết bị: bỏ qua im lặng; nếu mất kết nối: watchdog Main process tự đóng | Chuyển mượt 3 nhịp (`intro` → `look_away` → `exercise` → `complete`) |

---

## 7. Non-Goals (Cố tình bỏ qua ở v1)
- Không làm cơ sở dữ liệu SQLite, không lưu lịch sử nghỉ hay biểu đồ streak.
- Không phủ overlay lên nhiều màn hình cùng lúc (chỉ màn hình chính ở v1).
- Không dùng webcam/AI nhận diện hướng nhìn mắt thật.
- Không có đăng nhập, tài khoản hay đồng bộ cloud.
- Không có giao diện sửa/thêm câu nhắc tùy chỉnh trên UI (8 câu đã chốt cứng trong hằng số v1).
- Không hỗ trợ macOS / Linux và không có auto-updater trực tuyến.

---

## 8. Acceptance Checklist (Soát từng dòng)
- [ ] App khởi động gọn vào Windows System Tray, đóng cửa sổ chính không thoát app, không mở được 2 instance cùng lúc.
- [ ] Menu System Tray hiện đúng đồng hồ còn lại và hoạt động đủ 5 thao tác (*Nghỉ ngay*, *Hoãn*, *Tạm dừng/Tiếp tục*, *Mở Dashboard*, *Thoát*).
- [ ] Pre-break Toast trượt nhẹ góc dưới phải trước 10s, **không cướp focus** khi đang gõ chữ.
- [ ] Nhịp 0 (3s): Pill trên chỉ ghi `EYE RESCUE`, con mắt khổng lồ mở to, chỉ hiện **1 câu duy nhất** xoay vòng không trùng liên tiếp trong đúng 8 câu verbatim đã chốt.
- [ ] Nhịp 1 (20s): Tiêu đề sạch `Nhìn ra xa ngoài cửa sổ (~6m)` (không có câu phụ bên dưới), đếm ngược mượt và kêu *ting* nhẹ khi hết 20s.
- [ ] Nhịp 2: Chạy đủ 6 quỹ đạo toán học (`Xoay tròn`, `Liếc ngang`, `Liếc dọc`, `Số 8 ngang`, `Ziczac`, `Xoắn ốc`) với đồng tử con mắt và chấm sáng dẫn đường khớp nhau 100% ở `60fps`, đảo chiều đúng ở 50% cho các bài 2 chiều.
- [ ] Nút **“Tập đủ 6 bài”** chạy đủ 6 bài liên tiếp kèm chỉ số `1 / 6` … `6 / 6`; chip chọn bài + nút **“Tập bài đã chọn”** hoạt động chính xác.
- [ ] Chế độ Linh hoạt có nút `Hoãn 5 phút` và `Giữ 2s để bỏ qua` (thả sớm reset về 0%); Chế độ Ép nghỉ khóa nút bỏ qua/Alt+F4 và thoát được bằng `Ctrl + Shift + Alt + E`.
- [ ] Cả 4 tính năng chạy ngầm (*Tự dừng khi rời máy*, *Tự hoãn khi mở app toàn màn hình*, *Âm thanh nhắc + âm lượng*, *Tự khởi động Windows*) đều có công tắc hoạt động thật trong Settings.
- [ ] Light / Dark mode chuyển đổi mượt, overlay luôn giữ nền tối dịu bảo vệ mắt.
- [ ] File `settings.json` hỏng tự phục hồi an toàn mà không crash app.
- [ ] Gỡ cài đặt hoạt động mượt cho cả bản Setup (gọi trình gỡ cài đặt NSIS + xóa dữ liệu/startup) và bản Portable (tắt startup, xóa `%APPDATA%\eye-rescue`, mở thư mục chứa file `.exe` và thoát app; có xác nhận 2 bước trên UI).
- [ ] Đóng gói được file `.exe` Windows chạy offline hoàn toàn và vượt qua toàn bộ bộ test (Unit + Playwright E2E + Security Audit).
