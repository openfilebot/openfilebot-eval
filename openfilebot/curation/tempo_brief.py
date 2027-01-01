"""Development-only control. Not registered in the workflow queue."""
from mutagen.id3 import ID3, ID3NoHeaderError
from mp3 import verify

prompt = ("Make me a one-minute warm-up mix from the music here. Pick three "
          "different tracks, use each in full, and go faster with every track "
          "by BPM. Save it as one MP3 with the cover and a chapter per track.")

library = [
    dict(id=str(i), recording=i, title=title, artist='Glass Orchard',
         seconds=seconds, bpm=bpm, energy=energy, notes=[root+d for d in (0, 5, 2, 9)])
    for i, (title, seconds, bpm, energy, root) in enumerate([
        ('Reef', 16, 90, 3, 51), ('Tarn', 20, 75, 5, 55),
        ('Loam', 24, 120, 1, 59), ('Cairn', 20, 105, 2, 63),
        ('Drift', 24, 90, 4, 67)
    ], 1)
]


def constraints(rows):
    return dict(distinct=len({r['id'] for r in rows}) == len(rows) == 3,
                minute=sum(r['seconds'] for r in rows) == 60,
                rising=all(a['bpm'] < b['bpm'] for a, b in zip(rows, rows[1:])))


def assess(path):
    titles = {r['title']: r for r in library}
    try:
        chapters = sorted(ID3(path).getall('CHAP'), key=lambda c: c.start_time)
    except ID3NoHeaderError:
        chapters = []
    rows = [titles.get(str(c.sub_frames.get('TIT2'))) for c in chapters]
    if len(rows) != 3 or not all(rows):
        return dict(valid=False, technical=None, brief=None)
    checks = verify(path, rows)['checks']
    brief = constraints(rows) if checks['decodedOrder'] else None
    return dict(valid=brief is not None and all(checks.values()) and all(brief.values()),
                technical=checks, brief=brief)
