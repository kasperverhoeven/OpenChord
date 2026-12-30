const APP = 'https://kasperverhoeven.github.io/OpenChord/';
const isSong = url => url?.startsWith('https://tabs.ultimate-guitar.com/tab/');

// Runs inside the Ultimate Guitar page. The song data is in window.UGAPP or in .js-store
function extract() {
  try {
    const raw = document.querySelector('.js-store')?.dataset.content;
    const d = window.UGAPP?.store?.page?.data || (raw && JSON.parse(raw).store.page.data);
    if (!d) return { why: 'no song data on the page "' + document.title + '"' };
    const content = d.tab_view?.wiki_tab?.content;
    if (!content) return { why: 'song data without chords (found: ' + Object.keys(d.tab_view || d).join(', ') + ')' };
    return { song: { title: d.tab.song_name, artist: d.tab.artist_name, capo: d.tab_view.meta?.capo || 0, content, url: location.href } };
  } catch (e) { return { why: e.message }; }
}
const read = async tabId => (await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func: extract }))[0].result;

const loaded = tabId => new Promise(done => {
  const finish = () => { clearTimeout(timer); chrome.tabs.onUpdated.removeListener(onUpdate); done(); };
  const onUpdate = (id, info) => id === tabId && info.status === 'complete' && finish();
  const timer = setTimeout(finish, 20000);
  chrome.tabs.onUpdated.addListener(onUpdate);
  chrome.tabs.get(tabId).then(t => t.status === 'complete' && finish());
});

// Link pasted in the app: open it in a background tab, read it, close it
async function fetchSong(url) {
  if (!isSong(url)) return { error: 'Use a link that starts with https://tabs.ultimate-guitar.com/tab/' };
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    await loaded(tab.id);
    // The page can show a browser check first, so keep trying for a while
    let result;
    for (let i = 0; i < 20 && !result?.song; i++) {
      result = await read(tab.id).catch(e => ({ why: e.message }));
      if (!result?.song) await new Promise(r => setTimeout(r, 1000));
    }
    const song = result?.song;
    if (!song) return { error: 'No chords found: ' + (result?.why || 'no answer from the page') };
    await chrome.tabs.remove(tab.id);
    return { song };
  } catch (e) { return { error: 'Could not read the page: ' + e.message }; }
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => { fetchSong(msg.url).then(reply); return true; });

// Toolbar button while you are on a song page
chrome.action.onClicked.addListener(async tab => {
  if (!isSong(tab.url)) return;
  const song = (await read(tab.id))?.song;
  if (song) chrome.tabs.create({ url: APP + '#import=' + encodeURIComponent(JSON.stringify(song)) });
});
