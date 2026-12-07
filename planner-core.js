/* Shared, deterministic constraints. No network, storage or DOM dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TripPlanner = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const minutes = time => /^([01]\d|2[0-3]):[0-5]\d$/.test(time || '') ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : null;
  const clock = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  const priority = value => value === '絶対に行きたい' ? 5 : value === 'できれば行きたい' ? 3 : Math.max(1, Math.min(5, Number(value) || 1));
  function duration(place) {
    if (Number.isFinite(place.stayMinutes) && place.stayMinutes > 0) return place.stayMinutes;
    const text = String(place.duration || '');
    const value = Number(text.match(/([\d.]+)\s*時間/)?.[1] || 0) * 60 + Number(text.match(/(\d+)\s*分/)?.[1] || 0);
    return value > 0 ? Math.round(value) : 60;
  }
  // Planning estimates are not saved over a user's stay duration.
  function visitDuration(place) {
    const name=String(place.resolvedFacilityName||place.name||place.title||'').normalize('NFKC');
    const category=String(place.category||'').normalize('NFKC');
    const separateFacility=/ホテル|ステーション|駅|駐車場|レストラン|カフェ|ショップ/.test(name);
    let recommended=60,reason='施設の規模が未確認のため仮設定',fullDay=false;
    if(!separateFacility&&/ディズニーランド|ディズニーシー|ユニバーサル.?スタジオ|USJ/.test(name)){
      recommended=480;fullDay=true;reason='大型テーマパークを一日かけて回る計画上の目安';
    }else if(!separateFacility&&/鴨川シーワールド/.test(name)){
      recommended=420;fullDay=true;reason='ショー・展示・園内での食事や休憩を含め、一日かける計画上の目安';
    }else if(!separateFacility&&/テーマパーク|遊園地|サファリパーク/.test(category+' '+name)){
      recommended=360;fullDay=true;reason='広い園内を回る大型施設として一日を中心に確保';
    }else if(!separateFacility&&/水族館|動物園/.test(category+' '+name)){
      recommended=240;reason='展示や園内移動を含めた半日程度の目安';
    }else if(/博物館|美術館/.test(category+' '+name)){
      recommended=120;reason='展示を見て回る時間を確保する目安';
    }else if(/展望台|タワー|灯台/.test(category+' '+name)){
      reason='展望・見学を中心とした短時間施設の目安';
    }
    const text=String(place.duration||'');
    const hasText=/\d+(?:\.\d+)?\s*(時間|分)/.test(text);
    const hasMinutes=Number.isFinite(place.stayMinutes)&&place.stayMinutes>0&&text!=='未定';
    const specifiedMinutes=hasText?duration({...place,stayMinutes:undefined}):duration(place);
    const evidence=place.informationSources?.duration;
    const sourced=Boolean(evidence&&(evidence.value===undefined||String(evidence.value)===text));
    if((hasText||hasMinutes)&&!sourced)return {minutes:specifiedMinutes,estimated:false,fullDay:specifiedMinutes>=360,reason:'指定した滞在時間を維持'};
    if(hasText||hasMinutes){
      const value=specifiedMinutes;
      if(!fullDay||value>=recommended)return {minutes:value,estimated:true,fullDay:fullDay||value>=360,reason:'取得した推奨滞在時間を使った目安'};
      reason+='（取得した短時間コースより施設全体の滞在を優先）';
    }
    return {minutes:recommended,estimated:true,fullDay,reason};
  }
  function migratePlace(place) {
    const condition = ['auto', 'prefer', 'exclude', 'fixed'].includes(place.visitRule) ? place.visitRule : place.visitDate ? 'fixed' : 'auto';
    return { address: '', category: '', environment: '', openingTime: '', closingTime: '', lastEntryTime: '', closedWeekdays: [], feeJPY: null, ...place, visitRule: condition, conditionDate: condition === 'auto' ? '' : place.conditionDate || place.visitDate || '' };
  }
  function dates(trip) {
    const result = [];
    let date = new Date(`${trip.startDate}T00:00:00Z`);
    const end = new Date(`${trip.endDate}T00:00:00Z`);
    while (date <= end && result.length < 14) { result.push(date.toISOString().slice(0, 10)); date.setUTCDate(date.getUTCDate() + 1); }
    return result;
  }
  function lodgingAt(trip, date) {
    const key = Object.keys(trip.lodgings || {}).filter(key => key <= date).sort().at(-1);
    const lodging = trip.lodgings?.[key];
    return lodging?.disabled ? null : lodging || null;
  }
  function pointFor(snapshot, item) {
    if (item?.positionUnresolved) return null;
    if (Number.isFinite(item?.lat) && Number.isFinite(item?.lng)) return item;
    if (item?.coordinates && Number.isFinite(item.coordinates.lat) && Number.isFinite(item.coordinates.lng)) return item.coordinates;
    return snapshot.dayRoutes.flatMap(route => route.points || []).find(point => point.id === item?.id) || null;
  }
  function distance(a, b) {
    const rad = n => n * Math.PI / 180;
    const v = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(v), Math.sqrt(Math.max(0, 1 - v)));
  }
  function travel(snapshot, a, b, day) {
    if (!a) return { minutes: 0, distanceKm: null, mode: '', kind: 'unknown', note: '出発地未設定' };
    const from = pointFor(snapshot, a), to = pointFor(snapshot, b);
    if (!from || !to) return null;
    if (distance(from, to) < .03) return { minutes: 0, distanceKm: 0, mode: 'walking', kind: 'estimate', note: '同じ位置・目安' };
    const route = snapshot.dayRoutes[day] || {};
    const key = `${a.id}::${b.id}`;
    const mode = route.segmentModes?.[key] === 'review' ? '' : route.segmentModes?.[key] || route.mode || snapshot.preferences?.mode;
    if (!mode) return null;
    const metric = route.legMetrics?.[key];
    if (metric?.mode === mode && Number.isFinite(metric.durationSeconds) && metric.durationSeconds >= 0) return { minutes: Math.ceil(metric.durationSeconds / 60), distanceKm: metric.distanceMeters / 1000, mode, kind: 'route', note: '取得済み経路・時間は目安' };
    // Public transport needs a timetable; never synthesize a transit journey.
    const speed = { driving: 28, taxi: 28, walking: 4, bicycling: 12 }[mode];
    if (!speed) return null;
    const km = distance(from, to) * 1.4;
    return { minutes: Math.max(5, Math.ceil((km / speed * 60 + (mode === 'driving' || mode === 'taxi' ? 10 : 0)) / 5) * 5), distanceKm: Math.round(km * 10) / 10, mode, kind: 'estimate', note: '直線距離からの計算目安・実経路未取得' };
  }
  function buildProposal(input, suggestions = []) {
    const snapshot = copy(input);
    snapshot.dayRoutes ||= [];
    const allDates = dates(snapshot.trip);
    if (!allDates.length) throw new Error('旅行期間を確認してください。');
    const places = (snapshot.wishPlaces || []).map(migratePlace);
    const prefs = { pace: 'standard', optimize: 'balanced', scope: 'all', ...snapshot.preferences };
    const targetDays = allDates.map((_, day) => day).filter(day => prefs.scope === 'all' || day === Number(prefs.scope));
    const scheduled = snapshot.schedule || [];
    const lockedIds = new Set(scheduled.filter(item => item.locked).map(item => item.id));
    const candidates = places.filter(place => !lockedIds.has(place.id) && !place.plannerExcluded && !scheduled.some(item => item.id === place.id && !targetDays.includes(item.day)));
    snapshot.preferences = prefs;
    const movableIds = new Set(places.filter(place => !lockedIds.has(place.id)).map(place => place.id));
    const retained = scheduled.filter(item => !targetDays.includes(item.day) || !movableIds.has(item.id) || item.locked);
    const excluded = [];
    const warnings = ['未入力の営業時間・定休日・料金は未確認です。天候・予算・運行状況は今回の自動判定に含めません。', '移動の目安は到着を保証しません。実経路と営業時間を確認してから採用してください。'];
    const buffers = { relaxed: 30, standard: 15, packed: 5 };
    const buffer = buffers[prefs.pace] ?? 15;
    const maxVisits = { relaxed: 3, standard: 5, packed: 8 }[prefs.pace] || 5;
    const dayPlans = allDates.map((date, day) => {
      const lodging = lodgingAt(snapshot.trip, date);
      const previousLodging = day > 0 ? lodgingAt(snapshot.trip, allDates[day - 1]) : null;
      const anchors = retained.filter(item => item.day === day && item.purpose !== '宿泊').map(item => ({ ...item, start: minutes(item.time), end: minutes(item.time) === null ? null : minutes(item.time) + duration(item), retained: true }));
      if (lodging) {
        const id = `lodging-${date}`;
        const existing = retained.find(item => item.id === id);
        const start = minutes(lodging.arrivalTime) ?? 19 * 60;
        anchors.push({ ...existing, id, day, title: `${lodging.name}へ到着・宿泊`, location: lodging.name, address: lodging.address || '', coordinates: lodging.coordinates, purpose: '宿泊', time: clock(start), locked: Boolean(existing?.locked), preserveTime: true, lodgingLatestTime: lodging.latestArrivalTime || '', start, end: start + duration(existing || {}), retained: true });
      }
      anchors.sort((a, b) => (a.start ?? 1440) - (b.start ?? 1440));
      let problem = anchors.some(item => item.start === null || item.end > 1440) ? '既存予定の時刻が未定、または日付をまたいでいます' : '';
      for (let i = 1; i < anchors.length; i++) if (anchors[i - 1].end > anchors[i].start) problem = '既存の予定時刻が重複しています';
      const hotel = anchors.find(item => item.purpose === '宿泊');
      if (hotel && ((minutes(lodging.latestArrivalTime) !== null && hotel.start > minutes(lodging.latestArrivalTime)) || (minutes(lodging.checkInTime) !== null && hotel.start < minutes(lodging.checkInTime)) || anchors.at(-1) !== hotel)) problem = '宿泊の時刻条件と既存予定が両立しません';
      const origin = previousLodging ? { id: `lodging-${allDates[day - 1]}`, ...previousLodging, title: previousLodging.name } : null;
      return { day, date, origin, entries: anchors, visits: 0, problem };
    });
    const rank = new Map(suggestions.map((item, index) => [item.id, { ...item, rank: index }]));
    candidates.sort((a, b) => Number(Boolean(b.mustInclude)) - Number(Boolean(a.mustInclude)) || priority(b.priority) - priority(a.priority) || Number(visitDuration(b).fullDay)-Number(visitDuration(a).fullDay) || (rank.get(a.id)?.rank ?? 999) - (rank.get(b.id)?.rank ?? 999));
    for (const place of candidates) {
      const rejected = new Set();
      const options = [];
      if (!pointFor(snapshot, place)) { excluded.push({ id: place.id, name: place.name, reason: '位置情報が未取得です。住所を登録・保存して位置を確認してください。' }); continue; }
      const stayInfo=visitDuration(place);
      const stay=stayInfo.minutes;
      for (const day of targetDays) {
        const plan = dayPlans[day];
        if (place.visitRule === 'fixed' && place.conditionDate !== plan.date || place.visitRule === 'exclude' && place.conditionDate === plan.date) { rejected.add('訪問日の条件'); continue; }
        if (place.visitRule !== 'auto' && !place.conditionDate) { rejected.add('訪問条件の日付が未設定'); continue; }
        const weekday = new Date(`${plan.date}T00:00:00Z`).getUTCDay();
        if ((place.closedWeekdays || []).map(Number).includes(weekday)) { rejected.add('定休日'); continue; }
        if (plan.problem) { rejected.add(plan.problem); continue; }
        if (plan.visits >= maxVisits) { rejected.add('ペースに応じた一日の件数上限'); continue; }
        const open = minutes(place.openingTime) ?? 9 * 60;
        const close = minutes(place.closingTime) ?? 20 * 60;
        const lastEntry = minutes(place.lastEntryTime) ?? close;
        if (close <= open) { rejected.add('営業時間（日付をまたぐ営業時間は未対応）'); continue; }
        const list = plan.entries;
        for (let gap = 0; gap <= list.length; gap++) {
          const previous = list[gap - 1];
          const next = list[gap];
          if (previous?.purpose === '宿泊') continue;
          const leg = travel(snapshot, previous || plan.origin, place, day);
          const outgoing = next ? travel(snapshot, place, next, day) : { minutes: 0 };
          if (!leg || !outgoing) { rejected.add('移動時間・手段または宿泊先の位置が未確認'); continue; }
          let start = Math.max(open, (previous?.end ?? 9 * 60) + leg.minutes + (previous ? buffer : 0));
          // Reserve lunch and an afternoon pause without inventing a restaurant.
          const pauses = [[12 * 60, 12 * 60 + 45], [15 * 60, 15 * 60 + 15]];
          for (const [from, until] of (stay>=240?[]:pauses)) if (start < until && start + stay > from) start = until;
          const end = start + stay;
          if (start > lastEntry || end > close || end > 20 * 60 || next && end + buffer + outgoing.minutes > next.start) { rejected.add('営業時間・最終入場・固定予定・宿泊到着までの時間不足'); continue; }
          const aiDay = rank.get(place.id)?.day;
          const preference = place.visitRule === 'prefer' && place.conditionDate !== plan.date ? 100000 : 0;
          const nearby = leg.distanceKm ?? 0;
          const fare = leg.mode === 'taxi' ? nearby * 300 + 600 : leg.mode === 'walking' || leg.mode === 'bicycling' ? 0 : nearby * 20;
          const savedLeg=previous&&next?travel(snapshot,previous,next,day):null;
          const addedMinutes=leg.minutes+(outgoing.minutes||0)-(savedLeg?.minutes||0);
          const optimizeCost = prefs.optimize === 'cost' ? fare / 10+addedMinutes : prefs.optimize === 'time' ? addedMinutes * 3 : addedMinutes*2 + fare / 100;
          options.push({ plan, gap, start, end, leg, score: preference + plan.visits * 10 + optimizeCost + (aiDay === day ? -20 : 0) + day * 45 });
        }
      }
      options.sort((a, b) => a.score - b.score || a.start - b.start);
      const chosen = options[0];
      if (!chosen) { excluded.push({ id: place.id, name: place.name, reason: (stayInfo.estimated?`滞在の目安${stay}分（${stayInfo.reason}）を確保できません。`:'') + ([...rejected].join('／') || '旅行期間に空きがありません') }); continue; }
      const { plan, gap, start, end } = chosen;
      const old = scheduled.find(item => item.id === place.id);
      plan.entries.splice(gap, 0, { ...old, id: place.id, day: plan.day, time: clock(start), title: place.name, location: place.name, address: place.address || '', lat: place.lat, lng: place.lng, ...(place.googlePosition?{googlePosition:true,googlePlaceId:place.googlePlaceId}:{}), duration: `${stay}分`, stayMinutes: stay, purpose: '観光', preserveTime: true, locked: Boolean(old?.locked), start, end, plannerGenerated: true, planningFullDay:stayInfo.fullDay, planningDurationEstimate:stayInfo.estimated, planningDurationReason:stayInfo.reason, reason: `優先度 ${priority(place.priority)}/5、${place.visitRule === 'fixed' ? '指定日を維持、' : ''}滞在${stay}分と移動・余裕時間を確保して${plan.date}のこの順番へ配置`, assumptions: [!place.openingTime || !place.closingTime ? '営業時間未確認' : '', stayInfo.estimated ? `滞在の目安${stay}分：${stayInfo.reason}` : '', stay>=240?'食事・休憩は施設内で取る想定で滞在時間に含めています（目安）':'', place.feeJPY === null ? '料金未確認' : ''].filter(Boolean) });
      plan.visits++;
    }
    const output = retained.filter(item => !targetDays.includes(item.day));
    const errors = [];
    for (const day of targetDays) {
      const plan = dayPlans[day];
      if (plan.problem) errors.push(`${plan.date}: ${plan.problem}`);
      let previous = plan.origin;
      let previousEnd = 9 * 60;
      for (const entry of plan.entries) {
        const leg = travel(snapshot, previous, entry, day);
        entry.leg = leg;
        entry.departureTime = clock(Math.max(0, leg ? entry.start - leg.minutes : previousEnd));
        if (previous && (!leg || previousEnd + leg.minutes > entry.start)) errors.push(`${plan.date}: ${entry.title}までの移動時間を確認できないか、時刻が衝突しています`);
        output.push(entry);
        previous = entry;
        previousEnd = entry.end;
      }
    }
    places.filter(place => place.plannerExcluded).forEach(place => excluded.push({ id: place.id, name: place.name, reason: '作成対象から外す指定' }));
    if (excluded.some(item => places.find(place => place.id === item.id)?.mustInclude)) errors.push('「必ず入れる」場所が入りませんでした。条件を調整してください。');
    const ordered = output.sort((a, b) => a.day - b.day || (minutes(a.time) ?? 1440) - (minutes(b.time) ?? 1440));
    return { schedule: ordered, days: dayPlans.filter(plan => targetDays.includes(plan.day)), excluded, warnings, errors: [...new Set(errors)], targetDays, generatedCount: ordered.filter(item => targetDays.includes(item.day) && item.plannerGenerated).length };
  }
  function compareCurrent(snapshot,proposal){
    const datesList=dates(snapshot.trip),target=proposal.targetDays;
    const current=(snapshot.schedule||[]).filter(p=>target.includes(p.day));
    const candidates=(snapshot.wishPlaces||[]).filter(p=>!p.plannerExcluded&&!(snapshot.schedule||[]).some(i=>i.id===p.id&&!target.includes(i.day)));
    const missing=[];let feasible=true,currentTravel=0,proposedTravel=0;
    if(!candidates.length||candidates.some(p=>!current.some(i=>i.id===p.id)))return {keepCurrent:false,note:'未追加の場所を含め、訪問日と順番を提案しています。'};
    for(const day of target){
      const entries=current.filter(p=>p.day===day);let previous=null,previousEnd=0;
      const prior=day>0?lodgingAt(snapshot.trip,datesList[day-1]):null;
      if(prior){previous={coordinates:prior.coordinates};previousEnd=540;}
      for(const item of entries){
        const place=candidates.find(p=>p.id===item.id),start=minutes(item.time);
        const stay=place?visitDuration(place).minutes:duration(item);
        if(place&&duration(item)<stay)feasible=false;
        if(start===null){feasible=false;break;}
        if(!pointFor(snapshot,place||item)){missing.push('位置情報');feasible=false;}
        if(place){
          if(minutes(place.openingTime)===null||minutes(place.closingTime)===null)missing.push('営業時間');
          if(!place.informationSources?.closedWeekdays&&!(place.closedWeekdays||[]).length)missing.push('定休日');
          if(visitDuration(place).estimated)missing.push('滞在時間');
          if(start<(minutes(place.openingTime)??0)||start+stay>(minutes(place.closingTime)??1440)||start>(minutes(place.lastEntryTime)??1440)||(place.closedWeekdays||[]).includes(new Date(datesList[day]+'T00:00:00Z').getUTCDay()))feasible=false;
          if(place.visitRule==='fixed'&&place.conditionDate!==datesList[day]||place.visitRule==='exclude'&&place.conditionDate===datesList[day])feasible=false;
        }
        if(previous){const leg=travel(snapshot,previous,place||item,day);if(!leg){feasible=false;missing.push('移動時間');}else{currentTravel+=leg.minutes;if(leg.kind!=='route')missing.push('実移動時間');if(previousEnd+leg.minutes+({relaxed:30,standard:15,packed:5}[snapshot.preferences?.pace]??15)>start)feasible=false;}}
        const lodging=lodgingAt(snapshot.trip,datesList[day]);
        if(item.purpose==='宿泊'&&lodging&&((minutes(lodging.latestArrivalTime)!==null&&start>minutes(lodging.latestArrivalTime))||(minutes(lodging.checkInTime)!==null&&start<minutes(lodging.checkInTime))))feasible=false;
        previous=place||item;previousEnd=start+stay;
      }
      if(lodgingAt(snapshot.trip,datesList[day])&&!entries.some(p=>p.purpose==='宿泊'))feasible=false;
    }
    proposedTravel=proposal.days.reduce((n,d)=>n+d.entries.reduce((sum,p)=>sum+(p.leg?.minutes||0),0),0);
    const comparable=!proposal.errors.length&&!proposal.excluded.length&&candidates.every(p=>proposal.schedule.some(i=>i.id===p.id));
    const saving=comparable?Math.max(0,Math.round(currentTravel-proposedTravel)):0;
    const complete=missing.length===0;
    const keepCurrent=feasible&&complete&&!proposal.errors.length&&!proposal.excluded.length&&saving<15;
    return {keepCurrent,saving,note:keepCurrent?'現在の予定で無理なく回れます。大きな移動改善が見込めないため、変更は不要です。':feasible&&missing.length?`現在の予定の判断には${[...new Set(missing)].join('・')}の確認が必要です。移動短縮の目安は${saving}分です。`:saving>=15?`現在の予定より移動を約${saving}分短縮できる目安です。`:'訪問日・順番・滞在時間を見直した案です。最適な旅程を保証するものではありません。'};
  }
  return { minutes, clock, duration, visitDuration, compareCurrent, priority, migratePlace, dates, lodgingAt, travel, buildProposal };
});
