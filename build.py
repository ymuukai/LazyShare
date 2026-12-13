"""Build the three unsigned extensions and the offline Android import page."""
import base64
import html
import json
from pathlib import Path
from urllib.parse import quote
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
MOBILE = ROOT / "mobile"
TARGETS = ("Firefox", "Android", "Chromium")
LICENSE = (ROOT / "LICENSE").read_bytes()
ICONS = {path.stem: f"icons/{path.name}" for path in sorted((SRC / "icons").glob("*.png"))}
MANIFEST = (SRC / "manifest.json").read_text(encoding="utf-8")
VERSION = json.loads(MANIFEST)["version"]
ACTION = {"default_icon": ICONS, "default_title": "LazyShare • Заполнить страницу"}


def icon_url():
    image = (SRC / ICONS["96"]).read_bytes()
    return "data:image/png;base64," + base64.b64encode(image).decode("ascii")


def manifest_for(target):
    manifest = json.loads(MANIFEST)
    manifest["icons"] = ICONS
    if target == "Chromium":
        manifest.update(
            manifest_version=3,
            minimum_chrome_version="102",
            action=ACTION,
            background={"service_worker": "worker.js"},
        )
        return manifest

    settings = {
        "gecko": {
            "id": "lazyshare@lazyshare.invalid",
            "data_collection_permissions": {"required": ["none"]},
        }
    }
    if target == "Android":
        del manifest["commands"]
        settings["gecko_android"] = {"strict_min_version": "120.0"}
    manifest.update(
        manifest_version=2,
        browser_action=ACTION,
        background={"scripts": ["platform.js", "background.js"]},
        browser_specific_settings=settings,
    )
    return manifest


def generated_files(target):
    config = {"version": VERSION, "mobile": target == "Android"}
    css = (SRC / "panel.css").read_text(encoding="utf-8").replace("{{ICON}}", icon_url())
    files = {
        "config.js": f"const AppConfig = Object.freeze({json.dumps(config)});\n",
        "theme.js": f"const PANEL_CSS = {json.dumps(css)};\n",
    }
    if target == "Chromium":
        files["worker.js"] = "importScripts('platform.js', 'background.js');\n"
    return {name: content.encode() for name, content in files.items()}


def package_files(target):
    manifest = manifest_for(target)
    files = generated_files(target)
    files["manifest.json"] = json.dumps(manifest, ensure_ascii=False, indent=2).encode()
    files["LICENSE"] = LICENSE
    paths = set(manifest["content_scripts"][0]["js"])
    paths.update(ICONS.values())
    paths.add("background.js")
    for name in paths.difference(files):
        files[name] = (SRC / name).read_bytes()
    return files


def build_extension(target):
    output = DIST / f"LazyShare-{target}-{VERSION}.zip"
    with ZipFile(output, "w") as archive:
        for name, data in sorted(package_files(target).items()):
            entry = ZipInfo(name, date_time=(2020, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
    print(output.name)


def build_mobile():
    script = (MOBILE / "import.js").read_text(encoding="utf-8")
    source = f"/*\n{LICENSE.decode()}*/\n{script}"
    address = "javascript:" + quote(source, safe="()!.,-_*'/:=+")
    values = {
        "{{ICON}}": icon_url(),
        "{{VERSION}}": VERSION,
        "{{ADDRESS}}": html.escape(address),
        "{{SOURCE}}": html.escape(source),
    }
    page = (MOBILE / "index.html").read_text(encoding="utf-8")
    for token, value in values.items():
        page = page.replace(token, value)
    output = DIST / f"LazyShare-Chrome-Android-{VERSION}.html"
    output.write_bytes(page.encode())
    print(output.name)


if __name__ == "__main__":
    DIST.mkdir(exist_ok=True)
    for browser in TARGETS:
        build_extension(browser)
    build_mobile()
