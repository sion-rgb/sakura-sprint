import {BufferAttribute} from './three.module.js';

// Two detached islands on the right of the fringe in selected-3f6ff47b61.
// Triangle ranges (index offsets, exclusive end) for these two islands only.
// Each was flood-filled across coincident vertices, including split UV seams.
// build-run-index.mjs verifies that no retained face shares any of their points.
const detached = [
  [2059659,2060076],[2064000,2064108],[2093022,2093448],[2122950,2123196],
  [2140119,2140278],[2167695,2167830],[2195187,2196183],[2203788,2204136],
  [2213394,2213502],[2221584,2221875],[2238849,2238852],[2238852,2239053],
  [2244441,2244678],[2267316,2267658],[2282019,2282211],[2304084,2304195],
  [2309433,2309634],[2336871,2336898]
];

export function displayIndices(source) {
  if (source.length!==3040074) throw new Error('Unrecognised selected surface');
  const display=new Uint32Array(source.length-1516*3);
  let offset=0, cursor=0;
  for(const [start,end] of detached){
    display.set(source.subarray(cursor,start),offset);
    offset+=start-cursor;
    cursor=end;
  }
  display.set(source.subarray(cursor),offset);
  return display;
}

// Only the index buffer changes for the distant chase camera. All positions,
// UVs, weights and the original bone transforms stay shared by both views.
export function prepareSurface(surface,info) {
  const geo=surface.geometry;
  const full=new BufferAttribute(displayIndices(geo.index.array),1);
  geo.setIndex(full);
  let chase;
  info.surface='full';
  info.chaseDetail='pending';
  const url=new URL('./yui-chase-3f6ff47b.idx.gz',import.meta.url);
  if (typeof DecompressionStream==='function') {
    fetch(url).then(async response=>{
      if (!response.ok) throw new Error('No optional index');
      const buffer=await response.arrayBuffer();
      const bytes=new Uint8Array(buffer);
      const raw=bytes[0]===31 && bytes[1]===139
        ? await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
        : buffer;
      const indices=new Uint32Array(raw);
      const limit=geo.attributes.position.count;
      if(!indices.length || indices.length>=full.count || indices.length%3 || indices.some(i=>i>=limit))
        throw new Error('Unexpected index data');
      chase=new BufferAttribute(indices,1);
      info.chaseDetail=indices.length/3;
    }).catch(()=>{info.chaseDetail='full fallback';});
  } else info.chaseDetail='full fallback';
  return distant=>{
    const buffer=distant && chase ? chase : full;
    if (geo.index===buffer) return;
    geo.setIndex(buffer);
    info.surface=buffer===full?'full':'chase';
  };
}
