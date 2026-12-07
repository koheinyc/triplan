/* Google coordinates are an expiring cache, separate from trip data and backups. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GooglePositions=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const TTL=29*86400000,key='tripflow-google-positions-v1';
  const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180;
  function create(storage,now=()=>Date.now()){
    let cache={};try{cache=JSON.parse(storage.getItem(key)||'{}');}catch{}if(!cache||typeof cache!=='object'||Array.isArray(cache))cache={};
    const flush=()=>{try{storage.setItem(key,JSON.stringify(cache));}catch{}};
    function sweep(){let changed=false;for(const [id,p] of Object.entries(cache))if(!valid(p)||!Number.isFinite(p.expiresAt)||p.expiresAt<=now()||p.expiresAt>now()+TTL){delete cache[id];changed=true;}if(changed)flush();}
    function get(id){sweep();const p=cache[id];return p?{lat:p.lat,lng:p.lng,googlePosition:true}:null;}
    function put(id,point){if(!/^[A-Za-z0-9_-]{1,256}$/.test(id)||!valid(point))return false;cache[id]={lat:point.lat,lng:point.lng,expiresAt:now()+TTL};sweep();flush();return true;}
    sweep();return {get,put,sweep};
  }
  function hydrate(snapshot,cache){
    const next=strip(snapshot),byId=new Map();
    for(const p of [...next.wishPlaces,...(next.placeLibrary||[])])if(p.googlePlaceId){const point=cache.get(p.googlePlaceId);if(point){Object.assign(p,point,{positionUnresolved:false});byId.set(p.id,point);}else{delete p.lat;delete p.lng;delete p.coordinates;p.positionUnresolved=true;}}
    for(const p of Object.values(next.trip.lodgings||{}))if(p.googlePlaceId){const point=cache.get(p.googlePlaceId);if(point)p.coordinates=point;else delete p.coordinates;}
    const at=date=>{const k=Object.keys(next.trip.lodgings||{}).filter(k=>k<=date).sort().at(-1);return next.trip.lodgings?.[k];};
    const dayDate=day=>{const d=new Date(next.trip.startDate+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+day);return d.toISOString().slice(0,10);};
    for(const item of next.schedule){const stay=item.purpose==='宿泊'?at(dayDate(item.day)):null;const point=byId.get(item.id)||(item.googlePlaceId?cache.get(item.googlePlaceId):null)||stay?.coordinates;if(point){Object.assign(item,point,{coordinates:point,positionUnresolved:false});if(stay?.googlePlaceId)item.googlePlaceId=stay.googlePlaceId;}}
    // Cached positions are used by the local planner, never copied into OSM route points.
    return next;
  }
  function strip(value){
    if(Array.isArray(value))return value.map(strip);
    if(!value||typeof value!=='object')return value;
    const result={};for(const [k,v] of Object.entries(value)){
      if(value.googlePosition&&['lat','lng','coordinates','googlePosition'].includes(k))continue;
      if(k==='coordinates'&&v?.googlePosition)continue;
      result[k]=strip(v);
    }
    if(value.googlePosition&&('positionUnresolved'in value))result.positionUnresolved=true;
    return result;
  }
  function linked(snapshot){return snapshot.wishPlaces.some(p=>p.googlePlaceId)||Object.values(snapshot.trip.lodgings||{}).some(p=>!p.disabled&&p.googlePlaceId);}
  return {TTL,create,hydrate,strip,linked};
});
