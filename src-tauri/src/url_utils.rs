/// Smart URL normalization for IP camera streams (RTSP, HTTP/MJPEG, HLS, etc.).
/// Handles real-world credentials containing `@` (e.g. email usernames like
/// `rtsp://shantojoseph23@gmail.com:1337x.razer@192.168.0.16:554/stream1`)
/// by splitting authority at the LAST `@` and percent-encoding unsafe characters.

fn is_hex(b: u8) -> bool {
    b.is_ascii_hexdigit()
}

fn encode_userinfo_component(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(input.len() + 8);
    let mut i = 0;
    while i < bytes.len() {
        let b = bytes[i];
        // Preserve valid existing %XX escapes
        if b == b'%' && i + 2 < bytes.len() && is_hex(bytes[i + 1]) && is_hex(bytes[i + 2]) {
            out.push('%');
            out.push(bytes[i + 1] as char);
            out.push(bytes[i + 2] as char);
            i += 3;
            continue;
        }

        let safe = b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~' | b'!' | b'$' | b'\'' | b'(' | b')' | b'*' | b',' | b';' | b'=');
        if safe {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
        i += 1;
    }
    out
}

pub fn normalize_stream_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Stream URL cannot be empty".to_string());
    }

    let Some(scheme_idx) = trimmed.find("://") else {
        return Err("Stream URL must include a protocol (e.g. rtsp://, http://, https://)".to_string());
    };

    let scheme = &trimmed[..scheme_idx].to_ascii_lowercase();
    if scheme.is_empty() || !scheme.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '-' | '.')) {
        return Err("Invalid URL protocol".to_string());
    }

    let after_scheme = &trimmed[scheme_idx + 3..];
    if after_scheme.is_empty() {
        return Err("Stream URL is missing host address".to_string());
    }

    let slash_idx = after_scheme.find('/').unwrap_or(after_scheme.len());
    let before_slash = &after_scheme[..slash_idx];

    if let Some(at_idx) = before_slash.rfind('@') {
        let userinfo = &before_slash[..at_idx];
        let after_at = &after_scheme[at_idx + 1..];
        let host_end = after_at
            .find(['/', '?', '#'])
            .unwrap_or(after_at.len());
        let host = &after_at[..host_end];
        let rest = &after_at[host_end..];
        if host.is_empty() {
            return Err("Stream URL is missing host address after '@'".to_string());
        }

        let encoded_userinfo = if let Some(colon_idx) = userinfo.find(':') {
            let user = &userinfo[..colon_idx];
            let pass = &userinfo[colon_idx + 1..];
            format!("{}:{}", encode_userinfo_component(user), encode_userinfo_component(pass))
        } else {
            encode_userinfo_component(userinfo)
        };

        Ok(format!("{scheme}://{encoded_userinfo}@{host}{rest}"))
    } else {
        let path_start = after_scheme
            .find(['/', '?', '#'])
            .unwrap_or(after_scheme.len());
        let authority = &after_scheme[..path_start];
        let rest = &after_scheme[path_start..];
        Ok(format!("{scheme}://{authority}{rest}"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn handles_email_username_with_at_symbol() {
        let raw = "rtsp://shantojoseph23@gmail.com:1337x.razer@192.168.0.16:554/stream1";
        let normalized = normalize_stream_url(raw).unwrap();
        assert_eq!(
            normalized,
            "rtsp://shantojoseph23%40gmail.com:1337x.razer@192.168.0.16:554/stream1"
        );
    }

    #[test]
    fn preserves_already_encoded_credentials() {
        let raw = "rtsp://user%40mail.com:p%40ss@10.0.0.5:554/h264";
        let normalized = normalize_stream_url(raw).unwrap();
        assert_eq!(normalized, raw);
    }

    #[test]
    fn handles_special_chars_in_password() {
        let raw = "rtsp://admin:p@ss:word#1@192.168.1.50:554/live";
        let normalized = normalize_stream_url(raw).unwrap();
        assert_eq!(
            normalized,
            "rtsp://admin:p%40ss%3Aword%231@192.168.1.50:554/live"
        );
    }

    #[test]
    fn handles_http_hls_without_credentials() {
        let raw = "https://example.com/live/cam1/index.m3u8?token=abc";
        let normalized = normalize_stream_url(raw).unwrap();
        assert_eq!(normalized, raw);
    }

    #[test]
    fn rejects_missing_scheme() {
        assert!(normalize_stream_url("192.168.0.16:554/stream1").is_err());
    }
}
