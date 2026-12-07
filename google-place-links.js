/* Persist exempt Google Place IDs and user-authored labels only, not Places response content. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.GooglePlaceLinks=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,256}$/.test(id);
  function url(id,label='登録した場所'){return valid(id)?`https://www.google.com/maps/search/?${new URLSearchParams({api:'1',query:label,query_place_id:id})}`:'';}
  function link(snapshot,placeId,label,targetId,newId){
    if(!valid(placeId))throw Error('Googleの施設IDを確認してください。');
    const next=structuredClone(snapshot),existing=targetId?next.wishPlaces.find(p=>p.id===targetId):next.wishPlaces.find(p=>p.googlePlaceId===placeId);
    if(targetId&&!existing)throw Error('対象の場所が変更されました。開き直してください。');
    if(existing){
      if(existing.googlePlaceId!==placeId)for(const route of next.dayRoutes||[]){route.legMetrics={};route.roadSegmentCache={};route.segmentModes||={};const entries=next.schedule.filter(item=>next.dayRoutes[item.day]===route);for(let i=1;i<entries.length;i++)if(entries[i].id===existing.id||entries[i-1].id===existing.id)route.segmentModes[`${entries[i-1].id}::${entries[i].id}`]='review';}
      existing.googlePlaceId=placeId;return {snapshot:next,id:existing.id,added:false};}
    const name=String(label||'').trim().slice(0,80);if(!name)throw Error('旅程で使う名前か検索キーワードを入力してください。');
    const place={id:newId,name,googlePlaceId:placeId,icon:'📍',priority:3,duration:'未定',visitRule:'auto',conditionDate:'',added:false,visitDate:'',positionUnresolved:true};
    next.wishPlaces.push(place);return {snapshot:next,id:place.id,added:true};
  }
  return {valid,url,link};
});
