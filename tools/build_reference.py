"""Compile the offline reference from the same NetEA army pages as the catalogue."""

import argparse
import csv
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urljoin

from audit_sources import ORIGIN, ROOT, norm, read_html


def text(node):
    return norm(node.text_content()) if node is not None else ""


def cell(node):
    # A line break can separate two different values, such as aircraft/ground speed.
    return norm("".join(node.itertext()).strip()) if not node.findall("br") else " / ".join(
        norm(part) for part in [node.text or "", *(br.tail or "" for br in node.findall("br"))] if norm(part))


def profile(unit, notes):
    stats = {item.get("class"): cell(item) for item in unit.xpath('./div[@class="stats"]/span')}
    if set(stats) != {"name", "type", "speed", "armour", "cc", "ff"}:
        raise ValueError(f"Unknown datasheet layout: {stats}")
    weapons = []
    for line in unit.xpath('./div[@class="weapons"]/div[@class="weapon"]/div[@class="weapon_line"]'):
        name, distance, firepower = line[:3]
        power = text(firepower.find("span"))
        traits = [li.find("abbr").get("title") if li.find("abbr") is not None else text(li)
                  for li in firepower.xpath("./ul/li")]
        attack = ", ".join(filter(None, [power, *traits]))
        if text(name) != "-" or text(distance) or attack:
            weapons.append([text(name), text(distance), attack])
    abilities = [text(li) for li in unit.xpath('./div[@class="notes"]/ul/li')]
    details = []
    for paragraph in unit.xpath('./div[@class="notes"]/p'):
        digest = hashlib.sha256(text(paragraph).encode()).hexdigest()[:16]
        if digest not in notes:
            raise ValueError(f"Review changed unit notes: {stats['name']} ({digest})")
        details.append(notes[digest])
    return {**stats, "weapons": weapons, "abilities": abilities, "notes": details}


def rule_tables(block):
    tables = []
    for table in block.xpath(".//table[not(ancestor::aside)]"):
        rows = [[text(c) for c in row.xpath("./th|./td")] for row in table.xpath("./tbody/tr")]
        if rows:
            tables.append({"title": text(table.find("caption")), "headers": [
                text(th) for th in table.xpath("./thead/tr/th")], "rows": rows})
    return tables


def compile_reference(cache):
    summaries = dict(csv.reader((ROOT / "tools/reference-rules.tsv").read_text(encoding="utf-8").splitlines(), delimiter="\t"))
    notes = {row["source"]: row["summary"] for row in json.loads(
        (ROOT / "tools/reference-unit-notes.json").read_text(encoding="utf-8"))}
    sources = json.loads((ROOT / "tools/sources.json").read_text(encoding="utf-8"))
    index = read_html("/", cache)
    profiles, indexes, rules, armies = [], {}, {}, {}
    for slug in sources:
        doc = read_html(f"/army-lists/{slug}.html", cache)
        pdf, = index.xpath('//li[a[@href=$page]]/a[contains(@href,".pdf")]/@href',
                           page=f"/army-lists/{slug}.html")
        army = {"pdf": urljoin(ORIGIN + "/", pdf), "profiles": [], "rules": []}
        names = set()
        for unit in doc.xpath('//div[contains(concat(" ", normalize-space(@class), " "), " unit ")]'):
            data = profile(unit, notes)
            if data["name"] in names:
                raise ValueError(f"Duplicate profile: {slug} {data['name']}")
            names.add(data["name"])
            key = json.dumps(data, ensure_ascii=False)
            if key not in indexes:
                indexes[key] = len(profiles)
                profiles.append(data)
            army["profiles"].append(indexes[key])
        for block in doc.xpath('//div[contains(concat(" ", normalize-space(@class), " "), " special_rule ")]'):
            heading = block.find("h3")
            rule_id = heading.get("id")
            rule = {"name": text(heading), "summary": summaries[rule_id], "tables": rule_tables(block)}
            if rule_id in rules and rules[rule_id] != rule:
                raise ValueError(f"Conflicting army rule: {slug} {rule_id}")
            rules[rule_id] = rule
            army["rules"].append(rule_id)
        paragraphs = doc.xpath('//section[contains(@class,"_army_list")]//p[not(ancestor::aside)]')
        ratings = [match[1] for p in paragraphs if (match := re.search(r"have a strategy rating of (\d+)", text(p)))]
        if len(ratings) != 1 or not army["profiles"] or not army["rules"]:
            raise ValueError(f"Incomplete army source: {slug}")
        army["strategy"] = int(ratings[0])
        armies[slug] = army
    if rules.keys() != summaries.keys():
        raise ValueError(f"Review rule inventory: {rules.keys() ^ summaries.keys()}")
    return {"armies": armies, "rules": rules, "profiles": profiles}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, help="directory of official NetEA HTML pages")
    parser.add_argument("--output", type=Path, default=ROOT / "docs/reference-data.js")
    parser.add_argument("--check", action="store_true", help="compare with the bundled data")
    args = parser.parse_args()
    result = compile_reference(args.cache)
    def compact(value):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    # One record per line keeps the generated file diffable.
    source = "// Generated by tools/build_reference.py\nconst REFERENCE_DATA = {\n"
    for field in ("armies", "rules"):
        source += f'  "{field}": {{\n' + ",\n".join(
            "    " + compact(k) + ": " + compact(v) for k, v in result[field].items()) + "\n  },\n"
    source += '  "profiles": [\n' + ",\n".join("    " + compact(p) for p in result["profiles"]) + "\n  ]\n};\n"
    if args.check:
        if args.output.read_text(encoding="utf-8") != source:
            raise SystemExit("The bundled reference differs from the NetEA pages.")
    else:
        args.output.write_text(source, encoding="utf-8")
    print(f'{len(result["armies"])} armies, {len(result["rules"])} rules, {len(result["profiles"])} distinct profiles')
