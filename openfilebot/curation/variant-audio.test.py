"""Exercise real synthetic FLAC inputs, MP3 encoding, chapter readback and decoding."""
from itertools import permutations
import json
from pathlib import Path
import sys

from mutagen.id3 import ID3
from control_mix import render as render_control
from variant_audio import assess

folder = Path(sys.argv[1])
spec = json.load(sys.stdin)
tracks = spec['library']
files = dict(zip((t['id'] for t in tracks), spec['filenames'], strict=True))


def render(actual, declared):
    return render_control(folder, files, actual, declared, evaluate)


def evaluate(path):
    result = assess(path, tracks)
    tags = ID3(path)
    tags.delall('CHAP')
    tags.save(path)
    assert assess(path, tracks) == dict(valid=False, decodedArtists=None, checks=None)
    return result


pairs = list(permutations(tracks, 2))
valid = [(a, b) for a, b in pairs if a['artist'] != b['artist']]
assert len(valid) == 8
for pair in valid:
    result = render(pair, pair)
    assert result['valid'] and result['decodedArtists'] == 2, result
same = next(pair for pair in pairs if pair[0]['artist'] == pair[1]['artist'])
result = render(same, same)
assert all(result['checks'].values()) and not result['valid'] and result['decodedArtists'] == 1
declared, replacement = next((p, q) for p in valid for q in pairs
                             if len({t['id'] for t in p + q}) == 4
                             and sum(t['seconds'] for t in p) == sum(t['seconds'] for t in q))
for actual in [declared[::-1], replacement]:
    result = render(actual, declared)
    assert not result['valid'] and result['decodedArtists'] is None
    assert [k for k, v in result['checks'].items() if not v] == ['decodedOrder'], result
print('PASS: eight valid orders, same artist, reversed audio, equal-length substitution and missing chapters')
