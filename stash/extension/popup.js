const $ = (id) => document.getElementById(id);
const send = (action) => chrome.runtime.sendMessage({ action });

function showView(signedIn) {
  $('auth-view').classList.toggle('hidden', signedIn);
  $('main-view').classList.toggle('hidden', !signedIn);
  if (signedIn) loadRecentSaves();
}

function emptyList(text) {
  const p = document.createElement('p');
  p.className = 'empty';
  p.textContent = text;
  $('saves-list').replaceChildren(p);
}

async function loadRecentSaves() {
  const { success, saves, error } = await send('getRecentSaves');
  if (!success) return emptyList(error);
  if (!saves.length) return emptyList('No saves yet. Save your first page!');

  $('saves-list').replaceChildren(...saves.map((save) => {
    const item = document.createElement('div');
    item.className = 'save-item';
    item.innerHTML = '<div class="icon"></div><div class="content"><div class="title"></div><div class="meta"></div></div>';
    item.querySelector('.icon').textContent = save.highlight ? '✨' : '📄';
    item.querySelector('.icon').classList.toggle('highlight', Boolean(save.highlight));
    item.querySelector('.title').textContent = save.title || 'Untitled';
    item.querySelector('.meta').textContent =
      `${save.site_name || ''} · ${new Date(save.created_at).toLocaleDateString()}`;
    item.addEventListener('click', () => {
      if (/^https?:/.test(save.url || '')) chrome.tabs.create({ url: save.url });
    });
    return item;
  }));
}

$('google-btn').addEventListener('click', async () => {
  $('google-btn').disabled = true;
  $('auth-error').textContent = '';
  const { success, error } = await send('signIn');
  $('google-btn').disabled = false;
  if (success) showView(true);
  else $('auth-error').textContent = error;
});

$('signout-btn').addEventListener('click', async () => {
  await send('signOut');
  showView(false);
});

$('save-page-btn').addEventListener('click', async () => {
  const label = $('save-page-label');
  $('save-page-btn').disabled = true;
  $('save-error').textContent = '';
  label.textContent = 'Saving…';
  const { success, error } = await send('savePage');
  $('save-page-btn').disabled = false;
  label.textContent = success ? 'Saved' : 'Save This Page';
  if (success) loadRecentSaves();
  else $('save-error').textContent = error;
});

$('open-app-link').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: CONFIG.WEB_APP_URL });
});

send('getSession').then(({ signedIn }) => showView(signedIn));
