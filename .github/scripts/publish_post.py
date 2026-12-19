#!/usr/bin/env python3
"""Validate and add an owner-authored Markdown post to the public journal index."""
import json, os, re, sys
from datetime import datetime, timezone
from pathlib import Path

AUTHOR = "KernelGhost-gif"
ALLOWED = {"systems", "android", "ai", "devlog"}

def fail(message):
    print("::error::" + message)
    raise SystemExit(1)

if os.environ.get("PUBLISH_ACTOR") != AUTHOR:
    fail("Only KernelGhost-gif can publish through this workflow.")

title = os.environ.get("POST_TITLE", "").strip()
excerpt = os.environ.get("POST_EXCERPT", "").strip()
category = os.environ.get("POST_CATEGORY", "").strip().lower()
tags_raw = os.environ.get("POST_TAGS", "")
content = os.environ.get("POST_CONTENT", "").strip()

if not 8 <= len(title) <= 140: fail("Title must contain 8–140 characters.")
if not 30 <= len(excerpt) <= 260: fail("Summary must contain 30–260 characters.")
if category not in ALLOWED: fail("Choose a valid journal category.")
if not 120 <= len(content) <= 30000: fail("Article body must contain 120–30,000 characters.")
if "\x00" in title + excerpt + content: fail("Null bytes are not allowed.")

def slugify(value):
    value = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return value[:72].strip("-") or "field-note"

date = datetime.now(timezone.utc).date().isoformat()
base_slug = date + "-" + slugify(title)
tags = list(dict.fromkeys(x.strip()[:32] for x in tags_raw.split(",") if x.strip()))[:8]
read_time = max(1, (len(content.split()) + 219) // 220)
path = Path("posts/index.json")
path.parent.mkdir(parents=True, exist_ok=True)
if path.exists():
    try: posts = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError: fail("posts/index.json is invalid JSON; refusing to overwrite.")
else:
    posts = []
if not isinstance(posts, list): fail("posts/index.json must be a JSON array.")
slug, suffix = base_slug, 2
while any(isinstance(p, dict) and p.get("slug") == slug for p in posts):
    slug = f"{base_slug}-{suffix}"
    suffix += 1
posts.append({"slug":slug,"title":title,"excerpt":excerpt,"category":category,"tags":tags,
              "date":date,"readTime":read_time,"content":content,"author":AUTHOR})
posts.sort(key=lambda p:(str(p.get("date","")),str(p.get("slug",""))),reverse=True)
tmp = path.with_suffix(".tmp")
tmp.write_text(json.dumps(posts,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
tmp.replace(path)
print(f"Validated and added journal entry: {slug}")
