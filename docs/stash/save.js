// Target of the Android share sheet, and a plain form for pasting a link or note.
(async () => {
  const $ = (id) => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  document.documentElement.setAttribute('data-theme', localStorage.getItem('stash-theme') || 'light');

  // Queue the share before anything that can fail, then clear the address so
  // that a reload doesn't send it again.
  const params = new URLSearchParams(location.search);
  const shared = parseShare({
    title: params.get('title') || '',
    text: params.get('text') || '',
    url: params.get('url') || '',
  });
  if (shared) {
    await Outbox.add({ ...shared, source: 'android' });
    history.replaceState(null, '', 'save.html');
  }

  async function run() {
    const repo = openRepo();
    const waiting = Outbox.read();
    show('retry-btn', false);
    show('key-form', !repo);
    show('save-form', repo && !waiting.length);

    if (!repo) {
      $('status').textContent = waiting.length
        ? 'Kept on this device. Paste your GitHub key to finish saving.'
        : 'Paste your GitHub key to start saving.';
      return;
    }
    if (!waiting.length) {
      $('status').textContent = 'Paste a link or write a note.';
      return;
    }

    $('status').textContent = 'Saving…';
    $('saved-title').textContent = waiting.at(-1).title;
    try {
      const done = await Outbox.flush(repo);
      $('status').textContent = done.length > 1 ? `Saved ${done.length} items.`
        : done[0]?.existed ? 'Already in your Stash.' : 'Saved.';
    } catch (err) {
      $('status').textContent = navigator.onLine
        ? `Not saved yet: ${err.message}. It's kept on this device.`
        : 'Offline. Kept on this device; it saves when you next open Stash.';
      show('retry-btn', true);
      show('key-form', err.status === 401 || err.status === 403);
    }
  }

  $('key-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await connect($('key-input').value);
      $('key-input').value = '';
      run();
    } catch (err) {
      $('status').textContent = err.message;
    }
  });
  $('retry-btn').addEventListener('click', run);
  $('save-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const row = parseShare({ text: $('entry').value });
    if (!row) return;
    await Outbox.add({ ...row, source: 'web' });
    $('entry').value = '';
    run();
  });

  run();
})();
