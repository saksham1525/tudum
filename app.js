// data: {habits:[{id,name,max,bad,subs:[{id,name}]}], log:{date:{habitId:value}}}  (max 1 = yes/no, 5 = scale)
let db = JSON.parse(localStorage.tudum || '{"habits":[],"log":{}}');
const save = () => { localStorage.tudum = JSON.stringify(db); render(); };
const $ = id => document.getElementById(id);
const dt = o => new Date(Date.now() - o * 864e5);
const day = (o = 0) => dt(o).toLocaleDateString('sv'); // local YYYY-MM-DD
const fmt = (d, o) => d.toLocaleDateString('en', o);
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
const val = (d, id) => (db.log[d] || {})[id] || 0;
// a habit with subs (Scale only) has no value of its own: max * share of subs done that day, rounded like a normal 0-5 habit
const hv = (d, h) => h.subs?.length ? Math.round(h.max * h.subs.filter(s => val(d, s.id)).length / h.subs.length) : val(d, h.id);
const col = h => h.bad ? '#ee8080' : '#6fcf97'; // red = bad, green = good
const mon = (new Date().getDay() + 6) % 7;
const shown = new Set();
let editing, wk = 0, cur = day(); // wk = weeks back from this week; // cur = date being viewed/edited

function render() {
  $('title').textContent = cur == day() ? 'Today' : fmt(new Date(cur + 'T00:00'), { weekday: 'long' });
  $('date').value = cur;
  // score: good habit = value/max, bad habit = 1 - value/max; average of all, 0-100
  const pct = h => Math.min(hv(cur, h) / h.max, 1), n = db.habits.length;
  $('sub').textContent = n ? `Score ${Math.round(100 * db.habits.reduce((s, h) => s + (h.bad ? 1 - pct(h) : pct(h)), 0) / n)}` : '';
  $('today').innerHTML = db.habits.map(h => `
    <div class="card" style="--c:${col(h)}">
      <span class="name" data-edit="${h.id}">${esc(h.name)}</span>
      ${h.subs?.length ? `<span class="step"><b>${hv(cur, h)}</b><button data-toggle="${h.id}">${shown.has(h.id) ? '▴' : '▾'}</button></span>
        ${shown.has(h.id) ? `<div class="subs">${h.subs.map(s => `<span>${esc(s.name)}</span><button class="pip ${val(cur, s.id) ? 'on' : ''}" data-id="${s.id}" data-n="1">${h.bad ? '✕' : '✓'}</button>`).join('')}</div>` : ''}`
      : h.max > 1 ? `<span class="step">
        <button data-id="${h.id}" data-n="${val(cur, h.id) - 1}" ${val(cur, h.id) <= 0 ? 'disabled' : ''}>−</button>
        <b>${val(cur, h.id)}</b>
        <button data-id="${h.id}" data-n="${val(cur, h.id) + 1}" ${val(cur, h.id) >= h.max ? 'disabled' : ''}>+</button></span>`
      : `<button class="pip ${val(cur, h.id) ? 'on' : ''}" data-id="${h.id}" data-n="1">${h.bad ? '✕' : '✓'}</button>`}
    </div>`).join('') || '<p class="empty">No habits yet. Tap + to add one.</p>';

  const days = [0, 1, 2, 3, 4, 5, 6].map(i => mon + 7 * wk - i);
  $('wk').textContent = wk == 0 ? 'This week' : wk == 1 ? 'Last week' : `${fmt(dt(days[0]), { day: 'numeric', month: 'short' })} – ${fmt(dt(days[6]), { day: 'numeric', month: 'short' })}`;
  $('next').disabled = !wk;
  $('history').innerHTML = db.habits.length ? '<div class="grid"><span></span>' +
    days.map(o => `<span class="${day(o) == cur ? 'sel' : ''}">${fmt(dt(o), { weekday: 'narrow' })}<br>${day(o).slice(8)}</span>`).join('') +
    db.habits.map(h => `<span class="hname">${esc(h.name)}</span>` + days.map(o =>
      `<i class="cell" ${o < 0 ? '' : `data-date="${day(o)}"`} style="--c:${col(h)};--v:${o < 0 ? 0 : hv(day(o), h) / h.max}"></i>`).join('')).join('') + '</div>' : '';
}

$('today').onclick = e => {
  const b = e.target.closest('[data-n]'), t = e.target.closest('[data-toggle]'), n = b && +b.dataset.n;
  if (t) { const id = +t.dataset.toggle; shown.has(id) ? shown.delete(id) : shown.add(id); render(); }
  else if (b) { const l = db.log[cur] ||= {}; l[b.dataset.id] = val(cur, b.dataset.id) == n ? n - 1 : n; save(); }
  else if (e.target.dataset.edit) open(db.habits.find(h => h.id == e.target.dataset.edit));
};
$('date').max = cur;
$('date').onchange = e => { cur = e.target.value || day(); wk = Math.ceil(((Date.parse(day()) - Date.parse(cur)) / 864e5 - mon) / 7); render(); };
$('prev').onclick = () => { wk++; render(); };
$('next').onclick = () => { wk--; render(); };
$('history').onclick = e => e.target.dataset.date && (cur = e.target.dataset.date, render());
$('add').onclick = () => open();
const move = d => {
  const i = db.habits.indexOf(editing), j = i + d;
  if (j >= 0 && j < db.habits.length) { [db.habits[i], db.habits[j]] = [db.habits[j], db.habits[i]]; save(); }
};
$('up').onclick = () => move(-1);
$('down').onclick = () => move(1);

function open(h) {
  editing = h; const f = $('form');
  f.name.value = h?.name || ''; f.max.value = h?.max || 1; f.bad.value = h?.bad ? '1' : '0';
  f.subs.value = (h?.subs || []).map(s => s.name).join('\n');
  $('del').hidden = $('up').hidden = $('down').hidden = !h; $('dlg').showModal();
}
$('dlg').onclose = () => {
  const f = $('form'), r = $('dlg').returnValue;
  if (r == 'save') {
    const max = +f.max.value, names = f.subs.value.split('\n').map(s => s.trim()).filter(Boolean);
    const subs = max > 1 ? names.map((name, i) => ({ id: editing?.subs?.find(s => s.name == name)?.id || Date.now() + i, name })) : [];
    const v = { name: f.name.value, max, bad: +f.bad.value, subs };
    editing ? Object.assign(editing, v) : db.habits.push({ id: Date.now(), ...v });
  } else if (r == 'del' && confirm('Delete habit?')) db.habits = db.habits.filter(h => h != editing);
  else return;
  save();
};

$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }));
  a.download = `tudum-${day()}.json`; a.click();
};
$('import').onclick = () => $('file').click();
$('file').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(d.habits) || !d.log) throw 0;
    if (confirm('Replace all current data with this file?')) { db = d; save(); }
  } catch { alert('Not a valid Tudum backup'); }
  e.target.value = ''; // allow re-picking the same file
};

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render();
