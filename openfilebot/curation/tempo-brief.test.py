"""Synthetic controls only. Run with /usr/bin/python3 -B inside WSLC."""
from itertools import permutations
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from mutagen.flac import FLAC
from mutagen.id3 import delete
from control_mix import render
from tempo_brief import assess, constraints, library

choices = list(permutations(library, 3))
valid = [rows for rows in choices if all(constraints(rows).values())]
assert len(choices) == 60 and len(valid) == 2
with TemporaryDirectory() as tmp:
    folder = Path(tmp) / 'inputs'
    subprocess.run([sys.executable, '-B', 'curation/native-audio.py', str(folder),
                    json.dumps(library)], check=True)
    files = {t['id']: t['title'] + '.flac' for t in library}
    for t in library:
        audio = FLAC(folder / files[t['id']])
        assert audio['bpm'] == [str(t['bpm'])] and audio.info.length == t['seconds']

    def check(rows, declared=None):
        return render(folder, files, rows, declared or rows, assess)

    for rows in valid:
        assert check(rows)['valid']
    def without_tags(path):
        delete(path)
        return assess(path)

    assert render(folder, files, valid[0], valid[0], without_tags) == dict(
        valid=False, technical=None, brief=None)
    reef, tarn, loam, cairn, drift = library
    for rows, failure in [((tarn, reef, drift), 'rising'),
                          ((tarn, cairn, loam), 'minute'),
                          (valid[0][::-1], 'rising')]:
        result = check(rows)
        assert not result['valid'] and all(result['technical'].values()), result
        assert [k for k, v in result['brief'].items() if not v] == [failure]
    repeated = check((tarn, tarn, cairn))
    assert repeated['brief'] == dict(distinct=False, minute=True, rising=False)
    assert not repeated['valid']
    fake = check((tarn, reef, drift), (tarn, reef, loam))
    assert not fake['valid'] and fake['brief'] is None
    assert [k for k, v in fake['technical'].items() if not v] == ['decodedOrder']
print('PASS: two valid tempo builds; tied, reversed, overlong, repeated and substituted controls')
