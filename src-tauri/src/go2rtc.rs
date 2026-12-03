use crate::storage::Camera;
use crate::url_utils::normalize_stream_url;
use std::fs;
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

pub struct Go2RtcManager {
    pub api_port: u16,
    child: Mutex<Option<Child>>,
}

fn find_free_port() -> Result<u16, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Failed to bind ephemeral port: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Failed to read local port: {e}"))?
        .port();
    Ok(port)
}

fn locate_go2rtc_binary() -> Result<PathBuf, String> {
    let exe_path = std::env::current_exe().map_err(|e| format!("current_exe failed: {e}"))?;
    let exe_dir = exe_path.parent().ok_or("Missing exe parent dir")?;

    let candidates = [
        exe_dir.join("go2rtc.exe"),
        exe_dir.join("go2rtc-x86_64-pc-windows-msvc.exe"),
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("binaries")
            .join("go2rtc-x86_64-pc-windows-msvc.exe"),
    ];

    for path in candidates {
        if path.exists() {
            return Ok(path);
        }
    }

    Err("Could not locate go2rtc sidecar binary".to_string())
}

fn percent_encode_query(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 16);
    for b in s.bytes() {
        let safe = b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~');
        if safe {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

impl Go2RtcManager {
    pub fn start(app_dir: &Path) -> Result<Self, String> {
        fs::create_dir_all(app_dir)
            .map_err(|e| format!("Failed to create app data dir: {e}"))?;

        let api_port = find_free_port()?;
        let webrtc_port = find_free_port()?;
        let config_path = app_dir.join("go2rtc.yaml");

        let config_yaml = format!(
            "api:\n  listen: \"127.0.0.1:{api_port}\"\n  origin: \"*\"\nrtsp:\n  listen: \"\"\nwebrtc:\n  listen: \":{webrtc_port}\"\nlog:\n  level: \"warn\"\n"
        );
        fs::write(&config_path, config_yaml)
            .map_err(|e| format!("Failed to write go2rtc.yaml: {e}"))?;

        let bin_path = locate_go2rtc_binary()?;

        let mut cmd = Command::new(&bin_path);
        cmd.arg("-config")
            .arg(&config_path)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        #[cfg(target_os = "windows")]
        cmd.creation_flags(CREATE_NO_WINDOW);

        let child = cmd
            .spawn()
            .map_err(|e| format!("Failed to start go2rtc ({}): {e}", bin_path.display()))?;

        let manager = Self {
            api_port,
            child: Mutex::new(Some(child)),
        };

        // Wait briefly for go2rtc HTTP API to become ready
        let health_url = format!("http://127.0.0.1:{api_port}/api");
        for _ in 0..25 {
            if ureq::get(&health_url).timeout(Duration::from_millis(200)).call().is_ok() {
                break;
            }
            thread::sleep(Duration::from_millis(80));
        }

        Ok(manager)
    }

    pub fn base_url(&self) -> String {
        format!("http://127.0.0.1:{}", self.api_port)
    }

    pub fn sync_camera(&self, camera: &Camera) -> Result<(), String> {
        if !camera.enabled {
            return self.remove_camera(&camera.id);
        }

        let main_src = normalize_stream_url(&camera.url)?;
        let main_name = format!("cam_{}", camera.id);
        self.put_stream(&main_name, &main_src)?;

        let sub_name = format!("cam_{}_sub", camera.id);
        if let Some(sub) = &camera.sub_url {
            let trimmed = sub.trim();
            if !trimmed.is_empty() {
                let sub_src = normalize_stream_url(trimmed)?;
                self.put_stream(&sub_name, &sub_src)?;
                return Ok(());
            }
        }
        let _ = self.delete_stream(&sub_name);
        Ok(())
    }

    pub fn remove_camera(&self, id: &str) -> Result<(), String> {
        let _ = self.delete_stream(&format!("cam_{id}"));
        let _ = self.delete_stream(&format!("cam_{id}_sub"));
        Ok(())
    }

    fn put_stream(&self, name: &str, src: &str) -> Result<(), String> {
        let url = format!(
            "http://127.0.0.1:{}/api/streams?name={}&src={}",
            self.api_port,
            percent_encode_query(name),
            percent_encode_query(src)
        );
        ureq::put(&url)
            .timeout(Duration::from_secs(3))
            .call()
            .map_err(|e| format!("Failed to register stream in go2rtc: {e}"))?;
        Ok(())
    }

    fn delete_stream(&self, name: &str) -> Result<(), String> {
        let url = format!(
            "http://127.0.0.1:{}/api/streams?src={}",
            self.api_port,
            percent_encode_query(name)
        );
        let _ = ureq::delete(&url).timeout(Duration::from_secs(2)).call();
        Ok(())
    }

    pub fn shutdown(&self) {
        if let Ok(mut guard) = self.child.lock() {
            if let Some(mut child) = guard.take() {
                let _ = child.kill();
                let _ = child.wait();
            }
        }
    }
}

impl Drop for Go2RtcManager {
    fn drop(&mut self) {
        self.shutdown();
    }
}
