const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const PlaceActions=require('../place-actions.js');
const TripPlanner=require('../planner-core.js');
const source=fs.readFileSync('app.js','utf8');
const start=source.indexOf("document.querySelector('#saveScheduleEdit').onclick = async");
const handler=source.slice(start,source.indexOf("document.querySelector('#backupBtn').onclick",start));
function setup(){
 const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',disabled:false});return nodes.get(id);};
 node('#scheduleTimeInput').value='12:00';node('#scheduleEndInput').value='13:30';
 const ctx=vm.createContext({TripGeo:require('../geo-map.js'),PlaceActions,TripPlanner,structuredClone,Date,JSON,Number,Object,document:{querySelector:node},console});
 vm.runInContext(`const clone=structuredClone;let scheduleEditorSaving=false,scheduleEditorSession=1,activeTripId='t',activeDay=0,editingScheduleIndex=0,fail=false,commits=0,closed=false;let trip={startDate:'2027-01-01',endDate:'2027-01-02'};let wishPlaces=[{id:'a',name:'A',duration:'60分',stayMinutes:60,visitRule:'auto',custom:'keep'}];let schedule=[{id:'a',day:0,time:'12:00',title:'A',location:'A',duration:'60分',locked:true}];let dayRoutes=[{mode:'walking',points:[{id:'a',lat:26,lng:127}]},{mode:'walking',points:[]}];let placeLibrary=[{id:'a',name:'A',favorite:true,visited:true}];let draft={name:'変更',duration:'90分',address:'',priority:4,category:'体験',visitRule:'auto',conditionDate:'',feeJPY:null};function updateLibraryDetails(record,source){const {favorite,visited,lastVisited,...details}=source;Object.assign(record,details);}function readScheduleDraft(){return clone(draft);}function tripDates(){return [new Date('2027-01-01'),new Date('2027-01-02')];}function isoDate(d){return d.toISOString().slice(0,10);}function manualPlaceState(){return clone({trip,schedule,wishPlaces,dayRoutes});}function segmentKey(a,b){return a.id+'>'+b.id;}function updateMapOrder(){}function commitPlannerState(){if(fail)throw Error('full');commits++;}function closeScheduleEdit(){closed=true;}function renderTimeline(){}function renderMap(){}function renderPlaces(){}function renderLibrary(){}function showPlaceAddNotice(){}let geocodeAddress=async()=>null;${handler}`,ctx);
 return {ctx,nodes,save:()=>nodes.get('#saveScheduleEdit').onclick(),read:x=>vm.runInContext(x,ctx)};
}
test('shared detail save preserves fixed state, metadata, coordinates and favorite flags',async()=>{
 const t=setup();vm.runInContext('geocodeAddress=async()=>({lat:26,lng:127})',t.ctx);await t.save();assert.equal(t.read('commits'),1);assert.equal(t.read('schedule[0].locked'),true);assert.equal(t.read('wishPlaces.length'),1);assert.equal(t.read('wishPlaces[0].stayMinutes'),90);assert.equal(t.read('wishPlaces[0].custom'),'keep');assert.equal(t.read('wishPlaces[0].category'),'体験');assert.equal(t.read('placeLibrary[0].favorite'),true);assert.equal(t.read('placeLibrary[0].visited'),true);assert.equal(t.read('dayRoutes[0].points[0].name'),'変更');
});
test('failed save restores every authoritative collection and leaves draft open',async()=>{
 const t=setup();const before=t.read('JSON.stringify({trip,schedule,wishPlaces,dayRoutes,placeLibrary})');vm.runInContext('fail=true',t.ctx);await t.save();assert.equal(t.read('JSON.stringify({trip,schedule,wishPlaces,dayRoutes,placeLibrary})'),before);assert.equal(t.read('closed'),false);assert.match(t.nodes.get('#scheduleEditError').textContent,/保存できません/);
});
test('late geocode after closing or switching trips never changes travel data',async()=>{
 const t=setup();const before=t.read('JSON.stringify({trip,schedule,wishPlaces,dayRoutes,placeLibrary})');vm.runInContext("draft.address='架空の住所';geocodeAddress=async()=>{scheduleEditorSession++;activeTripId='other';return {lat:1,lng:2}}",t.ctx);await t.save();assert.equal(t.read('commits'),0);assert.equal(t.read('JSON.stringify({trip,schedule,wishPlaces,dayRoutes,placeLibrary})'),before);
});
test('invalid end time rejected and manual entry inserts before hotel with one candidate',async()=>{
 const t=setup();t.nodes.get('#scheduleEndInput').value='11:00';await t.save();assert.equal(t.read('commits'),0);t.nodes.get('#scheduleEndInput').value='13:30';vm.runInContext("editingScheduleIndex=null;schedule.push({id:'hotel',day:0,purpose:'宿泊',time:'19:00',locked:true})",t.ctx);await t.save();assert.equal(t.read('commits'),1);assert.equal(t.read('schedule.at(-1).id'),'hotel');assert.equal(t.read('wishPlaces.length'),2);assert.equal(t.read('schedule.at(-2).id===wishPlaces.at(-1).id'),true);
});

test('renaming with failed name lookup discards old position instead of pinning the old place',async()=>{const t=setup();await t.save();assert.equal(t.read('commits'),1);assert.equal(t.read('wishPlaces[0].positionUnresolved'),true);assert.equal(t.read('dayRoutes[0].points.length'),0);});
test('manual entry accepts both times empty and remains untimed until edited',async()=>{const t=setup();t.nodes.get('#scheduleTimeInput').value='';t.nodes.get('#scheduleEndInput').value='';vm.runInContext('editingScheduleIndex=null',t.ctx);await t.save();assert.equal(t.read('commits'),1);assert.equal(t.read("schedule.at(-1).time"),'未定');assert.equal(t.read('schedule.at(-1).preserveTime'),false);assert.equal(t.read('wishPlaces.at(-1).added'),true);vm.runInContext('editingScheduleIndex=schedule.length-1;closed=false',t.ctx);t.nodes.get('#scheduleTimeInput').value='14:00';await t.save();assert.equal(t.read('commits'),2);assert.equal(t.read('schedule.at(-1).time'),'14:00');assert.equal(t.read('schedule.at(-1).preserveTime'),true);});
test('end-only input explains optional times and does not save',async()=>{const t=setup();t.nodes.get('#scheduleTimeInput').value='';await t.save();assert.equal(t.read('commits'),0);assert.match(t.nodes.get('#scheduleEditError').textContent,/両方空欄/);});
