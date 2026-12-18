# Rainy75 Config

Thay VIA để remap phím + chỉnh LED cho Wobkey Rainy75 (giao thức VIA v3, raw HID).
Một UI duy nhất trong `web/`, chạy 2 nơi:

- **Desktop (Tauri)**: `web/` → `invoke('hid_send')` → Rust `hidapi` (`src-tauri/src/hid.rs`)
- **Web (domain)**: `web/` → WebHID ngay trong Chrome/Edge (không cần server)

## Chạy desktop
```sh
# Linux, 1 lần: thư viện build Tauri + quyền HID
sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev build-essential
sudo cp 99-rainy75.rules /etc/udev/rules.d/ && sudo udevadm control --reload && sudo udevadm trigger
cargo install tauri-cli --version '^2'
cd src-tauri && cargo tauri dev      # hoặc: cargo tauri build
```

## Web qua domain
Đang chạy tại https://rainy.hiimgyn.cloud (Vercel project `rainyapp`, Root Directory = `web`).
Push lên `main` là Vercel tự deploy.

`web/` là static site; deploy lên bất kỳ host HTTPS nào (WebHID bắt buộc HTTPS, chỉ Chrome/Edge).
Bàn phím phải cắm vào **máy đang mở trình duyệt**. Linux cũng cần udev rule ở trên.
Thử local: `cd web && python3 -m http.server` → http://localhost:8000

## Ghi chú
- Cắm dây USB, chế độ có dây. Firmware phải ở VIA V3 (phím custom "VIA V2 V3").
- `web/layouts/` chứa nguyên 8 file JSON gốc của Wobkey: `{ansi-rgb,ansi-lite,iso,jis}-{usb,24g}.json`
  (cặp USB/2.4G chỉ khác productId 0x5055/0x5088; test kiểm tra điều này). Chọn bản ở menu trên cùng;
  app tự nạp file USB hay 2.4G theo PID khi kết nối; tab Đèn tự ẩn nếu firmware không có RGB (bản Lite).
  Link "Tải file JSON cho VIA" tải đúng file đang dùng để nạp vào usevia.app.
- LED: kênh custom 3 (`qmk_rgb_matrix`): brightness 0–9, effect 0–18, speed 0–4, color [hue, sat]. Bấm "Lưu" để ghi EEPROM.
- Font Be Vietnam Pro (SIL OFL) đóng gói trong `web/fonts/` để chạy offline.
- Test: `node web/via.test.mjs`
