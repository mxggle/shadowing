"""Build local review ZIPs only. No upload, production catalog or release changes."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PLATFORMS = ("darwin-arm64", "darwin-x86_64", "windows-arm64", "windows-x86_64", "linux-x86_64")
out = Path(sys.argv[1]).resolve()
if out == ROOT / "site" or ROOT / "site" in out.parents:
    raise SystemExit("Choose a private preview directory outside site/")
out.mkdir(exist_ok=True, parents=True)
catalog = []
for kind in ("phrases", "dialogue", "pitch"):
    folder = ROOT / "plugins" / kind
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    if manifest["id"] != f"shadowing-{kind}" or manifest["contributes"] != {"exercise": "exercise.json"}:
        raise ValueError(kind)
    path = out / f"{manifest['id']}-{manifest['version']}.zip"
    with zipfile.ZipFile(path, "w") as archive:
        for name in ("manifest.json", "exercise.json"):
            info = zipfile.ZipInfo(name)
            info.external_attr = 0o100644 << 16
            archive.writestr(info, (folder / name).read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
    package = {"url": f"http://127.0.0.1:17734/{path.name}", "size": path.stat().st_size,
               "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
    catalog.append({**manifest, "official": True, "packages": dict.fromkeys(PLATFORMS, package)})
    print(path.name, package["size"], package["sha256"])
(out / "plugins.json").write_text(json.dumps({"version": 1, "plugins": catalog},
                                           ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
