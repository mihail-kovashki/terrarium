#!/usr/bin/env python3
"""
Builds models with Blender, checks them, and writes the list the game reads.

  python3 assets-src/build.py                     build what is missing
  python3 assets-src/build.py rock-basalt         build one family again
  python3 assets-src/build.py rock-basalt --draft FOLDER   quick pictures only
  python3 assets-src/build.py --check             only check, and write the list

Every script here with a FAMILIES list is part of it. A family is one look in a
few shapes. Its models are named kind-look-shape, and a name that has been
released is never changed or removed, because saved jars hold it.
"""
import argparse
import ast
import fcntl
import json
import os
import struct
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
MODELS, THUMBS, LIST = ROOT / "public/models", ROOT / "public/thumbs", ROOT / "src/sim/models.json"
# Other work shares this computer, so only this many builds run at once, whoever starts them.
AT_ONCE, THREADS = 2, 4
BLENDER = ["nice", "-n", "10", "blender", "--background", "--factory-startup", "--threads", str(THREADS)]
BLENDER += ["--python-exit-code", "1", "--python"]
# The most each kind may cover: half its width and half its depth, its height, its triangles and its bytes.
LIMITS = {
    "rock": (0.34, 0.30, 0.56, 2600, 500_000),
    "wood": (0.57, 0.16, 0.46, 3200, 500_000),
    "ornament": (0.22, 0.22, 0.60, 3200, 400_000),
}


def families():
    found = []
    for script in sorted(HERE.glob("*.py")):
        for node in ast.parse(script.read_text()).body:
            if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "FAMILIES":
                found += [{**family, "script": script.name} for family in ast.literal_eval(node.value)]
    return found


def turn():
    """Waits for one of the places to build in."""
    while True:
        for place in range(AT_ONCE):
            handle = open(Path(tempfile.gettempdir()) / f"terrarium-build-{place}.lock", "w")
            try:
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return handle
            except OSError:
                handle.close()
        time.sleep(0.5)


def build(family, shape, draft):
    name = f"{family['kind']}-{family['look']}"
    command = BLENDER + [str(HERE / family["script"]), "--", "--look", family["look"], "--shape", shape]
    if draft:
        command += ["--draft", "--render", draft]
    else:
        command += ["--glb", str(MODELS / f"{name}-{shape}.glb")]
    return blender(command, f"{name}-{shape}")


def draw(family):
    name = f"{family['kind']}-{family['look']}"
    command = BLENDER + [str(HERE / "thumb.py"), "--", str(MODELS / f"{name}-{family['shapes'][0]}.glb"), str(THUMBS / f"{name}.webp")]
    return blender(command, f"picture of {name}")


def blender(command, what):
    with turn():
        started = time.time()
        done = subprocess.run(command, capture_output=True, text=True)
    if done.returncode:
        print((done.stdout + done.stderr)[-3000:])
    print(f"{'failed' if done.returncode else 'built'} {what} in {time.time() - started:.0f} s", flush=True)
    return done.returncode == 0


def measure(path):
    data = path.read_bytes()
    length = struct.unpack("<I", data[12:16])[0]
    model = json.loads(data[20 : 20 + length])
    part = model["meshes"][0]["primitives"][0]
    corners = model["accessors"][part["attributes"]["POSITION"]]
    return corners["min"], corners["max"], model["accessors"][part["indices"]]["count"] // 3, len(data)


def check(all_families):
    problems = []
    for family in all_families:
        name = f"{family['kind']}-{family['look']}"
        wide, deep, tall, triangles, size = LIMITS[family["kind"]]
        if not (THUMBS / f"{name}.webp").exists():
            problems.append(f"{name} has no small picture")
        for shape in family["shapes"]:
            path = MODELS / f"{name}-{shape}.glb"
            if not path.exists():
                problems.append(f"{path.name} is missing")
                continue
            low, high, count, bytes_ = measure(path)
            across, along = max(-low[0], high[0]), max(-low[2], high[2])
            for what, value, most in (
                ("half width", across, wide), ("half depth", along, deep), ("height", high[1], tall),
                ("triangles", count, triangles), ("bytes", bytes_, size), ("gap below its foot", low[1], 0.02),
                ("depth below the ground", -low[1], 0.2),
            ):
                if value > most:
                    problems.append(f"{path.name}: {what} is {round(value, 3)}, more than {most}")
    return problems


def write_list(all_families):
    ready = [
        {key: family[key] for key in ("kind", "look", "label", "shapes")}
        for family in all_families
        if all((MODELS / f"{family['kind']}-{family['look']}-{shape}.glb").exists() for shape in family["shapes"])
    ]
    ready.sort(key=lambda f: (f["kind"], f["look"]))
    LIST.write_text("[\n" + ",\n".join("  " + json.dumps(f) for f in ready) + "\n]\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("names", nargs="*", help="families such as rock-basalt")
    parser.add_argument("--draft", metavar="FOLDER")
    parser.add_argument("--check", action="store_true")
    options = parser.parse_args()
    every = families()
    known = {f"{f['kind']}-{f['look']}": f for f in every}
    for name in options.names:
        assert name in known, f"there is no family {name}"

    ok = True
    if not options.check:
        wanted = [known[name] for name in options.names] or every
        jobs = [
            (family, shape)
            for family in wanted
            for shape in family["shapes"]
            if options.names or options.draft or not (MODELS / f"{family['kind']}-{family['look']}-{shape}.glb").exists()
        ]
        with ThreadPoolExecutor(AT_ONCE) as pool:
            ok = all(list(pool.map(lambda job: build(*job, options.draft), jobs)))
            if not options.draft:
                undrawn = [f for f in wanted if options.names or not (THUMBS / f"{f['kind']}-{f['look']}.webp").exists()]
                ok = all(list(pool.map(draw, undrawn))) and ok
    if options.draft:
        return 0 if ok else 1
    problems = check(known[name] for name in options.names) if options.names else check(every)
    write_list(every)
    print("\n".join(problems) or "every model is within its limits")
    return 1 if problems or not ok else 0


sys.exit(main())
