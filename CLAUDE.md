# CLAUDE.md — Eye Rescue

Eye Rescue là ứng dụng desktop Windows chạy ngầm ở System Tray nhắc nghỉ mắt định kỳ 20-20-20 và hiển thị con mắt vector khổng lồ hướng dẫn tập mắt 6 quỹ đạo. Ứng dụng hoạt động 100% offline, không đăng nhập, lưu cấu hình vào JSON local và đóng gói `.exe`.

## Tech Stack
- **Runtime:** Node.js `v24.21.0`, Electron `45.x`, `electron-vite`
- **Frontend:** React `19.x`, TypeScript `5.8`, Tailwind CSS `4.x`, `lucide-react`, `@fontsource/*` (bundle font offline)
- **Validation & Testing:** `zod 4.x`, `vitest 5.x`, `@playwright/test`, `eslint 9.x`
- **Packaging:** `electron-builder 26.x` (Windows x64 portable + NSIS installer)

## Commands
- `npm run dev` — Chạy app Electron chế độ phát triển có HMR
- `npm run build` — Build 3 bundle (`out/main`, `out/preload`, `out/renderer`)
- `npm run typecheck` — Kiểm tra TypeScript cho cả `tsconfig.node.json` và `tsconfig.web.json`
- `npm run lint` — Chạy ESLint toàn repo
- `npm test` — Chạy bộ Unit Test (Vitest) trong `tests/unit/`
- `npm run test:e2e` — Chạy Playwright E2E trên app Electron đã build
- `npm run dist:win` — Build và đóng gói `.exe` Windows vào thư mục `dist/`

## Kiến trúc
- `docs/` — Nguồn chân lý tài liệu: `prd-eye-rescue.md`, `design-brief.md`, `spec-eye-rescue.md`, `plan-eye-rescue.md`.
- `src/shared/` — Mã thuần dùng chung cho Main/Preload/Renderer: `types.ts`, `schema.ts` (Zod), `constants.ts` (8 câu nhắc verbatim + 6 bài tập), `trajectories.ts` (hàm toán học 6 quỹ đạo).
- `src/main/` — Tiến trình chính Electron: quản lý cửa sổ, `settingsStore.ts` (JSON ghi nguyên tử), `timerEngine.ts` (máy trạng thái chống drift), `trayManager.ts`, `osIntegration.ts` (idle/fullscreen/startup), `ipcHandlers.ts`.
- `src/preload/` — Cầu nối bảo mật `contextBridge` chỉ lộ `window.eyeRescue` có kiểu chặt.
- `src/renderer/` — Giao diện React đa view theo hash route (`#dashboard`, `#toast`, `#overlay`), component SVG con mắt & quỹ đạo 60fps, Web Audio synth.
- `tests/unit/` & `tests/e2e/` — Unit test thuần (Vitest) và kiểm thử đầu-cuối (Playwright).

## Code Conventions
- Dùng TypeScript `strict: true`; không dùng `any`.
- Mọi IPC channel trả về `IpcResult<T>` thống nhất và validate input ở Main bằng `zod`.
- Đồng tử con mắt (`GiantEyeSVG`) và chấm dẫn đường (`TrajectoryGuideSVG`) phải đọc từ cùng 1 hàm `evaluateTrajectory()` trong `src/shared/trajectories.ts`.
- Mọi đồng hồ đếm ngược dùng font monospace với `tabular-nums` để tránh rung layout.
- Không gọi CDN/tài nguyên mạng ngoài trong renderer; mọi font, icon, âm thanh phải hoạt động 100% offline.

## Luật cứng (Không được phá nếu chưa hỏi)
- KHÔNG tắt `contextIsolation: true`, `sandbox: true` hoặc bật `nodeIntegration: true` trên bất kỳ `BrowserWindow` nào.
- KHÔNG lộ trực tiếp `ipcRenderer` ra `window` ở preload.
- KHÔNG thay đổi nội dung verbatim của 8 câu nhắc đã duyệt trong `src/shared/constants.ts`.
- KHÔNG bỏ tổ hợp phím thoát khẩn cấp `Ctrl+Shift+Alt+E` hoặc watchdog tự đóng overlay trong Strict Mode.
- KHÔNG thêm native C++ addon (`node-gyp`) để tránh gãy build trên máy Windows không có C++ Build Tools.
- KHÔNG sửa lệch hành vi trong `docs/spec-eye-rescue.md` trước khi cập nhật spec và xin xác nhận.

## Các bẫy dễ dính tuần đầu
- **Drift timer:** Không giảm `remainingSeconds` theo số lần tick `setInterval`; luôn tính từ `targetEndTimestamp - Date.now()`.
- **Pre-break Toast cướp focus:** Luôn tạo Toast với `focusable: false` và mở bằng `win.showInactive()`.
- **Fullscreen Windows check:** Phải có timeout cứng (`1500ms`) và fail-open về `false` để không treo vòng lặp timer; chạy PowerShell với `-WindowStyle Hidden -NoProfile`.
- **Playwright trên Electron:** Chạy `npm run build` trước khi chạy `npm run test:e2e` và truyền biến môi trường `EYE_RESCUE_TEST_USER_DATA` để test tách biệt hoàn toàn với `settings.json` thật của người dùng.
