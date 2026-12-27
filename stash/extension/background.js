// Background service worker: context menus, saving, sign-in.
importScripts('config.js', 'supabase.js');

const supabase = new SupabaseClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'save-highlight', title: 'Save highlight to Stash', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'save-link', title: 'Save link to Stash', contexts: ['link'] });
    chrome.contextMenus.create({ id: 'save-page', title: 'Save page to Stash', contexts: ['page'] });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'save-highlight') {
    report(tab, 'Highlight saved', () =>
      supabase.insert('saves', { ...pageRow(tab), highlight: info.selectionText }));
  } else if (info.menuItemId === 'save-link') {
    report(tab, 'Link saved', () =>
      supabase.insert('saves', pageRow({ url: info.linkUrl, title: info.linkUrl })));
  } else if (info.menuItemId === 'save-page') {
    report(tab, 'Page saved', () => savePage(tab));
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
  await supabase.insert('saves', row);
}

// Badge always works; the toast is a bonus on pages that allow it.
async function report(tab, success, work) {
  let message = success;
  let isError = false;
  try {
    await work();
  } catch (err) {
    message = `Not saved: ${err.message}`;
    isError = true;
  }
  chrome.action.setBadgeBackgroundColor({ color: isError ? '#ef4444' : '#10b981' });
  chrome.action.setBadgeText({ text: isError ? '!' : '✓' });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 4000);
  ask(tab, { action: 'showToast', message, isError }).catch(() => {});
  return isError ? { success: false, error: message } : { success: true };
}

const actions = {
  async savePage() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return report(tab, 'Page saved', () => savePage(tab));
  },
  async getSession() {
    return { signedIn: Boolean(await supabase.session()) };
  },
  async signIn() {
    await supabase.signInWithGoogle();
    return { success: true };
  },
  async signOut() {
    await supabase.signOut();
    return { success: true };
  },
  async getRecentSaves() {
    const saves = await supabase.select(
      'saves?select=id,url,title,highlight,site_name,created_at&order=created_at.desc&limit=10'
    );
    return { success: true, saves };
  },
};

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const action = actions[request.action];
  if (!action) return false;
  action().then(sendResponse, (err) => sendResponse({ success: false, error: err.message }));
  return true; // the answer comes later
});
