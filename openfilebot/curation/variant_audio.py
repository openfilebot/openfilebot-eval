"""Offline controls for trusted synthetic development artifacts, not queue verdicts."""
from mutagen.id3 import ID3
from mp3 import verify


def assess(path, library):
    """Resolve proposed tracks from chapters, then independently check decoded audio."""
    by_title = {row['title']: row for row in library}
    if len(by_title) != len(library) or len({row['artist'] for row in library}) != 2:
        raise ValueError('Ambiguous curation library')
    tags = ID3(path)
    frames = sorted(tags.getall('CHAP'), key=lambda frame: frame.start_time)
    selected = [by_title.get(str(frame.sub_frames.get('TIT2'))) for frame in frames]
    if len(selected) != 2 or not all(selected):
        return dict(valid=False, decodedArtists=None, checks=None)
    checks = verify(path, selected)['checks']
    artists = len({row['artist'] for row in selected}) if checks['decodedOrder'] else None
    return dict(valid=all(checks.values()) and artists == 2,
                decodedArtists=artists, checks=checks)
