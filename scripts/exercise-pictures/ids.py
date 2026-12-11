"""Shot code -> Cloudflare image id for each compressed photo, written to <compressed>/ids.json.

D-042-1.webp -> "<exercise id>/1". Badly named photos are listed and left out.
Usage: ids.py shot-codes.json impulse_exercise_pictures/compressed
"""

import json
import re
import sys
from pathlib import Path

codes = json.loads(Path(sys.argv[1]).read_text())
out = Path(sys.argv[2])
ids = {}
for p in sorted(out.glob("*.webp")):
    m = re.fullmatch(r"([A-P]-\d{3})-(\d)", p.stem)
    if not m:
        print(f"check {p.name}: name it like D-042-1")
    elif m[1] not in codes:
        print(f"check {p.name}: no exercise has shot code {m[1]}")
    else:
        ids[p.stem] = f"{codes[m[1]]}/{m[2]}"
(out / "ids.json").write_text(json.dumps(ids, indent=1) + "\n")
