"""Fetch real title/thumbnail/language for candidate seed URLs. Writes meta.json next to this script."""
import html
import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent
URLS = [u.strip() for u in (HERE / "urls.txt").read_text().splitlines() if u.strip() and not u.startswith("#")]
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"


def get(url, timeout=15):
    parts = urllib.parse.urlsplit(url)
    url = urllib.parse.urlunsplit(parts._replace(path=urllib.parse.quote(parts.path, safe="/%")))
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.geturl(), r.read(600_000).decode("utf-8", "replace")


def meta(page, key):
    for pat in (
        rf'<meta[^>]+(?:property|name)=["\']{re.escape(key)}["\'][^>]*content=["\']([^"\']*)["\']',
        rf'<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']{re.escape(key)}["\']',
    ):
        m = re.search(pat, page, re.I)
        if m and m.group(1).strip():
            return html.unescape(m.group(1).strip())
    return None


def fetch(url):
    try:
        if "youtube.com" in url or "youtu.be" in url:
            _, _, body = get("https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(url, safe=""))
            d = json.loads(body)
            vid = urllib.parse.parse_qs(urllib.parse.urlparse(url).query).get("v", [None])[0]
            return {"url": url, "ok": True, "title": d["title"], "author": d.get("author_name"),
                    "thumbnail": f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg" if vid else d.get("thumbnail_url"),
                    "lang": None, "description": None}
        status, final, page = get(url)
        title = meta(page, "og:title")
        if not title:
            m = re.search(r"<title[^>]*>(.*?)</title>", page, re.I | re.S)
            title = html.unescape(m.group(1).strip()) if m else None
        lang = re.search(r'<html[^>]*\blang=["\']([a-zA-Z-]+)', page)
        return {"url": url, "final": final, "ok": status == 200 and bool(title), "title": title,
                "description": meta(page, "og:description") or meta(page, "description"),
                "thumbnail": meta(page, "og:image"), "author": meta(page, "author"),
                "lang": lang.group(1).split("-")[0].lower() if lang else None}
    except Exception as e:  # noqa: BLE001 - report and move on
        return {"url": url, "ok": False, "error": repr(e)[:200]}


with ThreadPoolExecutor(12) as pool:
    results = list(pool.map(fetch, URLS))
(HERE / "meta.json").write_text(json.dumps(results, ensure_ascii=False, indent=1))
for r in results:
    print("OK " if r["ok"] else "BAD", r["url"], "|", (r.get("title") or r.get("error") or "")[:90], "| img" if r.get("thumbnail") else "")
print(sum(r["ok"] for r in results), "/", len(results), file=sys.stderr)
