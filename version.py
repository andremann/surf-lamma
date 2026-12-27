#!/usr/bin/env python3
"""Puts a version on the scripts and styles of every page, like ./js/map.js?v=1a2b3c4d,
so that browsers never mix a new page with old files. It is made from the content of
each file. Run it before committing a change in js/ or css/."""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def versioned(match):
    content = (ROOT / match[2]).read_bytes()
    return match[1] + match[2] + '?v=' + hashlib.sha256(content).hexdigest()[:8] + '"'


for page in sorted(ROOT.glob('*.html')):
    before = page.read_bytes().decode()
    after = re.sub(r'((?:src|href)="\./)((?:js|css)/[^"?]+)(?:\?v=\w+)?"', versioned, before)
    if after != before:
        page.write_bytes(after.encode())
        print('Updated', page.name)
