const defaultSchedule = [
  { id: 'airport', time: '09:00', title: '那覇空港でレンタカー受取', meta: '那覇空港', done: true, locked: true },
  { id: 'alivila', time: '10:30', title: 'ホテル日航アリビラへ移動', meta: '読谷村', done: false },
  { id: 'manzamo', time: '12:00', title: '万座毛', meta: '滞在 60分 · 入場料 ¥100', done: false },
  { id: 'american-village', time: '15:00', title: 'アメリカンビレッジ', meta: '滞在 90分 · 自由時間', done: false }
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

let schedule = defaultSchedule.map(item => ({ ...item }));
try {
  const parsed = JSON.parse(localStorage.getItem('tripflow-schedule'));
  if (Array.isArray(parsed) && parsed.length) {
    schedule = parsed.map((item, index) => {
      const original = defaultSchedule.find(candidate => candidate.id === item.id)
        || defaultSchedule.find(candidate => candidate.title === item.title)
        || defaultSchedule[index]
        || {};
      return { ...original, ...item, id: item.id || original.id || `schedule-${index}` };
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
const timeline = document.querySelector('#timeline');
const transportMode = document.querySelector('#transportMode');
const navigationLink = document.querySelector('#navigationLink');
let activeDay = 0;

function save() {
  localStorage.setItem('tripflow-schedule', JSON.stringify(schedule));
  localStorage.setItem('tripflow-transport-modes', JSON.stringify(dayRoutes.map(route => route.mode)));
}

let noticeTimer;
function showSaved(message = '保存しました') {
  const notice = document.querySelector('#saveNotice');
  notice.textContent = `✓ ${message}`;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.textContent = ''; }, 1800);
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
  map.fitBounds(L.latLngBounds(points.map(point => [point.lat, point.lng])), { padding: [24, 24] });
}

function renderMap(day = activeDay) {
  activeDay = day;
  const route = dayRoutes[day];
  markerLayer.clearLayers();
  routeLayer.clearLayers();
  route.points.forEach((point, index) => {
    const icon = L.divIcon({ className: '', html: `<div class="map-marker">${index + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
    L.marker([point.lat, point.lng], { icon }).bindPopup(`<b>${index + 1}. ${point.name}</b>`).addTo(markerLayer);
  });
  document.querySelector('#mapTitle').textContent = route.points.map(point => point.name).join(' → ');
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

function updateDayZeroMapOrder() {
  const route = dayRoutes[0];
  const pointById = new Map(route.points.map(point => [point.id, point]));
  const ordered = schedule.map(item => pointById.get(item.id)).filter(Boolean);
  route.points = ordered;
}

function updateProgress() {
  const done = schedule.filter(item => item.done).length;
  document.querySelector('#progress').textContent = `${done}/${schedule.length}`;
  document.querySelector('#progressBar').style.width = `${done / schedule.length * 100}%`;
}

function moveSchedule(from, to) {
  if (from === to || to < 0 || to >= schedule.length || schedule[from]?.locked || schedule[to]?.locked) return;
  const [moved] = schedule.splice(from, 1);
  schedule.splice(to, 0, moved);
  updateDayZeroMapOrder();
  save();
  renderTimeline();
  if (activeDay === 0) renderMap(0);
  showSaved('順番を変更しました');
}

function renderTimeline() {
  timeline.innerHTML = schedule.map((item, index) => `<div class="item ${item.done ? 'done' : ''}" draggable="${!item.locked}" data-index="${index}"><div class="time">${item.time}</div><div class="dot"></div><div class="item-body"><b>${item.title}</b><span>${item.meta}${item.locked && !item.meta.includes('固定予定') ? ' · 固定予定' : ''}</span></div><div class="item-actions"><button class="move-btn" data-move="up" data-index="${index}" aria-label="上へ移動" ${index === 0 || item.locked || schedule[index - 1]?.locked ? 'disabled' : ''}>↑</button><button class="move-btn" data-move="down" data-index="${index}" aria-label="下へ移動" ${index === schedule.length - 1 || item.locked || schedule[index + 1]?.locked ? 'disabled' : ''}>↓</button><button class="check" data-index="${index}" aria-label="完了">${item.done ? '✓' : ''}</button></div></div>`).join('');
  document.querySelectorAll('.check').forEach(button => button.onclick = () => { const index = Number(button.dataset.index); schedule[index].done = !schedule[index].done; save(); renderTimeline(); showSaved('完了状態を変更しました'); });
  document.querySelectorAll('.move-btn').forEach(button => button.onclick = () => { const from = Number(button.dataset.index); moveSchedule(from, button.dataset.move === 'up' ? from - 1 : from + 1); });
  document.querySelectorAll('.item[draggable="true"]').forEach(item => {
    item.addEventListener('dragstart', event => { event.dataTransfer.setData('text/plain', item.dataset.index); item.classList.add('dragging'); });
    item.addEventListener('dragend', () => item.classList.remove('dragging'));
    item.addEventListener('dragover', event => { event.preventDefault(); item.classList.add('drop-target'); });
    item.addEventListener('dragleave', () => item.classList.remove('drop-target'));
    item.addEventListener('drop', event => { event.preventDefault(); item.classList.remove('drop-target'); moveSchedule(Number(event.dataTransfer.getData('text/plain')), Number(item.dataset.index)); });
  });
  updateProgress();
}

document.querySelector('#fitMap').onclick = () => fitPoints(dayRoutes[activeDay].points);
transportMode.onchange = () => { dayRoutes[activeDay].mode = transportMode.value; save(); renderMap(activeDay); showSaved('移動手段を変更しました'); };
document.querySelectorAll('.day').forEach(button => button.onclick = () => {
  document.querySelectorAll('.day').forEach(item => item.classList.remove('active'));
  button.classList.add('active');
  const day = Number(button.dataset.day);
  document.querySelector('#mapTitle').textContent = ['那覇空港 → 読谷 → 北谷', '読谷 → 美ら海 → 古宇利島', '北谷 → 首里城 → 那覇'][day];
  document.querySelector('.section-head .label').textContent = ['12月3日（木）', '12月4日（金）', '12月5日（土）'][day];
  renderMap(day);
});

updateDayZeroMapOrder();
renderTimeline();
renderMap(0);

const replanModal = document.querySelector('#replanModal');
const proposalModal = document.querySelector('#proposalModal');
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
document.querySelector('#backupBtn').onclick = () => {
  const blob = new Blob([JSON.stringify({ version: 1, schedule, transportModes: dayRoutes.map(route => route.mode) }, null, 2)], { type: 'application/json' });
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(blob);
  anchor.download = 'tripflow-backup.json';
  anchor.click();
  URL.revokeObjectURL(anchor.href);
};
document.querySelector('#addBtn').onclick = () => alert('予定追加フォームは次の実装で追加します。');
