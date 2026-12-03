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

let plannerUndo = clone(tripRecords.find(record => record.id === activeTripId)?.plannerUndo || null);
let editingPlaceId = null;
let aiProposal = null;
let aiProposalSnapshot = null;
let aiProposalTripId = null;
let aiPreviewMap = null;
let aiPreviewLayers = null;
let aiPreviewSequence = 0;
let aiGenerating = false;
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
  return clone({ trip, schedule, wishPlaces, dayRoutes, placeLibrary });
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
  scope.innerHTML = '<option value="all">旅行全体</option>' + tripDates().map((date, day) => `<option value="${day}">${displayDate(date)}だけ</option>`).join('');
  scope.value = [...scope.options].some(option => option.value === previous) ? previous : 'all';
  document.querySelector('#undoAIPlan').disabled = !plannerUndo;
}

function currentTripSnapshot() {
  return { id: activeTripId, trip: clone(trip), schedule: clone(schedule), wishPlaces: clone(wishPlaces), placeLibrary: clone(placeLibrary), dayRoutes: clone(dayRoutes), plannerUndo: clone(plannerUndo), updatedAt: new Date().toISOString() };
}

function persistTripCollection() {
  const index = tripRecords.findIndex(record => record.id === activeTripId);
  if (index >= 0) tripRecords[index] = currentTripSnapshot();
  else tripRecords.push(currentTripSnapshot());
  localStorage.setItem('tripflow-trips', JSON.stringify(tripRecords));
  localStorage.setItem('tripflow-active-trip-id', activeTripId);
}

const map = L.map('realMap', { scrollWheelZoom: false }).setView([26.36, 127.76], 10);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
const markerLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);
const markerByPointId = new Map();
let routeRequestSequence = 0;
const timeline = document.querySelector('#timeline');
const transportMode = document.querySelector('#transportMode');
const navigationLink = document.querySelector('#navigationLink');
let activeDay = 0;
let editingPlaces = false;
let editingScheduleIndex = null;
let selectedPlacePriority = 3;

function save() {
  localStorage.setItem('tripflow-schedule', JSON.stringify(schedule));
  localStorage.setItem('tripflow-transport-modes', JSON.stringify(dayRoutes.map(route => route.mode)));
  localStorage.setItem('tripflow-trip', JSON.stringify(trip));
  localStorage.setItem('tripflow-wish-places', JSON.stringify(wishPlaces));
  localStorage.setItem('tripflow-place-library', JSON.stringify(placeLibrary));
  persistTripCollection();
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
  const visible = placeLibrary.filter(place => libraryFilter === 'all' ? (place.favorite || place.visited) : place[libraryFilter]);
  list.innerHTML = visible.length ? visible.map(place => `<div class="library-item"><div class="library-item-icon">${place.icon || '📍'}</div><div class="library-item-body"><b>${place.name}</b><span>${place.lastVisited ? `${place.lastVisited.replaceAll('-', '/')}に訪問` : 'お気に入りとして保存'}</span><div class="library-badges">${place.favorite ? '<span class="library-badge favorite">♥ お気に入り</span>' : ''}${place.visited ? '<span class="library-badge">✓ 行った場所</span>' : ''}</div></div><button class="favorite-btn ${place.favorite ? 'active' : ''}" data-library-favorite="${place.id}" aria-label="お気に入り${place.favorite ? 'を解除' : 'に追加'}">♥</button></div>`).join('') : '<div class="empty-state">この分類に保存された場所はまだありません。</div>';
  list.querySelectorAll('[data-library-favorite]').forEach(button => button.onclick = () => toggleFavorite(placeLibrary.find(place => place.id === button.dataset.libraryFavorite)));
  document.querySelectorAll('.library-filter').forEach(button => button.classList.toggle('active', button.dataset.filter === libraryFilter));
}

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
  activeDay = Math.min(day, dates.length - 1);
  document.querySelectorAll('.day').forEach(button => button.classList.toggle('active', Number(button.dataset.day) === activeDay));
  document.querySelector('#itineraryDate').textContent = displayDate(dates[activeDay]);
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

function addWishPlace(index, targetDay = null) {
  const place = wishPlaces[index];
  if (Number.isInteger(targetDay)) place.visitDate = isoDate(tripDates()[targetDay]);
  if (!Number.isInteger(targetDay)) place.visitDate = ['fixed', 'prefer'].includes(place.visitRule) && place.conditionDate ? place.conditionDate : isoDate(tripDates()[activeDay]);
  const day = tripDates().findIndex(date => isoDate(date) === place.visitDate);
  if (day < 0) return;
  place.added = true;
  const route = dayRoutes[day];
  const existingPoint = route.points.find(point => point.id === place.id || point.name === place.name);
  if (existingPoint) existingPoint.id = place.id;
  else if (Number.isFinite(place.lat) && Number.isFinite(place.lng)) route.points.push({ id: place.id, name: place.name, lat: place.lat, lng: place.lng });
  if (!schedule.some(item => item.id === place.id && item.day === day)) {
    schedule.push({ id: place.id, day, time: '未定', title: place.name, purpose: '観光', location: place.name, address: place.address || '', duration: place.duration, meta: `優先度：${'★'.repeat(priorityValue(place.priority))}${'☆'.repeat(5 - priorityValue(place.priority))}`, done: false });
  }
  syncLodgingSchedules();
  updateMapOrder(day);
  save();
  renderPlaces();
  if (activeDay === day) { renderTimeline(); renderMap(day); }
  showSaved(`${displayDate(tripDates()[day])}に追加しました`);
}

function removeFromSchedule(index) {
  const item = schedule[index];
  if (!item || item.locked) return;
  const route = dayRoutes[item.day] || { points: [] };
  const point = route.points.find(candidate => candidate.id === item.id);
  let place = wishPlaces.find(candidate => candidate.id === item.id);
  if (!place) {
    place = {
      id: item.id,
      name: item.location || item.title,
      icon: '📍',
      priority: 'あとで検討',
      duration: item.duration || '未定',
      lat: point?.lat,
      lng: point?.lng,
      visitDate: '',
      added: false
    };
    wishPlaces.push(place);
  } else {
    place.visitDate = '';
    place.added = false;
  }
  schedule.splice(index, 1);
  route.points = route.points.filter(candidate => candidate.id !== item.id);
  save();
  renderPlaces();
  renderTimeline();
  renderMap(activeDay);
  showSaved(`${place.name}を行きたい場所に戻しました`);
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
  document.querySelector('#placesList').innerHTML = wishPlaces.length ? wishPlaces.map((place, index) => { const priority = priorityValue(place.priority); return `<div class="place-row" draggable="${!editingPlaces}" data-place-index="${index}"><div class="place-drag-handle" aria-hidden="true">⋮⋮</div><div class="place-img ${place.id === 'churaumi' ? 'chura-img' : place.id === 'shurijo' ? 'castle-img' : ''}">${place.icon || '📍'}</div><div class="place-main"><div class="place-title-row"><b>${place.name}</b>${!editingPlaces ? `<button class="favorite-btn ${isFavorite(place.id) ? 'active' : ''}" data-place-favorite="${index}" aria-label="お気に入り${isFavorite(place.id) ? 'を解除' : 'に追加'}">♥</button>` : ''}</div><div class="star-rating list-star-rating" role="radiogroup" aria-label="${place.name}の優先度">${[1,2,3,4,5].map(value => `<button type="button" data-priority-index="${index}" data-value="${value}" class="${value <= priority ? 'filled' : ''}" aria-label="優先度${value}" aria-checked="${value === priority}">${value <= priority ? '★' : '☆'}</button>`).join('')}<span>${priority}/5</span></div><span class="place-duration">目安の所要時間：${place.duration}</span>${renderVisitCondition(place, index)}<button class="text-btn place-details" data-place-details="${index}">情報を編集</button>${place.address ? `<span>${escapeHTML(place.address)}</span>` : ''}</div>${editingPlaces ? `<button class="delete-place" data-index="${index}" aria-label="${place.name}を削除" title="削除">🗑</button>` : `<button class="small-btn add-place" data-index="${index}">${place.added ? '追加済み' : '追加'}</button>`}</div>`; }).join('') : '<div class="empty-state">行きたい場所はまだありません。「＋ 場所を追加」から登録できます。</div>';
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
  document.querySelectorAll('.add-place').forEach(button => button.onclick = () => addWishPlace(Number(button.dataset.index)));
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
  if (!points.length) { map.setView([26.36, 127.76], 9); return; }
  map.fitBounds(L.latLngBounds(points.map(point => [point.lat, point.lng])), { padding: [24, 24] });
}

function formatRouteDuration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}時間${rest ? `${rest}分` : ''}` : `${rest}分`;
}

async function fetchRoadRoute(day, route, requestId) {
  if (route.points.length < 2) return;
  const segments = route.points.slice(0, -1).map((from, index) => {
    const to = route.points[index + 1];
    return { from, to, key: segmentKey(from, to), mode: effectiveSegmentMode(route, from, to) };
  });
  const roadSegments = segments.filter(segment => ['driving', 'taxi'].includes(segment.mode));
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
  const route = dayRoutes[day] || { mode: '', points: [] };
  route.legMetrics = {};
  markerLayer.clearLayers();
  routeLayer.clearLayers();
  markerByPointId.clear();
  route.points.forEach((point, index) => {
    const icon = L.divIcon({ className: '', html: `<div class="map-marker">${index + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
    const scheduled = schedule.find(item => item.id === point.id && item.day === day);
    const details = scheduled ? `<div class="map-popup"><b>${index + 1}. ${scheduled.title}</b><span>${scheduled.time}</span>${scheduled.address ? `<span>${scheduled.address}</span>` : ''}</div>` : `<div class="map-popup"><b>${index + 1}. ${point.name}</b><span>予定の詳細は未設定</span></div>`;
    const marker = L.marker([point.lat, point.lng], { icon }).bindPopup(details).addTo(markerLayer);
    if (point.id) {
      markerByPointId.set(point.id, marker);
      marker.on('click', () => focusSchedule(point.id, false));
    }
  });
  document.querySelector('#mapTitle').textContent = route.points.length ? route.points.map(point => point.name).join(' → ') : 'この日の場所は未登録';
  transportMode.value = route.mode;
  const status = document.querySelector('#routeStatus');
  document.querySelector('#routeMetrics').textContent = '距離・時間・料金：未取得';
  const hasConfiguredMode = Boolean(route.mode || Object.values(route.segmentModes || {}).some(Boolean));
  if (hasConfiguredMode) {
    const supportsRoadRoute = route.points.slice(0, -1).some((point, index) => ['driving', 'taxi'].includes(effectiveSegmentMode(route, point, route.points[index + 1])));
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
  fitPoints(route.points);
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
  map.panTo(marker.getLatLng());
  marker.openPopup();
  marker.getElement()?.classList.add('map-marker-focused');
  document.querySelector('.map-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(() => map.invalidateSize(), 350);
}

function moveSchedule(from, to) {
  if (from === to || to < 0 || to >= schedule.length || schedule[from]?.locked || schedule[to]?.locked) return;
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

function renderTimeline() {
  const visible = schedule.map((item, globalIndex) => ({ item, globalIndex })).filter(entry => entry.item.day === activeDay);
  visible.forEach((entry, index) => {
    const item = entry.item;
    const originalStart = /^\d{2}:\d{2}$/.test(item.time) ? minutesFromTime(item.time) : 9 * 60;
    const previous = visible[index - 1];
    const travel = previous ? travelTimeBetween(previous.item, item) : null;
    const start = item.locked || item.preserveTime ? originalStart : previous && Number.isFinite(travel?.minutes) ? previous.endMinutes + travel.minutes : originalStart;
    entry.startMinutes = start;
    entry.endMinutes = start + stayTimeMinutes(item);
    entry.startTime = timeFromMinutes(start);
    entry.endTime = timeFromMinutes(entry.endMinutes);

  });
  timeline.innerHTML = visible.length ? visible.map(({ item, globalIndex, startTime, endTime }, visibleIndex) => { const number = visitNumber(item.id); const previous = visible[visibleIndex - 1]?.item; const next = visible[visibleIndex + 1]?.item; const state = temporalState(item, visible); return `<div class="item ${state === 'current' ? 'current-slot' : state === 'next' ? 'next-slot' : ''}" draggable="${!item.locked}" data-index="${globalIndex}" data-id="${item.id}"><div class="time">${startTime}${state ? `<span class="time-status ${state}">${state === 'current' ? '現在' : '次'}</span>` : ''}</div><div class="visit-number" aria-label="地図番号 ${number || 'なし'}">${number || '–'}</div><div class="item-body"><div class="place-title-row"><button type="button" class="schedule-title-button" data-edit-title-index="${globalIndex}" aria-label="${item.title}を編集">${item.title}</button></div><span class="schedule-time-slot">${startTime}〜${endTime}</span>${item.lodgingLatestTime ? `<span class="lodging-deadline">最終到着 ${item.lodgingLatestTime}</span>` : ''}${scheduleMetaText(item) ? `<span>${scheduleMetaText(item)}</span>` : ''}<div class="item-detail-row">${item.address ? `<button class="address-link" data-item-id="${item.id}" aria-label="地図で${item.address}を表示">📍 ${item.address}</button>` : '<span class="address-missing">位置情報未登録</span>'}</div></div><div class="item-actions"><button class="favorite-btn ${isFavorite(item.id) ? 'active' : ''}" data-schedule-favorite="${globalIndex}" aria-label="お気に入り${isFavorite(item.id) ? 'を解除' : 'に追加'}">♥</button><button class="lock-schedule ${item.locked ? 'active' : ''}" data-index="${globalIndex}" aria-label="${item.locked ? '予定の固定を解除' : '予定を固定'}">${item.locked ? '🔒' : '🔓'}</button><button class="move-btn" data-move="up" data-index="${globalIndex}" data-target="${visible[visibleIndex - 1]?.globalIndex ?? -1}" aria-label="上へ移動" ${!previous || item.locked || previous.locked ? 'disabled' : ''}>↑</button><button class="move-btn" data-move="down" data-index="${globalIndex}" data-target="${visible[visibleIndex + 1]?.globalIndex ?? -1}" aria-label="下へ移動" ${!next || item.locked || next.locked ? 'disabled' : ''}>↓</button><button class="mobile-edit-schedule edit-schedule" data-index="${globalIndex}" aria-label="予定を編集">✎</button>${!item.locked ? `<button class="mobile-remove-schedule remove-schedule" data-index="${globalIndex}" aria-label="予定から外す">🗑</button>` : ''}<button class="action-menu-toggle" data-index="${globalIndex}" aria-label="その他の操作" aria-expanded="false">⋮</button><div class="item-menu hidden"><button class="edit-schedule" data-index="${globalIndex}">予定を編集</button>${!item.locked ? `<button class="remove-schedule" data-index="${globalIndex}">予定から外す</button>` : ''}</div></div></div>`; }).join('') : '<div class="empty-state">この日の予定はまだありません。行きたい場所から追加できます。</div>';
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
  document.querySelectorAll('.remove-schedule').forEach(button => button.onclick = () => removeFromSchedule(Number(button.dataset.index)));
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
    item.addEventListener('drop', event => { event.preventDefault(); item.classList.remove('drop-target'); moveSchedule(Number(event.dataTransfer.getData('text/plain')), Number(item.dataset.index)); });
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
  document.querySelectorAll('.item[draggable="true"]').forEach(item => {
    let longPressTimer = null;
    let active = false;
    let startX = 0;
    let startY = 0;
    let targetItem = null;
    const clearTarget = () => {
      document.querySelectorAll('.item.touch-drop-target').forEach(card => card.classList.remove('touch-drop-target'));
      targetItem = null;
    };
    const cancelLongPress = () => {
      window.clearTimeout(longPressTimer);
      longPressTimer = null;
    };
    item.addEventListener('touchstart', event => {
      if (event.touches.length !== 1 || event.target.closest('button,a,input,select,textarea,label')) return;
      const touch = event.touches[0];
      startX = touch.clientX;
      startY = touch.clientY;
      cancelLongPress();
      longPressTimer = window.setTimeout(() => {
        active = true;
        item.classList.add('touch-reordering');
        if (navigator.vibrate) navigator.vibrate(25);
      }, 400);
    }, { passive: true });
    item.addEventListener('touchmove', event => {
      const touch = event.touches[0];
      if (!touch) return;
      if (!active) {
        if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > 10) cancelLongPress();
        return;
      }
      event.preventDefault();
      const candidate = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('.item[draggable="true"]');
      if (candidate === item || candidate === targetItem) return;
      clearTarget();
      if (candidate) {
        targetItem = candidate;
        targetItem.classList.add('touch-drop-target');
      }
    }, { passive: false });
    item.addEventListener('touchend', event => {
      cancelLongPress();
      if (!active) return;
      event.preventDefault();
      const from = Number(item.dataset.index);
      const to = targetItem ? Number(targetItem.dataset.index) : from;
      item.classList.remove('touch-reordering');
      clearTarget();
      active = false;
      if (from !== to) moveSchedule(from, to);
    }, { passive: false });
    item.addEventListener('touchcancel', () => {
      cancelLongPress();
      item.classList.remove('touch-reordering');
      clearTarget();
      active = false;
    });
  });
  updateProgress();
}

document.querySelector('#fitMap').onclick = () => fitPoints(dayRoutes[activeDay].points);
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
document.querySelector('#newTripBtn').onclick = () => {
  creatingTrip = true;
  const today = new Date();
  const end = new Date(today); end.setDate(end.getDate() + 2);
  document.querySelector('#tripEditModal h2').textContent = '新しい旅行を作成';
  document.querySelector('#tripNameInput').value = '';
  document.querySelector('#tripStartInput').value = isoDate(today);
  document.querySelector('#tripEndInput').value = isoDate(end);
  document.querySelector('#tripCurrencyInput').value = 'JPY';
  document.querySelector('#tripEditError').textContent = '';
  tripListModal.classList.add('hidden');
  tripEditModal.classList.remove('hidden');
};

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
      const item = { ...existing, id, day, time: lodging.arrivalTime || '19:00', title: `${lodging.name}へ到着・宿泊`, location: lodging.name, address: lodging.address || '', duration: '60分', stayMinutes: 60, purpose: '宿泊', meta: `${inherited ? '連泊 · ' : ''}${lodging.checkInTime ? `チェックイン ${lodging.checkInTime}以降` : '宿泊先'}`, locked: true, preserveTime: true, lodgingLatestTime: lodging.latestArrivalTime || '' };
      const last = schedule.reduce((value, entry, index) => entry.day === day ? index : value, -1);
      schedule.splice(last + 1, 0, item);
      const point = lodging.coordinates || (existing?.location === lodging.name && existing?.address === lodging.address ? previousPoint : null);
      if (point) route.points.push({ ...point, id, name: lodging.name });
    }
    updateMapOrder(day);
  });
}
function openLodgingSettings() {
  const date = tripDates()[activeDay];
  const { lodging, inherited } = currentOrPreviousLodging(activeDay);
  document.querySelector('#lodgingTargetDate').textContent = `${displayDate(date)}${inherited ? '（前日の宿泊先を引き継いでいます）' : ''}`;
  document.querySelector('#lodgingNameInput').value = lodging?.name || '';
  document.querySelector('#lodgingAddressInput').value = lodging?.address || '';
  document.querySelector('#lodgingCheckInInput').value = lodging?.checkInTime || '';
  document.querySelector('#lodgingArrivalInput').value = lodging?.arrivalTime || '19:00';
  document.querySelector('#lodgingLatestInput').value = lodging?.latestArrivalTime || '21:00';
  document.querySelector('#lodgingError').textContent = '';
  document.querySelector('#removeLodging').disabled = !lodging;
  lodgingModal.classList.remove('hidden');
}
document.querySelector('#lodgingSettingsBtn').onclick = openLodgingSettings;
document.querySelector('#closeLodging').onclick = () => lodgingModal.classList.add('hidden');
document.querySelector('#removeLodging').onclick = () => {
  const key = lodgingDateKey();
  const itemId = `lodging-${key}`;
  trip.lodgings ||= {};
  trip.lodgings[key] = { disabled: true };
  schedule = schedule.filter(item => item.id !== itemId);
  const route = dayRoutes[activeDay];
  if (route) route.points = route.points.filter(point => point.id !== itemId);
  syncLodgingSchedules();
  save();
  lodgingModal.classList.add('hidden');
  renderTimeline();
  renderMap(activeDay);
  showSaved('この日から宿泊設定を解除しました');
};
document.querySelector('#saveLodging').onclick = async () => {
  const clean = value => value.trim().replace(/[<>&"]/g, '');
  const name = clean(document.querySelector('#lodgingNameInput').value);
  const address = clean(document.querySelector('#lodgingAddressInput').value);
  const checkInTime = document.querySelector('#lodgingCheckInInput').value;
  const arrivalTime = document.querySelector('#lodgingArrivalInput').value;
  const latestArrivalTime = document.querySelector('#lodgingLatestInput').value;
  const error = document.querySelector('#lodgingError');
  if (!name) { error.textContent = 'ホテル・宿泊先を入力してください。'; return; }
  if (!arrivalTime) { error.textContent = '到着希望時刻を入力してください。'; return; }
  if (latestArrivalTime && latestArrivalTime < arrivalTime) { error.textContent = '最終到着時刻は到着希望時刻以降にしてください。'; return; }
  const key = lodgingDateKey();
  const itemId = `lodging-${key}`;
  const button = document.querySelector('#saveLodging');
  button.disabled = true;
  button.textContent = address ? '住所を検索中…' : '保存中…';
  const coordinates = address ? await geocodeAddress(address, name) : null;
  trip.lodgings ||= {};
  trip.lodgings[key] = { name, address, checkInTime, arrivalTime, latestArrivalTime, currency: 'JPY' };
  if (coordinates) trip.lodgings[key].coordinates = coordinates;
  syncLodgingSchedules();
  save();
  button.disabled = false;
  button.textContent = '保存';
  lodgingModal.classList.add('hidden');
  renderTimeline();
  renderMap(activeDay);
  showSaved(`${name}をこの日の最終目的地に設定しました`);
};

function refreshScheduleActionTargets() {
  const entries = schedule.map((item, index) => ({ item, index })).filter(entry => entry.item.day === activeDay);
  scheduleActionTarget.innerHTML = entries.length
    ? entries.map(({ item, index }) => `<option value="${index}">${item.time}　${item.title}</option>`).join('')
    : '<option value="">この日の予定はありません</option>';
  const hasTarget = entries.length > 0;
  document.querySelector('#actionEditSchedule').disabled = !hasTarget;
  document.querySelector('#actionRemoveSchedule').disabled = !hasTarget;
  document.querySelector('#actionReplanSchedule').disabled = !hasTarget;
}

function closeScheduleActions() { scheduleActionsModal.classList.add('hidden'); }
document.querySelector('#scheduleActionsBtn').onclick = () => { refreshScheduleActionTargets(); scheduleActionsModal.classList.remove('hidden'); };
document.querySelector('#closeScheduleActions').onclick = closeScheduleActions;
document.querySelector('#actionAddSchedule').onclick = () => { closeScheduleActions(); openScheduleEditor(); };
document.querySelector('#actionEditSchedule').onclick = () => {
  const index = Number(scheduleActionTarget.value);
  if (!Number.isInteger(index) || !schedule[index]) return;
  closeScheduleActions();
  openScheduleEditor(index);
};
document.querySelector('#actionRemoveSchedule').onclick = () => {
  const index = Number(scheduleActionTarget.value);
  if (!Number.isInteger(index) || !schedule[index]) return;
  if (schedule[index].locked) { showSaved('固定予定は外せません'); return; }
  closeScheduleActions();
  removeFromSchedule(index);
};
document.querySelector('#actionReplanSchedule').onclick = () => {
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
function closePlaceEdit() { placeEditModal.classList.add('hidden'); }
document.querySelector('#closePlaceEdit').onclick = closePlaceEdit;
document.querySelector('#cancelPlaceEdit').onclick = closePlaceEdit;
document.querySelector('#savePlaceEdit').onclick = async () => {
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
  const button = document.querySelector('#savePlaceEdit');
  button.disabled = true;
  button.textContent = address && address !== existing?.address ? '位置を検索中…' : '保存中…';
  try {
    const needsLookup = address && (address !== existing?.address || !Number.isFinite(existing?.lat));
    const coordinates = needsLookup ? await geocodeAddress(address, name) : null;
    if (currentTripId !== activeTripId) return;
    const place = TripPlanner.migratePlace({ ...existing, id: id || `place-${crypto.randomUUID()}`, name, icon: existing?.icon || '📍', priority: selectedPlacePriority, duration: text('#placeDurationInput') || '未定', address, openingTime, closingTime, lastEntryTime, closedWeekdays: [...document.querySelectorAll('.closed-weekdays input:checked')].map(input => Number(input.value)), category: text('#placeCategoryInput'), environment: text('#placeEnvironmentInput'), feeJPY: feeText ? Number(feeText) : null });
    if (needsLookup || address !== existing?.address) { delete place.lat; delete place.lng; place.positionUnresolved = true; }
    if (coordinates) { Object.assign(place, coordinates); place.positionUnresolved = false; }
    if (existing) wishPlaces[wishPlaces.indexOf(existing)] = place; else wishPlaces.push(place);
    save(); renderPlaces(); closePlaceEdit();
    showSaved(needsLookup && !coordinates ? '保存しました（位置未取得・AI作成対象外）' : '場所の情報を保存しました');
  } finally { button.disabled = false; button.textContent = '保存'; }
};

function openScheduleEditor(index = null) {
  editingScheduleIndex = Number.isInteger(index) ? index : null;
  const item = editingScheduleIndex === null ? null : schedule[editingScheduleIndex];
  const day = item?.day ?? activeDay;
  document.querySelector('#scheduleModalTitle').textContent = item ? '予定を編集' : '予定を追加';
  document.querySelector('#saveScheduleEdit').textContent = item ? '変更を保存' : '追加する';
  document.querySelector('#scheduleTargetDate').textContent = `${displayDate(tripDates()[day])}${item ? 'の予定を編集します' : 'に追加します'}`;
  document.querySelector('#scheduleTimeInput').value = item?.time && /^\d{2}:\d{2}$/.test(item.time) ? item.time : '';
  document.querySelector('#scheduleDurationInput').value = item?.duration || '';
  document.querySelector('#scheduleTitleInput').value = item?.title || '';
  document.querySelector('#scheduleAddressInput').value = item?.address || '';
  document.querySelector('#scheduleEditError').textContent = '';
  scheduleEditModal.classList.remove('hidden');
}
function closeScheduleEdit() { scheduleEditModal.classList.add('hidden'); editingScheduleIndex = null; }
document.querySelector('#closeScheduleEdit').onclick = closeScheduleEdit;
document.querySelector('#cancelScheduleEdit').onclick = closeScheduleEdit;
async function geocodeAddress(address, location) {
  if (!address) return null;
  const queries = [...new Set([`${location}, ${address}, 日本`, `${address}, 日本`, `${location}, 日本`].filter(Boolean))];
  for (let index = 0; index < queries.length; index += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const params = new URLSearchParams({ format: 'jsonv2', limit: '1', countrycodes: 'jp', 'accept-language': 'ja', q: queries[index] });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (response.ok) {
        const results = await response.json();
        if (results.length) return { lat: Number(results[0].lat), lng: Number(results[0].lon) };
      }
    } catch {
      // The schedule is still saved if the external position lookup is unavailable.
    } finally {
      window.clearTimeout(timeout);
    }
    if (index < queries.length - 1) await new Promise(resolve => window.setTimeout(resolve, 1050));
  }
  return null;
}
document.querySelector('#saveScheduleEdit').onclick = async () => {
  const clean = value => value.trim().replace(/[<>&"]/g, '');
  const time = document.querySelector('#scheduleTimeInput').value;
  const title = clean(document.querySelector('#scheduleTitleInput').value);
  const address = clean(document.querySelector('#scheduleAddressInput').value);
  const duration = clean(document.querySelector('#scheduleDurationInput').value) || '未定';
  const error = document.querySelector('#scheduleEditError');
  if (!time) { error.textContent = '時刻を選択してください。'; return; }
  if (!title) { error.textContent = '予定名を入力してください。'; return; }
  const saveButton = document.querySelector('#saveScheduleEdit');
  const wasEditing = editingScheduleIndex !== null;
  const existingItem = wasEditing ? schedule[editingScheduleIndex] : null;
  const location = existingItem?.location || title;
  const purpose = existingItem?.purpose || '予定';
  const itemId = existingItem?.id || `schedule-${Date.now()}`;
  const itemDay = existingItem?.day ?? activeDay;
  const currentPoint = dayRoutes[itemDay]?.points.find(point => point.id === itemId);
  const needsLookup = Boolean(address) && (!currentPoint || existingItem?.address !== address);
  saveButton.disabled = true;
  saveButton.textContent = needsLookup ? '住所を検索中…' : '保存中…';
  const coordinates = needsLookup ? await geocodeAddress(address, location) : null;
  if (editingScheduleIndex !== null) {
    const item = schedule[editingScheduleIndex];
    const routePoint = dayRoutes[item.day]?.points.find(point => point.id === item.id);
    if (routePoint) {
      routePoint.name = location;
      if (coordinates) Object.assign(routePoint, coordinates);
    } else if (coordinates) {
      dayRoutes[item.day].points.push({ id: item.id, name: location, ...coordinates });
    }
    Object.assign(item, { time, title, location, address, purpose, duration, meta: item.meta?.includes('入場料') ? item.meta : `滞在 ${duration}` });
    const libraryPlace = placeLibrary.find(place => place.id === item.id);
    if (libraryPlace) libraryPlace.name = location || title;
  } else {
    const item = { id: itemId, day: activeDay, time, title, location, purpose, duration, address, meta: `滞在 ${duration}`, done: false };
    const lastDayIndex = schedule.reduce((last, candidate, index) => candidate.day === activeDay ? index : last, -1);
    schedule.splice(lastDayIndex + 1, 0, item);
    if (coordinates) dayRoutes[activeDay].points.push({ id: item.id, name: location, ...coordinates });
  }
  updateMapOrder(itemDay);
  save();
  renderTimeline();
  renderMap(activeDay);
  renderLibrary();
  const message = `${title}${wasEditing ? 'の変更を保存しました' : 'を追加しました'}${needsLookup && !coordinates ? '（地図位置は未取得）' : ''}`;
  saveButton.disabled = false;
  closeScheduleEdit();
  showSaved(message);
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
  return `<div class="visit-condition"><label>訪問日<select class="wish-rule" data-index="${index}" aria-label="${escapeHTML(place.name)}の訪問条件">${options.map(([value, label]) => `<option value="${value}" ${place.visitRule === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>${place.visitRule !== 'auto' ? `<label>条件の日付<select class="wish-condition-date" data-index="${index}" aria-label="${escapeHTML(place.name)}の条件日"><option value="">選択してください</option>${tripDates().map(date => `<option value="${isoDate(date)}" ${place.conditionDate === isoDate(date) ? 'selected' : ''}>${displayDate(date)}</option>`).join('')}</select></label>` : ''}<div class="planner-place-flags"><label><input type="checkbox" data-planner-flag="mustInclude" data-index="${index}" ${place.mustInclude ? 'checked' : ''}> 必ず入れる</label><label><input type="checkbox" data-planner-flag="plannerExcluded" data-index="${index}" ${place.plannerExcluded ? 'checked' : ''}> 作成対象から外す</label></div></div>`;
}
function openWishPlaceEditor(id = null) {
  editingPlaceId = id;
  const place = wishPlaces.find(place => place.id === id);
  document.querySelector('#placeEditModal h2').textContent = place ? '場所の情報を編集' : '行きたい場所を追加';
  const values = { placeNameInput: 'name', placeDurationInput: 'duration', placeAddressInput: 'address', placeCategoryInput: 'category', placeEnvironmentInput: 'environment', placeOpenInput: 'openingTime', placeCloseInput: 'closingTime', placeLastEntryInput: 'lastEntryTime', placeFeeInput: 'feeJPY' };
  Object.entries(values).forEach(([id, key]) => { document.getElementById(id).value = place?.[key] ?? ''; });
  document.querySelectorAll('.closed-weekdays input').forEach(input => { input.checked = (place?.closedWeekdays || []).map(Number).includes(Number(input.value)); });
  renderPriorityInput(place?.priority || 3);
  document.querySelector('#placeEditError').textContent = '';
  document.querySelector('#savePlaceEdit').textContent = '保存';
  placeEditModal.classList.remove('hidden');
}
function plannerInputs(snapshot, preferences) {
  const dates = TripPlanner.dates(snapshot.trip);
  return {
    dates, preferences,
    places: snapshot.wishPlaces.filter(place => !place.plannerExcluded && !snapshot.schedule.some(item => item.id === place.id && item.locked)),
    stays: dates.map((date, day) => { const stay = TripPlanner.lodgingAt(snapshot.trip, date); return { day, coordinates: stay?.coordinates || null, arrivalTime: stay?.arrivalTime || null, latestArrivalTime: stay?.latestArrivalTime || null }; }),
    fixed: snapshot.schedule.filter(item => item.locked).map(item => ({ day: item.day, time: item.time, duration: item.duration }))
  };
}
for (const selector of ['#plannerPace', '#plannerOptimize', '#plannerMode']) {
  document.querySelector(selector).onchange = () => {
    trip.plannerPreferences = { pace: document.querySelector('#plannerPace').value, optimize: document.querySelector('#plannerOptimize').value, mode: document.querySelector('#plannerMode').value };
    save();
  };
}
document.querySelector('#createAIPlan').onclick = async () => {
  if (aiGenerating) return;
  const button = document.querySelector('#createAIPlan');
  const status = document.querySelector('#plannerStatus');
  if (!wishPlaces.length) { status.textContent = '行きたい場所を追加してください。'; return; }
  const preferences = { ...trip.plannerPreferences, scope: document.querySelector('#plannerScope').value };
  const snapshot = planningSnapshot();
  const tripId = activeTripId;
  const fingerprint = planningFingerprint();
  const inputs = plannerInputs(snapshot, preferences);
  if (inputs.places.length > 80) { status.textContent = '一度に作成できる候補は80か所までです。'; return; }
  button.disabled = true;
  aiGenerating = true;
  status.textContent = 'AIが訪問日と順序を検討しています…';
  try {
    const response = await fetch('/api/planner', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(inputs), signal: AbortSignal.timeout(55000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'AI案を作成できませんでした。');
    if (activeTripId !== tripId || planningFingerprint() !== fingerprint) throw new Error('作成中に旅行が変更されました。最新の条件で再作成してください。');
    aiProposal = TripPlanner.buildProposal({ ...snapshot, preferences }, data.order);
    aiProposalSnapshot = fingerprint;
    aiProposalTripId = tripId;
    document.querySelector('#aiPlanErrors').textContent = aiProposal.errors.join('／');
    document.querySelector('#adoptAIPlan').disabled = aiProposal.errors.length > 0 || aiProposal.generatedCount === 0;
    document.querySelector('#aiPlanExcluded').innerHTML = `<h3>入らなかった場所と理由</h3>${aiProposal.excluded.length ? aiProposal.excluded.map(item => `<article class="ai-excluded"><b>${escapeHTML(item.name)}</b><p>${escapeHTML(item.reason)}</p></article>`).join('') : '<p>今回の候補はすべて入りました。</p>'}`;
    document.querySelector('#aiPlanWarnings').textContent = aiProposal.warnings.join('\n');
    document.querySelector('#aiPlanDays').innerHTML = aiProposal.days.map((plan, index) => `<button class="day ${index ? '' : 'active'}" data-ai-day="${plan.day}">${displayDate(tripDates()[plan.day])}</button>`).join('');
    document.querySelectorAll('[data-ai-day]').forEach(day => day.onclick = () => renderAIProposalDay(Number(day.dataset.aiDay)));
    document.querySelector('#aiPlanModal').classList.remove('hidden');
    if (aiProposal.days.length) renderAIProposalDay(aiProposal.days[0].day);
    status.textContent = `旅程案を作成しました（${aiProposal.generatedCount}か所）。まだ採用されていません。`;
  } catch (error) {
    status.textContent = error.name === 'TimeoutError' ? 'AIの応答が時間切れになりました。再試行してください。' : error instanceof SyntaxError ? 'AI接続用サーバーが利用できません。Viteを再起動してください。' : error.message || '接続に失敗しました。現在の旅程は変更していません。';
  } finally { button.disabled = false; aiGenerating = false; }
};
async function renderAIProposalDay(day) {
  if (!aiProposal) return;
  const plan = aiProposal.days.find(plan => plan.day === day);
  const source = JSON.parse(aiProposalSnapshot);
  document.querySelectorAll('[data-ai-day]').forEach(button => button.classList.toggle('active', Number(button.dataset.aiDay) === day));
  const modeLabels = { driving: '車・レンタカー', taxi: 'タクシー', walking: '徒歩', bicycling: '自転車', train: '電車', bus: 'バス', ferry: '船' };
  document.querySelector('#aiPlanEntries').innerHTML = `${plan.origin ? `<p class="ai-origin">出発地：${escapeHTML(plan.origin.title)}（前日の宿泊先）</p>` : '<p class="geocode-note">出発地未設定。最初の場所までの移動は含まれません。</p>'}<p class="geocode-note">12:00〜12:45は食事、15:00〜15:15は休憩の仮の枠です。既存予定は動かしません。</p>${plan.entries.map(entry => `<article class="ai-entry">${entry.leg && entry.leg.kind !== 'unknown' ? `<div class="travel-segment">${escapeHTML(entry.departureTime)}出発 → ${escapeHTML(TripPlanner.clock(entry.start))}到着 · ${escapeHTML(modeLabels[entry.leg.mode] || '出発地未設定')} · 移動の目安 ${entry.leg.minutes}分 ${entry.leg.distanceKm === null ? '' : `· 距離の目安 ${entry.leg.distanceKm}km`}${entry.leg.mode === 'taxi' ? ` · 料金の目安 ¥${Math.round(600 + entry.leg.distanceKm * 300).toLocaleString()}` : ''}<small>${escapeHTML(entry.leg.note)}</small></div>` : '<p class="geocode-note">この区間の移動は未確認です（出発地または移動情報が必要です）</p>'}<div class="ai-entry-heading"><strong>${escapeHTML(entry.time)}〜${escapeHTML(TripPlanner.clock(entry.end))}</strong><b>${escapeHTML(entry.title)}</b></div><p>滞在 ${TripPlanner.duration(entry)}分 ${entry.locked ? '· 固定予定' : ''}</p><p>${escapeHTML(entry.reason || '現在の予定を維持')}</p>${entry.lodgingLatestTime ? `<p>宿泊先への最終到着 ${escapeHTML(entry.lodgingLatestTime)}</p>` : ''}${entry.assumptions?.length ? `<p class="geocode-note">未確認・仮設定：${escapeHTML(entry.assumptions.join('／'))}</p>` : ''}</article>`).join('')}`;
  const sequence = ++aiPreviewSequence;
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
  if (!window.confirm('採用後の手動編集も含めて、直前のAI案を採用する前へ戻しますか？')) return;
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
