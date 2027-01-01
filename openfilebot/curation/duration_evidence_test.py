"""No inference or benchmark runs. Generate one disposable sine wave locally."""
import subprocess
import tempfile
from pathlib import Path
from duration_evidence import duration_signal, observe_read


with tempfile.TemporaryDirectory() as root:
    target = Path(root) / 'synthetic.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
                    'sine=frequency=440:duration=2', str(target)], check=True)

    def check(args, expected, signal):
        result, read = observe_read(target, lambda: subprocess.run(
            args, capture_output=True, text=True, timeout=10))
        assert result.returncode == 0
        assert duration_signal(result, read, expected) == signal

    probe = ['ffprobe', '-v', 'error', '-show_entries', 'format=duration']
    check(probe + [target], 2, 'consistent')
    check(probe + ['-sexagesimal', target], 2, 'consistent')
    check(probe + [target], 4, 'conflicting')
    check(['python3', '-I', '-c', 'from mutagen.mp3 import MP3; import sys; print(MP3(sys.argv[1]).info.length)', target],
          2, 'consistent')
    check(['echo', '2'], 2, 'unsupported')
    check(['sh', '-c', 'cat "$1" >/dev/null; echo "image width: 2 pixels"', 'test', target], 2, 'unknown')
    check(['sh', '-c', 'cat "$1" >/dev/null; echo 2; echo 4', 'test', target], 2, 'conflicting')
    check(['touch', target], 2, 'unknown')
print('PASS: isolated MP3 access, two readers, seconds/clock, unrelated and conflicting output, mutation')
