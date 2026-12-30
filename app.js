firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
// Safari on iPhone can stall on the streaming connection and the offline cache
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
db.settings({ experimentalAutoDetectLongPolling: !iOS, experimentalForceLongPolling: iOS, merge: true });
if (!iOS) db.enablePersistence().catch(() => {});   // offline library
const $ = id => document.getElementById(id);
const col = db.collection('songs');               // one library for everyone
let songs = [], current = null, pending = null;

const show = view => ['library', 'player'].forEach(v => $(v).hidden = v !== view);
const say = text => $('status').textContent = text;

// Song sent by the extension's toolbar button arrives in the URL hash
if (location.hash.startsWith('#import=')) {
  try { pending = JSON.parse(decodeURIComponent(location.hash.slice(8))); } catch {}
  history.replaceState(null, '', location.pathname);
}

col.orderBy('title').onSnapshot({ includeMetadataChanges: true }, snap => {
  songs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  list();
  say(snap.metadata.fromCache ? 'Not connected to the online database yet…' : `Online: ${snap.size} songs`);
}, e => say('Library could not load: ' + e.code + ' ' + e.message));

async function save(song) {
  const id = encodeURIComponent(song.url.split(/[?#]/)[0]);   // same link = same song
  const data = { title: song.title, artist: song.artist, capo: song.capo || 0, content: song.content, url: song.url };
  open({ id, ...data });
  try { await col.doc(id).set(data, { merge: true }); }
  catch (e) { alert('Song not saved: ' + e.message); }
}

$('add').onsubmit = e => {
  e.preventDefault();
  say('Fetching song…');
  const timer = setTimeout(() => say('No answer. Is the extension installed and enabled? Reload this page after installing it.'), 30000);
  window.onmessage = ev => {
    if (ev.source !== window || ev.data.type !== 'openchord-song') return;
    clearTimeout(timer);
    if (ev.data.error) return say(ev.data.error);
    say(''); $('url').value = '';
    save(ev.data.song);
  };
  window.postMessage({ type: 'openchord-fetch', url: $('url').value }, location.origin);
};

function list() {
  const q = $('search').value.toLowerCase();
  $('songs').replaceChildren(...songs.filter(s => (s.title + ' ' + s.artist).toLowerCase().includes(q)).map(s => {
    const li = document.createElement('li'), a = document.createElement('button'), x = document.createElement('button'), sub = document.createElement('small');
    a.className = 'open'; a.textContent = s.title; sub.textContent = s.artist; a.append(sub);
    a.onclick = () => open(s);
    x.textContent = 'Delete';
    x.onclick = () => confirm(`Delete “${s.title}”?`) && col.doc(s.id).delete();
    li.append(a, x); return li;
  }));
  if (!songs.length) $('songs').textContent = 'No songs yet. Tap “Add song” to add your first one.';
}
$('search').oninput = list;

function open(song) {
  current = song;
  $('title').textContent = song.title;
  $('meta').textContent = song.artist + (song.capo ? `, capo ${song.capo}` : '');
  const safe = song.content.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  $('sheet').innerHTML = safe.replace(/\r/g, '').replace(/\[\/?tab\]/g, '').replace(/\[ch\](.*?)\[\/ch\]/g, '<b>$1</b>');
  $('speed').value = song.speed || 20;                        // pixels per second
  show('player'); scrollTo(0, 0);
}

// Auto scroll
let playing = false, last = 0, rest = 0, lock = null;
function frame(t) {
  if (!playing) return;
  rest += Math.min(t - last, 100) / 1000 * $('speed').value; last = t;
  const px = Math.floor(rest);
  if (px) { scrollBy(0, px); rest -= px; }
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) return setPlaying(false);
  requestAnimationFrame(frame);
}
async function setPlaying(on) {
  playing = on; $('play').textContent = on ? 'Pause' : 'Play';
  if (on) {
    last = performance.now(); requestAnimationFrame(frame);
    try { lock = await navigator.wakeLock.request('screen'); } catch {}
  } else { lock?.release(); lock = null; }
}
$('play').onclick = () => setPlaying(!playing);
$('speed').onchange = () => { current.speed = +$('speed').value; col.doc(current.id).set({ speed: current.speed }, { merge: true }); };
$('back').onclick = () => { setPlaying(false); show('library'); };
addEventListener('keydown', e => {                            // space bar or Bluetooth pedal
  if (!$('player').hidden && (e.code === 'Space' || e.code === 'PageDown')) { e.preventDefault(); setPlaying(!playing); }
});

let size = 15;
const zoom = d => { size = Math.max(10, Math.min(28, size + d)); $('sheet').style.setProperty('--size', size + 'px'); };
$('smaller').onclick = () => zoom(-1);
$('bigger').onclick = () => zoom(1);

if (pending) save(pending);   // song sent by the extension button

// Pasted text: mark the chords on lines that contain only chords
const CHORD = /^[A-G][#b]?(?:maj|min|m|dim|aug|sus|add|\+|°|[#b]?\d|\(|\))*(?:\/[A-G][#b]?)?$/;
function markChords(text) {
  return text.split('\n').map(line => {
    const words = line.trim().split(/\s+/);
    const chordLine = words.some(w => CHORD.test(w)) && words.every(w => CHORD.test(w) || /^(\||-|x\d+|\(x\d+\)|N\.?C\.?)$/i.test(w));
    return chordLine ? line.replace(/\S+/g, w => CHORD.test(w) ? `[ch]${w}[/ch]` : w) : line;
  }).join('\n');
}
$('manual').onsubmit = e => {
  e.preventDefault();
  save({ title: $('mtitle').value.trim(), artist: $('martist').value.trim(), content: markChords($('mtext').value), url: 'text-' + Date.now() });
  e.target.reset();
};

// Replay from the bottom bar
$('replay').onclick = () => { setPlaying(false); scrollTo(0, 0); rest = 0; setPlaying(true); };

// Bottom tabs in the menu
function tab(name) {
  for (const t of ['songs', 'add']) {
    $(t + 'view').hidden = t !== name;
    $('tab' + t).className = t === name ? 'main' : '';
  }
  scrollTo(0, 0);
}
$('tabsongs').onclick = () => tab('songs');
$('tabadd').onclick = () => tab('add');
