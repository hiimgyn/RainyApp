#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod hid;

#[tauri::command]
fn hid_send(kb: tauri::State<hid::Keyboard>, data: Vec<u8>) -> Result<Vec<u8>, String> {
    kb.send(&data)
}

#[tauri::command]
fn hid_pid(kb: tauri::State<hid::Keyboard>) -> Result<u16, String> {
    kb.pid()
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build()) // checks GitHub Releases' latest.json
        .plugin(tauri_plugin_process::init()) // relaunch after an update
        .manage(hid::Keyboard::default())
        .invoke_handler(tauri::generate_handler![hid_send, hid_pid])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
