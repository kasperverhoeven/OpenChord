// Passes requests from the app to the extension and back
addEventListener('message', async e => {
  if (e.source !== window || e.data?.type !== 'openchord-fetch') return;
  const reply = await chrome.runtime.sendMessage({ url: e.data.url });
  postMessage({ type: 'openchord-song', ...reply }, location.origin);
});
