(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.FacilityEnrichment=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const fields=['address','openingTime','closingTime','lastEntryTime','closedWeekdays','duration','category','environment','feeJPY'];
  const missing=(p,k)=>p[k]==null||p[k]===''||(k==='duration'&&p[k]==='未定')||(k==='closedWeekdays'&&Array.isArray(p[k])&&!p[k].length&&!p.informationSources?.[k]);
  function apply(place,candidate,refresh=false){
    let changed=false;place.informationSources||={};
    for(const key of fields){const fact=candidate?.facts?.[key];const prior=place.informationSources[key];const refreshable=refresh&&prior?.value!==undefined&&JSON.stringify(prior.value)===JSON.stringify(place[key]);if(!fact||(!missing(place,key)&&!refreshable))continue;
      place[key]=key==='duration'?String(fact.value).replace(/^目安[：:\s]*/, ''):structuredClone(fact.value);place.informationSources[key]={url:fact.url,value:structuredClone(place[key]),checkedAt:candidate.checkedAt,kind:key==='duration'?'estimate':'web'};changed=true;
    }
    // Incompatible hours must stay unknown, never become impossible hard constraints.
    if(place.openingTime&&place.closingTime&&place.closingTime<=place.openingTime){for(const k of ['openingTime','closingTime'])if(place.informationSources[k]?.checkedAt===candidate.checkedAt){delete place[k];delete place.informationSources[k];}}
    if(place.lastEntryTime&&((place.openingTime&&place.lastEntryTime<place.openingTime)||(place.closingTime&&place.lastEntryTime>place.closingTime))&&place.informationSources.lastEntryTime?.checkedAt===candidate.checkedAt){delete place.lastEntryTime;delete place.informationSources.lastEntryTime;}
    return changed;
  }
  async function run(snapshot,dates,scope,lookup,select,current,progress){
    const next=structuredClone(snapshot);let changed=false;const notes=[],skipped=[];
    const locked=new Set(next.schedule.filter(p=>p.locked).map(p=>p.id));
    const targets=next.wishPlaces.filter(p=>!p.plannerExcluded&&!locked.has(p.id)&&!(scope!=='all'&&next.schedule.some(i=>i.id===p.id&&i.day!==Number(scope))));
    const stays=[...new Set(dates.flatMap((date,day)=>scope==='all'||Number(scope)===day?[date,dates[day-1]].filter(Boolean):[]))];
    // Lodging change-points affecting these dates, including the previous night's origin.
    const stayKeys=new Set(stays.map(date=>Object.keys(next.trip.lodgings||{}).filter(d=>d<=date).sort().pop()).filter(Boolean));
    for(const key of stayKeys){const stay=next.trip.lodgings[key];if(!stay.disabled&&!stay.coordinates)targets.push(stay);}
    const cache=new Map();
    for(let i=0;i<targets.length;i++){
      if(!current())return {aborted:true};const place=targets[i];
      if(place.googlePlaceId)continue; // Selected Google identity must never be searched again by an ambiguous alias.
      if(!fields.some(k=>missing(place,k)))continue;
      progress(`施設情報を検索中：${i+1}/${targets.length}件（${place.name}）`);
      const key=JSON.stringify([place.name,place.address||'']);let candidates;
      try{const saved=place.facilityLookup;const fresh=saved?.queryKey===JSON.stringify([place.name||'',place.address||''])&&saved.expiresAt>Date.now();if(fresh&&saved.status==='ready')continue;
      if(fresh&&saved.status==='choice')candidates=saved.candidates;else{if(!cache.has(key))cache.set(key,await lookup(place));candidates=cache.get(key);}}catch(error){notes.push(`${place.name}：${error.message}`);continue;}
      if(!current())return {aborted:true};
      if(!candidates.length){notes.push(`${place.name}：出典付きの情報を特定できず、未確認項目を保持しました。`);continue;}
      const candidate=candidates.length===1?candidates[0]:await select(place,candidates,current);
      if(!current())return {aborted:true};
      if(candidate?.skip&&place.id){skipped.push(place.id);notes.push(`${place.name}：今回の作成から除外しました。`);continue;}
      if(!candidate){notes.push(`${place.name}：候補の確定を見送りました。`);continue;}
      const previousName=place.name;
      const renamed=Boolean(candidate.selected&&candidate.name!==place.name);
      const selectedBranch=candidate.selected&&(place.address!==candidate.facts.address.value||renamed);
      if(renamed)place.name=candidate.name;
      if(selectedBranch){
        for(const k of fields)if(k!=='address'&&place.informationSources?.[k]&&JSON.stringify(place.informationSources[k].value)===JSON.stringify(place[k])){delete place[k];delete place.informationSources[k];}
        place.address=candidate.facts.address.value;place.informationSources||={};place.informationSources.address={url:candidate.facts.address.url,value:place.address,checkedAt:candidate.checkedAt,kind:'web'};changed=true;}
      changed=apply(place,candidate,true)||changed;
      if(candidate.selected){place.facilityLookup={queryKey:JSON.stringify([place.name||'',place.address||'']),checkedAt:Date.now(),expiresAt:Date.now()+86400000,status:'ready',candidates:[]};changed=true;}
      if(selectedBranch){delete place.lat;delete place.lng;place.positionUnresolved=true;place.resolvedFacilityName=candidate.name;}
      if(renamed){
        for(const item of next.schedule.filter(p=>p.id===place.id)){if(item.title===previousName)item.title=place.name;item.location=place.name;item.address=place.address;}
        for(const route of next.dayRoutes)for(const point of route.points||[])if(point.id===place.id)point.name=place.name;
      }
      // Only shared descriptive metadata is updated; visits and fixed schedule stay untouched.
      for(const record of next.placeLibrary||[])if(record.id===place.id&&place.id){
        if(selectedBranch){record.name=place.name;record.address=place.address;delete record.lat;delete record.lng;record.positionUnresolved=true;record.informationSources||={};record.informationSources.address=structuredClone(place.informationSources.address);}
        apply(record,candidate);
      }
    }
    return {snapshot:next,changed,notes,skipped};
  }
  return {run,apply};
});
