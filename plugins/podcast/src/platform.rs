//! What differs between macOS and Windows: the curl that comes with the system
//! (by full path, so a different `curl` earlier on someone's PATH isn't used).

use std::path::PathBuf;
use std::process::Command;

/// A program in Windows' System32 folder.
#[cfg(windows)]
fn system32(program: &str) -> PathBuf {
    let root = std::env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into());
    PathBuf::from(root).join("System32").join(program)
}

/// Starts a console program without a console window (the app shows none).
pub fn hide(command: &mut Command) -> &mut Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    command
}

pub fn curl() -> Command {
    #[cfg(windows)]
    let curl = system32("curl.exe");
    #[cfg(not(windows))]
    let curl = PathBuf::from("/usr/bin/curl");
    let mut command = Command::new(curl);
    hide(&mut command);
    command
}

/// Windows' curl couldn't check whether a certificate was revoked (behind some
/// proxies and antivirus programs): CRYPT_E_NO_REVOCATION_CHECK, CRYPT_E_REVOCATION_OFFLINE.
pub fn revocation_unknown(stderr: &[String]) -> bool {
    stderr.iter().any(|l| {
        [
            "0x80092012",
            "0x80092013",
            "CRYPT_E_NO_REVOCATION",
            "CRYPT_E_REVOCATION_OFFLINE",
        ]
        .iter()
        .any(|code| l.contains(code))
    })
}
