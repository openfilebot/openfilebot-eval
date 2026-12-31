"""Offline Mutagen control: successful serialization is not chapter verification."""
from io import BytesIO
from mutagen.id3 import CHAP, ID3, TIT2


def roundtrip(canonical):
    tags = ID3()
    for i, title in enumerate(('Alpha', 'Beta')):
        frames = [TIT2(encoding=3, text=title)]
        start, end = i * 1000, (i + 1) * 1000
        if canonical:
            chapter = CHAP(element_id=str(i + 1), start_time=start, end_time=end,
                           start_offset=0xffffffff, end_offset=0xffffffff, sub_frames=frames)
        else:
            chapter = CHAP(encoding=3, tags=frames, start=start, end=end)
        tags.add(chapter)
    data = BytesIO()
    tags.save(data)
    data.seek(0)
    return sorted((c.element_id, c.start_time, c.end_time, str(c.sub_frames.get('TIT2')))
                  for c in ID3(data).getall('CHAP'))


assert roundtrip(False) == [('', 0, 0, 'None')]
assert roundtrip(True) == [('1', 0, 1000, 'Alpha'), ('2', 1000, 2000, 'Beta')]
print('PASS: silent chapter loss reproduced and canonical chapter fields preserved')
