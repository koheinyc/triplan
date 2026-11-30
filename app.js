const defaultSchedule = [
  { id: 'airport', time: '09:00', title: '那覇空港でレンタカー受取', purpose: 'レンタカー受取', location: '那覇空港', address: '沖縄県那覇市鏡水150', duration: '60分', meta: '那覇空港', done: true, locked: true },
  { id: 'alivila', time: '10:30', title: 'ホテル日航アリビラへ移動', purpose: 'ホテルへ移動', location: 'ホテル日航アリビラ', address: '沖縄県中頭郡読谷村儀間600', duration: '移動 75分', meta: '読谷村', done: false },
  { id: 'manzamo', time: '12:00', title: '万座毛', purpose: '観光', location: '万座毛', address: '沖縄県国頭郡恩納村恩納', duration: '60分', meta: '滞在 60分 · 入場料 ¥100', done: false },
  { id: 'american-village', time: '15:00', title: 'アメリカンビレッジ', purpose: '観光・自由時間', location: '美浜アメリカンビレッジ', address: '沖縄県中頭郡北谷町美浜', duration: '90分', meta: '滞在 90分 · 自由時間', done: false }
];

const dayRoutes = [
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

const defaultTrip = { name: '沖縄のんびりドライブ', startDate: '2026-12-03', endDate: '2026-12-05', transport: 'レンタカー' };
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

const map = L.map('realMap', { scrollWheelZoom: false }).setView([26.36, 127.76], 10);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 19 }).addTo(map);
const markerLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);
const markerByPointId = new Map();
const timeline = document.querySelector('#timeline');
const transportMode = document.querySelector('#transportMode');
const navigationLink = document.querySelector('#navigationLink');
let activeDay = 0;
let editingPlaces = false;

function save() {
  localStorage.setItem('tripflow-schedule', JSON.stringify(schedule));
  localStorage.setItem('tripflow-transport-modes', JSON.stringify(dayRoutes.map(route => route.mode)));
  localStorage.setItem('tripflow-trip', JSON.stringify(trip));
  localStorage.setItem('tripflow-wish-places', JSON.stringify(wishPlaces));
  localStorage.setItem('tripflow-place-library', JSON.stringify(placeLibrary));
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

function renderTripInfo() {
  const dates = tripDates();
  document.querySelector('#tripTitle').textContent = trip.name;
  document.querySelector('#tripDates').textContent = `${trip.startDate.replaceAll('-', '/')} — ${trip.endDate.slice(5).replace('-', '/')} · ${dates.length}日間 · ${trip.transport}`;
}

function selectDay(day) {
  const dates = tripDates();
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
  if (!place.visitDate) {
    showSaved('訪問日を選んでください');
    return;
  }
  const day = tripDates().findIndex(date => isoDate(date) === place.visitDate);
  if (day < 0) return;
  place.added = true;
  const route = dayRoutes[day];
  const existingPoint = route.points.find(point => point.id === place.id || point.name === place.name);
  if (existingPoint) existingPoint.id = place.id;
  else if (Number.isFinite(place.lat) && Number.isFinite(place.lng)) route.points.push({ id: place.id, name: place.name, lat: place.lat, lng: place.lng });
  if (!schedule.some(item => item.id === place.id && item.day === day)) {
    schedule.push({ id: place.id, day, time: '未定', title: place.name, purpose: '観光', location: place.name, address: '', duration: place.duration, meta: `優先度：${place.priority}`, done: false });
  }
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

function renderPlaces() {
  const dates = tripDates();
  const placesPanel = document.querySelector('.places');
  placesPanel.classList.toggle('editing', editingPlaces);
  document.querySelector('#editPlacesBtn').textContent = editingPlaces ? '完了' : 'リストを編集';
  document.querySelector('#addPlaceBtn').classList.toggle('hidden', !editingPlaces);
  document.querySelector('#placesList').innerHTML = wishPlaces.length ? wishPlaces.map((place, index) => `<div class="place-row" draggable="${!editingPlaces}" data-place-index="${index}"><div class="place-drag-handle" aria-hidden="true">⋮⋮</div><div class="place-img ${place.id === 'churaumi' ? 'chura-img' : place.id === 'shurijo' ? 'castle-img' : ''}">${place.icon || '📍'}</div><div class="place-main"><div class="place-title-row"><b>${place.name}</b>${!editingPlaces ? `<button class="favorite-btn ${isFavorite(place.id) ? 'active' : ''}" data-place-favorite="${index}" aria-label="お気に入り${isFavorite(place.id) ? 'を解除' : 'に追加'}">♥</button>` : ''}</div><span>優先度：${place.priority} · ${place.duration}</span><label class="visit-date-label">訪問日<select class="wish-date" data-index="${index}"><option value="">未定</option>${dates.map(date => `<option value="${isoDate(date)}" ${place.visitDate === isoDate(date) ? 'selected' : ''}>${displayDate(date)}</option>`).join('')}</select></label></div>${editingPlaces ? `<button class="delete-place" data-index="${index}" aria-label="${place.name}を削除" title="削除">🗑</button>` : `<button class="small-btn add-place" data-index="${index}">${place.added ? '追加済み' : '追加'}</button>`}</div>`).join('') : '<div class="empty-state">行きたい場所はまだありません。「＋ 場所を追加」から登録できます。</div>';
  document.querySelectorAll('.wish-date').forEach(select => select.onchange = () => { const index = Number(select.dataset.index); wishPlaces[index].visitDate = select.value; wishPlaces[index].added = false; save(); renderPlaces(); });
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
  const params = new URLSearchParams({ api: '1', origin: `${origin.lat},${origin.lng}`, destination: `${destination.lat},${destination.lng}`, travelmode: route.mode });
  if (waypoints) params.set('waypoints', waypoints);
  return `https://www.google.com/maps/dir/?${params}`;
}

function fitPoints(points) {
  if (!points.length) { map.setView([26.36, 127.76], 9); return; }
  map.fitBounds(L.latLngBounds(points.map(point => [point.lat, point.lng])), { padding: [24, 24] });
}

function renderMap(day = activeDay) {
  activeDay = day;
  const route = dayRoutes[day] || { mode: '', points: [] };
  markerLayer.clearLayers();
  routeLayer.clearLayers();
  markerByPointId.clear();
  route.points.forEach((point, index) => {
    const icon = L.divIcon({ className: '', html: `<div class="map-marker">${index + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
    const scheduled = schedule.find(item => item.id === point.id && item.day === day);
    const details = scheduled ? `<div class="map-popup"><b>${index + 1}. ${scheduled.title}</b><span>${scheduled.time} · ${scheduled.location || point.name}</span><span>用件：${scheduled.purpose || '未設定'}</span><span>滞在：${scheduled.duration || '未設定'}</span></div>` : `<div class="map-popup"><b>${index + 1}. ${point.name}</b><span>予定の詳細は未設定</span></div>`;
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
  if (route.mode) {
    status.textContent = '移動手段設定済み · アプリ内経路は未取得';
    navigationLink.href = googleMapsUrl(route);
    navigationLink.classList.remove('hidden');
  } else {
    status.textContent = '移動手段未設定 · 目的地のピンのみ表示';
    navigationLink.removeAttribute('href');
    navigationLink.classList.add('hidden');
  }
  fitPoints(route.points);
}

function updateMapOrder(day = activeDay) {
  const route = dayRoutes[day];
  const pointById = new Map(route.points.map(point => [point.id, point]));
  const ordered = schedule.filter(item => item.day === day).map(item => pointById.get(item.id)).filter(Boolean);
  route.points = ordered;
}

function updateProgress() {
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

function moveSchedule(from, to) {
  if (from === to || to < 0 || to >= schedule.length || schedule[from]?.locked || schedule[to]?.locked) return;
  const [moved] = schedule.splice(from, 1);
  schedule.splice(to, 0, moved);
  updateMapOrder(activeDay);
  save();
  renderTimeline();
  renderMap(activeDay);
  showSaved('順番を変更しました');
}

function travelTimeBetween(previous, current) {
  const registered = String(current.duration || '').match(/移動\s*(\d+)分/);
  if (registered) return { text: `移動時間 ${registered[1]}分`, detail: '登録済み', icon: '↳' };
  const route = dayRoutes[activeDay];
  if (!route?.mode) return { text: '移動時間 未設定', detail: '移動手段を選択してください', icon: '↳' };
  const findPoint = item => route.points.find(point => point.id === item.id)
    || route.points.find(point => point.name === item.location || point.name === item.title);
  const from = findPoint(previous);
  const to = findPoint(current);
  if (!from || !to) return { text: '移動時間 未取得', detail: '場所の位置情報が必要です', icon: '↳' };
  const radians = degrees => degrees * Math.PI / 180;
  const latDistance = radians(to.lat - from.lat);
  const lngDistance = radians(to.lng - from.lng);
  const value = Math.sin(latDistance / 2) ** 2 + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lngDistance / 2) ** 2;
  const directKm = 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
  const settings = {
    driving: { speed: 32, overhead: 8, label: '車の目安' },
    transit: { speed: 25, overhead: 15, label: '電車・バスの目安' },
    walking: { speed: 4.8, overhead: 0, label: '徒歩の目安' },
    bicycling: { speed: 15, overhead: 3, label: '自転車の目安' }
  }[route.mode];
  const minutes = Math.max(5, Math.round(((directKm * 1.25 / settings.speed * 60) + settings.overhead) / 5) * 5);
  return { text: `移動時間 約${minutes}分`, detail: settings.label, icon: '↳' };
}

function renderTimeline() {
  const visible = schedule.map((item, globalIndex) => ({ item, globalIndex })).filter(entry => entry.item.day === activeDay);
  timeline.innerHTML = visible.length ? visible.map(({ item, globalIndex }, visibleIndex) => { const number = visitNumber(item.id); const previous = visible[visibleIndex - 1]?.item; const next = visible[visibleIndex + 1]?.item; return `<div class="item ${item.done ? 'done' : ''}" draggable="${!item.locked}" data-index="${globalIndex}" data-id="${item.id}"><div class="time">${item.time}</div><div class="visit-number" aria-label="地図番号 ${number || 'なし'}">${number || '–'}</div><div class="item-body"><div class="place-title-row"><b>${item.title}</b><button class="favorite-btn ${isFavorite(item.id) ? 'active' : ''}" data-schedule-favorite="${globalIndex}" aria-label="お気に入り${isFavorite(item.id) ? 'を解除' : 'に追加'}">♥</button></div><span class="item-place">${item.location || '場所未設定'} · ${item.purpose || '用件未設定'}</span><span>${item.meta}${item.locked && !item.meta.includes('固定予定') ? ' · 固定予定' : ''}</span><small>${item.address || ''}${item.duration ? ` · ${item.duration}` : ''}</small>${!item.locked ? `<button class="remove-schedule" data-index="${globalIndex}">予定から外す</button>` : ''}</div><div class="item-actions">${!item.locked ? '<button class="schedule-drag-handle" aria-label="予定をドラッグして移動">⋮⋮</button>' : ''}<button class="move-btn" data-move="up" data-index="${globalIndex}" data-target="${visible[visibleIndex - 1]?.globalIndex ?? -1}" aria-label="上へ移動" ${!previous || item.locked || previous.locked ? 'disabled' : ''}>↑</button><button class="move-btn" data-move="down" data-index="${globalIndex}" data-target="${visible[visibleIndex + 1]?.globalIndex ?? -1}" aria-label="下へ移動" ${!next || item.locked || next.locked ? 'disabled' : ''}>↓</button><button class="check" data-index="${globalIndex}" aria-label="完了">${item.done ? '✓' : ''}</button></div></div>`; }).join('') : '<div class="empty-state">この日の予定はまだありません。行きたい場所から追加できます。</div>';
  visible.forEach(({ item, globalIndex }, visibleIndex) => {
    if (visibleIndex === 0) return;
    const travel = travelTimeBetween(visible[visibleIndex - 1].item, item);
    const card = timeline.querySelector(`.item[data-index="${globalIndex}"]`);
    card?.insertAdjacentHTML('beforebegin', `<div class="travel-segment"><span class="travel-line"></span><span class="travel-icon">${travel.icon}</span><strong>${travel.text}</strong><small>${travel.detail}</small></div>`);
  });
  document.querySelectorAll('.item').forEach(card => card.addEventListener('click', event => { if (!event.target.closest('button')) focusSchedule(card.dataset.id); }));
  document.querySelectorAll('.check').forEach(button => button.onclick = () => { const index = Number(button.dataset.index); schedule[index].done = !schedule[index].done; if (schedule[index].done) { const record = ensureLibraryPlace(schedule[index]); record.visited = true; record.lastVisited = isoDate(tripDates()[schedule[index].day]); } save(); renderTimeline(); renderLibrary(); showSaved(schedule[index].done ? '行った場所に保存しました' : '完了状態を変更しました'); });
  document.querySelectorAll('[data-schedule-favorite]').forEach(button => button.onclick = event => { event.stopPropagation(); toggleFavorite(schedule[Number(button.dataset.scheduleFavorite)]); });
  document.querySelectorAll('.remove-schedule').forEach(button => button.onclick = () => removeFromSchedule(Number(button.dataset.index)));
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
ensureDayRoutes();
updateMapOrder(0);
syncPlaceLibrary();
renderTripInfo();
renderDaysNav();
renderPlaces();
renderLibrary();
selectDay(0);
document.querySelectorAll('.library-filter').forEach(button => button.onclick = () => { libraryFilter = button.dataset.filter; renderLibrary(); });

const replanModal = document.querySelector('#replanModal');
const proposalModal = document.querySelector('#proposalModal');
const tripEditModal = document.querySelector('#tripEditModal');
const placeEditModal = document.querySelector('#placeEditModal');
const scheduleEditModal = document.querySelector('#scheduleEditModal');
document.querySelector('#replanBtn').onclick = () => replanModal.classList.remove('hidden');
document.querySelector('#closeModal').onclick = () => replanModal.classList.add('hidden');
document.querySelector('#suggestBtn').onclick = () => { replanModal.classList.add('hidden'); proposalModal.classList.remove('hidden'); };
document.querySelectorAll('.quick-actions button').forEach(button => button.onclick = () => { document.querySelector('#replanInput').value = `${button.dataset.delay}分遅れました。残りの予定を調整してください。`; });
document.querySelector('#closeProposal').onclick = () => proposalModal.classList.add('hidden');
document.querySelector('#approveBtn').onclick = () => {
  const manzamo = schedule.find(item => item.id === 'manzamo');
  if (manzamo) manzamo.time = '13:00';
  schedule = schedule.filter(item => item.id !== 'american-village');
  dayRoutes[0].points = dayRoutes[0].points.filter(point => point.id !== 'american-village');
  if (!dayRoutes[1].points.some(point => point.id === 'american-village')) {
    dayRoutes[1].points.push({ id: 'american-village', name: 'アメリカンビレッジ', lat: 26.317, lng: 127.757 });
  }
  save();
  proposalModal.classList.add('hidden');
  renderTimeline();
  renderMap(activeDay);
  showSaved('変更案を反映しました');
};
document.querySelector('#adjustBtn').onclick = () => alert('個別調整は次の実装で追加します。');
document.querySelector('#editTripBtn').onclick = () => {
  document.querySelector('#tripNameInput').value = trip.name;
  document.querySelector('#tripStartInput').value = trip.startDate;
  document.querySelector('#tripEndInput').value = trip.endDate;
  document.querySelector('#tripEditError').textContent = '';
  tripEditModal.classList.remove('hidden');
};
function closeTripEdit() { tripEditModal.classList.add('hidden'); }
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
  trip = { ...trip, name, startDate, endDate };
  activeDay = 0;
  ensureDayRoutes();
  wishPlaces.forEach(place => { if (place.visitDate < startDate || place.visitDate > endDate) { place.visitDate = ''; place.added = false; } });
  save();
  renderTripInfo();
  renderDaysNav();
  renderPlaces();
  selectDay(0);
  closeTripEdit();
  showSaved('旅行情報を変更しました');
};
document.querySelector('#editPlacesBtn').onclick = () => { editingPlaces = !editingPlaces; renderPlaces(); };
document.querySelector('#addPlaceBtn').onclick = () => {
  document.querySelector('#placeNameInput').value = '';
  document.querySelector('#placePriorityInput').value = 'できれば行きたい';
  document.querySelector('#placeDurationInput').value = '';
  document.querySelector('#placeEditError').textContent = '';
  placeEditModal.classList.remove('hidden');
};
function closePlaceEdit() { placeEditModal.classList.add('hidden'); }
document.querySelector('#closePlaceEdit').onclick = closePlaceEdit;
document.querySelector('#cancelPlaceEdit').onclick = closePlaceEdit;
document.querySelector('#savePlaceEdit').onclick = () => {
  const clean = value => value.trim().replace(/[<>&"]/g, '');
  const name = clean(document.querySelector('#placeNameInput').value);
  const priority = clean(document.querySelector('#placePriorityInput').value);
  const duration = clean(document.querySelector('#placeDurationInput').value) || '未定';
  const error = document.querySelector('#placeEditError');
  if (!name) { error.textContent = '場所名を入力してください。'; return; }
  wishPlaces.push({ id: `place-${Date.now()}`, name, icon: '📍', priority, duration, visitDate: '', added: false });
  save();
  renderPlaces();
  closePlaceEdit();
  showSaved(`${name}を行きたい場所に追加しました`);
};
document.querySelector('#addBtn').onclick = () => {
  document.querySelector('#scheduleTargetDate').textContent = `${displayDate(tripDates()[activeDay])}に追加します`;
  document.querySelector('#scheduleTimeInput').value = '';
  document.querySelector('#scheduleDurationInput').value = '';
  document.querySelector('#scheduleTitleInput').value = '';
  document.querySelector('#scheduleLocationInput').value = '';
  document.querySelector('#schedulePurposeInput').value = '';
  document.querySelector('#scheduleEditError').textContent = '';
  scheduleEditModal.classList.remove('hidden');
};
function closeScheduleEdit() { scheduleEditModal.classList.add('hidden'); }
document.querySelector('#closeScheduleEdit').onclick = closeScheduleEdit;
document.querySelector('#cancelScheduleEdit').onclick = closeScheduleEdit;
document.querySelector('#saveScheduleEdit').onclick = () => {
  const clean = value => value.trim().replace(/[<>&"]/g, '');
  const time = document.querySelector('#scheduleTimeInput').value;
  const title = clean(document.querySelector('#scheduleTitleInput').value);
  const location = clean(document.querySelector('#scheduleLocationInput').value);
  const purpose = clean(document.querySelector('#schedulePurposeInput').value) || '予定';
  const duration = clean(document.querySelector('#scheduleDurationInput').value) || '未定';
  const error = document.querySelector('#scheduleEditError');
  if (!time) { error.textContent = '時刻を選択してください。'; return; }
  if (!title) { error.textContent = '予定名を入力してください。'; return; }
  if (!location) { error.textContent = '場所を入力してください。'; return; }
  const item = { id: `schedule-${Date.now()}`, day: activeDay, time, title, location, purpose, duration, address: '', meta: `滞在 ${duration}`, done: false };
  const lastDayIndex = schedule.reduce((last, candidate, index) => candidate.day === activeDay ? index : last, -1);
  schedule.splice(lastDayIndex + 1, 0, item);
  save();
  renderTimeline();
  closeScheduleEdit();
  showSaved(`${title}を追加しました`);
};
document.querySelector('#backupBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({ version: 2, trip, schedule, wishPlaces, transportModes: dayRoutes.map(route => route.mode) }, null, 2)], { type: 'application/json' });
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = 'tripflow-backup.json';
  anchor.click();
  URL.revokeObjectURL(anchor.href);
};
