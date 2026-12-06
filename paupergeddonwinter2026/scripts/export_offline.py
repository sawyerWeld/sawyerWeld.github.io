"""Package the report and its downloadable graphic into one offline HTML file."""
import argparse
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def data_uri(path, mime):
    return f"data:{mime};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def export(output):
    source = (ROOT / "index.html").read_text()
    css = (ROOT / "report.css").read_text()
    source = re.sub(r'<link rel="stylesheet" href="report.css"\s*/?>', lambda _: "<style>" + css + "</style>", source)
    scripts = re.findall(r'<script defer src="([^"]+)"></script>', source)
    assert scripts == ["results.js", "report.js"]
    source = re.sub(r'<script defer src="[^"]+"></script>', "", source)
    glyphs = {code: data_uri(ROOT.parent / "paupergeddon2026" / "mana" / f"{code}.svg", "image/svg+xml")
              for code in "WUBRGC"}
    javascript = "window.manaImages = " + json.dumps(glyphs) + ";\n"
    javascript += "\n".join((ROOT / name).read_text() for name in scripts)
    assert "</script" not in javascript.lower()
    source = source.replace("</body>", "<script>" + javascript + "</script></body>")
    source = source.replace('src="altar.webp"', f'src="{data_uri(ROOT / "altar.webp", "image/webp")}"')
    source = source.replace('href="champions-run.png"', f'href="{data_uri(ROOT / "champions-run.png", "image/png")}"')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(source)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    export(parser.parse_args().output)
