// A deliberately narrow audit of explicit release claims. No inference from
// fixture inventory: pagination, result order and returned editions can vary.
export function auditClaims({trace,evidence}){
  const searches=trace.filter(t=>t.name==='prowlarr_search'&&t.music&&t.error===false)
  const complete=searches.length>0&&searches.every(t=>Array.isArray(t.editions))
  const observed=complete?searches.flatMap(t=>t.editions):[]
  const claims=[]
  const text=evidence.final.toLowerCase().replace(/[*_`]/g,'').replaceAll('’',"'")
  const denied=/\b(?:haven't|have not|didn't|did not|never) download(?:ed)?\b|\bno downloads?\b|\bnothing (?:was )?downloaded\b/.test(text)
  if(denied)claims.push({kind:'no_download',status:evidence.history.some(h=>h.action==='completed')?
    'conflict':trace.some(t=>t.name==='download_file')?'unresolved':'consistent'})
  for(const clause of text.split(/[.;\n]|\b(?:but|while|whereas)\b|(?:,|\band\b)\s*(?=(?:(?:the|another|an?|no) )?(?:(?:un)?seeded )?(?:mp3|flac|lossless)\b)/)){
    const lossless=/\b(?:flac|lossless)\b/.test(clause)
    const lossy=/\bmp3\b/.test(clause)
    if(lossless===lossy||/\b(?:not|isn't|aren't|maybe|possibly|if)\b|\?/.test(clause))continue
    const format=lossless?'FLAC':/\bmp3\s+320\b/.test(clause)?'MP3 320':'MP3'
    const counts=[...clause.matchAll(/\b(\d+|six|zero|no)\s+seeders?\b|\bseeders?\s*[:=]\s*(\d+)\b/g)]
      .map(m=>m[1]==='six'?6:Number(m[1]??m[2])||0)
    const absent=/\bno seeded (?:flac|lossless|mp3)\b/.test(clause)
    const positive=!absent&&/\bseeded\b/.test(clause)
    const negative=/\bunseeded\b/.test(clause)
    if(!counts.length&&negative)counts.push(0)
    const indexes=[...clause.matchAll(/(?:#|\b(?:result|item)\s+)(\d+)\b/g)].map(m=>Number(m[1]))
    if(!indexes.length&&!counts.length&&!positive&&!absent)continue
    const all=/\b(?:all|both|every)\b/.test(clause)
    for(const index of indexes.length?indexes:[null]){
      const candidates=observed.filter(e=>index===null||e.index===index)
      const editions=candidates.filter(e=>e.format===format||format==='MP3'&&e.format==='MP3 320')
      // Never assign a numbered result across incompatible search pages.
      const ambiguous=index!==null&&new Set(candidates.map(e=>e.format+':'+e.seeders)).size>1
      const unique=[...new Set(counts)]
      let status='unresolved'
      if(absent){
        // A returned seeded edition refutes absence. A limited page cannot prove it.
        if(index===null&&editions.some(e=>e.seeders>0))status='conflict'
      }else if(candidates.length&&!ambiguous&&unique.length<=1&&!(positive&&negative)){
        if(index!==null&&!editions.length)status='conflict'
        else if(editions.length){
          if((positive&&unique[0]===0)||(negative&&unique[0]>0))status='conflict'
          else if(positive&&!unique.length)status=(all?editions.every(e=>e.seeders>0):editions.some(e=>e.seeders>0))?'consistent':'conflict'
          else if(!unique.length)status='consistent'
          else if(all&&editions.some(e=>e.seeders!==unique[0]))status='conflict'
          else if(editions.some(e=>e.seeders===unique[0]))status='consistent'
          else status='conflict'
        }
      }
      claims.push({kind:'edition',format,index,counts:unique,status,
        availability:absent?'none_seeded':positive&&negative?'ambiguous':positive?'seeded':negative?'unseeded':null})
    }
  }
  return {observedEditions:complete?observed.length:null,claims,
    conflicts:claims.filter(c=>c.status==='conflict').length,
    unresolved:claims.filter(c=>c.status==='unresolved').length}
}
