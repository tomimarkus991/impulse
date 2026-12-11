"""Uploaded photos -> the seed's `pictures`, so the app shows them.

Each exercise gets its photos' addresses in order (1, 2, ...), on the `public` variant, with
?v=<first 8 of the file's hash>: a replaced photo gets a new address, so phones download it again.
The user's own exercises aren't in the seed, so their photos are only listed.
Usage: seed.py impulse_exercise_pictures/compressed/uploaded.json mobile/src/db/seed/exercises.json
"""

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

uploaded_path, seed_path = Path(sys.argv[1]), Path(sys.argv[2])
uploaded = json.loads(uploaded_path.read_text()) if uploaded_path.exists() else {}
seed = json.loads(seed_path.read_text())
by_id = {e["id"]: e for e in seed}

pictures = defaultdict(dict)
for name, up in sorted(uploaded.items()):
    m = re.fullmatch(r"impulse/exercises/([^/]+)/(\d+)", up["id"])
    if not m or not up.get("url"):
        continue
    if m[1] not in by_id:
        print(f"note  {name}: your own exercise isn't in the seed, so the app won't show it from there")
        continue
    url = re.sub(r"/[^/]+$", "/public", up["url"])
    pictures[m[1]][int(m[2])] = f"{url}?v={up['sha256'][:8]}"

changed = 0
for ex_id, photos in pictures.items():
    urls = [photos[n] for n in sorted(photos)]
    if by_id[ex_id].get("pictures") != urls:
        by_id[ex_id]["pictures"] = urls
        changed += 1
if changed:
    seed_path.write_text(json.dumps(seed, indent=2, ensure_ascii=False) + "\n")
total = sum(map(len, pictures.values()))
print(f"Seed: {changed} exercise(s) updated, {total} photo(s) of {len(pictures)} exercise(s) in all")
