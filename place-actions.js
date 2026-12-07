/* Pure manual-add rules shared by the UI and regression tests. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./lodging-rules.js'));
  else root.PlaceActions = factory(root.LodgingRules);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(LodgingRules) {
  const copy = value => JSON.parse(JSON.stringify(value));
  const key = (a, b) => `${a.id}::${b.id}`;
  function additionIssue(state, id, day) {
    const place = state.wishPlaces.find(place => place.id === id);
    if (!place || !Number.isInteger(day) || !state.dateKeys[day]) return '追加先の日付または場所を確認してください。';
    const existing = state.schedule.find(item => item.id === id);
    if (existing) return existing.day === day ? 'この場所はこの日に追加済みです。' : `${state.dateKeys[existing.day] || '別の日'}に追加済みです。移動する場合は先に元の予定から外してください。`;
    if (place.visitRule === 'fixed' && place.conditionDate !== state.dateKeys[day]) return `日付固定（${place.conditionDate || '日付未設定'}）の場所です。追加先の日付を確認してください。`;
    if (place.visitRule === 'exclude' && place.conditionDate === state.dateKeys[day]) return 'この日は訪問しない条件です。別の日を選ぶか、訪問条件を変更してください。';
    return '';
  }
  function resetNewSegments(route, before, after) {
    const old = new Set(before.slice(1).map((item, index) => key(before[index], item)));
    const current = new Set(after.slice(1).map((item, index) => key(after[index], item)));
    route.segmentModes ||= {};
    for (const saved of Object.keys(route.segmentModes)) if (!current.has(saved)) delete route.segmentModes[saved];
    for (const next of current) if (!old.has(next)) route.segmentModes[next] = 'review';
    route.legMetrics = {};
    route.roadSegmentCache = {};
  }
  function add(state, id, day) {
    const issue = additionIssue(state, id, day);
    if (issue) return { ok: false, reason: issue };
    const next = copy(state);
    const place = next.wishPlaces.find(place => place.id === id);
    next.dayRoutes[day] ||= { mode: '', points: [] };
    const route = next.dayRoutes[day];
    const before = next.schedule.filter(item => item.day === day);
    const item = { id: place.id, day, time: '未定', title: place.name, purpose: '観光', location: place.name, address: place.address || '', duration: place.duration || '未定', meta: '', done: false };
    const hotelIndex = next.schedule.findIndex(item => item.day === day && (item.purpose === '宿泊' || String(item.id).startsWith('lodging-')));
    const lastIndex = next.schedule.reduce((last, item, index) => item.day === day ? index : last, -1);
    next.schedule.splice(hotelIndex >= 0 ? hotelIndex : lastIndex >= 0 ? lastIndex + 1 : next.schedule.length, 0, item);
    place.added = true;
    place.visitDate = next.dateKeys[day];
    if (!place.positionUnresolved && Number.isFinite(place.lat) && Number.isFinite(place.lng) && !route.points.some(point => point.id === place.id)) route.points.push({ id: place.id, name: place.name, lat: place.lat, lng: place.lng });
    const after = next.schedule.filter(item => item.day === day);
    const origin = route.points.find(point => String(point.id).startsWith('departure-'));
    resetNewSegments(route, origin ? [origin, ...before] : before, origin ? [origin, ...after] : after);
    return { ok: true, next, item };
  }
  function remove(state, id, day) {
    const item = state.schedule.find(item => item.id === id && (day === undefined || item.day === day));
    if (!item) return { ok: false, reason: 'この予定はすでに外されています。' };
    if (item.locked) return { ok: false, reason: '固定中の予定です。番号横の鍵をオフにしてから外してください。' };
    const next = copy(state);
    const route = next.dayRoutes[item.day] || { mode: '', points: [] };
    const before = next.schedule.filter(entry => entry.day === item.day);
    const point = route.points.find(point => point.id === id);
    const index = next.schedule.findIndex(entry => entry.id === id && entry.day === item.day);
    next.schedule.splice(index, 1);
    let place = next.wishPlaces.find(place => place.id === id);
    if (!place) {
      place = { id, name: item.location || item.title, icon: '📍', priority: 3, duration: item.duration || '未定', address: item.address || '', visitRule: 'auto', conditionDate: '', ...(point ? { lat: point.lat, lng: point.lng } : {}) };
      next.wishPlaces.push(place);
    }
    const remaining = next.schedule.find(entry => entry.id === id);
    place.added = Boolean(remaining);
    place.visitDate = remaining ? next.dateKeys[remaining.day] || '' : '';
    route.points = route.points.filter(point => point.id !== id);
    const origin = route.points.find(point => String(point.id).startsWith('departure-'));
    const after = next.schedule.filter(entry => entry.day === item.day);
    resetNewSegments(route, origin ? [origin, ...before] : before, origin ? [origin, ...after] : after);
    if (item.purpose === '宿泊' && next.trip) {
      const date = next.dateKeys[item.day];
      next.trip.lodgings = LodgingRules.apply(next.trip, { disabled: true }, { mode: 'dates', start: date, end: LodgingRules.nextDate(date) }).lodgings;
      const nextRoute = next.dayRoutes[item.day + 1];
      if (nextRoute) { nextRoute.points = nextRoute.points.filter(point => !String(point.id).startsWith('departure-')); nextRoute.legMetrics = {}; nextRoute.roadSegmentCache = {}; }
    }
    return { ok: true, next, item, place };
  }
  function validateDraft(draft, dates) {
    if (!draft.name?.trim()) return '場所名を入力してください。';
    if (draft.name.length > 80 || (draft.address || '').length > 140) return '場所名は80文字、住所は140文字以内にしてください。';
    if (draft.duration && draft.duration !== '未定' && !/^\s*(?:\d+(?:\.\d+)?\s*時間)?\s*(?:\d+\s*分)?\s*$/.test(draft.duration)) return '滞在時間は「60分」「2時間」などで入力してください。';
    if (draft.duration && draft.duration !== '未定' && !(Number(draft.duration.match(/([\d.]+)\s*時間/)?.[1] || 0) * 60 + Number(draft.duration.match(/(\d+)\s*分/)?.[1] || 0) > 0)) return '滞在時間は1分以上で入力してください。';
    if (draft.openingTime && draft.closingTime && draft.closingTime <= draft.openingTime) return '閉店は開店より後にしてください（日付をまたぐ営業は未対応）。';
    if (draft.lastEntryTime && (draft.closingTime && draft.lastEntryTime > draft.closingTime || draft.openingTime && draft.lastEntryTime < draft.openingTime)) return '最終入場は営業時間内にしてください。';
    if (draft.feeJPY !== null && (!Number.isInteger(draft.feeJPY) || draft.feeJPY < 0 || draft.feeJPY > 10000000)) return '料金は0〜10000000円の整数で入力してください。';
    if (draft.visitRule !== 'auto' && !dates.includes(draft.conditionDate)) return '訪問条件の日付を旅行期間内から選んでください。';
    return '';
  }
  function fingerprint(state) {
    return JSON.stringify({ trip: state.trip || null, schedule: state.schedule, wishPlaces: state.wishPlaces, dayRoutes: state.dayRoutes.map(route => ({ mode: route.mode, points: route.points, segmentModes: route.segmentModes || {} })) });
  }
  return { additionIssue, resetNewSegments, add, remove, validateDraft, fingerprint };
});
