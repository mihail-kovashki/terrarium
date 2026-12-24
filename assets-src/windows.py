"""What build.py needs on Windows, where there is no nice, fcntl or load average. The Mac uses none of this."""
import ctypes
import msvcrt
import os
import shutil
import subprocess
import time
from ctypes import wintypes
from pathlib import Path

# The owner and another project use this computer too, so there is one build at a time.
AT_ONCE = 1
# Nothing new starts with less memory free than this, in GB, or while the processor or the graphics card is busier, in percent.
# The builds use only the processor, so whatever keeps the card busy is somebody else's work.
# Open programs alone keep the card at up to 40.
MEMORY, PROCESSOR, CARD = 4, 75, 60
# As polite as nice -n 10.
POLITE = {"creationflags": subprocess.BELOW_NORMAL_PRIORITY_CLASS}

kernel = ctypes.WinDLL("kernel32", use_last_error=True)
kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
kernel.OpenProcess.restype = wintypes.HANDLE
kernel.WaitForSingleObject.argtypes = [wintypes.HANDLE, wintypes.DWORD]
kernel.WaitForSingleObject.restype = wintypes.DWORD
kernel.CloseHandle.argtypes = [wintypes.HANDLE]


class Memory(ctypes.Structure):
    _fields_ = [("length", wintypes.DWORD), ("load", wintypes.DWORD)]
    _fields_ += [(name, ctypes.c_uint64) for name in ("total", "free", "a", "b", "c", "d", "e")]


def blender():
    """Blender's installer does not put it on the path."""
    found = shutil.which("blender")
    if found:
        return found
    folder = Path(os.environ.get("ProgramFiles", "C:/Program Files")) / "Blender Foundation"
    version = lambda path: [int(n) for n in path.parent.name.split()[-1].split(".") if n.isdigit()]
    installed = sorted(folder.glob("Blender */blender.exe"), key=version)
    assert installed, f"there is no Blender on the path or in {folder}"
    return str(installed[-1])


def lock(handle):
    """Like flock without waiting: an OSError when somebody else has it."""
    msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)


def running(process):
    """os.kill(process, 0) only asks on a Mac. Here it would press Ctrl+C."""
    synchronize, still_going, denied = 0x00100000, 0x102, 5
    handle = kernel.OpenProcess(synchronize, False, process)
    if not handle:
        return ctypes.get_last_error() == denied
    try:
        return kernel.WaitForSingleObject(handle, 0) == still_going
    finally:
        kernel.CloseHandle(handle)


def free_memory():
    memory = Memory(length=ctypes.sizeof(Memory))
    kernel.GlobalMemoryStatusEx(ctypes.byref(memory))
    return memory.free / 2**30


def processor(over=1.0):
    """How busy the processor is, in percent, over that many seconds."""

    def times():
        idle, system, user = wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME()
        kernel.GetSystemTimes(ctypes.byref(idle), ctypes.byref(system), ctypes.byref(user))
        idle, system, user = (t.dwHighDateTime << 32 | t.dwLowDateTime for t in (idle, system, user))
        # The time of the system has the idle time in it.
        return idle, system + user

    before = times()
    time.sleep(over)
    idle, all_ = (b - a for a, b in zip(before, times()))
    return 100 * (1 - idle / all_) if all_ else 0


def card():
    """How busy the graphics card is, in percent. Without an NVIDIA card nobody can say, and nothing waits for it."""
    try:
        said = subprocess.run(
            ["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=10,
        ).stdout
        return max(int(line) for line in said.split())
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return 0


def busy():
    """Why nothing new should start now, or nothing."""
    free = free_memory()
    if free < MEMORY:
        return f"only {free:.1f} GB of memory is free"
    used = processor()
    if used > PROCESSOR:
        return f"the processor is {used:.0f}% busy"
    # A single look can catch a window being drawn, so all of three have to say so.
    looks = []
    for _ in range(3):
        looks.append(card())
        if looks[-1] <= CARD:
            return None
        time.sleep(0.5)
    return f"the graphics card is {min(looks)}% busy"


def wait():
    """Waits until there is room, and says once why."""
    said = False
    while why := busy():
        if not said:
            print(f"waiting, because {why}", flush=True)
            said = True
        time.sleep(5)
