#!/usr/bin/env python
"""Put new Substack letters on theatosam.com with nobody running anything.

Tier 2 (standalone + internet). Runs hourly from Windows Task Scheduler ("theatosam letters
sync"). Reads the Substack feed; if the newest letter's link is not in index.html yet, runs
letters_sync.py, commits and pushes. Vercel deploys the push. Quiet when up to date.

Why the PC and not GitHub Actions: Substack answers GitHub's servers with HTTP 403
(checked 2026-12-15). Log: tools/letters_auto.log (last 200 lines kept).
Kill switch: schtasks /Delete /TN "theatosam letters sync" /F

  python tools/letters_auto.py            # check once, sync + push if a letter is new
  python tools/letters_auto.py --dry-run  # check only, change nothing
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from letters_sync import FEED, fetch  # noqa: E402

LOG = ROOT / "tools" / "letters_auto.log"
COVERS = ":(glob)assets/img/letter-*.webp"


def log(msg: str) -> None:
    line = f"{datetime.now():%Y-%m-%d %H:%M} {msg}"
    print(line)
    lines = LOG.read_text(encoding="utf-8").splitlines() if LOG.exists() else []
    LOG.write_text("\n".join((lines + [line])[-200:]) + "\n", encoding="utf-8")


def git(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    try:
        feed = fetch(FEED).decode("utf-8", "replace")
    except OSError as e:
        log(f"feed unreachable: {e}")  # offline hour; the next run tries again
        return 0
    m = re.search(r"<link>(https://theatosam\.substack\.com/p/[^<]+)</link>", feed)
    if not m:
        log("feed read but no letter link found")
        return 1
    newest = m.group(1)
    if newest in (ROOT / "index.html").read_text(encoding="utf-8"):
        if not a.dry_run and git("log", "origin/master..HEAD", "--oneline", "--grep",
                                 "sync from Substack").stdout.strip():
            return push()  # an earlier push failed: send it now
        return 0  # up to date: stay quiet, no log line
    log(f"new letter: {newest}")
    if a.dry_run:
        return 0

    pull = git("pull", "--ff-only", "-q")
    if pull.returncode:
        log(f"git pull failed, skipped: {pull.stderr.strip()[:200]}")
        return 1
    sync = subprocess.run([sys.executable, str(ROOT / "tools" / "letters_sync.py")],
                          cwd=ROOT, capture_output=True, text=True)
    if sync.returncode:
        git("checkout", "--", "index.html", COVERS)
        log(f"letters_sync failed, page left as it was: {sync.stderr.strip()[-200:]}")
        return 1
    git("add", "index.html", COVERS)
    if git("diff", "--cached", "--quiet").returncode == 0:
        log("sync ran but nothing changed")
        return 0
    git("commit", "-q", "-m", "Letters: sync from Substack (automatic)")
    return push()


def push() -> int:
    for _ in range(3):
        r = git("push", "-q", "origin", "master")
        if r.returncode == 0:
            log("pushed; Vercel deploys it")
            return 0
        time.sleep(20)
    log(f"push failed 3 times, commit kept for the next run: {r.stderr.strip()[:200]}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
