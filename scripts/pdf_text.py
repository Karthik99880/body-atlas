import json
import sys

import pymupdf

SAME_ROW = 4

pages = []
for page in pymupdf.open(sys.argv[1]):
    rows = []
    for x0, y0, x1, y1, word, *_ in sorted(page.get_text("words"), key=lambda w: w[1] + w[3]):
        middle = (y0 + y1) / 2
        if not rows or middle - rows[-1][0] > SAME_ROW:
            rows.append((middle, []))
        rows[-1][1].append((x0, word))
    pages.append("\n".join(" ".join(word for _, word in sorted(words)) for _, words in rows))
print(json.dumps(pages))
