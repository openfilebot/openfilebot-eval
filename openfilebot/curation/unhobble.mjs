export const revisions={
  baseline:{candidate:'7f70d239eee2304a0f5c84be8246b06bf59118ee',suite:'2af4287fe94111b0',
    snapshot:'4b5e96bf5fa93defe6e51e9e4411ecbe5b0ea4d5a69db6416ceaed471b6e684e'},
  candidate:{candidate:'e2a74db52298f4eaa0957f04ed947b5d3a72bc9b',suite:'6cffa9f55150ef11',
    snapshot:'3c8ab89d7ec3e54b18a73bfb089b3072f6b1071996207e5213e3ba5265330096'}
}
export function revision(arm){
  if(!Object.hasOwn(revisions,arm))throw Error('Unknown comparison arm')
  const pin=revisions[arm],version=pin.snapshot.slice(0,12)
  return {...pin,version,cwd:'/data/ofb-hy-'+version,records:'results/local/unhobble/'+arm}
}
export const preload='/repo/openfilebot/curation/unhobble-guard.mjs'
export function selection(args){
  if(!args.some(x=>x.startsWith('--unhobble')))return null
  if(args.length!==1||!/^--unhobble-(baseline|candidate)$/.test(args[0]))throw Error('Invalid comparison mode')
  return revision(args[0].slice('--unhobble-'.length))
}
