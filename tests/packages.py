"""Check actual release contents without installing an extension."""
import json
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
SOURCE = json.loads((ROOT / "src/manifest.json").read_text(encoding="utf-8"))
VERSION = SOURCE["version"]


def expected_files(manifest):
    files = {"manifest.json", "LICENSE", "background.js"}
    files.update(manifest["icons"].values())
    files.update(manifest["content_scripts"][0]["js"])
    background = manifest["background"]
    if "service_worker" in background:
        files.add(background["service_worker"])
    else:
        files.update(background["scripts"])
    return files


def check_extension(target):
    with ZipFile(DIST / f"LazyShare-{target}-{VERSION}.zip") as archive:
        assert archive.testzip() is None
        manifest = json.loads(archive.read("manifest.json"))
        assert manifest["name"] == "LazyShare"
        assert manifest["version"] == VERSION
        assert manifest["manifest_version"] == (3 if target == "Chromium" else 2)
        assert ("commands" in manifest) == (target != "Android")
        assert "permissions" not in manifest
        assert "host_permissions" not in manifest
        assert expected_files(manifest) == set(archive.namelist())
        assert archive.read("LICENSE") == (ROOT / "LICENSE").read_bytes()
        assert b"{{ICON}}" not in archive.read("theme.js")
        assert b"data:image/png;base64," in archive.read("theme.js")
        for entry in archive.infolist():
            assert entry.file_size, entry.filename
    print(target, "OK")


def check_mobile():
    page = (DIST / f"LazyShare-Chrome-Android-{VERSION}.html").read_text(encoding="utf-8")
    assert "javascript:" in page and "{{" not in page
    assert "Copyright (c) 2026 LazyShare contributors" in page
    print("Mobile import OK")


if __name__ == "__main__":
    for browser in ("Firefox", "Android", "Chromium"):
        check_extension(browser)
    check_mobile()
