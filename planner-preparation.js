/* Position-only preparation: never changes visit order, dates, times or locks. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./planning-setup.js'),require('./planner-core.js'));else root.PlannerPreparation=factory(root.PlanningSetup,root.TripPlanner);})(typeof globalThis!=='undefined'?globalThis:this,function(Setup,Planner){
  const valid=p=>Boolean(p&&!p.positionUnresolved&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180);
  async function run(snapshot,dates,scope,lookup,onProgress=()=>{},isCurrent=()=>true){
    const next=structuredClone(snapshot);
    let reused=0;
    next.wishPlaces.forEach(place=>{
      if(valid(place)||place.positionUnresolved)return;
      const point=next.dayRoutes.flatMap(r=>r.points||[]).find(p=>p.id===place.id&&p.name===place.name&&valid(p));
      if(point){Object.assign(place,{lat:point.lat,lng:point.lng,positionUnresolved:false});reused++;}
    });
    const report=Setup.check(next,dates,scope,Planner.lodgingAt);
    if(report.issues.some(i=>i.kind==='input'))return {snapshot:next,changed:false,searched:0,found:0};
    const jobs=new Map();
    const add=(name,address,apply)=>{const key=JSON.stringify([name,address||'']);if(!jobs.has(key))jobs.set(key,{name,address:address||'',apply:[]});jobs.get(key).apply.push(apply);};
    const putPoint=(id,point)=>{
      next.wishPlaces.forEach(p=>{if(p.id===id)Object.assign(p,point,{positionUnresolved:false});});
      next.schedule.forEach(item=>{
        if(item.id!==id)return;
        Object.assign(item,point,{positionUnresolved:false});
        if(item.coordinates)item.coordinates={...point};
        const route=next.dayRoutes[item.day];if(!route)return;
        route.points=(route.points||[]).filter(p=>p.id!==id);route.points.push({id,name:item.location||item.title,...point});
        route.segmentModes||={};const entries=next.schedule.filter(p=>p.day===item.day);
        for(let i=1;i<entries.length;i++)if(entries[i].id===id||entries[i-1].id===id)route.segmentModes[`${entries[i-1].id}::${entries[i].id}`]='review';
        route.legMetrics={};route.roadSegmentCache={};
      });
      const record=(next.placeLibrary||[]).find(p=>p.id===id);if(record)Object.assign(record,point,{positionUnresolved:false});
    };
    for(const issue of report.issues){
      if(issue.kind==='place'&&!issue.key.endsWith(':date')){
        const place=next.wishPlaces.find(p=>p.id===issue.id);if(place&&!place.googlePlaceId)add(place.name,place.address,point=>putPoint(place.id,point));
      }else if(issue.kind==='fixed'&&issue.key.endsWith(':position')){
        const item=next.schedule.find(p=>p.id===issue.id&&p.day===issue.day);if(item&&!item.googlePlaceId)add(item.location||item.title,item.address,point=>putPoint(item.id,point));
      }else if(issue.kind==='lodging'){
        const stay=Planner.lodgingAt(next.trip,dates[issue.day]);if(!stay||stay.googlePlaceId)continue;
        const name=stay.name,address=stay.address||'';
        add(name,address,point=>{
          Object.values(next.trip.lodgings||{}).forEach(p=>{if(!p.disabled&&p.name===name&&(p.address||'')===address&&!valid(p.coordinates))p.coordinates={...point};});
          next.schedule.filter(item=>item.purpose==='宿泊').forEach(item=>{const lodging=Planner.lodgingAt(next.trip,dates[item.day]);if(lodging?.name===name&&(lodging.address||'')===address&&valid(lodging.coordinates))putPoint(item.id,lodging.coordinates);});
        });
      }
    }
    let searched=0,found=0;
    for(const job of jobs.values()){
      if(!isCurrent())return {aborted:true,changed:false,searched,found};
      onProgress({name:job.name,index:searched+1,total:jobs.size});
      let point=null;try{point=await lookup(job.address,job.name);}catch{}
      if(!isCurrent())return {aborted:true,changed:false,searched,found};
      searched++;
      if(valid(point)){job.apply.forEach(apply=>apply(point));found++;}
    }
    return {snapshot:next,changed:found>0||reused>0,searched,found};
  }
  return {run};
});
