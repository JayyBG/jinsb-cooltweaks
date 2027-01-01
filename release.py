#!/usr/bin/env python3
"""Puts the built packages in the GitHub release "packages" and points repo.json at them, so GitHub counts the downloads.

Run it in this folder after a build (see README.md). Needs the GitHub command line tool `gh`, signed in.
  python3 release.py          upload what is new, then rewrite repo.json
  python3 release.py stats    show the downloads of every version

A package that is already in the release is never replaced: that would set its counter back to zero. Raise the version instead.
"""
import hashlib, json, subprocess, sys

REPO, TAG = "JayyBG/jinsb-cooltweaks", "packages"
URL = f"https://github.com/{REPO}/releases/download/{TAG}/"


def assets():
    out = subprocess.run(["gh", "api", f"repos/{REPO}/releases/tags/{TAG}"], capture_output=True, text=True)
    if out.returncode:
        sys.exit(f"cannot read the release: {out.stderr.strip()}")
    return {a["name"]: a for a in json.loads(out.stdout)["assets"]}


def stats():
    rows = sorted(assets().values(), key=lambda a: -a["download_count"])
    for a in rows:
        print(f'{a["download_count"]:6}  {a["name"].removesuffix(".json")}')
    print(f'{sum(a["download_count"] for a in rows):6}  total')


def publish():
    index, there = json.load(open("repo.json")), assets()
    for p in index["packages"]:
        name = p["file"].rsplit("/", 1)[-1]
        data = open(f"packages/{name}", "rb").read()
        digest = hashlib.sha256(data).hexdigest()
        if digest != p["sha256"]:
            sys.exit(f"{name}: not the file repo.json lists, build again")
        if name not in there:
            subprocess.run(["gh", "release", "upload", TAG, f"packages/{name}", "--repo", REPO], check=True)
        elif there[name]["digest"] != f"sha256:{digest}":
            sys.exit(f"{name}: the release has another file with this version, raise the version")
        p["file"] = URL + name
    there = assets()
    for p in index["packages"]:
        a = there.get(p["file"].rsplit("/", 1)[-1])
        if not a or a["state"] != "uploaded" or a["digest"] != "sha256:" + p["sha256"]:
            sys.exit(f'{p["id"]}: the upload did not arrive whole, repo.json is unchanged')
    with open("repo.json", "w") as f:
        json.dump(index, f, indent=1, ensure_ascii=False)
    print(f'{len(index["packages"])} packages in the release, repo.json points at them')


stats() if sys.argv[1:] == ["stats"] else publish()
