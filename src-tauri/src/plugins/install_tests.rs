use super::super::{manifest, scan};
use super::*;

fn plugin_folder(dir: &Path, version: &str) {
    fs::create_dir_all(dir.join("bin")).unwrap();
    fs::create_dir_all(dir.join("data")).unwrap();
    fs::create_dir_all(dir.join(".git")).unwrap();
    fs::write(dir.join("bin/run"), "#!/bin/sh\n").unwrap();
    fs::write(dir.join("data/dev-cache"), "x").unwrap();
    fs::write(
        dir.join("manifest.json"),
        format!(
            r#"{{"id":"fake","name":"Fake","version":"{version}","protocol":1,"main":{{"{}":"bin/run"}}}}"#,
            manifest::platform()
        ),
    )
    .unwrap();
}

#[test]
fn installing_copies_the_plugin_and_an_update_keeps_its_data() {
    let tmp = tempfile::tempdir().unwrap();
    let (source, root) = (tmp.path().join("src"), tmp.path().join("plugins"));
    plugin_folder(&source, "0.1.0");
    fs::create_dir_all(&root).unwrap();

    let m = Manifest::read(&source).unwrap();
    copy_in(&source, &root, &m).unwrap();
    let installed = root.join("fake");
    assert!(installed.join("manifest.json").is_file());
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mode = fs::metadata(installed.join("bin/run"))
            .unwrap()
            .permissions()
            .mode();
        assert_eq!(mode & 0o755, 0o755);
    }
    // The source's own data and hidden folders stay behind.
    assert!(!installed.join("data").exists());
    assert!(!installed.join(".git").exists());

    // What the plugin downloaded survives an update.
    fs::create_dir_all(installed.join("data")).unwrap();
    fs::write(installed.join("data/yt-dlp"), "tool").unwrap();
    plugin_folder(&source, "0.2.0");
    let m = Manifest::read(&source).unwrap();
    copy_in(&source, &root, &m).unwrap();
    assert_eq!(Manifest::read(&installed).unwrap().version, "0.2.0");
    assert_eq!(
        fs::read_to_string(installed.join("data/yt-dlp")).unwrap(),
        "tool"
    );
    assert!(!root.join(".install-fake").exists());

    // A folder whose name isn't its id is listed as a problem, not used.
    fs::rename(&installed, root.join("other")).unwrap();
    let found = scan(&root);
    assert_eq!(found.len(), 1);
    assert!(found[0].2.as_ref().unwrap_err().contains("fake"));
}

#[test]
fn installing_the_installed_folder_itself_is_refused() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().join("plugins");
    plugin_folder(&root.join("fake"), "0.1.0");
    let m = Manifest::read(&root.join("fake")).unwrap();
    assert!(copy_in(&root.join("fake"), &root, &m).is_err());
    assert!(root.join("fake/manifest.json").is_file());
}

#[test]
fn picking_the_folder_around_one_plugin_finds_it() {
    let tmp = tempfile::tempdir().unwrap();
    let dist = tmp.path().join("dist");
    plugin_folder(&dist.join("fake"), "0.1.0");
    assert_eq!(super::plugin_folder(dist.clone()), dist.join("fake"));
    assert_eq!(super::plugin_folder(dist.join("fake")), dist.join("fake"));
    // Two plugins inside: which one is meant isn't clear, so nothing is guessed.
    plugin_folder(&dist.join("other"), "0.1.0");
    assert_eq!(super::plugin_folder(dist.clone()), dist);
}

#[cfg(target_os = "macos")]
#[test]
fn installing_clears_the_download_quarantine() {
    use std::ffi::CString;
    use std::os::unix::ffi::OsStrExt;
    let tmp = tempfile::tempdir().unwrap();
    let (source, root) = (tmp.path().join("src"), tmp.path().join("plugins"));
    plugin_folder(&source, "0.1.0");
    fs::create_dir_all(&root).unwrap();
    let name = c"com.apple.quarantine";
    let mark = b"0083;6ad41e38;Safari;";
    let has_mark = |p: &Path| {
        let p = CString::new(p.as_os_str().as_bytes()).unwrap();
        // SAFETY: NUL-terminated strings; a null buffer only asks for the size.
        unsafe { libc::getxattr(p.as_ptr(), name.as_ptr(), std::ptr::null_mut(), 0, 0, 0) >= 0 }
    };
    let program = source.join("bin/run");
    let p = CString::new(program.as_os_str().as_bytes()).unwrap();
    // SAFETY: as above; `mark` outlives the call.
    let set = unsafe {
        libc::setxattr(
            p.as_ptr(),
            name.as_ptr(),
            mark.as_ptr().cast(),
            mark.len(),
            0,
            0,
        )
    };
    assert_eq!(set, 0);
    assert!(has_mark(&program));
    // A plain copy keeps the mark: clearing it is what makes the difference.
    fs::copy(&program, tmp.path().join("plain")).unwrap();
    assert!(has_mark(&tmp.path().join("plain")));

    copy_in(&source, &root, &Manifest::read(&source).unwrap()).unwrap();
    assert!(!has_mark(&root.join("fake/bin/run")));
    assert!(!has_mark(&root.join("fake/manifest.json")));
}

#[cfg(windows)]
#[test]
fn installing_clears_the_mark_of_the_web() {
    let tmp = tempfile::tempdir().unwrap();
    let (source, root) = (tmp.path().join("src"), tmp.path().join("plugins"));
    plugin_folder(&source, "0.1.0");
    fs::create_dir_all(&root).unwrap();
    let has_mark = |p: &Path| fs::metadata(os::zone_identifier(p)).is_ok();
    let program = source.join("bin/run");
    fs::write(
        os::zone_identifier(&program),
        "[ZoneTransfer]\r\nZoneId=3\r\n",
    )
    .unwrap();
    assert!(has_mark(&program));
    // A plain copy keeps the mark: clearing it is what makes the difference.
    fs::copy(&program, tmp.path().join("plain")).unwrap();
    assert!(has_mark(&tmp.path().join("plain")));

    copy_in(&source, &root, &Manifest::read(&source).unwrap()).unwrap();
    assert!(!has_mark(&root.join("fake/bin/run")));
    assert!(fs::metadata(root.join("fake/bin/run")).is_ok());
}

fn package(kind: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../plugins")
        .join(kind)
}

#[test]
fn plans_are_installed_disabled_updated_and_removed_as_real_files() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().join("plugins");
    let state = crate::AppState::new(tmp.path().join("state.json"), Default::default(), None);
    for name in ["dialogue", "pitch", "phrases", "candidates/scenes"] {
        let source = package(name);
        let m = installable(&source).unwrap();
        let kind = m.exercise.as_ref().unwrap().kind();
        assert!(m.check("0.34.0").is_err());
        assert!(m.check("0.34.1").is_ok());
        assert!(super::super::exercise_dir(&state, kind).is_err());
        copy_in(&source, &root, &m).unwrap();
        let dir = root.join(&m.id);
        assert_eq!(super::super::exercise_dir(&state, kind).unwrap(), dir);
        assert!(dir.join("exercise.json").is_file());
        fs::create_dir(dir.join("data")).unwrap();
        fs::write(dir.join("data/history"), "progress").unwrap();
        set_enabled(&root, &m.id, false).unwrap();
        assert!(super::super::exercise_dir(&state, kind).is_err());
        assert!(list(&state)[0].disabled);
        copy_in(&source, &root, &m).unwrap();
        assert!(disabled(&dir));
        assert_eq!(
            fs::read_to_string(dir.join("data/history")).unwrap(),
            "progress"
        );
        set_enabled(&root, &m.id, true).unwrap();
        assert!(super::super::exercise_dir(&state, kind).is_ok());
        remove(&root, &m.id).unwrap();
        assert!(!dir.exists() && scan(&root).is_empty());
        copy_in(&source, &root, &m).unwrap();
        assert_eq!(
            fs::read_to_string(dir.join("data/history")).unwrap(),
            "progress"
        );
        remove(&root, &m.id).unwrap();
    }
}

#[test]
fn failed_update_and_interrupted_swap_leave_the_previous_installation_usable() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().join("plugins");
    let source = package("phrases");
    let manifest = installable(&source).unwrap();
    copy_in(&source, &root, &manifest).unwrap();
    let dir = root.join(&manifest.id);
    let next = tmp.path().join("next");
    fs::create_dir(&next).unwrap();
    fs::copy(source.join("manifest.json"), next.join("manifest.json")).unwrap();
    let plan = fs::read(source.join("exercise.json")).unwrap();
    for malformed in [
        "",
        "{}",
        r#"{"kind":"phrases","current":"first","batchSize":0,"pageSize":1,"reveal":false}"#,
    ] {
        fs::write(next.join("exercise.json"), malformed).unwrap();
        assert!(copy_in(&next, &root, &manifest).is_err());
        assert_eq!(fs::read(dir.join("exercise.json")).unwrap(), plan);
    }
    let backup = root.join(format!(".previous-{}", manifest.id));
    fs::create_dir(dir.join("data")).unwrap();
    fs::write(dir.join("data/preserved"), "ok").unwrap();
    fs::rename(&dir, &backup).unwrap();
    recover_all(&root);
    assert!(dir.join("data/preserved").is_file());
    fs::rename(&dir, &backup).unwrap();
    fs::create_dir(&dir).unwrap();
    for file in ["manifest.json", "exercise.json"] {
        fs::copy(source.join(file), dir.join(file)).unwrap();
    }
    recover_all(&root);
    assert!(dir.join("data/preserved").is_file());
    assert!(installable(&dir).is_ok());
    assert!(!backup.exists());
}

#[test]
fn exercise_packages_cannot_mix_in_programs_or_network_permissions() {
    let source = package("dialogue");
    let mut manifest = installable(&source).unwrap();
    manifest
        .main
        .insert(manifest::platform().into(), "run".into());
    assert!(manifest.check("0.34.1").is_err());
    manifest.main.clear();
    manifest.permissions.network.push("example.com".into());
    assert!(manifest.check("0.34.1").is_err());
    manifest.permissions.network.clear();
    manifest.contributes.exercise = Some("../exercise.json".into());
    assert!(manifest.check("0.34.1").is_err());
}

#[test]
fn conventional_programs_have_the_same_lifecycle_and_missing_programs_are_broken() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().join("plugins");
    let dir = root.join("fake");
    plugin_folder(&dir, "1.0.0");
    let file = dir.join("manifest.json");
    let mut json: serde_json::Value = serde_json::from_slice(&fs::read(&file).unwrap()).unwrap();
    json["contributes"] = serde_json::json!({"importers":[{"id":"one","title":"Sample","match":["https://example.com/*"]}]});
    fs::write(&file, json.to_string()).unwrap();
    let state = crate::AppState::new(tmp.path().join("state.json"), Default::default(), None);
    let available = || super::super::importer_for(&state, "https://example.com/a", None).is_some();
    assert!(available());
    set_enabled(&root, "fake", false).unwrap();
    assert!(!available());
    set_enabled(&root, "fake", true).unwrap();
    assert!(available());
    fs::remove_file(dir.join("bin/run")).unwrap();
    assert!(!available() && list(&state)[0].problem.is_some());
    remove(&root, "fake").unwrap();
    assert!(root.join(".kept-fake/data/dev-cache").is_file());
    assert!(list(&state).is_empty());
}

#[test]
fn interrupted_remove_restores_data_to_the_package_still_in_place() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path();
    let dir = root.join("fake");
    plugin_folder(&dir, "0.1.0");
    let kept = root.join(".kept-fake");
    fs::create_dir(&kept).unwrap();
    fs::rename(dir.join("data"), kept.join("data")).unwrap();
    recover_all(root);
    assert!(dir.join("data/dev-cache").exists());
    assert!(installable(&dir).is_ok());
}

#[test]
fn startup_and_upgrade_never_install_plans_or_replace_a_real_plugin() {
    let tmp = tempfile::tempdir().unwrap();
    let root = tmp.path().join("plugins");
    let state_file = tmp.path().join("state.json");
    for opt_out in [None, Some(vec![]), Some(vec!["pitch", "phrases"])] {
        let mut settings = serde_json::json!({"takePitch": true});
        if let Some(list) = &opt_out {
            settings["disabledPracticePlugins"] = serde_json::json!(list);
        }
        let old = serde_json::json!({
            "settings": settings,
            "plugins": {"fake":{"settings":{"mode":"expressions"}}}
        });
        fs::write(&state_file, old.to_string()).unwrap();
        if opt_out.is_some() {
            plugin_folder(&root.join("fake"), "0.2.0");
        }
        for _ in 0..2 {
            recover_all(&root);
            let state = crate::AppState::new(
                state_file.clone(),
                crate::store::Persisted::load(&state_file),
                None,
            );
            let all = list(&state);
            assert_eq!(all.len(), usize::from(opt_out.is_some()));
            assert!(all
                .iter()
                .all(|p| p.exercise.is_none() && p.id == "fake" && !p.disabled));
            assert!(state
                .read(|s| s.settings.take_pitch
                    && s.plugins["fake"].settings["mode"] == "expressions"));
            assert_eq!(fs::read_to_string(&state_file).unwrap(), old.to_string());
        }
    }
}
