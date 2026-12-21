//! 请开发者喝杯咖啡 (src/components/SupportEntry.tsx): opens the Buy Me a Coffee page in the
//! browser. The link is fixed here; the webview only asks for it to be opened.

use crate::ai::oauth;

const BUY_ME_A_COFFEE: &str = "https://buymeacoffee.com/nihongoday";

#[tauri::command]
pub fn support_open() -> Result<(), String> {
    oauth::open_browser(BUY_ME_A_COFFEE)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_link_is_a_fixed_web_page() {
        let url = tauri::Url::parse(BUY_ME_A_COFFEE).unwrap();
        assert_eq!(url.scheme(), "https");
        assert_eq!(url.host_str(), Some("buymeacoffee.com"));
    }
}
