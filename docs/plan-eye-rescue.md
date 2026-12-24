# Ultra Plan & Kế Hoạch Triển Khai — Eye Rescue (Prompt 03 & Prompt 06)

> **Trạng thái:** Chế độ Plan Mode — chưa viết mã nguồn ứng dụng. Dừng chờ bạn duyệt kế hoạch và nói **"Go"** trước khi đụng vào code.

---

## 1. Hiện trạng Workspace & Cấu trúc File dự kiến

### File hiện có trong repo
- [15-prompt-vibe-coding.md](file:///E:/Vibe%20Projects/eye-rescue/15-prompt-vibe-coding.md) — Bộ 15 prompt quy trình vibe coding làm khung triển khai.
- [prd-eye-rescue.md](file:///E:/Vibe%20Projects/eye-rescue/docs/prd-eye-rescue.md) — Bản PRD sản phẩm v1 đã duyệt.
- [design-brief.md](file:///E:/Vibe%20Projects/eye-rescue/docs/design-brief.md) — Design Brief UI/UX & motion đã đồng bộ với mockup Stitch.
- [spec-eye-rescue.md](file:///E:/Vibe%20Projects/eye-rescue/docs/spec-eye-rescue.md) — Spec kỹ thuật, hành vi, IPC contract & công thức 6 quỹ đạo.

### Cấu trúc file ứng dụng sẽ tạo (1 dòng / file)
- `CLAUDE.md` — Tài liệu luật cứng, lệnh dev/build/test/lint và kiến trúc repo (Prompt 02).
- `package.json`, `electron.vite.config.ts`, `tsconfig*.json`, `electron-builder.yml` — Cấu hình dự án Electron + Vite + TypeScript + đóng gói `.exe` Windows.
- `src/shared/types.ts` — Kiểu TypeScript dùng chung cho Settings, TimerSnapshot, BreakSession, IPC.
- `src/shared/schema.ts` — Schema Zod xác thực `settings.json` và payload IPC.
- `src/shared/constants.ts` — Bộ 8 câu nhắc verbatim, metadata 6 bài tập và giá trị mặc định.
- `src/shared/trajectories.ts` — Hàm toán học thuần 6 quỹ đạo mắt + đường SVG tương ứng.
- `src/main/index.ts` — Điểm vào Electron Main, single-instance lock, quản lý 3 cửa sổ (Dashboard, Toast, Overlay) và global shortcut khẩn cấp.
- `src/main/settingsStore.ts` — Đọc/ghi nguyên tử `settings.json` và phục hồi khi file hỏng.
- `src/main/timerEngine.ts` — Máy trạng thái bộ đếm chống drift, luân phiên bài tập/câu nhắc, watchdog chống kẹt overlay.
- `src/main/trayManager.ts` — Icon System Tray, tooltip đếm ngược và menu chuột phải.
- `src/main/osIntegration.ts` — Theo dõi idle/lock/sleep (`powerMonitor`), kiểm tra app fullscreen Windows (`SHQueryUserNotificationState`), đồng bộ khởi động Windows.
- `src/main/ipcHandlers.ts` — Đăng ký toàn bộ IPC channel có validate Zod.
- `src/preload/index.ts` — Cầu nối `contextBridge` chỉ lộ API typed `window.eyeRescue`.
- `src/renderer/components/GiantEyeSVG.tsx` — Con mắt vector nhiều lớp có 4 biểu cảm (`alert`, `relax`, `track`, `happy`) + chớp mắt tự nhiên.
- `src/renderer/components/TrajectoryGuideSVG.tsx` — Đường quỹ đạo mũi tên + chấm sáng dẫn mắt 60fps đồng bộ với đồng tử.
- `src/renderer/utils/audioSynth.ts` — Bộ tổng hợp âm thanh Web Audio dịu tai (`break-start`, `look-away-done`, `break-complete`).
- `src/renderer/pages/DashboardPage.tsx` — Cửa sổ chính 3 tab (Tổng quan & Tập sâu với nút *Tập đủ 6 bài*, Bộ đếm & Bài tập, Chạy ngầm & Giao diện + Light/Dark mode).
- `src/renderer/pages/PreBreakToastPage.tsx` — Toast cảnh báo T-10s góc dưới phải.
- `src/renderer/pages/BreakOverlayPage.tsx` — Fullscreen Break Overlay 3 nhịp + nút `Hoãn 5 phút` & `Giữ 2s để bỏ qua` + chế độ Ép nghỉ.
- `tests/unit/*.test.ts` — Unit test Vitest (schema, settingsStore, timerEngine, trajectories).
- `tests/e2e/*.spec.ts` — E2E test Playwright cho Electron (Prompt 11).

---

## 2. Hành vi hiện tại vs Hành vi mong muốn

- **Hiện tại:** Thư mục `e:\Vibe Projects\eye-rescue` mới chỉ chứa tài liệu định hướng (`15-prompt-vibe-coding.md`, `docs/*`), chưa khởi tạo mã nguồn, chưa có git repo, chưa có bản chạy thử.
- **Mong muốn:** Một ứng dụng desktop Windows hoàn chỉnh chạy ẩn dưới System Tray, tự đếm chu kỳ làm việc có nhận biết rời máy & app toàn màn hình, nhắc trước 10s không cướp focus, bung overlay con mắt khổng lồ 3 nhịp mượt 60fps với đủ 6 quỹ đạo tập mắt, cho phép tập sâu 6 bài & tùy chỉnh mọi thông số qua UI Sáng/Tối, lưu JSON an toàn, đóng gói được `.exe` chạy offline và được kiểm chứng bằng Unit test + Playwright E2E + Security Audit.

---

## 3. So sánh 3 hướng kiến trúc & Lựa chọn

| Tiêu chí | **Hướng A (Đề xuất):** `electron-vite` + React 19 + TS + Tailwind + Zod + Web Audio + Win32 PowerShell helper + `electron-builder` | **Hướng B:** `Electron Forge` + Native C++ addon (`active-win` / `node-gyp`) | **Hướng C:** Vite tự nối thủ công + file `.mp3` + Electron API thuần (không gọi Win32) |
| --- | --- | --- | --- |
| **Độ phức tạp** | Trung bình — chuẩn cộng đồng Electron hiện đại, cấu hình 1 file `electron.vite.config.ts` cho cả Main/Preload/Renderer | Cao — cài đặt native build chain (`node-gyp`, Visual Studio C++ Build Tools) rất dễ lỗi trên Windows | Thấp lúc đầu, cao về sau khi đóng gói `.exe` và đồng bộ preload/HMR |
| **Rủi ro** | Thấp — chạy thẳng bằng Node 24 có sẵn trên máy; Win32 check có timeout & fail-open | Cao — hay hỏng biên dịch addon khi nâng Electron hoặc máy thiếu C++ Build Tools | Cao ở tính năng *Tự hoãn toàn màn hình* (Electron không có API đọc app fullscreen ngoài) |
| **Phạm vi ảnh hưởng** | Bao phủ 100% Spec (kể cả Playwright E2E & `.exe` portable/installer) | Nặng bảo trì và chậm CI/build | Thiếu tính năng lõi hoặc phát hiện fullscreen thiếu chính xác |

### Quyết định (3 dòng)
Chọn **Hướng A** vì máy hiện chỉ có Node.js `v24.21.0` (không có Rust/C++ Build Tools), nên tránh hoàn toàn native C++ addon giúp loại bỏ 90% rủi ro hỏng build trên Windows. `electron-vite` tách rõ 3 bundle `main / preload / renderer` giúp bảo mật Electron và tích hợp Playwright E2E gọn gàng. Kết hợp `SHQueryUserNotificationState` (chuẩn Win32 của Windows cho DND/fullscreen/game/trình chiếu) + Web Audio API giúp app nhẹ, không phụ thuộc tài sản ngoài và hoạt động 100% offline.

---

## 4. Vùng nhạy cảm cần bạn duyệt riêng
1. **Tự khởi động cùng Windows (`app.setLoginItemSettings`):** Ghi mục khởi động người dùng hiện tại (HKCU Run — không cần quyền Admin), có công tắc tắt ngay trong UI.
2. **Kiểm tra ứng dụng toàn màn hình trên Windows:** Gọi 1 câu lệnh PowerShell nhỏ chỉ đọc API chuẩn `shell32.dll::SHQueryUserNotificationState` (chỉ đọc trạng thái `QUNS_RUNNING_D3D_FULL_SCREEN` / `QUNS_BUSY` / `QUNS_PRESENTATION_MODE`, KHÔNG đọc tiêu đề cửa sổ, KHÔNG chụp màn hình, KHÔNG gửi dữ liệu ra ngoài).
3. **Bảo mật Electron & Ghi ổ đĩa:** Bật cứng `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; chỉ ghi file duy nhất trong `%APPDATA%\eye-rescue\settings.json`.

---

## 5. Chuỗi bước triển khai đánh số (Đặt rủi ro cao lên trước — App build & chạy được sau MỖI bước)

> Quy tắc Prompt 06: Thực hiện từng bước một, kiểm chứng chạy được ngay sau mỗi bước, và **dừng chờ bạn nói "Go"** giữa các bước (hoặc bạn có thể cho phép chạy gộp nhóm bước nếu muốn).

### Bước 1 `[S]` — Khởi tạo khung `electron-vite` + React + Tailwind + `CLAUDE.md` (Prompt 02)
- **Dependency mới:** `electron`, `electron-vite`, `vite`, `react`, `react-dom`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `zod`, `lucide-react`, `vitest`, `eslint`, `@playwright/test`, `electron-builder`.
- **File tạo:** `package.json`, `electron.vite.config.ts`, `tsconfig*.json`, `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/*` (khung cơ bản với font & token màu từ Stitch `DESIGN.md`), `CLAUDE.md`, `.gitignore`, khởi tạo `git init`.
- **Cách kiểm chứng:** `npm run typecheck`, `npm run build` xanh 100%, chạy `npm run dev` mở được cửa sổ Eye Rescue với `contextIsolation: true`.

### Bước 2 `[M]` *(Rủi ro cao nhất lên trước)* — Tích hợp Windows OS & System Tray
- **File tạo/sửa:** `src/main/osIntegration.ts`, `src/main/trayManager.ts`, `src/main/index.ts`, icon Tray PNG/SVG tự sinh sạch.
- **Thay đổi:** Single-instance lock; System Tray + menu chuột phải đầy đủ; kiểm tra app toàn màn hình Windows qua `SHQueryUserNotificationState` (kèm timeout 1.5s & fail-open); theo dõi `powerMonitor` (`idle`, `lock-screen`, `unlock-screen`, `suspend`, `resume`); đồng bộ `launchAtStartup`.
- **Cách kiểm chứng:** Chạy app → đóng cửa sổ thấy thu vào Tray; mở instance 2 thấy focus lại cửa sổ cũ; chạy script kiểm thử hàm `isFullscreenAppActive()` trả đúng `false` khi dùng thường và `true` khi mở video/app fullscreen.

### Bước 3 `[M]` *(Rủi ro logic lõi)* — Settings Store, Timer State Machine & Typed IPC Bridge
- **File tạo/sửa:** `src/shared/types.ts`, `src/shared/schema.ts`, `src/shared/constants.ts`, `src/main/settingsStore.ts`, `src/main/timerEngine.ts`, `src/main/ipcHandlers.ts`, `src/preload/index.ts`, `tests/unit/settingsStore.test.ts`, `tests/unit/timerEngine.test.ts`.
- **Thay đổi:** Đọc/ghi nguyên tử `settings.json` + phục hồi file hỏng; máy trạng thái đồng hồ chống drift + xoay vòng 8 câu nhắc & 6 bài tập không trùng liền nhau + xử lý idle/fullscreen defer; toàn bộ IPC channel có validate Zod.
- **Cách kiểm chứng:** `npm test` (Vitest) xanh 100% mọi case (happy path, file JSON hỏng, tắt cả 2 bước bị chặn, idle reset, fullscreen defer, strict mode chặn skip); `npm run build` xanh.

### Bước 4 `[M]` *(Trái tim trải nghiệm)* — Trajectory Math Engine, GiantEyeSVG, TrajectoryGuideSVG & Web Audio
- **File tạo/sửa:** `src/shared/trajectories.ts`, `src/renderer/components/GiantEyeSVG.tsx`, `src/renderer/components/TrajectoryGuideSVG.tsx`, `src/renderer/utils/audioSynth.ts`, `tests/unit/trajectories.test.ts`.
- **Thay đổi:** Cài đặt đủ 6 hàm quỹ đạo chuẩn hóa (`circle`, `horizontal`, `vertical`, `figure8`, `zigzag`, `spiral`), vẽ con mắt mascot nhiều lớp đúng phong cách Stitch với 4 biểu cảm + chớp mắt tự nhiên, bản đồ mũi tên + chấm sáng phát quang chạy `requestAnimationFrame` 60fps đồng bộ tuyệt đối với đồng tử, âm thanh Web Audio êm tai.
- **Cách kiểm chứng:** Unit test xác nhận mọi quỹ đạo nằm trong biên `[-1, 1]` và đảo chiều đúng tại `p = 0.5`; mở trang xem trước nội bộ trong app thấy con mắt liếc mượt cả 6 bài & nghe được 3 tiếng chuông.

### Bước 5 `[M]` — Fullscreen Break Overlay (3 nhịp + Tập đủ 6 bài + Strict Mode)
- **File tạo/sửa:** `src/renderer/pages/BreakOverlayPage.tsx`, `src/renderer/components/HoldToSkipButton.tsx`, `src/main/index.ts` (quản lý cửa sổ Overlay, chặn Alt+F4 khi Strict Mode, globalShortcut `Ctrl+Shift+Alt+E`, watchdog tự đóng).
- **Thay đổi:** Kết nối trọn luồng Nhịp 0 (chỉ pill `EYE RESCUE` + 1 câu bựa) → Nhịp 1 (`Nhìn ra xa ngoài cửa sổ (~6m)` + vòng đếm 20s + tiếng *ting*) → Nhịp 2 (tập 1 bài xoay vòng hoặc chuỗi **Tập đủ 6 bài** / bài đã chọn) → Nhịp Hoàn thành (mắt cười híp mắt).
- **Cách kiểm chứng:** Bấm `Nghỉ ngay` từ Tray chạy trọn 3 nhịp; thử `Giữ 2s để bỏ qua` (thả ở 1s reset về 0%, giữ đủ 2s đóng); bật Strict Mode xác nhận nút bỏ qua ẩn và `Ctrl+Shift+Alt+E` thoát ngay.

### Bước 6 `[S]` — Pre-break Toast Window (Cảnh báo trước 10s không cướp focus)
- **File tạo/sửa:** `src/renderer/pages/PreBreakToastPage.tsx`, `src/main/index.ts`.
- **Thay đổi:** Cửa sổ nhỏ góc dưới phải `340×88px`, `transparent`, `alwaysOnTop`, `focusable: false` (`showInactive()`), hiện đếm ngược 10s + nút `Nghỉ ngay` & `Hoãn 5p`.
- **Cách kiểm chứng:** Đặt chu kỳ ngắn 1 phút, đang gõ văn bản ở Notepad → Toast trượt lên góc dưới phải mà con trỏ gõ chữ KHÔNG bị mất focus; bấm `Hoãn 5p` và `Nghỉ ngay` đều phản hồi chuẩn.

### Bước 7 `[M]` — Main Dashboard & Settings UI (Khớp Stitch Design + Light/Dark Mode)
- **File tạo/sửa:** `src/renderer/pages/DashboardPage.tsx`, `src/renderer/components/Sidebar.tsx`, `src/renderer/components/DeepPracticeCard.tsx`, `src/renderer/components/SettingsPanels.tsx`, `src/renderer/styles/tokens.css`.
- **Thay đổi:** Dựng chuẩn 3 tab (*Tổng quan & Tập sâu* có nút **Tập đủ 6 bài** + 6 chip quỹ đạo + `Tập bài đã chọn`; *Bộ đếm & Bài tập*; *Chạy ngầm & Giao diện* có đủ 5 công tắc + thanh âm lượng + nút nghe thử + đổi Light/Dark mode + banner khôi phục nếu file JSON lỗi).
- **Cách kiểm chứng:** Mở Dashboard kiểm tra trực quan cả Light & Dark mode, đổi từng cài đặt rồi khởi động lại app xác nhận `settings.json` lưu giữ đúng 100%, bấm `Tập đủ 6 bài` và `Tập bài đã chọn` chạy đúng số bài.

### Bước 8 `[M]` — Prompt 09 (Audit Bảo Mật) & Prompt 11 (Playwright E2E Test)
- **File tạo/sửa:** `tests/e2e/eye-rescue.spec.ts`, `playwright.config.ts`, báo cáo audit ngắn + sửa ngay mọi vấn đề bảo mật nếu phát hiện.
- **Thay đổi:** Kiểm toán Electron security (`contextIsolation`, `sandbox`, CSP, IPC Zod validation, `npm audit`, không leak secret); viết & chạy Playwright E2E trên Electron thật (luồng Settings + lỗi validation unhappy path + chạy phiên nghỉ + Hold-to-skip + Tập đủ 6 bài + phục hồi JSON hỏng).
- **Cách kiểm chứng:** Toàn bộ `npm test` (Vitest) + `npm run test:e2e` (Playwright) + `npm audit` xanh và chụp trace/screenshot chỉ khi fail.

### Bước 9 `[S]` — Prompt 12 (Dọn Dead Code) & Đóng gói `.exe` Windows
- **File tạo/sửa:** `electron-builder.yml`, dọn export/CSS/dependency thừa.
- **Thay đổi:** Quét dead code toàn repo, chạy `npm run dist:win` xuất bản portable/installer `.exe` trong `dist/`.
- **Cách kiểm chứng:** Chạy thử trực tiếp file `.exe` đã đóng gói (không qua `npm run dev`), kiểm tra chạy ngầm System Tray & overlay offline hoàn chỉnh.

### Bước 10 `[S]` — Prompt 13 (Git Commit chuẩn) + Tùy chọn Prompt 14 (Hooks) & 15 (Skill)
- **Thay đổi:** Chia commit theo Conventional Commits gọn gàng để bạn duyệt từng commit; tùy chọn thêm guardrail hooks (Prompt 14) hoặc skill riêng (Prompt 15) nếu bạn muốn.

---

## 6. Bảng Rủi ro & Cách Rollback chính xác

| Rủi ro | Dấu hiệu / Nguyên nhân | Cách phòng ngừa & Rollback chính xác |
| --- | --- | --- |
| **PowerShell kiểm tra fullscreen chậm hoặc bị policy chặn** | `SHQueryUserNotificationState` mất >1.5s hoặc trả exit code lỗi | Đặt timeout cứng `1500ms`, luôn fail-open (`false`) và cache kết quả 10s. **Rollback:** Tắt backend PowerShell bằng cờ nội bộ về chế độ fallback chỉ dựa trên Electron / tắt tự hoãn, không ảnh hưởng timer chính. |
| **Overlay bị kẹt trong Strict Mode** | Renderer treo hoặc phím tắt khẩn cấp xung đột app khác | Đăng ký cả `globalShortcut` (`Ctrl+Shift+Alt+E`) lẫn listener `before-input-event` trên BrowserWindow + watchdog tự hủy ở Main process sau `duration + 5s`. **Rollback:** Bấm `Ctrl+Shift+Alt+E` hoặc chuột phải Tray → `Thoát hoàn toàn`. |
| **Pre-break Toast cướp focus khi đang gõ/chơi game** | Cửa sổ Electron mới gọi `.show()` mặc định | Dùng `focusable: false` + `win.showInactive()` + `alwaysOnTop: 'floating'`. **Rollback:** Nếu Windows vẫn focus bất thường, chuyển Pre-break sang Native Windows Notification (`new Notification`) trong 1 hàm duy nhất. |
| **Cài dependency hoặc `electron-builder` lỗi trong sandbox mạng** | Cài gói hoặc tải binary Electron bị chặn mạng | Tách riêng lệnh cài gói cần mạng khỏi bước build/test local. **Rollback:** Giữ nguyên `package-lock.json` trước khi đổi và hoàn tác bằng `git checkout -- package.json package-lock.json`. |
| **Đóng gói `.exe` thiếu icon hoặc sai đường dẫn preload** | Đường dẫn tương đối khác giữa `dev` và `asar` | Dùng chuẩn `electron-vite` (`path.join(__dirname, '../preload/index.js')`) và kiểm chứng trực tiếp file `.exe` ở Bước 9. **Rollback:** Chỉnh cấu hình `asarUnpack` / `buildResources` trong `electron-builder.yml` và build lại. |
