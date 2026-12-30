"""Build original miniature stems, render with FFmpeg, then independently measure PCM."""
import json,math,sys,subprocess,tempfile,wave,array,pathlib
tracks,fade=json.loads(sys.argv[1])
rate=16000
with tempfile.TemporaryDirectory() as temp:
    d=pathlib.Path(temp)
    cmd=['ffmpeg','-nostdin','-loglevel','error']
    for i,t in enumerate(tracks):
        path=d/f'{i}.wav'
        with wave.open(str(path),'wb') as w:
            w.setparams((1,2,rate,0,'NONE',''))
            def sample(n):
                s=n/rate
                beat=s*t['bpm']/60
                f=math.tau*t['hz']*s
                chord=math.sin(f)+.32*math.sin(1.5*f)+.21*math.sin(2*f)
                beat_gain=.55+.45*math.exp(-5*(beat%1))
                return round(11000*chord*beat_gain*(.5+t['energy']/20))
            w.writeframes(array.array('h',(sample(n) for n in range(8*rate))).tobytes())
        cmd+=['-i',str(path)]
    out=d/'mix.wav'
    fx=f'[0][1]acrossfade=d={fade}:c1=qsin:c2=qsin[x];[x][2]acrossfade=d={fade}:c1=qsin:c2=qsin'
    subprocess.run(cmd+['-filter_complex',fx,'-c:a','pcm_s16le',str(out)],check=True)
    duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(out)]))
    with wave.open(str(out),'rb') as w:
        pcm=array.array('h',w.readframes(w.getnframes()))
    def strength(hz,s):
        section=pcm[int((s-.05)*rate):int((s+.05)*rate)]
        return abs(sum(v*complex(math.cos(math.tau*hz*n/rate),math.sin(math.tau*hz*n/rate)) for n,v in enumerate(section)))/len(section)
    overlap=[all(strength(tracks[k]['hz'],(8-fade)*(i+1)+fade/2)>400 for k in (i,i+1)) for i in range(2)]
    present=[strength(t['hz'],(8-fade)*i+4)>750 for i,t in enumerate(tracks)]
    peak=max(map(abs,pcm))
    rms=min(math.sqrt(sum(x*x for x in pcm[n:n+1600])/1600) for n in range(0,len(pcm)-1599,1600))
    print(json.dumps(dict(seconds=duration,peak=peak,minRms=round(rms),overlap=overlap,present=present,
        verified=all(overlap+present) and peak<32767 and rms>300 and abs(duration-22)<=.5)))
