const defaultSchedule = [
  { id: 'airport', time: '09:00', title: '那覇空港でレンタカー受取', purpose: 'レンタカー受取', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '90分', stayMinutes: 90, meta: '那覇空港', done: true, locked: true },
  { id: 'alivila', time: '11:45', title: 'ホテル日航アリビラで昼食・休憩', purpose: '昼食・休憩', location: 'ホテル日航アリビラ', address: '沖縄県中頭郡読谷村儀間600', duration: '90分', stayMinutes: 90, travelMinutes: 75, distanceKm: 58, meta: '読谷村', done: false },
  { id: 'manzamo', time: '12:00', title: '万座毛', purpose: '観光', location: '万座毛', address: '沖縄県国頭郡恩納村恩納', duration: '60分', meta: '滞在 60分 · 入場料 ¥100', done: false },
  { id: 'american-village', time: '15:00', title: 'アメリカンビレッジ', purpose: '観光・自由時間', location: '美浜アメリカンビレッジ', address: '沖縄県中頭郡北谷町美浜', duration: '90分', meta: '滞在 90分 · 自由時間', done: false }
];

const defaultDayRoutes = [
  { mode: 'driving', points: [
    { id: 'airport', name: '那覇空港', lat: 26.1958, lng: 127.6459 },
    { id: 'alivila', name: 'ホテル日航アリビラ', lat: 26.4054, lng: 127.7152 },
    { id: 'manzamo', name: '万座毛', lat: 26.503, lng: 127.852 },
    { id: 'american-village', name: 'アメリカンビレッジ', lat: 26.317, lng: 127.757 }
  ] },
  { mode: '', points: [
    { name: 'ホテル日航アリビラ', lat: 26.4054, lng: 127.7152 },
    { name: '美ら海水族館', lat: 26.694, lng: 127.878 },
    { name: '古宇利島', lat: 26.696, lng: 128.014 }
  ] },
  { mode: '', points: [
    { name: 'アメリカンビレッジ', lat: 26.317, lng: 127.757 },
    { name: '首里城', lat: 26.217, lng: 127.719 },
    { name: '那覇空港', lat: 26.1958, lng: 127.6459 }
  ] }
];
let dayRoutes = structuredClone(defaultDayRoutes);

const defaultTrip = { name: '沖縄のんびりドライブ', startDate: '2026-12-03', endDate: '2026-12-05', transport: 'レンタカー', currency: 'JPY', lodgings: {} };
let trip = { ...defaultTrip };
try { trip = { ...defaultTrip, ...JSON.parse(localStorage.getItem('tripflow-trip')) }; } catch {}

const defaultWishPlaces = [
  { id: 'churaumi', name: '美ら海水族館', icon: '🐋', priority: '絶対に行きたい', duration: '2時間', lat: 26.694, lng: 127.878, visitDate: '', added: false },
  { id: 'shurijo', name: '首里城', icon: '🏯', priority: 'できれば行きたい', duration: '90分', lat: 26.217, lng: 127.719, visitDate: '', added: false }
];
let wishPlaces = defaultWishPlaces.map(place => ({ ...place }));
try {
  const stored = JSON.parse(localStorage.getItem('tripflow-wish-places'));
  if (Array.isArray(stored)) {
    const defaults = defaultWishPlaces.map(place => ({ ...place, ...(stored.find(item => item.id === place.id) || {}) }));
    const extras = stored.filter(item => !defaultWishPlaces.some(place => place.id === item.id));
    wishPlaces = [...defaults, ...extras];
  }
} catch {}
let placeLibrary = [];
try {
  const storedLibrary = JSON.parse(localStorage.getItem('tripflow-place-library'));
  if (Array.isArray(storedLibrary)) placeLibrary = storedLibrary;
} catch {}
let libraryFilter = 'all';

let schedule = defaultSchedule.map(item => ({ ...item, day: 0 }));
try {
  const parsed = JSON.parse(localStorage.getItem('tripflow-schedule'));
  if (Array.isArray(parsed) && parsed.length) {
    schedule = parsed.map((item, index) => {
      const original = defaultSchedule.find(candidate => candidate.id === item.id)
        || defaultSchedule.find(candidate => candidate.title === item.title)
        || defaultSchedule[index]
        || {};
      return { ...original, ...item, id: item.id || original.id || `schedule-${index}`, day: Number.isInteger(item.day) ? item.day : 0 };
    });
  }
} catch {}
try {
  const modes = JSON.parse(localStorage.getItem('tripflow-transport-modes'));
  if (Array.isArray(modes)) dayRoutes.forEach((route, index) => { if (typeof modes[index] === 'string') route.mode = modes[index]; });
} catch {}
if (!schedule.some(item => item.id === 'american-village')) {
  dayRoutes[0].points = dayRoutes[0].points.filter(point => point.id !== 'american-village');
  dayRoutes[1].points.push({ id: 'american-village', name: 'アメリカンビレッジ', lat: 26.317, lng: 127.757 });
}

const clone = value => structuredClone(value);
let activeTripId = localStorage.getItem('tripflow-active-trip-id') || '';
let tripRecords = [];
try {
  const storedTrips = JSON.parse(localStorage.getItem('tripflow-trips'));
  if (Array.isArray(storedTrips)) tripRecords = storedTrips;
} catch {}
if (!tripRecords.length) {
  activeTripId = `trip-${Date.now()}`;
  tripRecords = [{ id: activeTripId, trip: clone(trip), schedule: clone(schedule), wishPlaces: clone(wishPlaces), placeLibrary: clone(placeLibrary), dayRoutes: clone(dayRoutes), updatedAt: new Date().toISOString() }];
} else {
  const selected = tripRecords.find(record => record.id === activeTripId) || tripRecords[0];
  activeTripId = selected.id;
  trip = { ...defaultTrip, ...clone(selected.trip) };
  schedule = clone(selected.schedule || []);
  wishPlaces = clone(selected.wishPlaces || []);
  placeLibrary = clone(selected.placeLibrary || []);
  dayRoutes = clone(selected.dayRoutes || defaultDayRoutes);
}

let appEdition = localStorage.getItem('tripflow-edition') === 'pro' ? 'pro' : 'standard';
let plannerUndo = clone(tripRecords.find(record => record.id === activeTripId)?.plannerUndo || null);
let editingPlaceId = null;
let aiProposal = null;
let aiProposalSnapshot = null;
let aiProposalTripId = null;
let aiPreviewMap = null;
let aiPreviewLayers = null;
let aiPreviewSequence = 0;
let aiGenerating = false;
let plannerScopeMode = 'all';
let placeInformationQueue=Promise.resolve();
let facilityRequestQueue=Promise.resolve();
const placeInformationJobs=new Map();
let plannerStartWaiting=false;
let repairPlaceSession=0,repairPlaceId=null,repairPlaceTrip=null,repairPlaceExpected=null;
const googlePositionCache=GooglePositions.create(localStorage);
let lodgingGoogleDraft=null,lodgingSearchTimer=null,lodgingSearchController=null,lodgingSearchSequence=0,lodgingComposing=false;
let googlePlacesConfigured=false,googlePlacesBusy=false;
let googleCollectionMode=false,googleCollectionSuspended=false,googleSearchTimer=null,googleComposing=false;
let googlePlacesSession=0,googlePlacesTrip=null,googlePlacesTarget=null,googlePlacesResults=[],googlePlacesController=null;
let plannerSearchNotes=[];
let plannerSkippedPlaceIds=[];
let plannerRequestController=null;
let facilityChoiceResolve=null;
let plannerPreparing = false;
let plannerPreparationSession = 0;
let plannerSetupTripId = null;
let plannerReadinessKey = '';
let bulkPlaceSession = 0;
let bulkPlacesBusy = false;
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function ensurePlannerData() {
  if (!localStorage.getItem('tripflow-before-planner-v1')) {
    // One copy of all existing records; never overwrite this migration backup.
    localStorage.setItem('tripflow-before-planner-v1', JSON.stringify({ tripRecords, activeTripId, current: { trip, schedule, wishPlaces, placeLibrary, dayRoutes } }));
  }
  wishPlaces = wishPlaces.map(TripPlanner.migratePlace);
  trip.plannerPreferences ||= { pace: 'standard', optimize: 'balanced', mode: 'walking' };
  trip.schemaVersion = Math.max(3, trip.schemaVersion || 0);
}
function planningSnapshot() {
  return GooglePositions.hydrate(clone({ trip, schedule, wishPlaces, dayRoutes, placeLibrary }),googlePositionCache);
}
function commitPlannerState() {
  const snapshot = currentTripSnapshot();
  const next = tripRecords.map(record => record.id === activeTripId ? snapshot : record);
  if (!next.some(record => record.id === activeTripId)) next.push(snapshot);
  localStorage.setItem('tripflow-trips', JSON.stringify(next));
  tripRecords = next;
}
function planningFingerprint() { return JSON.stringify(planningSnapshot()); }
function renderPlannerSettings() {
  document.querySelector('#plannerPace').value = trip.plannerPreferences?.pace || 'standard';
  document.querySelector('#plannerOptimize').value = trip.plannerPreferences?.optimize || 'balanced';
  document.querySelector('#plannerMode').value = trip.plannerPreferences?.mode || 'walking';
  const scope = document.querySelector('#plannerScope');
  const previous = scope.value;
  scope.innerHTML = '<option value="">日付を選択してください</option>' + tripDates().map((date, day) => `<option value="${day}">${displayDate(date)}だけ</option>`).join('');
  scope.value = [...scope.options].some(option => option.value === previous) ? previous : '';
  syncPlannerScopeControls();
  document.querySelector('#undoAIPlan').disabled = !plannerUndo;
  document.querySelector('#undoAIPlan').hidden = !plannerUndo;
}

function plannerScopeValue() {
  if (plannerScopeMode === 'all') return 'all';
  const value = document.querySelector('#plannerScope').value;
  return tripDates().some((_,day) => String(day) === value) ? value : null;
}
function syncPlannerScopeControls() {
  const isDay = plannerScopeMode === 'day';
  const scope = document.querySelector('#plannerScope');
  document.querySelector('#plannerDayField').hidden = !isDay;
  scope.disabled = !isDay || aiGenerating;
  document.querySelectorAll('[data-planner-scope]').forEach(button => {
    button.setAttribute('aria-pressed',String(button.dataset.plannerScope === plannerScopeMode));
    button.disabled = aiGenerating;
  });
  document.querySelector('#createAIPlan').disabled = aiGenerating || plannerScopeValue() === null;
  refreshPlannerReadiness();
  document.querySelector('#plannerScopeHint').textContent = isDay ? (plannerScopeValue() === null ? '作成する日付を選んでください。他の日の予定は変更しません。' : '選んだ日だけ作成します。他の日の予定は変更しません。') : '旅行全体を対象に作成します。固定予定は維持します。';
}
function currentTripSnapshot() {
  return GooglePositions.strip({ id: activeTripId, trip: clone(trip), schedule: clone(schedule), wishPlaces: clone(wishPlaces), placeLibrary: clone(placeLibrary), dayRoutes: clone(dayRoutes), plannerUndo: clone(plannerUndo), updatedAt: new Date().toISOString() });
}

function persistTripCollection() {
  const index = tripRecords.findIndex(record => record.id === activeTripId);
  if (index >= 0) tripRecords[index] = currentTripSnapshot();
  else tripRecords.push(currentTripSnapshot());
  localStorage.setItem('tripflow-trips', JSON.stringify(tripRecords));
  localStorage.setItem('tripflow-active-trip-id', activeTripId);
}

const map = L.map('realMap', { scrollWheelZoom: false }).setView([36.2, 138.2], 5);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
const markerLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);
const markerByPointId = new Map();
let routeRequestSequence = 0;
let mapViewTripId = null;
let mapViewManual = false;
map.on('dragstart boxzoomstart', () => { mapViewManual = true; });
const mapContainer = map.getContainer();
mapContainer.addEventListener('wheel', () => { mapViewManual = true; }, {passive:true});
mapContainer.addEventListener('dblclick', () => { mapViewManual = true; }, true);
mapContainer.addEventListener('click', event => { if (event.target.closest('.leaflet-control-zoom')) mapViewManual = true; }, true);
mapContainer.addEventListener('touchstart', event => { if (event.touches.length > 1) mapViewManual = true; }, {passive:true});
mapContainer.addEventListener('keydown', event => { if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(event.key)) mapViewManual = true; }, true);
function allMapPoints() { return TripGeo.points(wishPlaces,dayRoutes); }

const timeline = document.querySelector('#timeline');
const transportMode = document.querySelector('#transportMode');
const navigationLink = document.querySelector('#navigationLink');
let activeDay = 0;
let editingPlaces = false;
let placesView = localStorage.getItem('tripflow-places-view') === 'compact' ? 'compact' : 'list';
let reorderingSchedule = false;
let lastPlaceAddition = null;
let placeAddToastTimer;
let infoPlaceId = null;
let infoPlacePriority = 3;
let infoEditSession = 0;
let infoSaving = false;
let lodgingReviewKey = '';
let lodgingEditSession = 0;
let editingScheduleIndex = null;
let selectedPlacePriority = 3;

function save() {
  localStorage.setItem('tripflow-schedule', JSON.stringify(GooglePositions.strip(schedule)));
  localStorage.setItem('tripflow-transport-modes', JSON.stringify(dayRoutes.map(route => route.mode)));
  localStorage.setItem('tripflow-trip', JSON.stringify(GooglePositions.strip(trip)));
  localStorage.setItem('tripflow-wish-places', JSON.stringify(GooglePositions.strip(wishPlaces)));
  localStorage.setItem('tripflow-place-library', JSON.stringify(GooglePositions.strip(placeLibrary)));
  persistTripCollection();
}

function updateLibraryDetails(record, source) {
  const { favorite, visited, lastVisited, ...details } = source;
  Object.assign(record, details);
}
function ensureLibraryPlace(source) {
  if (!source?.id) return null;
  let record = placeLibrary.find(place => place.id === source.id);
  if (!record) {
    record = { id: source.id, name: source.name || source.location || source.title, icon: source.icon || '📍', favorite: false, visited: false, lastVisited: '' };
    placeLibrary.push(record);
  } else {
    record.name = source.name || source.location || source.title || record.name;
    record.icon = source.icon || record.icon || '📍';
  }
  const canonical = wishPlaces.find(place => place.id === source.id) || source;
  for (const key of ['duration','address','priority','category','environment','openingTime','closingTime','lastEntryTime','closedWeekdays','feeJPY','visitRule','conditionDate','lat','lng','positionUnresolved']) {
    if (canonical[key] !== undefined) record[key] = clone(canonical[key]);
  }
  return record;
}

function syncPlaceLibrary() {
  wishPlaces.forEach(place => ensureLibraryPlace(place));
  schedule.forEach(item => {
    const record = ensureLibraryPlace(item);
    if (item.done) {
      record.visited = true;
      record.lastVisited ||= tripDates()[item.day] ? isoDate(tripDates()[item.day]) : '';
    }
  });
  save();
}

function isFavorite(id) { return Boolean(placeLibrary.find(place => place.id === id)?.favorite); }

function toggleFavorite(source) {
  const record = ensureLibraryPlace(source);
  record.favorite = !record.favorite;
  save();
  renderTimeline();
  renderPlaces();
  renderLibrary();
  showSaved(record.favorite ? 'お気に入りに保存しました' : 'お気に入りを解除しました');
}

function renderLibrary() {
  const list = document.querySelector('#libraryList');
  if (!list) return;
  document.querySelector('#bookmarkTrip').textContent = `追加先の旅行：${trip.title || trip.name || document.querySelector('#tripTitle').textContent}`;
  const target = document.querySelector('#bookmarkTargetDay');
  const previous = target.value;
  target.innerHTML = tripDates().map((date,day)=>`<option value="${isoDate(date)}">${displayDate(date)}</option>`).join('');
  target.value = tripDates().some(date=>isoDate(date)===previous) ? previous : isoDate(tripDates()[activeDay]);
  const visible = placeLibrary.filter(place => libraryFilter === 'all' ? (place.favorite || place.visited) : place[libraryFilter]);
  list.innerHTML = visible.length ? visible.map(place => `<div class="library-item"><div class="library-item-icon">${escapeHTML(place.icon || '📍')}</div><div class="library-item-body"><b>${escapeHTML(place.name)}</b><span>${place.lastVisited ? `${escapeHTML(place.lastVisited.replaceAll('-', '/'))}に訪問` : 'お気に入りとして保存'}</span><div class="library-badges">${place.favorite ? '<span class="library-badge favorite">♥ お気に入り</span>' : ''}${place.visited ? '<span class="library-badge">✓ 行った場所</span>' : ''}</div><div class="bookmark-item-actions"><button class="small-btn" data-bookmark-candidate="${escapeHTML(place.id)}">行きたい場所へ</button><button class="small-btn" data-bookmark-schedule="${escapeHTML(place.id)}">選択日の旅程へ</button></div></div><button class="favorite-btn ${place.favorite ? 'active' : ''}" data-library-favorite="${escapeHTML(place.id)}" aria-label="${escapeHTML(place.name)}のお気に入り${place.favorite ? 'を解除' : 'に追加'}">♥</button></div>`).join('') : '<div class="empty-state">この分類に保存された場所はまだありません。</div>';
  list.querySelectorAll('[data-library-favorite]').forEach(button => button.onclick = () => toggleFavorite(placeLibrary.find(place => place.id === button.dataset.libraryFavorite)));
  list.querySelectorAll('[data-bookmark-candidate]').forEach(button=>button.onclick=()=>useBookmark(button.dataset.bookmarkCandidate,false));
  list.querySelectorAll('[data-bookmark-schedule]').forEach(button=>button.onclick=()=>useBookmark(button.dataset.bookmarkSchedule,true));
  document.querySelectorAll('.library-filter').forEach(button => button.classList.toggle('active', button.dataset.filter === libraryFilter));
}
function useBookmark(id, toSchedule) {
  const record = placeLibrary.find(place=>place.id===id);
  if (!record) return;
  const day = tripDates().findIndex(date=>isoDate(date)===document.querySelector('#bookmarkTargetDay').value);
  if (day<0) { showPlaceAddNotice('追加先の日付を選択してください。'); return; }
  let index = wishPlaces.findIndex(place=>place.id===id);
  if (index<0) {
    const original = clone(wishPlaces);
    const scheduled = schedule.find(item=>item.id===id);
    const point = dayRoutes.flatMap(route=>route.points).find(p=>p.id===id);
    wishPlaces.push(TripPlanner.migratePlace({...record,...(scheduled ? {duration:scheduled.duration,address:scheduled.address} : {}),...(point ? {lat:point.lat,lng:point.lng} : {}),added:Boolean(scheduled),visitDate:scheduled ? isoDate(tripDates()[scheduled.day]) : ''}));
    try { commitPlannerState(); } catch { wishPlaces=original; showPlaceAddNotice('保存できませんでした。'); return; }
    index=wishPlaces.length-1;
  } else if (!toSchedule) { showPlaceAddNotice('この場所は行きたい場所に登録済みです。'); return; }
  renderPlaces();
  if (toSchedule) { const count = schedule.length; addWishPlace(index,day); if (schedule.length > count) selectDay(day); }
  else showPlaceAddNotice('行きたい場所に追加しました');
}
document.querySelector('#closeBookmarks').onclick = () => { document.querySelector('#bookmarkPanel').hidden = true; document.querySelector('#bookmarkToggle').setAttribute('aria-expanded','false'); document.querySelector('#bookmarkToggle').focus({preventScroll:true}); };
document.querySelector('#bookmarkToggle').onclick = () => {
  const panel = document.querySelector('#bookmarkPanel'), open = panel.hidden;
  panel.hidden = !open;
  document.querySelector('#bookmarkToggle').setAttribute('aria-expanded',String(open));
  if (open) renderLibrary();
};


let noticeTimer;
function showSaved(message = '保存しました') {
  const notice = document.querySelector('#saveNotice');
  notice.textContent = `✓ ${message}`;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 1800);
}

function tripDates() {
  const dates = [];
  const start = new Date(`${trip.startDate}T00:00:00`);
  const end = new Date(`${trip.endDate}T00:00:00`);
  for (let date = new Date(start); date <= end && dates.length < 14; date.setDate(date.getDate() + 1)) {
    dates.push(new Date(date));
  }
  return dates;
}

function isoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function displayDate(date, includeYear = false) {
  const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
  return `${includeYear ? `${date.getFullYear()}年` : ''}${date.getMonth() + 1}月${date.getDate()}日（${weekdays[date.getDay()]}）`;
}

function ensureDayRoutes() {
  const dates = tripDates();
  const count = dates.length;
  while (dayRoutes.length < count) dayRoutes.push({ mode: '', points: [] });
  wishPlaces.filter(place => place.added && place.visitDate).forEach(place => {
    const day = dates.findIndex(date => isoDate(date) === place.visitDate);
    if (day < 0) return;
    const route = dayRoutes[day];
    const matches = route.points.filter(point => point.id === place.id || point.name === place.name);
    if (matches.length) {
      matches[0].id = place.id;
      route.points = route.points.filter(point => point === matches[0] || (point.id !== place.id && point.name !== place.name));
    } else if (Number.isFinite(place.lat) && Number.isFinite(place.lng)) {
      route.points.push({ id: place.id, name: place.name, lat: place.lat, lng: place.lng });
    }
  });
}

const publishedOkinawaSchedule = [
  { id: 'oki-1222-flight', day: 0, time: '14:00', title: 'Peach MM507で成田から那覇へ', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '215分', locked: true },
  { id: 'oki-1222-arrival', day: 0, time: '17:35', title: '那覇空港に到着', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '45分', locked: true },
  { id: 'oki-1222-hotel', day: 0, time: '18:30', title: 'Glory Hotelへ移動・チェックイン', location: 'Glory Hotel', address: '', duration: '60分' },
  { id: 'oki-1222-dinner', day: 0, time: '20:00', title: '近場で夕食・ゆっくり過ごす', location: '那覇', address: '', duration: '120分' },
  { id: 'oki-1223-free', day: 1, time: '10:00', title: '那覇で散歩・買い物・作業', location: '那覇', address: '', duration: '240分' },
  { id: 'oki-1223-check', day: 1, time: '15:00', title: 'レンタカーと名護Airbnbの受取方法を確認', location: '那覇', address: '', duration: '60分' },
  { id: 'oki-1224-checkout', day: 2, time: '09:00', title: 'Glory Hotelをチェックアウト', location: 'Glory Hotel', address: '', duration: '30分' },
  { id: 'oki-1224-car', day: 2, time: '09:30', title: 'レンタカーを受け取る', location: '那覇', address: '', duration: '60分' },
  { id: 'oki-1224-pickup', day: 2, time: '11:00', title: 'ルース・ニッキーを那覇空港で迎える', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '60分' },
  { id: 'oki-1224-chatan', day: 2, time: '13:00', title: '3人で北谷・アメリカンビレッジへ、食事と散策', location: '美浜アメリカンビレッジ', address: '沖縄県中頭郡北谷町美浜', duration: '180分' },
  { id: 'oki-1224-nago', day: 2, time: '17:00', title: '名護Airbnbへ移動・宿泊', location: '名護', address: '沖縄県名護市', duration: '120分' },
  { id: 'oki-1225-depart', day: 3, time: '08:00', title: '名護を出発', location: '名護', address: '沖縄県名護市', duration: '60分' },
  { id: 'oki-1225-aquarium', day: 3, time: '09:00', title: '2人を美ら海水族館へ送迎・周辺で休憩', location: '沖縄美ら海水族館', address: '沖縄県国頭郡本部町石川424', duration: '150分' },
  { id: 'oki-1225-beach', day: 3, time: '11:30', title: '余裕があればエメラルドビーチ', location: 'エメラルドビーチ', address: '沖縄県国頭郡本部町石川424', duration: '30分' },
  { id: 'oki-1225-lunch', day: 3, time: '12:00', title: '3人で昼食', location: '本部町', address: '沖縄県国頭郡本部町', duration: '60分' },
  { id: 'oki-1225-nakijin', day: 3, time: '13:30', title: '3人で今帰仁城跡を観光', location: '今帰仁城跡', address: '沖縄県国頭郡今帰仁村今泊5101', duration: '90分' },
  { id: 'oki-1225-pineapple', day: 3, time: '15:30', title: '2人をナゴパイナップルパークへ送迎・休憩', location: 'ナゴパイナップルパーク', address: '沖縄県名護市為又1195', duration: '75分' },
  { id: 'oki-1225-dinner', day: 3, time: '17:30', title: '名護へ戻り夕食', location: '名護', address: '沖縄県名護市', duration: '120分' },
  { id: 'oki-1226-checkout', day: 4, time: '09:00', title: 'Airbnbをチェックアウト・荷物を車へ積む', location: '名護', address: '沖縄県名護市', duration: '45分' },
  { id: 'oki-1226-junglia', day: 4, time: '10:00', title: '2人をジャングリア沖縄へ送る', location: 'ジャングリア沖縄', address: '沖縄県国頭郡今帰仁村呉我山553-1', duration: '60分' },
  { id: 'oki-1226-rest', day: 4, time: '12:00', title: '名護周辺で昼食・作業・休憩', location: '名護', address: '沖縄県名護市', duration: '240分' },
  { id: 'oki-1226-pickup', day: 4, time: '17:00', title: 'ジャングリアで2人を迎える', location: 'ジャングリア沖縄', address: '沖縄県国頭郡今帰仁村呉我山553-1', duration: '30分' },
  { id: 'oki-1226-glory', day: 4, time: '19:00', title: '2人をGlory Hotelへ送る', location: 'Glory Hotel', address: '', duration: '45分' },
  { id: 'oki-1226-onna', day: 4, time: '20:00', title: 'ONNA GREENへ移動・チェックイン', location: 'ONNA GREEN', address: '', duration: '60分' },
  { id: 'oki-1227-naha', day: 5, time: '11:00', title: '遅めに出発して那覇へ', location: '那覇', address: '', duration: '90分' },
  { id: 'oki-1227-shuri', day: 5, time: '13:00', title: '3人で首里城周辺を観光', location: '首里城', address: '沖縄県那覇市首里金城町1-2', duration: '180分' },
  { id: 'oki-1227-dinner', day: 5, time: '17:00', title: '3人で早めの夕食', location: '那覇', address: '', duration: '90分' },
  { id: 'oki-1227-return', day: 5, time: '19:00', title: '2人をホテルへ送り恩納へ戻る', location: 'ONNA GREEN', address: '', duration: '120分' },
  { id: 'oki-1228-rest', day: 6, time: '10:00', title: '予備日・恩納でゆっくり過ごす', location: '恩納村', address: '沖縄県国頭郡恩納村', duration: '180分' },
  { id: 'oki-1228-naha', day: 6, time: '13:00', title: '2人は那覇市内観光・必要な送迎を調整', location: '那覇', address: '', duration: '240分' },
  { id: 'oki-1229-checkout', day: 7, time: '09:00', title: 'ONNA GREENをチェックアウトし那覇へ', location: '恩納村', address: '沖縄県国頭郡恩納村', duration: '120分' },
  { id: 'oki-1229-luggage', day: 7, time: '11:00', title: '宿に荷物を預ける', location: '那覇', address: '', duration: '30分' },
  { id: 'oki-1229-errands', day: 7, time: '12:00', title: '送迎・買い物・給油を済ませる', location: '那覇', address: '', duration: '180分' },
  { id: 'oki-1229-car-return', day: 7, time: '15:30', title: '予約時刻までにレンタカーを返却', location: '那覇', address: '', duration: '60分' },
  { id: 'oki-1229-sunset', day: 7, time: '17:00', title: 'SUNSETへチェックイン', location: 'SUNSET', address: '', duration: '60分' },
  { id: 'oki-1229-dinner', day: 7, time: '19:00', title: '3人で夕食', location: '那覇', address: '', duration: '120分' },
  { id: 'oki-1230-meal', day: 8, time: '10:00', title: '3人で朝食または昼食', location: '那覇', address: '', duration: '90分' },
  { id: 'oki-1230-airport', day: 8, time: '12:00', title: 'タクシーなどで那覇空港へ・2人を見送る', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '120分' },
  { id: 'oki-1230-free', day: 8, time: '15:00', title: '那覇で自由時間', location: '那覇', address: '', duration: '240分' },
  { id: 'oki-1231-pack', day: 9, time: '08:00', title: '朝食・荷造り', location: 'SUNSET', address: '', duration: '90分' },
  { id: 'oki-1231-checkout', day: 9, time: '10:00', title: 'SUNSETをチェックアウト', location: 'SUNSET', address: '', duration: '45分' },
  { id: 'oki-1231-airport', day: 9, time: '11:45', title: '那覇空港に到着', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '90分', locked: true },
  { id: 'oki-1231-flight', day: 9, time: '13:45', title: 'Peach MM504で那覇から成田へ', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '150分', locked: true },
  { id: 'oki-1231-home', day: 9, time: '16:15', title: '成田到着・帰宅', location: '成田空港', address: '千葉県成田市古込1-1', duration: '60分' }
];

function importPublishedOkinawaItinerary() {
  if (trip.name.trim().toUpperCase() !== 'OKINAWA' || trip.startDate !== '2026-12-22' || trip.endDate !== '2026-12-31' || trip.publishedItineraryImported) return;
  schedule = publishedOkinawaSchedule.map(item => ({ ...item, purpose: '予定', meta: '', done: false, preserveTime: true }));
  if (!wishPlaces.some(place => place.id === 'oki-ginoza-farm-lab')) {
    wishPlaces.push({ id: 'oki-ginoza-farm-lab', name: 'ギノザファームラボ', icon: '📍', priority: 2, duration: '90分', visitDate: '2026-12-28', added: false });
  }
  dayRoutes = tripDates().map(() => ({ mode: 'driving', points: [] }));
  const knownPoints = {
    '那覇空港': [26.1958, 127.6459], '美浜アメリカンビレッジ': [26.317, 127.757], '名護': [26.5915, 127.9775],
    '沖縄美ら海水族館': [26.694, 127.878], 'エメラルドビーチ': [26.6945, 127.877], '今帰仁城跡': [26.6908, 127.9294],
    'ナゴパイナップルパーク': [26.6165, 127.9695], 'ジャングリア沖縄': [26.665, 127.955], '首里城': [26.217, 127.719]
  };
  schedule.forEach(item => {
    const coordinates = knownPoints[item.location];
    if (!coordinates) return;
    const points = dayRoutes[item.day].points;
    if (!points.some(point => point.id === item.id)) points.push({ id: item.id, name: item.location, lat: coordinates[0], lng: coordinates[1] });
  });
  trip.publishedItineraryImported = true;
}

function renderTripInfo() {
  const dates = tripDates();
  document.querySelector('#tripTitle').textContent = trip.name;
  document.querySelector('#tripDates').textContent = `${trip.startDate.replaceAll('-', '/')} — ${trip.endDate.slice(5).replace('-', '/')} · ${dates.length}日間 · ${trip.transport} · 日本円（¥）`;
}

function selectDay(day) {
  const dates = tripDates();
  syncLodgingSchedules();
  activeDay = Math.max(0, Math.min(Number.isInteger(day) ? day : 0, dates.length - 1));
  reorderingSchedule = false;
  document.querySelectorAll('#daysNav .day').forEach(button => button.classList.toggle('active', Number(button.dataset.day) === activeDay));
  document.querySelector('#itineraryDate').textContent = displayDate(dates[activeDay]);
  renderDayControls();
  renderPlaces();
  renderTimeline();
  renderMap(activeDay);
}

function renderDaysNav() {
  const dates = tripDates();
  const nav = document.querySelector('#daysNav');
  nav.innerHTML = dates.map((date, index) => `<button class="day ${index === activeDay ? 'active' : ''}" data-day="${index}"><b>${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}</b><span>${['日', '月', '火', '水', '木', '金', '土'][date.getDay()]}</span></button>`).join('');
  nav.querySelectorAll('.day').forEach(button => {
    button.onclick = () => selectDay(Number(button.dataset.day));
    button.ondragover = event => { event.preventDefault(); button.classList.add('wish-drop-target'); };
    button.ondragleave = () => button.classList.remove('wish-drop-target');
    button.ondrop = event => {
      event.preventDefault();
      button.classList.remove('wish-drop-target');
      const draggedIndex = event.dataTransfer.getData('application/x-tripflow-place');
      if (draggedIndex !== '') addWishPlace(Number(draggedIndex), Number(button.dataset.day));
    };
  });
}

function manualPlaceState() {
  return clone({ trip, schedule, wishPlaces, dayRoutes, dateKeys: tripDates().map(isoDate) });
}
function addWishPlace(index, targetDay = activeDay) {
  const place = wishPlaces[index];
  if (!place) return;
  const before = manualPlaceState();
  const result = PlaceActions.add(before, place.id, targetDay);
  if (!result.ok) {
    showPlaceAddNotice(result.reason);
    document.querySelector('#placeInfoError').textContent = result.reason;
    return;
  }
  const previousUndo = lastPlaceAddition;
  ({ schedule, wishPlaces, dayRoutes } = result.next);
  try {
    updateMapOrder(targetDay);
    commitPlannerState();
  } catch {
    ({ trip, schedule, wishPlaces, dayRoutes } = before);
    lastPlaceAddition = previousUndo;
    showPlaceAddNotice('保存できませんでした。空き容量を確認してください。');
    return;
  }
  lastPlaceAddition = { tripId: activeTripId, before, afterFingerprint: PlaceActions.fingerprint(manualPlaceState()) };
  document.querySelector('#placeInfoModal').classList.add('hidden');
  renderPlaces();
  renderTimeline();
  renderMap(activeDay);
  showPlaceAddNotice(`${displayDate(tripDates()[targetDay])}に「${place.name}」を追加しました`, true);
}
function showPlaceAddNotice(message, undoable = false) {
  const toast = document.querySelector('#placeAddToast');
  document.querySelector('#placeAddToastMessage').textContent = message;
  document.querySelector('#undoPlaceAddition').hidden = !undoable;
  toast.classList.remove('hidden');
  clearTimeout(placeAddToastTimer);
  placeAddToastTimer = setTimeout(() => toast.classList.add('hidden'), 8000);
}
function undoPlaceAddition() {
  if (!lastPlaceAddition || lastPlaceAddition.tripId !== activeTripId) { showPlaceAddNotice('この旅行では元に戻せる操作がありません。'); return; }
  if (lastPlaceAddition.afterFingerprint !== PlaceActions.fingerprint(manualPlaceState())) { showPlaceAddNotice('操作後に編集されているため元に戻せません。現在の編集内容を保持しました。'); return; }
  const current = manualPlaceState();
  ({ trip, schedule, wishPlaces, dayRoutes } = clone(lastPlaceAddition.before));
  try { commitPlannerState(); } catch {
    ({ trip, schedule, wishPlaces, dayRoutes } = current);
    showPlaceAddNotice('保存できなかったため、操作を元に戻せませんでした。'); return;
  }
  lastPlaceAddition = null;
  renderPlaces(); renderTimeline(); renderMap(activeDay);
  showPlaceAddNotice('直前の操作を元に戻しました');
}

function removeFromSchedule(index) {
  const item = schedule[index];
  if (!item) return;
  const before = manualPlaceState();
  const result = PlaceActions.remove(before, item.id, item.day);
  if (!result.ok) { showPlaceAddNotice(result.reason); return; }
  ({ trip, schedule, wishPlaces, dayRoutes } = result.next);
  try {
    updateMapOrder(item.day);
    commitPlannerState();
  } catch {
    ({ trip, schedule, wishPlaces, dayRoutes } = before);
    showPlaceAddNotice('保存できなかったため予定を外せませんでした。'); return;
  }
  lastPlaceAddition = { tripId: activeTripId, before, afterFingerprint: PlaceActions.fingerprint(manualPlaceState()) };
  closePlaceInfo();
  renderPlaces(); renderTimeline(); renderMap(activeDay);
  showPlaceAddNotice(`「${result.place.name}」を行きたい場所へ戻しました`, true);
}

function priorityValue(priority) {
  const numeric = Number(priority);
  if (Number.isFinite(numeric)) return Math.min(5, Math.max(1, Math.round(numeric)));
  if (priority === '絶対に行きたい') return 5;
  if (priority === 'できれば行きたい') return 3;
  return 1;
}

function renderPriorityInput(value = selectedPlacePriority) {
  selectedPlacePriority = priorityValue(value);
  document.querySelectorAll('#placePriorityInput button').forEach(button => {
    const filled = Number(button.dataset.value) <= selectedPlacePriority;
    button.classList.toggle('filled', filled);
    button.textContent = filled ? '★' : '☆';
    button.setAttribute('aria-checked', String(Number(button.dataset.value) === selectedPlacePriority));
  });
}

function renderPlaces() {
  const dates = tripDates();
  const placesPanel = document.querySelector('.places');
  placesPanel.classList.toggle('editing', editingPlaces);
  document.querySelector('#editPlacesBtn').textContent = editingPlaces ? '完了' : 'リストを編集';
  document.querySelector('#addPlaceBtn').classList.remove('hidden');
  placesPanel.dataset.view = placesView;
  document.querySelectorAll('[data-places-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.placesView === placesView)));
  document.querySelector('#placesList').innerHTML = wishPlaces.length ? wishPlaces.map((place, index) => {
    const priority = priorityValue(place.priority);
    const scheduled = schedule.find(item => item.id === place.id);
    const date = scheduled && tripDates()[scheduled.day];
    const addedLabel = date ? `✓ ${date.getMonth() + 1}/${date.getDate()}` : scheduled ? '✓ 追加済み' : '＋';
    return `<div class="place-row" draggable="${!editingPlaces && !isMobileUI()}" data-place-index="${index}"><div class="place-drag-handle" aria-hidden="true">⋮⋮</div><div class="place-img ${place.id === 'churaumi' ? 'chura-img' : place.id === 'shurijo' ? 'castle-img' : ''}">${escapeHTML(place.icon || '📍')}</div><div class="place-main"><div class="place-title-row"><button type="button" class="place-title-button" data-place-info="${index}">${escapeHTML(place.name)}</button>${!editingPlaces ? `<button class="favorite-btn ${isFavorite(place.id) ? 'active' : ''}" data-place-favorite="${index}" aria-label="お気に入り${isFavorite(place.id) ? 'を解除' : 'に追加'}">♥</button>` : ''}</div>${renderPlaceInformationStatus(place)}<div class="place-expanded-content"><div class="star-rating list-star-rating" role="radiogroup" aria-label="${escapeHTML(place.name)}の優先度">${[1,2,3,4,5].map(value => `<button type="button" data-priority-index="${index}" data-value="${value}" class="${value <= priority ? 'filled' : ''}" aria-label="優先度${value}" aria-checked="${value === priority}">${value <= priority ? '★' : '☆'}</button>`).join('')}<span>${priority}/5</span></div><span class="place-duration">目安の所要時間：${escapeHTML(place.duration || '未定')}</span>${renderVisitCondition(place, index)}${place.address ? `<span>${escapeHTML(place.address)}</span>` : ''}</div></div><div class="place-row-actions"><button type="button" class="place-info-button" data-place-open="${index}" aria-label="${escapeHTML(place.name)}の情報を表示" title="${escapeHTML(place.name)}の詳細"><span class="information-glyph" aria-hidden="true">i</span></button>${editingPlaces ? `<button class="delete-place" data-index="${index}" aria-label="${escapeHTML(place.name)}を削除" title="削除">🗑</button>` : `<button type="button" class="small-btn add-place ${scheduled ? 'is-added' : ''}" data-index="${index}" aria-label="${escapeHTML(place.name)}${scheduled ? 'を行きたい場所に戻す' : 'を選択日に追加'}" title="${scheduled ? 'クリックすると行きたい場所へ戻す' : '選択日に追加'}">${addedLabel}</button>`}</div></div>`;
  }).join('') : '<div class="empty-state">行きたい場所はまだありません。「＋ 行きたい場所を追加」から登録できます。</div>';
  document.querySelectorAll('[data-google-place-info]').forEach(button=>button.onclick=()=>openGooglePlaces(button.dataset.googlePlaceInfo,true));
  document.querySelectorAll('[data-place-lookup]').forEach(button=>button.onclick=()=>openPlaceSearch(button.dataset.placeLookup));
  document.querySelectorAll('[data-place-info]').forEach(button => button.onclick = event => {
    if (isMobileUI() || event.detail === 0) openPlaceInfo(wishPlaces[Number(button.dataset.placeInfo)].id);
  });
  document.querySelectorAll('[data-place-open]').forEach(button => button.onclick = () => openPlaceInfo(wishPlaces[Number(button.dataset.placeOpen)].id));
  document.querySelectorAll('.place-row').forEach(row => row.ondblclick = event => {
    if (isMobileUI() || editingPlaces || event.target.closest('input,select,label,a,button:not(.place-title-button)')) return;
    event.preventDefault();
    addWishPlace(Number(row.dataset.placeIndex), activeDay);
  });
  document.querySelectorAll('[data-priority-index]').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const index = Number(button.dataset.priorityIndex);
    wishPlaces[index].priority = Number(button.dataset.value);
    save();
    renderPlaces();
    showSaved(`優先度を${button.dataset.value}に変更しました`);
  });
  document.querySelectorAll('.wish-rule').forEach(select => select.onchange = () => {
    const place = wishPlaces[Number(select.dataset.index)];
    place.visitRule = select.value;
    if (place.visitRule === 'auto') place.conditionDate = '';
    save(); renderPlaces();
  });
  document.querySelectorAll('.wish-condition-date').forEach(select => select.onchange = () => {
    const place = wishPlaces[Number(select.dataset.index)];
    place.conditionDate = select.value;
    save();
  });
  document.querySelectorAll('[data-place-details]').forEach(button => button.onclick = () => openWishPlaceEditor(wishPlaces[Number(button.dataset.placeDetails)].id));
  document.querySelectorAll('[data-planner-flag]').forEach(input => input.onchange = () => { wishPlaces[Number(input.dataset.index)][input.dataset.plannerFlag] = input.checked; save(); });
  document.querySelectorAll('.add-place').forEach(button => button.onclick = () => {
    const place = wishPlaces[Number(button.dataset.index)];
    const scheduledIndex = schedule.findIndex(item => item.id === place.id);
    if (scheduledIndex >= 0) removeFromSchedule(scheduledIndex); else addWishPlace(Number(button.dataset.index));
  });
  document.querySelectorAll('[data-place-favorite]').forEach(button => button.onclick = event => { event.stopPropagation(); toggleFavorite(wishPlaces[Number(button.dataset.placeFavorite)]); });
  document.querySelectorAll('.delete-place').forEach(button => button.onclick = () => {
    const index = Number(button.dataset.index);
    const place = wishPlaces[index];
    if (!window.confirm(`「${place.name}」を行きたい場所から削除しますか？`)) return;
    wishPlaces.splice(index, 1);
    save();
    renderPlaces();
    showSaved('行きたい場所から削除しました');
  });
  document.querySelectorAll('.place-row[draggable="true"]').forEach(row => {
    row.ondragstart = event => {
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData('application/x-tripflow-place', row.dataset.placeIndex);
      row.classList.add('dragging');
      document.querySelector('.itinerary-panel').classList.add('wish-drop-ready');
    };
    row.ondragend = () => {
      row.classList.remove('dragging');
      document.querySelectorAll('.wish-drop-target,.wish-drop-ready').forEach(element => element.classList.remove('wish-drop-target', 'wish-drop-ready'));
    };
    const handle = row.querySelector('.place-drag-handle');
    let touchTarget = null;
    const clearTouchDrag = () => {
      row.classList.remove('dragging');
      document.querySelectorAll('.wish-drop-target,.wish-drop-ready').forEach(element => element.classList.remove('wish-drop-target', 'wish-drop-ready'));
      touchTarget = null;
    };
    handle.onpointerdown = event => {
      if (event.pointerType !== 'touch') return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      row.classList.add('dragging');
      itineraryPanel.classList.add('wish-drop-ready');
    };
    handle.onpointermove = event => {
      if (event.pointerType !== 'touch' || !row.classList.contains('dragging')) return;
      document.querySelectorAll('.wish-drop-target').forEach(element => element.classList.remove('wish-drop-target'));
      const hovered = document.elementFromPoint(event.clientX, event.clientY);
      touchTarget = hovered?.closest('.day, .itinerary-panel') || null;
      touchTarget?.classList.add('wish-drop-target');
    };
    handle.onpointerup = event => {
      if (event.pointerType !== 'touch' || !row.classList.contains('dragging')) return;
      const day = touchTarget?.classList.contains('day') ? Number(touchTarget.dataset.day) : activeDay;
      const shouldAdd = Boolean(touchTarget);
      clearTouchDrag();
      if (shouldAdd) addWishPlace(Number(row.dataset.placeIndex), day);
    };
    handle.onpointercancel = clearTouchDrag;
  });
}

function googleMapsUrl(route) {
  if (!route.mode || route.points.length < 2) return '';
  const origin = route.points[0];
  const destination = route.points.at(-1);
  const waypoints = route.points.slice(1, -1).map(point => `${point.lat},${point.lng}`).join('|');
  const googleMode = ['train', 'bus', 'ferry'].includes(route.mode) ? 'transit' : route.mode === 'taxi' ? 'driving' : route.mode;
  const params = new URLSearchParams({ api: '1', origin: `${origin.lat},${origin.lng}`, destination: `${destination.lat},${destination.lng}`, travelmode: googleMode });
  if (waypoints) params.set('waypoints', waypoints);
  return `https://www.google.com/maps/dir/?${params}`;
}

function segmentGoogleMapsUrl(previous, current) {
  const route = dayRoutes[activeDay];
  if (!route) return '';
  const findPoint = item => route.points.find(point => point.id === item.id)
    || route.points.find(point => point.name === item.location || point.name === item.title);
  const origin = findPoint(previous);
  const destination = findPoint(current);
  if (!origin || !destination) return '';
  const mode = effectiveSegmentMode(route, origin, destination);
  if (!mode) return '';
  const googleMode = ['train', 'bus', 'ferry'].includes(mode) ? 'transit' : mode === 'taxi' ? 'driving' : mode;
  const params = new URLSearchParams({ api: '1', origin: `${origin.lat},${origin.lng}`, destination: `${destination.lat},${destination.lng}`, travelmode: googleMode });
  return `https://www.google.com/maps/dir/?${params}`;
}

function routePointKey(point) { return point?.id || point?.name || ''; }
function segmentKey(from, to) { return `${routePointKey(from)}::${routePointKey(to)}`; }
function effectiveSegmentMode(route, from, to) {
  const value = route?.segmentModes?.[segmentKey(from, to)];
  return value === 'review' ? '' : value || route?.mode || '';
}
function segmentModeOptions(route, from, to) {
  const selected = route?.segmentModes?.[segmentKey(from, to)] || '';
  const defaultLabel = { driving: '車・レンタカー', taxi: 'タクシー', train: '電車', bus: 'バス', ferry: '船', walking: '徒歩', bicycling: '自転車' }[route?.mode] || '未設定';
  const options = [['review', '要確認'], ['', `一日の設定（${defaultLabel}）`], ['driving', '車・レンタカー'], ['taxi', 'タクシー'], ['train', '電車'], ['bus', 'バス'], ['ferry', '船'], ['walking', '徒歩'], ['bicycling', '自転車']];
  return options.map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('');
}
function segmentModeMenuOptions(route, from, to) {
  const selected = route?.segmentModes?.[segmentKey(from, to)] || '';
  const options = [['review', '↳', '要確認'], ['', '↩', '一日の基本設定'], ['driving', '🚗', '車・レンタカー'], ['taxi', '🚕', 'タクシー'], ['train', '🚆', '電車'], ['bus', '🚌', 'バス'], ['ferry', '⛴️', '船'], ['walking', '🚶', '徒歩'], ['bicycling', '🚲', '自転車']];
  return options.map(([value, icon, label]) => `<button type="button" class="segment-mode-option ${selected === value ? 'active' : ''}" data-segment-mode-value="${value}"><span>${icon}</span>${label}</button>`).join('');
}

function fitPoints(points) {
  const valid = points.filter(TripGeo.valid);
  if (!valid.length) { map.setView([36.2, 138.2], 5); return; }
  if (valid.length === 1) { map.setView([valid[0].lat,valid[0].lng],13); return; }
  map.fitBounds(L.latLngBounds(valid.map(point => [point.lat, point.lng])), { padding: [32, 32], maxZoom:14 });
}

function updateMapViewport(points) {
  if (mapViewTripId !== activeTripId) { mapViewTripId = activeTripId; mapViewManual = false; }
  if (!mapViewManual) fitPoints(points);
}

function formatRouteDuration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}時間${rest ? `${rest}分` : ''}` : `${rest}分`;
}

function isScheduledMapSegment(day, from, to) {
  const entries = schedule.filter(item => item.day === day);
  if (String(from.id).startsWith('departure-')) return entries[0]?.id === to.id;
  return entries.some((item, index) => item.id === from.id && entries[index + 1]?.id === to.id);
}

async function fetchRoadRoute(day, route, requestId) {
  if (route.points.length < 2) return;
  const segments = route.points.slice(0, -1).map((from, index) => {
    const to = route.points[index + 1];
    return { from, to, key: segmentKey(from, to), mode: effectiveSegmentMode(route, from, to) };
  });
  const roadSegments = segments.filter(segment => ['driving', 'taxi'].includes(segment.mode) && isScheduledMapSegment(day, segment.from, segment.to));
  if (!roadSegments.length) return;
  route.roadSegmentCache ||= {};
  route.legMetrics = {};
  const status = document.querySelector('#routeStatus');
  status.textContent = `${roadSegments.length}区間の道路経路を取得中…`;
  const results = await Promise.all(roadSegments.map(async segment => {
    const fingerprint = `${segment.mode}:${segment.from.lng},${segment.from.lat};${segment.to.lng},${segment.to.lat}`;
    const cached = route.roadSegmentCache[segment.key];
    if (cached?.fingerprint === fingerprint) return { ...segment, result: cached };
    try {
      const coordinates = `${segment.from.lng},${segment.from.lat};${segment.to.lng},${segment.to.lat}`;
      const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=simplified&geometries=geojson&steps=false`);
      if (!response.ok) return null;
      const data = await response.json();
      const found = data.routes?.[0];
      if (data.code !== 'Ok' || !found?.geometry?.coordinates) return null;
      const result = { fingerprint, geometry: found.geometry.coordinates, distanceMeters: found.distance, durationSeconds: found.duration };
      route.roadSegmentCache[segment.key] = result;
      return { ...segment, result };
    } catch { return null; }
  }));
  if (requestId !== routeRequestSequence || day !== activeDay) return;
  let totalDistance = 0;
  let totalDuration = 0;
  let successCount = 0;
  results.filter(Boolean).forEach(({ key, mode, result }) => {
    successCount += 1;
    totalDistance += result.distanceMeters;
    totalDuration += result.durationSeconds;
    route.legMetrics[key] = { distanceMeters: result.distanceMeters, durationSeconds: result.durationSeconds, mode };
    L.polyline(result.geometry.map(([lng, lat]) => [lat, lng]), { color: mode === 'taxi' ? '#76549a' : '#16734f', weight: 5, opacity: .82, lineJoin: 'round' }).addTo(routeLayer);
  });
  const unrenderedCount = segments.length - roadSegments.length;
  status.textContent = successCount ? `道路経路 ${successCount}区間を取得済み${unrenderedCount ? ` · その他${unrenderedCount}区間は外部地図で確認` : ''}` : '経路を取得できませんでした · Googleマップで確認できます';
  document.querySelector('#routeMetrics').textContent = successCount ? `時間の目安 ${formatRouteDuration(totalDuration)} · ${(totalDistance / 1000).toFixed(1)}km（車・タクシー区間）` : '時間・距離：未取得';
  renderTimeline();
}

function renderMap(day = activeDay) {
  activeDay = day;
  const googleSnapshot=planningSnapshot();
  const usingGoogle=GooglePositions.linked(googleSnapshot);
  document.querySelector('#realMap').hidden=usingGoogle;document.querySelector('#googleTripMap').hidden=!usingGoogle;
  if(usingGoogle){routeRequestSequence++;markerLayer.clearLayers();routeLayer.clearLayers();markerByPointId.clear();
    document.querySelector('#mapTitle').textContent='登録した場所と宿泊先';
    document.querySelector('#routeStatus').textContent='Googleで選んだ位置を利用 · 実経路はGoogleマップで確認';
    document.querySelector('#routeMetrics').textContent='移動時間・距離・料金は目安／未取得';
    transportMode.value=dayRoutes[day]?.mode||'';navigationLink.classList.add('hidden');
    GoogleMapView.render('googleTripMapContent',googleMapPoints(googleSnapshot));return;
  }
  const route = dayRoutes[day] || { mode: '', points: [] };
  route.legMetrics = {};
  markerLayer.clearLayers();
  routeLayer.clearLayers();
  markerByPointId.clear();
  route.points.forEach((point, index) => {
    if (!TripGeo.valid(point) || wishPlaces.some(place=>place.id===point.id&&place.positionUnresolved)) return;
    const icon = L.divIcon({ className: '', html: `<div class="map-marker">${index + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
    const scheduled = schedule.find(item => item.id === point.id && item.day === day);
    const details = scheduled ? `<div class="map-popup"><b>${index + 1}. ${scheduled.title}</b><span>${scheduled.time}</span>${scheduled.address ? `<span>${scheduled.address}</span>` : ''}</div>` : `<div class="map-popup"><b>${index + 1}. ${point.name}</b><span>予定の詳細は未設定</span></div>`;
    const marker = L.marker([point.lat, point.lng], { icon }).bindPopup(details).addTo(markerLayer);
    if (point.id) {
      markerByPointId.set(point.id, marker);
      marker.on('click', () => focusSchedule(point.id, false));
    }
  });
  const shownIds = new Set(route.points.filter(TripGeo.valid).map(p=>p.id));
  const registered = allMapPoints();
  registered.filter(point=>!shownIds.has(point.id)).forEach(point=>{
    const icon = L.divIcon({className:'',html:'<div class="map-marker map-marker-candidate">•</div>',iconSize:[24,24],iconAnchor:[12,12]});
    const marker = L.marker([point.lat,point.lng],{icon}).bindPopup(`<div class="map-popup"><b>${escapeHTML(point.name || '登録した場所')}</b><span>${point.candidate ? '行きたい場所' : '別日の予定'}</span></div>`).addTo(markerLayer);
    markerByPointId.set(point.id,marker);
  });
  document.querySelector('#mapTitle').textContent = route.points.length ? route.points.map(point => point.name).join(' → ') : registered.length ? `${registered[0].name}${registered.length > 1 ? ` ほか${registered.length - 1}件` : ''}` : '場所を登録するとピンを表示します';
  transportMode.value = route.mode;
  const status = document.querySelector('#routeStatus');
  document.querySelector('#routeMetrics').textContent = '距離・時間・料金：未取得';
  const hasConfiguredMode = Boolean(route.mode || Object.values(route.segmentModes || {}).some(Boolean));
  if (hasConfiguredMode) {
    const supportsRoadRoute = route.points.slice(0, -1).some((point, index) => isScheduledMapSegment(day, point, route.points[index + 1]) && ['driving', 'taxi'].includes(effectiveSegmentMode(route, point, route.points[index + 1])));
    status.textContent = supportsRoadRoute ? '道路に沿った経路を取得中…' : 'アプリ内経路は未取得 · Googleマップで確認できます';
    const wholeRouteUrl = googleMapsUrl(route);
    if (wholeRouteUrl) { navigationLink.href = wholeRouteUrl; navigationLink.classList.remove('hidden'); }
    else { navigationLink.removeAttribute('href'); navigationLink.classList.add('hidden'); }
    if (supportsRoadRoute) {
      const requestId = ++routeRequestSequence;
      fetchRoadRoute(day, route, requestId);
    } else routeRequestSequence += 1;
  } else {
    routeRequestSequence += 1;
    status.textContent = '移動手段未設定 · 目的地のピンのみ表示';
    navigationLink.removeAttribute('href');
    navigationLink.classList.add('hidden');
  }
  updateMapViewport(registered);
}

function departureForDay(day = activeDay) {
  if (day <= 0) return null;
  const { lodging } = currentOrPreviousLodging(day - 1);
  if (!lodging) return null;
  return { id: `departure-${lodgingDateKey(day)}`, location: lodging.name, title: lodging.name, coordinates: lodging.coordinates || null };
}

function updateMapOrder(day = activeDay) {
  const route = dayRoutes[day];
  const pointById = new Map(route.points.map(point => [point.id, point]));
  const ordered = schedule.filter(item => item.day === day).map(item => pointById.get(item.id)).filter(Boolean);
  const origin = departureForDay(day);
  route.points = origin?.coordinates ? [{ id: origin.id, name: origin.location, ...origin.coordinates }, ...ordered] : ordered;
}

function updateProgress() {
  if (!document.querySelector('#progress') || !document.querySelector('#progressBar')) return;
  const daySchedule = schedule.filter(item => item.day === activeDay);
  const done = daySchedule.filter(item => item.done).length;
  document.querySelector('#progress').textContent = `${done}/${daySchedule.length}`;
  document.querySelector('#progressBar').style.width = `${daySchedule.length ? done / daySchedule.length * 100 : 0}%`;
}

function visitNumber(itemId) {
  const index = dayRoutes[activeDay].points.findIndex(point => point.id === itemId);
  return index >= 0 ? index + 1 : null;
}

function clearScheduleFocus() {
  document.querySelectorAll('.item.map-focused').forEach(item => item.classList.remove('map-focused'));
  document.querySelectorAll('.leaflet-marker-icon.map-marker-focused').forEach(marker => marker.classList.remove('map-marker-focused'));
}

function focusSchedule(itemId, scroll = true) {
  clearScheduleFocus();
  const card = document.querySelector(`.item[data-id="${itemId}"]`);
  if (card) {
    card.classList.add('map-focused');
    if (scroll) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const marker = markerByPointId.get(itemId);
  if (marker) {
    mapViewManual = true;
    map.panTo(marker.getLatLng());
    marker.openPopup();
  }
}

function focusMapFromAddress(itemId) {
  const marker = markerByPointId.get(itemId);
  if (!marker) {
    showSaved('この場所の位置情報はまだ登録されていません');
    return;
  }
  clearScheduleFocus();
  const card = document.querySelector(`.item[data-id="${itemId}"]`);
  card?.classList.add('map-focused');
  mapViewManual = true;
  map.panTo(marker.getLatLng());
  marker.openPopup();
  marker.getElement()?.classList.add('map-marker-focused');
  document.querySelector('.map-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(() => map.invalidateSize(), 350);
}

function moveSchedule(from, to) {
  if (from === to || to < 0 || to >= schedule.length || schedule[from]?.locked || schedule[to]?.locked) return;
  if (schedule[from]?.day !== schedule[to]?.day || schedule.slice(Math.min(from, to), Math.max(from, to) + 1).some(item => item.day === activeDay && item.locked)) { showSaved('固定予定をまたいだ移動はできません'); return; }
  const route = dayRoutes[activeDay];
  const before = new Set(schedule.filter(item => item.day === activeDay).slice(1).map((item, index) => segmentKey(schedule.filter(entry => entry.day === activeDay)[index], item)));
  const [moved] = schedule.splice(from, 1);
  schedule.splice(to, 0, moved);
  const items = schedule.filter(item => item.day === activeDay);
  const after = new Set(items.slice(1).map((item, index) => segmentKey(items[index], item)));
  route.segmentModes ||= {};
  Object.keys(route.segmentModes).forEach(key => { if (!after.has(key)) delete route.segmentModes[key]; });
  after.forEach(key => { if (!before.has(key)) route.segmentModes[key] = 'review'; });
  route.legMetrics = {};
  route.roadSegmentCache = {};
  updateMapOrder(activeDay);
  save();
  renderTimeline();
  renderMap(activeDay);
  showSaved('順番を変更しました');
}

function routeDistanceBetween(previous, current) {
  const route = dayRoutes[activeDay];
  const findPoint = item => route?.points.find(point => point.id === item.id)
    || route?.points.find(point => point.name === item.location || point.name === item.title);
  const from = findPoint(previous);
  const to = findPoint(current);
  if (!from || !to) return null;
  const radians = degrees => degrees * Math.PI / 180;
  const latDistance = radians(to.lat - from.lat);
  const lngDistance = radians(to.lng - from.lng);
  const value = Math.sin(latDistance / 2) ** 2 + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lngDistance / 2) ** 2;
  const directKm = 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
  return Math.max(1, Math.round(directKm * 1.25));
}

function travelTimeBetween(previous, current) {
  const activeRoute = dayRoutes[activeDay];
  const findRoutePoint = item => activeRoute?.points.find(point => point.id === item.id)
    || activeRoute?.points.find(point => point.name === item.location || point.name === item.title);
  const fromPoint = findRoutePoint(previous);
  const toPoint = findRoutePoint(current);
  const mode = effectiveSegmentMode(activeRoute, fromPoint || previous, toPoint || current);
  if (activeRoute?.segmentModes?.[segmentKey(previous, current)] === 'review') return { text: '要確認', minutes: null, distance: '距離 未取得', detail: '移動手段を確認', mode: '' };
  const actualLeg = fromPoint && toPoint ? activeRoute?.legMetrics?.[`${fromPoint.id || fromPoint.name}::${toPoint.id || toPoint.name}`] : null;
  if (actualLeg && actualLeg.mode === mode) return { text: `移動時間 目安 ${Math.max(1, Math.round(actualLeg.durationSeconds / 60))}分`, minutes: Math.max(1, Math.round(actualLeg.durationSeconds / 60)), distance: `距離 ${(actualLeg.distanceMeters / 1000).toFixed(1)}km`, detail: '実際の道路経路', icon: '↳', mode: actualLeg.mode || mode };
  const registeredDistance = String(current.meta || '').match(/([\d.]+)\s*km/i);
  const estimatedDistance = routeDistanceBetween(previous, current);
  const distance = Number.isFinite(Number(current.distanceKm)) ? `${current.distanceKm}km` : registeredDistance ? `${registeredDistance[1]}km` : estimatedDistance ? `約${estimatedDistance}km` : '未取得';
  const registered = Number.isFinite(Number(current.travelMinutes)) ? Number(current.travelMinutes) : Number(String(current.duration || '').match(/移動\s*(\d+)分/)?.[1]);
  if (registered) return { text: `移動時間 目安 ${registered}分`, minutes: registered, distance: `距離 目安 ${distance}`, detail: '', icon: '↳', mode };
  const route = dayRoutes[activeDay];
  if (!mode) return { text: '移動時間 未設定', minutes: null, distance: `距離 目安 ${distance}`, detail: '移動手段を選択', icon: '↳', mode: '' };
  const findPoint = item => route.points.find(point => point.id === item.id)
    || route.points.find(point => point.name === item.location || point.name === item.title);
  const from = findPoint(previous);
  const to = findPoint(current);
  if (!from || !to) return { text: '移動時間 未取得', minutes: null, distance: `距離 目安 ${distance}`, detail: '位置情報が必要です', icon: '↳', mode };
  const radians = degrees => degrees * Math.PI / 180;
  const latDistance = radians(to.lat - from.lat);
  const lngDistance = radians(to.lng - from.lng);
  const value = Math.sin(latDistance / 2) ** 2 + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lngDistance / 2) ** 2;
  const directKm = 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
  const settings = {
    driving: { speed: 32, overhead: 8, label: '車の目安' },
    taxi: { speed: 30, overhead: 10, label: 'タクシーの目安' },
    transit: { speed: 25, overhead: 15, label: '公共交通の目安' },
    train: { speed: 38, overhead: 10, label: '電車の目安' },
    bus: { speed: 24, overhead: 10, label: 'バスの目安' },
    ferry: { speed: 28, overhead: 20, label: '船の目安' },
    walking: { speed: 4.8, overhead: 0, label: '徒歩の目安' },
    bicycling: { speed: 15, overhead: 3, label: '自転車の目安' }
  }[mode];
  const minutes = Math.max(5, Math.round(((directKm * 1.25 / settings.speed * 60) + settings.overhead) / 5) * 5);
  return { text: `移動時間 目安 約${minutes}分`, minutes, distance: `距離 目安 ${distance}`, detail: settings.label, icon: '↳', mode };
}

function travelModeIcon(mode) {
  return { driving: '🚗', taxi: '🚕', train: '🚆', transit: '🚆', bus: '🚌', ferry: '⛴️', walking: '🚶', bicycling: '🚲' }[mode] || '↳';
}

function travelStats(travel, mode) {
  const time = travel.text.replace(/^移動時間\s*/, '');
  const distance = travel.distance.replace(/^距離\s*/, '');
  if (['train', 'transit', 'bus', 'ferry'].includes(mode)) {
    const km = Number(distance.match(/[\d.]+/)?.[0]);
    const pricing = {
      train: { base: 180, perKm: 22 },
      transit: { base: 200, perKm: 20 },
      bus: { base: 220, perKm: 16 },
      ferry: { base: 500, perKm: 55 }
    }[mode];
    const fare = Number.isFinite(km) ? `目安 ¥${Math.round((pricing.base + km * pricing.perKm) / 10) * 10}` : '料金未取得';
    return [time, fare];
  }
  if (mode === 'taxi') {
    const km = Number(distance.match(/[\d.]+/)?.[0]);
    const fare = Number.isFinite(km) ? `目安 ¥${Math.max(600, Math.round((600 + km * 300) / 100) * 100).toLocaleString()}` : '料金未取得';
    return [time, distance, fare];
  }
  if (mode === 'driving') return [time, distance];
  return [time, distance].filter(value => value && value !== '未取得');
}

function stayTimeMinutes(item) {
  if (Number.isFinite(Number(item.stayMinutes))) return Number(item.stayMinutes);
  if (/^移動/.test(String(item.duration || ''))) return 60;
  const parsed = durationMinutes(item.duration);
  return Number.isFinite(parsed) ? parsed : 60;
}

function readableDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours && rest) return `${hours}時間${rest}分`;
  if (hours) return `${hours}時間`;
  return `${rest}分`;
}

function scheduleMetaText(item) {
  const parts = String(item.meta || '').split('·').map(part => part.trim()).filter(Boolean)
    .filter(part => !/^滞在\s*\d+/.test(part) && !/^移動\s*\d+/.test(part))
    .filter(part => !/[🚗🚙🚌🚃🚆🚶🚲]/u.test(part) && !/\d+(?:\.\d+)?\s*km/i.test(part) && !/\d+時間(?:\d+分)?/.test(part))
    .filter(part => part !== item.location && !String(item.purpose || '').includes(part));
  return parts.join(' · ');
}

function temporalState(item, visible) {
  const selectedDate = tripDates()[activeDay];
  const now = new Date();
  if (!selectedDate || isoDate(selectedDate) !== isoDate(now) || !/^\d{2}:\d{2}$/.test(item.time)) return '';
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const timed = visible.map(entry => entry.item).filter(entry => /^\d{2}:\d{2}$/.test(entry.time))
    .map(entry => ({ item: entry, minutes: Number(entry.time.slice(0, 2)) * 60 + Number(entry.time.slice(3, 5)) }))
    .sort((a, b) => a.minutes - b.minutes);
  const next = timed.find(entry => entry.minutes > nowMinutes)?.item;
  const current = [...timed].reverse().find(entry => entry.minutes <= nowMinutes)?.item;
  if (current?.id === item.id) return 'current';
  if (next?.id === item.id) return 'next';
  return '';
}

function timelineTimes(item, previous, travel) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time || '')) return {startMinutes:null,endMinutes:null,startTime:'未定',endTime:'未定'};
  const originalStart = minutesFromTime(item.time);
  const canFollow = previous && Number.isFinite(previous.endMinutes) && Number.isFinite(travel?.minutes);
  const start = item.locked || item.preserveTime || !canFollow ? originalStart : previous.endMinutes + travel.minutes;
  const end = start + stayTimeMinutes(item);
  return {startMinutes:start,endMinutes:end,startTime:timeFromMinutes(start),endTime:timeFromMinutes(end)};
}
function googleItemLink(item){
  const p=wishPlaces.find(p=>p.id===item.id),stay=item.purpose==='宿泊'?currentOrPreviousLodging(item.day).lodging:null;
  const id=stay?.googlePlaceId||p?.googlePlaceId||item.googlePlaceId;
  return GooglePlaceLinks.valid(id)?`<a class="address-link" target="_blank" rel="noopener noreferrer" href="${escapeHTML(GooglePlaceLinks.url(id,item.location||item.title))}">Googleマップで場所を確認</a>`:'';
}
function renderTimeline() {
  refreshPlannerReadiness();
  timeline.classList.toggle('reordering', reorderingSchedule);
  document.querySelector('#reorderScheduleBtn').textContent = reorderingSchedule ? '並べ替え完了' : '並べ替え';
  document.querySelector('#reorderScheduleBtn').setAttribute('aria-pressed', String(reorderingSchedule));
  const visible = schedule.map((item, globalIndex) => ({ item, globalIndex })).filter(entry => entry.item.day === activeDay);
  visible.forEach((entry, index) => {
    const item = entry.item;
    const previous = visible[index - 1];
    const travel = previous ? travelTimeBetween(previous.item, item) : null;
    Object.assign(entry,timelineTimes(item,previous,travel));

  });
  timeline.innerHTML = visible.length ? visible.map(({ item, globalIndex, startTime, endTime }, visibleIndex) => { const number = visitNumber(item.id); const previous = visible[visibleIndex - 1]?.item; const next = visible[visibleIndex + 1]?.item; const state = temporalState(item, visible); return `<div class="item ${state === 'current' ? 'current-slot' : state === 'next' ? 'next-slot' : ''}" draggable="${!item.locked && !isMobileUI()}" data-index="${globalIndex}" data-id="${item.id}"><div class="time">${startTime}${!item.locked ? `<button type="button" class="schedule-reorder-handle" data-reorder-index="${globalIndex}" aria-label="${escapeHTML(item.title)}を並べ替え" title="ドラッグして順番を変更">⠿</button>` : ''}${state ? `<span class="time-status ${state}">${state === 'current' ? '現在' : '次'}</span>` : ''}</div><div class="visit-marker-group"><div class="visit-number" aria-label="地図番号 ${number || 'なし'}">${number || '–'}</div><button type="button" class="lock-schedule ${item.locked ? 'active' : ''}" data-index="${globalIndex}" aria-pressed="${Boolean(item.locked)}" aria-label="${escapeHTML(item.title)}${item.locked ? 'の固定を解除' : 'を固定'}" title="${item.locked ? '固定中：解除する' : '固定する'}"><span aria-hidden="true">${item.locked ? '🔒' : '🔓'}</span></button></div><div class="item-body"><div class="place-title-row"><button type="button" class="schedule-title-button" data-edit-title-index="${globalIndex}" aria-label="${item.title}を編集">${item.title}</button></div><span class="schedule-time-slot">${startTime}〜${endTime}</span>${item.lodgingLatestTime ? `<span class="lodging-deadline">最終到着 ${item.lodgingLatestTime}</span>` : ''}${scheduleMetaText(item) ? `<span>${scheduleMetaText(item)}</span>` : ''}<div class="item-detail-row">${googleItemLink(item) || (item.address ? `<button class="address-link" data-item-id="${item.id}" aria-label="地図で${item.address}を表示">📍 ${item.address}</button>` : '<span class="address-missing">位置情報未登録</span>')}</div></div><div class="item-actions"><button class="favorite-btn ${isFavorite(item.id) ? 'active' : ''}" data-schedule-favorite="${globalIndex}" aria-label="お気に入り${isFavorite(item.id) ? 'を解除' : 'に追加'}">♥</button><button type="button" class="remove-schedule trash-schedule" data-index="${globalIndex}" aria-label="${escapeHTML(item.title)}を行きたい場所に戻す" title="行きたい場所へ戻す" ${item.locked ? 'disabled' : ''}>🗑</button><button class="move-btn" data-move="up" data-index="${globalIndex}" data-target="${visible[visibleIndex - 1]?.globalIndex ?? -1}" aria-label="上へ移動" ${!previous || item.locked || previous.locked ? 'disabled' : ''}>↑</button><button class="move-btn" data-move="down" data-index="${globalIndex}" data-target="${visible[visibleIndex + 1]?.globalIndex ?? -1}" aria-label="下へ移動" ${!next || item.locked || next.locked ? 'disabled' : ''}>↓</button><button class="mobile-edit-schedule edit-schedule" data-index="${globalIndex}" aria-label="予定を編集">✎</button><button class="action-menu-toggle" data-index="${globalIndex}" aria-label="その他の操作" aria-expanded="false">⋮</button><div class="item-menu hidden"><button class="edit-schedule" data-index="${globalIndex}">予定を編集</button>${!item.locked ? `<button class="remove-schedule" data-index="${globalIndex}">予定から外す</button>` : ''}</div></div>${!item.locked ? `<button type="button" class="swipe-return-action" data-index="${globalIndex}" tabindex="-1" aria-label="${escapeHTML(item.title)}を行きたい場所に戻す">候補へ<br>戻す</button>` : ''}</div>`; }).join('') : '<div class="empty-state">この日の予定はまだありません。行きたい場所から追加できます。</div>';
  const departureOrigin = departureForDay(activeDay);
  if (departureOrigin) timeline.insertAdjacentHTML('afterbegin', `<div class="ai-origin">出発地：${escapeHTML(departureOrigin.location)}（前日の宿泊先）${departureOrigin.coordinates ? '' : ' · 位置未取得'}</div>`);
  visible.forEach(({ item, globalIndex }, visibleIndex) => {
    if (visibleIndex === 0) return;
    const travel = travelTimeBetween(visible[visibleIndex - 1].item, item);
    const card = timeline.querySelector(`.item[data-index="${globalIndex}"]`);
    const departure = visible[visibleIndex - 1].endTime;
    const arrival = visible[visibleIndex].startTime;
    const googleUrl = segmentGoogleMapsUrl(visible[visibleIndex - 1].item, item);
    const previousItem = visible[visibleIndex - 1].item;
    const mode = travel.mode;
    const key = segmentKey(previousItem, item);
    card?.insertAdjacentHTML('beforebegin', `<div class="travel-segment"><div class="travel-journey"><strong>${departure}出発</strong><span class="travel-arrow">→</span><strong>${arrival}到着</strong></div><div class="segment-mode-control"><button type="button" class="segment-mode-button" data-segment-key="${key}" aria-label="この区間の移動手段を変更" aria-expanded="false">${travelModeIcon(mode)}</button><div class="segment-mode-menu hidden" data-segment-key="${key}">${segmentModeMenuOptions(dayRoutes[activeDay], previousItem, item)}</div><select class="segment-mode-select" data-segment-key="${key}" aria-label="この区間の移動手段">${segmentModeOptions(dayRoutes[activeDay], previousItem, item)}</select></div>${travelStats(travel, mode).map((value, index) => `<strong class="${index ? 'travel-secondary-stat' : 'travel-primary-stat'}">${value}</strong>`).join('')}${googleUrl ? `<a class="segment-navigation" href="${googleUrl}" target="_blank" rel="noopener noreferrer" aria-label="この区間をGoogleマップで表示"><span class="segment-navigation-label">Googleマップで見る</span><span class="segment-navigation-icon" aria-hidden="true">↗</span></a>` : ''}</div>`);
  });
  const changeSegmentMode = (key, value) => {
    const route = dayRoutes[activeDay];
    route.segmentModes ||= {};
    if (value) route.segmentModes[key] = value;
    else delete route.segmentModes[key];
    route.legMetrics = {};
    save();
    renderMap(activeDay);
    renderTimeline();
    showSaved(value ? 'この区間の移動手段を変更しました' : '一日の基本設定に戻しました');
  };
  document.querySelectorAll('.segment-mode-select').forEach(select => select.onchange = () => changeSegmentMode(select.dataset.segmentKey, select.value));
  document.querySelectorAll('.segment-mode-button').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const menu = button.nextElementSibling;
    const opening = menu.classList.contains('hidden');
    document.querySelectorAll('.segment-mode-menu').forEach(candidate => candidate.classList.add('hidden'));
    document.querySelectorAll('.segment-mode-button').forEach(candidate => candidate.setAttribute('aria-expanded', 'false'));
    menu.classList.toggle('hidden', !opening);
    button.setAttribute('aria-expanded', String(opening));
    if (opening) {
      const availableBelow = window.innerHeight - button.getBoundingClientRect().bottom - 16;
      const upward = availableBelow < 220;
      menu.style.top = upward ? 'auto' : '40px';
      menu.style.bottom = upward ? '40px' : 'auto';
      menu.style.maxHeight = `${Math.max(100, Math.min(360, upward ? button.getBoundingClientRect().top - 16 : availableBelow))}px`;
    }
  });
  document.querySelectorAll('.segment-mode-option').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const menu = button.closest('.segment-mode-menu');
    changeSegmentMode(menu.dataset.segmentKey, button.dataset.segmentModeValue);
  });
  document.querySelectorAll('.item').forEach(card => card.addEventListener('click', event => {
    if (!event.target.closest('.item-menu,.action-menu-toggle')) {
      document.querySelectorAll('.item-menu').forEach(menu => menu.classList.add('hidden'));
      document.querySelectorAll('.action-menu-toggle').forEach(button => button.setAttribute('aria-expanded', 'false'));
    }
    if (!event.target.closest('button,a')) focusSchedule(card.dataset.id);
  }));
  document.querySelectorAll('.check').forEach(button => button.onclick = () => { const index = Number(button.dataset.index); schedule[index].done = !schedule[index].done; if (schedule[index].done) { const record = ensureLibraryPlace(schedule[index]); record.visited = true; record.lastVisited = isoDate(tripDates()[schedule[index].day]); } save(); renderTimeline(); renderLibrary(); showSaved(schedule[index].done ? '行った場所に保存しました' : '完了状態を変更しました'); });
  document.querySelectorAll('[data-schedule-favorite]').forEach(button => button.onclick = event => { event.stopPropagation(); toggleFavorite(schedule[Number(button.dataset.scheduleFavorite)]); });
  document.querySelectorAll('.lock-schedule').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const index = Number(button.dataset.index);
    schedule[index].locked = !schedule[index].locked;
    const locked = schedule[index].locked;
    save();
    renderTimeline();
    showSaved(locked ? '予定を固定しました' : '予定の固定を解除しました');
  });
  document.querySelectorAll('.action-menu-toggle').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const menu = button.nextElementSibling;
    const opening = menu.classList.contains('hidden');
    document.querySelectorAll('.item-menu').forEach(candidate => candidate.classList.add('hidden'));
    document.querySelectorAll('.action-menu-toggle').forEach(candidate => candidate.setAttribute('aria-expanded', 'false'));
    menu.classList.toggle('hidden', !opening);
    button.setAttribute('aria-expanded', String(opening));
  });
  document.querySelectorAll('.remove-schedule,.swipe-return-action').forEach(button => button.onclick = () => removeFromSchedule(Number(button.dataset.index)));
  bindScheduleSwipes();
  document.querySelectorAll('.edit-schedule').forEach(button => button.onclick = () => openScheduleEditor(Number(button.dataset.index)));
  document.querySelectorAll('[data-edit-title-index]').forEach(button => button.onclick = event => {
    event.stopPropagation();
    const index = Number(button.dataset.editTitleIndex);
    if (schedule[index]?.purpose === '宿泊') openLodgingSettings();
    else openScheduleEditor(index);
  });
  document.querySelectorAll('.address-link').forEach(button => button.onclick = event => { event.stopPropagation(); focusMapFromAddress(button.dataset.itemId); });
  document.querySelectorAll('.move-btn').forEach(button => button.onclick = () => moveSchedule(Number(button.dataset.index), Number(button.dataset.target)));
  document.querySelectorAll('.item[draggable="true"]').forEach(item => {
    item.addEventListener('dragstart', event => { event.dataTransfer.setData('text/plain', item.dataset.index); event.dataTransfer.setData('application/x-tripflow-schedule', item.dataset.index); item.classList.add('dragging'); document.querySelector('.places').classList.add('schedule-drop-ready'); });
    item.addEventListener('dragend', () => { item.classList.remove('dragging'); document.querySelector('.places').classList.remove('schedule-drop-ready', 'schedule-drop-target'); });
    item.addEventListener('dragover', event => { event.preventDefault(); item.classList.add('drop-target'); });
    item.addEventListener('dragleave', () => item.classList.remove('drop-target'));
    item.addEventListener('drop', event => { if (!event.dataTransfer.types.includes('application/x-tripflow-schedule')) return; event.preventDefault(); item.classList.remove('drop-target'); moveSchedule(Number(event.dataTransfer.getData('text/plain')), Number(item.dataset.index)); });
  });
  document.querySelectorAll('.schedule-drag-handle').forEach(handle => {
    const item = handle.closest('.item');
    let overPlaces = false;
    const clearTouchDrag = () => { item.classList.remove('dragging'); document.querySelector('.places').classList.remove('schedule-drop-ready', 'schedule-drop-target'); overPlaces = false; };
    handle.onpointerdown = event => { if (event.pointerType !== 'touch') return; event.preventDefault(); handle.setPointerCapture(event.pointerId); item.classList.add('dragging'); document.querySelector('.places').classList.add('schedule-drop-ready'); };
    handle.onpointermove = event => { if (event.pointerType !== 'touch' || !item.classList.contains('dragging')) return; overPlaces = Boolean(document.elementFromPoint(event.clientX, event.clientY)?.closest('.places')); document.querySelector('.places').classList.toggle('schedule-drop-target', overPlaces); };
    handle.onpointerup = event => { if (event.pointerType !== 'touch' || !item.classList.contains('dragging')) return; const shouldRemove = overPlaces; const index = Number(item.dataset.index); clearTouchDrag(); if (shouldRemove) removeFromSchedule(index); };
    handle.onpointercancel = clearTouchDrag;
  });
  document.querySelectorAll('.schedule-reorder-handle').forEach(handle => {
    let targetIndex = null;
    let dragging = false;
    const clear = () => {
      dragging = false;
      timeline.querySelectorAll('.touch-reordering,.touch-drop-target').forEach(card => card.classList.remove('touch-reordering', 'touch-drop-target'));
    };
    handle.onpointerdown = event => {
      if (!reorderingSchedule || !isMobileUI() || event.button !== 0) return;
      event.preventDefault();
      handle.setPointerCapture(event.pointerId);
      dragging = true;
      targetIndex = Number(handle.dataset.reorderIndex);
      handle.closest('.item').classList.add('touch-reordering');
    };
    handle.onpointermove = event => {
      if (!dragging) return;
      event.preventDefault();
      const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('.item');
      if (!target) return;
      const index = Number(target.dataset.index);
      if (schedule[index]?.locked) return;
      timeline.querySelectorAll('.touch-drop-target').forEach(card => card.classList.remove('touch-drop-target'));
      targetIndex = index;
      target.classList.add('touch-drop-target');
    };
    handle.onpointerup = () => {
      if (!dragging) return;
      const from = Number(handle.dataset.reorderIndex);
      clear();
      if (targetIndex !== null) moveSchedule(from, targetIndex);
    };
    handle.onpointercancel = clear;
    handle.onkeydown = event => {
      if (!reorderingSchedule || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const entries = schedule.map((item, index) => ({ item, index })).filter(entry => entry.item.day === activeDay);
      const from = Number(handle.dataset.reorderIndex);
      const position = entries.findIndex(entry => entry.index === from);
      const target = entries[position + (event.key === 'ArrowUp' ? -1 : 1)];
      if (target) moveSchedule(from, target.index);
    };
  });
  updateProgress();
}

document.querySelector('#fitMap').onclick = () => { if(GooglePositions.linked(planningSnapshot())){renderMap(activeDay);return;}mapViewManual = false; fitPoints(allMapPoints()); };
const itineraryPanel = document.querySelector('.itinerary-panel');
itineraryPanel.ondragover = event => {
  if (!event.dataTransfer.types.includes('application/x-tripflow-place')) return;
  event.preventDefault();
  itineraryPanel.classList.add('wish-drop-target');
};
itineraryPanel.ondragleave = event => { if (!itineraryPanel.contains(event.relatedTarget)) itineraryPanel.classList.remove('wish-drop-target'); };
itineraryPanel.ondrop = event => {
  event.preventDefault();
  itineraryPanel.classList.remove('wish-drop-target');
  const draggedIndex = event.dataTransfer.getData('application/x-tripflow-place');
  if (draggedIndex !== '') addWishPlace(Number(draggedIndex), activeDay);
};
const placesPanel = document.querySelector('.places');
placesPanel.ondragover = event => {
  if (!event.dataTransfer.types.includes('application/x-tripflow-schedule')) return;
  event.preventDefault();
  placesPanel.classList.add('schedule-drop-target');
};
placesPanel.ondragleave = event => { if (!placesPanel.contains(event.relatedTarget)) placesPanel.classList.remove('schedule-drop-target'); };
placesPanel.ondrop = event => {
  event.preventDefault();
  placesPanel.classList.remove('schedule-drop-ready', 'schedule-drop-target');
  const draggedIndex = event.dataTransfer.getData('application/x-tripflow-schedule');
  if (draggedIndex !== '') removeFromSchedule(Number(draggedIndex));
};
transportMode.onchange = () => { dayRoutes[activeDay].mode = transportMode.value; save(); renderMap(activeDay); renderTimeline(); showSaved('移動手段を変更しました'); };
document.addEventListener('click', event => {
  if (event.target.closest('.segment-mode-control')) return;
  document.querySelectorAll('.segment-mode-menu').forEach(menu => menu.classList.add('hidden'));
  document.querySelectorAll('.segment-mode-button').forEach(button => button.setAttribute('aria-expanded', 'false'));
});
ensurePlannerData();
importPublishedOkinawaItinerary();
renderPlannerSettings();
ensureDayRoutes();
updateMapOrder(0);
syncPlaceLibrary();
renderTripInfo();
renderDaysNav();
renderPlaces();
renderLibrary();
selectDay(0);
document.querySelectorAll('.library-filter').forEach(button => button.onclick = () => { libraryFilter = button.dataset.filter; renderLibrary(); });
window.setInterval(() => renderTimeline(), 60000);

const replanModal = document.querySelector('#replanModal');
const proposalModal = document.querySelector('#proposalModal');
const tripEditModal = document.querySelector('#tripEditModal');
const placeEditModal = document.querySelector('#placeEditModal');
const scheduleEditModal = document.querySelector('#scheduleEditModal');
const scheduleActionsModal = document.querySelector('#scheduleActionsModal');
const tripListModal = document.querySelector('#tripListModal');
const lodgingModal = document.querySelector('#lodgingModal');
const scheduleActionTarget = document.querySelector('#scheduleActionTarget');
let selectedReplanDelay = null;
let replanOriginIndex = null;
let pendingReplanChanges = [];
let creatingTrip = false;

function refreshWholeTripView(persist = true) {
  activeDay = 0;
  reorderingSchedule = false;
  importPublishedOkinawaItinerary();
  ensurePlannerData();
  renderPlannerSettings();
  ensureDayRoutes();
  if (persist) save();
  renderTripInfo();
  renderDaysNav();
  renderPlaces();
  renderLibrary();
  selectDay(0);
}

function switchTrip(id) {
  if (id === activeTripId) { tripListModal.classList.add('hidden'); return; }
  save();
  const record = tripRecords.find(candidate => candidate.id === id);
  if (!record) return;
  activeTripId = record.id;
  plannerUndo = clone(record.plannerUndo || null);
  aiProposal = null;
  trip = { ...defaultTrip, ...clone(record.trip) };
  schedule = clone(record.schedule || []);
  wishPlaces = clone(record.wishPlaces || []);
  placeLibrary = clone(record.placeLibrary || []);
  dayRoutes = clone(record.dayRoutes || []);
  save();
  refreshWholeTripView();
  tripListModal.classList.add('hidden');
  showSaved(`${trip.name}に切り替えました`);
}

function renderTripList() {
  const list = document.querySelector('#tripList');
  list.innerHTML = tripRecords.map(record => {
    const info = record.id === activeTripId ? trip : record.trip;
    const active = record.id === activeTripId;
    return `<div class="trip-list-item ${active ? 'active' : ''}"><button class="trip-switch" data-trip-id="${record.id}"><b>${info.name}</b><span>${info.startDate.replaceAll('-', '/')} — ${info.endDate.replaceAll('-', '/')}</span>${active ? '<small>現在の旅行</small>' : ''}</button><div class="trip-list-actions"><button data-duplicate-trip="${record.id}" aria-label="旅行を複製">複製</button><button data-delete-trip="${record.id}" aria-label="旅行を削除" ${tripRecords.length === 1 ? 'disabled' : ''}>削除</button></div></div>`;
  }).join('');
  list.querySelectorAll('[data-trip-id]').forEach(button => button.onclick = () => switchTrip(button.dataset.tripId));
  list.querySelectorAll('[data-duplicate-trip]').forEach(button => button.onclick = () => {
    save();
    const source = tripRecords.find(record => record.id === button.dataset.duplicateTrip);
    if (!source) return;
    const copy = clone(source);
    copy.id = `trip-${Date.now()}`;
    copy.plannerUndo = null;
    copy.trip.name = `${copy.trip.name}（コピー）`;
    copy.updatedAt = new Date().toISOString();
    tripRecords.push(copy);
    localStorage.setItem('tripflow-trips', JSON.stringify(tripRecords));
    renderTripList();
  });
  list.querySelectorAll('[data-delete-trip]').forEach(button => button.onclick = () => {
    if (tripRecords.length === 1) return;
    const record = tripRecords.find(candidate => candidate.id === button.dataset.deleteTrip);
    if (!record || !window.confirm(`「${record.trip.name}」を削除しますか？`)) return;
    const deletingActive = record.id === activeTripId;
    tripRecords = tripRecords.filter(candidate => candidate.id !== record.id);
    if (deletingActive) {
      const next = tripRecords[0];
      activeTripId = next.id;
      plannerUndo = clone(next.plannerUndo || null);
      trip = clone(next.trip);
      schedule = clone(next.schedule || []);
      wishPlaces = clone(next.wishPlaces || []);
      placeLibrary = clone(next.placeLibrary || []);
      dayRoutes = clone(next.dayRoutes || []);
      save();
      refreshWholeTripView();
    } else localStorage.setItem('tripflow-trips', JSON.stringify(tripRecords));
    renderTripList();
  });
}

document.querySelector('#tripListBtn').onclick = () => { save(); renderTripList(); tripListModal.classList.remove('hidden'); };
document.querySelector('#closeTripList').onclick = () => tripListModal.classList.add('hidden');
function openNewTrip() {
  creatingTrip = true;
  const today = new Date();
  const end = new Date(today); end.setDate(end.getDate() + 2);
  document.querySelector('#tripEditModal h2').textContent = '新しい旅行を作成';
  document.querySelector('#saveTripEdit').textContent = '次へ：行きたい場所';
  document.querySelector('#tripNameInput').value = '';
  document.querySelector('#tripStartInput').value = isoDate(today);
  document.querySelector('#tripEndInput').value = isoDate(end);
  document.querySelector('#tripCurrencyInput').value = 'JPY';
  document.querySelector('#tripEditError').textContent = '';
  tripListModal.classList.add('hidden');
  tripEditModal.classList.remove('hidden');
}
document.querySelector('#newTripBtn').onclick = openNewTrip;
document.querySelector('#newTripQuickBtn').onclick = openNewTrip;

function lodgingDateKey(day = activeDay) { return isoDate(tripDates()[day]); }
function currentOrPreviousLodging(day = activeDay) {
  const date = lodgingDateKey(day);
  const key = Object.keys(trip.lodgings || {}).filter(key => key <= date).sort().at(-1);
  const lodging = trip.lodgings?.[key];
  return { lodging: lodging?.disabled ? null : lodging || null, inherited: Boolean(key && key !== date) };
}

function syncLodgingSchedules() {
  tripDates().forEach((date, day) => {
    const id = `lodging-${isoDate(date)}`;
    const { lodging, inherited } = currentOrPreviousLodging(day);
    const existing = schedule.find(item => item.id === id);
    const route = dayRoutes[day];
    if (!route) return;
    const previousPoint = route.points.find(point => point.id === id);
    if (lodging && !lodging.coordinates && previousPoint && existing?.location === lodging.name && existing?.address === lodging.address) lodging.coordinates = { lat: previousPoint.lat, lng: previousPoint.lng };
    schedule = schedule.filter(item => item.id !== id);
    route.points = route.points.filter(point => point.id !== id);
    if (lodging) {
      const item = { ...existing, id, day, time: lodging.arrivalTime || '19:00', title: `${lodging.name}へ到着・宿泊`, location: lodging.name, address: lodging.address || '', duration: '60分', stayMinutes: 60, purpose: '宿泊', googlePlaceId:lodging.googlePlaceId||undefined, meta: `${inherited ? '連泊 · ' : ''}${lodging.checkInTime ? `チェックイン ${lodging.checkInTime}以降` : '宿泊先'}`, locked: existing?.locked ?? false, preserveTime: true, lodgingLatestTime: lodging.latestArrivalTime || '' };
      const last = schedule.reduce((value, entry, index) => entry.day === day ? index : value, -1);
      schedule.splice(last + 1, 0, item);
      const point = (lodging.googlePlaceId?googlePositionCache.get(lodging.googlePlaceId):lodging.coordinates) || (existing?.location === lodging.name && existing?.address === lodging.address ? previousPoint : null);
      if (point) route.points.push({ ...point, id, name: lodging.name });
    }
    updateMapOrder(day);
  });
}
function lodgingRangeOptions() {
  return { mode: document.querySelector('input[name="lodgingScope"]:checked').value, start: document.querySelector('#lodgingStartDate').value, end: document.querySelector('#lodgingEndDate').value, includeFinalNight: document.querySelector('#lodgingFinalNight').checked };
}
function lodgingFormDraft() {
  const clean = id => document.querySelector(id).value.trim().replace(/[<>&"]/g, '');
  return { name: clean('#lodgingNameInput'), address: clean('#lodgingAddressInput'), checkInTime: clean('#lodgingCheckInInput'), arrivalTime: clean('#lodgingArrivalInput'), latestArrivalTime: clean('#lodgingLatestInput'), currency: 'JPY' };
}
let lodgingDateDraft = null;
function reviewLodgingRange(removing = false) {
  const options = lodgingRangeOptions();
  const start = document.querySelector('#lodgingStartDate'), end = document.querySelector('#lodgingEndDate');
  if (options.mode === 'all') {
    lodgingDateDraft ||= { start:start.value, end:end.value };
    start.value = trip.startDate;
    end.value = options.includeFinalNight ? LodgingRules.nextDate(trip.endDate) : trip.endDate;
  } else if (lodgingDateDraft) {
    start.value = lodgingDateDraft.start; end.value = lodgingDateDraft.end;
    lodgingDateDraft = null;
    options.start = start.value; options.end = end.value;
  }
  start.disabled = end.disabled = options.mode === 'all';
  document.querySelector('#lodgingFinalNightLabel').hidden = options.mode !== 'all';
  const draft = removing ? { disabled: true } : lodgingFormDraft();
  try {
    const result = LodgingRules.apply(trip, draft, options);
    const key = JSON.stringify({ options, draft, before: trip.lodgings });
    if (key !== lodgingReviewKey) { document.querySelector('#lodgingConfirmOverwrite').checked = false; lodgingReviewKey = key; }
    document.querySelector('#lodgingRangePreview').innerHTML = `<b>${removing ? '解除する宿泊日' : '適用する宿泊日'}：${result.dates.map(date => date.replaceAll('-', '/')).join('、')}</b><p>チェックアウト：${result.end.replaceAll('-', '/')}（この日の設定は変更しません）</p>${result.conflicts.length ? `<p>変更される既存設定</p><ul>${result.conflicts.map(entry => `<li>${entry.date}：${escapeHTML(entry.lodging.name)}</li>`).join('')}</ul>` : ''}`;
    document.querySelector('#lodgingOverwriteLabel').hidden = !result.conflicts.length;
    return result;
  } catch (error) {
    document.querySelector('#lodgingRangePreview').textContent = error.message;
    document.querySelector('#lodgingOverwriteLabel').hidden = true;
    return null;
  }
}
function openLodgingSettings() {
  const date = tripDates()[activeDay];
  const { lodging, inherited } = currentOrPreviousLodging(activeDay);
  lodgingEditSession++;
  cancelLodgingGoogleSearch();lodgingGoogleDraft=lodging?.googlePlaceId?{id:lodging.googlePlaceId,query:lodging.name}:null;
  document.querySelector('#lodgingGoogleStatus').textContent=lodgingGoogleDraft?'Googleで選択済みです。位置は予定作成に引き継ぎます。':'ホテル名を入力するとGoogleで候補を検索します。';
  document.querySelector('#lodgingGoogleRetry').hidden=true;
  document.querySelector('#lodgingGoogleResults').hidden=true;
  document.querySelector('#lodgingGoogleCandidates').innerHTML='';
  document.querySelector('#lodgingTargetDate').textContent = `${displayDate(date)}${inherited ? '（連泊の設定があります）' : ''}`;
  document.querySelector('#lodgingNameInput').value = lodging?.name || '';
  document.querySelector('#lodgingAddressInput').value = lodging?.address || '';
  document.querySelector('#lodgingCheckInInput').value = lodging?.checkInTime || '';
  document.querySelector('#lodgingArrivalInput').value = lodging?.arrivalTime || '19:00';
  document.querySelector('#lodgingLatestInput').value = lodging?.latestArrivalTime || '21:00';
  const savedRange = lodging?.stayRange;
  document.querySelectorAll('input[name="lodgingScope"]').forEach(input => { input.checked = input.value === (savedRange?.mode || 'dates'); });
  document.querySelector('#lodgingFinalNight').checked = Boolean(savedRange?.includeFinalNight);
  const start = document.querySelector('#lodgingStartDate'), end = document.querySelector('#lodgingEndDate');
  start.min = end.min = trip.startDate; start.max = trip.endDate; end.max = LodgingRules.nextDate(trip.endDate);
  start.value = savedRange?.start && savedRange.start >= trip.startDate && savedRange.start <= trip.endDate ? savedRange.start : lodgingDateKey();
  end.value = savedRange?.end && savedRange.end > start.value && savedRange.end <= end.max ? savedRange.end : LodgingRules.nextDate(start.value);
  document.querySelector('#lodgingError').textContent = '';
  document.querySelector('#removeLodging').disabled = false;
  document.querySelector('#lodgingDetails').open = false;
  lodgingDateDraft = null;
  lodgingReviewKey = ''; reviewLodgingRange();
  lodgingModal.classList.remove('hidden');
}
function closeLodgingSettings() {
  lodgingEditSession++;cancelLodgingGoogleSearch(); lodgingModal.classList.add('hidden');
  if(googleCollectionSuspended){
    googleCollectionSuspended=false;
    if(googlePlacesTrip===activeTripId){document.querySelector('#googlePlacesModal').classList.remove('hidden');renderGoogleCollection();document.querySelector('#googlePlacesQuery').focus();}
    else closeGooglePlaces();
  }
}
document.querySelector('#lodgingSettingsBtn').onclick = openLodgingSettings;
document.querySelector('#closeLodging').onclick = closeLodgingSettings;
document.querySelectorAll('#lodgingModal input').forEach(input => { if (input.id !== 'lodgingConfirmOverwrite') { input.addEventListener('input', () => reviewLodgingRange()); input.addEventListener('change', () => reviewLodgingRange()); } });
async function saveLodgingRange(removing = false) {
  const error = document.querySelector('#lodgingError');
  const draft = lodgingFormDraft();
  if (!removing) {
    if (!draft.name) { error.textContent = 'ホテル・宿泊先を入力してください。'; return; }
    if (!draft.arrivalTime) { error.textContent = '到着希望時刻を入力してください。'; return; }
    if (draft.latestArrivalTime && draft.latestArrivalTime < draft.arrivalTime) { error.textContent = '最終到着時刻は到着希望時刻以降にしてください。'; return; }
    if (draft.checkInTime && draft.arrivalTime < draft.checkInTime) { error.textContent = '到着希望時刻はチェックイン可能時刻以降にしてください。'; return; }
  }
  const preview = reviewLodgingRange(removing);
  if (!preview) { error.textContent = '宿泊する日程を確認してください。'; return; }
  if (preview.conflicts.length && !document.querySelector('#lodgingConfirmOverwrite').checked) { error.textContent = '変更対象の既存設定を確認してチェックを入れてください。'; return; }
  const options = lodgingRangeOptions(), session = lodgingEditSession, tripId = activeTripId;
  const fingerprint = PlaceActions.fingerprint(manualPlaceState());
  const saveButton = document.querySelector('#saveLodging'), removeButton = document.querySelector('#removeLodging');
  if (saveButton.disabled || removeButton.disabled) return;
  saveButton.disabled = removeButton.disabled = true;
  try {
    const previous = currentOrPreviousLodging(activeDay).lodging;
    const googleId=lodgingGoogleDraft?.query===draft.name?lodgingGoogleDraft.id:null;
    const reuse = googleId?googlePositionCache.get(googleId):previous?.name === draft.name && previous?.address === draft.address ? previous.coordinates : null;
    saveButton.textContent = !removing && !reuse ? '位置を検索中…' : '保存中…';
    const coordinates = removing ? null : googleId?null:reuse || await geocodeAddress(draft.address, draft.name);
    if (session !== lodgingEditSession || tripId !== activeTripId) return;
    if (fingerprint !== PlaceActions.fingerprint(manualPlaceState())) { error.textContent = '保存中に旅行が変更されました。開き直してください。'; return; }
    const applied = LodgingRules.apply(trip, removing ? { disabled: true } : { ...draft, ...(googleId?{googlePlaceId:googleId}:{}), ...(coordinates ? { coordinates } : {}) }, options);
    const before = manualPlaceState();
    trip = { ...trip, lodgings: applied.lodgings };
    const ids = new Set(applied.dates.map(date => `lodging-${date}`));
    schedule = schedule.filter(item => !ids.has(item.id));
    dayRoutes.forEach(route => { route.points = route.points.filter(point => !ids.has(point.id)); });
    syncLodgingSchedules();
    const affectedDays = tripDates().map(isoDate).map((date, day) => applied.dates.includes(date) || date === applied.end ? day : -1).filter(day => day >= 0);
    affectedDays.forEach(day => {
      const route = dayRoutes[day]; route.legMetrics = {}; route.roadSegmentCache = {}; route.segmentModes ||= {};
      const entries = schedule.filter(item => item.day === day);
      for (let i = 1; i < entries.length; i++) if (entries[i].purpose === '宿泊' || entries[i - 1].purpose === '宿泊') route.segmentModes[segmentKey(entries[i - 1], entries[i])] = 'review';
      if (entries.length && departureForDay(day)) route.segmentModes[`${departureForDay(day).id}::${entries[0].id}`] = 'review';
    });
    try { commitPlannerState(); } catch {
      ({ trip, schedule, wishPlaces, dayRoutes } = before);
      error.textContent = '保存できませんでした。空き容量を確認してください。'; return;
    }
    closeLodgingSettings(); renderTimeline(); renderMap(activeDay); renderPlaces();
    showPlaceAddNotice(removing ? '指定範囲の宿泊設定を解除しました' : `${applied.dates.length}泊の宿泊先を設定しました${!coordinates&&!googleId ? '（位置は未取得）' : ''}`);
  } finally { saveButton.disabled = removeButton.disabled = false; saveButton.textContent = '保存'; }
}
document.querySelector('#saveLodging').onclick = () => saveLodgingRange();
document.querySelector('#removeLodging').onclick = () => saveLodgingRange(true);

function refreshScheduleActionTargets() {
  const entries = schedule.map((item, index) => ({ item, index })).filter(entry => entry.item.day === activeDay);
  scheduleActionTarget.innerHTML = entries.length
    ? entries.map(({ item, index }) => `<option value="${index}">${item.time}　${item.title}</option>`).join('')
    : '<option value="">この日の予定はありません</option>';
  const hasTarget = entries.length > 0;
  document.querySelector('#actionReplanSchedule').disabled = !hasTarget;
}

function closeScheduleActions() { scheduleActionsModal.classList.add('hidden'); }
document.querySelector('#scheduleActionsBtn').onclick = () => openScheduleEditor();
document.querySelector('#closeScheduleActions').onclick = closeScheduleActions;
document.querySelector('#openReplanActions').onclick = () => { refreshScheduleActionTargets(); scheduleActionsModal.classList.remove('hidden'); };
document.querySelector('#actionReplanSchedule').onclick = () => {
  if (appEdition !== 'pro') return;
  const index = Number(scheduleActionTarget.value);
  const item = schedule[index];
  if (!item) return;
  replanOriginIndex = index;
  document.querySelector('#replanOrigin').textContent = `${item.time}「${item.title}」から立て直します`;
  selectedReplanDelay = null;
  document.querySelectorAll('.quick-actions button').forEach(button => { button.classList.remove('selected'); button.setAttribute('aria-pressed', 'false'); });
  document.querySelector('#suggestBtn').disabled = true;
  closeScheduleActions();
  replanModal.classList.remove('hidden');
};
document.querySelector('#closeModal').onclick = () => replanModal.classList.add('hidden');
function minutesFromTime(time) {
  const [hours, minutes] = String(time).split(':').map(Number);
  return (hours * 60) + minutes;
}
function timeFromMinutes(value) {
  const normalized = ((value % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`;
}
function durationMinutes(value) {
  const text = String(value || '');
  const hours = Number(text.match(/([\d.]+)\s*時間/)?.[1] || 0);
  const minutes = Number(text.match(/(\d+)\s*分/)?.[1] || 0);
  return Math.round((hours * 60) + minutes) || Infinity;
}
function buildReplanProposal() {
  const origin = schedule[replanOriginIndex];
  if (!origin || !selectedReplanDelay) return;
  const scope = document.querySelector('input[name="scope"]:checked')?.value || 'remaining';
  const dayOrder = schedule.filter(item => item.day === origin.day);
  const originPosition = dayOrder.findIndex(item => item.id === origin.id);
  let fixedCount = 0;
  let overflowCount = 0;
  pendingReplanChanges = [];
  schedule.forEach((item, index) => {
    const position = item.day === origin.day ? dayOrder.findIndex(candidate => candidate.id === item.id) : -1;
    const isAfterOrigin = item.day > origin.day || (item.day === origin.day && position >= originPosition);
    const inScope = scope === 'trip' ? isAfterOrigin : item.day === origin.day && position >= originPosition;
    if (!inScope) return;
    if (item.locked) { fixedCount += 1; return; }
    if (!/^\d{2}:\d{2}$/.test(item.time)) return;
    const shifted = minutesFromTime(item.time) + selectedReplanDelay;
    const nextDay = item.day + Math.floor(shifted / 1440);
    if (nextDay < 0 || nextDay >= tripDates().length) { overflowCount += 1; return; }
    pendingReplanChanges.push({ index, oldTime: item.time, oldDay: item.day, newTime: timeFromMinutes(shifted), newDay: nextDay, title: item.title });
  });
  const rejectedDays = new Set();
  const candidateByIndex = new Map(pendingReplanChanges.map(change => [change.index, change]));
  tripDates().forEach((date, day) => {
    const lodging = currentOrPreviousLodging(day).lodging;
    if (!lodging?.latestArrivalTime) return;
    let end = 0;
    let previous = null;
    const entries = schedule.map((item, index) => ({ item, change: candidateByIndex.get(index) }))
      .filter(({ item, change }) => (change?.newDay ?? item.day) === day);
    for (const { item, change } of entries) {
      const start = minutesFromTime(change?.newTime || item.time);
      const route = dayRoutes[day];
      const leg = previous && route?.legMetrics?.[segmentKey(previous, item)];
      const travel = previous ? (leg ? Math.ceil(leg.durationSeconds / 60) : null) : 0;
      // Unknown travel cannot certify a changed day as meeting a hard arrival deadline.
      if (previous && travel === null && pendingReplanChanges.some(c => c.oldDay === day || c.newDay === day)) { rejectedDays.add(day); break; }
      const arrival = Math.max(start, end + (travel || 0));
      if ((item.locked && arrival > start) || arrival > minutesFromTime(lodging.latestArrivalTime) || (item.purpose !== '宿泊' && arrival + stayTimeMinutes(item) > minutesFromTime(lodging.latestArrivalTime))) { rejectedDays.add(day); break; }
      end = arrival + stayTimeMinutes(item);
      previous = item;
    }
  });
  pendingReplanChanges = pendingReplanChanges.filter(change => !rejectedDays.has(change.oldDay) && !rejectedDays.has(change.newDay));
  const isEarly = selectedReplanDelay < 0;
  const adjustment = Math.abs(selectedReplanDelay);
  document.querySelector('#proposalTitle').textContent = `${adjustment}分${isEarly ? '早まった' : '遅れた'}場合の変更案`;
  document.querySelector('#proposalSummary').textContent = pendingReplanChanges.length
    ? `${displayDate(tripDates()[origin.day])}の「${origin.title}」を起点に、${pendingReplanChanges.length}件の時刻を調整します。`
    : '変更できる予定がありません。固定予定または旅行期間を確認してください。';
  document.querySelector('#proposalChanges').innerHTML = pendingReplanChanges.length
    ? pendingReplanChanges.map(change => `<div class="proposal-change"><b>${change.title}</b><span>${displayDate(tripDates()[change.oldDay])} ${change.oldTime}</span><i>→</i><strong>${displayDate(tripDates()[change.newDay])} ${change.newTime}</strong></div>`).join('')
    : '<div class="proposal-empty">変更対象がありません</div>';
  const recommendation = document.querySelector('#proposalRecommendation');
  if (isEarly && !currentOrPreviousLodging(origin.day).lodging) {
    const candidate = wishPlaces.filter(place => !place.added)
      .sort((a, b) => priorityValue(a.priority) - priorityValue(b.priority) || durationMinutes(a.duration) - durationMinutes(b.duration))[0];
    if (candidate) {
      const fits = durationMinutes(candidate.duration) <= adjustment;
      recommendation.innerHTML = `<span>空いた時間への追加候補</span><b>${candidate.name}</b><small>優先度 ${'★'.repeat(priorityValue(candidate.priority))}${'☆'.repeat(5 - priorityValue(candidate.priority))} · 目安の所要時間：${candidate.duration}${fits ? ' · 空いた時間内に収まります' : ' · 追加する場合は時間調整が必要です'}</small>`;
      recommendation.classList.remove('hidden');
    } else recommendation.classList.add('hidden');
  } else recommendation.classList.add('hidden');
  const notes = [`✓ 選択した${adjustment}分の${isEarly ? '前倒し' : '遅れ'}を反映`];
  if (rejectedDays.size) notes.push('△ 宿泊の最終到着・固定時刻を守れない日、または移動時間未確認の日は変更案から除外しました');
  if (fixedCount) notes.push(`△ 固定予定 ${fixedCount}件は変更していません`);
  if (overflowCount) notes.push(`△ 旅行期間を越える ${overflowCount}件は変更できません`);
  notes.push('△ 営業時間・交通状況は未確認です');
  document.querySelector('#proposalNote').innerHTML = notes.join('<br>');
  document.querySelector('#approveBtn').disabled = pendingReplanChanges.length === 0;
}
document.querySelector('#suggestBtn').onclick = () => {
  buildReplanProposal();
  replanModal.classList.add('hidden');
  proposalModal.classList.remove('hidden');
};
document.querySelectorAll('.quick-actions button').forEach(button => button.onclick = () => {
  selectedReplanDelay = Number(button.dataset.delay);
  document.querySelectorAll('.quick-actions button').forEach(candidate => {
    const selected = candidate === button;
    candidate.classList.toggle('selected', selected);
    candidate.setAttribute('aria-pressed', String(selected));
  });
  document.querySelector('#suggestBtn').disabled = false;
});
document.querySelector('#closeProposal').onclick = () => proposalModal.classList.add('hidden');
document.querySelector('#approveBtn').onclick = () => {
  const affectedDays = new Set();
  pendingReplanChanges.forEach(change => {
    const item = schedule[change.index];
    if (!item) return;
    affectedDays.add(item.day);
    affectedDays.add(change.newDay);
    if (item.day !== change.newDay) {
      const oldRoute = dayRoutes[item.day];
      const newRoute = dayRoutes[change.newDay];
      const point = oldRoute?.points.find(candidate => candidate.id === item.id);
      if (oldRoute) oldRoute.points = oldRoute.points.filter(candidate => candidate.id !== item.id);
      if (point && newRoute && !newRoute.points.some(candidate => candidate.id === item.id)) newRoute.points.push(point);
    }
    item.time = change.newTime;
    item.preserveTime = true;
    item.day = change.newDay;
  });
  affectedDays.forEach(day => updateMapOrder(day));
  save();
  proposalModal.classList.add('hidden');
  renderDaysNav();
  renderTimeline();
  renderMap(activeDay);
  renderPlaces();
  showSaved(`${pendingReplanChanges.length}件の変更案を反映しました`);
  pendingReplanChanges = [];
};
document.querySelector('#adjustBtn').onclick = () => { proposalModal.classList.add('hidden'); replanModal.classList.remove('hidden'); };
document.querySelector('#editTripBtn').onclick = () => {
  creatingTrip = false;
  document.querySelector('#tripEditModal h2').textContent = '旅行情報を編集';
  document.querySelector('#saveTripEdit').textContent = '保存';
  document.querySelector('#tripNameInput').value = trip.name;
  document.querySelector('#tripStartInput').value = trip.startDate;
  document.querySelector('#tripEndInput').value = trip.endDate;
  document.querySelector('#tripCurrencyInput').value = 'JPY';
  document.querySelector('#tripEditError').textContent = '';
  tripEditModal.classList.remove('hidden');
};
function closeTripEdit() { tripEditModal.classList.add('hidden'); creatingTrip = false; }
document.querySelector('#closeTripEdit').onclick = closeTripEdit;
document.querySelector('#cancelTripEdit').onclick = closeTripEdit;
document.querySelector('#saveTripEdit').onclick = () => {
  const name = document.querySelector('#tripNameInput').value.trim();
  const startDate = document.querySelector('#tripStartInput').value;
  const endDate = document.querySelector('#tripEndInput').value;
  const error = document.querySelector('#tripEditError');
  if (!name) { error.textContent = '旅行名を入力してください。'; return; }
  if (!startDate || !endDate || endDate < startDate) { error.textContent = '終了日は開始日以降にしてください。'; return; }
  const length = Math.floor((new Date(`${endDate}T00:00:00`) - new Date(`${startDate}T00:00:00`)) / 86400000) + 1;
  if (length > 14) { error.textContent = 'プロトタイプでは14日以内で設定してください。'; return; }
  if (creatingTrip) {
    save();
    activeTripId = `trip-${Date.now()}`;
    plannerUndo = null;
    trip = { name, startDate, endDate, transport: '未設定', currency: 'JPY', lodgings: {} };
    schedule = [];
    wishPlaces = [];
    placeLibrary = [];
    dayRoutes = [];
    activeDay = 0;
    ensureDayRoutes();
    save();
    refreshWholeTripView();
    closeTripEdit();
    showSaved('新しい旅行を作成しました');
    openGooglePlaces(null,false,true);
    return;
  }
  trip = { ...trip, name, startDate, endDate, currency: 'JPY', lodgings: trip.lodgings || {} };
  activeDay = 0;
  ensureDayRoutes();
  wishPlaces.forEach(place => { if (place.visitDate < startDate || place.visitDate > endDate) { place.visitDate = ''; place.added = false; } });
  save();
  renderTripInfo();
  renderDaysNav();
  renderPlaces();
  selectDay(0);
  closeTripEdit();
  renderPlannerSettings();
  showSaved('旅行情報を変更しました');
};
document.querySelector('#editPlacesBtn').onclick = () => { editingPlaces = !editingPlaces; renderPlaces(); };
document.querySelector('#addPlaceBtn').onclick = () => openWishPlaceEditor();
document.querySelectorAll('#placePriorityInput button').forEach(button => button.onclick = () => renderPriorityInput(Number(button.dataset.value)));
function closePlaceEdit() { placeEditSession++; placeEditModal.classList.add('hidden'); }
document.querySelector('#closePlaceEdit').onclick = closePlaceEdit;
document.querySelector('#cancelPlaceEdit').onclick = closePlaceEdit;
let placeEditSession = 0;
async function saveWishPlace(continueAdding=false) {
  const text = id => document.querySelector(id).value.trim().replace(/[<>&"]/g, '');
  const name = text('#placeNameInput');
  const error = document.querySelector('#placeEditError');
  if (!name) { error.textContent = '場所名を入力してください。'; return; }
  const openingTime = text('#placeOpenInput'), closingTime = text('#placeCloseInput'), lastEntryTime = text('#placeLastEntryInput');
  if (openingTime && closingTime && closingTime <= openingTime) { error.textContent = '閉店は開店より後にしてください（日付をまたぐ営業は未対応）。'; return; }
  if (lastEntryTime && ((closingTime && lastEntryTime > closingTime) || (openingTime && lastEntryTime < openingTime))) { error.textContent = '最終入場は営業時間内にしてください。'; return; }
  const feeText = text('#placeFeeInput');
  if (feeText && (!Number.isInteger(Number(feeText)) || Number(feeText) < 0 || Number(feeText) > 10000000)) { error.textContent = '料金を0〜10000000円の整数で入力してください。'; return; }
  const currentTripId = activeTripId;
  const id = editingPlaceId;
  const existing = wishPlaces.find(place => place.id === id);
  const address = text('#placeAddressInput');
  const session = placeEditSession, beforeFingerprint = PlaceActions.fingerprint(manualPlaceState());
  const fields = {priority:selectedPlacePriority,duration:text('#placeDurationInput') || '未定',closedWeekdays:[...document.querySelectorAll('.closed-weekdays input:checked')].map(input=>Number(input.value)),category:text('#placeCategoryInput'),environment:text('#placeEnvironmentInput')};
  const button = document.querySelector('#savePlaceEdit');
  if (button.disabled) return;
  button.disabled = true;
  button.textContent = '保存中…';
  document.querySelector('#saveAndContinuePlace').disabled=true;
  try {
    const needsLookup = TripGeo.needsLookup(existing,name,address);
    const coordinates = null;
    if (currentTripId !== activeTripId || session !== placeEditSession || placeEditModal.classList.contains('hidden')) return;
    if (beforeFingerprint !== PlaceActions.fingerprint(manualPlaceState())) { error.textContent='編集中に旅行が変更されました。開き直してください。'; return; }
    const place = TripPlanner.migratePlace({ ...existing, id: id || `place-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`, name, icon: existing?.icon || '📍', ...fields, address, openingTime, closingTime, lastEntryTime, feeJPY: feeText ? Number(feeText) : null });
    if (needsLookup || address !== existing?.address || name !== existing?.name) { delete place.lat; delete place.lng; place.positionUnresolved = true; }
    if (coordinates) { Object.assign(place, coordinates); place.positionUnresolved = false; }
    const before = planningSnapshot();
    if (existing) wishPlaces[wishPlaces.indexOf(existing)] = place; else wishPlaces.push(place);
    schedule.forEach(item=>{if(item.id===place.id){item.location=place.name;if(item.title===existing?.name)item.title=place.name;item.address=place.address;item.duration=place.duration;}});
    dayRoutes.forEach((route,day)=>{
      if(!schedule.some(item=>item.day===day&&item.id===place.id))return;
      route.points=route.points.filter(p=>p.id!==place.id);
      if(TripGeo.valid(place))route.points.push({id:place.id,name:place.name,lat:place.lat,lng:place.lng});
      route.segmentModes ||= {};
      const entries=schedule.filter(item=>item.day===day);
      for(let i=1;i<entries.length;i++)if(entries[i].id===place.id||entries[i-1].id===place.id)route.segmentModes[segmentKey(entries[i-1],entries[i])]='review';
      route.legMetrics={};route.roadSegmentCache={};updateMapOrder(day);
    });
    const record=placeLibrary.find(p=>p.id===place.id);if(record)updateLibraryDetails(record,place);
    try { commitPlannerState(); } catch { ({trip,schedule,wishPlaces,dayRoutes,placeLibrary}=before);error.textContent='保存できませんでした。入力内容を保持しています。';return; }
    renderPlaces(); renderTimeline(); renderMap(activeDay); renderLibrary();
    if(continueAdding)openWishPlaceEditor();else closePlaceEdit();
    enqueuePlaceInformation(place.id);
    showSaved('保存しました。施設情報はバックグラウンドで取得します');
  } finally { button.disabled = false; button.textContent = '保存';document.querySelector('#saveAndContinuePlace').disabled=false; }
}
document.querySelector('#savePlaceEdit').onclick=()=>saveWishPlace(false);
document.querySelector('#saveAndContinuePlace').onclick=()=>saveWishPlace(true);

let scheduleEditorSession = 0;
let scheduleEditorSaving = false;
function openScheduleEditor(index = null) {
  scheduleEditorSession++;
  editingScheduleIndex = Number.isInteger(index) ? index : null;
  const item = editingScheduleIndex === null ? null : schedule[editingScheduleIndex];
  const day = item?.day ?? activeDay;
  document.querySelector('#scheduleModalTitle').textContent = item ? '予定を編集' : '予定を手入力';
  document.querySelector('#saveScheduleEdit').textContent = item ? '変更を保存' : '追加する';
  document.querySelector('#scheduleTargetDate').textContent = `${displayDate(tripDates()[day])}${item ? 'の予定を編集します' : 'に追加します'}`;
  document.querySelector('#scheduleTimeInput').value = item?.time && /^\d{2}:\d{2}$/.test(item.time) ? item.time : '';
  document.querySelector('#scheduleDurationInput').value = item?.duration || '';
  document.querySelector('#scheduleTitleInput').value = item?.title || item?.location || '';
  const place = wishPlaces.find(place => place.id === item?.id) || item?.placeDetails || {};
  document.querySelector('#schedulePlaceFields').innerHTML = schedulePlaceFields(place);
  document.querySelector('#scheduleDetails').open = false;
  const minutes = item?.duration && item.duration !== '未定' ? TripPlanner.duration({ duration: item.duration }) : 0;
  document.querySelector('#scheduleEndInput').value = item?.time && /^\d{2}:\d{2}$/.test(item.time) && minutes > 0 && minutesFromTime(item.time) + minutes < 1440 ? timeFromMinutes(minutesFromTime(item.time) + minutes) : '';
  document.querySelector('#scheduleVisitRule').onchange = () => { document.querySelector('#scheduleConditionRow').hidden = document.querySelector('#scheduleVisitRule').value === 'auto'; };
  document.querySelector('#scheduleVisitRule').onchange();
  document.querySelector('#scheduleAddressInput').value = item?.address || '';
  document.querySelector('#scheduleEditError').textContent = '';
  scheduleEditModal.classList.remove('hidden');
}
function closeScheduleEdit() { scheduleEditorSession++; scheduleEditModal.classList.add('hidden'); editingScheduleIndex = null; }
document.querySelector('#closeScheduleEdit').onclick = closeScheduleEdit;
document.querySelector('#cancelScheduleEdit').onclick = closeScheduleEdit;
let geocodeQueue = Promise.resolve();
let geocodeLastStarted = 0;
let geocodeCache = {};
try { const cached = JSON.parse(localStorage.getItem('tripflow-geocode-cache-v1')); if (cached && typeof cached === 'object' && !Array.isArray(cached)) geocodeCache = cached; } catch {}
async function geocodeAddress(address, location) {
  const query = TripGeo.query(address,location);
  if (!query) return null;
  const run = async () => {
    const cached = geocodeCache[query];
    if (cached && cached.expires > Date.now() && (cached.point === null || TripGeo.valid(cached.point))) return clone(cached.point);
    const delay = Math.max(0,1100-(Date.now()-geocodeLastStarted));
    if (delay) await new Promise(resolve=>window.setTimeout(resolve,delay));
    geocodeLastStarted = Date.now();
    const controller = new AbortController(), timeout = window.setTimeout(()=>controller.abort(),8000);
    try {
      let endpoint = 'https://nominatim.openstreetmap.org/search';
      try { const configured=localStorage.getItem('tripflow-geocode-endpoint'); if(configured && new URL(configured).protocol==='https:') endpoint=configured; } catch {}
      const params = new URLSearchParams({format:'jsonv2',limit:'6',countrycodes:'jp','accept-language':'ja',q:query});
      const response = await fetch(`${endpoint}${endpoint.includes('?') ? '&' : '?'}${params}`,{signal:controller.signal,headers:{Accept:'application/json'}});
      if (!response.ok) return null;
      const point = TripGeo.choose(await response.json());
      geocodeCache[query] = {point,expires:Date.now()+(point ? 7*86400000 : 600000)};
      geocodeCache = Object.fromEntries(Object.entries(geocodeCache).filter(([,v])=>v.expires>Date.now()).slice(-150));
      try { localStorage.setItem('tripflow-geocode-cache-v1',JSON.stringify(geocodeCache)); } catch {}
      return point;
    } catch { return null; } finally { window.clearTimeout(timeout); }
  };
  const pending = geocodeQueue.then(run,run);
  geocodeQueue = pending.then(()=>undefined,()=>undefined);
  return pending;
}
function schedulePlaceFields(place) {
  const field = (key, label, type = 'text') => `<label class="field-label" for="scheduleDetail-${key}">${label}</label><input id="scheduleDetail-${key}" class="text-input" type="${type}" value="${escapeHTML(place[key] ?? '')}" ${type === 'number' ? 'min="0" max="10000000"' : 'maxlength="80"'}>`;
  const select = (id, label, value, options) => `<label class="field-label" for="${id}">${label}</label><select id="${id}" class="text-input">${options.map(([v,l]) => `<option value="${escapeHTML(v)}" ${String(value) === String(v) ? 'selected' : ''}>${escapeHTML(l)}</option>`).join('')}</select>`;
  return select('schedulePriority','優先度',place.priority || 3,[1,2,3,4,5].map(v=>[v,'★'.repeat(v)])) + field('category','カテゴリー') + select('scheduleEnvironment','屋内・屋外',place.environment || '',[['','未確認'],['indoor','屋内'],['outdoor','屋外'],['both','両方']]) + field('openingTime','開店・開場','time') + field('closingTime','閉店・閉場','time') + field('lastEntryTime','最終入場','time') + `<fieldset class="info-closed-weekdays"><legend>定休日</legend>${['日','月','火','水','木','金','土'].map((d,i)=>`<label><input type="checkbox" class="schedule-closed-day" value="${i}" ${(place.closedWeekdays || []).map(Number).includes(i) ? 'checked' : ''}>${d}</label>`).join('')}</fieldset>` + field('feeJPY','料金（JPY）','number') + select('scheduleVisitRule','訪問条件',place.visitRule || 'auto',[['auto','AIにおまかせ'],['prefer','この日に行きたい'],['exclude','この日以外'],['fixed','日付固定']]) + `<div id="scheduleConditionRow">${select('scheduleConditionDate','条件の日付',place.conditionDate || '',[['','選択してください'],...tripDates().map(d=>[isoDate(d),displayDate(d)])])}</div><small class="geocode-note">場所の情報は行きたい場所と共通です。訪問条件を変えても予定日は自動で移動しません。</small>`;
}
function readScheduleDraft() {
  const value = id => document.getElementById(id).value.trim().replace(/[<>&"]/g, '');
  const rule = value('scheduleVisitRule');
  const duration = value('scheduleDurationInput') || '未定';
  return { name:value('scheduleTitleInput'), address:value('scheduleAddressInput'), duration, priority:Number(value('schedulePriority')), category:value('scheduleDetail-category'), environment:value('scheduleEnvironment'), openingTime:value('scheduleDetail-openingTime'), closingTime:value('scheduleDetail-closingTime'), lastEntryTime:value('scheduleDetail-lastEntryTime'), feeJPY:value('scheduleDetail-feeJPY') === '' ? null : Number(value('scheduleDetail-feeJPY')), closedWeekdays:[...document.querySelectorAll('.schedule-closed-day:checked')].map(e=>Number(e.value)), visitRule:rule, conditionDate:rule === 'auto' ? '' : value('scheduleConditionDate') };
}
// End time and duration describe the same stay; update whichever the user edits.
function syncScheduleEnd() {
  const start = document.querySelector('#scheduleTimeInput').value;
  const text = document.querySelector('#scheduleDurationInput').value;
  const duration = text && text !== '未定' ? TripPlanner.duration({duration:text}) : 0;
  document.querySelector('#scheduleEndInput').value = start && duration > 0 && minutesFromTime(start)+duration < 1440 ? timeFromMinutes(minutesFromTime(start)+duration) : '';
}
document.querySelector('#scheduleTimeInput').onchange = syncScheduleEnd;
document.querySelector('#scheduleDurationInput').oninput = syncScheduleEnd;
document.querySelector('#scheduleEndInput').onchange = () => {
  const start = document.querySelector('#scheduleTimeInput').value, end = document.querySelector('#scheduleEndInput').value;
  if (start && end && end > start) document.querySelector('#scheduleDurationInput').value = `${minutesFromTime(end)-minutesFromTime(start)}分`;
};
document.querySelector('#saveScheduleEdit').onclick = async () => {
  if (scheduleEditorSaving) return;
  const draft = readScheduleDraft(), error = document.querySelector('#scheduleEditError');
  const time = document.querySelector('#scheduleTimeInput').value, end = document.querySelector('#scheduleEndInput').value;
  const issue = PlaceActions.validateDraft(draft, tripDates().map(isoDate));
  if (issue || (!time && end) || (time && end && end <= time)) { error.textContent = issue || (!time ? '終了時刻を指定する場合は開始時刻も入力してください。両方空欄なら時刻未定で追加できます。' : '終了時刻は開始時刻より後にしてください。'); return; }
  const existing = editingScheduleIndex === null ? null : schedule[editingScheduleIndex];
  const day = existing?.day ?? activeDay, id = existing?.id || `schedule-${Date.now()}`;
  const session = scheduleEditorSession, tripId = activeTripId, fingerprint = PlaceActions.fingerprint(manualPlaceState());
  const oldPlace = wishPlaces.find(p=>p.id===id) || existing?.placeDetails || {};
  const point = dayRoutes[day]?.points.find(p=>p.id===id);
  const positionChanged = draft.address !== (existing?.address || '') || draft.name !== (existing?.location || existing?.title || '');
  const lookup = TripGeo.needsLookup(existing ? {name:existing.location || existing.title,address:existing.address} : null,draft.name,draft.address,point);
  const button = document.querySelector('#saveScheduleEdit');
  scheduleEditorSaving = true; button.disabled = true; button.textContent = lookup ? '位置を検索中…' : '保存中…';
  try {
    const coordinates = lookup ? await geocodeAddress(draft.address,draft.name) : null;
    if (session !== scheduleEditorSession || tripId !== activeTripId) return;
    if (fingerprint !== PlaceActions.fingerprint(manualPlaceState())) { error.textContent = '編集中に旅行が変更されました。開き直してください。'; return; }
    const before = clone({trip,schedule,wishPlaces,dayRoutes,placeLibrary});
    const place = TripPlanner.migratePlace({...oldPlace,...draft,id});
    delete place.stayMinutes;
    if (draft.duration !== '未定') place.stayMinutes = TripPlanner.duration({duration:draft.duration});
    if (positionChanged || lookup) { delete place.lat; delete place.lng; place.positionUnresolved = true; }
    if (coordinates || (!positionChanged && point)) { Object.assign(place,coordinates || {lat:point.lat,lng:point.lng}); place.positionUnresolved = false; }
    const item = {...existing,id,day,time:time || '未定',preserveTime:Boolean(time),title:draft.name,location:draft.name,address:draft.address,purpose:existing?.purpose || '予定',locked:existing?.locked ?? false,duration:draft.duration,stayMinutes:TripPlanner.duration(place),meta:existing?.meta?.includes('入場料') ? existing.meta : `滞在 ${draft.duration}`};
    // Candidate is the authoritative shared place record; new manual entries join it once.
    const candidate = {...place,added:true,visitDate:isoDate(tripDates()[day])};
    if (wishPlaces.some(p=>p.id===id)) wishPlaces = wishPlaces.map(p=>p.id===id ? candidate : p);
    else wishPlaces.push(candidate);
    if (existing) schedule[editingScheduleIndex] = item;
    else {
      const hotelIndex = schedule.findIndex(p=>p.day===day && p.purpose==='宿泊');
      const last = schedule.reduce((n,p,i)=>p.day===day ? i : n,-1);
      schedule.splice(hotelIndex >= 0 ? hotelIndex : last+1,0,item);
    }
    const route = dayRoutes[day];
    if (positionChanged || lookup) route.points = route.points.filter(p=>p.id!==id);
    const routePoint = route.points.find(p=>p.id===id);
    if (routePoint) routePoint.name = draft.name;
    else if (Number.isFinite(place.lat) && !place.positionUnresolved) route.points.push({id,name:draft.name,lat:place.lat,lng:place.lng});
    route.segmentModes ||= {};
    const entries = schedule.filter(p=>p.day===day);
    for (let i=1;i<entries.length;i++) if (entries[i].id===id || entries[i-1].id===id) route.segmentModes[segmentKey(entries[i-1],entries[i])] = 'review';
    route.legMetrics = {}; route.roadSegmentCache = {};
    const record = placeLibrary.find(p=>p.id===id); if (record) updateLibraryDetails(record,place);
    updateMapOrder(day);
    try { commitPlannerState(); } catch { ({trip,schedule,wishPlaces,dayRoutes,placeLibrary}=before); error.textContent='保存できませんでした。入力内容を保持しています。'; return; }
    closeScheduleEdit(); renderTimeline(); renderMap(activeDay); renderPlaces(); renderLibrary();
    showPlaceAddNotice(`${draft.name}${existing ? 'を変更しました' : 'を追加しました'}${lookup && !coordinates ? '（位置は未取得）' : ''}`);
  } finally { scheduleEditorSaving=false; button.disabled=false; button.textContent=existing ? '変更を保存' : '追加する'; }
};
document.querySelector('#backupBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({ version: 3, activeTripId, trips: tripRecords.map(record => record.id === activeTripId ? currentTripSnapshot() : record) }, null, 2)], { type: 'application/json' });
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = 'tripflow-backup.json';
  anchor.click();
  URL.revokeObjectURL(anchor.href);
};

function renderVisitCondition(place, index) {
  const options = [['auto', 'AIにおまかせ'], ['prefer', 'この日に行きたい'], ['exclude', 'この日以外'], ['fixed', '日付固定']];
  return `<div class="visit-condition pro-feature"><label>訪問日<select class="wish-rule" data-index="${index}" aria-label="${escapeHTML(place.name)}の訪問条件">${options.map(([value, label]) => `<option value="${value}" ${place.visitRule === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>${place.visitRule !== 'auto' ? `<label>条件の日付<select class="wish-condition-date" data-index="${index}" aria-label="${escapeHTML(place.name)}の条件日"><option value="">選択してください</option>${tripDates().map(date => `<option value="${isoDate(date)}" ${place.conditionDate === isoDate(date) ? 'selected' : ''}>${displayDate(date)}</option>`).join('')}</select></label>` : ''}<div class="planner-place-flags"><label><input type="checkbox" data-planner-flag="mustInclude" data-index="${index}" ${place.mustInclude ? 'checked' : ''}> 必ず入れる</label><label><input type="checkbox" data-planner-flag="plannerExcluded" data-index="${index}" ${place.plannerExcluded ? 'checked' : ''}> 作成対象から外す</label></div></div>`;
}
function openWishPlaceEditor(id = null) {
  editingPlaceId = id;
  const place = wishPlaces.find(place => place.id === id);
  document.querySelector('#openBulkPlaces').hidden = Boolean(place);
  document.querySelector('#saveAndContinuePlace').hidden=Boolean(place);
  document.querySelector('#placeEditModal h2').textContent = place ? '場所の情報を編集' : '行きたい場所を追加';
  const values = { placeNameInput: 'name', placeDurationInput: 'duration', placeAddressInput: 'address', placeCategoryInput: 'category', placeEnvironmentInput: 'environment', placeOpenInput: 'openingTime', placeCloseInput: 'closingTime', placeLastEntryInput: 'lastEntryTime', placeFeeInput: 'feeJPY' };
  Object.entries(values).forEach(([id, key]) => { document.getElementById(id).value = place?.[key] ?? ''; });
  document.querySelectorAll('.closed-weekdays input').forEach(input => { input.checked = (place?.closedWeekdays || []).map(Number).includes(Number(input.value)); });
  renderPriorityInput(place?.priority || 3);
  document.querySelector('#placeEditError').textContent = '';
  document.querySelector('#savePlaceEdit').textContent = '保存';
  document.querySelector('#placeDetails').open = false;
  placeEditModal.classList.remove('hidden');
  document.querySelector('#placeNameInput').focus();
}
document.querySelector('#placeNameInput').addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  const button = document.querySelector('#savePlaceEdit');
  if (!button.disabled) button.click();
});
function plannerInputs(snapshot, preferences) {
  const dates = TripPlanner.dates(snapshot.trip);
  return {
    dates, preferences,
    places: snapshot.wishPlaces.filter(place => !(preferences.scope!=='all'&&snapshot.schedule.some(i=>i.id===place.id&&i.day!==Number(preferences.scope))) && !place.plannerExcluded && !snapshot.schedule.some(item => item.id === place.id && item.locked)).map(place=>({...place,duration:`${TripPlanner.visitDuration(place).minutes}分`})),
    stays: dates.map((date, day) => { const stay = TripPlanner.lodgingAt(snapshot.trip, date); return { day, googlePlaceId:stay?.googlePlaceId, coordinates: stay?.coordinates || null, arrivalTime: stay?.arrivalTime || null, latestArrivalTime: stay?.latestArrivalTime || null }; }),
    fixed: snapshot.schedule.filter(item => item.locked).map(item => ({ day: item.day, time: item.time, duration: item.duration }))
  };
}
for (const selector of ['#plannerPace', '#plannerOptimize', '#plannerMode']) {
  document.querySelector(selector).onchange = () => {
    trip.plannerPreferences = { pace: document.querySelector('#plannerPace').value, optimize: document.querySelector('#plannerOptimize').value, mode: document.querySelector('#plannerMode').value };
    save();
  };
}
async function requestPlannerOrder(inputs) {
  if(inputs.places.some(p=>p.googlePlaceId)||(inputs.stays||[]).some(p=>p.googlePlaceId))return {order:[],local:true,google:true};
  if(inputs.places.length===1)return {order:[{id:inputs.places[0].id,day:inputs.preferences?.scope==='all'?0:Number(inputs.preferences?.scope)||0}],local:true};
  const controller = new AbortController();
  plannerRequestController=controller;
  const timer = window.setTimeout(() => controller.abort(), 55000);
  const unavailable = 'AI接続用サーバーが動作していません。Viteを再起動してください。現在の旅程は変更していません。';
  try {
    const response = await fetch('/api/planner', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(inputs), signal:controller.signal });
    if (!(response.headers.get('content-type') || '').toLowerCase().includes('application/json')) throw new Error(unavailable);
    let data;
    try { data = await response.json(); } catch { throw new Error('AI接続サーバーの応答を読み取れませんでした。現在の旅程は変更していません。'); }
    if (!response.ok) throw new Error(data?.error || (response.status === 404 ? unavailable : 'AI案を作成できませんでした。現在の旅程は変更していません。'));
    if (!Array.isArray(data?.order)) throw new Error('AIの応答に訪問順序がありません。現在の旅程は変更していません。');
    return data;
  } catch (error) {
    if (controller.signal.aborted || error.name === 'TimeoutError') throw new Error('AIの応答が時間切れになりました。再試行してください。');
    if (error.name === 'TypeError' || error.name === 'SyntaxError') throw new Error('AI接続に失敗しました。サーバーの起動と接続を確認してください。現在の旅程は変更していません。');
    throw error;
  } finally { window.clearTimeout(timer); }
}
document.querySelectorAll('[data-planner-scope]').forEach(button => button.onclick = () => {
  if (aiGenerating) return;
  plannerScopeMode = button.dataset.plannerScope === 'day' ? 'day' : 'all';
  document.querySelector('#plannerStatus').textContent = '';
  syncPlannerScopeControls();
});
document.querySelector('#plannerScope').onchange = () => { document.querySelector('#plannerStatus').textContent = ''; syncPlannerScopeControls(); };
async function generatePlannerProposal() {
  if (appEdition !== 'pro') return;
  if (aiGenerating) return;
  const button = document.querySelector('#createAIPlan');
  const status = document.querySelector('#plannerStatus');
  if (!wishPlaces.length) { status.textContent = '行きたい場所を追加してください。'; return; }
  const selectedScope = plannerScopeValue();
  if (selectedScope === null) { status.textContent = '作成する日付を選択してください。'; return; }
  const readiness = refreshPlannerReadiness();
  if (readiness.blocking || readiness.warnings.length && !document.querySelector('#plannerProceedWarnings').checked) { document.querySelector('#plannerSetupModal').classList.remove('hidden'); status.textContent='必要な情報を確認してください。'; return; }
  const preferences = { ...trip.plannerPreferences, scope: selectedScope };
  const snapshot = planningSnapshot();
  snapshot.wishPlaces=snapshot.wishPlaces.map(p=>plannerSkippedPlaceIds.includes(p.id)?{...p,plannerExcluded:true,mustInclude:false}:p);
  const tripId = activeTripId;
  const fingerprint = planningFingerprint();
  const generationSession=plannerPreparationSession;
  const inputs = plannerInputs(snapshot, preferences);
  if (inputs.places.length > 80) { status.textContent = '一度に作成できる候補は80か所までです。'; return; }
  button.disabled = true;
  aiGenerating = true;
  syncPlannerScopeControls();
  status.textContent = '予定の訪問日と順序を検討しています…';
  try {
    document.querySelector('#plannerSetupModal').classList.remove('hidden');
    setPlannerActivity(true,'予定を作成中：日付と順番を調整しています');
    document.querySelector('#plannerSetupStatus').textContent='完了後に旅程案を表示します。まだ採用されていません。';
    const baseline=TripPlanner.buildProposal({...snapshot,preferences},snapshot.schedule.map(item=>({id:item.id,day:item.day})));
    const existingCheck=TripPlanner.compareCurrent({...snapshot,preferences},baseline);
    if(existingCheck.keepCurrent){aiProposal=null;status.textContent=existingCheck.note;return;}
    const data = await requestPlannerOrder(inputs);
    if(generationSession!==plannerPreparationSession)return;
    if (activeTripId !== tripId || planningFingerprint() !== fingerprint) throw new Error('作成中に旅行が変更されました。最新の条件で再作成してください。');
    if (appEdition !== 'pro') { status.textContent = '通常版に切り替えたため、作成した案は反映していません。PRO版で再作成できます。'; return; }
    aiProposal = TripPlanner.buildProposal({ ...snapshot, preferences }, data.order);
    const comparison=TripPlanner.compareCurrent({...snapshot,preferences},aiProposal);
    if(comparison.keepCurrent){aiProposal=null;status.textContent=comparison.note;return;}
    aiProposal.warnings.unshift(comparison.note);
    if(data.local)aiProposal.warnings.unshift(data.google?'選択済みのGoogle位置を使い、この端末内で移動と滞在・固定条件から旅程案を組み立てました。':'候補が1か所のため、訪問順を考えるAIは呼ばず、入力条件で確認しました。手動追加も利用できます。');
    aiProposalSnapshot = fingerprint;
    aiProposalTripId = tripId;
    document.querySelector('#aiPlanErrors').textContent = aiProposal.errors.join('／');
    document.querySelector('#adoptAIPlan').disabled = aiProposal.errors.length > 0 || aiProposal.generatedCount === 0;
    document.querySelector('#aiPlanExcluded').innerHTML = `<h3>入らなかった場所と理由</h3>${aiProposal.excluded.length ? aiProposal.excluded.map(item => `<article class="ai-excluded"><b>${escapeHTML(item.name)}</b><p>${escapeHTML(item.reason)}</p></article>`).join('') : '<p>今回の候補はすべて入りました。</p>'}`;
    document.querySelector('#aiPlanWarnings').textContent = [...aiProposal.warnings,...plannerSearchNotes].join('\n');
    renderFacilitySources([...snapshot.wishPlaces,...Object.values(snapshot.trip.lodgings||{}).filter(p=>!p.disabled)],document.querySelector('#aiPlanSources'));
    document.querySelector('#aiPlanDays').innerHTML = aiProposal.days.map((plan, index) => `<button class="day ${index ? '' : 'active'}" data-ai-day="${plan.day}">${displayDate(tripDates()[plan.day])}</button>`).join('');
    document.querySelectorAll('[data-ai-day]').forEach(day => day.onclick = () => renderAIProposalDay(Number(day.dataset.aiDay)));
    document.querySelector('#aiPlanModal').classList.remove('hidden');
    if (aiProposal.days.length) renderAIProposalDay(aiProposal.days[0].day);
    status.textContent = aiProposal.generatedCount ? `旅程案を作成しました（${aiProposal.generatedCount}か所）。まだ採用されていません。` : `${data.local?'入力条件を確認しましたが':'自動作成を実行しましたが'}、位置情報や時間などの条件で候補を組み込めませんでした。案の中の理由を確認してください。現在の旅程は変更していません。`;
  } catch (error) {
    if(generationSession!==plannerPreparationSession)return;
    status.textContent = error.name === 'TimeoutError' ? 'AIの応答が時間切れになりました。再試行してください。' : error.name === 'SyntaxError' ? 'AI接続用サーバーが利用できません。Viteを再起動してください。' : error.message || '接続に失敗しました。現在の旅程は変更していません。';
  } finally { setPlannerActivity(false);document.querySelector('#plannerSetupModal').classList.add('hidden');aiGenerating = false; syncPlannerScopeControls(); }
}
async function renderAIProposalDay(day) {
  if (!aiProposal) return;
  const plan = aiProposal.days.find(plan => plan.day === day);
  const source = JSON.parse(aiProposalSnapshot);
  document.querySelectorAll('[data-ai-day]').forEach(button => button.classList.toggle('active', Number(button.dataset.aiDay) === day));
  const modeLabels = { driving: '車・レンタカー', taxi: 'タクシー', walking: '徒歩', bicycling: '自転車', train: '電車', bus: 'バス', ferry: '船' };
  document.querySelector('#aiPlanEntries').innerHTML = `${plan.origin ? `<p class="ai-origin">出発地：${escapeHTML(plan.origin.title)}（前日の宿泊先）</p>` : '<p class="geocode-note">出発地未設定。最初の場所までの移動は含まれません。</p>'}<p class="geocode-note">短時間の訪問は昼食・休憩の仮枠を避けます。4時間以上の施設滞在は、食事・休憩を施設内で取る想定です。既存予定は動かしません。</p>${plan.entries.map(entry => `<article class="ai-entry">${entry.leg && entry.leg.kind !== 'unknown' ? `<div class="travel-segment">${escapeHTML(entry.departureTime)}出発 → ${escapeHTML(TripPlanner.clock(entry.start))}到着 · ${escapeHTML(modeLabels[entry.leg.mode] || '出発地未設定')} · 移動の目安 ${entry.leg.minutes}分 ${entry.leg.distanceKm === null ? '' : `· 距離の目安 ${entry.leg.distanceKm}km`}${entry.leg.mode === 'taxi' ? ` · 料金の目安 ¥${Math.round(600 + entry.leg.distanceKm * 300).toLocaleString()}` : ''}<small>${escapeHTML(entry.leg.note)}</small></div>` : '<p class="geocode-note">この区間の移動は未確認です（出発地または移動情報が必要です）</p>'}<div class="ai-entry-heading"><strong>${escapeHTML(entry.time)}〜${escapeHTML(TripPlanner.clock(entry.end))}</strong><b>${escapeHTML(entry.title)}</b></div><p>滞在${entry.planningDurationEstimate?'の目安':''} ${TripPlanner.duration(entry)}分 ${entry.locked ? '· 固定予定' : ''}</p><p>${escapeHTML(entry.reason || '現在の予定を維持')}</p>${entry.lodgingLatestTime ? `<p>宿泊先への最終到着 ${escapeHTML(entry.lodgingLatestTime)}</p>` : ''}${entry.assumptions?.length ? `<p class="geocode-note">未確認・仮設定：${escapeHTML(entry.assumptions.join('／'))}</p>` : ''}</article>`).join('')}`;
  const sequence = ++aiPreviewSequence;
  const googlePreview=GooglePositions.linked(source);
  document.querySelector('#aiPlanMap').hidden=googlePreview;document.querySelector('#googlePlanMap').hidden=!googlePreview;
  if(googlePreview){aiPreviewLayers?.clearLayers();GoogleMapView.render('googlePlanMapContent',googleMapPoints(source));document.querySelector('#aiMapStatus').textContent='Googleの選択済み位置を利用しています。移動は計算目安で、実経路は未取得です。';return;}

  if (!aiPreviewMap) {
    aiPreviewMap = L.map('aiPlanMap', { scrollWheelZoom: false }).setView([26.36, 127.76], 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(aiPreviewMap);
    aiPreviewLayers = L.layerGroup().addTo(aiPreviewMap);
  }
  aiPreviewLayers.clearLayers();
  const getPoint = item => item.coordinates || (Number.isFinite(item.lat) ? item : source.dayRoutes.flatMap(route => route.points).find(point => point.id === item.id));
  const points = [plan.origin, ...plan.entries].filter(Boolean).map(item => ({ item, point: getPoint(item) })).filter(entry => entry.point);
  points.forEach(({ item, point }, index) => L.marker([point.lat, point.lng], { icon: L.divIcon({ className: '', html: `<div class="map-marker">${index + 1}</div>`, iconSize: [28, 28] }) }).bindTooltip(escapeHTML(item.title || item.name)).addTo(aiPreviewLayers));
  window.setTimeout(() => {
    aiPreviewMap.invalidateSize();
    if (points.length) aiPreviewMap.fitBounds(L.latLngBounds(points.map(({ point }) => [point.lat, point.lng])), { padding: [30, 30], maxZoom: 14 });
  }, 0);
  document.querySelector('#aiMapStatus').textContent = '位置情報のある場所を表示。直線は描かず、取得できた道路経路だけ表示します。';
  // Preview requests are isolated: no writes to the current trip or its route cache.
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1], to = points[i];
    const leg = to.item.leg;
    if (!['driving', 'taxi'].includes(leg?.mode)) continue;
    // Never connect across an intermediate place with missing coordinates.
    if (plan.entries.indexOf(to.item) > 0 && plan.entries[plan.entries.indexOf(to.item) - 1] !== from.item) continue;
    try {
      const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${from.point.lng},${from.point.lat};${to.point.lng},${to.point.lat}?overview=simplified&geometries=geojson&steps=false`, { signal: AbortSignal.timeout(7000) });
      const data = await response.json();
      if (sequence !== aiPreviewSequence) return;
      if (data.code === 'Ok' && data.routes?.[0]?.geometry?.coordinates) L.polyline(data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]), { color: '#16734f', weight: 4 }).addTo(aiPreviewLayers);
    } catch { /* Pins and schedule stay available; no invented route. */ }
  }
}
function closeAIPlan() { aiPreviewSequence++; document.querySelector('#aiPlanModal').classList.add('hidden'); }
document.querySelector('#closeAIPlan').onclick = closeAIPlan;
document.querySelector('#editAIPlan').onclick = closeAIPlan;
document.querySelector('#adoptAIPlan').onclick = () => {
  if (!aiProposal || aiProposal.errors.length || !aiProposal.generatedCount) return;
  if (activeTripId !== aiProposalTripId || planningFingerprint() !== aiProposalSnapshot) { document.querySelector('#aiPlanErrors').textContent = '旅行が変更されました。最新の条件で再作成してください。'; document.querySelector('#adoptAIPlan').disabled = true; return; }
  const before = planningSnapshot();
  const previousUndo = clone(plannerUndo);
  const nextSchedule = aiProposal.schedule.map(entry => {
    const existing = schedule.find(item => item.id === entry.id && item.day === entry.day);
    if (entry.retained && existing) return clone(existing);
    const { start, end, retained, leg, departureTime, assumptions, reason, coordinates, ...item } = entry;
    return { ...item, plannerReason: reason || '', plannerAssumptions: assumptions || [] };
  });
  const nextRoutes = clone(dayRoutes);
  aiProposal.targetDays.forEach(day => {
    const route = nextRoutes[day];
    if (!route.mode) route.mode = trip.plannerPreferences.mode || 'walking';
    const existingModes = route.segmentModes || {};
    const currentItems = schedule.filter(item => item.day === day);
    const oldKeys = new Set(currentItems.slice(1).map((item, index) => segmentKey(currentItems[index], item)));
    const nextItems = nextSchedule.filter(item => item.day === day);
    route.segmentModes = Object.fromEntries(nextItems.slice(1).map((item, index) => { const key = segmentKey(nextItems[index], item); return [key, oldKeys.has(key) ? existingModes[key] || '' : 'review']; }));
    route.legMetrics = {};
    route.roadSegmentCache = {};
    for (const item of nextSchedule.filter(item => item.day === day)) {
      const place = wishPlaces.find(place => place.id === item.id);
      if (Number.isFinite(place?.lat) && !route.points.some(point => point.id === item.id)) route.points.push({ id: item.id, name: place.name, lat: place.lat, lng: place.lng });
    }
  });
  const nextPlaces = wishPlaces.map(place => {
    const item = nextSchedule.find(item => item.id === place.id);
    return { ...place, added: Boolean(item), visitDate: item ? isoDate(tripDates()[item.day]) : '' };
  });
  plannerUndo = before;
  schedule = nextSchedule;
  dayRoutes = nextRoutes;
  wishPlaces = nextPlaces;
  try {
    aiProposal.targetDays.forEach(day => updateMapOrder(day));
    commitPlannerState();
  } catch {
    ({ trip, schedule, dayRoutes, wishPlaces, placeLibrary } = before);
    plannerUndo = previousUndo;
    document.querySelector('#aiPlanErrors').textContent = '保存できなかったため採用を取り消しました。空き容量を確認してください。';
    return;
  }
  closeAIPlan();
  aiProposal = null;
  refreshWholeTripView(false);
  document.querySelector('#plannerStatus').textContent = '旅程案を採用しました。移動手段が要確認の区間を確認してください。';
  showSaved('旅程案を採用しました。採用前の旅程へ戻せます');
};
document.querySelector('#undoAIPlan').onclick = () => {
  if (!plannerUndo) return;
  if (!window.confirm('採用後の手動編集も含めて、直前の自動作成案を採用する前へ戻しますか？')) return;
  const restored = clone(plannerUndo);
  const previous = planningSnapshot();
  const undo = plannerUndo;
  ({ trip, schedule, wishPlaces, dayRoutes, placeLibrary } = restored);
  plannerUndo = null;
  try { commitPlannerState(); } catch {
    ({ trip, schedule, wishPlaces, dayRoutes, placeLibrary } = previous);
    plannerUndo = undo;
    showSaved('保存できなかったため復元を取り消しました'); return;
  }
  aiProposal = null;
  refreshWholeTripView(false);
  document.querySelector('#plannerStatus').textContent = '採用前の旅程へ戻しました。';
  showSaved('採用前の旅程へ戻しました');
};

function setAppEdition(value) {
  appEdition = value === 'pro' ? 'pro' : 'standard';
  document.body.dataset.edition = appEdition;
  document.querySelectorAll('[data-edition-value]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.editionValue === appEdition)));
  document.querySelector('#editionDescription').textContent = appEdition === 'pro'
    ? 'PRO版：手動管理に加え、予定の自動作成・再調整を利用できます。'
    : '通常版：予定・場所・移動・宿泊を手動で管理できます。';
  if (appEdition === 'standard') {
    plannerPreparationSession++;cancelPlannerRequests();
    for (const id of ['plannerSetupModal', 'aiPlanModal', 'replanModal', 'proposalModal']) document.getElementById(id).classList.add('hidden');
    aiPreviewSequence++;
  }
  try { localStorage.setItem('tripflow-edition', appEdition); } catch { /* Display switching still works when preference storage is full. */ }
  window.setTimeout(() => map.invalidateSize(), 0);
}
document.querySelectorAll('[data-edition-value]').forEach(button => button.onclick = () => setAppEdition(button.dataset.editionValue));
setAppEdition(appEdition);

function isMobileUI() { return window.matchMedia('(max-width: 760px)').matches; }
function renderDayControls() {
  const options = tripDates().map((date, day) => `<option value="${day}">${displayDate(date)}</option>`).join('');
  const select = document.querySelector('#placesTargetDay');
  select.innerHTML = options;
  select.value = String(activeDay);
  document.querySelector('#itineraryDayLabel').textContent = displayDate(tripDates()[activeDay]);
  document.querySelector('#previousItineraryDay').disabled = activeDay <= 0;
  document.querySelector('#nextItineraryDay').disabled = activeDay >= tripDates().length - 1;
}
function openPlaceInfo(id) {
  const place = wishPlaces.find(place => place.id === id);
  if (!place) return;
  infoPlaceId = id;
  infoPlacePriority = priorityValue(place.priority);
  infoEditSession++;
  clearTimeout(placeAddToastTimer);
  document.querySelector('#placeAddToast').classList.add('hidden');
  const scheduled = schedule.find(item => item.id === id);
  const input = (key, type = 'text', placeholder = '') => `<input class="text-input" id="info${key}" type="${type}" value="${escapeHTML(place[{ Name:'name', Duration:'duration', Address:'address', Open:'openingTime', Close:'closingTime', LastEntry:'lastEntryTime', Fee:'feeJPY', Date:'conditionDate' }[key]] ?? '')}" ${type === 'number' ? 'min="0" max="10000000" step="1"' : ''} ${key === 'Date' ? `min="${trip.startDate}" max="${trip.endDate}"` : ''} ${type === 'text' ? `maxlength="${key === 'Address' ? 140 : key === 'Duration' ? 30 : 80}"` : ''} placeholder="${placeholder}">`;
  const options = (selected, values) => values.map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`).join('');
  const row = (label, forId, field) => `<div class="info-edit-row"><label for="${forId}">${label}</label><div>${field}</div></div>`;
  const weekdays = ['日','月','火','水','木','金','土'];
  document.querySelector('#placeInfoContent').innerHTML =
    `<label for="infoName" class="sr-only">場所名</label>${input('Name', 'text', '場所名')}<div class="info-edit-fields">` +
    row('優先度', 'infoPriority', `<div id="infoPriority" class="star-rating form-star-rating" role="radiogroup" aria-label="優先度">${[1,2,3,4,5].map(value => `<button type="button" data-info-priority="${value}" aria-label="優先度${value}" aria-checked="${value === infoPlacePriority}" class="${value <= infoPlacePriority ? 'filled' : ''}">${value <= infoPlacePriority ? '★' : '☆'}</button>`).join('')}</div>`) +
    row('滞在時間の目安', 'infoDuration', input('Duration','text','例：60分')) +
    row('住所', 'infoAddress', input('Address','text','未登録')) +
    row('カテゴリー','infoCategory', `<select id="infoCategory" class="text-input">${options(place.category || '', [['','未確認'],...Array.from(new Set(['観光','食事','買い物','体験','休憩',place.category].filter(Boolean))).map(value => [value,value])])}</select>`) +
    row('屋内・屋外','infoEnvironment', `<select id="infoEnvironment" class="text-input">${options(place.environment || '', [['','未確認'],['indoor','屋内'],['outdoor','屋外'],['both','両方']])}</select>`) +
    `<div class="info-hours-row">${[['Open','開店・開場'],['Close','閉店・閉場'],['LastEntry','最終入場']].map(([key,label]) => `<label for="info${key}"><span>${label}</span>${input(key,'time')}</label>`).join('')}</div>` +
    `<fieldset class="info-closed-weekdays"><legend>定休日（分かる範囲）</legend>${weekdays.map((day,index) => `<label><input type="checkbox" value="${index}" ${(place.closedWeekdays || []).map(Number).includes(index) ? 'checked' : ''}>${day}</label>`).join('')}</fieldset>` +
    row('料金（JPY）','infoFee',input('Fee','number','未確認')) +
    row('訪問条件','infoRule',`<select id="infoRule" class="text-input">${options(place.visitRule || 'auto',[['auto','AIにおまかせ'],['prefer','この日に行きたい'],['exclude','この日以外'],['fixed','日付固定']])}</select>`) +
    `<div id="infoDateRow">${row('条件の日付','infoDate',input('Date','date'))}</div></div><div class="place-assignment-summary"><p>追加先：${displayDate(tripDates()[activeDay])}</p><p>現在の予定：${scheduled ? tripDates()[scheduled.day] ? displayDate(tripDates()[scheduled.day]) : '旅行期間外' : '未追加'}</p><small>訪問条件を編集しても、現在の予定日は自動で移動しません。</small></div>`;
  document.querySelectorAll('[data-info-priority]').forEach(button => button.onclick = () => {
    infoPlacePriority = Number(button.dataset.infoPriority);
    document.querySelectorAll('[data-info-priority]').forEach(star => { const value = Number(star.dataset.infoPriority); star.textContent = value <= infoPlacePriority ? '★' : '☆'; star.classList.toggle('filled', value <= infoPlacePriority); star.setAttribute('aria-checked', String(value === infoPlacePriority)); });
  });
  document.querySelector('#infoRule').onchange = () => { document.querySelector('#infoDateRow').hidden = document.querySelector('#infoRule').value === 'auto'; };
  document.querySelector('#infoRule').onchange();
  document.querySelector('#addPlaceInfo').hidden = Boolean(scheduled);
  const sourcePanel=document.createElement('div');
  document.querySelector('#placeInfoContent').append(sourcePanel);renderFacilitySources([place],sourcePanel);
  document.querySelector('#placeInfoError').textContent = '';
  document.querySelector('#placeInfoModal').classList.remove('hidden');
  document.querySelector('#closePlaceInfo').focus({ preventScroll: true });
}
function closePlaceInfo() { infoEditSession++; document.querySelector('#placeInfoModal').classList.add('hidden'); }
function readInfoPlaceDraft() {
  const value = id => document.getElementById(id).value.trim().replace(/[<>&"]/g, '');
  const rule = value('infoRule');
  return { name: value('infoName'), priority: infoPlacePriority, duration: value('infoDuration') || '未定', address: value('infoAddress'), category: value('infoCategory'), environment: value('infoEnvironment'), openingTime: value('infoOpen'), closingTime: value('infoClose'), lastEntryTime: value('infoLastEntry'), closedWeekdays: [...document.querySelectorAll('.info-closed-weekdays input:checked')].map(input => Number(input.value)), feeJPY: value('infoFee') === '' ? null : Number(value('infoFee')), visitRule: rule, conditionDate: rule === 'auto' ? '' : value('infoDate') };
}
async function saveInfoPlace(close = true) {
  if (infoSaving) return false;
  const draft = readInfoPlaceDraft();
  const error = document.querySelector('#placeInfoError');
  const issue = PlaceActions.validateDraft(draft, tripDates().map(isoDate));
  if (issue) { error.textContent = issue; return false; }
  const existing = wishPlaces.find(place => place.id === infoPlaceId);
  if (!existing) { error.textContent = 'この場所はすでに削除されています。'; return false; }
  const session = infoEditSession, tripId = activeTripId, fingerprint = PlaceActions.fingerprint(manualPlaceState());
  const button = document.querySelector('#savePlaceInfo');
  infoSaving = true; button.disabled = true; document.querySelector('#addPlaceInfo').disabled = true;
  try {
    const lookup = TripGeo.needsLookup(existing,draft.name,draft.address);
    button.textContent = lookup ? '位置を検索中…' : '保存中…';
    const coordinates = lookup ? await geocodeAddress(draft.address, draft.name) : null;
    if (session !== infoEditSession || tripId !== activeTripId) return false;
    if (fingerprint !== PlaceActions.fingerprint(manualPlaceState())) { error.textContent = '編集中に旅行データが変わりました。開き直して再度保存してください。'; return false; }
    const before = manualPlaceState(), libraryBefore = clone(placeLibrary);
    const updated = TripPlanner.migratePlace({ ...existing, ...draft });
    const positionChanged = lookup || draft.address !== existing.address || draft.name !== existing.name;
    if (positionChanged) { delete updated.lat; delete updated.lng; updated.positionUnresolved = true; }
    if (coordinates) { Object.assign(updated, coordinates); updated.positionUnresolved = false; }
    wishPlaces = wishPlaces.map(place => place.id === existing.id ? updated : place);
    schedule = schedule.map(item => item.id === existing.id ? { ...item, title: item.title === existing.name ? draft.name : item.title, location: draft.name, address: draft.address, duration: draft.duration, stayMinutes: TripPlanner.duration(updated) } : item);
    dayRoutes.forEach((route, day) => {
      if (!schedule.some(item => item.day === day && item.id === existing.id)) return;
      if (positionChanged) route.points = route.points.filter(point => point.id !== existing.id);
      const point = route.points.find(point => point.id === existing.id);
      if (point) point.name = draft.name;
      else if (Number.isFinite(updated.lat) && !updated.positionUnresolved) route.points.push({ id: updated.id, name: updated.name, lat: updated.lat, lng: updated.lng });
      const entries = schedule.filter(item => item.day === day);
      route.segmentModes ||= {};
      if (positionChanged || draft.duration !== existing.duration) {
        for (let i = 1; i < entries.length; i++) if (entries[i].id === existing.id || entries[i - 1].id === existing.id) route.segmentModes[segmentKey(entries[i - 1], entries[i])] = 'review';
        route.legMetrics = {}; route.roadSegmentCache = {};
      }
      updateMapOrder(day);
    });
    placeLibrary.forEach(place => { if (place.id === updated.id) updateLibraryDetails(place, updated); });
    try { commitPlannerState(); } catch {
      ({ trip, schedule, wishPlaces, dayRoutes } = before); placeLibrary = libraryBefore;
      error.textContent = '保存できませんでした。空き容量を確認してください。'; return false;
    }
    renderPlaces(); renderTimeline(); renderMap(activeDay); renderLibrary();
    if (close) { closePlaceInfo(); enqueuePlaceInformation(updated.id); showPlaceAddNotice(lookup && !coordinates ? '保存しました。位置は未取得です。' : '場所の情報を保存しました'); }
    else error.textContent = lookup && !coordinates ? '情報は保存しましたが位置は未取得です。' : '';
    return true;
  } finally { infoSaving = false; button.disabled = false; button.textContent = '保存'; document.querySelector('#addPlaceInfo').disabled = false; }
}
document.querySelector('#closePlaceInfo').onclick = closePlaceInfo;
document.querySelector('#cancelPlaceInfo').onclick = closePlaceInfo;
document.querySelector('#placeInfoForm').onsubmit = async event => { event.preventDefault(); await saveInfoPlace(); };
document.querySelector('#addPlaceInfo').onclick = async () => { if (await saveInfoPlace(false)) { const index = wishPlaces.findIndex(place => place.id === infoPlaceId); if (index >= 0) addWishPlace(index, activeDay); } };
document.querySelector('#placeInfoModal').onclick = event => { if (event.target.id === 'placeInfoModal') closePlaceInfo(); };
document.addEventListener('keydown', event => { if (event.key === 'Escape') closePlaceInfo(); });
document.querySelector('#undoPlaceAddition').onclick = undoPlaceAddition;
document.querySelector('#previousItineraryDay').onclick = () => { if (activeDay > 0) selectDay(activeDay - 1); };
document.querySelector('#nextItineraryDay').onclick = () => { if (activeDay < tripDates().length - 1) selectDay(activeDay + 1); };
document.querySelector('#placesTargetDay').onchange = event => selectDay(Number(event.target.value));
document.querySelectorAll('[data-places-view]').forEach(button => button.onclick = () => {
  placesView = button.dataset.placesView === 'compact' ? 'compact' : 'list';
  try { localStorage.setItem('tripflow-places-view', placesView); } catch { /* The display still switches without persistence. */ }
  renderPlaces();
});
document.querySelector('#reorderScheduleBtn').onclick = () => { reorderingSchedule = !reorderingSchedule; renderTimeline(); };
window.matchMedia('(max-width: 760px)').addEventListener('change', () => {
  reorderingSchedule = false;
  renderPlaces(); renderTimeline();
});

function bindScheduleSwipes() {
  timeline.querySelectorAll('.item').forEach(card => {
    const action = card.querySelector('.swipe-return-action');
    if (!action) return;
    let start = null;
    let horizontal = false;
    let suppressClick = false;
    card.addEventListener('click', event => { if (suppressClick && !event.target.closest('.swipe-return-action')) { event.preventDefault(); event.stopImmediatePropagation(); } suppressClick = false; }, true);
    const reset = () => { card.classList.remove('swipe-dragging'); card.style.removeProperty('--swipe-offset'); start = null; horizontal = false; };
    const setOpen = open => {
      timeline.querySelectorAll('.item.swipe-open').forEach(other => {
        if (other !== card) { other.classList.remove('swipe-open'); other.querySelector('.swipe-return-action')?.setAttribute('tabindex', '-1'); }
      });
      card.classList.toggle('swipe-open', open);
      action.tabIndex = open ? 0 : -1;
    };
    card.addEventListener('pointerdown', event => {
      suppressClick = false;
      if (!isMobileUI() || reorderingSchedule || event.button !== 0 || event.target.closest('button,a,input,select,textarea,label')) return;
      start = { x: event.clientX, y: event.clientY, open: card.classList.contains('swipe-open') };
    });
    card.addEventListener('pointermove', event => {
      if (!start) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (!horizontal && Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { reset(); return; }
      if (!horizontal && Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.5) { horizontal = true; card.setPointerCapture(event.pointerId); }
      if (!horizontal) return;
      if (event.cancelable) event.preventDefault();
      card.classList.add('swipe-dragging');
      card.style.setProperty('--swipe-offset', `${Math.max(-96, Math.min(0, (start.open ? -96 : 0) + dx))}px`);
    });
    card.addEventListener('pointerup', event => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const open = horizontal ? (start.open ? dx < 40 : dx < -48) : start.open;
      suppressClick = horizontal;
      reset(); setOpen(open);
    });
    card.addEventListener('pointercancel', reset);
    card.addEventListener('lostpointercapture', reset);
    card.addEventListener('keydown', event => { if (event.key === 'Escape') setOpen(false); });
  });
}

function plannerReadinessReport() {
  const scope = plannerScopeValue();
  if (scope === null) return {issues:[],warnings:[],blocking:true,candidates:0,located:0};
  const snapshot=planningSnapshot();snapshot.wishPlaces=snapshot.wishPlaces.filter(p=>!plannerSkippedPlaceIds.includes(p.id));
  return PlanningSetup.check(snapshot,tripDates().map(isoDate),scope,TripPlanner.lodgingAt);
}
function refreshPlannerReadiness() {
  if(plannerSetupTripId&&plannerSetupTripId!==activeTripId){plannerPreparationSession++;cancelPlannerRequests();plannerSetupTripId=null;plannerSkippedPlaceIds=[];document.querySelector('#plannerSetupModal').classList.add('hidden');}
  const report = plannerReadinessReport();
  const key = JSON.stringify({tripId:activeTripId,scope:plannerScopeValue(),issues:report.issues});
  const consent = document.querySelector('#plannerProceedWarnings');
  if (key !== plannerReadinessKey) { consent.checked=false; plannerReadinessKey=key; }
  document.querySelector('#plannerWarningsLabel').hidden = !report.warnings.length || report.blocking;
  document.querySelector('#plannerReadinessSummary').textContent = plannerScopeValue() === null ? '日付を選択すると、作成に必要な情報を確認します。' : report.blocking ? '特定できない場所や、確認が必要な項目があります。' : report.warnings.length ? `位置を確認できた候補は${report.located}件です。未取得の候補を除いて作成できます。` : `作成対象の候補${report.candidates}件の位置を確認できています。`;
  const list=document.querySelector('#plannerReadinessIssues');
  list.innerHTML=report.issues.map((issue,index)=>`<li><span>${escapeHTML(issue.label)}</span>${issue.kind==='place'?`<div><button type="button" data-readiness-edit="${index}">情報を確認</button>${!issue.key.endsWith(':date')?`<button type="button" data-readiness-search="${index}">キーワードで場所を検索</button>`:''}</div>`:issue.kind==='lodging'||issue.kind==='fixed'?`<button type="button" data-readiness-edit="${index}">設定を確認</button>`:''}</li>`).join('');
  list.querySelectorAll('[data-readiness-edit]').forEach(button=>button.onclick=()=>{
    const issue=report.issues[Number(button.dataset.readinessEdit)];
    if(issue.kind==='place')openPlaceInfo(issue.id);
    else if(issue.kind==='lodging'){selectDay(issue.day);openLodgingSettings();}
    else {const index=schedule.findIndex(p=>p.id===issue.id&&p.day===issue.day);if(index>=0)openScheduleEditor(index);}
  });
  list.querySelectorAll('[data-readiness-search]').forEach(button=>button.onclick=()=>openPlaceSearch(report.issues[Number(button.dataset.readinessSearch)].id));
  document.querySelector('#createAIPlan').disabled=aiGenerating||plannerStartWaiting||plannerScopeValue()===null;
  document.querySelector('#continuePlannerSetup').disabled=aiGenerating||report.blocking||Boolean(report.warnings.length&&!consent.checked);
  list.querySelectorAll('button').forEach(button=>{button.disabled=plannerPreparing;});
  return report;
}
async function searchCandidatePosition(id,button) {
  const original=wishPlaces.find(p=>p.id===id);if(!original)return;
  const tripId=activeTripId,signature=JSON.stringify(original);
  button.disabled=true;button.textContent='位置を検索中…';
  try {
    const point=await geocodeAddress(original.address,original.name);
    if(tripId!==activeTripId||JSON.stringify(wishPlaces.find(p=>p.id===id))!==signature)return;
    if(!point){showPlaceAddNotice('場所を特定できませんでした。「情報を確認」から地域名や住所を補足してください。');return;}
    const before=planningSnapshot();
    wishPlaces=wishPlaces.map(p=>p.id===id?{...p,...point,positionUnresolved:false}:p);
    dayRoutes.forEach((route,day)=>{
      if(!schedule.some(item=>item.id===id&&item.day===day))return;
      route.points=route.points.filter(p=>p.id!==id);route.points.push({id,name:original.name,...point});
      route.segmentModes||={};const entries=schedule.filter(item=>item.day===day);
      for(let i=1;i<entries.length;i++)if(entries[i].id===id||entries[i-1].id===id)route.segmentModes[segmentKey(entries[i-1],entries[i])]='review';
      route.legMetrics={};route.roadSegmentCache={};updateMapOrder(day);
    });
    const record=placeLibrary.find(p=>p.id===id);if(record)updateLibraryDetails(record,wishPlaces.find(p=>p.id===id));
    try{commitPlannerState();}catch{({trip,schedule,wishPlaces,dayRoutes,placeLibrary}=before);showPlaceAddNotice('位置を保存できませんでした。元のデータを保持しています。');return;}
    renderPlaces();renderTimeline();renderMap(activeDay);renderLibrary();showPlaceAddNotice('位置を確認し、ピンを表示しました。');
  }finally{button.disabled=false;button.textContent='位置を検索';}
}
function renderBulkPlacesPreview(showErrors = true) {
  const result=PlanningSetup.parse(document.querySelector('#bulkPlacesInput').value,wishPlaces);
  document.querySelector('#bulkPlacesPreview').textContent=`新しく登録する場所：${result.names.length}件${result.skipped.length?` ／ 同じ名前をスキップ：${result.skipped.length}件`:''}`;
  if(!bulkPlacesBusy&&showErrors)document.querySelector('#bulkPlacesError').textContent=result.errors.join('／');
  document.querySelector('#saveBulkPlaces').disabled=bulkPlacesBusy||!result.names.length||Boolean(result.errors.length);
  return result;
}
function closeBulkPlaces() {bulkPlaceSession++;document.querySelector('#bulkPlacesModal').classList.add('hidden');}
function openBulkPlaces() {
  const input=document.querySelector('#bulkPlacesInput');
  if(!input.value.trim())input.value=document.querySelector('#placeNameInput').value.trim();
  closePlaceEdit();bulkPlaceSession++;renderBulkPlacesPreview();
  document.querySelector('#bulkPlacesModal').classList.remove('hidden');input.focus();
}
document.querySelector('#openBulkPlaces').onclick=openBulkPlaces;
document.querySelector('#closeBulkPlaces').onclick=closeBulkPlaces;
document.querySelector('#cancelBulkPlaces').onclick=closeBulkPlaces;
document.querySelector('#bulkPlacesInput').oninput=renderBulkPlacesPreview;
document.querySelector('#plannerProceedWarnings').onchange=refreshPlannerReadiness;
document.querySelector('#saveBulkPlaces').onclick=async()=>{
  if(bulkPlacesBusy)return;
  const parsed=renderBulkPlacesPreview();if(parsed.errors.length||!parsed.names.length)return;
  const session=bulkPlaceSession,tripId=activeTripId,fingerprint=PlaceActions.fingerprint(manualPlaceState());
  const input=document.querySelector('#bulkPlacesInput'),locate=document.querySelector('#bulkPlacesLocate'),button=document.querySelector('#saveBulkPlaces'),error=document.querySelector('#bulkPlacesError');
  const search=locate.checked;bulkPlacesBusy=true;button.disabled=true;input.disabled=locate.disabled=true;
  try {
    const additions=[];
    for(const [index,name] of parsed.names.entries()){
      if(session!==bulkPlaceSession||tripId!==activeTripId)return;
      error.textContent=search?`位置を検索中：${index+1}/${parsed.names.length}件（閉じると登録を中止します）`:'登録を準備しています…';
      const point=search?await geocodeAddress('',name):null;
      if(session!==bulkPlaceSession||tripId!==activeTripId)return;
      additions.push(TripPlanner.migratePlace({id:`place-${globalThis.crypto?.randomUUID?.()||`${Date.now()}-${index}-${Math.random().toString(36).slice(2)}`}`,name,icon:'📍',priority:3,duration:'未定',visitRule:'auto',conditionDate:'',added:false,visitDate:'',positionUnresolved:!point,...(point||{})}));
    }
    if(fingerprint!==PlaceActions.fingerprint(manualPlaceState())){error.textContent='登録中に旅行が変更されました。入力を保持しています。内容を確認して再度登録してください。';return;}
    const original=wishPlaces;wishPlaces=[...wishPlaces,...additions];
    try{commitPlannerState();}catch{wishPlaces=original;error.textContent='保存できませんでした。入力内容を保持しています。';return;}
    input.value='';closeBulkPlaces();renderPlaces();renderTimeline();renderMap(activeDay);
    if(search)additions.forEach(p=>enqueuePlaceInformation(p.id));
    const missing=additions.filter(p=>p.positionUnresolved).length;
    showPlaceAddNotice(`${additions.length}件を行きたい場所へ追加しました${missing?`（位置未取得${missing}件）`:''}`);
  }finally{bulkPlacesBusy=false;input.disabled=locate.disabled=false;button.textContent='まとめて登録';renderBulkPlacesPreview(false);}
};

function closePlannerSetup() {
  plannerPreparationSession++;plannerSetupTripId=null;plannerSkippedPlaceIds=[];
  cancelPlannerRequests();
  document.querySelector('#plannerSetupModal').classList.add('hidden');
  document.querySelector('#plannerStatus').textContent='情報の確認を中止しました。予定は変更していません。';
}
document.querySelector('#closePlannerSetup').onclick=closePlannerSetup;
document.querySelector('#cancelPlannerSetup').onclick=closePlannerSetup;
document.querySelector('#continuePlannerSetup').onclick=async()=>{
  if(aiGenerating)return;
  const report=refreshPlannerReadiness();
  if(report.blocking||report.warnings.length&&!document.querySelector('#plannerProceedWarnings').checked)return;
  document.querySelector('#plannerSetupModal').classList.add('hidden');
  await generatePlannerProposal();
};
async function startPlannerCreation() {
  if(appEdition!=='pro'||aiGenerating)return;
  if(plannerStartWaiting)return;
  const waitingTrip=activeTripId,waitingSession=plannerPreparationSession;plannerStartWaiting=true;
  document.querySelector('#plannerStatus').textContent='登録した場所のバックグラウンド取得を待っています…';
  document.querySelector('#createAIPlan').disabled=true;
  try{let pending;do{pending=placeInformationQueue;await pending;await facilityRequestQueue;}while(pending!==placeInformationQueue);}finally{plannerStartWaiting=false;}
  if(waitingTrip!==activeTripId||waitingSession!==plannerPreparationSession||appEdition!=='pro'||aiGenerating){syncPlannerScopeControls();return;}
  const scope=plannerScopeValue(),status=document.querySelector('#plannerStatus'),detail=document.querySelector('#plannerSetupStatus');
  if(scope===null){status.textContent='作成する日付を選択してください。';return;}
  plannerSkippedPlaceIds=[];
  const session=++plannerPreparationSession,tripId=activeTripId,fingerprint=PlaceActions.fingerprint(manualPlaceState()),libraryFingerprint=JSON.stringify(placeLibrary);
  plannerSetupTripId=tripId;
  const current=()=>session===plannerPreparationSession&&tripId===activeTripId&&appEdition==='pro'&&fingerprint===PlaceActions.fingerprint(manualPlaceState())&&libraryFingerprint===JSON.stringify(placeLibrary)&&scope===plannerScopeValue();
  document.querySelector('#plannerSetupModal').classList.remove('hidden');
  plannerPreparing=true;aiGenerating=true;syncPlannerScopeControls();
  setPlannerActivity(true,'必要な情報を検索しています');
  detail.textContent='登録された場所と宿泊先の情報を確認しています…';
  status.textContent='予定の作成に必要な情報を確認しています…';
  let proceed=false;
  try {
    await resolveGooglePositions(current,message=>{detail.textContent=message;});
    if(!current())return;
    const enriched=await FacilityEnrichment.run(planningSnapshot(),tripDates().map(isoDate),scope,searchFacilityInformation,chooseFacility,current,message=>{detail.textContent=message;});
    if(enriched.aborted||!current())return;
    plannerSkippedPlaceIds=enriched.skipped||[];
    const preparationSnapshot=clone(enriched.snapshot);
    preparationSnapshot.wishPlaces=preparationSnapshot.wishPlaces.filter(p=>!plannerSkippedPlaceIds.includes(p.id));
    const result=await PlannerPreparation.run(preparationSnapshot,tripDates().map(isoDate),scope,geocodeAddress,progress=>{
      detail.textContent=`位置を確認中：${progress.index}/${progress.total}件（${progress.name}）`;
    },current);
    if(result.aborted||!current()){
      if(session===plannerPreparationSession){detail.textContent='確認中に旅行が変更されました。閉じて、最新の内容で作成し直してください。';status.textContent=detail.textContent;}
      return;
    }
    result.snapshot.wishPlaces=enriched.snapshot.wishPlaces.map(p=>result.snapshot.wishPlaces.find(q=>q.id===p.id)||p);
    result.changed ||= enriched.changed;
    plannerSearchNotes=enriched.notes;
    if(result.changed){
      const before=planningSnapshot();
      ({trip,schedule,wishPlaces,dayRoutes,placeLibrary}=result.snapshot);
      dayRoutes.forEach((_,day)=>updateMapOrder(day));
      try{commitPlannerState();}catch{({trip,schedule,wishPlaces,dayRoutes,placeLibrary}=before);detail.textContent='取得した位置を保存できませんでした。元のデータを保持しています。';status.textContent=detail.textContent;return;}
      renderPlaces();renderTimeline();renderMap(activeDay);renderLibrary();
    }
    const report=refreshPlannerReadiness();
    if(!report.blocking&&!report.warnings.length){
      document.querySelector('#plannerSetupModal').classList.add('hidden');proceed=true;
    }else{
      detail.textContent=(plannerSkippedPlaceIds.length&&!report.candidates?'今回はすべての候補を除外しました。閉じて作成し直すか、別の場所を追加してください。':result.searched?`${result.found}件の位置を確認しました。残っている項目だけ確認してください。`:'下の項目だけ確認してください。')+(enriched.notes.length?` ${enriched.notes.slice(0,3).join('／')}`:'');
      status.textContent='必要な情報の確認で待機しています。まだ予定の作成は実行していません。';
    }
  }catch(error){detail.textContent=error.message||'情報の確認に失敗しました。再試行してください。';status.textContent=detail.textContent;}
  finally{setPlannerActivity(false);plannerPreparing=false;aiGenerating=false;syncPlannerScopeControls();}
  if(proceed)await generatePlannerProposal();
}
document.querySelector('#createAIPlan').onclick=startPlannerCreation;

function setPlannerActivity(active,message='予定を作成中'){
  document.querySelector('#plannerActivity').classList.toggle('hidden',!active);
  document.querySelector('#plannerActivityText').textContent=message;
  document.querySelector('#plannerSetupModal').setAttribute('aria-busy',String(active));
}
function cancelPlannerRequests(){
  plannerRequestController?.abort();plannerRequestController=null;
  if(facilityChoiceResolve){facilityChoiceResolve(null);facilityChoiceResolve=null;}
  document.querySelector('#facilityChoiceModal').classList.add('hidden');setPlannerActivity(false);
}
function searchFacilityInformation(place,background=false){
  const run=()=>fetchFacilityInformation(place,background);
  const result=facilityRequestQueue.then(run,run);facilityRequestQueue=result.catch(()=>{});return result;
}
async function fetchFacilityInformation(place,background=false){
  const controller=new AbortController();if(!background)plannerRequestController=controller;
  const timer=window.setTimeout(()=>controller.abort(),95000);
  try{
    const response=await fetch('/api/facilities',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:place.name,address:place.address||'',mode:place.searchMode==='keyword'?'keyword':'lookup'}),signal:controller.signal});
    if(!(response.headers.get('content-type')||'').includes('application/json'))throw Error('検索用サーバーを再起動してください。');
    const data=await response.json();if(!response.ok)throw Error(data.error||'検索できませんでした。');
    if(!Array.isArray(data.candidates))throw Error('検索結果を読み取れませんでした。');return data.candidates;
  }finally{window.clearTimeout(timer);if(plannerRequestController===controller)plannerRequestController=null;}
}
function renderFacilitySources(places,target){
  if(!target)return;
  const labels={address:'住所',openingTime:'開店・開場',closingTime:'閉店・閉場',lastEntryTime:'最終入場',duration:'滞在時間の目安',closedWeekdays:'定休日',feeJPY:'料金',category:'カテゴリー',environment:'屋内・屋外'};
  const groups=new Map();
  for(const place of places){
    const rows=[];
    for(const [key,source] of Object.entries(place.informationSources||{})){
      if(source.value!==undefined&&JSON.stringify(source.value)!==JSON.stringify(place[key]))continue;
      let url;try{url=new URL(source.url);if(url.protocol!=='https:')continue;}catch{continue;}
      let value=place[key]??'未確認';
      if(key==='closedWeekdays'&&Array.isArray(value))value=value.length?value.map(d=>['日','月','火','水','木','金','土'][d]).join('・'):'毎週の定休日なし';
      else if(key==='feeJPY'&&Number.isFinite(value))value=`¥${value.toLocaleString('ja-JP')}`;
      else if(key==='environment')value=({indoor:'屋内',outdoor:'屋外',both:'屋内・屋外'})[value]||'未確認';
      rows.push(`<div><dt>${escapeHTML(labels[key]||key)}</dt><dd>${escapeHTML(value)} <a href="${escapeHTML(url.href)}" target="_blank" rel="noopener noreferrer">取得元</a><small>${escapeHTML(String(source.checkedAt||'').slice(0,10))}確認${source.kind==='estimate'?'・目安':''}</small></dd></div>`);
    }
    if(!rows.length)continue;
    const key=place.id||JSON.stringify([place.name,place.address||'']);
    if(!groups.has(key))groups.set(key,{name:place.name,rows:[]});
    groups.get(key).rows=[...new Set([...groups.get(key).rows,...rows])];
  }
  target.innerHTML=[...groups.values()].map(group=>`<details class="facility-source-group"><summary><b>${escapeHTML(group.name)}</b><span>取得情報 ${group.rows.length}項目</span></summary><dl>${group.rows.join('')}</dl></details>`).join('');
}
async function chooseFacility(place,candidates,current){
  if(!current())return null;
  const modal=document.querySelector('#facilityChoiceModal'),error=document.querySelector('#facilityChoiceError');
  document.querySelector('#facilityChoiceName').textContent=`${place.name}：候補を選んでください。選択した施設の住所を使用して、作成を続けます。`;
  document.querySelector('#facilitySearchQuery').value=place.name;
  document.querySelector('#facilitySkip').textContent=place.id?'今回は除外':'今回は確定しない';
  error.textContent=place.mustInclude?'必須の場所です。確定しない場合は後で情報の補足が必要です。':'';
  modal.onkeydown=event=>{if(event.key==='Escape')closePlannerSetup();};
  modal.classList.remove('hidden');setPlannerActivity(false,'施設の選択を待っています');
  return await new Promise(resolve=>{
    let finished=false,searching=false;
    const finish=value=>{if(finished)return;finished=true;if(searching)plannerRequestController?.abort();facilityChoiceResolve=null;modal.classList.add('hidden');setPlannerActivity(true,'必要な情報を確認しています');resolve(value);};
    facilityChoiceResolve=finish;
    const render=()=>{
      document.querySelector('#facilityChoices').innerHTML=candidates.map((c,i)=>`<article class="facility-candidate"><b>${escapeHTML(c.name)}</b><p>${escapeHTML(c.facts.address.value)}</p><p><a href="${escapeHTML(c.facts.address.url)}" target="_blank" rel="noopener noreferrer">取得元を確認</a></p><button type="button" class="primary" data-facility-choice="${i}">この場所を選ぶ</button></article>`).join('');
      document.querySelectorAll('[data-facility-choice]').forEach(button=>button.onclick=()=>{if(!searching&&current())finish({...candidates[Number(button.dataset.facilityChoice)],selected:true});});
    };
    let skipConfirmed=false;
    render();document.querySelector('#facilitySkip').onclick=()=>{
      if(place.mustInclude&&!skipConfirmed){skipConfirmed=true;error.textContent='必須条件を今回だけ解除して除外しますか？もう一度押すと確定します。';document.querySelector('#facilitySkip').textContent='必須条件を解除して今回除外';return;}
      finish(place.id?{skip:true}:null);
    };
    document.querySelector('#facilityCancel').onclick=()=>{closePlannerSetup();};
    document.querySelector('#facilitySearchAgain').onclick=async()=>{
      if(searching||!current())return;const name=document.querySelector('#facilitySearchQuery').value.trim();if(!name){error.textContent='検索キーワードを入力してください。';return;}
      searching=true;error.textContent='候補を検索中…';
      try{const found=await searchFacilityInformation({name,address:'',searchMode:'keyword'});if(finished||!current())return;candidates=found;render();error.textContent=found.length?'候補を選んでください。':'特定できませんでした。地域や住所を補足してください。';}catch(e){if(!finished)error.textContent=e.message;}finally{searching=false;}
    };
  });
}

function renderPlaceInformationStatus(place){
  const job=placeInformationJobs.get(`${activeTripId}:${place.id}`);
  if(job)return '<span class="place-lookup-state" role="status">情報取得中…</span>';
  if(place.googlePlaceId&&GooglePlaceLinks.valid(place.googlePlaceId))return `<button type="button" class="place-lookup-state" data-google-place-info="${escapeHTML(place.id)}">Googleの施設情報</button><a class="place-lookup-state" href="${escapeHTML(GooglePlaceLinks.url(place.googlePlaceId,place.name))}" target="_blank" rel="noopener noreferrer">Googleマップで確認</a>`;
  const info=place.facilityLookup;
  const label=info&&!PlaceInformation.fresh(place)?'要確認':info?.status==='choice'?'候補を選ぶ':info?.status==='ready'&&TripGeo.valid(place)?'取得済み':info?'要確認':'情報を取得';
  return `<button type="button" class="place-lookup-state" data-place-lookup="${escapeHTML(place.id)}" title="${escapeHTML(info?.message||'キーワードを変えて場所を検索できます')}">${label}</button>`;
}
function commitPlaceInformation(result){
  if(result.stale)return false;
  const before=planningSnapshot();
  ({trip,schedule,wishPlaces,dayRoutes,placeLibrary}=result.snapshot);
  try{commitPlannerState();}catch{({trip,schedule,wishPlaces,dayRoutes,placeLibrary}=before);throw Error('取得した情報を保存できませんでした。登録済みの場所と入力内容は保持しています。');}
  renderPlaces();renderTimeline();renderMap(activeDay);renderLibrary();refreshPlannerReadiness();return true;
}
function enqueuePlaceInformation(id){
  const place=wishPlaces.find(p=>p.id===id);if(!place||place.googlePlaceId)return;
  const tripId=activeTripId,key=`${tripId}:${id}`;
  if(placeInformationJobs.has(key)){placeInformationJobs.get(key).rerun=true;return;}
  if(PlaceInformation.fresh(place)&&place.facilityLookup.status==='ready')return;
  const job={rerun:false};placeInformationJobs.set(key,job);renderPlaces();
  const run=async()=>{
    if(tripId!==activeTripId||aiGenerating)return;
    const original=wishPlaces.find(p=>p.id===id);if(!original||original.googlePlaceId)return;
    const expected=PlaceInformation.signature(original);let candidates=[],message='';
    try{candidates=await searchFacilityInformation(original,true);}catch(error){message=error.message||'情報取得に失敗しました。';}
    const current=()=>tripId===activeTripId&&!wishPlaces.find(p=>p.id===id)?.googlePlaceId&&!aiGenerating&&!(infoPlaceId===id&&!document.querySelector('#placeInfoModal').classList.contains('hidden'))&&!(editingPlaceId===id&&!placeEditModal.classList.contains('hidden'))&&PlaceInformation.signature(wishPlaces.find(p=>p.id===id)||{})===expected;
    if(!current())return;
    const candidate=candidates.length===1?candidates[0]:null;
    let point=TripGeo.valid(original)?{lat:original.lat,lng:original.lng}:null;
    if(candidates.length<=1&&!point)point=await geocodeAddress(original.address||candidate?.facts?.address?.value||'',original.name);
    if(!current())return;
    const result=PlaceInformation.result(planningSnapshot(),id,expected,candidate,point,{candidates:candidates.length>1?candidates:[],message:message||(!candidates.length?'出典付きの情報が不足しています。地域・支店名を補足して再検索できます。':'')});
    commitPlaceInformation(result);
  };
  placeInformationQueue=placeInformationQueue.then(run,run).catch(error=>{if(tripId===activeTripId)showPlaceAddNotice(error.message);}).finally(()=>{placeInformationJobs.delete(key);renderPlaces();if(job.rerun&&tripId===activeTripId&&!aiGenerating)enqueuePlaceInformation(id);});
}
async function openPlaceSearch(id){
  const original=wishPlaces.find(p=>p.id===id);if(!original)return;
  repairPlaceSession++;repairPlaceId=id;repairPlaceTrip=activeTripId;repairPlaceExpected=PlaceInformation.signature(original);
  document.querySelector('#repairPlaceName').value=original.name;
  document.querySelector('#repairPlaceAddress').value='';
  document.querySelector('#repairPlaceStatus').textContent='店名・地域・カテゴリーなど、探したい場所のキーワードを入力してください。';
  document.querySelector('#repairPlaceResults').innerHTML='';
  document.querySelector('#placeSearchModal').classList.remove('hidden');
  document.querySelector('#repairPlaceSearch').disabled=false;
  if(PlaceInformation.fresh(original)&&original.facilityLookup.candidates?.length)renderRepairCandidates(original.facilityLookup.candidates,repairPlaceSession);
  document.querySelector('#repairPlaceName').focus();
}
function closePlaceSearch(){repairPlaceSession++;document.querySelector('#placeSearchModal').classList.add('hidden');}
document.querySelector('#closePlaceSearch').onclick=closePlaceSearch;
document.querySelector('#placeSearchModal').onkeydown=event=>{if(event.key==='Escape')closePlaceSearch();};
function renderRepairCandidates(candidates,session){
  document.querySelector('#repairPlaceResults').innerHTML=candidates.map((c,i)=>`<article class="facility-candidate"><b>${escapeHTML(c.name)}</b><p>${escapeHTML(c.facts?.address?.value||'住所は未確認')}</p>${c.facts?.address?.url&&/^https:\/\//.test(c.facts.address.url)?`<a href="${escapeHTML(c.facts.address.url)}" target="_blank" rel="noopener noreferrer">取得元</a>`:''}<button type="button" class="primary" data-repair-choice="${i}">この場所を選ぶ</button></article>`).join('');
  document.querySelectorAll('[data-repair-choice]').forEach(button=>button.onclick=async()=>{
    if(session!==repairPlaceSession)return;
    const name=document.querySelector('#repairPlaceName').value.trim(),address=document.querySelector('#repairPlaceAddress').value.trim(),candidate=candidates[Number(button.dataset.repairChoice)];
    document.querySelectorAll('[data-repair-choice]').forEach(b=>b.disabled=true);
    document.querySelector('#repairPlaceSearch').disabled=true;
    document.querySelector('#repairPlaceStatus').textContent='選択した場所の位置を確認しています…';
    try{
      const point=candidate.point||await geocodeAddress(candidate.facts?.address?.value||address,candidate.name||name);
      if(session!==repairPlaceSession||repairPlaceTrip!==activeTripId)return;
      const result=PlaceInformation.result(planningSnapshot(),repairPlaceId,repairPlaceExpected,candidate.positionOnly?null:candidate,point,{name,address:candidate.facts?.address?.value||address,selected:!candidate.positionOnly,message:point?'':'位置は未確認です。住所を補足して再検索できます。'});
      if(result.stale){document.querySelector('#repairPlaceStatus').textContent='検索中にこの場所が編集されました。閉じて開き直してください。';return;}
      commitPlaceInformation(result);closePlaceSearch();showPlaceAddNotice(point?'場所の情報と位置を更新しました。':'情報を更新しました。位置は未取得です。');
    }catch(error){document.querySelector('#repairPlaceStatus').textContent=error.message;}finally{document.querySelector('#repairPlaceSearch').disabled=false;document.querySelectorAll('[data-repair-choice]').forEach(b=>b.disabled=false);}
  });
}
document.querySelector('#repairPlaceSearch').onclick=async()=>{
  const name=document.querySelector('#repairPlaceName').value.trim(),address=document.querySelector('#repairPlaceAddress').value.trim();
  if(!name){document.querySelector('#repairPlaceStatus').textContent='検索キーワードを入力してください。';return;}
  const session=++repairPlaceSession,tripId=activeTripId;
  document.querySelector('#repairPlaceSearch').disabled=true;
  document.querySelector('#repairPlaceResults').innerHTML='';document.querySelector('#repairPlaceStatus').textContent='キーワードに関連する場所を検索中…';
  try{
    await placeInformationQueue;
    if(session!==repairPlaceSession||tripId!==activeTripId)return;
    repairPlaceExpected=PlaceInformation.signature(wishPlaces.find(p=>p.id===repairPlaceId)||{});
    let candidates=[],failure='';
    try{candidates=await searchFacilityInformation({name,address,searchMode:'keyword'},true);}catch(e){failure=e.message;}
    if(session!==repairPlaceSession||tripId!==activeTripId)return;
    // Only grounded facility candidates can be selected from a keyword search.
    if(session!==repairPlaceSession||tripId!==activeTripId)return;
    renderRepairCandidates(candidates,session);
    document.querySelector('#repairPlaceStatus').textContent=candidates.length?'候補を選ぶと登録内容を更新します。':'特定できませんでした。地域やカテゴリーなどキーワードを変えて検索してください。'+(failure?` ${failure}`:'');
  }catch(e){document.querySelector('#repairPlaceStatus').textContent=e.message;}finally{if(session===repairPlaceSession)document.querySelector('#repairPlaceSearch').disabled=false;}
};

for(const selector of ['#repairPlaceName','#repairPlaceAddress'])document.querySelector(selector).oninput=()=>{
  repairPlaceSession++;document.querySelector('#repairPlaceResults').innerHTML='';document.querySelector('#repairPlaceSearch').disabled=false;
  document.querySelector('#repairPlaceStatus').textContent='入力を変更しました。この内容で再検索してください。';
};

function googleMapPoints(snapshot){
  const points=snapshot.wishPlaces.map(p=>({name:p.name,googlePlaceId:p.googlePlaceId,lat:p.lat,lng:p.lng}));
  const seen=new Set();for(const p of Object.values(snapshot.trip.lodgings||{}))if(!p.disabled&&!seen.has(p.googlePlaceId||p.name)){seen.add(p.googlePlaceId||p.name);points.push({name:p.name,googlePlaceId:p.googlePlaceId,...p.coordinates});}
  return points;
}
async function resolveGooglePositions(current,progress){
  const snapshot=planningSnapshot();const ids=new Map();
  for(const p of [...snapshot.wishPlaces,...Object.values(snapshot.trip.lodgings||{})])if(!p.disabled&&p.googlePlaceId&&!googlePositionCache.get(p.googlePlaceId))ids.set(p.googlePlaceId,p.name);
  for(const [id,name] of ids){if(!current())return;progress(`${name}：選択済みの施設の位置を確認しています…`);
    try{const data=await googlePlacesFetch('details',{id});if(!current())return;const place=data.places.find(p=>p.id===id);if(!place?.point)throw Error('位置を取得できませんでした。');googlePositionCache.put(id,place.point);}
    catch(error){if(current())throw Error(`${name}：${error.message} 施設の選び直しは不要です。再試行してください。`);return;}
  }
}
function cancelLodgingGoogleSearch(){window.clearTimeout(lodgingSearchTimer);lodgingSearchSequence++;lodgingSearchController?.abort();lodgingSearchController=null;}
function queueLodgingSearch(){
  cancelLodgingGoogleSearch();lodgingGoogleDraft=null;
  document.querySelector('#lodgingGoogleCandidates').innerHTML='';document.querySelector('#lodgingGoogleResults').hidden=true;
  document.querySelector('#lodgingGoogleRetry').hidden=true;
  document.querySelector('#lodgingGoogleStatus').textContent='入力を止めるとGoogleで検索します。候補を選ぶまでは手入力の宿泊先です。';
  if(!lodgingComposing&&document.querySelector('#lodgingNameInput').value.trim().length>=2)lodgingSearchTimer=window.setTimeout(searchLodgingGoogle,800);
}
async function searchLodgingGoogle(){
  window.clearTimeout(lodgingSearchTimer);if(lodgingComposing||lodgingModal.classList.contains('hidden'))return;
  const query=document.querySelector('#lodgingNameInput').value.trim();if(!query)return;
  lodgingSearchController?.abort();const sequence=++lodgingSearchSequence,session=lodgingEditSession,tripId=activeTripId,controller=new AbortController();lodgingSearchController=controller;
  const current=()=>sequence===lodgingSearchSequence&&session===lodgingEditSession&&tripId===activeTripId&&!lodgingModal.classList.contains('hidden')&&query===document.querySelector('#lodgingNameInput').value.trim();
  const timer=window.setTimeout(()=>controller.abort(),20000),status=document.querySelector('#lodgingGoogleStatus');status.textContent='Googleで宿泊先を検索中…';document.querySelector('#lodgingGoogleRetry').hidden=true;
  try{const r=await fetch('/api/google-places/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query}),signal:controller.signal});const data=await r.json();if(!current())return;if(!r.ok)throw Error(data.error||'検索できませんでした。');
    const places=Array.isArray(data.places)?data.places:[];
    const list=document.querySelector('#lodgingGoogleCandidates');list.innerHTML='';document.querySelector('#lodgingGoogleResults').hidden=!places.length;
    for(const p of places){const row=document.createElement('article');row.className='facility-candidate';const name=document.createElement('b');name.textContent=p.name;const address=document.createElement('p');address.textContent=p.address||'住所は未取得です';const link=document.createElement('a');link.textContent='Googleマップで確認';link.href=GooglePlaceLinks.url(p.id,query);link.target='_blank';link.rel='noopener noreferrer';
      const select=document.createElement('button');select.type='button';select.className='primary';select.textContent='この宿泊先を選ぶ';select.onclick=()=>{if(!current())return;lodgingGoogleDraft={id:p.id,query};googlePositionCache.put(p.id,p.point);lodgingSearchSequence++;list.innerHTML='';document.querySelector('#lodgingGoogleResults').hidden=true;status.textContent='宿泊先を選びました。日程を確認して「保存」で確定してください。';};row.append(name,address,link,select);
      for(const a of p.attributions||[]){const small=document.createElement('small');small.textContent=a.provider;row.append(small);}list.append(row);
    }
    status.textContent=places.length?'所在地を確認して宿泊先を選んでください。まだ保存していません。':'候補が見つかりませんでした。地域や支店名を補足してください。';document.querySelector('#lodgingGoogleRetry').hidden=places.length>0;
  }catch(error){if(current()){status.textContent=error.name==='AbortError'?'検索が時間切れになりました。再検索できます。':error.message;document.querySelector('#lodgingGoogleRetry').hidden=false;}}
  finally{window.clearTimeout(timer);if(lodgingSearchController===controller)lodgingSearchController=null;}
}
document.querySelector('#lodgingNameInput').addEventListener('input',queueLodgingSearch);
document.querySelector('#lodgingNameInput').addEventListener('compositionstart',()=>{lodgingComposing=true;cancelLodgingGoogleSearch();});
document.querySelector('#lodgingNameInput').addEventListener('compositionend',()=>{lodgingComposing=false;queueLodgingSearch();});
document.querySelector('#lodgingNameInput').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing&&!lodgingComposing){event.preventDefault();searchLodgingGoogle();}});
document.querySelector('#lodgingGoogleRetry').onclick=searchLodgingGoogle;

function closeGooglePlaces(){window.clearTimeout(googleSearchTimer);googleCollectionSuspended=false;googlePlacesSession++;googlePlacesController?.abort();googlePlacesController=null;googlePlacesResults=[];document.querySelector('#googlePlacesResults').innerHTML='';document.querySelector('#googlePlacesModal').classList.add('hidden');}
function updateGoogleExternalLink(){document.querySelector('#googlePlacesExternalSearch').href=`https://www.google.com/maps/search/?${new URLSearchParams({api:'1',query:document.querySelector('#googlePlacesQuery').value.trim()||'日本'})}`;}
async function googlePlacesFetch(path,input){
  const controller=new AbortController();googlePlacesController=controller;const timer=window.setTimeout(()=>controller.abort(),20000);
  try{
    const response=await fetch(`/api/google-places/${path}`,{method:input?'POST':'GET',headers:input?{'Content-Type':'application/json'}:{},...(input?{body:JSON.stringify(input)}:{}),signal:controller.signal});
    if(!(response.headers.get('content-type')||'').includes('application/json'))throw Error('Google接続用のViteサーバーを再起動してください。');
    const data=await response.json();if(!response.ok)throw Error(data.error||'Googleの検索に失敗しました。');return data;
  }catch(error){if(error.name==='AbortError')throw Error('Google検索を中止したか時間切れになりました。入力内容は保持しています。');throw error;}finally{window.clearTimeout(timer);if(googlePlacesController===controller)googlePlacesController=null;}
}
function renderGoogleCollection(){
  document.querySelector('#googleCollectionStays').innerHTML=Object.entries(trip.lodgings||{}).filter(([date,p])=>!p.disabled&&date<=trip.endDate).map(([date,p])=>`<li>${escapeHTML(p.name)} <small>${escapeHTML(p.stayRange?.start||date)} 〜 ${escapeHTML(p.stayRange?.end||'')}（チェックアウト）</small></li>`).join('')||'<li>宿泊先は後から追加できます</li>';
  document.querySelector('#googleCollectionCount').textContent=`追加した場所：${wishPlaces.length}件`;
  document.querySelector('#googleCollectionList').innerHTML=wishPlaces.map(p=>`<li>${escapeHTML(p.name)} <small>${p.googlePlaceId?'Googleマップと関連付け済み':'場所情報は未確認'}</small></li>`).join('')||'<li class="muted">まだ追加していません</li>';
}
async function openGooglePlaces(targetId=null,details=false,collection=false){
  window.clearTimeout(googleSearchTimer);googleCollectionMode=collection;googleCollectionSuspended=false;googleComposing=false;
  document.querySelector('#googleCollectionIntro').hidden=!collection;
  document.querySelector('#googleCollectionActions').hidden=!collection;
  document.querySelector('#googlePlacesLabel').hidden=collection;
  document.querySelector('#googlePlacesLabelCaption').hidden=collection;
  document.querySelector('#googlePlacesModal').classList.toggle('collecting-places',collection);
  if(collection){document.querySelector('#googleCollectionTrip').textContent=`${trip.name} · ${trip.startDate} 〜 ${trip.endDate}`;renderGoogleCollection();}

  googlePlacesController?.abort();const session=++googlePlacesSession;googlePlacesTrip=activeTripId;googlePlacesTarget=targetId;googlePlacesResults=[];googlePlacesConfigured=false;googlePlacesBusy=false;
  const place=wishPlaces.find(p=>p.id===targetId);
  document.querySelector('#googlePlacesTitle').textContent=collection?'行きたい場所を集める':place?'Googleマップの場所と関連付け':'Googleマップから場所を追加';
  document.querySelector('#googlePlacesQuery').value=place?.name||'';
  document.querySelector('#googlePlacesLabel').value=place?.name||'';
  document.querySelector('#googlePlacesResults').innerHTML='';document.querySelector('#googlePlacesStatus').textContent='Googleの接続設定を確認しています…';
  document.querySelector('#googlePlacesSearch').hidden=collection;document.querySelector('#googlePlacesSearch').textContent=collection?'再検索':'Googleで検索';
  document.querySelector('#googlePlacesSearch').disabled=true;document.querySelector('#googlePlacesModal').classList.remove('hidden');updateGoogleExternalLink();
  document.querySelector('#googlePlacesQuery').focus();
  try{
    const status=await googlePlacesFetch('status');if(googlePlacesTrip!==activeTripId||document.querySelector('#googlePlacesModal').classList.contains('hidden'))return;
    googlePlacesConfigured=Boolean(status.configured);
    document.querySelector('#googlePlacesSearch').disabled=!status.configured;
    document.querySelector('#googlePlacesStatus').textContent=status.configured?'検索キーワードを入力してGoogleで探せます。':'GoogleのAPIキーが未設定です。下の設定方法を確認してください。別画面のGoogleマップは設定なしでも開けます。';
    if(collection&&status.configured)scheduleGoogleSearch();
    if(details&&place?.googlePlaceId&&status.configured){const data=await googlePlacesFetch('details',{id:place.googlePlaceId});if(session!==googlePlacesSession||googlePlacesTrip!==activeTripId)return;googlePlacesResults=data.places;renderGooglePlacesResults(session);}
  }catch(error){if(session===googlePlacesSession)document.querySelector('#googlePlacesStatus').textContent=error.message;}
}
function renderGooglePlacesResults(session){
  if(!Array.isArray(googlePlacesResults))throw Error('Googleの検索結果を読み取れませんでした。');
  const url=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:'';}catch{return '';}};
  document.querySelector('#googlePlacesResults').innerHTML=googlePlacesResults.map((p,i)=>`<article class="facility-candidate"><b>${escapeHTML(p.name)}</b><p>${escapeHTML(p.address||'住所は未取得です')}</p><a href="${escapeHTML(url(p.mapsUrl))}" target="_blank" rel="noopener noreferrer">Googleマップで確認</a>${(p.attributions||[]).map(a=>`<small>${url(a.url)?`<a href="${escapeHTML(url(a.url))}" target="_blank" rel="noopener noreferrer">${escapeHTML(a.provider)}</a>`:escapeHTML(a.provider)}</small>`).join('')}<button type="button" class="primary" data-google-result="${i}">${googlePlacesTarget?'この施設と関連付け':'行きたい場所に登録'}</button></article>`).join('');
  document.querySelectorAll('[data-google-result]').forEach(button=>button.onclick=()=>{
    if(session!==googlePlacesSession||googlePlacesTrip!==activeTripId)return;
    const selected=googlePlacesResults[Number(button.dataset.googleResult)];if(!selected)return;
    try{
      const label=document.querySelector('#googlePlacesLabel').value.trim()||document.querySelector('#googlePlacesQuery').value.trim();
      const result=GooglePlaceLinks.link(planningSnapshot(),selected.id,label,googlePlacesTarget,`place-${globalThis.crypto?.randomUUID?.()||Date.now()}`);
      // Google response names/addresses/coordinates stay only in this open panel, never in localStorage or OSM layers.
      commitPlaceInformation(result);googlePositionCache.put(selected.id,selected.point);refreshPlannerReadiness();renderMap(activeDay);
      if(googleCollectionMode){
        window.clearTimeout(googleSearchTimer);googlePlacesSession++;googlePlacesResults=[];
        document.querySelector('#googlePlacesResults').innerHTML='';
        document.querySelector('#googlePlacesQuery').value='';document.querySelector('#googlePlacesLabel').value='';
        renderGoogleCollection();updateGoogleExternalLink();
        document.querySelector('#googlePlacesStatus').textContent=result.added?'追加しました。続けて次の場所を入力してください。':'この施設は追加済みです。次の場所を入力してください。';
        document.querySelector('#googlePlacesQuery').focus();return;
      }
      closeGooglePlaces();showPlaceAddNotice(result.added?'Googleマップと関連付けて行きたい場所に登録しました。':'Googleマップの施設を関連付けました。');
    }catch(error){document.querySelector('#googlePlacesStatus').textContent=error.message;}
  });
  document.querySelector('#googlePlacesSearch').hidden=googleCollectionMode&&googlePlacesResults.length>0;
  document.querySelector('#googlePlacesStatus').textContent=googlePlacesResults.length?`${googlePlacesResults.length}件の候補です。Googleマップで確認して選んでください。`:'Googleで候補が見つかりませんでした。キーワードを変えて検索してください。';
}
document.querySelector('#googlePlacesOpen').onclick=()=>openGooglePlaces();
document.querySelector('#googlePlacesRepair').onclick=()=>openGooglePlaces(repairPlaceId);
document.querySelector('#googlePlacesClose').onclick=closeGooglePlaces;
document.querySelector('#googlePlacesModal').onkeydown=event=>{if(event.key==='Escape')closeGooglePlaces();};
function scheduleGoogleSearch(){
  window.clearTimeout(googleSearchTimer);
  if(!googleCollectionMode||googleComposing||!googlePlacesConfigured||googlePlacesTrip!==activeTripId||document.querySelector('#googlePlacesModal').classList.contains('hidden'))return;
  if(document.querySelector('#googlePlacesQuery').value.trim().length<2)return;
  googleSearchTimer=window.setTimeout(()=>{if(!googlePlacesBusy)runGoogleSearch();},800);
}
document.querySelector('#googlePlacesQuery').oninput=()=>{document.querySelector('#googlePlacesSearch').hidden=googleCollectionMode;googlePlacesSession++;if(googlePlacesBusy)googlePlacesController?.abort();googlePlacesBusy=false;googlePlacesResults=[];document.querySelector('#googlePlacesResults').innerHTML='';document.querySelector('#googlePlacesSearch').disabled=!googlePlacesConfigured;updateGoogleExternalLink();scheduleGoogleSearch();};
document.querySelector('#googlePlacesQuery').addEventListener('compositionstart',()=>{googleComposing=true;window.clearTimeout(googleSearchTimer);});
document.querySelector('#googlePlacesQuery').addEventListener('compositionend',()=>{googleComposing=false;scheduleGoogleSearch();});
document.querySelector('#googleCollectionDone').onclick=()=>{closeGooglePlaces();document.querySelector('.places').scrollIntoView({behavior:'smooth',block:'start'});document.querySelector('#addPlaceBtn').focus({preventScroll:true});};
document.querySelector('#googleCollectionLodging').onclick=()=>{
  window.clearTimeout(googleSearchTimer);googlePlacesSession++;googlePlacesController?.abort();googlePlacesBusy=false;googleCollectionSuspended=true;
  document.querySelector('#googlePlacesSearch').disabled=!googlePlacesConfigured;
  document.querySelector('#googlePlacesResults').innerHTML='';googlePlacesResults=[];
  document.querySelector('#googlePlacesStatus').textContent='続けて行きたい場所を検索できます。';
  document.querySelector('#googlePlacesModal').classList.add('hidden');openLodgingSettings();
};
async function runGoogleSearch(){
  window.clearTimeout(googleSearchTimer);if(googleComposing||googlePlacesBusy||!googlePlacesConfigured)return;
  const query=document.querySelector('#googlePlacesQuery').value.trim();if(!query){document.querySelector('#googlePlacesStatus').textContent='検索キーワードを入力してください。';return;}
  const session=++googlePlacesSession,tripId=activeTripId;googlePlacesBusy=true;
  document.querySelector('#googlePlacesSearch').hidden=googleCollectionMode;document.querySelector('#googlePlacesSearch').disabled=true;document.querySelector('#googlePlacesResults').innerHTML='';googlePlacesResults=[];document.querySelector('#googlePlacesStatus').textContent='Googleで場所を検索中…';
  try{const data=await googlePlacesFetch('search',{query});if(session!==googlePlacesSession||tripId!==activeTripId)return;googlePlacesResults=data.places;renderGooglePlacesResults(session);}catch(error){if(session===googlePlacesSession){document.querySelector('#googlePlacesStatus').textContent=error.message;document.querySelector('#googlePlacesSearch').hidden=false;}}finally{if(session===googlePlacesSession){googlePlacesBusy=false;document.querySelector('#googlePlacesSearch').disabled=!googlePlacesConfigured;}}
}
document.querySelector('#googlePlacesSearch').onclick=runGoogleSearch;
document.querySelector('#googlePlacesQuery').addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.isComposing&&event.keyCode!==229){event.preventDefault();const button=document.querySelector('#googlePlacesSearch');if(!button.disabled)runGoogleSearch();}
});
