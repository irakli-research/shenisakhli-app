// „შენი სახლი" — shared code of the public questionnaires (sell.html, buy.html).
// Answers go to the Apps Script deployment (Code.js doPost → wfSeller_ / wfPhoto_ / wfBuyer_), which writes them
// into the database. text/plain avoids a CORS preflight, which Apps Script can't answer.
const API = 'https://script.google.com/macros/s/AKfycbx-qmSzvnMwF_kwwHIVS1bo7KuI_AF_ij7_LfQcWJXiE5cwwUU2b8aEufwmOHqwLMS0Og/exec';
const T0 = Date.now();
const $ = id => document.getElementById(id);
const FORM = () => document.forms.q;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// ---------- values ----------
// Fields inside a hidden block don't count. Chip groups (.ch) of checkboxes give arrays, a lone checkbox a boolean.
function inputs(name) {
  return [...FORM().querySelectorAll('[name="' + name + '"]')].filter(x => !x.closest('[hidden]'));
}
function val(name) {
  const list = inputs(name);
  if (!list.length) return '';
  const t = list[0].type;
  if (t === 'radio') { const c = list.find(x => x.checked); return c ? c.value : ''; }
  if (t === 'checkbox') return list[0].closest('.ch') ? list.filter(x => x.checked).map(x => x.value) : list[0].checked;
  return list[0].value.trim();
}
const num = v => { const n = Number(String(v || '').replace(/[\s ]/g, '').replace(',', '.')); return isFinite(n) && n > 0 ? n : ''; };
const phoneDigits = v => String(v || '').replace(/\D/g, '').replace(/^995/, '');
const phoneOk = v => /^5\d{8}$/.test(phoneDigits(v));
const group = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// ---------- conditional blocks: data-when="field=a|b" (or field!=a|b); data-empty="hide" hides them while the field is empty
function applyWhen() {
  document.querySelectorAll('[data-when]').forEach(el => {
    const m = el.dataset.when.match(/^(\w+)(!?=)(.*)$/);
    const vals = m[3].split('|');
    let cur = [...FORM().querySelectorAll('[name="' + m[1] + '"]')].filter(x => (x.type === 'radio' || x.type === 'checkbox') ? x.checked : x.value).map(x => x.value);
    let show;
    if (!cur.length) show = el.dataset.empty !== 'hide';
    else { const hit = cur.some(c => vals.indexOf(c) > -1); show = m[2] === '=' ? hit : !cur.every(c => vals.indexOf(c) > -1); }
    el.hidden = !show;
  });
  document.querySelectorAll('[data-label-when]').forEach(el => {   // label text that depends on another field
    const [f, v, a, b] = el.dataset.labelWhen.split('|');
    el.textContent = val(f) === v ? a : b;
  });
}

// ---------- errors ----------
function bad(name, msg) {
  const f = [...document.querySelectorAll('.f[data-f="' + name + '"]')].find(x => !x.closest('[hidden]'));
  if (!f) return null;
  f.classList.add('bad');
  f.querySelector('.err').textContent = msg;
  return f;
}
function clearBad() { document.querySelectorAll('.f.bad').forEach(x => x.classList.remove('bad')); $('formerr').classList.remove('show'); }
function formErr(msg) { const e = $('formerr'); e.textContent = msg; e.classList.add('show'); e.scrollIntoView({block: 'center', behavior: 'smooth'}); }
function showFirstBad() {
  const f = document.querySelector('.f.bad');
  if (!f) return;
  f.scrollIntoView({block: 'center', behavior: 'smooth'});
  const i = f.querySelector('input:not([type=radio]):not([type=checkbox]),select,textarea');
  if (i) setTimeout(() => i.focus({preventScroll: true}), 350);
}
function need(name, msg) { const v = val(name); if (!v || (Array.isArray(v) && !v.length)) { bad(name, msg); return false; } return true; }
function checkContact() {
  let ok = need('name', 'მიუთითეთ სახელი');
  if (!val('phone')) { bad('phone', 'მიუთითეთ ტელეფონის ნომერი'); ok = false; }
  else if (!phoneOk(val('phone'))) { bad('phone', 'ნომერი 9 ციფრით მიუთითეთ, მაგ. 599 12 34 56'); ok = false; }
  if (val('consent') !== true) { bad('consent', 'გთხოვთ, მონიშნოთ თანხმობა'); ok = false; }
  return ok;
}

// ---------- server ----------
async function post(body, timeoutMs) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs || 60000);
  try {
    const r = await fetch(API, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(body), signal: ctl.signal});
    const j = await r.json();
    if (!j.ok) { const e = new Error(j.error || 'შეცდომა'); e.server = true; throw e; }
    return j.data;
  } finally { clearTimeout(t); }
}
function common() {
  return {name: val('name'), phone: phoneDigits(val('phone')), consent: val('consent') === true, hp: FORM().elements.website.value, ms: Date.now() - T0};
}

// ---------- overlay / done ----------
function overlay(title, sub, pct) {
  $('ov').classList.add('show');
  $('ovT').textContent = title; $('ovS').textContent = sub || '';
  const bar = $('ovBar');
  bar.classList.toggle('ind', pct == null);
  bar.firstElementChild.style.width = pct == null ? '' : Math.round(pct * 100) + '%';
}
function overlayOff() { $('ov').classList.remove('show'); }
function done(title, text, warn) {
  overlayOff();
  const first = String(val('name')).split(' ')[0];
  $('main').innerHTML = '<div class="done" id="done" tabindex="-1">' +
    '<div class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 12 5 5 9-10"/></svg></div>' +
    '<p class="eyebrow">მიღებულია</p><h1>' + esc(title.replace('{name}', first)) + '</h1><p>' + esc(text) + '</p>' +
    (warn ? '<div class="warn">' + esc(warn) + '</div>' : '') +
    '<div class="acts"><a href="https://wa.me/995599752607" target="_blank" rel="noopener">' + ICON.chat + 'WhatsApp · 599 75 26 07</a>' +
    '<a href="tel:+995599752607">' + ICON.phone + 'დარეკვა</a></div></div>';
  window.scrollTo({top: 0});
  $('done').focus({preventScroll: true});
}
const ICON = {
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12Z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
};

// ---------- wiring ----------
function initForm(onSubmit) {
  const f = FORM();
  f.addEventListener('input', e => { const b = e.target.closest('.f'); if (b) b.classList.remove('bad'); applyWhen(); });
  f.addEventListener('change', e => { const b = e.target.closest('.f'); if (b) b.classList.remove('bad'); applyWhen(); });
  // numbers: digits only while typing, grouped (120 000) when leaving the field
  f.querySelectorAll('[data-num]').forEach(i => {
    i.addEventListener('input', () => { const c = i.value.replace(/[^\d.,\s]/g, ''); if (c !== i.value) i.value = c; });
    i.addEventListener('blur', () => { const n = num(i.value); i.value = n ? group(n) : ''; });
  });
  const ph = f.elements.phone;
  ph.addEventListener('blur', () => { const d = phoneDigits(ph.value); if (/^5\d{8}$/.test(d)) ph.value = d.slice(0, 3) + ' ' + d.slice(3, 5) + ' ' + d.slice(5, 7) + ' ' + d.slice(7); });
  f.addEventListener('submit', async e => {
    e.preventDefault();
    clearBad();
    try { await onSubmit(); }
    catch (err) {
      overlayOff();
      formErr(err && err.server ? err.message : 'ვერ გაიგზავნა — შეამოწმეთ ინტერნეტი და კიდევ სცადეთ. თუ არ გამოვიდა, დაგვირეკეთ: 599 75 26 07.');
    }
  });
  applyWhen();
}

// ---------- photos (sell.html) ----------
// Each picked photo is shrunk in the browser to ≤ 1600 px JPEG (fast upload, below Drive/Telegram limits).
// The first one is the cover; tapping another makes it the cover.
const PHOTOS = [];   // {data: 'data:image/jpeg;base64,…'} | {busy: true}
const MAX_PHOTOS = 10;
function shrink(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}
function drawThumbs() {
  $('thumbs').innerHTML = PHOTOS.map((p, i) => p.busy ? '<div class="th busy"></div>' :
    '<div class="th"><img src="' + p.data + '" alt="ფოტო ' + (i + 1) + '">' +
    (i ? '<button type="button" class="cv" data-cover="' + i + '" aria-label="მთავარ ფოტოდ დაყენება"></button>' : '<span class="badge">მთავარი</span>') +
    '<button type="button" class="rm" data-rm="' + i + '" aria-label="ფოტოს წაშლა"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M6 6l12 12M18 6 6 18"/></svg></i></button></div>').join('');
  const n = PHOTOS.filter(p => !p.busy).length;
  $('photoCount').textContent = n ? ' · ' + n + ' / ' + MAX_PHOTOS : '';
  $('pick').disabled = PHOTOS.length >= MAX_PHOTOS;
  $('photoHint').hidden = n < 2;
}
async function addPhotos(files) {
  const list = [...files].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name));
  const room = MAX_PHOTOS - PHOTOS.length;
  if (list.length > room) $('photoErr').textContent = 'მაქსიმუმ ' + MAX_PHOTOS + ' ფოტო — დანარჩენი არ დაემატა.';
  else $('photoErr').textContent = '';
  for (const file of list.slice(0, room)) {
    const slot = {busy: true};
    PHOTOS.push(slot); drawThumbs();
    try { slot.data = await shrink(file); delete slot.busy; }
    catch (e) { PHOTOS.splice(PHOTOS.indexOf(slot), 1); $('photoErr').textContent = 'ერთი ფოტო ვერ წავიკითხეთ — სცადეთ JPEG ან PNG.'; }
    drawThumbs();
  }
}
function initPhotos() {
  const file = $('file'), pick = $('pick');
  pick.addEventListener('click', () => file.click());
  file.addEventListener('change', () => { addPhotos(file.files); file.value = ''; });
  ['dragenter', 'dragover'].forEach(t => pick.addEventListener(t, e => { e.preventDefault(); pick.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(t => pick.addEventListener(t, e => { e.preventDefault(); pick.classList.remove('over'); }));
  pick.addEventListener('drop', e => addPhotos(e.dataTransfer.files));
  $('thumbs').addEventListener('click', e => {
    const rm = e.target.closest('[data-rm]'), cv = e.target.closest('[data-cover]');
    if (rm) { PHOTOS.splice(+rm.dataset.rm, 1); $('photoErr').textContent = ''; drawThumbs(); }
    else if (cv) { const [p] = PHOTOS.splice(+cv.dataset.cover, 1); PHOTOS.unshift(p); drawThumbs(); }
  });
  drawThumbs();
}
async function uploadPhotos(code, up) {
  const ready = PHOTOS.filter(p => !p.busy);
  let failed = 0;
  for (let i = 0; i < ready.length; i++) {
    overlay('ფოტოები იტვირთება', (i + 1) + ' / ' + ready.length + ' — გთხოვთ, გვერდი არ დახუროთ', i / ready.length);
    let ok = false;
    for (let a = 0; a < 3 && !ok; a++) {
      try { await post({api: 'photo', code, up, i, data: ready[i].data.split(',')[1]}, 90000); ok = true; }
      catch (e) { if (e.server) break; await new Promise(r => setTimeout(r, 1500 * (a + 1))); }
    }
    if (!ok) failed++;
  }
  overlay('ფოტოები იტვირთება', ready.length + ' / ' + ready.length, 1);
  return failed;
}
