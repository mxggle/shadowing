//! 请开发者喝杯咖啡 (src/components/SupportEntry.tsx): opens the Buy Me a Coffee page in the
//! browser, along with the author's X profile from About. Both links are fixed here; the webview
//! only asks for them to be opened.

use crate::ai::oauth;

const BUY_ME_A_COFFEE: &str = "https://buymeacoffee.com/nihongoday";
const AUTHOR_X: &str = "https://x.com/szyproto";

#[tauri::command]
pub fn support_open() -> Result<(), String> {
    oauth::open_browser(BUY_ME_A_COFFEE)
}

#[tauri::command]
pub fn support_open_author_x() -> Result<(), String> {
    oauth::open_browser(AUTHOR_X)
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

    #[test]
    fn author_x_is_the_fixed_profile() {
        let url = tauri::Url::parse(AUTHOR_X).unwrap();
        assert_eq!(url.scheme(), "https");
        assert_eq!(url.host_str(), Some("x.com"));
        assert_eq!(url.path(), "/szyproto");
        assert!(url.query().is_none());
        assert!(url.fragment().is_none());
    }
}
