/* Non-mutating rules for bulk candidates and pre-generation checks. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.PlanningSetup=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const normalize=s=>String(s||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('ja');
  function parse(text,existing){
    const seen=new Set(existing.map(p=>normalize(p.name))),names=[],skipped=[],errors=[];
    for(const line of String(text).split(/\r?\n/)){
      if(!line.trim())continue;
      const name=line.trim().replace(/[<>&"]/g,'');
      if(!name||name.length>80){errors.push('場所名は1〜80文字で入力してください。');continue;}
      const key=normalize(name);
      if(seen.has(key)){skipped.push(name);continue;}
      seen.add(key);names.push(name);
    }
    if(names.length>20)errors.push('一度に登録できる場所は20件までです。分けて登録してください。');
    return {names,skipped,errors:[...new Set(errors)]};
  }
  const valid=p=>Boolean(p&&!p.positionUnresolved&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180);
  function check(snapshot,dates,scope,lodgingAt){
    const issues=[];const add=(kind,key,label,severity='block',extra={})=>issues.push({kind,key,label,severity,...extra});
    const days=dates.map((_,i)=>i).filter(i=>scope==='all'||String(i)===String(scope));
    if(!dates.length||!days.length)add('input','dates','作成する日付を旅行期間内から選択してください。');
    const locked=new Set(snapshot.schedule.filter(p=>p.locked).map(p=>p.id));
    const candidates=snapshot.wishPlaces.filter(p=>!p.plannerExcluded&&!locked.has(p.id)&&!snapshot.schedule.some(s=>s.id===p.id&&!days.includes(s.day)));
    if(!candidates.length)add('input','empty','作成対象の行きたい場所を追加してください。');
    if(candidates.length>80||dates.length>14)add('input','limit','自動作成は一度に80か所・14日以内です。');
    const located=candidates.filter(valid);
    for(const p of candidates){
      if(!valid(p))add('place',p.id,`${p.name}：位置が未取得です。`,p.mustInclude||!located.length?'block':'warning',{id:p.id});
      if(p.visitRule&&p.visitRule!=='auto'&&!dates.includes(p.conditionDate))add('place',`${p.id}:date`,`${p.name}：訪問条件の日付を確認してください。`,'block',{id:p.id});
    }
    const lodgingKeys=new Set();
    for(const day of days){
      for(const stayDay of [...new Set([day,Math.max(0,day-1)])]){
        const stay=lodgingAt(snapshot.trip,dates[stayDay]);
        if(stay&&!valid(stay.coordinates)){
          const key=JSON.stringify([stay.name,stay.address]);
          if(!lodgingKeys.has(key)){lodgingKeys.add(key);add('lodging',key,`${stay.name}：宿泊先の位置が未取得です。`,'block',{day:stayDay});}
        }
      }
      snapshot.schedule.filter(p=>p.day===day&&p.locked).forEach(p=>{
        if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time||''))add('fixed',p.id,`${p.title}：固定予定の開始時刻が未定です。`,'block',{id:p.id,day});
        const wish=snapshot.wishPlaces.find(w=>w.id===p.id);
        const point=p.coordinates||(valid(wish)?wish:snapshot.dayRoutes?.[day]?.points?.find(point=>point.id===p.id));
        if(p.purpose!=='宿泊'&&(!valid(point)||wish?.positionUnresolved))add('fixed',`${p.id}:position`,`${p.title}：固定予定の場所の位置を確認してください。`,'block',{id:p.id,day});
      });
    }
    return {issues,candidates:candidates.length,located:located.length,blocking:issues.some(i=>i.severity==='block'),warnings:issues.filter(i=>i.severity==='warning')};
  }
  return {parse,check};
});
