const {test} = require('node:test');
const assert = require('node:assert/strict');
const P = require('../planner-core.js');
const fixture = () => ({
 trip: {startDate:'2027-01-04',endDate:'2027-01-05',lodgings:{'2027-01-04':{name:'Hotel',coordinates:{lat:26.2,lng:127.7},arrivalTime:'19:00',latestArrivalTime:'20:00',checkInTime:'15:00'}}},
 schedule: [], dayRoutes:[{mode:'walking',points:[]},{mode:'walking',points:[]}],
 wishPlaces:[{id:'high',name:'High',priority:5,duration:'60分',lat:26.201,lng:127.701,openingTime:'10:00',closingTime:'18:00'}],
 preferences:{scope:'all',pace:'standard',optimize:'balanced',mode:'walking'}
});
test('migration preserves old dates and unknown fields without mutating input',()=>{
 const old={id:'x',visitDate:'2027-01-04',priority:5,custom:123};
 const migrated=P.migratePlace(old);
 assert.equal(migrated.visitRule,'fixed');assert.equal(migrated.conditionDate,old.visitDate);assert.equal(migrated.custom,123);assert.equal(old.visitRule,undefined);
 assert.equal(P.migratePlace({id:'new',visitDate:''}).visitRule,'auto');
 assert.deepEqual(P.migratePlace(migrated),migrated);
});
test('proposal respects hours, dates, hotel deadlines and is pure',()=>{
 const input=fixture(); const before=JSON.stringify(input);
 const result=P.buildProposal(input,[{id:'high',day:1}]);
 assert.equal(JSON.stringify(input),before);
 assert.equal(result.generatedCount,1);assert.equal(result.errors.length,0);
 const entry=result.schedule.find(item=>item.id==='high');
 assert.ok(entry.start>=600 && entry.end<=1080);
 result.days.forEach(day=>{assert.equal(day.entries.at(-1).purpose,'宿泊'); assert.ok(day.entries.at(-1).start<=1200);});
 assert.equal(result.days[1].origin.title,'Hotel');
});
test('fixed date, excluded date and closed weekdays are hard constraints',()=>{
 const input=fixture(); input.wishPlaces[0].visitRule='fixed'; input.wishPlaces[0].conditionDate='2027-01-05';
 assert.equal(P.buildProposal(input).schedule.find(i=>i.id==='high').day,1);
 input.wishPlaces[0].closedWeekdays=[2];
 const result=P.buildProposal(input);assert.equal(result.generatedCount,0);assert.match(result.excluded[0].reason,/定休日/);
 input.wishPlaces[0].visitRule='exclude';input.wishPlaces[0].closedWeekdays=[];
 assert.equal(P.buildProposal(input).schedule.find(i=>i.id==='high').day,0);
});
test('unknown position and transit do not invent travel; required place blocks adoption',()=>{
 const input=fixture(); delete input.wishPlaces[0].lat;
 let result=P.buildProposal(input);assert.equal(result.generatedCount,0);assert.match(result.excluded[0].reason,/位置情報/);
 input.wishPlaces[0].lat=26.201;input.wishPlaces[0].mustInclude=true;
 input.dayRoutes.forEach(route=>route.mode='train');
 result=P.buildProposal(input);assert.equal(result.generatedCount,0);assert.ok(result.errors.length>0);
});
test('locked schedules remain at exact dates, times and durations',()=>{
 const input=fixture();input.schedule=[{id:'fixed',title:'予約',day:0,time:'11:00',duration:'60分',locked:true,lat:26.2,lng:127.7}];
 const result=P.buildProposal(input);const fixed=result.schedule.find(i=>i.id==='fixed');assert.equal(fixed.time,'11:00');assert.equal(fixed.day,0);assert.equal(fixed.duration,'60分');
 for(const entry of result.days[0].entries.filter(i=>i.id==='high'))assert.ok(entry.end<=645 || entry.start>=735);
});
test('lower stars are omitted first when only one place can fit',()=>{
 const input=fixture();input.trip.endDate=input.trip.startDate;input.trip.lodgings['2027-01-04'].arrivalTime='11:30';input.trip.lodgings['2027-01-04'].checkInTime='10:00';
 input.wishPlaces.push({...input.wishPlaces[0],id:'low',priority:1});
 const result=P.buildProposal(input,[{id:'low',day:0},{id:'high',day:0}]);assert.equal(result.generatedCount,1);assert.equal(result.schedule.find(i=>i.plannerGenerated).id,'high');assert.equal(result.excluded[0].id,'low');
});
test('last entry, partial regeneration, exclusions and stays changing are retained',()=>{
 const input=fixture();input.preferences.scope='1';input.schedule=[{id:'day0',title:'そのまま',day:0,time:'09:00',duration:'60分'}];
 input.trip.lodgings['2027-01-05']={name:'Other',coordinates:{lat:26.21,lng:127.71},arrivalTime:'19:00',latestArrivalTime:'20:00'};
 const result=P.buildProposal(input);assert.deepEqual(result.schedule.find(i=>i.id==='day0'),input.schedule[0]);assert.equal(result.days[0].origin.title,'Hotel');assert.match(result.days[0].entries.at(-1).title,/Other/);
 input.wishPlaces[0].lastEntryTime='09:00';assert.equal(P.buildProposal(input).generatedCount,0);
 input.wishPlaces[0].plannerExcluded=true;assert.equal(P.buildProposal(input).generatedCount,0);
});
test('day overflow, conflicting anchors and unresolved stale coordinates block unsafe plans',()=>{
 const input=fixture();input.schedule=[{id:'a',day:0,time:'18:30',duration:'90分',locked:true,lat:26.2,lng:127.7}];
 assert.ok(P.buildProposal(input).errors.length>0);
 input.schedule=[];input.wishPlaces[0].positionUnresolved=true;input.dayRoutes[0].points=[{id:'high',lat:26.201,lng:127.701}];
 assert.equal(P.buildProposal(input).generatedCount,0);
});
