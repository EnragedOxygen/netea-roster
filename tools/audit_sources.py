"""Verify the approved index and the list-building part of each NetEA page.

Run with Python 3 and lxml. --cache reads an existing directory of HTML pages.
Use --record only after reconciling changes in the corresponding army modules.
"""

import argparse
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

from lxml import html

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://tp.net-armageddon.org"
BASELINE = ROOT / "tools" / "sources.json"


def load(path, cache):
    if cache:
        return (cache / (Path(path).name or "index.html")).read_bytes()
    with urlopen(ORIGIN + path, timeout=30) as response:
        return response.read()


def read_html(path, cache):
    return html.fromstring(load(path, cache).decode("utf-8-sig"))


def norm(text):
    return " ".join(text.split())


def catalogue(cache):
    index = read_html("/", cache)
    records = {}
    for link in index.xpath('//a[starts-with(@href,"/army-lists/")]'):
        path = link.get("href")
        slug = Path(path).stem
        page = read_html(path, cache)
        tables = page.xpath('//table[contains(@class,"_army_list")]')
        if not tables:
            raise ValueError(f"{path} has no army list tables")
        # Preserve headers, cells and spans; a price moved to a different
        # column or subsection changes the digest even if all numbers survive.
        facts = []
        for table in tables:
            for cell in table.xpath("./caption|./thead/tr/*|./tbody/tr/*[not(.//table)]"):
                facts.append([cell.tag, cell.get("rowspan"), cell.get("colspan"), norm(cell.text_content())])
        first = page.xpath('//main//h2')[0]
        prose = []
        following = first.xpath('following::*[self::p or self::li or self::h2 or self::table]')
        for element in following:
            if element.tag == "table":
                break
            prose.append(norm(element.text_content()))
        digest = hashlib.sha256(json.dumps([facts, prose], ensure_ascii=False).encode()).hexdigest()
        records[slug] = dict(title=norm(link.text_content()), date=(link.tail or "").strip(" ()\n\t\r"),
                             url=ORIGIN + path, sha256=digest)
    if not records:
        raise ValueError("The approved index contains no lists")
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--record", action="store_true")
    args = parser.parse_args()
    fresh = catalogue(args.cache)
    if args.record:
        BASELINE.write_text(json.dumps(fresh, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        public = {key: {k: v for k, v in info.items() if k != "sha256"} for key, info in fresh.items()}
        (ROOT / "docs" / "catalog.js").write_text(
            "const ARMY_INDEX = " + json.dumps(public, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
        print(f"Recorded {len(fresh)} lists")
        return
    expected = json.loads(BASELINE.read_text(encoding="utf-8"))
    changed = [key for key in sorted(expected.keys() | fresh.keys()) if expected.get(key) != fresh.get(key)]
    if changed:
        raise SystemExit("Review changed lists: " + ", ".join(changed))
    print(f"Matched {len(fresh)} source lists")


if __name__ == "__main__":
    main()
