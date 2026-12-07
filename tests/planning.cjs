const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('app.js','utf8');
function extract(name) {
 const start=source.indexOf(`function ${name}(`); let open=source.indexOf('{',start), depth=1, pos=open+1;
 // Function declarations selected below have balanced braces, including templates.
 while(depth && pos<source.length){if(source[pos]==='{')depth++;if(source[pos]==='}')depth--;pos++;}
 return source.slice(start,pos);
}
const ctx=vm.createContext({console, Date, Set, Map, Number, String, Math, Object});
vm.runInContext(`let activeDay=0; let trip={startDate:'2026-12-03',endDate:'2026-12-05',lodgings:{'2026-12-03':{name:'A',arrivalTime:'19:00',latestArrivalTime:'21:00',coordinates:{lat:26,lng:127}},'2026-12-05':{name:'B',arrivalTime:'18:00'}}};let schedule=[];let dayRoutes=[0,1,2].map(()=>({points:[]}));${['tripDates','isoDate','lodgingDateKey','currentOrPreviousLodging','departureForDay','updateMapOrder','syncLodgingSchedules','routePointKey','segmentKey','effectiveSegmentMode'].map(extract).join('\n')}`,ctx);
assert.equal(vm.runInContext('currentOrPreviousLodging(1).lodging.name',ctx),'A');
vm.runInContext('syncLodgingSchedules();syncLodgingSchedules()',ctx);
assert.equal(vm.runInContext('schedule.length',ctx),3);
assert.equal(vm.runInContext('schedule.find(i=>i.day===1).location',ctx),'A');
assert.equal(vm.runInContext('schedule.find(i=>i.day===1).locked',ctx),false);
assert.equal(vm.runInContext('schedule.find(i=>i.day===2).location',ctx),'B');
vm.runInContext("trip.lodgings['2026-12-04']={disabled:true};syncLodgingSchedules()",ctx);
assert.equal(vm.runInContext('schedule.length',ctx),2);
assert.equal(vm.runInContext("effectiveSegmentMode({mode:'driving',segmentModes:{'a::b':'review'}},{id:'a'},{id:'b'})",ctx),'');
vm.runInContext(`function save(){} function renderTimeline(){} function renderMap(){} function showSaved(){} ${extract('moveSchedule')} schedule=[{id:'a',day:0},{id:'b',day:0},{id:'c',day:0}];dayRoutes[0]={mode:'driving',points:[],segmentModes:{'a::b':'taxi','b::c':'walking'}}; moveSchedule(1,2)`,ctx);
assert.equal(vm.runInContext("dayRoutes[0].segmentModes['a::c']",ctx),'review');
assert.equal(vm.runInContext("dayRoutes[0].segmentModes['c::b']",ctx),'review');
assert.equal(vm.runInContext("dayRoutes[0].segmentModes['a::b']",ctx),undefined);
console.log('PASS: lodging inheritance, override, removal, idempotence; reordered segment reset');
vm.runInContext(`let replanOriginIndex=0, selectedReplanDelay=60, pendingReplanChanges=[], wishPlaces=[]; const elements={}; const document={querySelector(selector){if(selector.includes('scope'))return {value:'remaining'};return elements[selector] ||= {classList:{add(){},remove(){}}};}}; ${['minutesFromTime','timeFromMinutes','durationMinutes','stayTimeMinutes','displayDate','buildReplanProposal'].map(extract).join('\n')} trip.lodgings={'2026-12-03':{name:'A',latestArrivalTime:'21:00'}};schedule=[{id:'a',day:0,time:'20:00',duration:'60分',title:'visit'},{id:'hotel',day:0,time:'21:00',locked:true,purpose:'宿泊',duration:'60分'}];dayRoutes[0]={points:[],legMetrics:{'a::hotel':{durationSeconds:0}}};buildReplanProposal()`,ctx);
assert.equal(vm.runInContext('pendingReplanChanges.length',ctx),0);
vm.runInContext("schedule[0].time='17:00';schedule[1].time='20:00';buildReplanProposal()",ctx);
assert.equal(vm.runInContext('pendingReplanChanges.length',ctx),1);
vm.runInContext('dayRoutes[0].legMetrics={};buildReplanProposal()',ctx);
assert.equal(vm.runInContext('pendingReplanChanges.length',ctx),0);
console.log('PASS: late lodging proposal blocked; valid proposal allowed; unknown travel blocked');
