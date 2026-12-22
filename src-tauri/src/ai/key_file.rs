//! Where API keys and sign-ins are kept on macOS: one file in the app's own data folder that
//! only this user account can read (0600), not the Keychain.
//!
//! The Keychain lists, for every item, the programs that may read it. An app signed without
//! an Apple team ID (ours has its own certificate) is listed by the hash of that exact build,
//! so each update was a stranger to every saved key and macOS asked for the login password
//! again, for each service. Neither a fixed certificate nor an "any app" item avoids that.
//!
//! Keys saved by 0.29 and older are copied out of the Keychain the first time they're needed,
//! which can ask one last time.

use super::secrets::SecretStore;
use crate::store;
use std::collections::{BTreeMap, HashSet};
use std::path::PathBuf;
use std::sync::Mutex;

/// `None` marks a deleted key, so that a copy left in the Keychain doesn't come back.
type Keys = BTreeMap<String, Option<String>>;

pub struct KeyFile {
    path: PathBuf,
    /// The Keychain, only read for keys the file knows nothing about.
    old: Box<dyn SecretStore>,
    /// Keys the Keychain wouldn't hand over (the learner chose Deny): not asked for again
    /// until the app is reopened. The lock also keeps reads and writes of the file in turn.
    refused: Mutex<HashSet<String>>,
}

impl KeyFile {
    pub fn new(path: PathBuf, old: Box<dyn SecretStore>) -> Self {
        Self {
            path,
            old,
            refused: Mutex::default(),
        }
    }

    fn read(&self) -> Result<Keys, String> {
        match std::fs::read(&self.path) {
            // Unreadable contents count as no keys: they can be entered again.
            Ok(bytes) => Ok(serde_json::from_slice(&bytes).unwrap_or_default()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Keys::new()),
            Err(e) => Err(fail(e)),
        }
    }

    fn put(&self, id: &str, secret: Option<&str>) -> Result<(), String> {
        let mut keys = self.read()?;
        keys.insert(id.into(), secret.map(String::from));
        let json = serde_json::to_vec_pretty(&keys).map_err(|e| e.to_string())?;
        store::write_private(&self.path, &json).map_err(fail)
    }
}

fn fail(e: std::io::Error) -> String {
    tr!(
        "无法读写保存 API Key 的文件：{e}",
        "Couldn't access the file that keeps your API keys: {e}"
    )
}

impl SecretStore for KeyFile {
    fn get(&self, id: &str) -> Result<Option<String>, String> {
        let mut refused = self.refused.lock().unwrap();
        if let Some(known) = self.read()?.remove(id) {
            return Ok(known);
        }
        let ask_again = || {
            crate::i18n::pick(
                "没能取出以前存在钥匙串里的 Key。请重新填写 Key（或重新登录），或者重开应用后在弹窗里点「允许」",
                "Couldn't get the key saved earlier in the Keychain. Enter the key (or sign in) again, or reopen the app and choose Allow when macOS asks.",
            )
            .to_string()
        };
        if refused.contains(id) {
            return Err(ask_again());
        }
        match self.old.get(id) {
            Ok(Some(secret)) => {
                // Still usable now if the copy can't be written.
                if let Err(e) = self.put(id, Some(&secret)) {
                    eprintln!("{e}");
                }
                Ok(Some(secret))
            }
            Ok(None) => Ok(None),
            Err(e) => {
                eprintln!("{e}");
                refused.insert(id.into());
                Err(ask_again())
            }
        }
    }

    fn set(&self, id: &str, secret: &str) -> Result<(), String> {
        let _turn = self.refused.lock().unwrap();
        self.put(id, Some(secret))
    }

    fn delete(&self, id: &str) -> Result<(), String> {
        let _turn = self.refused.lock().unwrap();
        self.put(id, None)?;
        // Removing an item doesn't read it, so macOS doesn't ask.
        self.old.delete(id)
    }
}

#[cfg(test)]
mod tests {
    use super::super::secrets::Memory;
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    /// A Keychain that counts how often it is read, and may refuse.
    struct Asking {
        inner: Memory,
        refuse: bool,
        asked: Arc<AtomicUsize>,
    }

    impl SecretStore for Asking {
        fn get(&self, id: &str) -> Result<Option<String>, String> {
            self.asked.fetch_add(1, Ordering::Relaxed);
            if self.refuse {
                return Err("denied".into());
            }
            self.inner.get(id)
        }
        fn set(&self, _: &str, _: &str) -> Result<(), String> {
            panic!("keys are no longer saved in the Keychain")
        }
        fn delete(&self, id: &str) -> Result<(), String> {
            self.inner.delete(id)
        }
    }

    fn open(dir: &tempfile::TempDir, saved: &[&str], refuse: bool) -> (KeyFile, Arc<AtomicUsize>) {
        let inner = Memory::default();
        for id in saved {
            inner.set(id, "old-key").unwrap();
        }
        let asked = Arc::new(AtomicUsize::new(0));
        let old = Asking {
            inner,
            refuse,
            asked: asked.clone(),
        };
        let keys = KeyFile::new(dir.path().join("keys.json"), Box::new(old));
        (keys, asked)
    }

    #[test]
    fn a_key_from_the_keychain_is_asked_for_once_ever() {
        let dir = tempfile::tempdir().unwrap();
        let (keys, asked) = open(&dir, &["gemini"], false);
        for _ in 0..3 {
            assert_eq!(keys.get("gemini").unwrap().as_deref(), Some("old-key"));
        }
        assert_eq!(asked.load(Ordering::Relaxed), 1);

        // The next version of the app: the Keychain would refuse it, but isn't asked.
        let (updated, asked) = open(&dir, &["gemini"], true);
        assert_eq!(updated.get("gemini").unwrap().as_deref(), Some("old-key"));
        assert_eq!(asked.load(Ordering::Relaxed), 0);
    }

    #[test]
    fn new_keys_never_touch_the_keychain() {
        let dir = tempfile::tempdir().unwrap();
        let (keys, asked) = open(&dir, &["groq"], false);
        keys.set("groq", "new-key").unwrap();
        assert_eq!(keys.get("groq").unwrap().as_deref(), Some("new-key"));
        assert_eq!(asked.load(Ordering::Relaxed), 0);
    }

    #[test]
    fn a_refusal_is_not_followed_by_another_question() {
        let dir = tempfile::tempdir().unwrap();
        let (keys, asked) = open(&dir, &["openai"], true);
        assert!(keys.get("openai").is_err());
        assert!(keys.get("openai").is_err());
        assert_eq!(asked.load(Ordering::Relaxed), 1);
        // Entering the key again gets going without the Keychain.
        keys.set("openai", "typed-again").unwrap();
        assert_eq!(keys.get("openai").unwrap().as_deref(), Some("typed-again"));
        assert_eq!(asked.load(Ordering::Relaxed), 1);
    }

    #[test]
    fn a_deleted_key_stays_deleted() {
        let dir = tempfile::tempdir().unwrap();
        let (keys, _) = open(&dir, &["gemini", "groq"], false);
        keys.delete("gemini").unwrap();
        assert_eq!(keys.old.get("gemini").unwrap(), None);
        assert_eq!(keys.get("gemini").unwrap(), None);
        assert_eq!(keys.get("groq").unwrap().as_deref(), Some("old-key"));
        // Even if a copy is still in the Keychain.
        let (again, _) = open(&dir, &["gemini"], false);
        assert_eq!(again.get("gemini").unwrap(), None);
    }

    #[cfg(unix)]
    #[test]
    fn only_this_user_can_read_the_file() {
        use std::os::unix::fs::PermissionsExt;
        let dir = tempfile::tempdir().unwrap();
        let (keys, _) = open(&dir, &[], false);
        for key in ["one", "two"] {
            keys.set("groq", key).unwrap();
            let mode = std::fs::metadata(&keys.path).unwrap().permissions().mode();
            assert_eq!(mode & 0o777, 0o600);
        }
    }
}
