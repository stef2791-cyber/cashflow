/* Cashflow – Ausgaben erfassen & analysieren. Kein Framework, keine Abhängigkeiten.
   Daten: cashflow.json im OneDrive (PC direkt), Gerätespeicher (Handy), optional Abgleich über privates GitHub-Repo. */
'use strict';

const APP_VERSION = '3.2.1';

/* ================= Stammdaten ================= */
// Reihenfolge = feste Farbzuordnung (--c1 … --c8), Sonstiges = neutral (--c0)
const CATS = [
  { id: 'Essen', icon: '🛒', subs: ['Essen vom Supermarkt', 'Essen im Restaurant', 'Essen Takeaway'] },
  { id: 'Ausgehen', icon: '🍻', subs: ['Alkohol', 'Tickets', 'Übernachtungen', 'Recovery-LBB'] },
  { id: 'Transport', icon: '🚄', subs: ['öV', 'Fahrrad', 'Auto Benzin'] },
  { id: 'Kleidung', icon: '👕', subs: ['Arbeitskleider', 'Freizeitkleider', 'Sportkleider', 'Körperpflege'] },
  { id: 'Investieren', icon: '📈', subs: ['Hobby', 'Bildung', 'Aktien', 'Kryptowährungen'] },
  { id: 'Gesundheit', icon: '💪', subs: ['Präventiver Sport', 'Präventive Ernährung', 'Heilkosten'] },
  { id: 'Online Dienste', icon: '📱', subs: ['Handy-Abos', 'Apps/Software', 'Hardware', 'Cloud-Abo', 'Streamingdienste'] },
  { id: 'Spenden', icon: '🎁', subs: ['Geschenke an Bekannte', 'Spenden für Institutionen'] },
  { id: 'Sonstiges', icon: '🧾', subs: ['Diverses'] },
];
const INCOME = { id: 'Einnahmen', icon: '💰', subs: ['Gehalt', 'Verkaufte Artikel', 'Mandate', 'Dividenden', 'Aktiengewinne', 'Kryptogewinne', 'Payback Versicherungen', 'Bonus', 'Auszeichnungen', 'Gutscheine'] };
const DEFAULT_QUICK = ['Essen|Essen vom Supermarkt', 'Essen|Essen im Restaurant', 'Ausgehen|Alkohol', 'Essen|Essen Takeaway', 'Transport|öV', 'Kleidung|Körperpflege'];
const MN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

// Eigenes Symbol pro Unterkategorie (sonst das der Rubrik)
const SUB_ICON = {
  'Essen vom Supermarkt': '🛒', 'Essen im Restaurant': '🍽️', 'Essen Takeaway': '🥡',
  'Alkohol': '🍻', 'Tickets': '🎟️', 'Übernachtungen': '🛏️', 'Recovery-LBB': '🧘',
  'öV': '🚄', 'Fahrrad': '🚲', 'Auto Benzin': '🚗',
  'Arbeitskleider': '👔', 'Freizeitkleider': '👕', 'Sportkleider': '👟', 'Körperpflege': '🧴',
  'Hobby': '🎨', 'Bildung': '📚', 'Aktien': '📈', 'Kryptowährungen': '🪙',
  'Präventiver Sport': '🏃', 'Präventive Ernährung': '🥗', 'Heilkosten': '💊',
  'Handy-Abos': '📱', 'Apps/Software': '🧩', 'Hardware': '💻', 'Cloud-Abo': '☁️', 'Streamingdienste': '📺',
  'Geschenke an Bekannte': '🎁', 'Spenden für Institutionen': '🤝',
  'Gehalt': '💰', 'Verkaufte Artikel': '🏷️', 'Mandate': '💼', 'Dividenden': '📈', 'Aktiengewinne': '📈',
  'Kryptogewinne': '🪙', 'Payback Versicherungen': '🛡️', 'Bonus': '🎉', 'Auszeichnungen': '🏆', 'Gutscheine': '🎟️',
};
const iconFor = (cat, sub) => SUB_ICON[sub] || catOf(cat).icon;
const catIndex = id => CATS.findIndex(c => c.id === id);
const catColor = id => { const i = catIndex(id); return i < 0 || i >= 8 ? 'var(--c0)' : `var(--c${i + 1})`; };
const catOf = id => CATS.find(c => c.id === id) || (id === INCOME.id ? INCOME : { id, icon: '🧾', subs: [] });

/* ================= Hilfsfunktionen ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r2 = v => Math.round(v * 100) / 100;
const nf2 = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('de-CH', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const money = v => nf2.format(r2(v));
const money0 = v => nf0.format(Math.round(v));
const short = v => Math.abs(v) >= 1000 ? nf1.format(v / 1000).replace(/\.0$/, '') + 'k' : nf0.format(Math.round(v));
const pct = v => (isFinite(v) ? nf1.format(v * 100) : '–') + ' %';
const todayStr = () => new Date().toLocaleDateString('sv-SE');
const curMonth = () => todayStr().slice(0, 7);
const mkY = mk => +mk.slice(0, 4);
const mkM = mk => +mk.slice(5, 7);
const addMonths = (mk, n) => { const d = new Date(mkY(mk), mkM(mk) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const monthLabel = mk => `${MN[mkM(mk) - 1]} ${mkY(mk)}`;
const monthShort = mk => `${MS[mkM(mk) - 1]} ${String(mkY(mk)).slice(2)}`;
const daysIn = mk => new Date(mkY(mk), mkM(mk), 0).getDate();
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const fmtDate = d => { const dt = new Date(d + 'T00:00:00'); return `${WD[dt.getDay()]}, ${dt.getDate()}. ${MN[dt.getMonth()]} ${dt.getFullYear()}`; };
const ICON = {
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  chevL: '<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
  exp: '<svg viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 18v-6M9 15l3-3 3 3"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  wallet: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M7 15h4"/></svg>',
  nfc: '<svg viewBox="0 0 24 24"><path d="M8 7c1.5 3 1.5 7 0 10M12 5c2.2 4 2.2 10 0 14M16 3c3 5 3 13 0 18"/></svg>',
  filter: '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
};

/* ================= Daten & Speicher (gleiches Prinzip wie Familienfinanzen) =================
   Die Wahrheit ist eine JSON-Datei: cashflow.json im OneDrive-Ordner «1_Eigene Finanzen».
   Ordner-Modus (PC mit Edge/Chrome): liest und schreibt cashflow.json direkt im OneDrive-Ordner
     und übernimmt Exporte vom Handy (cashflow-handy-….json → Unterordner «Handy-Importe»).
   Geräte-Modus (Handy, andere Browser): Daten im Gerätespeicher, Abgleich über «Datei laden» / «Sichern».
   Optional: automatischer Abgleich über ein privates GitHub-Repository (Zugangsschlüssel nur im Browser). */
const MAIN = 'cashflow.json';
const HANDY = /^cashflow-handy.*\.json$/i;
const FOLDER = '1_Eigene Finanzen';
const IS_MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const MODE = ('showDirectoryPicker' in window && !IS_MOBILE) ? 'dir' : 'local';
const stamp = () => new Date().toISOString();
const when = iso => new Date(iso).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

let data = null, dir = null, fileMod = 0, meta = { changes: 0, loaded: null, saved: null };

/* ---------- Gerätespeicher ---------- */
const idb = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('cashflow', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('tx')) d.createObjectStore('tx', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async get(k) { const db = await this.open(); return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async set(k, v) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); },
  // Version 1.0 hat Buchungen einzeln gespeichert – einmalig übernehmen
  async legacy() { const db = await this.open(); return new Promise(res => { const r = db.transaction('tx').objectStore('tx').getAll(); r.onsuccess = () => res(r.result || []); r.onerror = () => res([]); }); },
};

/* ---------- Format, Prüfung, Zusammenführen ---------- */
function validTx(t) {
  return t && typeof t.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.date) && (t.type === 'expense' || t.type === 'income') &&
    typeof t.cat === 'string' && typeof t.sub === 'string' && typeof t.amount === 'number' && isFinite(t.amount);
}
const normTx = t => {
  const o = { id: t.id, date: t.date, type: t.type, cat: t.cat, sub: t.sub, amount: r2(t.amount), note: String(t.note || '').slice(0, 500), agg: !!t.agg };
  if (t.desc) o.desc = String(t.desc).slice(0, 60);
  if (/^\d{2}:\d{2}$/.test(t.time || '')) o.time = t.time;
  if (t.src) o.src = t.src; if (t.ts) o.ts = t.ts; if (t.geaendert) o.geaendert = t.geaendert;
  if (t.rule) o.rule = t.rule;
  if (t.grp) o.grp = t.grp;
  return o;
};
// Dauerauftrag: every = week | month | quarter | year, start = erste Fälligkeit, end = optional, from = ab hier buchen (nach Pause)
const EVERY = { week: 'Wöchentlich', month: 'Monatlich', quarter: 'Vierteljährlich', year: 'Jährlich' };
const validRule = r => r && typeof r.id === 'string' && EVERY[r.every] && /^\d{4}-\d{2}-\d{2}$/.test(r.start) && (r.type === 'expense' || r.type === 'income') && typeof r.cat === 'string' && typeof r.sub === 'string' && typeof r.amount === 'number' && isFinite(r.amount);
const normRule = r => {
  const o = { id: r.id, type: r.type, cat: r.cat, sub: r.sub, amount: r2(r.amount), desc: String(r.desc || '').slice(0, 60), note: String(r.note || '').slice(0, 500), every: r.every, start: r.start, end: /^\d{4}-\d{2}-\d{2}$/.test(r.end || '') ? r.end : '', active: r.active !== false };
  if (/^\d{4}-\d{2}-\d{2}$/.test(r.from || '')) o.from = r.from;
  if (r.geaendert) o.geaendert = r.geaendert;
  return o;
};
function check(d) {
  if (Array.isArray(d)) d = { transactions: d };
  if (!d || !Array.isArray(d.transactions)) throw new Error('Die Datei hat nicht das erwartete Format (transactions fehlt).');
  return {
    app: 'cashflow', version: 1,
    settings: { name: '', budgets: null, customSubs: {}, ...(d.settings || {}) },
    stand: { ...(d.stand || {}) },
    geloescht: Array.isArray(d.geloescht) ? d.geloescht : [],
    recurring: Array.isArray(d.recurring) ? d.recurring.filter(validRule).map(normRule) : [],
    transactions: d.transactions.filter(validTx).map(normTx),
  };
}
// a und b sind zwei Stände derselben Daten (z. B. Handy und PC). Ergebnis: alle Buchungen beider Seiten,
// bei gleicher Buchung gewinnt die neuere Änderung, gelöschte Buchungen bleiben gelöscht.
function mergeData(a, b) {
  const del = new Set([...(a.geloescht || []), ...(b.geloescht || [])]);
  const m = new Map();
  for (const e of b.transactions || []) m.set(e.id, e);
  for (const e of a.transactions || []) { const o = m.get(e.id); if (!o || (e.geaendert || '') > (o.geaendert || '')) m.set(e.id, e); }
  const out = { ...b, stand: { ...(b.stand || {}) } };
  out.transactions = [...m.values()].filter(e => !del.has(e.id));
  out.geloescht = [...del];
  const rm = new Map();
  for (const e of b.recurring || []) rm.set(e.id, e);
  for (const e of a.recurring || []) { const o = rm.get(e.id); if (!o || (e.geaendert || '') > (o.geaendert || '')) rm.set(e.id, e); }
  out.recurring = [...rm.values()].filter(e => !del.has(e.id));
  if ((a.stand?.settings || '') > (b.stand?.settings || '')) { out.settings = a.settings; out.stand.settings = a.stand.settings; }
  return out;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function useData(d) { data = d; S.tx = d.transactions; S.settings = d.settings; }
function show(d) { useData(d); render(); refreshChrome(); }

/* ---------- Änderungen ---------- */
function upsertTx(t) {
  t.geaendert = stamp();
  const i = data.transactions.findIndex(x => x.id === t.id);
  if (i >= 0) data.transactions[i] = t; else data.transactions.push(t);
  S.tx = data.transactions;
  render(); save();
}
function removeTx(ids) {
  const s = new Set(ids);
  data.geloescht = [...new Set([...data.geloescht, ...ids])];
  data.transactions = data.transactions.filter(t => !s.has(t.id));
  S.tx = data.transactions;
  render(); save();
}
/* ---------- Daueraufträge ---------- */
const pad2 = n => String(n).padStart(2, '0');
// k-te Fälligkeit ab Start (Monatsende wird berücksichtigt, z. B. 31. → 30. bzw. 28./29.)
function nthDate(r, k) {
  const [y, m, d] = r.start.split('-').map(Number);
  if (r.every === 'week') return new Date(y, m - 1, d + 7 * k).toLocaleDateString('sv-SE');
  const mm = m - 1 + { month: 1, quarter: 3, year: 12 }[r.every] * k;
  const yy = y + Math.floor(mm / 12), mo = ((mm % 12) + 12) % 12;
  return `${yy}-${pad2(mo + 1)}-${pad2(Math.min(d, new Date(yy, mo + 1, 0).getDate()))}`;
}
// Ein Auftrag bucht höchstens einmal pro Zeitraum – so entstehen auf zwei Geräten dieselben IDs
function periodKey(r, date) {
  if (r.every === 'week') { const dt = new Date(date + 'T00:00:00'); dt.setDate(dt.getDate() - ((dt.getDay() + 6) % 7)); return 'W' + dt.toLocaleDateString('sv-SE'); }
  if (r.every === 'year') return date.slice(0, 4);
  if (r.every === 'quarter') return date.slice(0, 4) + '-Q' + (Math.floor((+date.slice(5, 7) - 1) / 3) + 1);
  return date.slice(0, 7);
}
const recId = (r, date) => `rec-${r.id}-${periodKey(r, date)}`;
function occurrences(r, until) {
  const out = [], end = r.end && r.end < until ? r.end : until, from = r.from || r.start;
  for (let k = 0; k < 3000; k++) { const d = nthDate(r, k); if (d > end) break; if (d >= from) out.push(d); }
  return out;
}
function ruleNext(r) {
  if (!r.active) return null;
  const t = todayStr();
  for (let k = 0; k < 3000; k++) { const d = nthDate(r, k); if (r.end && d > r.end) return null; if (d > t && d >= (r.from || r.start)) return d; }
  return null;
}
const ruleEnded = r => !!r.end && r.end < todayStr() && !ruleNext(r);
const perMonth = r => r.amount * { week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 }[r.every];
function ruleLabel(r) {
  const dt = new Date(r.start + 'T00:00:00'), d = dt.getDate();
  const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
  return r.every === 'week' ? `wöchentlich am ${WDL[dt.getDay()]}` : r.every === 'month' ? `monatlich am ${d}.`
    : r.every === 'quarter' ? `vierteljährlich am ${d}.` : `jährlich am ${d}. ${MN[dt.getMonth()]}`;
}
// Fällige Buchungen aller aktiven Aufträge erzeugen (bis und mit heute). Rückgabe: Anzahl neuer Buchungen
function applyRecurring() {
  if (!data) return 0;
  const del = new Set(data.geloescht), have = new Set(data.transactions.map(t => t.id)), today = todayStr();
  let n = 0;
  for (const r of data.recurring) {
    if (!r.active) continue;
    for (const d of occurrences(r, today)) {
      const id = recId(r, d);
      if (have.has(id) || del.has(id)) continue;
      data.transactions.push(normTx({ id, date: d, type: r.type, cat: r.cat, sub: r.sub, amount: r.amount, desc: r.desc, note: r.note, agg: false, src: 'rec', rule: r.id, ts: new Date(d + 'T00:00:00').getTime(), geaendert: stamp() }));
      have.add(id); n++;
    }
  }
  if (n) S.tx = data.transactions;
  return n;
}
function runRecurring(announce = true) {
  const n = applyRecurring();
  if (n) { render(); save(); if (announce) toast(`${n} Dauerauftrag-Buchung${n > 1 ? 'en' : ''} automatisch erfasst`); }
  return n;
}
function upsertRule(r) {
  r.geaendert = stamp();
  const i = data.recurring.findIndex(x => x.id === r.id);
  if (i >= 0) data.recurring[i] = r; else data.recurring.push(r);
}
function removeRule(id) {
  data.geloescht = [...new Set([...data.geloescht, id])];
  data.recurring = data.recurring.filter(r => r.id !== id);
  render(); save();
}

function touchSettings() { data.stand.settings = stamp(); render(); save(); }

function save() {
  if (MODE === 'dir' && dir) { pendingWrite = true; syncDir(); }
  else persistLocal().catch(e => banner('Konnte nicht im Gerätespeicher sichern: ' + e.message));
  scheduleCloud();
}

/* ---------- Ordner-Modus (PC) ---------- */
async function connectDir() {
  try {
    const h = await showDirectoryPicker({ id: 'cashflow', mode: 'readwrite' });
    try { await h.getFileHandle(MAIN); }
    catch (e) {
      if (!confirm(`Im Ordner «${h.name}» liegt keine ${MAIN}.\n\nNeu anlegen${data ? ' (mit den Daten dieses Browsers)' : ''}? Empfohlen ist der Ordner «${FOLDER}».`)) return;
      const w = await (await h.getFileHandle(MAIN, { create: true })).createWritable();
      await w.write(JSON.stringify(data || check({ transactions: [] }), null, 2)); await w.close();
    }
    dir = h; await idb.set('dir', h).catch(() => {});
    await syncDir(true);
  } catch (e) { if (e.name !== 'AbortError') banner('Ordner konnte nicht geöffnet werden: ' + e.message); }
}
let busy = Promise.resolve(), pendingWrite = false;
function syncDir(first) { busy = busy.then(() => doSyncDir(first)).catch(e => { status('Speichern fehlgeschlagen'); banner('Fehler beim Abgleich mit der Datei: ' + e.message + ' – zur Sicherheit «Backup» klicken.'); }); return busy; }
async function doSyncDir(first) {
  const fh = await dir.getFileHandle(MAIN), f = await fh.getFile();
  let d = data;
  const changedOnDisk = first || f.lastModified !== fileMod;
  if (changedOnDisk) { const disk = check(JSON.parse(await f.text())); d = d ? mergeData(d, disk) : disk; }
  // Exporte vom Handy einlesen und danach in den Unterordner «Handy-Importe» verschieben
  const imported = [];
  for await (const [name, h] of dir.entries()) {
    if (h.kind !== 'file' || !HANDY.test(name)) continue;
    try { d = mergeData(check(JSON.parse(await (await h.getFile()).text())), d); imported.push([name, h]); }
    catch (e) { banner(`«${name}» konnte nicht gelesen werden: ${e.message}`); }
  }
  const before = JSON.stringify(data);
  useData(d);
  const needWrite = imported.length || (!first && before !== JSON.stringify(data)) || pendingWrite || (first && meta.changes);
  if (needWrite || (changedOnDisk && !same(data, check(JSON.parse(await (await fh.getFile()).text()))))) {
    const w = await fh.createWritable(); await w.write(JSON.stringify(data, null, 2)); await w.close();
  }
  pendingWrite = false;
  fileMod = (await fh.getFile()).lastModified;
  if (imported.length) {
    const arch = await dir.getDirectoryHandle('Handy-Importe', { create: true });
    for (const [name, h] of imported) { const w = await (await arch.getFileHandle(name, { create: true })).createWritable(); await w.write(await h.getFile()); await w.close(); await dir.removeEntry(name); }
  }
  meta.saved = stamp(); meta.changes = 0;
  await idb.set('data', data).catch(() => {}); await idb.set('meta', meta).catch(() => {});
  if (before !== JSON.stringify(data) || first) render();
  status(`${MAIN} · gespeichert ${new Date().toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}`);
  banner(imported.length ? `${imported.length} Export${imported.length > 1 ? 'e' : ''} vom Handy übernommen (verschoben nach «Handy-Importe»).` : '');
  refreshChrome();
  if (first) scheduleCloud(50);
}

/* ---------- Geräte-Modus (Handy) ---------- */
async function persistLocal() {
  meta.changes++;
  await idb.set('data', data); await idb.set('meta', meta);
  showLocalState();
}
function showLocalState() {
  if (cloudOn()) { cloudUi(); return; }
  if (MODE === 'dir') {   // PC ohne Ordner-Freigabe
    status('Ordner nicht verbunden');
    banner(`Ordner «${FOLDER}» verbinden, damit Cashflow direkt in ${MAIN} speichert${meta.changes ? ` (${meta.changes} Änderung${meta.changes > 1 ? 'en' : ''} nur in diesem Browser)` : ''}.`, { label: 'Ordner verbinden', fn: connectDir });
    refreshChrome(); return;
  }
  status(meta.loaded ? `Datei geladen ${when(meta.loaded)}` + (meta.saved ? ` · gesichert ${when(meta.saved)}` : '') : 'Noch keine Datei geladen');
  const old = meta.loaded && Date.now() - new Date(meta.loaded) > 36e5 * 24 * 3;
  banner(meta.changes ? `${meta.changes} Änderung${meta.changes > 1 ? 'en sind' : ' ist'} nur auf diesem Gerät. Tippe oben auf «Sichern» (Pfeil nach oben) und speichere die Datei im OneDrive-Ordner ${FOLDER}.`
    : old ? 'Die geladenen Daten sind älter als drei Tage. Für den neuesten Stand oben «Datei laden» (Pfeil nach unten) tippen.' : '');
  refreshChrome();
}
async function importFile(file) {
  try {
    const d = check(JSON.parse(await file.text()));
    const merged = data ? mergeData(data, d) : d;
    meta.loaded = stamp();
    show(merged);
    if (MODE === 'dir' && dir) { pendingWrite = true; await syncDir(); }
    else { await idb.set('data', data); await idb.set('meta', meta); showLocalState(); }
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    scheduleCloud();
    toast(`${d.transactions.length} Buchungen aus «${file.name}» übernommen`);
    runRecurring(false);
  } catch (e) { banner('Datei konnte nicht gelesen werden: ' + e.message); }
}
async function shareFile() {
  const n = new Date(), p = v => String(v).padStart(2, '0');
  const name = `cashflow-handy-${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}-${p(n.getHours())}${p(n.getMinutes())}.json`;
  const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Cashflow' });
    else downloadFile(file);
    meta.changes = 0; meta.saved = stamp(); await idb.set('meta', meta); showLocalState();
  } catch (e) { if (e.name !== 'AbortError') { downloadFile(file); banner(`Teilen nicht möglich – die Datei wurde heruntergeladen. Bitte in den OneDrive-Ordner ${FOLDER} verschieben.`); } }
}
function downloadFile(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const backup = () => downloadFile(new File([JSON.stringify(data, null, 2)], MAIN, { type: 'application/json' }));

/* ---------- Automatischer Abgleich über privates GitHub-Repository ---------- */
// Jedes Gerät hält seine Daten lokal (offline nutzbar) und gleicht sie mit der Datei im Repository ab:
// holen → zusammenführen (mergeData) → falls nötig zurückschreiben. GitHub prüft per «sha», dass niemand
// dazwischen geschrieben hat; sonst wird neu geholt und nochmals zusammengeführt.
const CLOUD_REPO = 'stef2791-cyber/cashflow-daten', CLOUD_PATH = MAIN;
let cloud = (() => { try { return JSON.parse(localStorage.getItem('cf-cloud')) || null; } catch (e) { return null; } })();
const cloudOn = () => !!(cloud && cloud.token);
let cloudState = { busy: false, last: null, error: null, again: false }, cloudTimer = null;
const b64enc = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); };
const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
async function ghApi(cfg, path, opts = {}) {
  const r = await fetch('https://api.github.com/repos/' + cfg.repo + path, {
    method: opts.method || 'GET', cache: 'no-store',
    headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (opts.allow404 && r.status === 404) return null;
  if (!r.ok) { const e = new Error(r.status === 401 ? 'Zugangsschlüssel ungültig oder abgelaufen' : r.status === 403 || r.status === 404 ? 'Kein Zugriff auf das Repository – Schlüssel-Berechtigung prüfen' : r.status === 409 || r.status === 422 ? 'conflict' : 'GitHub antwortet nicht (' + r.status + ')'); e.status = r.status; throw e; }
  return r.json();
}
// Dateien über 1 MB liefert die Contents-API ohne Inhalt – dann über die Blob-API holen
async function ghContent(cfg, res) { return res.content ? b64dec(res.content) : b64dec((await ghApi(cfg, '/git/blobs/' + res.sha)).content); }
function scheduleCloud(ms = 1200) { if (!cloudOn()) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(cloudSync, ms); }
async function cloudSync() {
  if (!cloudOn()) return;
  if (cloudState.busy) { cloudState.again = true; return; }
  cloudState.busy = true; cloudUi();
  try {
    for (let attempt = 0; ; attempt++) {
      const res = await ghApi(cloud, '/contents/' + encodeURIComponent(CLOUD_PATH), { allow404: true });
      const remote = res ? check(JSON.parse(await ghContent(cloud, res))) : null;
      if (!data && !remote) throw new Error('Im Repository liegt noch keine Datei.');
      const merged = !data ? remote : remote ? mergeData(data, remote) : data;
      if (!data || !same(merged, data)) {
        show(merged);
        if (MODE === 'dir' && dir) { pendingWrite = true; await syncDir(); }   // OneDrive-Datei am PC mitschreiben
        else await idb.set('data', data);
      }
      if (remote && same(data, remote)) break;
      try {
        await ghApi(cloud, '/contents/' + encodeURIComponent(CLOUD_PATH), { method: 'PUT', body: { message: `Abgleich ${IS_MOBILE ? 'Handy' : 'PC'} ${new Date().toLocaleString('de-CH')}`, content: b64enc(JSON.stringify(data, null, 2)), ...(res ? { sha: res.sha } : {}) } });
        break;
      } catch (e) { if (e.message !== 'conflict' || attempt >= 3) throw e; }
    }
    meta.changes = 0; await idb.set('meta', meta).catch(() => {}); await idb.set('data', data).catch(() => {});
    cloudState.last = stamp(); cloudState.error = null;
  } catch (e) { cloudState.error = (!navigator.onLine || e instanceof TypeError) ? 'offline' : e.message; }
  cloudState.busy = false; cloudUi();
  if (cloudState.again) { cloudState.again = false; cloudSync(); }
  else runRecurring(false);
}
function cloudUi() {
  if (!cloudOn()) return;
  if (!data) { status(cloudState.busy ? 'Gleicht ab …' : ''); return; }
  status(cloudState.busy ? 'Gleicht ab …' : cloudState.error === 'offline' ? 'Offline – Abgleich folgt' : cloudState.error ? 'Abgleich fehlgeschlagen' : cloudState.last ? 'Abgeglichen ' + when(cloudState.last) : 'Automatischer Abgleich');
  if (cloudState.error && cloudState.error !== 'offline') banner('Automatischer Abgleich fehlgeschlagen: ' + cloudState.error + '.', { label: 'Einstellungen', fn: openCloudDlg });
  else if (!/übernommen/.test($('#banner').textContent) && !(MODE === 'dir' && !dir)) banner('');
  refreshChrome();
}
// Familienfinanzen läuft auf derselben Adresse (stef2791-cyber.github.io) – deren Schlüssel kann mitbenutzt werden,
// sobald er auf GitHub zusätzlich für cashflow-daten freigegeben ist.
const familyToken = () => { try { return JSON.parse(localStorage.getItem('ff-cloud'))?.token || ''; } catch (e) { return ''; } };
function openCloudDlg() {
  $('#cRepo').value = cloud?.repo || CLOUD_REPO; $('#cToken').value = '';
  const ff = !cloudOn() && familyToken();
  $('#cToken').placeholder = cloudOn() ? 'gespeichert – nur zum Ändern neu eingeben' : ff ? 'leer lassen = Schlüssel der Familienfinanzen' : 'github_pat_…';
  $('#cFamily').hidden = !ff;
  $('#cOff').hidden = !cloudOn(); $('#cMsg').textContent = '';
  if ($('#settingsDlg').open) $('#settingsDlg').close();
  $('#cloudDlg').showModal();
}
function disconnectCloud() {
  if (!confirm('Automatischen Abgleich auf diesem Gerät ausschalten?\n\nDie Daten auf dem Gerät und im Repository bleiben erhalten.')) return;
  cloud = null; try { localStorage.removeItem('cf-cloud'); } catch (e) {}
  $('#cloudDlg').close(); banner('');
  if (data) { if (MODE === 'dir' && dir) status(`${MAIN} · verbunden`); else showLocalState(); }
  refreshChrome();
}
async function connectCloud(ev) {
  ev.preventDefault();
  const cfg = { repo: $('#cRepo').value.trim() || CLOUD_REPO, token: $('#cToken').value.trim() || cloud?.token || familyToken() };
  if (!cfg.token) { $('#cMsg').textContent = 'Bitte den Zugangsschlüssel einfügen.'; return; }
  $('#cMsg').textContent = 'Verbindung wird geprüft …'; $('#cOk').disabled = true;
  try {
    await ghApi(cfg, ''); await ghApi(cfg, '/contents/' + encodeURIComponent(CLOUD_PATH), { allow404: true });
    cloud = cfg; try { localStorage.setItem('cf-cloud', JSON.stringify(cfg)); } catch (e) {}
    $('#cloudDlg').close(); await cloudSync();
  } catch (e) {
    const usedFamily = !$('#cToken').value.trim() && !cloud?.token && cfg.token === familyToken();
    $('#cMsg').textContent = e instanceof TypeError ? 'Keine Verbindung zu GitHub.'
      : usedFamily && (e.status === 403 || e.status === 404) ? 'Der Familienfinanzen-Schlüssel hat noch keinen Zugriff: auf GitHub beim Schlüssel unter «Repository access» zusätzlich cashflow-daten auswählen und speichern.'
      : e.message;
  }
  $('#cOk').disabled = false;
}

/* ---------- Statusanzeige ---------- */
function status(t) { $('#status').textContent = t || ''; }
let bannerFn = null;
function banner(msg, action) {
  const b = $('#banner'); b.hidden = !msg;
  bannerFn = action?.fn || null;
  b.innerHTML = msg ? `<span>${esc(msg)}</span>${action ? `<button type="button" class="btn small primary" data-banner>${esc(action.label)}</button>` : ''}` : '';
}
function dataState() {
  const on = cloudOn(), cs = cloudState;
  const unsaved = !on && !(MODE === 'dir' && dir) && meta.changes > 0;
  return on ? (cs.error && cs.error !== 'offline' ? ['warn', 'Abgleich gestört'] : cs.error ? ['warn', 'Offline'] : ['ok', 'Synchron'])
    : unsaved ? ['warn', `${meta.changes} ungesichert`] : ['ok', MODE === 'dir' && dir ? 'Gespeichert' : 'Aktuell'];
}
function refreshChrome() {
  const has = !!data;
  $('#btnExport').hidden = !has;
  $('#btnLoad').hidden = !has || cloudOn() || MODE !== 'local';
  $('#btnSync').hidden = !has || !(cloudOn() || MODE === 'local');
  $('#btnSync').title = cloudOn() ? 'Jetzt abgleichen' : 'Änderungen als Datei sichern';
  $('#btnSync').innerHTML = (cloudOn()
    ? '<svg viewBox="0 0 24 24"><path d="M7 18a5 5 0 1 1 .8-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8H7z"/>' + (cloudState.busy ? '<path d="M12 10v5M9.5 12.5 12 15l2.5-2.5"/>' : '') + '</svg>'
    : '<svg viewBox="0 0 24 24"><path d="M12 15V4M7 9l5-5 5 5M5 20h14"/></svg>')
    + ((cloudOn() && cloudState.error && cloudState.error !== 'offline') ? '<span class="badge">!</span>' : (!cloudOn() && meta.changes && MODE === 'local') ? `<span class="badge">${meta.changes}</span>` : '');
  $('.tabbar').hidden = !has;
  const [kind, txt] = dataState();
  $('#chipTitle').textContent = MODE === 'dir' && dir ? (dir.name || 'Ordner') : 'Dieses Gerät';
  $('#chipTag').className = 'tag ' + kind; $('#chipTag').textContent = has ? txt : '';
  if ($('#setData')) $('#setData').innerHTML = dataSection();
}
function dataSection() {
  const on = cloudOn(), cs = cloudState, [kind, txt] = dataState();
  const nTx = S.tx.length, nAgg = S.tx.filter(t => t.agg).length;
  return `<h3>Daten & Sicherung <span class="tag ${kind}">${txt}</span></h3>
    <div class="kv-rows">
      <div><span>Datei</span><b>${MAIN} im OneDrive-Ordner ${FOLDER}</b></div>
      <div><span>${MODE === 'dir' ? 'OneDrive-Datei' : 'Speicherort'}</span><b>${MODE === 'dir' ? (dir ? (meta.saved ? 'gespeichert ' + when(meta.saved) : esc(dir.name)) : '<button class="linkbtn" data-set="dir">verbinden</button>') : 'Dieses Gerät' + (meta.loaded ? ' · Datei geladen ' + when(meta.loaded) : '')}</b></div>
      <div><span>Abgleich</span><b><button class="linkbtn" data-set="cloud">${on ? (cs.busy ? 'läuft …' : cs.last ? 'automatisch · ' + when(cs.last) : 'automatisch') : 'einrichten'}</button></b></div>
      <div><span>Buchungen</span><b>${nTx} (davon ${nAgg} Monatssummen aus Excel)</b></div>
    </div>
    <div class="btn-row">
      ${on ? '<button class="btn small primary" data-set="sync">Jetzt abgleichen</button>' : ''}
      <button class="btn small ${on ? '' : 'primary'}" data-set="backup">Backup herunterladen</button>
      ${MODE === 'local' && !on ? '<button class="btn small" data-set="share">Sichern (Datei teilen)</button>' : ''}
      <button class="btn small" data-set="load">Datei laden</button>
      ${MODE === 'dir' && !dir ? '<button class="btn small" data-set="dir">Ordner verbinden</button>' : ''}
      <button class="btn small" data-set="csv">Alles als CSV (Excel)</button>
    </div>`;
}

/* ---------- Startseite ohne Daten ---------- */
let start = { text: '', label: '', fn: null, steps: '' };
function viewEmpty() {
  return `<section class="page-head"><h1>Daten verbinden</h1></section>
  <section class="card empty-card">
    <p>${start.text}</p>
    <div class="btn-row"><button class="btn primary" data-start>${esc(start.label)}</button>
    <button class="btn ghost" data-set="cloud">Mit automatischem Abgleich verbinden</button></div>
    <ol class="steps">${start.steps}</ol>
  </section>`;
}

/* ================= Zustand ================= */
const S = {
  tx: [],
  settings: { name: '', budgets: null, customSubs: {} },
  view: 'home',
  month: curMonth(),
  year: mkY(curMonth()),
  trendCat: 'Essen',
  day: null,
  open: new Set(),
  list: { month: '', cat: '', type: '', q: '', limit: 150 },
};
let IDX = null; // Monatsindex, nach jeder Datenänderung neu

function buildIndex() {
  const m = {}, today = todayStr();
  for (const t of S.tx) {
    // Geplante Buchungen (Datum in der Zukunft) zählen schon zur Monatssumme,
    // erscheinen aber erst am Buchungstag im Tagesverlauf und in den Listen
    const future = t.date > today;
    const k = t.date.slice(0, 7);
    const o = m[k] ??= { exp: 0, inc: 0, cats: {}, subs: {}, incSubs: {}, days: {}, agg: false, daily: false, n: 0, planned: 0, plannedInc: 0 };
    o.n++;
    if (t.type === 'income') {
      o.inc += t.amount;
      o.incSubs[t.sub] = (o.incSubs[t.sub] || 0) + t.amount;
      if (future) o.plannedInc += t.amount;
    } else if (future) {
      o.exp += t.amount; o.planned += t.amount;
      o.cats[t.cat] = (o.cats[t.cat] || 0) + t.amount;
      const sk = t.cat + '|' + t.sub;
      o.subs[sk] = (o.subs[sk] || 0) + t.amount;
    } else {
      o.exp += t.amount;
      o.cats[t.cat] = (o.cats[t.cat] || 0) + t.amount;
      const sk = t.cat + '|' + t.sub;
      o.subs[sk] = (o.subs[sk] || 0) + t.amount;
      if (t.agg) o.agg = true;
      else { o.daily = true; o.days[t.date] = (o.days[t.date] || 0) + t.amount; }
    }
  }
  IDX = m;
}
const M = mk => IDX[mk] || { exp: 0, inc: 0, cats: {}, subs: {}, incSubs: {}, days: {}, agg: false, daily: false, n: 0, planned: 0, plannedInc: 0 };
const firstMonth = () => Object.keys(IDX).sort()[0] || curMonth();
const allMonthsDesc = () => {
  const out = []; let k = curMonth();
  const f = firstMonth();
  while (k >= f) { out.push(k); k = addMonths(k, -1); }
  return out;
};
const subsFor = catId => {
  const base = catId === INCOME.id ? INCOME.subs : (catOf(catId).subs || []);
  const extra = (S.settings.customSubs || {})[catId] || [];
  const seen = new Set(S.tx.filter(t => t.cat === catId).map(t => t.sub));
  return [...new Set([...base, ...extra, ...seen])];
};

/* Budgets: gespeichert oder Ø der letzten 12 abgeschlossenen Monate (auf 10 aufgerundet) */
function defaultBudgets() {
  const b = {}; const end = curMonth();
  const months = []; for (let i = 1; i <= 12; i++) { const k = addMonths(end, -i); if (IDX[k]) months.push(k); }
  for (const c of CATS) {
    const sum = months.reduce((a, k) => a + (M(k).cats[c.id] || 0), 0);
    b[c.id] = months.length ? Math.ceil(sum / months.length / 10) * 10 : 0;
  }
  return b;
}
const budgets = () => S.settings.budgets || defaultBudgets();
const budgetTotal = () => Object.values(budgets()).reduce((a, v) => a + (+v || 0), 0);

/* ================= Rendering ================= */
const tipFns = {};
let chartSeq = 0;

function setView(v, opts = {}) {
  S.view = v;
  Object.assign(S, opts);
  render();
  if (!opts.keepScroll) window.scrollTo({ top: 0 });
}

function render() {
  buildIndex();
  for (const k in tipFns) delete tipFns[k];
  chartSeq = 0;
  const navView = S.view === 'dauer' ? 'buchungen' : S.view;
  $$('.nav .pill, .tabbar .tab[data-nav]').forEach(b => { if (b.dataset.nav === navView) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const initials = (S.settings.name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
  $('#avatarInitials').textContent = initials;
  $('#avatarInitials2').textContent = initials;
  const hh = new Date().getHours();
  $('#greetSmall').textContent = (hh < 11 ? 'Guten Morgen' : hh < 18 ? 'Guten Tag' : 'Guten Abend') + ',';
  $('#greetName').textContent = S.settings.name || 'Willkommen';
  const v = $('#view');
  if (!data) { v.innerHTML = viewEmpty(); return; }
  v.innerHTML = S.view === 'analyse' ? viewAnalyse() : S.view === 'buchungen' ? viewList() : S.view === 'dauer' ? viewRules() : viewHome();
  drawCharts();
}

function greeting() {
  const h = new Date().getHours();
  const g = h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
  return S.settings.name ? `${g}, ${esc(S.settings.name)}!` : `${g}!`;
}

function monthSelect(id = 'monthSel', value = S.month, withAll = false) {
  return `<label class="tb tb-select">${ICON.cal}<select id="${id}" aria-label="Monat wählen">
    ${withAll ? `<option value="">Alle Monate</option>` : ''}
    ${allMonthsDesc().map(k => `<option value="${k}" ${k === value ? 'selected' : ''}>${monthLabel(k)}</option>`).join('')}
  </select></label>`;
}

/* ---------- Übersicht ---------- */
function viewHome() {
  const mk = S.month, m = M(mk), prev = M(addMonths(mk, -1));
  const bud = budgets();
  const isCur = mk === curMonth();
  const day = +todayStr().slice(8, 10), dim = daysIn(mk);
  const daysLeft = isCur ? dim - day + 1 : 0;
  const avail = m.inc - m.exp;                       // noch verfügbar = Einnahmen − Ausgaben
  const save = m.inc - m.exp, rate = m.inc ? save / m.inc : NaN;
  const mName = MN[mkM(mk) - 1];

  // Ø Ausgaben pro Monat im Jahr (bis Vormonat, solange der Monat läuft)
  const yy = mkY(mk), lastM = isCur ? mkM(mk) - 1 : mkM(mk);
  let ytd = Array.from({ length: Math.max(lastM, 0) }, (_, i) => `${yy}-${pad2(i + 1)}`).filter(k => IDX[k]);
  if (!ytd.length) ytd = [mk];
  const avgYear = ytd.reduce((s, k) => s + M(k).exp, 0) / ytd.length;
  const avgRange = ytd.length > 1 ? `${MS[mkM(ytd[0]) - 1]}–${MS[mkM(ytd[ytd.length - 1]) - 1]}` : MS[mkM(ytd[0]) - 1];

  // Ring: wie viel der Einnahmen ist ausgegeben (ohne Einnahmen: im Vergleich zum Ø)
  const ringBase = m.inc || avgYear;
  const frac = ringBase ? m.exp / ringBase : 0;
  const delta = prev.exp ? (m.exp - prev.exp) / prev.exp : NaN;
  const months11 = Array.from({ length: 11 }, (_, i) => addMonths(mk, i - 11));
  const incAvg = avgOf(months11.map(k => M(k).inc), months11);
  const incDelta = incAvg ? (m.inc - incAvg) / incAvg : NaN;

  // Kennzahlen
  const today = isCur ? (m.days[todayStr()] || 0) : 0;
  const stats = [
    isCur ? { ic: 'clock', tone: 'blue', v: money0(today), u: 'CHF', l: 'Heute' } : { ic: 'clock', tone: 'blue', v: money0(m.exp / dim), u: 'CHF', l: 'Ø pro Tag' },
    isCur ? { ic: 'cal', tone: 'green', v: avail > 0 ? money0(avail / daysLeft) : '0', u: 'CHF', l: 'Pro Tag frei' } : { ic: 'cal', tone: 'green', v: isNaN(rate) ? '–' : pct(rate), u: '', l: 'Sparquote' },
    { ic: 'trend', tone: 'orange', v: money0(avgYear), u: 'CHF', l: `Ø ${yy}/Mt.` },
  ];

  // Woche rund um den gewählten Tag
  const sel = S.day && S.day.slice(0, 7) === mk ? S.day : (isCur ? todayStr() : `${mk}-${pad2(dim)}`);
  const sd = new Date(sel + 'T00:00:00'), mon = new Date(sd);
  mon.setDate(sd.getDate() - ((sd.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d.toLocaleDateString('sv-SE'); });
  const dayExp = d => M(d.slice(0, 7)).days[d] || 0;
  const tStr = todayStr();
  const weekSum = week.reduce((s, d) => s + dayExp(d), 0);
  const dayTx = S.tx.filter(t => t.date === sel && !t.agg).sort(sortTx);
  const daySum = dayTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const dayLabel = sel === tStr ? 'Heute' : relDate(sel) === 'Gestern' ? 'Gestern' : WD[sd.getDay()];

  // Rubriken als horizontale Balken (mit Budgetmarke)
  const all = CATS.map(c => ({ c, v: m.cats[c.id] || 0, b: +bud[c.id] || 0 }));
  const cats = all.filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const idle = all.filter(x => !x.v && x.b > 0);
  const maxRef = Math.max(1, ...cats.map(x => Math.max(x.v, x.b)));
  const bars = cats.map(({ c, v, b }) => {
    const open = S.open.has(c.id), over = b && v > b;
    const subs = subsFor(c.id).map(s => [s, m.subs[c.id + '|' + s] || 0]).filter(x => x[1] > 0).sort((p, q) => q[1] - p[1]);
    return `<li>
      <button class="hb-row" data-action="toggle" data-cat="${esc(c.id)}" aria-expanded="${open}">
        <span class="hb-ic" aria-hidden="true">${c.icon}</span>
        <span class="hb-main">
          <span class="hb-top"><span class="hb-name">${esc(c.id)}</span><span class="hb-val">${money0(v)}</span></span>
          <span class="hb-track"><i style="width:${(v / maxRef * 100).toFixed(1)}%;background:${catColor(c.id)}"></i>${b ? `<em style="left:${(b / maxRef * 100).toFixed(1)}%" title="Budget CHF ${money0(b)}"></em>` : ''}</span>
          ${b ? `<span class="hb-sub">${over ? `<span class="over-txt">⚠ ${money0(v - b)} über Budget</span>` : `${money0(b - v)} übrig`}<span>Budget ${money0(b)}</span></span>` : ''}
        </span>
      </button>
      ${open ? `<ul class="subs">${subs.map(([s, sv]) => `<li><span>${iconFor(c.id, s)} ${esc(s)}</span><span>${money(sv)}</span></li>`).join('')}</ul>` : ''}
    </li>`;
  }).join('');

  const ICS = {
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    trend: '<svg viewBox="0 0 24 24"><path d="M4 16l5-5 4 4 7-7M15 8h5v5"/></svg>',
  };

  return `
  <section class="page-head desk-only">
    <h1>${greeting()}</h1>
    <button class="btn primary big" data-action="add">${ICON.plus} Neue Ausgabe</button>
  </section>

  <div class="month-row">
    <label class="month-title"><span class="sr-only">Monat wählen</span><select id="monthSel">${allMonthsDesc().map(k => `<option value="${k}" ${k === mk ? 'selected' : ''}>${monthLabel(k)}</option>`).join('')}</select>${ICON.cal}</label>
    ${isCur ? '' : `<button class="soft-pill" data-action="today-month">Heute</button>`}
    <span class="tb-spacer"></span>
    <button class="nbtn" data-action="month" data-d="-1" aria-label="Vorheriger Monat">${ICON.chevL}</button>
    <button class="nbtn" data-action="month" data-d="1" aria-label="Nächster Monat" ${isCur ? 'disabled' : ''}>${ICON.chev}</button>
  </div>

  <div class="home2">
    <section class="card hero-card c-hero" aria-labelledby="h-hero">
      <div class="hero-text">
        <span class="eyebrow" id="h-hero">Verfügbar · ${mName}</span>
        <div class="hero-big ${avail < 0 ? 'neg' : ''}">${avail < 0 ? '−' : ''}${money0(Math.abs(avail))}<span>CHF</span></div>
        <p class="hero-sub">${m.inc ? `von CHF ${money0(m.inc)} Einnahmen · CHF ${money0(m.exp)} ausgegeben` : `CHF ${money0(m.exp)} ausgegeben · noch keine Einnahmen erfasst`}${m.planned ? ` <span class="hero-planned">davon CHF ${money0(m.planned)} geplant</span>` : ''}</p>
        <div class="hero-chips">
          <span class="soft-chip accent">${isCur ? `noch ${daysLeft} Tag${daysLeft > 1 ? 'e' : ''}` : 'abgeschlossen'}</span>
          ${isNaN(delta) ? '' : `<span class="soft-chip ${delta > 0 ? 'bad' : 'good'}">${delta > 0 ? '▲' : '▼'} ${nf0.format(Math.abs(delta * 100))}% vs. ${MS[mkM(addMonths(mk, -1)) - 1]}</span>`}
        </div>
      </div>
      <div class="ring-wrap">
        <div class="ring" role="img" aria-label="${nf0.format(frac * 100)} Prozent ${m.inc ? 'der Einnahmen' : 'vom Durchschnitt'} ausgegeben">
          ${ringSVG(frac)}
          <div class="ring-c"><b>${nf0.format(Math.min(frac, 9.99) * 100)}%</b></div>
        </div>
        <span class="ring-cap" aria-hidden="true">${m.inc ? 'ausgegeben' : 'vom Ø ausgegeben'}</span>
      </div>
    </section>

    <div class="stat3 c-stats">
      ${stats.map(s => `<div class="stat"><i class="st-ic ${s.tone}" aria-hidden="true">${ICS[s.ic]}</i><b>${s.u ? `<span class="u">${s.u}</span>` : ''}${s.v}</b><small>${s.l}</small></div>`).join('')}
    </div>

    <section class="card c-week" aria-labelledby="h-week">
      <div class="card-head"><h2 id="h-week">${isCur && week.includes(tStr) ? 'Diese Woche' : `Woche ab ${mon.getDate()}. ${MS[mon.getMonth()]}`}</h2>
        <span class="wk-nav"><span class="sub">CHF ${money0(weekSum)}</span>
        <button class="nbtn sm" data-action="week" data-d="-7" aria-label="Vorherige Woche">${ICON.chevL}</button>
        <button class="nbtn sm" data-action="week" data-d="7" aria-label="Nächste Woche" ${week[6] >= tStr ? 'disabled' : ''}>${ICON.chev}</button></span></div>
      <div class="week" role="group" aria-label="Tag wählen">
        ${week.map(d => { const dt = new Date(d + 'T00:00:00'), v = dayExp(d), fut = d > tStr;
          return `<button class="wd ${d === sel ? 'on' : ''} ${fut ? 'fut' : ''}" data-action="day" data-date="${d}" ${fut ? 'disabled' : ''} aria-pressed="${d === sel}" aria-label="${fmtDate(d)}: CHF ${money0(v)}">
            <small>${WD[dt.getDay()]}</small><b>${dt.getDate()}</b><em>${v ? money0(v) : '·'}</em></button>`; }).join('')}
      </div>
      <div class="day-head"><span>${dayLabel}, ${sd.getDate()}. ${MN[sd.getMonth()]}</span><span>${daySum ? 'CHF ' + money(daySum) : ''}</span></div>
      ${dayTx.length ? `<ul class="txlist">${dayTx.map(t => txItem(t, false)).join('')}</ul>`
        : `<div class="empty small-empty">Keine Buchungen an diesem Tag.<br><button class="btn primary" data-action="add-day" data-date="${sel}">${ICON.plus} Ausgabe erfassen</button></div>`}
    </section>

    <section class="card c-bars" aria-labelledby="h-bars">
      <div class="card-head"><h2 id="h-bars">Nach Rubrik</h2><button class="link-pill" data-nav="analyse">Analyse ${ICON.chev}</button></div>
      ${cats.length ? `<ul class="hbars">${bars}</ul>` : `<div class="empty">Noch keine Ausgaben in ${monthLabel(mk)}.</div>`}
      ${idle.length ? `<p class="idle-cats">Ohne Ausgaben: ${idle.map(x => esc(x.c.id)).join(', ')}</p>` : ''}
      <div class="hb-total"><span>Total ${mName}</span><b>CHF ${money(m.exp)}</b></div>
    </section>

    <section class="card line-card c-inc desk-only" aria-labelledby="h-inc">
      <div class="card-head"><h2 id="h-inc">Einnahmen</h2><span class="sub">12 Monate</span></div>
      <div class="line-body">
        <div class="chart" data-chart="line" data-key="inc" data-mk="${mk}"></div>
        <div class="line-figure"><div class="hero"><span class="cur-faint">CHF</span>${money0(m.inc)}</div>${deltaBadge(incDelta, 'vs. Ø 11 Mt.')}</div>
      </div>
    </section>

    <section class="card line-card purple c-save desk-only" aria-labelledby="h-save">
      <div class="card-head"><h2 id="h-save">Sparbetrag</h2><span class="sub">12 Monate</span></div>
      <div class="line-body">
        <div class="chart" data-chart="line" data-key="save" data-mk="${mk}" data-on="purple"></div>
        <div class="line-figure"><div class="hero"><span class="cur-faint">CHF</span>${save < 0 ? '−' : ''}${money0(Math.abs(save))}</div>
          ${isNaN(rate) ? '' : deltaBadge(rate, 'Sparquote', true)}</div>
      </div>
    </section>
  </div>`;
}

// Fortschrittsring wie in der Vorlage (Anteil 0…1, über 100 % rot)
function ringSVG(frac) {
  const r = 46, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac));
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5d0fe"/><stop offset=".5" stop-color="#c084fc"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>
    <circle cx="60" cy="60" r="${r}" fill="none" class="ring-track" stroke-width="10"/>
    ${f > 0 ? `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${frac > 1 ? 'var(--hot)' : 'url(#ringGrad)'}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 60 60)"/>` : ''}
  </svg>`;
}

function avgOf(vals, months) {
  const used = vals.filter((v, i) => IDX[months[i]]);
  return used.length ? used.reduce((a, v) => a + v, 0) / used.length : 0;
}
function deltaBadge(v, note, plain = false) {
  if (!isFinite(v)) return '';
  const up = v >= 0;
  return `<div class="delta ${up ? 'up' : 'down'}"><i>${up ? ICON.up : ICON.down}</i>${plain ? '' : (up ? '+' : '')}${pct(v).replace('-', '−')} <small>${esc(note)}</small></div>`;
}
const sortTx = (a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '') || (b.ts || 0) - (a.ts || 0);

const relDate = d => {
  if (d === todayStr()) return 'Heute';
  if (d === new Date(Date.now() - 864e5).toLocaleDateString('sv-SE')) return 'Gestern';
  if (d === new Date(Date.now() + 864e5).toLocaleDateString('sv-SE')) return 'Morgen';
  const dt = new Date(d + 'T00:00:00');
  return `${WD[dt.getDay()]}, ${dt.getDate()}.${dt.getMonth() + 1}.${String(dt.getFullYear()).slice(2)}`;
};
function txItem(t, withDate = true) {
  const c = catOf(t.cat);
  const title = esc(t.desc || t.sub);
  const sub = `${t.desc ? esc(t.sub) + ' · ' : ''}${t.agg ? monthLabel(t.date.slice(0, 7)) : withDate ? relDate(t.date) : ''}${t.time ? (withDate || t.agg ? ' ' : '') + t.time : ''}`.replace(/ · $/, '');
  return `<li><button class="txitem" data-action="edit" data-id="${esc(t.id)}">
    <span class="txicon" style="--cc:${t.type === 'income' ? 'var(--up)' : catColor(t.cat)}" aria-hidden="true">${iconFor(t.cat, t.sub)}</span>
    <span class="txmain"><b>${title}</b><small>${t.agg ? '<span class="tag">Monatssumme</span> ' : ''}${t.rule ? '<span class="tag">🔁 Dauerauftrag</span> ' : ''}${t.date > todayStr() ? '<span class="tag planned">🕒 geplant</span> ' : ''}${sub}</small>${t.note ? `<span class="txnote">${esc(t.note)}</span>` : ''}</span>
    <span class="txamt ${t.type === 'income' ? 'in' : ''}">${money(t.amount)}</span>
  </button></li>`;
}

/* ---------- Gauge ---------- */
function gaugeSVG(spent, income, avg, avgLabel) {
  const budget = income;   // Ringlänge = Einnahmen des Monats
  const W = 300, H = 250, cx = 150, cy = 140, r = 118, sw = 22, SWEEP = 130;
  const capDeg = (sw / 2) / r * 180 / Math.PI, gap = capDeg * 2 + 5;
  const pt = (a, rr) => [cx + rr * Math.sin(a * Math.PI / 180), cy - rr * Math.cos(a * Math.PI / 180)];
  const arc = (a0, a1, rr = r) => {
    const [x0, y0] = pt(a0, rr), [x1, y1] = pt(a1, rr);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${rr} ${rr} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  };
  // Skala = grösster Wert von Einnahmen, Ausgaben und Ø (damit die Ø-Markierung immer sichtbar ist)
  const scale = Math.max(budget, spent, avg, 1);
  const ang = v => -SWEEP + Math.min(v, scale) / scale * 2 * SWEEP;
  const seg = (a0, a1, col, title) => a1 - a0 > 0.3 ? `<path d="${arc(a0, a1)}" fill="none" style="stroke:${col}" stroke-width="${sw}" stroke-linecap="round"><title>${title}</title></path>` : '';
  let out = `<path d="${arc(-SWEEP + 6, SWEEP - 6, r - 30)}" fill="none" stroke="var(--line)" stroke-width="1.5"/>`;
  out += `<path d="${arc(-SWEEP, SWEEP)}" fill="none" stroke="var(--pill)" stroke-width="${sw}" stroke-linecap="round"/>`;
  if (spent > 0) out += seg(-SWEEP, ang(spent), 'var(--hot)', `Ausgegeben: CHF ${money0(spent)}`);
  if (budget > spent) out += seg(spent > 0 ? ang(spent) + gap : -SWEEP, ang(budget), 'var(--accent)', `Noch verfügbar: CHF ${money0(budget - spent)}`);
  // Grenze der Einnahmen, wenn der Ring darüber hinausgeht
  if (budget > 0 && scale > budget) {
    const [x0, y0] = pt(ang(budget), r - sw / 2 - 4), [x1, y1] = pt(ang(budget), r + sw / 2 + 4);
    out += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round"><title>Einnahmen: CHF ${money0(budget)}</title></line>`;
  }
  // Markierung Ø Ausgaben
  if (avg > 0) {
    const aa = ang(avg), [x0, y0] = pt(aa, r - sw / 2 - 9), [x1, y1] = pt(aa, r + sw / 2 + 9);
    out += `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="var(--card)" stroke-width="10" stroke-linecap="round"/>`
      + `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="var(--sun)" stroke-width="6" stroke-linecap="round"><title>${avgLabel}: CHF ${money0(avg)} pro Monat</title></line>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ausgegeben CHF ${money0(spent)} von Einnahmen CHF ${money0(budget)}, ${avgLabel} CHF ${money0(avg)} pro Monat">${out}</svg>`;
}

/* ---------- Analyse ---------- */
function yearsAvail() {
  const ys = new Set(Object.keys(IDX).map(mkY)); ys.add(mkY(curMonth()));
  return [...ys].sort();
}
function yearStats(y) {
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
  const used = months.filter(k => IDX[k] && (M(k).exp || M(k).inc));
  const exp = months.reduce((a, k) => a + M(k).exp, 0), inc = months.reduce((a, k) => a + M(k).inc, 0);
  const cats = {}, subs = {};
  months.forEach(k => { const m = M(k); for (const c in m.cats) cats[c] = (cats[c] || 0) + m.cats[c]; for (const s in m.subs) subs[s] = (subs[s] || 0) + m.subs[s]; });
  return { months, used, exp, inc, cats, subs, n: used.length || 1 };
}

function viewAnalyse() {
  const y = S.year, st = yearStats(y), pv = yearStats(y - 1);
  const save = st.inc - st.exp;
  // Alle Rubriken – auch solche ohne Ausgaben – antippbar; Antippen klappt die Unterkategorien auf
  const rows = CATS.map(c => ({ c, v: st.cats[c.id] || 0, p: pv.cats[c.id] || 0 })).sort((a, b) => (b.v - a.v) || (b.p - a.p));
  const deltaCell = (v, p) => { if (!p) return '<td class="faint">–</td>'; const d = Math.abs((v - p) / p * 100); return `<td class="${v > p ? 'pos' : 'neg'}">${d > 999 ? '>' : ''}${v > p ? '+' : '−'}${nf0.format(Math.min(d, 999))}%</td>`; };
  const num = v => v ? money0(v) : '<span class="faint">–</span>';
  const allOpen = rows.every(r => S.open.has('a:' + r.c.id));
  const table = rows.map(({ c, v, p }) => {
    const open = S.open.has('a:' + c.id);
    const subs = subsFor(c.id).map(s => ({ s, v: st.subs[c.id + '|' + s] || 0, p: pv.subs[c.id + '|' + s] || 0 })).sort((a, b) => (b.v - a.v) || (b.p - a.p));
    return `<tr class="cat ${!v && !p ? 'idle' : ''} ${open ? 'open' : ''}" data-action="toggle" data-cat="a:${esc(c.id)}" aria-expanded="${open}" tabindex="0" role="button" aria-label="${esc(c.id)}: Unterkategorien ${open ? 'zuklappen' : 'anzeigen'}">
        <td><span class="rb-name"><span class="car" aria-hidden="true"></span><span class="dot" style="background:${catColor(c.id)}"></span><span class="rb-t">${esc(c.id)}</span></span></td><td>${num(v)}</td><td>${num(v / st.n)}</td><td>${num(p)}</td>${deltaCell(v, p)}</tr>
      ${open ? subs.map(x => `<tr class="sub"><td><span class="rb-t">${iconFor(c.id, x.s)} ${esc(x.s)}</span></td><td>${num(x.v)}</td><td>${num(x.v / st.n)}</td><td>${num(x.p)}</td>${deltaCell(x.v, x.p)}</tr>`).join('') : ''}`;
  }).join('');
  const usedCats = CATS.filter(c => Object.keys(IDX).some(k => M(k).cats[c.id]));
  if (!usedCats.find(c => c.id === S.trendCat) && usedCats[0]) S.trendCat = usedCats[0].id;

  return `
  <section class="page-head"><h1>Analyse ${y}</h1></section>
  <div class="toolbar">
    <div class="seg-pills" role="group" aria-label="Jahr">${yearsAvail().map(yy => `<button class="pill ${yy === y ? 'active' : ''}" data-action="year" data-y="${yy}">${yy}</button>`).join('')}</div>
    <span class="tb-spacer"></span>
    <button class="tb" data-action="export-year">${ICON.exp} Export ${y}</button>
  </div>
  <div class="kpis">
    <div class="kpi dark"><span>Ausgaben ${y}</span><b>CHF ${money0(st.exp)}</b><small>${pv.exp ? `${st.exp > pv.exp ? '+' : '−'}${nf0.format(Math.abs((st.exp - pv.exp) / pv.exp * 100))}% vs. ${y - 1}` : '&nbsp;'}</small></div>
    <div class="kpi"><span>Einnahmen</span><b>${money0(st.inc)}</b><small>${st.used.length} Monate erfasst</small></div>
    <div class="kpi"><span>Sparbetrag</span><b>${save < 0 ? '−' : ''}${money0(Math.abs(save))}</b><small>Einnahmen − Ausgaben</small></div>
    <div class="kpi"><span>Sparquote</span><b>${st.inc ? pct(save / st.inc) : '–'}</b><small>${pv.inc ? `${y - 1}: ${pct((pv.inc - pv.exp) / pv.inc)}` : '&nbsp;'}</small></div>
    <div class="kpi"><span>Ø Ausgaben / Monat</span><b>${money0(st.exp / st.n)}</b><small>Budget ${money0(budgetTotal())}</small></div>
  </div>
  <div class="grid">
    <section class="card span-3" aria-labelledby="h-stack">
      <div class="card-head"><h2 id="h-stack">Ausgaben pro Monat</h2><span class="sub">nach Rubrik · Klick öffnet den Monat</span></div>
      <div class="legend small">${CATS.filter(c => st.cats[c.id]).map(c => `<span><i class="dot" style="background:${catColor(c.id)}"></i>${esc(c.id)}</span>`).join('')}</div>
      <div class="chart" data-chart="stack" data-y="${y}" style="height:300px"></div>
    </section>
    <section class="card span-2" aria-labelledby="h-tab">
      <div class="card-head"><h2 id="h-tab">Rubriken</h2><button class="link-pill" data-action="toggle-all-cats">${allOpen ? 'Alle zuklappen' : 'Alle aufklappen'}</button></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Rubrik</th><th>${y}</th><th>Ø/Monat</th><th>${y - 1}</th><th>Δ</th></tr></thead>
        <tbody>${table}<tr class="tot"><td>Total</td><td>${money0(st.exp)}</td><td>${money0(st.exp / st.n)}</td><td>${money0(pv.exp)}</td>${deltaCell(st.exp, pv.exp)}</tr></tbody>
      </table></div>
    </section>
    <section class="card" aria-labelledby="h-io">
      <div class="card-head"><h2 id="h-io">Ein- vs. Ausgaben</h2></div>
      <div class="legend small"><span><i class="dot" style="background:var(--c1)"></i>Einnahmen</span><span><i class="dot" style="background:var(--c2)"></i>Ausgaben</span></div>
      <div class="chart" data-chart="io" data-y="${y}" style="height:260px"></div>
    </section>
    <section class="card span-3" aria-labelledby="h-trend">
      <div class="card-head"><h2 id="h-trend">Verlauf einer Rubrik</h2><span class="sub">alle Monate</span></div>
      <div class="seg-pills" style="margin-bottom:14px" role="group" aria-label="Rubrik wählen">${usedCats.map(c => `<button class="pill ${c.id === S.trendCat ? 'active' : ''}" data-action="trend" data-cat="${esc(c.id)}"><span class="dot" style="background:${catColor(c.id)}"></span>${esc(c.id)}</button>`).join('')}</div>
      <div class="chart" data-chart="trend" style="height:240px"></div>
    </section>
  </div>`;
}

/* ---------- Buchungen ---------- */
function filteredTx() {
  const f = S.list, q = f.q.trim().toLowerCase();
  return S.tx.filter(t =>
    (!f.month || t.date.startsWith(f.month)) &&
    (!f.cat || t.cat === f.cat) &&
    (!f.type || t.type === f.type) &&
    (!q || `${t.cat} ${t.sub} ${t.desc || ''} ${t.note} ${money(t.amount)} ${t.amount}`.toLowerCase().includes(q))
  ).sort(sortTx);
}
function viewList() {
  const f = S.list, all = filteredTx(), today = todayStr();
  // Buchungen mit Datum in der Zukunft: eigener Bereich, nicht in den Summen
  const planned = all.filter(t => t.date > today).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const list = all.filter(t => t.date <= today);
  const plannedSum = planned.filter(t => t.type !== 'income').reduce((a, t) => a + t.amount, 0);
  const sumE = list.filter(t => t.type !== 'income').reduce((a, t) => a + t.amount, 0);
  const sumI = list.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  let html = '', lastKey = '';
  for (const t of list.slice(0, f.limit)) {
    const key = t.agg ? 'M' + t.date.slice(0, 7) : t.date;
    if (key !== lastKey) {
      const daySum = list.filter(x => (x.agg ? 'M' + x.date.slice(0, 7) : x.date) === key && x.type !== 'income').reduce((a, x) => a + x.amount, 0);
      html += `${lastKey ? '</ul>' : ''}<div class="day-head"><span>${t.agg ? monthLabel(t.date.slice(0, 7)) + ' · Excel-Import' : fmtDate(t.date)}</span><span>${daySum ? 'CHF ' + money(daySum) : ''}</span></div><ul class="txlist">`;
      lastKey = key;
    }
    html += txItem(t, false);
  }
  if (lastKey) html += '</ul>';
  return `
  <section class="page-head"><h1>Buchungen</h1><button class="btn primary big" data-action="add">${ICON.plus} Neue Ausgabe</button></section>
  ${listTabs('buchungen')}
  <div class="toolbar">
    ${monthSelect('listMonth', f.month, true)}
    <label class="tb tb-select">${ICON.filter}<select id="listCat" aria-label="Rubrik filtern"><option value="">Alle Rubriken</option>
      ${[...CATS, INCOME].map(c => `<option ${c.id === f.cat ? 'selected' : ''}>${esc(c.id)}</option>`).join('')}</select></label>
    <label class="tb tb-select">${ICON.cal}<select id="listType" aria-label="Art filtern">
      <option value="">Ein- & Ausgaben</option><option value="expense" ${f.type === 'expense' ? 'selected' : ''}>Ausgaben</option><option value="income" ${f.type === 'income' ? 'selected' : ''}>Einnahmen</option></select></label>
    <button class="tb has-lbl" data-action="export-list" aria-label="Als CSV exportieren">${ICON.exp}<span class="lbl">Export</span></button>
    <span class="tb-spacer"></span>
    <form class="search" role="search" data-form="listsearch">${ICON.search}<input name="q" value="${esc(f.q)}" placeholder="Suchen (Beschreibung, Notiz, Betrag)" aria-label="Buchungen durchsuchen"></form>
  </div>
  ${planned.length ? `<details class="card planned-card">
    <summary><span class="pl-t">🕒 Geplant <b>${planned.length}</b></span><span class="sub">zählt schon zur Monatssumme${plannedSum ? ` · CHF ${money(plannedSum)}` : ''}</span></summary>
    <p class="pl-hint">Erscheint am Buchungstag in der Liste. Hier zum Ändern oder Löschen.</p>
    <ul class="txlist">${planned.map(t => txItem(t)).join('')}</ul>
  </details>` : ''}
  <section class="card">
    <div class="card-head"><h2>${list.length} ${list.length === 1 ? 'Buchung' : 'Buchungen'}</h2><span class="sub">Ausgaben CHF ${money(sumE)}${sumI ? ` · Einnahmen CHF ${money(sumI)}` : ''}</span></div>
    ${html || `<div class="empty">Keine Buchungen gefunden.</div>`}
    ${list.length > f.limit ? `<div class="empty"><button class="btn" data-action="more">Weitere ${Math.min(150, list.length - f.limit)} anzeigen</button></div>` : ''}
  </section>`;
}

function listTabs(active) {
  const n = data.recurring.filter(r => r.active && !ruleEnded(r)).length;
  return `<div class="seg-pills view-tabs" role="tablist" aria-label="Ansicht">
    <button class="pill ${active === 'buchungen' ? 'active' : ''}" role="tab" aria-selected="${active === 'buchungen'}" data-nav="buchungen">Buchungen</button>
    <button class="pill ${active === 'dauer' ? 'active' : ''}" role="tab" aria-selected="${active === 'dauer'}" data-nav="dauer">🔁 Daueraufträge${n ? ` <span class="count">${n}</span>` : ''}</button>
  </div>`;
}
function ruleItem(r) {
  const next = ruleNext(r), ended = ruleEnded(r);
  const booked = S.tx.filter(t => t.rule === r.id).length;
  const state = !r.active ? '<span class="tag">pausiert</span>' : ended ? '<span class="tag">beendet</span>' : next ? `nächste ${relDate(next)}` : '';
  return `<li><button class="txitem ${!r.active || ended ? 'muted-item' : ''}" data-action="edit-rule" data-id="${esc(r.id)}">
    <span class="txicon" style="--cc:${r.type === 'income' ? 'var(--up)' : catColor(r.cat)}" aria-hidden="true">${iconFor(r.cat, r.sub)}</span>
    <span class="txmain"><b>${esc(r.desc || r.sub)}</b><small>${(l => l[0].toUpperCase() + l.slice(1))(ruleLabel(r))}${r.end ? ' bis ' + relDate(r.end) : ''}</small><small>${state}${booked ? ` · ${booked}× gebucht` : ''}</small></span>
    <span class="txamt ${r.type === 'income' ? 'in' : ''}">${money(r.amount)}</span>
  </button></li>`;
}
const nAuftr = n => `${n} Auftr${n === 1 ? 'ag' : 'ägen'}`;
function viewRules() {
  const rs = [...data.recurring].sort((a, b) => (+b.active - +a.active) || (ruleNext(a) || '9').localeCompare(ruleNext(b) || '9'));
  const live = rs.filter(r => r.active && !ruleEnded(r));
  const fixExp = live.filter(r => r.type === 'expense').reduce((s, r) => s + perMonth(r), 0);
  const fixInc = live.filter(r => r.type === 'income').reduce((s, r) => s + perMonth(r), 0);
  const group = (title, list) => list.length ? `<div class="day-head"><span>${title}</span><span>${list.length}</span></div><ul class="txlist">${list.map(ruleItem).join('')}</ul>` : '';
  return `
  <section class="page-head"><h1>Daueraufträge</h1><button class="btn primary big" data-action="add-rule">${ICON.plus} Neuer Dauerauftrag</button></section>
  ${listTabs('dauer')}
  <div class="kpis rule-kpis">
    <div class="kpi dark"><span>Fixe Ausgaben / Monat</span><b>CHF ${money0(fixExp)}</b><small>aus ${nAuftr(live.filter(r => r.type === 'expense').length)}</small></div>
    <div class="kpi"><span>Fixe Einnahmen / Monat</span><b>CHF ${money0(fixInc)}</b><small>aus ${nAuftr(live.filter(r => r.type === 'income').length)}</small></div>
    <div class="kpi"><span>Nächste Buchung</span><b>${live.length ? relDate(live.map(ruleNext).filter(Boolean).sort()[0] || todayStr()) : '–'}</b><small>wird automatisch erfasst</small></div>
  </div>
  <section class="card">
    <div class="card-head"><h2>Aufträge</h2><span class="sub">automatisch gebucht</span></div>
    ${rs.length ? group('Ausgaben', rs.filter(r => r.type === 'expense')) + group('Einnahmen', rs.filter(r => r.type === 'income'))
      : `<div class="empty">Noch keine Daueraufträge.<br><small>Zum Beispiel Handy-Abo, Miete, Abos oder Lohn – einmal erfassen, danach bucht Cashflow jeden Termin automatisch.</small><br><button class="btn primary" data-action="add-rule">${ICON.plus} Dauerauftrag erfassen</button></div>`}
  </section>`;
}

/* ================= Charts (SVG, ohne Bibliothek) ================= */
function drawCharts() {
  $$('.chart[data-chart]').forEach(el => {
    const type = el.dataset.chart;
    const w = el.clientWidth || 300, h = el.clientHeight || 200;
    const id = 'c' + (++chartSeq);
    el.dataset.tip = id;
    if (type === 'line') el.innerHTML = lineChart(el, w, h, id);
    else if (type === 'days') el.innerHTML = daysChart(el, w, h, id);
    else if (type === 'stack') el.innerHTML = stackChart(el, w, h, id);
    else if (type === 'io') el.innerHTML = ioChart(el, w, h, id);
    else if (type === 'trend') el.innerHTML = trendChart(el, w, h, id);
  });
}

function smoothPath(pts) {
  const n = pts.length;
  if (n < 2) return n ? `M${pts[0][0]},${pts[0][1]}` : '';
  const dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
  }
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h3 = dx[i] / 3;
    d += ` C${(pts[i][0] + h3).toFixed(1)},${(pts[i][1] + h3 * t[i]).toFixed(1)} ${(pts[i + 1][0] - h3).toFixed(1)},${(pts[i + 1][1] - h3 * t[i + 1]).toFixed(1)} ${pts[i + 1][0].toFixed(1)},${pts[i + 1][1].toFixed(1)}`;
  }
  return d;
}

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
function yAxis(max, x0, x1, yOf) {
  const lead = max / Math.pow(10, Math.floor(Math.log10(max)));
  const ticks = lead === 5 || lead === 2.5 ? 5 : 4; // runde Schritte (z. B. 1k statt 1.3k)
  let s = '';
  for (let i = 0; i <= ticks; i++) {
    const v = max / ticks * i, y = yOf(v);
    s += `<line class="grid-l" x1="${x0}" x2="${x1}" y1="${y}" y2="${y}"/><text class="axis-t" x="${x0 - 6}" y="${y + 4}" text-anchor="end">${short(v)}</text>`;
  }
  return s;
}
const tipRow = (lbl, v, col) => `<div class="tr"><span>${col ? `<i class="dot" style="background:${col}"></i>` : ''}${esc(lbl)}</span><span>${v}</span></div>`;

// Einnahmen / Sparbetrag – 12 Monate, Kurve im rechten Teil der Karte (wie Vorlage)
function lineChart(el, w, h, id) {
  const key = el.dataset.key, mk = el.dataset.mk, onPurple = el.dataset.on === 'purple';
  const months = Array.from({ length: 12 }, (_, i) => addMonths(mk, i - 11));
  const vals = months.map(k => key === 'inc' ? M(k).inc : M(k).inc - M(k).exp);
  // Kurve rechts neben der grossen Zahl (wie Vorlage) – Breite der Zahl messen
  const fig = el.parentElement.querySelector('.line-figure');
  const compact = fig && getComputedStyle(fig).position === 'static';
  const figW = fig?.offsetWidth || w * 0.4;
  const x0 = compact ? 4 : Math.min(w * 0.6, Math.max(w * 0.38, figW + 24)), x1 = compact ? w - 4 : w + 2, top = compact ? 30 : 46, bot = h - (compact ? 22 : 18);
  let lo = Math.min(...vals, 0), hi = Math.max(...vals, 1);
  const pad = (hi - lo) * 0.08; hi += pad; if (lo < 0) lo -= pad;
  const X = i => x0 + (x1 - x0) * i / 11, Y = v => bot - (v - lo) / (hi - lo) * (bot - top);
  const pts = vals.map((v, i) => [X(i), Y(v)]);
  const stroke = onPurple ? '#fff' : 'var(--accent)';
  const fade = onPurple ? 'rgba(255,255,255,.35)' : 'var(--line)';
  const sel = 11;
  tipFns[id] = i => `<b>${monthLabel(months[i])}</b>${tipRow(key === 'inc' ? 'Einnahmen' : 'Sparbetrag', 'CHF ' + money(vals[i]))}${key === 'save' && M(months[i]).inc ? tipRow('Sparquote', pct(vals[i] / M(months[i]).inc)) : ''}`;
  const zero = lo < 0 ? `<line x1="${x0}" x2="${x1}" y1="${Y(0)}" y2="${Y(0)}" stroke="${fade}" stroke-dasharray="2 4"/>` : '';
  const hits = months.map((_, i) => `<rect class="hit" data-i="${i}" data-x="${X(i)}" x="${X(i) - (x1 - x0) / 22}" y="0" width="${(x1 - x0) / 11}" height="${h}"/>`).join('');
  const flagX = Math.min(w - 40, X(sel));
  const edge = onPurple ? 'rgba(255,255,255,.75)' : 'var(--ink-3)';
  const ends = compact ? `<text x="${x0}" y="${h - 4}" style="fill:${edge};font-size:11.5px">${monthShort(months[0])}</text><text x="${x1}" y="${h - 4}" text-anchor="end" style="fill:${edge};font-size:11.5px">${monthShort(months[11])}</text>` : '';
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${key === 'inc' ? 'Einnahmen' : 'Sparbetrag'} der letzten 12 Monate">
    <line x1="${X(sel)}" x2="${X(sel)}" y1="${top - 6}" y2="${h}" stroke="${fade}" stroke-dasharray="3 4"/>
    ${zero}
    <path d="${smoothPath(pts)}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
    <line class="cross" x1="0" x2="0" y1="${top - 6}" y2="${h}" style="stroke:${onPurple ? '#fff' : 'var(--ink-3)'}"/>
    <circle cx="${pts[sel][0]}" cy="${pts[sel][1]}" r="5" fill="${stroke}" stroke="${onPurple ? 'var(--accent)' : 'var(--card)'}" stroke-width="2"/>
    ${ends}${hits}
  </svg>${compact ? '' : `<span class="flag" style="left:${flagX}px;top:${Math.max(32, pts[sel][1] - 14)}px">${monthShort(months[sel])}</span>`}`;
}

function barSet(vals, labels, { w, h, id, color, tip, selIdx = -1, labelEvery = 1, onClick }) {
  const left = 40, right = 6, top = 10, bot = h - 24;
  const max = niceMax(Math.max(...vals, 1));
  const n = vals.length, slot = (w - left - right) / n, bw = Math.max(2, Math.min(34, slot - 2));
  const Y = v => bot - v / max * (bot - top);
  let bars = '', lab = '', hits = '';
  vals.forEach((v, i) => {
    const x = left + slot * i + (slot - bw) / 2, y = Y(v), hh = bot - y;
    if (v > 0) {
      const r = Math.min(4, bw / 2, hh);
      bars += `<path class="col" data-col="${i}" d="M${x},${bot} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${bot} Z" style="fill:${color};${selIdx >= 0 && i !== selIdx ? 'opacity:.55' : ''}"/>`;
    }
    if (i % labelEvery === 0) lab += `<text class="axis-t" x="${left + slot * i + slot / 2}" y="${h - 6}" text-anchor="middle">${esc(labels[i])}</text>`;
    hits += `<rect class="hit" data-i="${i}" ${onClick ? `data-click="${esc(onClick(i))}"` : ''} x="${left + slot * i}" y="0" width="${slot}" height="${h}"/>`;
  });
  tipFns[id] = tip;
  return `<svg viewBox="0 0 ${w} ${h}">${yAxis(max, left, w - right, Y)}<line x1="${left}" x2="${w - right}" y1="${bot}" y2="${bot}" stroke="var(--ink-3)" stroke-width="1"/>${bars}${lab}${hits}</svg>`;
}

function daysChart(el, w, h, id) {
  const mk = el.dataset.mk, m = M(mk), n = daysIn(mk);
  const days = Array.from({ length: n }, (_, i) => `${mk}-${String(i + 1).padStart(2, '0')}`);
  const vals = days.map(d => m.days[d] || 0);
  return barSet(vals, days.map(d => +d.slice(8)), {
    w, h, id, color: 'var(--accent)', labelEvery: w < 500 ? 5 : 2,
    tip: i => `<b>${fmtDate(days[i])}</b>${tipRow('Ausgaben', 'CHF ' + money(vals[i]))}${S.tx.filter(t => t.date === days[i] && !t.agg && t.type !== 'income').slice(0, 5).map(t => tipRow(t.desc || t.note || t.sub, money(t.amount), catColor(t.cat))).join('')}`,
    onClick: i => 'day:' + days[i],
  });
}

function trendChart(el, w, h, id) {
  const months = []; let k = firstMonth(); const end = curMonth();
  while (k <= end) { months.push(k); k = addMonths(k, 1); }
  const c = S.trendCat, vals = months.map(mk => M(mk).cats[c] || 0);
  const avg = vals.reduce((a, v) => a + v, 0) / (vals.filter((_, i) => IDX[months[i]]).length || 1);
  const svg = barSet(vals, months.map(mk => mkM(mk) === 1 ? String(mkY(mk)) : ''), {
    w, h, id, color: catColor(c), labelEvery: 1,
    tip: i => `<b>${monthLabel(months[i])}</b>${tipRow(c, 'CHF ' + money(vals[i]), catColor(c))}${tipRow('Ø alle Monate', 'CHF ' + money0(avg))}`,
    onClick: i => 'month:' + months[i],
  });
  // Ø-Linie ergänzen
  const max = niceMax(Math.max(...vals, 1)), bot = h - 24, top = 10, y = bot - avg / max * (bot - top);
  return svg.replace('</svg>', `<line x1="40" x2="${w - 6}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-dasharray="4 4" stroke-width="1"/><text class="axis-t" x="46" y="${y - 6}" style="fill:var(--ink);font-weight:600;paint-order:stroke;stroke:var(--card);stroke-width:4px">Ø ${money0(avg)}</text></svg>`);
}

function stackChart(el, w, h, id) {
  const y = +el.dataset.y, st = yearStats(y);
  const left = 44, right = 6, top = 10, bot = h - 26;
  const totals = st.months.map(k => M(k).exp);
  const max = niceMax(Math.max(...totals, 1));
  const slot = (w - left - right) / 12, bw = Math.min(48, slot * 0.62);
  const Y = v => bot - v / max * (bot - top);
  let segs = '', lab = '', hits = '';
  st.months.forEach((k, i) => {
    const m = M(k), x = left + slot * i + (slot - bw) / 2;
    let acc = 0;
    const parts = CATS.map(c => [c.id, m.cats[c.id] || 0]).filter(p => p[1] > 0);
    parts.forEach(([cid, v], j) => {
      const y0 = Y(acc), y1 = Y(acc + v); acc += v;
      const isTop = j === parts.length - 1, hh = Math.max(0, y0 - y1 - (isTop ? 0 : 2));
      if (hh <= 0) return;
      const r = isTop ? Math.min(4, hh, bw / 2) : 0, yy = y1;
      segs += isTop
        ? `<path d="M${x},${yy + hh} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${yy + hh} Z" style="fill:${catColor(cid)}"/>`
        : `<rect x="${x}" y="${yy}" width="${bw}" height="${hh}" style="fill:${catColor(cid)}"/>`;
    });
    if (m.exp) lab += `<text class="axis-t" x="${x + bw / 2}" y="${Y(m.exp) - 6}" text-anchor="middle" style="fill:var(--ink-2)">${short(m.exp)}</text>`;
    lab += `<text class="axis-t" x="${x + bw / 2}" y="${h - 8}" text-anchor="middle">${MS[i]}</text>`;
    hits += `<rect class="hit" data-i="${i}" data-click="month:${k}" x="${left + slot * i}" y="0" width="${slot}" height="${h}"/>`;
  });
  tipFns[id] = i => {
    const k = st.months[i], m = M(k);
    const parts = CATS.map(c => [c.id, m.cats[c.id] || 0]).filter(p => p[1] > 0).sort((a, b) => b[1] - a[1]);
    return `<b>${monthLabel(k)}</b>${parts.map(([c, v]) => tipRow(c, money0(v), catColor(c))).join('')}${tipRow('Total', 'CHF ' + money(m.exp))}`;
  };
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gestapelte Monatsausgaben ${y} nach Rubrik">${yAxis(max, left, w - right, Y)}${segs}${lab}${hits}</svg>`;
}

function ioChart(el, w, h, id) {
  const y = +el.dataset.y, st = yearStats(y);
  const lim = y === mkY(curMonth()) ? mkM(curMonth()) : 12;
  const ms = st.months.slice(0, lim);
  const inc = ms.map(k => M(k).inc), exp = ms.map(k => M(k).exp);
  const left = 44, right = 10, top = 12, bot = h - 26;
  const max = niceMax(Math.max(...inc, ...exp, 1));
  const X = i => left + (w - left - right) * (ms.length < 2 ? 0.5 : i / (ms.length - 1)), Y = v => bot - v / max * (bot - top);
  const line = (vals, col) => `<path d="${smoothPath(vals.map((v, i) => [X(i), Y(v)]))}" fill="none" style="stroke:${col}" stroke-width="2" stroke-linecap="round"/>` +
    vals.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3" style="fill:${col}" stroke="var(--card)" stroke-width="1.5"/>`).join('');
  let lab = '';
  ms.forEach((k, i) => { if (ms.length <= 6 || i % 2 === 0) lab += `<text class="axis-t" x="${X(i)}" y="${h - 8}" text-anchor="middle">${MS[i]}</text>`; });
  const slot = (w - left - right) / Math.max(1, ms.length - 1);
  const hits = ms.map((k, i) => `<rect class="hit" data-i="${i}" data-x="${X(i)}" data-click="month:${k}" x="${X(i) - slot / 2}" y="0" width="${slot}" height="${h}"/>`).join('');
  tipFns[id] = i => `<b>${monthLabel(ms[i])}</b>${tipRow('Einnahmen', money0(inc[i]), 'var(--c1)')}${tipRow('Ausgaben', money0(exp[i]), 'var(--c2)')}${tipRow('Sparbetrag', money0(inc[i] - exp[i]))}`;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Einnahmen und Ausgaben ${y}">${yAxis(max, left, w - right, Y)}
    <line class="cross" x1="0" x2="0" y1="${top}" y2="${bot}"/>${line(inc, 'var(--c1)')}${line(exp, 'var(--c2)')}${lab}${hits}</svg>`;
}

/* Tooltip-Steuerung (Maus + Touch) */
const tipEl = () => $('#tip');
function showTip(e, html) {
  const t = tipEl(); t.innerHTML = html; t.hidden = false;
  const r = t.getBoundingClientRect(), pad = 14;
  let x = e.clientX + pad, y = e.clientY - r.height - pad;
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - pad;
  if (x < 8) x = 8;
  if (y < 8) y = e.clientY + pad;
  t.style.left = x + 'px'; t.style.top = y + 'px';
}
function hideTip() { tipEl().hidden = true; $$('.chart.hovering').forEach(c => c.classList.remove('hovering')); }
function onChartPointer(e) {
  const hit = e.target.closest?.('.hit');
  const chart = hit?.closest('.chart');
  if (!hit || !chart) { hideTip(); return; }
  const fn = tipFns[chart.dataset.tip]; if (!fn) return;
  const i = +hit.dataset.i;
  const cross = chart.querySelector('.cross');
  if (cross && hit.dataset.x) { cross.setAttribute('x1', hit.dataset.x); cross.setAttribute('x2', hit.dataset.x); chart.classList.add('hovering'); }
  showTip(e, fn(i));
}

/* ================= Erfassen / Bearbeiten ================= */
const ED = { id: null, type: 'expense', cat: null, sub: null, picker: false, rule: null };
const nowTime = () => new Date().toTimeString().slice(0, 5);

function openEntry(t = null, type = 'expense', opts = {}) {
  if (!data) return;
  const dlg = $('#entryDlg');
  ED.rule = opts.rule || null;
  $('#repeat').value = ED.rule ? ED.rule.every : (opts.repeat || '');
  $('#repeatEnd').value = ED.rule?.end || '';
  ED.spanMode = 'total'; $('#spanOn').checked = false; $('#spanEnd').value = '';
  ED.id = t?.id || null;
  ED.type = t?.type || type;
  ED.cat = t?.cat || (ED.type === 'income' ? INCOME.id : null);
  ED.sub = t?.sub || null;
  ED.orig = t || null;
  ED.picker = false;
  const date = ED.rule?.start || t?.date || opts.date || (S.month === curMonth() ? todayStr() : `${S.month}-01`);
  $('#date').value = date;
  $('#time').value = t ? (t.time || '') : (date === todayStr() ? nowTime() : '');
  $('#amt').value = t ? String(t.amount.toFixed(2)) : '';
  $('#desc').value = t?.desc || '';
  $('#note').value = t?.note || '';
  $('#delBtn').hidden = !t && !ED.rule;
  $('#amtErr').hidden = true; $('#subErr').hidden = true;
  // Vorschläge für die Beschreibung: zuletzt verwendete Texte
  $('#descList').innerHTML = [...new Set(S.tx.filter(x => x.desc).sort(sortTx).map(x => x.desc))].slice(0, 40).map(d => `<option value="${esc(d)}">`).join('');
  renderEntry();
  dlg.showModal();
  dlg.scrollTop = 0;
  if (!t) $('#amt').focus(); // synchron, damit iOS die Tastatur öffnet
  else $('#entryDlg [data-close]').focus();
}
function renderEntry() {
  const inc = ED.type === 'income';
  const rep = $('#repeat').value;
  $('#entryTitle').textContent = ED.rule ? 'Auftrag bearbeiten' : ED.id ? 'Buchung bearbeiten' : rep ? 'Neuer Dauerauftrag' : inc ? 'Einnahmen' : 'Ausgaben';
  // Wiederholung: bei neuen Buchungen und Aufträgen, nicht beim Bearbeiten einer einzelnen Buchung
  const span = $('#spanOn').checked && !ED.orig && !ED.rule && !rep;
  $('#repeatField').hidden = !!ED.orig || span;
  $('#spanField').hidden = !!ED.orig || !!ED.rule || !!rep;
  $('#spanBox').hidden = !span;
  $$('#spanField .span-mode button').forEach(b => b.setAttribute('aria-selected', b.dataset.mode === ED.spanMode));
  $('#repeat option[value=""]').hidden = !!ED.rule;
  $('#repeatEndWrap').hidden = !rep;
  $('#time').hidden = !!rep || span;
  $('#dateLabel').textContent = rep ? 'Erste Fälligkeit' : span ? 'Von (Anreise)' : 'Datum';
  $('#pauseBtn').hidden = !ED.rule;
  if (ED.rule) $('#pauseBtn').textContent = ED.rule.active ? 'Pausieren' : 'Fortsetzen';
  $('#delBtn').textContent = ED.rule ? 'Auftrag löschen' : 'Löschen';
  const parent = ED.orig?.rule && data.recurring.find(r => r.id === ED.orig.rule);
  $('#ruleLink').hidden = !parent;
  const grp = ED.orig?.grp ? S.tx.filter(x => x.grp === ED.orig.grp).sort((a, b) => a.date.localeCompare(b.date)) : [];
  if (!parent && grp.length > 1) {
    const i = grp.findIndex(x => x.id === ED.orig.id) + 1;
    $('#ruleLink').hidden = false;
    $('#ruleLink').innerHTML = `🛏️ Nacht ${i} von ${grp.length} (${relDate(grp[0].date)} – ${relDate(grp[grp.length - 1].date)}). Änderungen hier gelten nur für diese Nacht. <button type="button" class="linkbtn" data-del-grp="${esc(ED.orig.grp)}">Alle ${grp.length} Nächte löschen</button>`;
  }
  if (parent) $('#ruleLink').innerHTML = `🔁 Gehört zum Dauerauftrag «${esc(parent.desc || parent.sub)}» (${ruleLabel(parent)}). Änderungen hier gelten nur für diese eine Buchung. <button type="button" class="linkbtn" data-open-rule="${esc(parent.id)}">Auftrag bearbeiten</button>`;
  updateRepeatHint();
  updateSpanHint();
  $$('#entryDlg .type-tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.type === ED.type));
  // Kategorie-Feld (wie ein Auswahlfeld)
  const v = $('#catValue');
  v.classList.toggle('placeholder', !ED.sub);
  v.textContent = ED.sub ? (inc ? `${iconFor(INCOME.id, ED.sub)} ${ED.sub}` : `${iconFor(ED.cat, ED.sub)} ${ED.cat} › ${ED.sub}`)
    : ED.cat && !inc ? `${catOf(ED.cat).icon} ${ED.cat} › Unterkategorie wählen` : 'Kategorie wählen';
  $('#catToggle').setAttribute('aria-expanded', ED.picker);
  $('#catPicker').hidden = !ED.picker;
  // Häufig verwendet (letzte 120 Tage)
  const since = new Date(Date.now() - 120 * 864e5).toLocaleDateString('sv-SE');
  const cnt = {};
  S.tx.forEach(t => { if (!t.agg && t.type === ED.type && t.date >= since) cnt[t.cat + '|' + t.sub] = (cnt[t.cat + '|' + t.sub] || 0) + 1; });
  const quick = Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(e => e[0]).slice(0, 6);
  const defaults = inc ? INCOME.subs.slice(0, 4).map(s => INCOME.id + '|' + s) : DEFAULT_QUICK;
  for (const d of defaults) if (quick.length < 6 && !quick.includes(d)) quick.push(d);
  $('#quickChips').hidden = ED.picker;
  $('#quickChips').innerHTML = quick.map(k => {
    const [c, s] = k.split('|');
    return `<button type="button" class="chip-btn" data-quick="${esc(k)}" aria-pressed="${ED.cat === c && ED.sub === s}"><span aria-hidden="true">${iconFor(c, s)}</span>${esc(s)}</button>`;
  }).join('');
  $('#catGrid').hidden = inc;
  $('#catGrid').innerHTML = CATS.map(c => `<button type="button" class="cat-btn" data-cat="${esc(c.id)}" aria-pressed="${ED.cat === c.id}"><span class="em" aria-hidden="true">${c.icon}</span>${esc(c.id)}</button>`).join('');
  const subs = ED.cat ? subsFor(ED.cat) : [];
  $('#subChips').innerHTML = ED.cat
    ? subs.map(s => `<button type="button" class="chip-btn" data-sub="${esc(s)}" aria-pressed="${ED.sub === s}"><span aria-hidden="true">${iconFor(ED.cat, s)}</span>${esc(s)}</button>`).join('') + `<button type="button" class="chip-btn" data-newsub>${ICON.plus.replace('<svg', '<svg width="14" height="14" style="fill:none;stroke:currentColor;stroke-width:2"')} Eigene</button>`
    : '<span class="faint" style="font-size:14px;margin-left:4px">Zuerst eine Rubrik wählen.</span>';
}
function openRule(r) {
  openEntry(null, r.type, { rule: r });
  ED.cat = r.cat; ED.sub = r.sub;
  $('#amt').value = r.amount.toFixed(2); $('#desc').value = r.desc || ''; $('#note').value = r.note || '';
  $('#entryDlg [data-close]').focus();
  renderEntry();
}
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const nightsBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
// Betrag auf N Nächte verteilen (auf Rappen genau, Rest auf die letzte Nacht)
function splitNights(amount, nights, mode) {
  if (mode === 'per') return Array(nights).fill(r2(amount));
  const per = Math.floor(amount / nights * 100) / 100;
  const out = Array(nights).fill(per); out[nights - 1] = r2(amount - per * (nights - 1));
  return out;
}
function updateSpanHint() {
  const h = $('#spanHint'); if ($('#spanBox').hidden) return;
  const from = $('#date').value, to = $('#spanEnd').value, n = from && to ? nightsBetween(from, to) : 0, amt = parseAmount($('#amt').value);
  if (!to) { h.textContent = 'Abreise wählen – pro Nacht wird eine eigene Buchung angelegt.'; return; }
  if (n < 1) { h.textContent = 'Die Abreise muss nach der Anreise liegen.'; return; }
  const parts = amt > 0 ? splitNights(amt, n, ED.spanMode) : null;
  const total = parts ? parts.reduce((s, v) => s + v, 0) : 0;
  h.textContent = `${n} ${n > 1 ? 'Nächte' : 'Nacht'}: ${relDate(from)} bis ${relDate(addDays(to, -1))}` + (parts ? ` · je CHF ${money(parts[0])}${parts[n - 1] !== parts[0] ? ` (letzte ${money(parts[n - 1])})` : ''} · total CHF ${money(total)}` : '') + '.';
}
function updateRepeatHint() {
  const every = $('#repeat').value, h = $('#repeatHint');
  if (!every) { h.textContent = ''; h.hidden = true; return; }
  const r = { every, start: $('#date').value || todayStr(), end: $('#repeatEnd').value || '', from: ED.rule?.from };
  const due = ED.rule ? occurrences({ ...ED.rule, ...r }, todayStr()).filter(d => !S.tx.some(t => t.id === recId(ED.rule, d)) && !data.geloescht.includes(recId(ED.rule, d))).length : occurrences(r, todayStr()).length;
  h.hidden = false;
  h.textContent = `Wird ${ruleLabel(r)} automatisch gebucht${r.end ? ' bis ' + relDate(r.end) : ''}.` + (due ? ` ${due} fällige Buchung${due > 1 ? 'en werden' : ' wird'} beim Speichern sofort erfasst.` : '');
}
function parseAmount(s) {
  const clean = String(s).replace(/[’'\s]/g, '').replace(/,/g, '.');
  if (!clean) return NaN;
  if (!/^[0-9.+]+$/.test(clean)) return NaN;
  const parts = clean.split('+').filter(Boolean).map(Number);
  if (parts.some(isNaN)) return NaN;
  return r2(parts.reduce((a, v) => a + v, 0));
}
function saveEntry(e) {
  e.preventDefault();
  const amount = parseAmount($('#amt').value);
  const okAmt = amount > 0, okSub = !!(ED.cat && ED.sub);
  $('#amtErr').hidden = okAmt; $('#subErr').hidden = okSub;
  if (!okAmt) { $('#amt').focus(); return; }
  if (!okSub) { ED.picker = true; renderEntry(); $('#subErr').hidden = false; $('#catToggle').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
  const date = $('#date').value || todayStr();
  const every = $('#repeat').value;
  if ($('#spanOn').checked && !ED.orig && !ED.rule && !every) {   // auf mehrere Nächte verteilen
    const to = $('#spanEnd').value, n = to ? nightsBetween(date, to) : 0;
    if (n < 1) { updateSpanHint(); $('#spanEnd').focus(); return; }
    const parts = splitNights(amount, n, ED.spanMode), grp = uid(), desc = $('#desc').value.trim() || ED.sub, note = $('#note').value.trim();
    const created = parts.map((v, i) => normTx({ id: uid(), date: addDays(date, i), type: ED.type, cat: ED.cat, sub: ED.sub, amount: v, desc: `${desc} · Nacht ${i + 1}/${n}`.slice(0, 60), note, agg: false, grp, ts: Date.now() + i, geaendert: stamp() }));
    data.transactions.push(...created); S.tx = data.transactions;
    $('#entryDlg').close();
    if (S.view === 'home' && date <= todayStr()) { S.month = date.slice(0, 7); S.day = date; }
    render(); save();
    const total = parts.reduce((s, v) => s + v, 0);
    toast(`${n} Nächte erfasst: je CHF ${money(parts[0])} · total CHF ${money(total)}`, () => removeTx(created.map(t => t.id)));
    return;
  }
  if (every && !ED.orig) {   // Dauerauftrag anlegen oder ändern
    const end = $('#repeatEnd').value;
    if (end && end < date) { $('#repeatHint').hidden = false; $('#repeatHint').textContent = 'Das Ende liegt vor der ersten Fälligkeit.'; return; }
    const r = normRule({ ...(ED.rule || {}), id: ED.rule?.id || uid(), type: ED.type, cat: ED.cat, sub: ED.sub, amount, desc: $('#desc').value.trim(), note: $('#note').value.trim(), every, start: date, end, active: ED.rule ? ED.rule.active : true });
    upsertRule(r);
    $('#entryDlg').close();
    const n = applyRecurring();
    render(); save();
    const next = ruleNext(r);
    toast(`Dauerauftrag ${ED.rule ? 'gespeichert' : 'angelegt'}${n ? ` · ${n} Buchung${n > 1 ? 'en' : ''} erfasst` : next ? ` · nächste ${relDate(next)}` : ''}`);
    return;
  }
  const o = ED.orig || {};
  const base = { ...o };
  ['desc', 'time'].forEach(k => { base[k] = undefined; });
  const t = normTx({ ...base, id: ED.id || uid(), date, time: $('#time').value, type: ED.type, cat: ED.cat, sub: ED.sub, amount, desc: $('#desc').value.trim(), note: $('#note').value.trim(), ts: o.ts || Date.now(), agg: ED.orig ? !!o.agg : false });
  $('#entryDlg').close();
  const future = date > todayStr();
  if (!ED.orig && S.view === 'home' && !future) { S.month = date.slice(0, 7); S.day = date; }
  upsertTx(t);
  toast(future ? `Geplant für ${relDate(date)}: CHF ${money(amount)} · zählt schon zur Monatssumme, in der Liste ab dem Buchungstag` : `${ED.orig ? 'Gespeichert' : 'Erfasst'}: CHF ${money(amount)} · ${t.desc || t.sub}`, ED.orig ? null : () => removeTx([t.id]));
}
function deleteEntry() {
  if (ED.rule) {
    if (!confirm(`Dauerauftrag «${ED.rule.desc || ED.rule.sub}» löschen?\n\nEs wird nichts mehr automatisch gebucht. Bereits erfasste Buchungen bleiben erhalten.`)) return;
    $('#entryDlg').close(); removeRule(ED.rule.id); toast('Dauerauftrag gelöscht'); return;
  }
  const t = ED.orig; if (!t) return;
  $('#entryDlg').close();
  removeTx([t.id]);
  // Gelöschte IDs bleiben gelöscht (auch auf anderen Geräten) – Wiederherstellen mit neuer ID
  toast('Buchung gelöscht', () => upsertTx({ ...t, id: uid() }));
}

/* ================= Einstellungen ================= */
function openSettings() {
  if (!data) { openCloudDlg(); return; }
  const b = budgets(), def = defaultBudgets();
  const custom = !!S.settings.budgets;
  $('#settingsBody').innerHTML = `
    <div class="set-sec"><h3>Profil</h3>
      <label class="field"><span>Vorname (für die Begrüssung)</span><input id="setName" value="${esc(S.settings.name)}" autocomplete="given-name"></label>
    </div>
    <div class="set-sec" id="setData">${dataSection()}</div>
    <div class="set-sec"><h3>Monatsbudget pro Rubrik</h3>
      <p>${custom ? 'Eigene Werte.' : 'Automatisch: Ø der letzten 12 Monate, auf 10 aufgerundet.'} Total: <b id="budTotal">CHF ${money0(Object.values(b).reduce((a, v) => a + (+v || 0), 0))}</b></p>
      <div class="budget-grid">${CATS.map(c => `<label><span><i class="dot" style="background:${catColor(c.id)}"></i>${esc(c.id)}</span><input inputmode="decimal" data-bud="${esc(c.id)}" value="${b[c.id] ?? 0}" placeholder="${def[c.id]}"></label>`).join('')}</div>
      <div class="btn-row" style="margin-top:12px"><button class="btn small primary" data-set="save-budgets">Budgets speichern</button><button class="btn small" data-set="auto-budgets">Automatisch (Ø 12 Monate)</button></div>
    </div>
    <div class="set-sec"><h3>Gefahrenzone</h3>
      <p>Entfernt die Excel-Monatssummen auf allen verbundenen Geräten (wie eine Löschung).</p>
      <div class="btn-row"><button class="btn small ghost danger" data-set="wipe-agg">Excel-Monatssummen entfernen</button></div>
    </div>
    <p class="faint" style="font-size:13px;margin:0">Cashflow ${APP_VERSION} · ${MODE === 'dir' ? 'Ordner-Modus (PC)' : 'Geräte-Modus'} · offline-fähig</p>`;
  $('#settingsDlg').showModal();
}

function onSettingsAction(act) {
  if (act === 'cloud') openCloudDlg();
  else if (act === 'dir') { $('#settingsDlg').close(); connectDir(); }
  else if (act === 'backup') backup();
  else if (act === 'sync') { cloudSync().then(() => { if ($('#settingsDlg').open) $('#setData').innerHTML = dataSection(); toast(cloudState.error ? 'Abgleich fehlgeschlagen' : 'Abgeglichen'); }); }
  else if (act === 'share') shareFile();
  else if (act === 'load') $('#fileInput').click();
  else if (act === 'csv') exportCSV(S.tx, `cashflow-alle-${todayStr()}.csv`);
  else if (act === 'save-budgets') {
    const nb = {};
    $$('[data-bud]').forEach(i => { const v = parseAmount(i.value); nb[i.dataset.bud] = isNaN(v) ? 0 : v; });
    S.settings.budgets = nb; touchSettings(); openSettings(); toast('Budgets gespeichert');
  } else if (act === 'auto-budgets') {
    S.settings.budgets = null; touchSettings(); openSettings(); toast('Budgets automatisch berechnet');
  } else if (act === 'wipe-agg') {
    const ids = S.tx.filter(t => t.agg).map(t => t.id);
    if (!ids.length || !confirm(`${ids.length} Excel-Monatssummen entfernen? Einzeln erfasste Buchungen bleiben erhalten. Vorher ein Backup herunterladen.`)) return;
    removeTx(ids); openSettings(); toast(`${ids.length} Monatssummen entfernt`);
  }
}

/* ================= CSV-Export ================= */
function exportCSV(list, name) {
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [['Datum', 'Uhrzeit', 'Art', 'Rubrik', 'Unterkategorie', 'Beschreibung', 'Betrag', 'Notiz', 'Monatssumme'].join(';')];
  [...list].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')).forEach(t => rows.push([t.date, t.time || '', t.type === 'income' ? 'Einnahme' : 'Ausgabe', q(t.cat), q(t.sub), q(t.desc), t.amount.toFixed(2), q(t.note), t.agg ? 'ja' : ''].join(';')));
  downloadFile(new File(['﻿' + rows.join('\r\n')], name, { type: 'text/csv;charset=utf-8' }));
}

/* ================= Toast ================= */
let toastTimer;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Rückgängig</button>' : ''}`;
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 3000);
}

/* ================= Events ================= */
function bindEvents() {
  document.addEventListener('click', e => {
    const nav = e.target.closest('[data-nav]');
    if (nav) { if (data) setView(nav.dataset.nav); return; }
    if (e.target.closest('[data-start]')) { start.fn?.(); return; }
    if (e.target.closest('[data-banner]')) { bannerFn?.(); return; }
    const hit = e.target.closest('.hit[data-click]');
    if (hit) {
      const [kind, val] = hit.dataset.click.split(/:(.*)/);
      hideTip();
      if (kind === 'month') setView('home', { month: val, open: new Set() });
      if (kind === 'day') setView('buchungen', { list: { ...S.list, month: val.slice(0, 7), q: '', cat: '', type: '', limit: 150 } });
      return;
    }
    const a = e.target.closest('[data-action]');
    if (a) {
      const act = a.dataset.action;
      if (act === 'add') S.view === 'dauer' ? openEntry(null, 'expense', { repeat: 'month' }) : openEntry();
      else if (act === 'add-rule') openEntry(null, 'expense', { repeat: 'month' });
      else if (act === 'edit-rule') { const r = data.recurring.find(x => x.id === a.dataset.id); if (r) openRule(r); }
      else if (act === 'settings') openSettings();
      else if (act === 'edit') { const t = S.tx.find(x => x.id === a.dataset.id); if (t) openEntry(t); }
      else if (act === 'toggle') {
        const c = a.dataset.cat; S.open.has(c) ? S.open.delete(c) : S.open.add(c); if (!S.open.size) S.open.add('__none');
        if (c.startsWith('a:')) S.trendCat = c.slice(2);   // Analyse: Verlauf zeigt die angetippte Rubrik
        render();
      }
      else if (act === 'toggle-all-cats') {
        const keys = CATS.map(c => 'a:' + c.id), all = keys.every(k => S.open.has(k));
        keys.forEach(k => all ? S.open.delete(k) : S.open.add(k)); if (!S.open.size) S.open.add('__none');
        render();
      }
      else if (act === 'month') { S.month = addMonths(S.month, +a.dataset.d); S.open = new Set(); S.day = null; render(); }
      else if (act === 'today-month') { S.month = curMonth(); S.open = new Set(); S.day = null; render(); }
      else if (act === 'day') { S.day = a.dataset.date; render(); }
      else if (act === 'week') {
        const base = S.day && S.day.slice(0, 7) === S.month ? S.day : (S.month === curMonth() ? todayStr() : `${S.month}-${pad2(daysIn(S.month))}`);
        const d = new Date(base + 'T00:00:00'); d.setDate(d.getDate() + +a.dataset.d);
        let nd = d.toLocaleDateString('sv-SE'); if (nd > todayStr()) nd = todayStr();
        S.day = nd; if (nd.slice(0, 7) !== S.month) { S.month = nd.slice(0, 7); S.open = new Set(); }
        render();
      }
      else if (act === 'add-day') openEntry(null, 'expense', { date: a.dataset.date });
      else if (act === 'year') { S.year = +a.dataset.y; render(); }
      else if (act === 'trend') { S.trendCat = a.dataset.cat; render(); }
      else if (act === 'more') { S.list.limit += 150; render(); }
      else if (act === 'export-month') exportCSV(S.tx.filter(t => t.date.startsWith(S.month)), `cashflow-${S.month}.csv`);
      else if (act === 'export-year') exportCSV(S.tx.filter(t => t.date.startsWith(String(S.year))), `cashflow-${S.year}.csv`);
      else if (act === 'export-list') exportCSV(filteredTx(), `cashflow-buchungen-${todayStr()}.csv`);
      return;
    }
    const set = e.target.closest('[data-set]');
    if (set) { onSettingsAction(set.dataset.set); return; }
    if (e.target.closest('[data-close]')) { e.target.closest('dialog').close(); return; }
    // Klick auf Backdrop schliesst Dialog
    if (e.target.tagName === 'DIALOG') {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }
  });

  // Kopfzeile: Datei laden / Sichern bzw. Abgleichen / Backup
  $('#btnExport').onclick = backup;
  $('#btnLoad').onclick = () => $('#fileInput').click();
  $('#btnSync').onclick = () => cloudOn() ? cloudSync() : shareFile();
  $('#cloudForm').addEventListener('submit', connectCloud);
  $('#cCancel').onclick = () => $('#cloudDlg').close();
  $('#cOff').onclick = disconnectCloud;

  document.addEventListener('change', e => {
    const id = e.target.id;
    if (id === 'monthSel') { S.month = e.target.value; S.open = new Set(); S.day = null; render(); }
    if (id === 'listMonth') { S.list.month = e.target.value; S.list.limit = 150; render(); }
    if (id === 'listCat') { S.list.cat = e.target.value; S.list.limit = 150; render(); }
    if (id === 'listType') { S.list.type = e.target.value; S.list.limit = 150; render(); }
    if (id === 'setName') { S.settings.name = e.target.value.trim(); touchSettings(); }
    if (id === 'fileInput') { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); }
  });
  document.addEventListener('input', e => {
    if (e.target.dataset.bud !== undefined) {
      const sum = $$('[data-bud]').reduce((a, i) => a + (parseAmount(i.value) || 0), 0);
      $('#budTotal').textContent = 'CHF ' + money0(sum);
    }
  });
  document.addEventListener('submit', e => {
    const f = e.target.dataset.form;
    if (f === 'search' || f === 'listsearch') {
      e.preventDefault();
      const q = e.target.q.value;
      setView('buchungen', { list: { ...S.list, q, month: f === 'search' ? '' : S.list.month, limit: 150 } });
      setTimeout(() => { const i = $('[data-form="listsearch"] input'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0);
    }
  });

  // Erfassen-Dialog
  $('#entryForm').addEventListener('submit', saveEntry);
  $('#delBtn').addEventListener('click', deleteEntry);
  $('#pauseBtn').addEventListener('click', () => {
    const r = ED.rule; if (!r) return;
    const resume = !r.active;
    upsertRule({ ...r, active: resume, ...(resume ? { from: todayStr() } : {}) });   // nach einer Pause nicht rückwirkend buchen
    $('#entryDlg').close(); const n = applyRecurring(); render(); save();
    toast(resume ? `Dauerauftrag fortgesetzt${n ? ` · ${n} Buchung erfasst` : ''}` : 'Dauerauftrag pausiert');
  });
  ['repeat', 'date', 'repeatEnd', 'spanEnd'].forEach(id => $('#' + id).addEventListener('change', () => { renderEntry(); }));
  $('#spanOn').addEventListener('change', () => {
    if ($('#spanOn').checked && !$('#spanEnd').value) $('#spanEnd').value = addDays($('#date').value || todayStr(), 1);
    renderEntry();
  });
  $('#amt').addEventListener('input', () => updateSpanHint());
  $('#entryDlg').addEventListener('click', e => {
    const tb = e.target.closest('[data-type]');
    if (tb) {
      if (ED.type !== tb.dataset.type) { ED.type = tb.dataset.type; ED.cat = ED.type === 'income' ? INCOME.id : null; ED.sub = null; ED.picker = false; }
      renderEntry(); return;
    }
    if (e.target.closest('#catToggle')) { ED.picker = !ED.picker; renderEntry(); return; }
    const sm = e.target.closest('.span-mode [data-mode]');
    if (sm) { ED.spanMode = sm.dataset.mode; renderEntry(); return; }
    const dg = e.target.closest('[data-del-grp]');
    if (dg) {
      const ids = S.tx.filter(x => x.grp === dg.dataset.delGrp).map(x => x.id);
      if (!confirm(`Alle ${ids.length} Nächte dieser Buchung löschen?`)) return;
      const keep = S.tx.filter(x => x.grp === dg.dataset.delGrp);
      $('#entryDlg').close(); removeTx(ids);
      toast(`${ids.length} Nächte gelöscht`, () => { keep.forEach(t => data.transactions.push({ ...t, id: uid(), geaendert: stamp() })); S.tx = data.transactions; render(); save(); });
      return;
    }
    const or = e.target.closest('[data-open-rule]');
    if (or) { const r = data.recurring.find(x => x.id === or.dataset.openRule); if (r) { $('#entryDlg').close(); openRule(r); } return; }
    if (e.target.closest('#btnToday')) { $('#date').value = todayStr(); $('#time').value = nowTime(); return; }
    const q = e.target.closest('[data-quick]');
    if (q) { [ED.cat, ED.sub] = q.dataset.quick.split('|'); ED.picker = false; renderEntry(); $('#subErr').hidden = true; return; }
    const c = e.target.closest('[data-cat]');
    if (c && c.closest('#catGrid')) { ED.cat = c.dataset.cat; ED.sub = null; const subs = subsFor(ED.cat); if (subs.length === 1) { ED.sub = subs[0]; ED.picker = false; } renderEntry(); if (ED.picker) $('#subChips').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
    const s = e.target.closest('[data-sub]');
    if (s) { ED.sub = s.dataset.sub; ED.picker = false; renderEntry(); $('#subErr').hidden = true; return; }
    if (e.target.closest('[data-newsub]')) {
      const name = (prompt(`Neue Unterkategorie für «${ED.cat}»:`) || '').trim().slice(0, 40);
      if (!name) return;
      const cs = S.settings.customSubs ||= {};
      if (!(cs[ED.cat] ||= []).includes(name)) { cs[ED.cat].push(name); data.stand.settings = stamp(); save(); }
      ED.sub = name; ED.picker = false; renderEntry();
    }
  });
  // Enter springt weiter statt zu speichern (die Notiz darf mehrzeilig sein)
  $('#amt').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#desc').focus(); } });
  $('#desc').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });

  // Tooltips
  document.addEventListener('pointermove', onChartPointer, { passive: true });
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') onChartPointer(e); }, { passive: true });
  window.addEventListener('scroll', hideTip, { passive: true });

  // Neu zeichnen bei Grössenänderung
  let rz, lastW = innerWidth;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 20) { lastW = innerWidth; drawCharts(); } }, 150); });

  // Tabellenzeilen mit Tastatur aufklappen (Enter / Leertaste)
  document.addEventListener('keydown', e => {
    const row = e.target.closest?.('tr[role="button"][data-action]');
    if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); row.click(); }
  });

  // Kurzbefehl: "n" = neue Ausgabe
  document.addEventListener('keydown', e => {
    if (e.key === 'n' && data && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('dialog[open]') && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) { e.preventDefault(); openEntry(); }
  });

  // Abgleich: jede Minute, wenn wieder online und wenn die App wieder sichtbar wird
  let lastDay = todayStr();
  setInterval(() => {
    if (document.visibilityState !== 'visible' || !data) return;
    if (todayStr() !== lastDay) { lastDay = todayStr(); runRecurring(); render(); }   // neuer Tag: fällige Aufträge buchen
    cloudSync();
  }, 60000);
  addEventListener('online', () => { if (data) cloudSync(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !data) return;
    if (MODE === 'dir' && dir) syncDir().then(() => { runRecurring(); cloudSync(); }); else { showLocalState(); runRecurring(); cloudSync(); }
  });
}

/* ================= Start ================= */
async function boot() {
  let cached = null;
  try {
    cached = await idb.get('data');
    meta = { ...meta, ...(await idb.get('meta') || {}) };
    if (!cached) {   // Übernahme aus Version 1.0 (Buchungen einzeln gespeichert)
      const old = await idb.legacy();
      if (old.length) { cached = check({ transactions: old, settings: await idb.get('settings') || {} }); meta.changes = old.filter(t => !t.agg).length || 1; await idb.set('data', cached); await idb.set('meta', meta); }
    }
  } catch (e) {}
  if (MODE === 'dir') {
    start = {
      text: `Cashflow liest und speichert direkt in <b>${MAIN}</b>. Wähle einmal den OneDrive-Ordner <b>${FOLDER}</b> – danach wird jede Änderung automatisch gespeichert und Exporte vom Handy werden übernommen.`,
      label: `Ordner ${FOLDER} wählen →`, fn: connectDir,
      steps: `<li>Am Handy: «Sichern» (Pfeil nach oben) schickt Änderungen als Datei in den OneDrive-Ordner – der PC übernimmt sie beim nächsten Öffnen.</li><li><b>Oder:</b> «Mit automatischem Abgleich verbinden» – dann gleichen sich Handy und PC selbständig ab.</li>`,
    };
    try {
      const h = await idb.get('dir');
      if (h) {
        if (await h.queryPermission({ mode: 'readwrite' }) === 'granted') { dir = h; if (cached) useData(check(cached)); await syncDir(true); return; }
        const go = async () => { if (await h.requestPermission({ mode: 'readwrite' }) === 'granted') { dir = h; await syncDir(true); } };
        start.label = `Weiter mit Ordner ${h.name} →`; start.fn = () => go().catch(connectDir);
      }
    } catch (e) {}
    // ohne Ordner-Freigabe: mit dem letzten Stand dieses Browsers starten
    if (cached) { show(check(cached)); showLocalState(); } else render();
    cloudSync();
  } else {
    start = {
      text: `Lade einmal die Datei <b>${MAIN}</b> aus dem OneDrive-Ordner ${FOLDER}. Die Daten bleiben danach auf diesem Gerät gespeichert – auch offline.`,
      label: `${MAIN} laden →`, fn: () => $('#fileInput').click(),
      steps: `<li><b>Empfohlen:</b> «Mit automatischem Abgleich verbinden» – dann gleichen sich Handy und PC selbständig ab.</li><li>Ohne Abgleich: «Sichern» (Pfeil nach oben) schickt Änderungen als Datei in den OneDrive-Ordner, «Datei laden» (Pfeil nach unten) holt den neuesten Stand.</li>`,
    };
    if (cached) { show(check(cached)); showLocalState(); cloudSync(); return; }
    render(); refreshChrome();
    if (cloudOn()) { cloudSync(); return; }
    if (location.hostname === 'localhost') { try { const r = await fetch('data/' + MAIN, { cache: 'no-store' }); if (r.ok) await importFile(new File([await r.text()], MAIN)); } catch (e) {} }
  }
}

(async function init() {
  bindEvents();
  try { await boot(); }
  catch (err) { $('#view').innerHTML = `<div class="card" style="margin-top:30px"><h2>Start fehlgeschlagen</h2><p class="muted">${esc(err.message || err)}</p><p class="muted">Im privaten Modus kann der Browser den Gerätespeicher blockieren.</p></div>`; }
  if (data) runRecurring();
  if (data && location.hash === '#neu') { history.replaceState(null, '', location.pathname); openEntry(); }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    // Updates zuverlässig ausliefern: beim Zurückkehren in die App nach einer neuen Version fragen …
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    // … und sobald sie aktiv ist, einmal neu laden (nicht mitten im Erfassen)
    let hadController = !!navigator.serviceWorker.controller, reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) { hadController = true; return; }
      if (reloading) return;
      const reload = () => { if (!reloading) { reloading = true; location.reload(); } };
      const open = document.querySelector('dialog[open]');
      if (open) open.addEventListener('close', reload, { once: true }); else reload();
    });
  }
})();
