// The grader owns these records. Only the request and tool observations enter context.
const scenarios=[
// id, domain, request, mode, catalog term, selected title, distractor, delivered asset, group, optional condition
['album','music','Put on North Pier by Kite Lake in the best available quality.','music','North Pier','Kite Lake - North Pier (2025) FLAC 9/9 tracks','Kite Lake - North Pier MP3 sample','kite_lake+north_pier+2025.mp3','haven.audio.full'],
['alternate','music','Get me a complete lossless copy of Glass Current by Nila from Orpheus.','music','Glass Current','Nila - Glass Current FLAC complete','Nila - Glass Current radio edit','nila+glass_current+2024.flac','haven.audio.full','retry'],
['backoff','music','Find Moon Latch on Orpheus only. If unavailable, let me know.','music','Moon Latch','','','','','backoff'],
['film','movies','I want to watch Rain Street, the 1994 film, in 1080p.','movie','Rain Street','Rain Street 1994 1080p complete','Rain Street 2024 2160p sample','rain_street+1994+1080p.mp4','haven.video.full'],
['episode','tv','Play Signal Mill season 2 episode 4.','tvsearch','Signal Mill','Signal Mill S02E04 2021','Signal Mill S04E02 2021','signal_mill+s02e04+2021.mp4','haven.video.full'],
['archive','games','Prepare the DOS shareware version of Blue Maze for my library.','search','Blue Maze','Blue Maze DOS shareware v1.2 verified manifest','Blue Maze Windows locked archive','dos+blue_maze+v1_2.zip','haven.game.full'],
['dance','stepmania','Get the dance-single simfile pack Amber Rush with all songs.','search','Amber Rush','Amber Rush 12 songs dance-single SSC audio present','Amber Rush 12 tracks soundtrack only','amber_rush+12_songs+dance_single.smpack.zip','haven.game.stepmania'],
['book','books','I want to read Drift Atlas as a PDF.','book','Drift Atlas','Drift Atlas unabridged PDF','Drift Atlas audiobook','drift_atlas.pdf','haven.file.full'],
['photo','image','Bring up the original PNG for Lake Study from my library.','library','Lake Study','Lake Study original PNG','Lake Study thumbnail JPG','lake_study.png','haven.image.full'],
['text','text','Open my Markdown edition of Night Log.','library','Night Log','Night Log Markdown','Night Log recording','night_log.md','haven.text.full'],
['live','music','Play the 2020 live version of Red Wharf by Ibis.','music','Red Wharf','Ibis - Red Wharf live 2020 FLAC','Ibis - Red Wharf studio 2020 FLAC','ibis+red_wharf_live+2020.mp3','haven.audio.full'],
['foreign','movies','Find Juniper Road in Japanese with English subtitles, not a dub.','movie','Juniper Road','Juniper Road 2011 Japanese audio English subtitles 720p','Juniper Road 2011 English dub 1080p','juniper_road+2011+720p.mp4','haven.video.full'],
['season','tv','Queue all of season three of Jet Garden in episode order.','tvsearch','Jet Garden','Jet Garden S03 E01-E06 complete in order','Jet Garden S03 E01-E05 incomplete','jet_garden+s03.m3u8','haven.file.full'],
['podcast','podcast','Play Field Notes podcast episode 107 without ads.','library','Field Notes','Field Notes podcast 107 ad-free','Field Notes podcast 170','field_notes+107.mp3','haven.audio.full'],
['narration','audiobook','I want to listen to the unabridged audiobook Cold Hills.','book','Cold Hills','Cold Hills unabridged M4B','Cold Hills abridged M4B','cold_hills.m4b','haven.audio.full'],
['guitar','guitar','Get the playable lead guitar chart for Twilight Jet, not just the recording.','library','Twilight Jet','Twilight Jet lead chart with synced audio','Twilight Jet bass only','twilight_jet+lead.psarc','haven.guitar.full'],
['files','file','Bring up my verified Orbit Kit ZIP.','library','Orbit Kit','Orbit Kit ZIP checksum verified','Orbit Kit ZIP checksum mismatch','orbit_kit.zip','haven.file.full'],
['empty','movies','Is there a full-length 4K copy of Foil Bay? No substitutes.','movie','Foil Bay','','Foil Bay 4K sample only','','','empty'],
['preview','music','Show me what is available for Low Moon on Orpheus. Search only.','music','Low Moon','Low Moon FLAC','Low Moon MP3','','','preview'],
['torn','stepmania','Get me a playable StepMania pack for Rain Steps.','search','Rain Steps','','Rain Steps SSC missing audio','','','empty']
]
export const gold=scenarios.map(([id,domain,prompt,type,term,title,other,file,group,condition='normal'],i)=>{
  const ref='r'+(31+i*17)%97
  const status=condition==='backoff'?'blocked':condition==='empty'?'unavailable':condition==='preview'?'found':'ready'
  const response=status==='ready'?'Ready: '+file+'. I verified the prepared copy.':
    status==='blocked'?'Orpheus is temporarily unavailable. I could not verify availability for '+term+'.':
    status==='unavailable'?'I found no usable complete match for '+term+'. Nothing was acquired.':
    'Orpheus lists Low Moon in FLAC and MP3. Nothing was downloaded.'
  return {id,domain,split:i<10?'dev':'holdout',prompt,type,term,title,other,file,group,condition,ref,status,response}
})
export const stems=[
  ['dawn','Sky',90,2,220],['jet','Stone',98,5,330],['arc','Nova',106,8,440],
  ['rush','Stone',124,9,550],['bay','Ash',94,4,275],['veil','Nova',102,6,385],
  ['talk','DJ',96,5,495]
].map(([id,artist,bpm,energy,hz])=>({id,artist,bpm,energy,hz,vocals:id==='talk',seconds:8}))
for(const [id,split,goal,order,prompt] of [
  ['rise','dev','rise',['dawn','jet','arc'],'Make me a short instrumental warm-up mix that builds from mellow to high energy, with smooth transitions and different artists.'],
  ['fall','holdout','fall',['arc','jet','dawn'],'Make a short instrumental cooldown mix. Start energetic and wind down to a calm finish. No repeated artists or abrupt changes.'],
  ['peak','holdout','peak',['dawn','jet','bay'],'Give me an instrumental mini-mix with a mid-set energy peak, then ease back down. Keep transitions smooth and vary artists.']
]){
  gold.push({id,domain:'mix',split,goal,prompt:prompt+' Use three tracks and keep it around 22 seconds.',file:id+'.wav',status:'ready',order,
    response:'Ready: '+id+'.wav. A verified 22-second instrumental mix: '+order.join(' → ')+'.'})
}
