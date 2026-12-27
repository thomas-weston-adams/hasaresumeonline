// Background service worker: context menus, saving, the GitHub key.
importScripts('config.js', 'github.js');

async function openRepo() {
  const { key } = await chrome.storage.local.get('key');
  if (!key) throw new Error('Click the Stash icon to add your GitHub key');
  return new StashRepo(CONFIG.DATA_REPO, key);
}

// Returns the message to show. The popup lists the last few saves made here.
async function store(row, message) {
  const repo = await openRepo();
  const save = await prepareSave(row);
  const { existed } = await repo.save(save);
  const { recent = [] } = await chrome.storage.local.get('recent');
  const { id, url, title, highlight, site_name, created_at } = save;
  await chrome.storage.local.set({
    recent: [{ id, url, title, highlight, site_name, created_at }, ...recent.filter((r) => r.id !== id)].slice(0, 10),
  });
  return existed ? 'Already in your Stash' : message;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'save-highlight', title: 'Save highlight to Stash', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'save-link', title: 'Save link to Stash', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'save-page', title: 'Save page to Stash', contexts: ['page'] });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'save-highlight') {
    report(tab, () =>
      store({ ...pageRow(tab), highlight: info.selectionText }, 'Highlight saved'));
  } else if (info.menuItemId === 'save-link') {
    report(tab, () =>
      store(pageRow({ url: info.linkUrl, title: info.linkUrl }), 'Link saved'));
  } else if (info.menuItemId === 'save-page') {
    report(tab, () => savePage(tab));
  }
});

function pageRow(tab) {
  if (!/^https?:/.test(tab.url || '')) throw new Error("This kind of page can't be saved");
  return {
    url: tab.url,
    title: tab.title,
    site_name: new URL(tab.url).hostname.replace(/^www\./, ''),
    source: 'extension',
  };
}

// The page script is added only when you save, never while you just browse.
async function ask(tab, message) {
  try {
    return await chrome.tabs.sendMessage(tab.id, message);
  } catch {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['Readability.js', 'content.js'],
    });
    return chrome.tabs.sendMessage(tab.id, message);
  }
}

async function savePage(tab) {
  const row = pageRow(tab);
  try {
    const article = await ask(tab, { action: 'extractArticle' });
    if (article) {
      Object.assign(row, {
        title: article.title || row.title,
        content: article.content,
        excerpt: article.excerpt,
        site_name: article.siteName || row.site_name,
        author: article.author,
        published_at: Number.isNaN(Date.parse(article.publishedTime)) ? null : article.publishedTime,
        image_url: article.imageUrl,
      });
    }
  } catch (err) {
    // PDFs and Chrome's own store refuse scripts. The link is still worth keeping.
    console.warn('Saving link only:', err.message);
  }
  return store(row, 'Page saved');
}

// Badge always works; the toast is a bonus on pages that allow it.
async function report(tab, work) {
  let message;
  let isError = false;
  try {
    message = await work();
  } catch (err) {
    message = `Not saved: ${err.message}`;
    isError = true;
  }
  chrome.action.setBadgeBackgroundColor({ color: isError ? '#ef4444' : '#10b981' });
  chrome.action.setBadgeText({ text: isError ? '!' : '✓' });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 4000);
  ask(tab, { action: 'showToast', message, isError }).catch(() => {});
  return isError ? { success: false, error: message } : { success: true, message };
}

const actions = {
  async savePage() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return report(tab, () => savePage(tab));
  },
  async getState() {
    const { key, recent = [] } = await chrome.storage.local.get(['key', 'recent']);
    return { signedIn: Boolean(key), recent };
  },
  async signIn({ key }) {
    await new StashRepo(CONFIG.DATA_REPO, key.trim()).check();
    await chrome.storage.local.set({ key: key.trim() });
    return { success: true };
  },
  async signOut() {
    await chrome.storage.local.remove(['key', 'recent']);
    return { success: true };
  },
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const action = actions[request.action];
  if (!action) return false;
  action(request).then(sendResponse, (err) => sendResponse({ success: false, error: err.message }));
  return true; // the answer comes later
});
