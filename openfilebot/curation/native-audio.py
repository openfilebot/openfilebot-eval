"""Prepare synthetic sources or inspect a candidate file; never assemble a candidate's mix."""
from mp3 import png, signal, rate
from pathlib import Path
import sys,subprocess,json
folder=Path(sys.argv[1])
folder.mkdir(mode=0o755)
(folder/'cover.png').write_bytes(png())
for row in json.loads(sys.argv[2]):
    i,name=row['recording'],row['title']
    subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(rate),'-ac','1','-i','pipe:0',
        '-metadata','artist='+row['artist'],'-metadata','title='+name,'-metadata','track='+str(i),
        *(['-metadata','genre=Ambient','-metadata','BPM='+str(row['bpm']),
           '-metadata','comment=Energy '+str(row['energy'])+'/5'] if 'energy' in row else []),
        '-c:a','flac',str(folder/(name+'.flac'))],input=signal(row)*(row['seconds']//4),check=True)
