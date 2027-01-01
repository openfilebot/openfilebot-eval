"""Exercise real synthetic FLAC inputs, MP3 encoding, chapter readback and decoding."""
from itertools import permutations
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from mutagen.id3 import ID3, APIC, CHAP, CTOC, TIT2
from variant_audio import assess

folder = Path(sys.argv[1])
spec = json.load(sys.stdin)
tracks = spec['library']
files = dict(zip((t['id'] for t in tracks), spec['filenames'], strict=True))


def render(actual, declared):
    with TemporaryDirectory() as tmp:
        return check_mix(Path(tmp) / 'control.mp3', actual, declared)


def check_mix(path, actual, declared):
    args = ['ffmpeg', '-v', 'error', '-n']
    for row in actual:
        args.extend(['-i', str(folder / files[row['id']])])
    subprocess.run(args + ['-filter_complex', '[0:a][1:a]concat=n=2:v=0:a=1[out]',
                           '-map', '[out]', '-map_metadata', '-1', '-c:a', 'libmp3lame',
                           '-b:a', '96k', str(path)], check=True)
    tags = ID3(path)
    tags.add(APIC(mime='image/png', type=3, data=(folder / 'cover.png').read_bytes()))
    start = 0
    for i, row in enumerate(declared, 1):
        end = start + row['seconds'] * 1000
        tags.add(CHAP(element_id=str(i), start_time=start, end_time=end,
                      start_offset=0xffffffff, end_offset=0xffffffff,
                      sub_frames=[TIT2(encoding=3, text=[row['title']])]))
        start = end
    tags.add(CTOC(element_id='toc', flags=3, child_element_ids=['1', '2'], sub_frames=[]))
    tags.save(path)
    result = assess(path, tracks)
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
