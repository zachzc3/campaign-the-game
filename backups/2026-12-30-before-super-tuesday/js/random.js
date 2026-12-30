// A challenge owns its stream, including across local saves.
let stream
export function useStream(options){
  stream=options
  if(options?.seed && options.cursor==null){
    options.cursor=Array.from(options.seed).reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619)>>>0,2166136261)
  }
}
export function random(){
  if(!stream?.seed)return Math.random()
  stream.cursor=(Math.imul(stream.cursor,1664525)+1013904223)>>>0
  return stream.cursor/4294967296
}
