/* Lookup lifecycle is separate from itinerary dates, ordering and locks. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./facility-enrichment.js'));else root.PlaceInformation=factory(root.FacilityEnrichment);})(typeof globalThis!=='undefined'?globalThis:this,function(Enrichment){
  const queryKey=p=>JSON.stringify([p.name||'',p.address||'']);
  const signature=p=>{const {facilityLookup,...data}=p;return JSON.stringify(data);};
  function fresh(p,now=Date.now()){return p.facilityLookup?.queryKey===queryKey(p)&&p.facilityLookup.expiresAt>now;}
  function result(snapshot,id,expected,candidate,point,state={}){
    const next=structuredClone(snapshot),place=next.wishPlaces.find(p=>p.id===id);
    if(!place||signature(place)!==expected)return {stale:true};
    state={...state,name:state.selected&&candidate?.name?candidate.name:state.name};
    if(state.name!==undefined&&state.name!==place.name){
      for(const [key,source] of Object.entries(place.informationSources||{}))if(source.value===undefined||JSON.stringify(source.value)===JSON.stringify(place[key]))delete place[key];
      place.informationSources={};place.name=state.name;place.address=state.address||'';delete place.lat;delete place.lng;place.positionUnresolved=true;delete place.resolvedFacilityName;
    }
    if(state.address!==undefined&&state.address!==place.address){place.address=state.address;delete place.lat;delete place.lng;place.positionUnresolved=true;}
    if(candidate){
      if(state.selected&&candidate.facts?.address){place.address=candidate.facts.address.value;place.informationSources||={};place.informationSources.address={...candidate.facts.address,checkedAt:candidate.checkedAt,kind:'web'};}
      Enrichment.apply(place,candidate,true);
      if(state.selected)place.resolvedFacilityName=candidate.name;
    }
    if(point&&Number.isFinite(point.lat)&&Number.isFinite(point.lng)){Object.assign(place,point,{positionUnresolved:false});}
    place.facilityLookup={queryKey:queryKey(place),checkedAt:Date.now(),expiresAt:Date.now()+(state.candidates?.length>1||candidate?86400000:600000),status:state.candidates?.length>1?'choice':candidate?'ready':'review',candidates:state.candidates||[],message:state.message||''};
    const old=snapshot.wishPlaces.find(p=>p.id===id);
    const positionChanged=old.name!==place.name||old.lat!==place.lat||old.lng!==place.lng||Boolean(old.positionUnresolved)!==Boolean(place.positionUnresolved);
    // Schedule timing, duration, priority, fixed state and ordering remain authoritative.
    for(const item of next.schedule.filter(p=>p.id===id)){
      if(state.name!==undefined){if(item.title===snapshot.wishPlaces.find(p=>p.id===id).name)item.title=place.name;item.location=place.name;item.address=place.address;}
      item.address=place.address;
      if(place.positionUnresolved){delete item.lat;delete item.lng;delete item.coordinates;}
      if(point){item.lat=point.lat;item.lng=point.lng;if(item.coordinates)item.coordinates={...point};}
      if(!positionChanged)continue;
      const route=next.dayRoutes[item.day];if(!route)continue;
      route.points=(route.points||[]).filter(p=>p.id!==id);
      if(!place.positionUnresolved&&Number.isFinite(place.lat)&&Number.isFinite(place.lng))route.points.push({id,name:place.name,lat:place.lat,lng:place.lng});
      route.segmentModes||={};const entries=next.schedule.filter(p=>p.day===item.day);
      for(let i=1;i<entries.length;i++)if(entries[i].id===id||entries[i-1].id===id)route.segmentModes[`${entries[i-1].id}::${entries[i].id}`]='review';
      route.legMetrics={};route.roadSegmentCache={};
    }
    const saved=(next.placeLibrary||[]).find(p=>p.id===id);if(saved)Object.assign(saved,structuredClone(place));
    return {snapshot:next,place};
  }
  return {queryKey,signature,fresh,result};
});
