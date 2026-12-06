mod go2rtc;
mod storage;
mod url_utils;

use go2rtc::Go2RtcManager;
use serde::Deserialize;
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use storage::{Camera, CameraStore};
use tauri::{AppHandle, Manager, State};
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

fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.') {
                c
            } else {
                '_'
            }
        })
        .collect();
    let trimmed = cleaned.trim_matches('.');
    if trimmed.is_empty() {
        "capture.bin".to_string()
    } else {
        trimmed.to_string()
    }
}

fn resolve_media_dir(app: &AppHandle, kind: &str) -> Result<PathBuf, String> {
    let base = match kind {
        "recordings" => app
            .path()
            .video_dir()
            .or_else(|_| app.path().app_data_dir()),
        _ => app
            .path()
            .picture_dir()
            .or_else(|_| app.path().app_data_dir()),
    }
    .map_err(|e| format!("Failed to resolve media directory: {e}"))?;

    let dir = base.join("notcam");
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create media folder: {e}"))?;
    Ok(dir)
}

#[tauri::command]
fn save_snapshot(app: AppHandle, filename: String, bytes: Vec<u8>) -> Result<String, String> {
    let dir = resolve_media_dir(&app, "snapshots")?;
    let path = dir.join(sanitize_filename(&filename));
    fs::write(&path, bytes).map_err(|e| format!("Failed to save snapshot: {e}"))?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn save_recording(app: AppHandle, filename: String, bytes: Vec<u8>) -> Result<String, String> {
    let dir = resolve_media_dir(&app, "recordings")?;
    let path = dir.join(sanitize_filename(&filename));
    fs::write(&path, bytes).map_err(|e| format!("Failed to save recording: {e}"))?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn open_media_folder(app: AppHandle, kind: String) -> Result<(), String> {
    let dir = resolve_media_dir(&app, &kind)?;
    #[cfg(target_os = "windows")]
    Command::new("explorer")
        .arg(&dir)
        .spawn()
        .map_err(|e| format!("Failed to open folder: {e}"))?;
    #[cfg(target_os = "macos")]
    Command::new("open")
        .arg(&dir)
        .spawn()
        .map_err(|e| format!("Failed to open folder: {e}"))?;
    #[cfg(all(unix, not(target_os = "macos")))]
    Command::new("xdg-open")
        .arg(&dir)
        .spawn()
        .map_err(|e| format!("Failed to open folder: {e}"))?;
    Ok(())
}

#[tauri::command]
fn import_cameras(inputs: Vec<CameraInput>, state: State<AppState>) -> Result<Vec<Camera>, String> {
    if inputs.is_empty() {
        return Err("No cameras found in import file".to_string());
    }

    let mut prepared = Vec::with_capacity(inputs.len());
    for input in inputs {
        let name = input.name.trim();
        if name.is_empty() {
            return Err("Imported camera name cannot be empty".to_string());
        }
        normalize_stream_url(&input.url)?;
        let sub_url = input
            .sub_url
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        if let Some(ref sub) = sub_url {
            normalize_stream_url(sub)?;
        }
        prepared.push((
            name.to_string(),
            input.url.trim().to_string(),
            sub_url,
            input.protocol.unwrap_or_else(|| "auto".to_string()),
            input.enabled.unwrap_or(true),
        ));
    }

    let mut cams = state
        .cameras
        .lock()
        .map_err(|_| "State lock poisoned".to_string())?;

    let mut next_order = cams.iter().map(|c| c.order).max().map_or(0, |m| m + 1);
    for (name, url, sub_url, protocol, enabled) in prepared {
        let camera = Camera {
            id: Uuid::new_v4().simple().to_string()[..12].to_string(),
            name,
            url,
            sub_url,
            protocol,
            enabled,
            order: next_order,
        };
        next_order += 1;
        state.engine.sync_camera(&camera)?;
        cams.push(camera);
    }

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
            reorder_cameras,
            save_snapshot,
            save_recording,
            open_media_folder,
            import_cameras
        ])
        .run(tauri::generate_context!())
        .expect("error while running notcam");
}
