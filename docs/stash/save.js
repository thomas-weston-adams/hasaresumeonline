// Target of the Android share sheet, and a plain form for pasting a link or note.
(async () => {
  const $ = (id) => document.getElementById(id);
  const show = (id, on) => $(id).classList.toggle('hidden', !on);
  document.documentElement.setAttribute('data-theme', localStorage.getItem('stash-theme') || 'light');

  // Queue the share before anything that can fail, then clear the address so
  // that a reload doesn't save it twice.
  const params = new URLSearchParams(location.search);
  const shared = parseShare({
    title: params.get('title') || '',
    text: params.get('text') || '',
    url: params.get('url') || '',
  });
  if (shared) {
    Outbox.add({ ...shared, source: 'android' });
    history.replaceState(null, '', 'save.html');
  }

  const client = createStashClient();

  async function run() {
    show('google-btn', false);
    show('retry-btn', false);
    const waiting = Outbox.read();
    const { data: { session } } = await client.auth.getSession();

    if (!session) {
      $('status').textContent = waiting.length
        ? navigator.onLine ? 'Kept on this phone. Sign in to finish saving.' : 'Offline. Kept on this phone for now.'
        : 'Sign in to save.';
      show('google-btn', true);
      return;
    }
    show('save-form', !waiting.length);
    if (!waiting.length) {
      $('status').textContent = 'Paste a link or write a note.';
      return;
    }

    $('status').textContent = 'Saving…';
    $('saved-title').textContent = waiting.at(-1).title;
    try {
      const saved = await Outbox.flush(client);
      $('status').textContent = saved.length > 1 ? `Saved ${saved.length} items.` : 'Saved.';
      enrich(client, saved);
    } catch (err) {
      $('status').textContent = navigator.onLine
        ? `Not saved yet: ${err.message}. It's kept on this phone.`
        : "Offline. Kept on this phone; it saves when you next open Stash.";
      show('retry-btn', true);
    }
  }

  $('google-btn').addEventListener('click', async () => {
    const { error } = await signInWithGoogle(client, 'save.html');
    if (error) $('status').textContent = error.message;
  });
  $('retry-btn').addEventListener('click', run);
  $('save-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const row = parseShare({ text: $('entry').value });
    if (!row) return;
    Outbox.add({ ...row, source: 'web' });
    $('entry').value = '';
    run();
  });

  run();
})();
