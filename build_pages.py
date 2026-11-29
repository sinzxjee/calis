from __future__ import annotations

import argparse
import hashlib
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def build(output: Path) -> None:
    template = (ROOT / "templates" / "index.html").read_text(encoding="utf-8")
    style_version = hashlib.sha256((ROOT / "static" / "style.css").read_bytes()).hexdigest()[:12]
    script_version = hashlib.sha256((ROOT / "static" / "app.js").read_bytes()).hexdigest()[:12]
    manifest_version = hashlib.sha256((ROOT / "static" / "manifest.webmanifest").read_bytes()).hexdigest()[:12]
    icon_version = hashlib.sha256((ROOT / "static" / "icon-512.png").read_bytes()).hexdigest()[:12]
    template = template.replace(
        "{{ url_for('static', filename='style.css') }}", f"./static/style.css?v={style_version}"
    ).replace(
        "{{ url_for('static', filename='app.js') }}", f"./static/app.js?v={script_version}"
    ).replace(
        "{{ url_for('manifest') }}", f"./manifest.webmanifest?v={manifest_version}"
    ).replace(
        "{{ url_for('static', filename='icon-512.png') }}", f"./static/icon-512.png?v={icon_version}"
    )
    if "{{ url_for" in template:
        raise ValueError("Template còn URL Flask chưa được chuyển sang đường dẫn tĩnh.")

    output.mkdir(parents=True, exist_ok=True)
    (output / "index.html").write_text(template, encoding="utf-8")
    if output == ROOT / "_site":
        (ROOT / "index.html").write_text(template, encoding="utf-8")
        (ROOT / ".nojekyll").write_text("", encoding="utf-8")
    static_output = output / "static"
    shutil.copytree(ROOT / "static", static_output, dirs_exist_ok=True)
    shutil.copy2(ROOT / "static" / "manifest.webmanifest", output / "manifest.webmanifest")
    shutil.copy2(ROOT / "sw.js", output / "sw.js")
    if output == ROOT / "_site":
        shutil.copy2(ROOT / "static" / "manifest.webmanifest", ROOT / "manifest.webmanifest")
    (output / ".nojekyll").write_text("", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build Calis for GitHub Pages")
    parser.add_argument("--output", type=Path, default=ROOT / "_site")
    arguments = parser.parse_args()
    build(arguments.output.resolve())
    print(f"Built static site at {arguments.output.resolve()}")

