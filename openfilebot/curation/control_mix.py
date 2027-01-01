"""Trusted offline test renderer only. Never exposed to the model."""
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from mutagen.id3 import ID3, APIC, CHAP, CTOC, TIT2


def render(folder, files, actual, declared, evaluate):
    with TemporaryDirectory() as tmp:
        return check_mix(Path(tmp) / 'control.mp3', actual, declared, folder, files, evaluate)


def check_mix(path, actual, declared, folder, files, evaluate):
    args = ['ffmpeg', '-v', 'error', '-n']
    for row in actual:
        args.extend(['-i', str(folder / files[row['id']])])
    subprocess.run(args + ['-filter_complex', ''.join(f'[{i}:a]' for i in range(len(actual))) +
                           f'concat=n={len(actual)}:v=0:a=1[out]',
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
    tags.add(CTOC(element_id='toc', flags=3, child_element_ids=[str(i+1) for i in range(len(declared))], sub_frames=[]))
    tags.save(path)
    return evaluate(path)
