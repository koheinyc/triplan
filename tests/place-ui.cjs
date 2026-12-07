const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const PlaceActions=require('../place-actions.js');
const source=fs.readFileSync('app.js','utf8');
function extract(name){const start=source.indexOf(`function ${name}(`);assert.ok(start>=0);let pos=source.indexOf('{',start)+1,depth=1;while(depth&&pos<source.length){if(source[pos]==='{')depth++;if(source[pos]==='}')depth--;pos++;}return source.slice(start,pos);}
function setup(){
 const nodes=new Map();const ctx=vm.createContext({console,structuredClone,Date,JSON,Map,Set,Math,Number,String,Object,PlaceActions,document:{querySelector(selector){if(!nodes.has(selector))nodes.set(selector,{classList:{add(){},remove(){},toggle(){}}});return nodes.get(selector);},getElementById(id){return this.querySelector('#'+id);},querySelectorAll(){return [];}}});
 vm.runInContext(`const clone=structuredClone;let activeTripId='test',activeDay=0,reorderingSchedule=false,failStorage=false,lastPlaceAddition=null;let notice='',commits=0;let trip={startDate:'2027-01-01',endDate:'2027-01-02'};let schedule=[{id:'locked',title:'予約',day:0,time:'10:00',locked:true}];let wishPlaces=[{id:'a',name:'A',visitRule:'auto',lat:26,lng:127},{id:'b',name:'B',visitRule:'auto',lat:26,lng:127}];let dayRoutes=[{mode:'walking',points:[{id:'locked',lat:26,lng:127}]},{mode:'walking',points:[]}];function departureForDay(){return null;}function commitPlannerState(){if(failStorage)throw new Error('full');commits++;}function renderPlaces(){}function renderTimeline(){}function renderMap(){dayRoutes[activeDay].legMetrics={fetched:true};}function showPlaceAddNotice(message){notice=message;}function syncLodgingSchedules(){}${['tripDates','isoDate','displayDate','updateMapOrder','manualPlaceState','addWishPlace','undoPlaceAddition','renderDayControls','selectDay'].map(extract).join('\n')}`,ctx);
 return {ctx,nodes};
}
test('addition commits once, undo restores data, metric fetches do not invalidate undo',()=>{
 const {ctx}=setup();const before=vm.runInContext('JSON.stringify(manualPlaceState())',ctx);
 vm.runInContext('addWishPlace(0,0)',ctx);assert.equal(vm.runInContext('commits',ctx),1);assert.equal(vm.runInContext('schedule.length',ctx),2);
 vm.runInContext('undoPlaceAddition()',ctx);assert.equal(vm.runInContext('commits',ctx),2);assert.equal(vm.runInContext('schedule.length',ctx),1);
 // The rendering stub only adds transient fetched metrics; compare structural fields.
 assert.equal(vm.runInContext('PlaceActions.fingerprint(manualPlaceState())',ctx),PlaceActions.fingerprint(JSON.parse(before)));
});
test('later edits block undo and do not lose edited data',()=>{
 const {ctx}=setup();vm.runInContext("addWishPlace(0,0);schedule[0].title='編集済み';undoPlaceAddition()",ctx);
 assert.equal(vm.runInContext('schedule.length',ctx),2);assert.equal(vm.runInContext('schedule[0].title',ctx),'編集済み');assert.match(vm.runInContext('notice',ctx),/編集/);
});
test('failed persistence rolls back addition; duplicate add has no commit',()=>{
 const {ctx}=setup();vm.runInContext('failStorage=true;addWishPlace(0,0)',ctx);assert.equal(vm.runInContext('schedule.length',ctx),1);assert.equal(vm.runInContext('commits',ctx),0);
 vm.runInContext('failStorage=false;addWishPlace(0,0);addWishPlace(0,1)',ctx);assert.equal(vm.runInContext('commits',ctx),1);assert.equal(vm.runInContext('schedule.length',ctx),2);
});
test('changing display day synchronizes both selects and boundaries without saving',()=>{
 const {ctx,nodes}=setup();vm.runInContext('selectDay(1)',ctx);assert.match(nodes.get('#itineraryDayLabel').textContent,/1月2日/);assert.equal(nodes.get('#placesTargetDay').value,'1');assert.equal(nodes.get('#nextItineraryDay').disabled,true);assert.equal(nodes.get('#previousItineraryDay').disabled,false);assert.equal(vm.runInContext('commits',ctx),0);
 vm.runInContext('selectDay(0)',ctx);assert.equal(nodes.get('#previousItineraryDay').disabled,true);assert.equal(nodes.get('#placesTargetDay').value,'0');
});
test('road geometry cannot skip an intermediate stop with missing coordinates',()=>{
 const {ctx}=setup();vm.runInContext(`${extract('isScheduledMapSegment')} schedule=[{id:'a',day:0},{id:'unknown',day:0},{id:'b',day:0}]`,ctx);
 assert.equal(vm.runInContext("isScheduledMapSegment(0,{id:'a'},{id:'b'})",ctx),false);
 assert.equal(vm.runInContext("isScheduledMapSegment(0,{id:'departure-2027-01-01'},{id:'a'})",ctx),true);
});
