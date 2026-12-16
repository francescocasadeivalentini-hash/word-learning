import json
import re
import struct
import zlib
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
MD_PATH = BASE_DIR / "docs" / "IELTS_C1_Vocabolario_e_Regole.md"
WORDS_JS_PATH = BASE_DIR / "words.js"
ICONS_DIR = BASE_DIR / "icons"

CATEGORY_MAP = {
    "A": "Connettivi e Avverbi",
    "B": "Verbi e Phrasal Verbs",
    "C": "Sostantivi",
    "D": "Aggettivi",
}

# Balanced slices per category across 6 days (Monday-Saturday):
# Total = [56, 56, 56, 56, 55, 55] = 334 words
DAY_SLICES = {
    "A": [7, 7, 7, 7, 6, 6],        # 40
    "B": [20, 20, 20, 20, 20, 19],  # 119
    "C": [21, 21, 22, 22, 21, 22],  # 129
    "D": [8, 8, 7, 7, 8, 8],        # 46
}


def strip_markdown(text: str) -> str:
    text = re.sub(r"~~([^~]+)~~", r"\1", text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"\1", text)
    text = re.sub(r"\*([^*]+)\*", r"\1", text)
    text = re.sub(r"`([^`]+)`", r"\1", text)
    return re.sub(r"\s+", " ", text).strip()


def normalize_answer_str(s: str) -> str:
    s = s.lower().strip()
    s = s.replace("’", "'").replace("‘", "'")
    s = re.sub(r"\s+", " ", s)
    return s


def expand_single_english(phrase: str) -> set[str]:
    out = set()
    p = normalize_answer_str(phrase)
    out.add(p)

    no_parens = re.sub(r"\s*\([^)]*\)", "", p).strip()
    with_parens_text = re.sub(r"[()]", "", p)
    with_parens_text = re.sub(r"\s+", " ", with_parens_text).strip()

    candidates = {p, no_parens, with_parens_text}

    expanded = set()
    for c in candidates:
        if not c:
            continue
        expanded.add(c)
        if c.startswith("to "):
            expanded.add(c[3:].strip())
        if any(uk in c for uk in ("favour", "flavour", "harbour", "neighbour")):
            expanded.add(c.replace("ou", "o"))
    return expanded


def expand_english_variants(raw_en: str) -> list[str]:
    variants = set()
    raw_clean = strip_markdown(raw_en).strip()
    variants.add(normalize_answer_str(raw_clean))

    if " / " in raw_clean:
        parts = [p.strip() for p in raw_clean.split(" / ") if p.strip()]
        for v in (" ".join(parts), "/".join(parts), ", ".join(parts), " and ".join(parts)):
            variants.add(normalize_answer_str(v))
        if raw_clean.lower() != "east / west":
            for p in parts:
                variants.update(expand_single_english(p))
    else:
        variants.update(expand_single_english(raw_clean))

    variants.update(expand_single_english(raw_clean))
    return sorted(v for v in variants if v)


def extract_irregular_badges(rest: str) -> tuple[str, list[dict]]:
    badges = []
    pattern = re.compile(r"([🔸🔹🔺])\s*`\[([^\]]+)\]`")
    for match in pattern.finditer(rest):
        emoji, content = match.group(1), match.group(2)
        kind = "verbo" if emoji == "🔸" else ("nome" if emoji == "🔹" else "aggettivo")
        badges.append({"emoji": emoji, "kind": kind, "detail": content})

    cleaned = pattern.sub("", rest).strip()
    cleaned = re.sub(r"\s*·\s*$", "", cleaned).strip()
    return cleaned, badges


def parse_chapter_1() -> list[dict]:
    content = MD_PATH.read_text(encoding="utf-8")
    m_start = re.search(r"^## 1\..*$", content, re.MULTILINE)
    m_end = re.search(r"^## 2\..*$", content, re.MULTILINE)
    if not m_start or not m_end:
        raise RuntimeError("Could not locate Chapter 1 boundaries in markdown file.")

    chap1 = content[m_start.end():m_end.start()]
    current_cat = None
    entries = []

    for line in chap1.splitlines():
        line = line.strip()
        if line.startswith("### "):
            cat_letter = line[4:5]
            if cat_letter in CATEGORY_MAP:
                current_cat = cat_letter
            continue

        m_item = re.match(r"^(\d+)\.\s+(.*)$", line)
        if not m_item:
            continue

        word_id = int(m_item.group(1))
        body = m_item.group(2).strip()
        body_no_badges, badges = extract_irregular_badges(body)

        if " — " in body_no_badges:
            left_raw, right_raw = body_no_badges.split(" — ", 1)
            direction = "EN_IT"
            prompt_clean = strip_markdown(left_raw)
            m_notes = re.match(r"^(.*?)\s+\*\((.+)\)\*\s*$", right_raw.strip())
            if m_notes:
                meaning_raw = m_notes.group(1).strip()
                notes = strip_markdown(m_notes.group(2).strip())
            else:
                meaning_raw = right_raw.strip()
                notes = ""

            prompt = prompt_clean
            answer = strip_markdown(meaning_raw)
            left_for_en = re.sub(r"\*\([^)]*\)\*", "", left_raw)
            accepted_en = expand_english_variants(left_for_en)
        elif " → " in body_no_badges:
            left_raw, right_raw = body_no_badges.split(" → ", 1)
            direction = "IT_EN"
            prompt = strip_markdown(left_raw)
            m_en = re.match(r"^\*\*([^*]+)\*\*(.*)$", right_raw.strip())
            if m_en:
                en_answer = m_en.group(1).strip()
                extra_raw = m_en.group(2).strip()
            else:
                en_answer = strip_markdown(right_raw)
                extra_raw = ""
            notes = strip_markdown(extra_raw).strip("() ") if extra_raw else ""
            answer = en_answer
            accepted_en = expand_english_variants(en_answer)
        else:
            raise ValueError(f"Unrecognized separator on item {word_id}: {line}")

        entries.append({
            "id": word_id,
            "catCode": current_cat,
            "category": CATEGORY_MAP[current_cat],
            "direction": direction,
            "prompt": prompt,
            "answer": answer,
            "acceptedEnglish": accepted_en,
            "notes": notes,
            "irregular": badges,
        })

    return entries


def assign_day_groups(entries: list[dict]) -> list[dict]:
    by_cat = {"A": [], "B": [], "C": [], "D": []}
    for e in entries:
        by_cat[e["catCode"]].append(e)

    for cat, items in by_cat.items():
        expected = sum(DAY_SLICES[cat])
        if len(items) != expected:
            raise RuntimeError(f"Category {cat} expected {expected} items, got {len(items)}")

    day_buckets = {d: [] for d in range(1, 7)}
    for cat in ("A", "B", "C", "D"):
        idx = 0
        for day_idx, count in enumerate(DAY_SLICES[cat], start=1):
            chunk = by_cat[cat][idx:idx + count]
            for item in chunk:
                item["dayGroup"] = day_idx
                day_buckets[day_idx].append(item)
            idx += count

    ordered_all = []
    for d in range(1, 7):
        ordered_all.extend(day_buckets[d])
    return ordered_all


def make_png(width: int, height: int, rgba_rows: list[bytes]) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack("!I", len(data)) + tag + data + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack("!IIBBBBB", width, height, 8, 6, 0, 0, 0)
    raw_data = b"".join(b"\x00" + row for row in rgba_rows)
    idat = zlib.compress(raw_data, 9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def render_app_icon(size: int) -> bytes:
    """Render an iOS-style indigo/blue gradient icon with white 'WL' monogram."""
    glyph_w = [
        "10001",
        "10001",
        "10001",
        "10101",
        "11011",
        "11011",
        "10001",
    ]
    glyph_l = [
        "10000",
        "10000",
        "10000",
        "10000",
        "10000",
        "10000",
        "11111",
    ]
    rows = []
    scale = max(2, size // 18)
    total_w = (5 + 2 + 5) * scale
    total_h = 7 * scale
    start_x = (size - total_w) // 2
    start_y = (size - total_h) // 2

    for y in range(size):
        row = bytearray()
        t_y = y / max(1, size - 1)
        for x in range(size):
            t_x = x / max(1, size - 1)
            t = 0.55 * t_y + 0.45 * t_x
            r = int(28 + (79 - 28) * (1 - t))
            g = int(42 + (70 - 42) * (1 - t))
            b = int(120 + (229 - 120) * (1 - t))

            dx = x - size / 2
            dy = y - size / 2
            dist = (dx * dx + dy * dy) ** 0.5
            if abs(dist - size * 0.40) < size * 0.012:
                r = min(255, r + 35)
                g = min(255, g + 45)
                b = min(255, b + 30)

            in_glyph = False
            if start_y <= y < start_y + total_h and start_x <= x < start_x + total_w:
                gx = (x - start_x) // scale
                gy = (y - start_y) // scale
                if gx < 5 and glyph_w[gy][gx] == "1":
                    in_glyph = True
                elif 7 <= gx < 12 and glyph_l[gy][gx - 7] == "1":
                    in_glyph = True

            if in_glyph:
                row.extend((255, 255, 255, 255))
            else:
                row.extend((r, g, b, 255))
        rows.append(bytes(row))
    return make_png(size, size, rows)


def main():
    entries = parse_chapter_1()
    if len(entries) != 334:
        raise RuntimeError(f"Expected 334 entries in Chapter 1, found {len(entries)}")

    assign_day_groups(entries)
    entries_sorted = sorted(entries, key=lambda e: e["id"])
    js_content = (
        "// Auto-generated from docs/IELTS_C1_Vocabolario_e_Regole.md\n"
        f"// Total base words: {len(entries_sorted)}\n"
        "window.IELTS_WORDS = "
        + json.dumps(entries_sorted, ensure_ascii=False, indent=2)
        + ";\n"
    )
    WORDS_JS_PATH.write_text(js_content, encoding="utf-8")

    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    for filename, sz in [
        ("apple-touch-icon.png", 180),
        ("icon-192.png", 192),
        ("icon-512.png", 512),
    ]:
        (ICONS_DIR / filename).write_bytes(render_app_icon(sz))

    counts = [sum(1 for e in entries_sorted if e["dayGroup"] == d) for d in range(1, 7)]
    it_en = [e for e in entries_sorted if e["direction"] == "IT_EN"]
    first_day1 = next(e for e in entries_sorted if e["dayGroup"] == 1)
    print(f"Total extracted words: {len(entries_sorted)}")
    print(f"Day 1..6 counts: {counts} (sum={sum(counts)})")
    print(f"First word of Day 1: #{first_day1['id']} {first_day1['prompt']} ({first_day1['direction']})")
    print(f"IT_EN entries ({len(it_en)}): {[f'#{e['id']} {e['prompt']} -> {e['answer']}' for e in it_en]}")
    print("Generated words.js and WL PNG icons successfully.")


if __name__ == "__main__":
    main()
