const {test}=require('node:test'),assert=require('node:assert/strict'),P=require('../planner-core.js');
const place=(id,name,extra={})=>({id,name,priority:3,duration:'未定',lat:35.6,lng:140.1,...extra});
const fixture=(places,days=3)=>({trip:{startDate:'2027-01-04',endDate:`2027-01-0${3+days}`,lodgings:{}},schedule:[],dayRoutes:Array.from({length:days},()=>({mode:'walking',points:[]})),wishPlaces:places,preferences:{scope:'all',pace:'standard',mode:'walking'}});
test('large attractions and small viewpoints receive different transparent planning estimates',()=>{
 assert.equal(P.visitDuration(place('a','東京ディズニーランド')).minutes,480);
 assert.equal(P.visitDuration(place('b','鴨川シーワールド',{category:'水族館'})).minutes,420);
 assert.equal(P.visitDuration(place('c','千葉ポートタワー')).minutes,60);
 assert.equal(P.visitDuration(place('d','その他の水族館')).minutes,240);
 assert.equal(P.visitDuration(place('e','東京ディズニーランドホテル')).fullDay,false);
});
test('explicit user durations win, while automatic short-course estimates cannot shrink a full-day attraction',()=>{
 assert.equal(P.visitDuration(place('a','東京ディズニーランド',{duration:'90分'})).minutes,90);
 assert.equal(P.visitDuration(place('a','東京ディズニーランド',{duration:'90分',stayMinutes:60})).minutes,90);
 assert.equal(P.visitDuration(place('a','東京ディズニーランド',{duration:'60分',informationSources:{duration:{value:'60分',kind:'estimate'}}})).minutes,480);
 assert.equal(P.visitDuration(place('a','東京ディズニーランド',{duration:'90分',informationSources:{duration:{value:'60分',kind:'estimate'}}})).minutes,90);
 assert.equal(P.visitDuration(place('a','東京ディズニーランド',{duration:'未定',stayMinutes:60})).minutes,480);
});
test('full-day places are scheduled on separate days without external lunch shifting them beyond closing',()=>{
 const s=fixture([place('tower','千葉ポートタワー'),place('disney','東京ディズニーランド',{openingTime:'09:00',closingTime:'21:00'}),place('sea','鴨川シーワールド',{openingTime:'09:00',closingTime:'16:00'})]);const before=JSON.stringify(s);const result=P.buildProposal(s);
 assert.equal(JSON.stringify(s),before);assert.equal(result.generatedCount,3);assert.equal(result.errors.length,0);
 const disney=result.schedule.find(p=>p.id==='disney'),sea=result.schedule.find(p=>p.id==='sea');assert.equal(disney.end-disney.start,480);assert.equal(sea.end-sea.start,420);assert.notEqual(disney.day,sea.day);
 for(const p of [disney,sea]){assert.ok(result.schedule.filter(x=>x.day===p.day&&x.plannerGenerated).length>=1);assert.equal(p.planningDurationEstimate,true);assert.match(p.assumptions.join(' '),/目安/);}
});
test('time-limited or fixed days never silently shorten a full-day estimate or move the reservation',()=>{
 const s=fixture([place('disney','東京ディズニーランド',{openingTime:'09:00',closingTime:'16:00'})],1);const result=P.buildProposal(s);assert.equal(result.generatedCount,0);assert.match(result.excluded[0].reason,/480分/);
 s.wishPlaces[0].closingTime='21:00';s.schedule=[{id:'booking',title:'予約',day:0,time:'12:00',duration:'60分',locked:true,lat:35.6,lng:140.1}];const r=P.buildProposal(s);assert.equal(r.generatedCount,0);assert.equal(r.schedule[0].time,'12:00');assert.equal(r.schedule[0].locked,true);
});
test('overnight hotel deadline is respected with the larger stay estimate',()=>{
 const s=fixture([place('disney','東京ディズニーランド')],1);s.trip.lodgings={'2027-01-04':{name:'ホテル',arrivalTime:'16:00',latestArrivalTime:'16:00',coordinates:{lat:35.6,lng:140.1}}};const result=P.buildProposal(s);assert.equal(result.generatedCount,0);assert.match(result.excluded[0].reason,/時間不足/);
});
