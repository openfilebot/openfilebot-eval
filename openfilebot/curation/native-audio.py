"""Prepare synthetic sources or inspect a candidate file; never assemble a candidate's mix."""
from mp3 import png, signal, rate
from pathlib import Path
import sys,subprocess
folder=Path(sys.argv[1])
folder.mkdir(mode=0o755)
(folder/'cover.png').write_bytes(png())
for i,name in enumerate(['Cylinder One','Cylinder Two'],1):
    subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(rate),'-ac','1','-i','pipe:0',
        '-metadata','artist=Chris Zabriskie','-metadata','title='+name,'-metadata','track='+str(i),
        '-c:a','flac',str(folder/(name+'.flac'))],input=signal({'recording':i})*30,check=True)
