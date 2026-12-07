/* Change-point lodging settings with bounded stays. No storage or network writes. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LodgingRules = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  const copy = value => JSON.parse(JSON.stringify(value));
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  function nextDate(date) { const value = new Date(`${date}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + 1); return value.toISOString().slice(0, 10); }
  function at(map, date) {
    const key = Object.keys(map || {}).filter(key => key <= date).sort().at(-1);
    const value = map?.[key];
    return value && !value.disabled ? copy(value) : null;
  }
  function range(trip, options) {
    const start = options.mode === 'all' ? trip.startDate : options.start;
    const end = options.mode === 'all' ? options.includeFinalNight ? nextDate(trip.endDate) : trip.endDate : options.end;
    if (!validDate(start) || !validDate(end) || start < trip.startDate || start > trip.endDate || end > nextDate(trip.endDate) || end <= start) throw new Error('チェックアウト日はチェックイン日より後にしてください。日帰り旅行で泊まる場合は最終日の宿泊を選択してください。');
    const dates = [];
    for (let date = start; date < end && dates.length < 14; date = nextDate(date)) dates.push(date);
    return { start, end, dates };
  }
  function apply(trip, lodging, options) {
    const selected = range(trip, options);
    const map = copy(trip.lodgings || {});
    const restore = at(map, selected.end);
    const comparable = value => JSON.stringify(value ? ['name','address','googlePlaceId','checkInTime','arrivalTime','latestArrivalTime'].map(key => value[key] || '') : null);
    const conflicts = selected.dates.map(date => ({ date, lodging: at(map, date) })).filter(entry => entry.lodging && comparable(entry.lodging) !== comparable(lodging?.disabled ? null : lodging));
    for (const key of Object.keys(map)) if (key >= selected.start && key < selected.end) delete map[key];
    map[selected.start] = lodging?.disabled ? { disabled: true } : { ...copy(lodging), stayRange: { mode: options.mode, start: selected.start, end: selected.end, includeFinalNight: Boolean(options.includeFinalNight) } };
    // Restore exactly what applied on checkout day. Never leak a new stay past its end.
    map[selected.end] = restore || { disabled: true };
    return { ...selected, lodgings: map, conflicts };
  }
  return { at, nextDate, range, apply };
});
