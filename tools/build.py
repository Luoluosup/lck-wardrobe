#!/usr/bin/env python3
"""Turn a Notion "Markdown & CSV" export of 同款資料庫 into the static site's data.

Usage:
    python3 -I build.py <export.zip or extracted folder> <site folder>

Writes <site>/data.json and <site>/img/<id>-src-1.jpg, <id>-item-1.jpg ...
購買連結 is deliberately left out of the site data.
Run it again after every new Notion export; it rewrites data.json and img/.
"""
import csv, hashlib, io, json, re, shutil, sys, tempfile, zipfile
from pathlib import Path
from urllib.parse import unquote

from PIL import Image, ImageOps

MAX_SIDE = 900          # px, longest side of a saved image
QUALITY = 82

# Wardrobe colours follow the select colours used in Notion's 選手 field.
NOTION_COLORS = {
    "red": "#d6202f", "orange": "#ef7d1a", "gray": "#7c7f86", "blue": "#2f6fd6",
    "pink": "#d9468f", "yellow": "#d9a514", "green": "#2f9a5a", "purple": "#7a4bc8",
    "brown": "#8a5a3c", "default": "#555a62",
}
PLAYER_COLORS = {
    "Doran": "red", "Oner": "red", "Faker": "red", "Peyz": "red", "Gumayusi": "red",
    "Keria": "red", "T1": "red", "Zeus": "orange", "Peanut": "orange", "Zeka": "orange",
    "Viper": "orange", "Delight": "orange", "HLE": "orange", "Siwoo": "gray",
    "Deft": "blue", "Lehends": "pink",
}

# Rows whose 狀態 is one of these stay off the site (e.g. public submissions awaiting review).
HIDDEN_STATUS = {"待審核"}

# Lobby layout chosen by the owner: one list per row, left to right. Players not listed stay hidden.
LOBBY_ROWS = [
    ["Zeus", "Oner", "Faker", "Peyz", "Keria"],
    ["Doran", "Peanut", "Gumayusi"],
]


def extract(src: Path) -> Path:
    """Unzip the export (Notion nests zips inside zips) into a temp folder."""
    if src.is_dir():
        return src
    out = Path(tempfile.mkdtemp(prefix="notion-export-"))
    queue = [src]
    while queue:
        z = queue.pop()
        with zipfile.ZipFile(z) as zf:
            for info in zf.infolist():
                target = (out / info.filename).resolve()
                if not str(target).startswith(str(out.resolve())):
                    continue  # skip unsafe paths
                zf.extract(info, out)
                if info.filename.lower().endswith(".zip"):
                    queue.append(target)
    return out


def page_id(name: str) -> str:
    m = re.search(r"([0-9a-f]{32})", name.replace("-", ""))
    return m.group(1) if m else ""


def find_csv(root: Path) -> Path:
    cands = [p for p in root.rglob("*.csv") if "同款資料庫" in p.name]
    cands.sort(key=lambda p: ("_all" not in p.name, len(str(p))))
    if not cands:
        sys.exit("找不到同款資料庫的 CSV")
    return cands[0]


def images_by_section(md: Path) -> dict:
    """Return {'src': [...paths], 'item': [...paths]} from a page's markdown."""
    text = md.read_text(encoding="utf-8")
    out, section = {"src": [], "item": []}, None
    for line in text.splitlines():
        h = re.match(r"^#+\s*(.+)", line)
        if h:
            t = h.group(1)
            section = "src" if "來源" in t else "item" if "品項" in t else None
            continue
        for link in re.findall(r"!\[[^\]]*\]\((.+?\.(?:png|jpe?g|webp|gif|bmp))\)", line, re.I):  # file names may contain ( )
            if section and not link.startswith("http"):
                p = (md.parent / unquote(link)).resolve()
                if p.exists():
                    out[section].append(p)
    return out


def save_image(src: Path, dest: Path):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode not in ("RGB", "L"):
            bg = Image.new("RGB", im.size, (255, 255, 255))
            bg.paste(im, mask=im.convert("RGBA").split()[-1])
            im = bg
        im.thumbnail((MAX_SIDE, MAX_SIDE))
        im.convert("RGB").save(dest, "JPEG", quality=QUALITY, progressive=True)


def iso_date(v):
    m = re.match(r"(\d{4})年(\d{1,2})月(\d{1,2})日", v or "")
    return f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}" if m else (v or "")


def write_packs(site, data):
    """Bundle images as data URIs, one file per player plus one of lobby covers.
    The claude.ai viewer only shows data:/blob: images; a normal host can use img/ directly."""
    import base64
    pdir = site / "packs"
    shutil.rmtree(pdir, ignore_errors=True)
    pdir.mkdir()
    uri = lambda rel: "data:image/jpeg;base64," + base64.b64encode((site / rel).read_bytes()).decode()
    slug = lambda n: re.sub(r"[^a-z0-9]+", "-", n.lower())
    covers = {}
    for p in data["players"]:
        mine = [i for i in data["items"] if i["player"] == p["name"]]
        pack = {rel: uri(rel) for i in mine for rel in i["img"] + i["src"]}
        (pdir / f"{slug(p['name'])}.json").write_text(json.dumps(pack), encoding="utf-8")
        for i in [i for i in mine if i["img"] or i["src"]][:3]:
            rel = (i["img"] or i["src"])[0]
            buf = io.BytesIO()
            with Image.open(site / rel) as im:
                im.thumbnail((240, 240))
                im.save(buf, "JPEG", quality=75)
            covers[rel] = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    (pdir / "covers.json").write_text(json.dumps(covers), encoding="utf-8")


def clean(v):
    v = (v or "").strip()
    return re.sub(r"<[^>]+>", "", v)


def main(src, site):
    root, site = extract(Path(src)), Path(site)
    img_dir = site / "img"
    shutil.rmtree(img_dir, ignore_errors=True)
    img_dir.mkdir(parents=True)

    csv_path = find_csv(root)
    rows = list(csv.DictReader(io.open(csv_path, encoding="utf-8-sig")))
    md_by_id = {page_id(p.name): p for p in root.rglob("*.md")}
    tkey = lambda t: re.sub(r"[\W_]+", "", t).lower()   # Notion renames files: "A.P.C" -> "A P C", double spaces collapse
    md_by_title = {}
    for p in root.rglob("*.md"):
        first = p.read_text(encoding="utf-8").split("\n", 1)[0].lstrip("# ").strip()
        md_by_title[tkey(first or re.sub(r"\s+[0-9a-f]{32}$", "", p.stem))] = p

    items, missing = [], []
    for r in rows:
        name = clean(r.get("名稱"))
        if not name or clean(r.get("狀態")) in HIDDEN_STATUS:
            continue
        md = md_by_title.get(tkey(name))
        pid = page_id(md.name) if md else hashlib.md5(name.encode()).hexdigest()
        imgs = images_by_section(md) if md else {"src": [], "item": []}
        # Pictures added by hand: lck-wardrobe/extra/<名稱>/item-1.jpg, src-1.jpg ...
        extra = site.parent / "extra" / name
        if extra.is_dir():
            for f in sorted(extra.iterdir()):
                kind = "src" if f.name.startswith("src") else "item"
                if f not in imgs[kind]:
                    imgs[kind].append(f)
        rec = {
            "id": pid, "name": name, "player": clean(r.get("選手")),
            "brand": clean(r.get("品牌名稱")), "item": clean(r.get("品項名稱")),
            "type": clean(r.get("品項類型")), "status": clean(r.get("品項狀態")),
            "srcType": clean(r.get("來源類型")), "srcDate": iso_date(clean(r.get("來源日期"))),
            "srcUrl": clean(r.get("來源連結")), "post": clean(r.get("社群貼文")),
            "note": clean(r.get("備註")), "src": [], "img": [],
        }
        for kind, key in (("src", "src"), ("item", "img")):
            for i, p in enumerate(imgs[kind], 1):
                fn = f"{pid}-{kind}-{i}.jpg"
                try:
                    save_image(p, img_dir / fn)
                    rec[key].append("img/" + fn)
                except Exception as e:  # unreadable image: skip it, keep the item
                    print("略過圖片", p, e)
        if not rec["img"] and not rec["src"]:
            missing.append(name)
        items.append(rec)

    players = sorted({i["player"] for i in items if i["player"]},
                     key=lambda n: -sum(i["player"] == n for i in items))
    data = {
        "players": [{"name": n, "color": NOTION_COLORS[PLAYER_COLORS.get(n, "default")]} for n in players],
        "items": items,
        "rows": LOBBY_ROWS,
    }
    write_packs(site, data)
    (site / "data.json").write_text(json.dumps(data, ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"{len(items)} 筆品項，{sum(len(i['img']) + len(i['src']) for i in items)} 張圖片")
    if missing:
        print("沒有圖片的品項：", "、".join(missing))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
