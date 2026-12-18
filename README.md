<div align="center">

<img src="src-tauri/icons/128x128@2x.png" width="112" alt="Rainy75 Config">

# Rainy75 Config

**The missing companion app for the Wobkey Rainy75.**
Remap every key and dial in the RGB lighting, in your browser or as a native desktop app.

[**Open the web app →**](https://rainy.hiimgyn.cloud) &nbsp;·&nbsp; [**Download for desktop**](https://github.com/hiimgyn/RainyApp/releases/latest) &nbsp;·&nbsp; [Tiếng Việt](#tiếng-việt)

![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-6ea8ff)
![Web: Chrome / Edge](https://img.shields.io/badge/web-Chrome%20%7C%20Edge-6ea8ff)
![Desktop: Windows / Linux](https://img.shields.io/badge/desktop-Windows%20%7C%20Linux-6ea8ff)

<img src="docs/screenshots/keys.png" alt="Rainy75 Config showing the live keymap read from a Rainy75, with the keyboard's own purple LED colour glowing behind the board" width="900">

</div>

## Why

The Rainy75 speaks VIA, but using VIA means finding the right JSON definition for your exact model
and connection, then loading it again every time. Rainy75 Config already knows the keyboard:
plug it in, connect, and you're editing.

## Highlights

- **Reads your real keymap.** Connects over raw HID and draws all four layers exactly as they are stored on the keyboard.
- **Click a key, pick a new one.** Letters, F-keys, media, modifiers, layer keys and the Rainy75's own
  keys (Bluetooth 1–3, 2.4G, Win lock, Win/Mac mode, battery check). Changes are written instantly.
- **See every keystroke.** Type on the real keyboard and the matching cap on screen sinks, with a ripple
  in your LED colour spreading out from it. Remapped keys light up where they actually are.
- **Lighting you can see before you save.** 18 effects, brightness, speed and colour. The on-screen board
  glows with the colour and rhythm of the real LEDs.
- **Knows every model.** ANSI RGB, ANSI Lite, ISO and JIS, wired or 2.4G. The connection type is detected
  automatically, and the Lighting tab hides itself on Lite boards.
- **Still want VIA?** One click downloads the exact definition file for your model and connection.
- **English and Tiếng Việt.** Switch anytime; the app remembers your choice.
- **Tiny, private, always current.** No account, no telemetry. The desktop installer is ~3 MB, connects to the
  keyboard on launch, and updates itself when a new release is out (signed, one click).

<table>
<tr>
<td width="50%"><img src="docs/screenshots/typing.png" alt="Typing RAINY on the keyboard: each pressed cap sinks and sends out a ripple in the LED colour"></td>
<td width="50%"><img src="docs/screenshots/lighting.png" alt="Lighting panel with all 18 effects, hue, saturation, brightness and speed"></td>
</tr>
<tr>
<td align="center"><sub>Live typing feedback, ripples in your LED colour</sub></td>
<td align="center"><sub>All 18 effects, hue, saturation, brightness, speed</sub></td>
</tr>
<tr>
<td colspan="2"><img src="docs/screenshots/tieng-viet.png" alt="The same app in Vietnamese at a narrower window size, with the sidebar collapsed to icons"></td>
</tr>
<tr>
<td colspan="2" align="center"><sub>Fully bilingual (English and Tiếng Việt), and the layout adapts to smaller windows</sub></td>
</tr>
</table>

## Get started

### Web app

1. Plug the Rainy75 in with a USB cable (or its 2.4G dongle).
2. Open **[rainy.hiimgyn.cloud](https://rainy.hiimgyn.cloud)** in Chrome or Edge (WebHID is required).
3. Press **Connect keyboard** and pick the Rainy75 in the browser's device list.

### Desktop app

Download the installer from [**Releases**](https://github.com/hiimgyn/RainyApp/releases/latest):
`…_x64-setup.exe` (or `.msi`) for Windows, `.AppImage`, `.deb` or `.rpm` for Linux.
The app checks for new versions on launch and offers to update in place.

To build it yourself ([Tauri](https://tauri.app), needs Rust and Node.js):

```sh
# Linux only, once: Tauri build libraries and HID permission
sudo apt install libwebkit2gtk-4.1-dev libgtk-3-dev librsvg2-dev build-essential
sudo cp 99-rainy75.rules /etc/udev/rules.d/ && sudo udevadm control --reload && sudo udevadm trigger

cd src-tauri
npx @tauri-apps/cli@2 build    # installer in target/release/bundle, or `dev` to run
```

## Supported keyboards

| Model | Layout file | Lighting |
|---|---|---|
| Rainy75 Standard / Pro | ANSI RGB | ✓ |
| Rainy75 Lite | ANSI Lite | none |
| Rainy75 ISO (DE / UK) | ISO | ✓ |
| Rainy75 JIS | JIS | ✓ |

Wired (`0x320F:0x5055`) and 2.4G dongle (`0x320F:0x5088`) are both supported. Bluetooth is not:
the keyboard does not expose VIA over Bluetooth.

## Troubleshooting

- **"VIA v10 is too old…"** Your firmware is in its VIA V2 mode. Press the custom *VIA V2 V3* key
  on the keyboard, then press Connect again. VIA protocol 11 and newer work as they are.
- **"Rainy75 not found" on Linux.** Install the udev rule above, then replug the keyboard.
- **No Lighting tab.** Lite boards have no RGB. If yours does, pick the right model in the top bar.

## Under the hood

One static web UI in [`web/`](web) runs in two places:

- **Web:** the browser talks to the keyboard through WebHID. It's a static site with no backend (deployed from `web/` on every push to `main`).
- **Desktop:** the same UI inside Tauri, with HID handled in Rust by `hidapi` ([`src-tauri/src/hid.rs`](src-tauri/src/hid.rs)).

**Releasing:** bump `version` in `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, commit, then push a
matching tag (`git tag v1.1.0 && git push origin v1.1.0`). [`release.yml`](.github/workflows/release.yml) builds
Windows and Linux, signs the update bundles with the `TAURI_SIGNING_PRIVATE_KEY` secret, and publishes the release
with `latest.json`, which installed apps pick up automatically.

The protocol layer ([`web/via.js`](web/via.js)) is DOM-free and tested in Node: `node web/via.test.mjs`.
To preview the web UI locally: `cd web && python3 -m http.server` → http://localhost:8000.
Lighting uses VIA custom channel 3 (`qmk_rgb_matrix`): brightness 0–9, effect 0–18, speed 0–4, colour as [hue, sat].

## Credits & license

Source code: [GPL-3.0](LICENSE). Third-party files keep their own terms and are not covered by it:
the JSON definitions in `web/layouts/` (Wobkey), `VIA_json/` (from
[testnetjeff/rainy75-via-v3fix](https://github.com/testnetjeff/rainy75-via-v3fix)), and the Be Vietnam Pro font (SIL OFL).
Rainy75 Config is an independent project, not affiliated with Wobkey.

---

## Tiếng Việt

**Rainy75 Config** là ứng dụng đổi phím và chỉnh đèn LED cho bàn phím Wobkey Rainy75. Không cần tìm file JSON cho VIA:
cắm bàn phím, bấm kết nối là chỉnh được ngay.

- Đọc keymap thật từ bàn phím, đủ 4 layer. Bấm vào phím trên hình rồi chọn phím mới, ghi ngay vào bàn phím.
- Có đủ phím riêng của Rainy75: Bluetooth 1–3, 2.4G, khoá phím Win, chế độ Win/Mac, xem pin.
- Gõ phím thật thì phím tương ứng trên màn hình lún xuống, kèm gợn sóng theo màu LED.
- Đèn: 18 hiệu ứng, độ sáng, tốc độ, màu. Hình bàn phím trên màn hình sáng đúng màu LED thật.
- Hỗ trợ ANSI có LED, ANSI Lite, ISO, JIS; tự nhận dây USB hay dongle 2.4G.
- Giao diện tiếng Việt và tiếng Anh, đổi bằng nút VI / EN.

**Dùng trên web:** cắm dây USB hoặc dongle 2.4G, mở [rainy.hiimgyn.cloud](https://rainy.hiimgyn.cloud) bằng Chrome hoặc Edge, bấm *Kết nối bàn phím*.
**Bản desktop:** tải bộ cài ở [Releases](https://github.com/hiimgyn/RainyApp/releases/latest). App tự kết nối khi mở và tự cập nhật khi có bản mới.

Nếu thấy thông báo *"VIA v10 quá cũ…"*, hãy bấm phím custom *VIA V2 V3* trên bàn phím rồi kết nối lại. VIA protocol 11 trở lên dùng được ngay.
