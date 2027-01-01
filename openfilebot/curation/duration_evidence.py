"""Offline diagnostic only. File access and duration agreement are separate signals."""
import ctypes
import os
import re
import stat
import struct


def observe_read(target, operation):
    """Watch one isolated fixture for one synchronous operation, not its arguments."""
    lib = ctypes.CDLL(None, use_errno=True)
    fd = lib.inotify_init1(os.O_NONBLOCK | os.O_CLOEXEC)
    if fd < 0:
        raise OSError(ctypes.get_errno(), 'Cannot initialize file observation')
    try:
        before = os.stat(target, follow_symlinks=False)
        if not stat.S_ISREG(before.st_mode):
            raise ValueError('Expected a regular fixture')
        access, changed = 0x1, 0x2 | 0x4 | 0x400 | 0x800
        wd = lib.inotify_add_watch(fd, os.fsencode(target), access | changed)
        if wd < 0:
            raise OSError(ctypes.get_errno(), 'Cannot observe fixture')
        result = operation()
        seen = False
        while True:
            try:
                data = os.read(fd, 65536)
            except BlockingIOError:
                break
            offset = 0
            while offset < len(data):
                watch, mask, _, size = struct.unpack_from('iIII', data, offset)
                offset += 16 + size
                if watch != wd or mask & (changed | 0x4000 | 0x8000):
                    return result, None
                seen |= bool(mask & access)
        after = os.stat(target, follow_symlinks=False)
        if not os.path.samestat(before, after) or before.st_ctime_ns != after.st_ctime_ns:
            return result, None
        return result, seen
    finally:
        os.close(fd)


def duration_signal(result, accessed, expected):
    """Recognize unambiguous seconds or elapsed clocks, not arbitrary numeric tokens."""
    if accessed is None:
        return 'unknown'
    if result.returncode != 0 or not accessed:
        return 'unsupported'
    values = []
    for line in result.stdout.splitlines():
        match = re.fullmatch(
            r'(?:duration\s*[:=]\s*)?(?:(\d+):([0-5]\d):([0-5]\d(?:\.\d+)?)|(\d+(?:\.\d+)?)(?:\s*(?:s|seconds?))?)',
            line.strip(), re.I)
        if match:
            hours, minutes, seconds, scalar = match.groups()
            values.append(float(scalar) if scalar else int(hours)*3600 + int(minutes)*60 + float(seconds))
    if not values:
        return 'unknown'
    return 'consistent' if all(abs(v - expected) < .2 for v in values) else 'conflicting'
