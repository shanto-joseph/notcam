<p align="center">
  <img src="public/logo.png" alt="notcam logo" width="84" />
</p>

<h1 align="center">notcam</h1>

<p align="center">
  Lightweight, dark-themed multi-camera desktop viewer for Windows built with <strong>Tauri v2</strong>, <strong>React</strong>, and <strong>go2rtc</strong>.
</p>

<p align="center">
  <a href="https://github.com/shanto-joseph/notcam/releases">
    <strong>Download Latest Release (v2.0.0)</strong>
  </a>
</p>

---

## Features

- **Multi-Protocol Streaming**: Supports `RTSP`, `HTTP/MJPEG`, and `HLS` via a bundled `go2rtc` sidecar — connects over **WebRTC** first for lowest latency and hardware video decode, with automatic **MSE** and **MJPEG** fallback.
- **Smart Grid Layouts**: Switch between `Auto`, `1×1`, `2+1`, `2×2`, `3×3`, and `4×4`, or double-click any tile to enter **Focus** mode.
- **Main & Sub-Stream Support**: Optional low-resolution sub-stream URL for grid view, automatically switching to the main stream when focused.
- **Motion Detection & Custom Popups**: Lightweight client-side motion detection (`150ms` sampling on a `64×36` buffer) with `Low` / `Medium` / `High` sensitivity, optional alert chime, and floating popup cards featuring a live thumbnail, **Focus**, and **Save** actions.
- **Snapshots & Clip Recording**:
  - **Snapshots** save directly to `Pictures\notcam` with a shutter flash animation and quick **Open** button.
  - **Live Recording** captures `.webm` clips with a live `REC` timer directly to `Videos\notcam`.
- **Stream Diagnostics**: Per-tile toggle showing live video resolution and active transport (`WebRTC` / `MSE` / `MJPEG`).
- **Smart URL Credential Normalizer**: Automatically handles `@` and special characters in camera usernames and passwords.
- **Backup & Restore**: Export and import camera configurations as JSON inside **Settings**.
- **Low Idle Usage**: Automatically pauses streams when the window is minimized and resumes on restore.

---

## Installation

1. Download `notcam_2.0.0_x64-setup.exe` from the [GitHub Releases](https://github.com/shanto-joseph/notcam/releases) page.
2. Run the installer (supports both per-user without admin rights and machine-wide installation).
3. Launch **notcam** and click **Add Camera** to add your streams.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Esc` | Exit focused camera or close modal |
| `1` – `9` | Focus / unfocus camera 1–9 |
| `M` | Mute / unmute all cameras |
| `F11` | Toggle fullscreen |

---

## Data & Media Locations (Windows)

- **Camera Config**: `%APPDATA%\com.notcam.viewer\cameras.json`
- **Snapshots**: `%USERPROFILE%\Pictures\notcam`
- **Recordings**: `%USERPROFILE%\Videos\notcam`

---

## Development & Building from Source

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- Windows 10/11 (WebView2 Runtime)

### Commands

```powershell
# Install frontend dependencies
npm install

# Run in development mode
npm run tauri dev

# Run Rust unit tests
cargo test --manifest-path src-tauri\Cargo.toml

# Build production executable only
npx tauri build --no-bundle

# Build Windows NSIS installer
npx tauri build --bundles nsis
```

---

## Tech Stack

- **Desktop & Backend**: [Tauri v2](https://v2.tauri.app/) + Rust
- **Media Engine**: [go2rtc](https://github.com/AlexxIT/go2rtc)
- **Frontend**: React + Vite + Tailwind CSS + Lucide Icons

---

## Author

Developed by **shanto-joseph** — [github.com/shanto-joseph/notcam](https://github.com/shanto-joseph/notcam)
