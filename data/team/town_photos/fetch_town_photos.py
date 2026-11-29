"""Fetch a fixed list of openly licensed photos from Wikimedia Commons for the home page.

Run from the repo root:  python data/team/town_photos/fetch_town_photos.py

Every photo is named explicitly below, so the script always gets the same files.
Photos with identifiable crowds of people are left out on purpose. It reads each
file's licence from Commons and refuses anything that is not CC0, public domain, CC BY or
CC BY-SA. The photos are real places in Ontario, used as stand-ins for Fergie (which is
fictional), and the site says so next to every photo.

Writes:
  data/team/town_photos/photos.json     credits, licences and sources, one record per photo
  web/public/town-photos/<id>.jpg       the images (900 px wide, kept small for slow connections).
  The home page collage also uses <id>-sm.jpg copies (480 px wide, made from these with
  `sips -Z 480 -s formatOptions 55`), so the first screen stays light on a slow phone
Needs only the Python 3 standard library and internet access.
"""

import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT_JSON = ROOT / "data/team/town_photos/photos.json"
OUT_DIR = ROOT / "web/public/town-photos"
API = "https://commons.wikimedia.org/w/api.php"
UA = "FergiePortalHackathon/1.0 (K-Dub Hacks 2026 project; fetches a few CC-licensed photos)"
ALLOWED = ("cc0", "public domain", "cc by 2", "cc by 3", "cc by 4", "cc by-sa 2", "cc by-sa 3", "cc by-sa 4")

# id, Commons file title, caption (what the photo shows, plainly), alt text
PHOTOS = [
    ("downtown", "File:Fergus, Ontario (21218852183).jpg",
     "A stone clock tower and main street corner in Fergus, Ontario, one of the towns Fergie is modelled on.",
     "A stone building with a clock tower on a small-town street corner"),
    ("bridge", "File:Victoria Bridge, St. Marys, Ontario (21217974033).jpg",
     "Looking across the Victoria Bridge into downtown St. Marys, Ontario, a stand-in for Fergie's Bridge Street.",
     "A small-town main street seen from a stone bridge with flower planters"),
    ("river", "File:Speed River view in Guelph's Riverside Park.jpg",
     "A river in Riverside Park, Guelph, Ontario, a stand-in for the Bannock River.",
     "A calm river with trees along the bank"),
    ("autumn", "File:Autumn Riverside 4585.jpg",
     "A rowboat under autumn leaves on a river, a stand-in for Fergie's river trail.",
     "A rowboat on a river under red autumn leaves"),
    ("stoneblock", "File:M and M Block, St. Marys, Ontario (21216231154).jpg",
     "A limestone commercial block in St. Marys, Ontario, a stand-in for Fergie's stone downtown.",
     "A limestone commercial building"),
]


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def strip_tags(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    today = time.strftime("%Y-%m-%d")
    records = []
    for pid, title, caption, alt in PHOTOS:
        query = urllib.parse.urlencode({
            "action": "query", "titles": title, "prop": "imageinfo", "iiprop": "url|extmetadata",
            "iiurlwidth": 900, "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|Credit",
            "format": "json",
        })
        data = json.loads(get(f"{API}?{query}"))
        page = next(iter(data["query"]["pages"].values()))
        if "imageinfo" not in page:
            sys.exit(f"Not found on Commons: {title}")
        info = page["imageinfo"][0]
        meta = info["extmetadata"]
        licence = strip_tags(meta.get("LicenseShortName", {}).get("value"))
        if not licence.lower().startswith(ALLOWED):
            sys.exit(f"Refusing {title}: licence is '{licence}'")
        artist = strip_tags(meta.get("Artist", {}).get("value")) or "Unknown"
        filename = f"{pid}.jpg"
        (OUT_DIR / filename).write_bytes(get(info["thumburl"]))
        records.append({
            "id": pid,
            "file": f"town-photos/{filename}",
            "alt": alt,
            "caption": caption,
            "artist": artist,
            "license": licence,
            "license_url": strip_tags(meta.get("LicenseUrl", {}).get("value")) or None,
            "source_title": title,
            "source": {"name": "Wikimedia Commons", "url": info["descriptionurl"], "as_of": today},
        })
        print(f"{pid}: {licence}, by {artist[:50]}")
        time.sleep(1)
    OUT_JSON.write_text(json.dumps({
        "about": "Real, openly licensed photos of Ontario places, used as stand-ins for the fictional town of Fergie. Credit the photographer wherever a photo appears.",
        "retrieved": today,
        "photos": records,
    }, indent=2) + "\n")
    print(f"wrote {len(records)} photos")


if __name__ == "__main__":
    main()
