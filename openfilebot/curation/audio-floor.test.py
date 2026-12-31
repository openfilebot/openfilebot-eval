"""Offline controls only. Known requested order, never inferred from tags."""
from pathlib import Path
import subprocess
import tempfile
from mp3 import rate, signal, verify


def render(folder, name, tracks):
    path = folder / (name + '.mp3')
    pcm = b''.join(signal(t) * (t['seconds'] // 4) for t in tracks)
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(rate),
                    '-ac', '1', '-i', 'pipe:0', str(path)], input=pcm, check=True)
    return path


first, second = [dict(id=str(i), recording=i, seconds=8, title=str(i), artist='Test')
                 for i in (2, 1)]
requested = [first, second]
with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    single = render(folder, 'single', [first])
    assert verify(single, [first])['checks']['decodedOrder']
    assert not verify(single, [second])['checks']['decodedOrder']
    for path, duration, ordered in [
        (single, False, False),
        (render(folder, 'joined', requested), True, True),
        (render(folder, 'reversed', [second, first]), True, False),
        (render(folder, 'duplicate', [first, first]), True, False),
    ]:
        result = verify(path, requested)
        checks = result['checks']
        assert checks['singleMp3'], path.name
        assert checks['duration'] is duration, path.name
        assert checks['decodedOrder'] is ordered, path.name
        assert not checks['chapters'] and not result['verified'], path.name
print('PASS: single-track identity, incomplete, joined, reversed and duplicated tag-independent audio')
