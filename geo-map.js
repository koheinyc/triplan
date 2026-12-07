/* Pure search-result and viewport rules shared by browser and tests. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.TripGeo=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const valid=p=>p && typeof p.lat==='number' && typeof p.lng==='number' && Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180&&!p.positionUnresolved;
  function query(address,name){return [...new Set([String(name||'').trim(),String(address||'').trim()].filter(Boolean))].join(', ');}
  function choose(results){
    if(!Array.isArray(results))return null;
    const points=results.filter(r=>r&&r.lat!=null&&r.lon!=null&&r.lat!==''&&r.lon!=='').map(r=>({lat:Number(r.lat),lng:Number(r.lon)})).filter(valid);
    if(!points.length)return null;
    // Distinct distant matches are ambiguous; a cluster of entrances/buildings is one place.
    if(points.some(p=>Math.hypot((p.lat-points[0].lat)*111,(p.lng-points[0].lng)*111*Math.cos(points[0].lat*Math.PI/180))>1))return null;
    return points[0];
  }
  function points(wishes,routes){
    const result=new Map(), unresolved=new Set(wishes.filter(p=>p.positionUnresolved).map(p=>p.id));
    wishes.forEach(p=>{if(valid(p))result.set(p.id,{id:p.id,name:p.name,lat:p.lat,lng:p.lng,candidate:true});});
    routes.forEach(route=>(route.points||[]).forEach(p=>{if(valid(p)&&!unresolved.has(p.id)&&!result.has(p.id))result.set(p.id,{...p,candidate:false});}));
    return [...result.values()];
  }
  function needsLookup(old,name,address,point){return Boolean(query(address,name)) && (!old || old.name!==name || (old.address||'')!==(address||'') || !valid(point||old));}
  return {valid,query,choose,points,needsLookup};
});
