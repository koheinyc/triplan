const {test} = require('node:test');
const assert = require('node:assert/strict');
const A = require('../place-actions.js');
const fixture = () => ({
 dateKeys:['2027-01-01','2027-01-02'],
 schedule:[{id:'fixed',day:0,time:'10:00',title:'予約',locked:true},{id:'lodging-2027-01-01',day:0,time:'19:00',title:'Hotel',purpose:'宿泊',locked:true}],
 wishPlaces:[{id:'one',name:'同名の候補',priority:5,duration:'30分',lat:26,lng:127,visitRule:'auto',visitDate:''},{id:'two',name:'同名の候補',priority:3,duration:'60分',lat:26.1,lng:127.1,visitRule:'auto',visitDate:''}],
 dayRoutes:[{mode:'driving',points:[{id:'fixed',lat:26,lng:127},{id:'lodging-2027-01-01',lat:26.1,lng:127.1}],segmentModes:{'fixed::lodging-2027-01-01':'taxi'}},{mode:'walking',points:[]}]
});
test('add in clicked order before hotel without changing fixed values or input',()=>{
 const state=fixture(), original=JSON.stringify(state);
 const first=A.add(state,'one',0);assert.ok(first.ok);assert.equal(JSON.stringify(state),original);
 const second=A.add(first.next,'two',0);assert.ok(second.ok);
 assert.deepEqual(second.next.schedule.map(item=>item.id),['fixed','one','two','lodging-2027-01-01']);
 assert.deepEqual(second.next.schedule[0],state.schedule[0]);assert.deepEqual(second.next.schedule.at(-1),state.schedule.at(-1));
 assert.equal(second.next.wishPlaces[0].visitDate,'2027-01-01');
});
test('duplicate ID blocked within or across days, same names with distinct IDs allowed',()=>{
 const first=A.add(fixture(),'one',0);
 assert.equal(A.add(first.next,'one',0).ok,false);
 const other=A.add(first.next,'one',1);assert.equal(other.ok,false);assert.match(other.reason,/追加済み/);
 assert.equal(A.add(first.next,'two',0).ok,true);
});
test('date exclusions and fixed dates cannot silently change',()=>{
 const state=fixture();state.wishPlaces[0].visitRule='fixed';state.wishPlaces[0].conditionDate='2027-01-02';
 assert.match(A.add(state,'one',0).reason,/日付固定/);assert.ok(A.add(state,'one',1).ok);
 state.wishPlaces[0].visitRule='exclude';assert.equal(A.add(state,'one',1).ok,false);assert.ok(A.add(state,'one',0).ok);
 assert.equal(state.wishPlaces[0].conditionDate,'2027-01-02');
});
test('only newly created intervals reset, stale overrides and road metrics cleared',()=>{
 const state=fixture();state.dayRoutes[0].legMetrics={old:{}};state.dayRoutes[0].roadSegmentCache={old:{}};
 const result=A.add(state,'one',0).next.dayRoutes[0];
 assert.deepEqual(result.segmentModes,{'fixed::one':'review','one::lodging-2027-01-01':'review'});assert.deepEqual(result.legMetrics,{});assert.deepEqual(result.roadSegmentCache,{});
 const route={segmentModes:{'a::b':'taxi','b::c':'walking'}};A.resetNewSegments(route,[{id:'a'},{id:'b'},{id:'c'}],[{id:'a'},{id:'b'},{id:'c'},{id:'d'}]);assert.equal(route.segmentModes['a::b'],'taxi');assert.equal(route.segmentModes['c::d'],'review');
});
test('next-day departure interval is also reset to review',()=>{
 const state=fixture();state.dayRoutes[1].points=[{id:'departure-2027-01-02',lat:26,lng:127}];
 assert.equal(A.add(state,'one',1).next.dayRoutes[1].segmentModes['departure-2027-01-02::one'],'review');
});
test('invalid input does not mutate state or merge unrelated same-name coordinates',()=>{
 const state=fixture();state.dayRoutes[0].points.push({id:'unrelated',name:'同名の候補',lat:30,lng:140});
 const original=JSON.stringify(state);assert.equal(A.add(state,'missing',0).ok,false);assert.equal(A.add(state,'one',5).ok,false);assert.equal(JSON.stringify(state),original);
 const result=A.add(state,'one',0);assert.equal(result.next.dayRoutes[0].points.find(point=>point.id==='unrelated').lat,30);assert.equal(result.next.dayRoutes[0].points.find(point=>point.id==='one').lat,26);
});
test('undo fingerprint ignores fetched metrics but detects later user edits',()=>{
 const state=fixture(), original=A.fingerprint(state);state.dayRoutes[0].legMetrics={route:{durationSeconds:30}};state.dayRoutes[0].roadSegmentCache={route:{}};assert.equal(A.fingerprint(state),original);
 state.schedule[0].title='changed';assert.notEqual(A.fingerprint(state),original);
});
