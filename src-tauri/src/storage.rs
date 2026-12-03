use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Camera {
    pub id: String,
    pub name: String,
    pub url: String,
    #[serde(default)]
    pub sub_url: Option<String>,
    #[serde(default = "default_protocol")]
    pub protocol: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub order: usize,
}

fn default_protocol() -> String {
    "auto".to_string()
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct CameraStoreData {
    cameras: Vec<Camera>,
}

pub struct CameraStore {
    file_path: PathBuf,
}

impl CameraStore {
    pub fn new(app_dir: &Path) -> Result<Self, String> {
        fs::create_dir_all(app_dir)
            .map_err(|e| format!("Failed to create app data directory: {e}"))?;
        Ok(Self {
            file_path: app_dir.join("cameras.json"),
        })
    }

    pub fn load(&self) -> Result<Vec<Camera>, String> {
        if !self.file_path.exists() {
            return Ok(Vec::new());
        }
        let raw = fs::read_to_string(&self.file_path)
            .map_err(|e| format!("Failed to read cameras.json: {e}"))?;
        if raw.trim().is_empty() {
            return Ok(Vec::new());
        }
        let mut data: CameraStoreData = serde_json::from_str(&raw)
            .map_err(|e| format!("Failed to parse cameras.json: {e}"))?;
        data.cameras.sort_by_key(|c| c.order);
        Ok(data.cameras)
    }

    pub fn save(&self, cameras: &[Camera]) -> Result<(), String> {
        let data = CameraStoreData {
            cameras: cameras.to_vec(),
        };
        let json = serde_json::to_string_pretty(&data)
            .map_err(|e| format!("Failed to serialize cameras: {e}"))?;
        let tmp_path = self.file_path.with_extension("json.tmp");
        fs::write(&tmp_path, json)
            .map_err(|e| format!("Failed to write temp cameras file: {e}"))?;
        fs::rename(&tmp_path, &self.file_path)
            .map_err(|e| format!("Failed to save cameras.json: {e}"))?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;

    #[test]
    fn crud_and_sort_order_work() {
        let dir = env::temp_dir().join(format!("xcam_test_{}", uuid::Uuid::new_v4()));
        let store = CameraStore::new(&dir).unwrap();

        assert!(store.load().unwrap().is_empty());

        let cams = vec![
            Camera {
                id: "b".into(),
                name: "Backyard".into(),
                url: "rtsp://192.168.0.2/stream1".into(),
                sub_url: None,
                protocol: "rtsp".into(),
                enabled: true,
                order: 1,
            },
            Camera {
                id: "a".into(),
                name: "Front Door".into(),
                url: "rtsp://192.168.0.1/stream1".into(),
                sub_url: Some("rtsp://192.168.0.1/stream2".into()),
                protocol: "rtsp".into(),
                enabled: true,
                order: 0,
            },
        ];

        store.save(&cams).unwrap();
        let loaded = store.load().unwrap();
        assert_eq!(loaded.len(), 2);
        assert_eq!(loaded[0].id, "a");
        assert_eq!(loaded[1].id, "b");

        let _ = fs::remove_dir_all(&dir);
    }
}
