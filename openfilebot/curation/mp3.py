"""Offline fixture adapter. Only locally generated signals, never a live media fetch."""
import array, hashlib, json, math, pathlib, struct, subprocess, sys, zlib
from mutagen.id3 import ID3, APIC, CHAP, CTOC, TIT2, TPE1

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

def build(path,rows):
    with subprocess.Popen(['ffmpeg','-v','error','-nostdin','-y','-f','s16le','-ar',str(rate),'-ac','1',
          '-i','pipe:0','-c:a','libmp3lame','-b:a','48k',str(path)],stdin=subprocess.PIPE) as proc:
        for t in rows:
            block=signal(t)
            for _ in range(t['seconds']//4):
                proc.stdin.write(block)
            proc.stdin.write(block[:(t['seconds']%4)*rate*2])
        proc.stdin.close()
        if proc.wait()!=0: raise RuntimeError('MP3 encode failed')
    tags=ID3()
    tags.add(TIT2(encoding=3,text=['Harold | '+path.stem.title()+' (synthetic fixture)']))
    tags.add(APIC(encoding=3,mime='image/png',type=3,desc='Cover',data=png()))
    order=[]
    for key,start,end,title,artist in chapters(rows):
        order.append(key)
        tags.add(CHAP(element_id=key,start_time=start,end_time=end,start_offset=0xffffffff,end_offset=0xffffffff,
            sub_frames=[TIT2(encoding=3,text=[title]),TPE1(encoding=3,text=[artist])]))
    tags.add(CTOC(element_id='toc',flags=3,child_element_ids=order,sub_frames=[TIT2(encoding=3,text=['Tracks'])]))
    tags.save(path,v2_version=4)

def verify(path,rows,require_artist=True):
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
        'chapters':cues==expected if require_artist else [x[:4] for x in cues]==[x[:4] for x in expected],
        'orderedTOC':len(toc)==1 and int(toc[0].flags)==3 and toc[0].child_element_ids==[x[0] for x in expected],
        'probe':len(info['chapters'])==len(rows) and all(
            abs(float(p['start_time'])*1000-x[1])<2 and abs(float(p['end_time'])*1000-x[2])<2
            and p.get('tags',{}).get('title')==x[3] for p,x in zip(info['chapters'],expected))
    }
    pcm=array.array('h',subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(path),'-map','0:a:0','-f','s16le','-ar',str(rate),'-ac','1','-']))
    def present(t,start):
        data=pcm[(start//1000+1)*rate:(start//1000+1)*rate+rate//5]
        return abs(sum(v*math.sin(math.tau*frequency(t)*i/rate) for i,v in enumerate(data)))>1000*rate//5
    checks['decodedOrder']=len(pcm)==seconds*rate and all(present(t,x[1]) for t,x in zip(rows,expected))
    return dict(verified=all(checks.values()),checks=checks,ids=[t['id'] for t in rows],seconds=seconds,
        chapters=[dict(number=k,startMs=s,endMs=e,title=n,artist=a) for k,s,e,n,a in cues],
        sha256=hashlib.sha256(path.read_bytes()).hexdigest())

if __name__=='__main__':
    action,filename=sys.argv[1:]
    path=pathlib.Path(filename)
    rows=json.load(sys.stdin)
    if action=='build':build(path,rows)
    else:print(json.dumps(verify(path,rows)))
