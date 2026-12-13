"""Build the fan pack tables and English reference cards from the group's DOCX/PDF sources."""
import argparse
from pathlib import Path
import json
import re
from docx import Document
import pdfplumber

PACKS = {
    "house-raven": "Adeptus Mechanicus – House Raven 1.23",
    "relic-detachment": "Space Marines - Relic Detachment 1.13",
    "titan-expansion": "Adeptus Mechanicus – Titan Legion expansion 1.09",
    "navy-expansion": "Imperial Navy expansion 1.03",
    "armoury-world": "Imperial Guard - Armoury World Regiment 1.11",
    "relic-tank-company": "Space Marines - Relic Tank company 1.0",
    "heavy-assault-company": "Space Marines - Heavy assault company 1.04",
    "vanguard-company": "Space Marines - Vanguard company 1.0",
}
HEADER = re.compile(r"^(.+?)(?:\s+Type:|:)\s*(\S+)\s+Speed:\s*(.*?)\s+Armour:\s*(.*?)\s+CC:\s*(.*?)\s+FF:\s*(.*)$", re.I)
RULES = {"Space Marine Transports", "They Shall Know No Fear", "Imperial Void Shields",
         "Automata", "Commissars", "Transports", "Bravery", "Knight Technology", "Knights Drop Keep"}
def clean(s):
    return " ".join(s.split())

def word_source(path, key):
    doc = Document(path)
    profiles, rules, initiative = {}, {}, ""
    profile = rule = None
    for p in doc.paragraphs:
        for line in p.text.splitlines():
            line = clean(line)
            if not line:
                continue
            match = HEADER.match(line)
            if match:
                name, *stats = match.groups()
                profile = profiles[name.strip()] = [*stats, []]
                rule = None
            elif re.fullmatch(r".+ Type: SC", line):
                profile = profiles[line.split(" Type:")[0]] = ["SC", "n/a", "n/a", "n/a", "n/a", []]
                rule = None
            elif line.endswith(" Forces") or line == "Titan Legion Battlegroups":
                rule = None
                profile = None
            elif "Speed:" in line and "FF:" in line:
                raise ValueError(f"Unparsed profile: {line}")
            elif profile is not None:
                profile[-1].append(line)
            elif "strategy rating" in line:
                initiative, rule = line, None
            elif line in RULES:
                rule = rules.setdefault(line, [])
            elif "army list" in line.lower() or line.startswith("Imperial Navy Aircraft"):
                rule = None
            elif rule is not None:
                rule.append(line)
    tables = [[[clean(c.text) for c in r.cells] for r in t.rows] for t in doc.tables]
    if key == "titan-expansion":
        lines = [clean(l) for p in doc.paragraphs for l in p.text.splitlines() if clean(l)]
        rules["Weapon profiles"] = lines[lines.index("Weapon profiles")+1:lines.index("Titan profiles")]
        rules["Titan scale"] = lines[:next(i for i,l in enumerate(lines) if l.startswith("Add following units"))]
    return dict(profiles=profiles, rules=rules, initiative=initiative, tables=tables)

def tau_source(path):
    profiles = {}
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages[2:]:
            words = page.extract_words()
            columns = page.find_tables()[0].columns
            edges = [c.bbox[0] for c in columns]
            types = {"CH","INF","LV","AV","WE","AC","SC","Infantry"}
            starts = [w["top"] for w in words if abs(w["x0"]-edges[1]) < 2 and w["text"] in types]
            for top, bottom in zip(starts, starts[1:]+[page.height]):
                cells = [[] for _ in edges]
                for w in words:
                    if not top-1 <= w["top"] < bottom-1:
                        continue
                    col = max(i for i,x in enumerate(edges) if w["x0"]+1 >= x)
                    cells[col].append(w)
                def lines(cell):
                    rows = {}
                    for w in cell:
                        rows.setdefault(round(w["top"]), []).append(w["text"])
                    return {y:" ".join(words) for y,words in sorted(rows.items())}
                values = [" ".join(lines(cell).values()) for cell in cells]
                name, *stats = values[:6]
                weapons = [lines(cell) for cell in cells[6:9]]
                attacks = [" ".join(col.get(y,"") for col in weapons).strip() for y in sorted(set().union(*weapons))]
                notes = (["Notes: " + values[9]] if values[9] else [])
                profiles[name] = [*stats, attacks + notes]
        first = pdf.pages[0].extract_text()
        initiative = clean(first[first.index("Vior’la armies"):first.index("Note:")])
        marker = first.split("Note:",1)[1].split("\n",1)[0].strip()
    return dict(profiles=profiles, rules={"Markerlights":[marker]}, initiative=initiative)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", type=Path)
    args = parser.parse_args()
    packs = {key:word_source(args.sources/(name+".docx"), key) for key,name in PACKS.items()}
    packs["viorla-tau"] = tau_source(args.sources/"Viorla Tau 2.5.1.pdf")
    # Keep one line per profile or table row for readable data diffs.
    lines = ["// Generated from the group’s source files with tools/build_house_sources.py.", "const HOUSE_SOURCES = {"]
    for key, pack in packs.items():
        lines.append(f'  "{key}": {{')
        for field in ("initiative","tables","rules","profiles"):
            if field not in pack:
                continue
            value = pack[field]
            if isinstance(value, dict):
                lines.append(f'    "{field}": {{')
                lines.extend("      "+json.dumps(k,ensure_ascii=False)+": "+json.dumps(v,ensure_ascii=False)+"," for k,v in value.items())
                lines.append("    },")
            else:
                lines.append(f'    "{field}": '+json.dumps(value,ensure_ascii=False)+",")
        lines.append("  },")
    lines.append("};\n")
    (Path(__file__).resolve().parents[1]/"docs"/"house-sources.js").write_text("\n".join(lines), encoding="utf-8")

if __name__ == "__main__":
    main()
