const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
function block(marker){const start=source.indexOf(marker);assert.ok(start>=0);let pos=source.indexOf('{',start)+1,depth=1;while(depth&&pos<source.length){if(source[pos]==='{')depth++;if(source[pos]==='}')depth--;pos++;}return source.slice(start,pos);}
function setup(fail=false){
 const nodes=new Map();const saved=new Map();const context=vm.createContext({GooglePositions:require('../google-position-cache.js'),googlePositionCache:{get:()=>null},console,structuredClone,Date,JSON,Map,Set,Number,String,Math,document:{querySelector(id){if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);}},localStorage:{setItem(k,v){if(fail)throw new Error('full');saved.set(k,v);}},window:{confirm:()=>true}});
 vm.runInContext(`const clone=structuredClone;let activeTripId='one',trip={startDate:'2027-01-04',endDate:'2027-01-04',plannerPreferences:{mode:'walking'}},schedule=[{id:'fixed',day:0,time:'12:00',title:'Booking',locked:true}],wishPlaces=[{id:'new',name:'Place',lat:26,lng:127}],dayRoutes=[{mode:'walking',points:[]}],placeLibrary=[],tripRecords=[{id:'one'}],plannerUndo=null,aiProposalTripId='one';let aiProposal={errors:[],generatedCount:1,targetDays:[0],schedule:[{id:'new',day:0,time:'10:00',title:'Place',start:600,end:660,preserveTime:true},{id:'fixed',day:0,time:'12:00',locked:true,retained:true}]};function updateMapOrder(){}function closeAIPlan(){}function refreshWholeTripView(){}function showSaved(){}function segmentKey(a,b){return a.id+'::'+b.id;} ${['planningSnapshot','planningFingerprint','currentTripSnapshot','commitPlannerState','tripDates','isoDate'].map(name=>block('function '+name+'(')).join('\n')}let aiProposalSnapshot=planningFingerprint();${block("document.querySelector('#adoptAIPlan').onclick = () =>")};${block("document.querySelector('#undoAIPlan').onclick = () =>")};`,context);
 return {context,nodes,saved};
}
test('approval is the only commit point and undo restores original snapshot',()=>{
 const {context,nodes,saved}=setup();const before=vm.runInContext('planningFingerprint()',context);
 assert.equal(saved.size,0);assert.equal(vm.runInContext('schedule.length',context),1);
 nodes.get('#adoptAIPlan').onclick();
 assert.equal(vm.runInContext('schedule.length',context),2);assert.equal(vm.runInContext("schedule.find(i=>i.id==='fixed').time",context),'12:00');
 assert.ok(saved.has('tripflow-trips'));assert.equal(vm.runInContext('plannerUndo.schedule.length',context),1);
 nodes.get('#undoAIPlan').onclick();
 assert.equal(vm.runInContext('planningFingerprint()',context),before);assert.equal(vm.runInContext('plannerUndo',context),null);
});
test('stale proposal is blocked and failed storage leaves original authoritative state',()=>{
 let state=setup();vm.runInContext("trip.name='changed'",state.context);state.nodes.get('#adoptAIPlan').onclick();assert.equal(state.saved.size,0);assert.equal(vm.runInContext('schedule.length',state.context),1);
 state=setup(true);state.nodes.get('#adoptAIPlan').onclick();assert.equal(state.saved.size,0);assert.equal(vm.runInContext('schedule.length',state.context),1);assert.equal(vm.runInContext('plannerUndo',state.context),null);
});
