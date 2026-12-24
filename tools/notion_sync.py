#!/usr/bin/env python3
"""Build the wardrobe site straight from the Notion 同款資料庫 through the Notion API.

Usage (GitHub Actions runs this every day):
    NOTION_TOKEN=secret_xxx python3 tools/notion_sync.py _site

Writes _site/index.html, style.css, app.js (copied from site/), data.json and img/.
Only rows whose 狀態 is build.PUBLISHED_STATUS (已完成) are published. 購買連結 is never published.
Extra pictures in extra/<名稱>/ are merged in, the same way build.py does it.
"""
import hashlib, json, os, shutil, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build import (LOBBY_ROWS, NOTION_COLORS, PLAYER_COLORS, PUBLISHED_STATUS,  # noqa: E402
                   clean, save_image)

DATABASE_ID = os.environ.get("NOTION_DATABASE_ID", "1e5344175b7480258099d3b68d316e06")
API = "https://api.notion.com/v1"
ROOT = Path(__file__).resolve().parent.parent


def call(method, path, body=None):
    req = urllib.request.Request(
        API + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": "Bearer " + os.environ["NOTION_TOKEN"],
                 "Notion-Version": "2022-06-28", "Content-Type": "application/json"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < 4:
                time.sleep(2 ** attempt)
                continue
            sys.exit(f"Notion API {e.code} on {path}: {e.read().decode()[:300]}")


def all_rows():
    rows, cursor = [], None
    while True:
        body = {"page_size": 100}
        if cursor:
            body["start_cursor"] = cursor
        res = call("POST", f"/databases/{DATABASE_ID}/query", body)
        rows += res["results"]
        if not res.get("has_more"):
            return rows
        cursor = res["next_cursor"]


def prop(page, name):
    """Plain-text value of a Notion property, whatever its type."""
    p = page["properties"].get(name)
    if not p:
        return ""
    t = p["type"]
    v = p[t]
    if t in ("title", "rich_text"):
        return clean("".join(x.get("plain_text", "") for x in v))
    if t in ("select", "status"):
        return (v or {}).get("name", "")
    if t == "multi_select":
        return ", ".join(x["name"] for x in v)
    if t == "date":
        return ((v or {}).get("start") or "")[:10]
    if t in ("url", "email", "phone_number"):
        return v or ""
    return ""


def prop_files(page, name):
    """URLs from a Files property (submissions upload pictures there)."""
    p = page["properties"].get(name)
    if not p or p["type"] != "files":
        return []
    return [f["file"]["url"] if f["type"] == "file" else f["external"]["url"] for f in p["files"]]


def page_images(page_id):
    """{'src': [urls], 'item': [urls]} from the 來源圖示 / 品項圖示 sections of a page."""
    out, section, cursor = {"src": [], "item": [], "origin": ""}, None, None
    while True:
        q = f"?page_size=100" + (f"&start_cursor={cursor}" if cursor else "")
        res = call("GET", f"/blocks/{page_id}/children{q}")
        for b in res["results"]:
            t = b["type"]
            if t.startswith("heading_"):
                text = "".join(x.get("plain_text", "") for x in b[t]["rich_text"])
                section = "src" if "來源" in text else "item" if "品項" in text else None
            elif t == "paragraph" and not out["origin"]:
                # Submissions put the free-text source on the first line, e.g. 「來源出處：12 月 20 日直播」
                text = "".join(x.get("plain_text", "") for x in b[t]["rich_text"]).strip()
                if text.startswith("來源出處"):
                    out["origin"] = text[4:].lstrip("：: ").strip()
            elif t == "image" and section:
                img = b["image"]
                url = img["file"]["url"] if img["type"] == "file" else img["external"]["url"]
                out[section].append(url)
        if not res.get("has_more"):
            return out
        cursor = res["next_cursor"]
        time.sleep(0.35)


def download(url, dest):
    req = urllib.request.Request(url, headers={"User-Agent": "lck-wardrobe-sync"})
    with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
        shutil.copyfileobj(r, f)


def main(out):
    out = Path(out)
    shutil.rmtree(out, ignore_errors=True)
    (out / "img").mkdir(parents=True)
    for f in ("style.css", "app.js", "og.jpg"):
        shutil.copy(ROOT / "site" / f, out / f)
    # Version the CSS/JS links on every build so browsers never keep an old copy
    ver = time.strftime("%Y%m%d%H%M%S")
    html = (ROOT / "site" / "index.html").read_text(encoding="utf-8")
    html = html.replace('href="style.css"', f'href="style.css?v={ver}"').replace('src="app.js"', f'src="app.js?v={ver}"')
    (out / "index.html").write_text(html, encoding="utf-8")
    (out / ".nojekyll").touch()
    tmp = Path(tempfile.mkdtemp())

    items, skipped, failed = [], [], []
    for page in all_rows():
        name = prop(page, "名稱")
        if not name:
            continue
        status = prop(page, "狀態")
        if status != PUBLISHED_STATUS:
            skipped.append(status or "沒填狀態")
            continue
        pid = page["id"].replace("-", "")
        rec = {
            "id": pid, "name": name, "player": prop(page, "選手"),
            "brand": prop(page, "品牌名稱"), "item": prop(page, "品項名稱"),
            "type": prop(page, "品項類型"),
            "srcType": prop(page, "來源類型"), "srcDate": prop(page, "來源日期"),
            "srcUrl": prop(page, "來源連結"), "post": prop(page, "社群貼文"),
            "note": prop(page, "備註"), "noteEn": prop(page, "英文備註"), "color": prop(page, "顏色"), "src": [], "img": [],
        }
        sources = page_images(page["id"])
        rec["origin"] = sources["origin"]
        # Approved submissions keep their pictures in Files properties
        sources["src"] += [u for u in prop_files(page, "投稿來源圖") if u not in sources["src"]]
        sources["item"] += [u for u in prop_files(page, "投稿單品圖") if u not in sources["item"]]
        extra = ROOT / "extra" / name
        local = {"src": [], "item": []}
        if extra.is_dir():
            for f in sorted(extra.iterdir()):
                local["src" if f.name.startswith("src") else "item"].append(f)
        for kind, key in (("src", "src"), ("item", "img")):
            files = []
            for n, url in enumerate(sources[kind], 1):
                raw = tmp / f"{pid}-{kind}-{n}"
                try:
                    download(url, raw)
                    files.append(raw)
                except Exception as e:
                    failed.append(f"{name}: {e}")
            for n, f in enumerate(files + local[kind], 1):
                fn = f"{pid}-{kind}-{n}.jpg"
                try:
                    save_image(f, out / "img" / fn)
                    # Content hash in the URL: a replaced picture gets a new address, so no browser shows the old one
                    digest = hashlib.md5((out / "img" / fn).read_bytes()).hexdigest()[:10]
                    rec[key].append(f"img/{fn}?v={digest}")
                except Exception as e:
                    failed.append(f"{name}: {e}")
        items.append(rec)
        time.sleep(0.35)

    players = sorted({i["player"] for i in items if i["player"]},
                     key=lambda n: -sum(i["player"] == n for i in items))
    data = {"players": [{"name": n, "color": NOTION_COLORS[PLAYER_COLORS.get(n, "default")]} for n in players],
            "items": items, "rows": LOBBY_ROWS}
    (out / "data.json").write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    print(f"{len(items)} 筆上架，{len(skipped)} 筆未完成略過，"
          f"{sum(len(i['img']) + len(i['src']) for i in items)} 張圖片")
    if skipped:
        # Counts only: the logs of a public repository are public
        print("未上架：" + "、".join(f"{s} {skipped.count(s)} 筆" for s in sorted(set(skipped))))
    for f in failed:
        print("::warning::圖片下載失敗 " + f)


if __name__ == "__main__":
    if len(sys.argv) != 2 or "NOTION_TOKEN" not in os.environ:
        sys.exit(__doc__)
    main(sys.argv[1])
