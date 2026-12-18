use hidapi::{HidApi, HidDevice};
use std::sync::Mutex;

const VID: u16 = 0x320F; // Rainy75: wired PID 0x5055, 2.4G dongle 0x5088
const USAGE_PAGE: u16 = 0xFF60; // VIA raw HID

#[derive(Default)]
pub struct Keyboard(Mutex<Option<(HidDevice, u16)>>); // device + product id

fn open() -> Result<(HidDevice, u16), String> {
    let api = HidApi::new().map_err(|e| e.to_string())?;
    let info = api
        .device_list()
        .find(|d| d.vendor_id() == VID && d.usage_page() == USAGE_PAGE)
        .ok_or("Không tìm thấy Rainy75 (cắm dây USB; Linux cần udev rule)")?;
    Ok((info.open_device(&api).map_err(|e| e.to_string())?, info.product_id()))
}

impl Keyboard {
    /// Product id of the keyboard (0x5055 wired, 0x5088 2.4G dongle), opening it if needed.
    pub fn pid(&self) -> Result<u16, String> {
        let mut slot = self.0.lock().unwrap();
        if slot.is_none() {
            *slot = Some(open()?);
        }
        Ok(slot.as_ref().unwrap().1)
    }

    /// One VIA request/response: 32 bytes out, 32 bytes back. Reopens on next call after any error (unplug).
    pub fn send(&self, data: &[u8]) -> Result<Vec<u8>, String> {
        let mut slot = self.0.lock().unwrap();
        if slot.is_none() {
            *slot = Some(open()?);
        }
        let dev = &slot.as_ref().unwrap().0;
        let mut report = [0u8; 33]; // report id 0 + payload
        let n = data.len().min(32);
        report[1..1 + n].copy_from_slice(&data[..n]);
        let mut buf = vec![0u8; 32];
        let res = dev
            .write(&report)
            .and_then(|_| dev.read_timeout(&mut buf, 1000))
            .map_err(|e| e.to_string())
            .and_then(|got| if got == 0 { Err("HID timeout".into()) } else { Ok(buf) });
        if res.is_err() {
            *slot = None;
        }
        res
    }
}
