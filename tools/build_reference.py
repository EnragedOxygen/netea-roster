"""Compile the offline reference from the same NetEA army pages as the catalogue."""

import argparse
import json
import re
from html import escape
from pathlib import Path
from urllib.parse import urljoin

from audit_sources import ORIGIN, ROOT, norm, read_html


def text(node):
    return norm(node.text_content()) if node is not None else ""


def cell(node):
    # A line break can separate two different values, such as aircraft/ground speed.
    return norm("".join(node.itertext()).strip()) if not node.findall("br") else " / ".join(
        norm(part) for part in [node.text or "", *(br.tail or "" for br in node.findall("br"))] if norm(part))


def source_html(node):
    """Keep the original wording, emphasis and block order; export only known markup."""
    tag = node.tag
    if tag not in {"div", "p", "em", "i", "strong", "q", "span", "sup", "a", "ul", "ol",
                   "li", "dl", "dt", "dd", "table", "caption", "thead", "tbody", "tr", "td", "th"}:
        raise ValueError(f"Unrecognised markup in NetEA rule: {tag}")
    attrs = ""
    if tag == "a":
        href = node.get("href", "")
        if not re.fullmatch(r"(?:/tournament-pack/)?#[\w-]+", href):
            raise ValueError(f"Review NetEA cross-reference: {href}")
        attrs = f' href="{escape(href)}" target="_blank" rel="noopener"'
    if tag in {"td", "th"}:
        for attr in ("colspan", "rowspan"):
            if node.get(attr):
                attrs += f' {attr}="{int(node.get(attr))}"'
    body = escape(node.text or "")
    for child in node:
        if isinstance(child.tag, str):
            body += source_html(child)
        body += escape(child.tail or "")
    markup = f"<{tag}{attrs}>{body}</{tag}>"
    return f'<div class="ref-table">{markup}</div>' if tag == "table" else markup


def profile(unit):
    stats = {item.get("class"): cell(item) for item in unit.xpath('./div[@class="stats"]/span')}
    if set(stats) != {"name", "type", "speed", "armour", "cc", "ff"}:
        raise ValueError(f"Unknown datasheet layout: {stats}")
    weapons = []
    for line in unit.xpath('./div[@class="weapons"]/div[@class="weapon"]/div[@class="weapon_line"]'):
        name, distance, firepower = line[:3]
        power = text(firepower.find("span"))
        traits = firepower.xpath("./ul/li")
        attack = ", ".join(filter(None, [power, *(text(li) for li in traits)]))
        if text(name) != "-" or text(distance) or attack:
            row = [text(name), text(distance), attack]
            definitions = [f'{text(a)} — {a.get("title")}' for a in firepower.xpath("./ul/li/abbr[@title]")]
            if definitions:
                row.append(", ".join(definitions))
            weapons.append(row)
    abilities = [text(li) for li in unit.xpath('./div[@class="notes"]/ul/li')]
    details = [source_html(p) for p in unit.xpath('./div[@class="notes"]/p')]
    return {**stats, "weapons": weapons, "abilities": abilities, "notes": details}


def special_rules_intro(doc):
    paragraphs = []
    for heading in doc.xpath('//section[contains(@class,"_army_list")]//h4[normalize-space(.)="Special Rules"]'):
        for sibling in heading.itersiblings():
            if not isinstance(sibling.tag, str):
                continue
            if sibling.tag not in {"p", "ul", "ol", "table"}:
                break
            paragraphs.append(source_html(sibling))
    return "".join(paragraphs)


def compile_reference(cache):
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
            data = profile(unit)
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
            # The sibling <aside> contains the site's separate FAQ, not the rule text.
            body, = block.xpath("./div")
            rule = {"name": text(heading), "body": source_html(body)}
            if rule_id in rules and rules[rule_id] != rule:
                raise ValueError(f"Conflicting army rule: {slug} {rule_id}")
            rules[rule_id] = rule
            army["rules"].append(rule_id)
        paragraphs = doc.xpath('//section[contains(@class,"_army_list")]//p[not(ancestor::aside)]')
        ratings = [(int(match[1]), source_html(p)) for p in paragraphs
                   if (match := re.search(r"have a strategy rating of (\d+)", text(p)))]
        if len(ratings) != 1 or not army["profiles"] or not army["rules"]:
            raise ValueError(f"Incomplete army source: {slug}")
        army["strategy"], army["initiativeText"] = ratings[0]
        army["ruleIntro"] = special_rules_intro(doc)
        armies[slug] = army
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
