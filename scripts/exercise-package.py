"""Build or validate release ZIPs containing only the approved plan and manifest."""
import argparse
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def package(kind, path, verify=False):
    if kind not in ("dialogue", "pitch", "phrases"):
        raise ValueError("Exercise is not cleared for packaging")
    root = Path(__file__).resolve().parents[1] / "plugins" / kind
    files = {name: (root / name).read_bytes() for name in ("manifest.json", "exercise.json")}
    manifest = json.loads(files["manifest.json"])
    plan = json.loads(files["exercise.json"])
    plugin = f"shadowing-{kind}"
    if (manifest["id"] != plugin or plan["kind"] != kind
            or manifest["contributes"] != {"exercise": "exercise.json"}
            or manifest.get("main") or manifest.get("permissions", {}).get("network")
            or manifest.get("minAppVersion") != "0.34.1"):
        raise ValueError(f"Unexpected exercise manifest for {kind}")
    entries = {f"{plugin}/{name}": data for name, data in files.items()}
    if not verify:
        with ZipFile(path, "w") as archive:
            for name, data in entries.items():
                info = ZipInfo(name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, data, compress_type=ZIP_DEFLATED)
    with ZipFile(path) as archive:
        if sorted(archive.namelist()) != sorted(entries):
            raise ValueError(f"Unexpected archive layout in {path}")
        for name, data in entries.items():
            if archive.read(name) != data:
                raise ValueError(f"Content mismatch in {path} for {name}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("kind", choices=("dialogue", "pitch", "phrases"))
    parser.add_argument("path", type=Path)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    package(args.kind, args.path, args.verify)
