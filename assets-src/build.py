#!/usr/bin/env python3
"""
Builds models with Blender, checks them, and writes the list the game reads.

  python3 assets-src/build.py                     build what is missing
  python3 assets-src/build.py rock-basalt         build one family again
  python3 assets-src/build.py rock-basalt --draft FOLDER   quick pictures only
  python3 assets-src/build.py --check             only check, and write the list
  python3 assets-src/build.py --vessels           the glass of the other vessels

On Windows it is `python` instead of `python3`, and windows.py has what differs there.

Every script here with a FAMILIES list is part of it. A family is one look in a
few shapes. Its models are named kind-look-shape, and a name that has been
released is never changed or removed, because saved jars hold it.
"""
import argparse
import ast
import contextlib
import json
import math
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import lying

WINDOWS = os.name == "nt"
if WINDOWS:
    import windows
else:
    import fcntl

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
MODELS, THUMBS, LIST = ROOT / "public/models", ROOT / "public/thumbs", ROOT / "src/sim/models.json"
# The first models keep the outline of their kind, so that nothing placed before there were footprints moves.
FIRST = {"rock-river", "rock-craggy", "rock-layered", "wood-forest", "wood-driftwood", "wood-root"}
# Other work shares this computer, so only this many builds run at once, whoever starts them.
AT_ONCE, THREADS = windows.AT_ONCE if WINDOWS else 2, 4
# Nothing new starts while the computer is busier than this.
BUSY = 12
# Set for something that others are waiting for.
FIRST_IN_LINE = bool(os.environ.get("FIRST"))
BLENDER = [windows.blender()] if WINDOWS else ["nice", "-n", "10", "blender"]
BLENDER += ["--background", "--factory-startup", "--threads", str(THREADS)]
BLENDER += ["--python-exit-code", "1", "--python"]
# The most each kind may cover: half its width and half its depth, its height, its triangles and its bytes.
LIMITS = {
    "rock": (0.40, 0.36, 1.02, 3500, 600_000),
    "wood": (0.65, 0.45, 1.55, 3500, 600_000),
    "ornament": (0.43, 0.43, 1.02, 3500, 600_000),
}


def families():
    found = []
    for script in sorted(HERE.glob("*.py")):
        for node in ast.parse(script.read_text(encoding="utf-8")).body:
            if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "FAMILIES":
                found += [{**family, "script": script.name} for family in ast.literal_eval(node.value)]
    return found


def running(process):
    if WINDOWS:
        return windows.running(process)
    try:
        os.kill(process, 0)
        return True
    except ProcessLookupError:
        return False


def lock(handle):
    if WINDOWS:
        windows.lock(handle)
    else:
        fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)


def room():
    """Whether the computer has room for another build."""
    if WINDOWS:
        windows.wait()
        return True
    return os.getloadavg()[0] < BUSY


def turn():
    """Waits for one of the places to build in, first come, first served."""
    queue = Path(tempfile.gettempdir()) / "terrarium-queue"
    queue.mkdir(exist_ok=True)
    ticket = queue / f"{0 if FIRST_IN_LINE else 2}{time.time_ns()}-{os.getpid()}-{threading.get_ident()}"
    ticket.touch()
    try:
        while True:
            for other in sorted(queue.iterdir()):
                if other == ticket:
                    break
                if running(int(other.name.split("-")[1])):
                    break
                other.unlink(missing_ok=True)
            if other == ticket and room():
                for place in range(AT_ONCE):
                    handle = open(Path(tempfile.gettempdir()) / f"terrarium-build-{place}.lock", "w")
                    try:
                        lock(handle)
                        return handle
                    except OSError:
                        handle.close()
            time.sleep(0.3)
    finally:
        ticket.unlink(missing_ok=True)


def build(family, shape, draft):
    name = f"{family['kind']}-{family['look']}"
    command = BLENDER + [str(HERE / family["script"]), "--", "--look", family["look"], "--shape", shape]
    if draft:
        command += ["--draft", "--render", draft]
        return blender(command, f"{name}-{shape}")
    target = MODELS / f"{name}-{shape}.glb"
    kept = lying.part_of(target.read_bytes()) if target.exists() else None
    ok = blender(command + ["--glb", str(target)], f"{name}-{shape}")
    if ok and kept:
        target.write_bytes(lying.with_part(target.read_bytes(), kept))
    return ok


def pictures(family):
    """The small pictures of a family: one of each shape, and one of its first shape under the name of the family."""
    name = f"{family['kind']}-{family['look']}"
    wanted = {THUMBS / f"{name}.webp": family["shapes"][0]}
    if len(family["shapes"]) > 1:
        wanted |= {THUMBS / f"{name}-{shape}.webp": shape for shape in family["shapes"]}
    return wanted


def draw(family, every=True):
    """Draws those pictures, or only the ones that are missing."""
    name, ok = f"{family['kind']}-{family['look']}", True
    drawn = {}
    for path, shape in sorted(pictures(family).items(), reverse=True):
        if path.exists() and not every:
            continue
        if shape in drawn:
            shutil.copyfile(drawn[shape], path)
            continue
        command = BLENDER + [str(HERE / "thumb.py"), "--", str(MODELS / f"{name}-{shape}.glb"), str(path)]
        # Two seconds of work, which is not worth waiting in line for.
        if WINDOWS:
            windows.wait()
        ok = blender(command, f"picture {path.stem}", contextlib.nullcontext()) and ok
        drawn[shape] = path
    return ok


def blender(command, what, place=None):
    with place or turn():
        started = time.time()
        done = subprocess.run(command, capture_output=True, text=True, encoding="utf-8", errors="replace", **(windows.POLITE if WINDOWS else {}))
    if done.returncode:
        print((done.stdout + done.stderr)[-3000:])
    print(f"{'failed' if done.returncode else 'built'} {what} in {time.time() - started:.0f} s", flush=True)
    return done.returncode == 0


def opened(path):
    data = path.read_bytes()
    length = struct.unpack("<I", data[12:16])[0]
    return json.loads(data[20 : 20 + length]), data


def seen(model):
    """The parts that are drawn, which is not the one that things only lie on (see lying.py)."""
    return [node for node in model["nodes"] if "mesh" in node and node.get("name") != lying.PART]


def corners(model, data, nodes):
    """Every corner of these parts, those of a part that turns where it is at rest."""
    points = []
    for node in nodes:
        for primitive in model["meshes"][node["mesh"]]["primitives"]:
            part = model["accessors"][primitive["attributes"]["POSITION"]]
            view = model["bufferViews"][part["bufferView"]]
            start = 28 + struct.unpack("<I", data[12:16])[0] + view.get("byteOffset", 0) + part.get("byteOffset", 0)
            own = struct.iter_unpack("<3f", data[start : start + 12 * part["count"]])
            points += own if not {"rotation", "translation"} & set(node) else [placed(node, p) for p in own]
    return points


def placed(node, point):
    """A point of a node, turned and moved to where the node is."""
    (x, y, z, w), (a, b, c), move = node.get("rotation", (0, 0, 0, 1)), point, node.get("translation", (0, 0, 0))
    s, t, u = 2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)
    turned = (a + w * s + y * u - z * t, b + w * t + z * s - x * u, c + w * u + x * t - y * s)
    return tuple(p + m for p, m in zip(turned, move))


def footprint(path):
    """How much room a model takes, for src/sim/footprints.ts."""
    model, data = opened(path)
    # A better version of a model takes the room of the released one, so that nothing moves in saved jars.
    points = corners(model, data, [node for node in model["nodes"] if node.get("name") == lying.PART] or seen(model))
    outline = []
    for step in range(20):
        turn = step * math.pi / 10
        x, _, z = max(points, key=lambda p: p[0] * math.cos(turn) + p[2] * math.sin(turn))
        if [round(x, 3), round(z, 3)] not in outline:
            outline.append([round(x, 3), round(z, 3)])
    foot = max(min(p[1] for p in points), -0.02) + 0.03
    low = [p for p in points if p[1] < foot]
    base = [round(max(0.8 * max(abs(p[axis]) for p in low), 0.03), 3) for axis in (0, 2)]
    return {"outline": outline, "base": base, "height": round(max(p[1] for p in points), 3)}


def build_vessels(names):
    """The glass of every vessel but the jar, which jar.py makes."""
    with tempfile.TemporaryDirectory() as folder:
        shapes = Path(folder) / "shapes.json"
        shapes.write_text(subprocess.run(["node", str(HERE / "profiles.mjs")], capture_output=True, text=True, check=True).stdout)
        names = names or list(json.loads(shapes.read_text()))

        def make(name):
            target = MODELS / f"vessel-{name}.glb"
            return blender(BLENDER + [str(HERE / "vessel.py"), "--", "--name", name, "--shapes", str(shapes), "--glb", str(target)], f"vessel {name}")

        with ThreadPoolExecutor(AT_ONCE) as pool:
            return all(list(pool.map(make, names)))


def measure(path):
    model, data = opened(path)
    sides = list(zip(*corners(model, data, seen(model))))
    parts = [part for node in seen(model) for part in model["meshes"][node["mesh"]]["primitives"]]
    count = sum(model["accessors"][part["indices"]]["count"] for part in parts) // 3
    return [min(side) for side in sides], [max(side) for side in sides], count, len(data)


def check(all_families):
    problems = []
    for family in all_families:
        name = f"{family['kind']}-{family['look']}"
        wide, deep, tall, triangles, size = LIMITS[family["kind"]]
        problems += [f"{path.name}, a small picture, is missing" for path in pictures(family) if not path.exists()]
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
    written = ROOT / "src/sim/footprints.json"
    names = [f"{f['kind']}-{f['look']}-{shape}" for f in ready for shape in f["shapes"] if f"{f['kind']}-{f['look']}" not in FIRST]
    prints = [f"  {json.dumps(name)}: {json.dumps(footprint(MODELS / f'{name}.glb'))}" for name in names]
    # As bytes, because Windows would end the lines in its own way.
    written.write_bytes(("{\n" + ",\n".join(prints) + "\n}\n" if prints else "{}\n").encode())
    LIST.write_bytes(("[\n" + ",\n".join("  " + json.dumps(f) for f in ready) + "\n]\n").encode())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("names", nargs="*", help="families such as rock-basalt")
    parser.add_argument("--draft", metavar="FOLDER")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--into", metavar="FOLDER", help="build here and not for the game, whose list stays as it is")
    parser.add_argument("--vessels", nargs="*", metavar="NAME", help="build the glass of these vessels, or of all")
    parser.add_argument("--pictures", action="store_true", help="only draw the small pictures of finished families")
    options = parser.parse_args()
    if options.vessels is not None:
        return 0 if build_vessels(options.vessels) else 1
    if options.into:
        global MODELS, THUMBS
        MODELS = THUMBS = Path(options.into).resolve()
        MODELS.mkdir(parents=True, exist_ok=True)
    every = families()
    known = {f"{f['kind']}-{f['look']}": f for f in every}
    for name in options.names:
        assert name in known, f"there is no family {name}"

    ok = True
    if options.pictures:
        for name in options.names or known:
            family = known[name]
            finished = all((MODELS / f"{name}-{shape}.glb").exists() for shape in family["shapes"])
            if finished:
                ok = draw(family, bool(options.names)) and ok
    elif not options.check:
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
                ok = all(list(pool.map(lambda family: draw(family, bool(options.names)), wanted))) and ok
    if options.draft:
        return 0 if ok else 1
    problems = check(known[name] for name in options.names) if options.names else check(every)
    if not options.into:
        write_list(every)
    print("\n".join(problems) or "every model is within its limits")
    return 1 if problems or not ok else 0


sys.exit(main())
