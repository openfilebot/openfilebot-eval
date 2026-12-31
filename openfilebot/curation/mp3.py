"""Offline fixture adapter. Only locally generated signals, never a live media fetch."""
import array, hashlib, json, math, pathlib, struct, subprocess, zlib
from mutagen.id3 import ID3

rate=16000
def png():
    def chunk(tag,data):
        return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
    rows=bytearray()
    for y in range(256):
        rows.append(0)
        for x in range(256):
            radius=math.hypot(x-128,y-128)
            rows.extend((242,176,92) if radius<23 or (radius<105 and int(radius)%12<2) else (23,49+y//5,75+x//5))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',256,256,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(rows))+chunk(b'IEND',b'')

def frequency(t):
    return 200+int(t['recording'])*20

def signal(t):
    if 'notes' in t:
        # A looping four-note figure; energy controls the attack and pulse.
        out=array.array('h')
        for i in range(4*rate):
            s=i/rate
            beat=s*t['bpm']/60
            pitch=t['notes'][int(beat)%4]
            phase=math.tau*440*2**((pitch-69)/12)*(beat%1)*60/t['bpm']
            env=min(1,(beat%1)*24,(1-beat%1)*10,4-s)*math.exp(-t['energy']*.48*(beat%1))
            out.append(round(8700*env*(math.sin(phase)+t['energy']*.08*math.sin(2*phase))))
        return out.tobytes()
    # A deterministic four-second chord pattern with a recording-specific fundamental.
    out=array.array('h')
    for i in range(4*rate):
        s=i/rate
        f=math.tau*frequency(t)*s
        harmony=[1.25,1.5,2,1.5][int(s)]
        gain=.45+.45*math.exp(-6*(s%.5))
        out.append(round(9000*gain*(math.sin(f)+.4*math.sin(f*harmony))))
    return out.tobytes()

def chapters(rows):
    start=0
    for i,t in enumerate(rows,1):
        end=start+t['seconds']*1000
        yield (str(i),start,end,t['title'],t['artist'])
        start=end

def diagnostics(tags,info,rows=None):
    """Only bounded, non-text observations. Never persist arbitrary embedded tags."""
    pictures=tags.getall('APIC')
    fronts=[p for p in pictures if p.type==3]
    art=('absent' if not pictures else 'no_front_cover' if not fronts else
         'exact' if any(p.data==png() for p in fronts) else 'different_bytes')
    actual=sorted(tags.getall('CHAP'),key=lambda c:c.start_time)
    toc=tags.getall('CTOC')
    probe=sorted(info.get('chapters',[]),key=lambda c:float(c['start_time']))
    result=dict(artwork=art,pictures=len(pictures),frontCovers=len(fronts),
        id3Count=len(actual),probeCount=len(probe),tocCount=len(toc),
        orderedRoot=len(toc)==1 and int(toc[0].flags)==3,
        tocMatchesFrames=len(toc)==1 and toc[0].child_element_ids==[c.element_id for c in actual],
        missingTitles=sum(not c.sub_frames.get('TIT2') for c in actual))
    if rows is None:
        result['comparison']='unresolved_selection' if len(actual)==2 else 'chapter_count'
        return result
    result['comparison']='selected_tracks'
    expected=list(chapters(rows))
    result['id3']=[dict(idMatches=c.element_id==i,titleMatches=str(c.sub_frames.get('TIT2'))==title,
        startDeltaMs=c.start_time-start,endDeltaMs=c.end_time-end)
        for c,(i,start,end,title,_) in zip(actual,expected)]
    result['ffprobe']=[dict(titleMatches=c.get('tags',{}).get('title')==title,
        startDeltaMs=round(1000*float(c['start_time'])-start,6),
        endDeltaMs=round(1000*float(c['end_time'])-end,6))
        for c,(_,start,end,title,_) in zip(probe,expected)]
    return result

def verify(path,rows):
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-of','json','-show_chapters','-show_format','-show_streams',str(path)]))
    info['chapters'].sort(key=lambda chapter:float(chapter['start_time']))
    tags=ID3(path)
    expected=list(chapters(rows))
    actual=sorted(tags.getall('CHAP'),key=lambda x:x.start_time)
    toc=tags.getall('CTOC')
    cues=[(x.element_id,x.start_time,x.end_time,str(x.sub_frames.get('TIT2')),str(x.sub_frames.get('TPE1'))) for x in actual]
    audio=[s['codec_name'] for s in info['streams'] if s['codec_type']=='audio']
    seconds=sum(t['seconds'] for t in rows)
    checks={
        'singleMp3':audio==['mp3'] and info['format']['format_name']=='mp3',
        'duration':abs(float(info['format']['duration'])-seconds)<.2,
        'cover':any(x.type==3 and x.data==png() for x in tags.getall('APIC')),
        'chapters':[x[:4] for x in cues]==[x[:4] for x in expected],
        'orderedTOC':len(toc)==1 and int(toc[0].flags)==3 and toc[0].child_element_ids==[x[0] for x in expected],
        'probe':len(info['chapters'])==len(rows) and all(
            abs(float(p['start_time'])*1000-x[1])<2 and abs(float(p['end_time'])*1000-x[2])<2
            and p.get('tags',{}).get('title')==x[3] for p,x in zip(info['chapters'],expected))
    }
    pcm=array.array('h',subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(path),'-map','0:a:0','-f','s16le','-ar',str(rate),'-ac','1','-']))
    def present(t,start):
        # Compare the complete decoded track against the known source, not a
        # single excerpt that might miss silence or substituted audio.
        import audioop
        begin=start//1000*rate
        data=pcm[begin:begin+t['seconds']*rate].tobytes()
        reference=signal(t)*(t['seconds']//4)
        if len(data)!=len(reference): return False
        gain=audioop.findfactor(data,reference)
        error=audioop.add(data,audioop.mul(reference,2,-gain),2)
        return gain>.15 and audioop.rms(error,2)<.25*audioop.rms(data,2)
    checks['decodedOrder']=len(pcm)==seconds*rate and all(present(t,x[1]) for t,x in zip(rows,expected))
    return dict(verified=all(checks.values()),checks=checks,details=diagnostics(tags,info,rows),ids=[t['id'] for t in rows],seconds=seconds,
        chapters=[dict(number=k,startMs=s,endMs=e,title=n,artist=a) for k,s,e,n,a in cues],
        sha256=hashlib.sha256(path.read_bytes()).hexdigest())
