mod go2rtc;
mod storage;
mod url_utils;

use go2rtc::Go2RtcManager;
use serde::Deserialize;
use std::sync::Mutex;
use storage::{Camera, CameraStore};
use tauri::{Manager, State};
use url_utils::normalize_stream_url;
use uuid::Uuid;

struct AppState {
    store: CameraStore,
    cameras: Mutex<Vec<Camera>>,
    engine: Go2RtcManager,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CameraInput {
    name: String,
    url: String,
    sub_url: Option<String>,
    protocol: Option<String>,
    enabled: Option<bool>,
}

#[tauri::command]
fn get_stream_base_url(state: State<AppState>) -> String {
    state.engine.base_url()
}

#[tauri::command]
fn list_cameras(state: State<AppState>) -> Result<Vec<Camera>, String> {
    let cams = state
        .cameras
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;
    Ok(cams.clone())
}

#[tauri::command]
fn add_camera(input: CameraInput, state: State<AppState>) -> Result<Camera, String> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err("Camera name cannot be empty".to_string());
    }

    // Validate URLs before saving
    normalize_stream_url(&input.url)?;
    let sub_url = input
        .sub_url
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    if let Some(ref sub) = sub_url {
        normalize_stream_url(sub)?;
    }

    let mut cams = state
        .cameras
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;

    let next_order = cams.iter().map(|c| c.order).max().map_or(0, |m| m + 1);
    let camera = Camera {
        id: Uuid::new_v4().simple().to_string()[..12].to_string(),
        name: name.to_string(),
        url: input.url.trim().to_string(),
        sub_url,
        protocol: input.protocol.unwrap_or_else(|| "auto".to_string()),
        enabled: input.enabled.unwrap_or(true),
        order: next_order,
    };

    state.engine.sync_camera(&camera)?;
    cams.push(camera.clone());
    state.store.save(&cams)?;
    Ok(camera)
}

#[tauri::command]
fn update_camera(id: String, input: CameraInput, state: State<AppState>) -> Result<Camera, String> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err("Camera name cannot be empty".to_string());
    }

    normalize_stream_url(&input.url)?;
    let sub_url = input
        .sub_url
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    if let Some(ref sub) = sub_url {
        normalize_stream_url(sub)?;
    }

    let mut cams = state
        .cameras
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;

    let cam = cams
        .iter_mut()
        .find(|c| c.id == id)
        .ok_or_else(|| format!("Camera '{id}' not found"))?;

    cam.name = name.to_string();
    cam.url = input.url.trim().to_string();
    cam.sub_url = sub_url;
    if let Some(proto) = input.protocol {
        cam.protocol = proto;
    }
    if let Some(enabled) = input.enabled {
        cam.enabled = enabled;
    }

    let updated = cam.clone();
    state.engine.sync_camera(&updated)?;
    state.store.save(&cams)?;
    Ok(updated)
}

#[tauri::command]
fn delete_camera(id: String, state: State<AppState>) -> Result<(), String> {
    let mut cams = state
        .cameras
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;

    let prev_len = cams.len();
    cams.retain(|c| c.id != id);
    if cams.len() == prev_len {
        return Err(format!("Camera '{id}' not found"));
    }

    for (idx, cam) in cams.iter_mut().enumerate() {
        cam.order = idx;
    }

    state.engine.remove_camera(&id)?;
    state.store.save(&cams)?;
    Ok(())
}

#[tauri::command]
fn reorder_cameras(ordered_ids: Vec<String>, state: State<AppState>) -> Result<Vec<Camera>, String> {
    let mut cams = state
        .cameras
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;

    for (idx, id) in ordered_ids.iter().enumerate() {
        if let Some(cam) = cams.iter_mut().find(|c| &c.id == id) {
            cam.order = idx;
        }
    }
    cams.sort_by_key(|c| c.order);
    state.store.save(&cams)?;
    Ok(cams.clone())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?;

            let store = CameraStore::new(&app_dir)?;
            let cameras = store.load()?;
            let engine = Go2RtcManager::start(&app_dir)?;

            for cam in &cameras {
                let _ = engine.sync_camera(cam);
            }

            app.manage(AppState {
                store,
                cameras: Mutex::new(cameras),
                engine,
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                if let Some(state) = window.try_state::<AppState>() {
                    state.engine.shutdown();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_stream_base_url,
            list_cameras,
            add_camera,
            update_camera,
            delete_camera,
            reorder_cameras
        ])
        .run(tauri::generate_context!())
        .expect("error while running notcam");
}
