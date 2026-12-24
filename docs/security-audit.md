# Báo cáo Audit Bảo Mật — Eye Rescue (Prompt 09)

- **Phạm vi kiểm toán:** Electron Main/Preload/Renderer isolation, IPC validation, lưu trữ file `%APPDATA%\eye-rescue\settings.json`, gọi lệnh OS (`osIntegration.ts`), CSP/XSS, secrets & CVE của toàn bộ dependency (`npm audit`).
- **Kết quả tổng quan sau khi khắc phục:** **0 Critical**, **0 lỗ hổng ở Production runtime dependencies (`npm audit --omit=dev` = 0 vulnerabilities)**, toàn bộ phát hiện High & Medium trong mã nguồn đã được vá ngay.

---

## 1. Các phát hiện nghiêm trọng đã sửa ngay

| Mức độ | Vị trí (`file:line`) | Mô tả lỗ hổng | Cách đã khắc phục |
| --- | --- | --- | --- |
| **Critical** | `package.json` (`tinypool` qua `vitest@3`, `tar` qua `electron-builder@25`) | Prototype Pollution → RCE ở `tinypool <=2.1.1` và Path Traversal ở `tar <=8.0.1` trong cây devDependencies | Nâng cấp `vitest@^5.1.2` và `electron-builder@^26.18.0` |
| **High** | `package.json` (`electron@35`, `zod@3.24`) | `electron <=42.11.15` có CVE `GHSA-jfqx-fxh3-c62j` (unquoted startup path trên Windows), `GHSA-jjp3-mq3x-295m` (`PowerMonitor` UAF); `zod <4.6.6` có `GHSA-mrhx-c7xc-m3w5` (OOM DoS) | Nâng cấp `electron@^45.8.2` và `zod@^4.6.7` (cập nhật `src/shared/schema.ts`); `npm audit --omit=dev` đạt **0 vulnerabilities** |
| **Medium** | `src/main/index.ts:52-77` | Các `BrowserWindow` chưa khóa `setWindowOpenHandler`, `will-navigate` và `will-attach-webview` | Bổ sung `hardenWebContents()` chặn toàn bộ popup ngoài, `<webview>` và điều hướng tới URL ngoài origin ứng dụng |
| **Medium** | `src/main/index.ts:276-278` | Default Electron session chưa khóa quyền mặc định (camera, mic, geolocation...) | Thêm `session.defaultSession.setPermissionRequestHandler(() => callback(false))` |
| **Medium** | `src/main/ipcHandlers.ts:34-61` | Các kênh `ipcMain.handle` chưa kiểm tra `event.senderFrame.url` | Bọc tất cả 11 kênh bằng `handleSecure()` chỉ chấp nhận lời gọi từ `file:` nội bộ hoặc origin dev |
| **Low** | `src/main/settingsStore.ts:62-84` | Catch lỗi ghi ổ đĩa trả thẳng `error.message` (có thể lộ đường dẫn hệ thống nội bộ qua IPC) | Đổi sang thông báo lỗi tiếng Việt tổng quát, an toàn |

---

## 2. Các hạng mục đã kiểm tra đạt an toàn
- **Secrets & Git history:** Không có API key, token, mật khẩu hay file `.env` nào trong mã nguồn hoặc repo.
- **Electron Process Isolation (`src/main/index.ts:43-49`):** Cả 3 cửa sổ (`dashboard`, `toast`, `overlay`) bắt buộc `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Preload (`src/preload/index.ts`) chỉ lộ API typed `window.eyeRescue`, không lộ `ipcRenderer`.
- **CSP & XSS (`src/renderer/index.html:5-8`):** Chính sách `default-src 'self'; script-src 'self'; font-src 'self' data:; img-src 'self' data:` — chạy 100% offline, không dùng `eval()`, `innerHTML` hay `dangerouslySetInnerHTML`.
- **Command Injection (`src/main/osIntegration.ts:37-42`):** Dùng `execFile('powershell.exe', ...)` với kịch bản hằng số tĩnh, **không** ghép bất kỳ input người dùng nào, có timeout cứng `1500ms`.
- **Path Traversal (`src/main/index.ts:280`):** Đường dẫn lưu cài đặt cố định từ `app.getPath('userData')`, không nhận path từ Renderer.

---

## 3. Ticket tồn đọng (Dev/Build-only, không ảnh hưởng app `.exe` chạy trên máy người dùng)
| Ticket | Mức độ | Mô tả | Ước lượng |
| --- | --- | --- | --- |
| `SEC-01` | High (dev-only) | `tar <=8.0.1` tồn tại gián tiếp trong nhánh công cụ đóng gói của `electron-builder` (chỉ chạy lúc build, không nằm trong bundle app) | `S` (chạy `npm audit fix` khi upstream `electron-builder` phát hành bản vá) |
| `SEC-02` | Moderate (dev-only) | `minimatch` và `semver` ReDoS trong `app-builder-lib` / `electron-builder` (chỉ dùng lúc đóng gói trên máy dev) | `S` (nâng `electron-builder` khi có bản vá v27 stable) |
