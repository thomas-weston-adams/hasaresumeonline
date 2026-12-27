// Shared by the main app (index.html) and the share page (save.html).

const KEY = 'stash-key';

function openRepo() {
  const token = localStorage.getItem(KEY);
  return token ? new StashRepo(CONFIG.DATA_REPO, token) : null;
}

// Try the key before keeping it.
async function connect(token) {
  const repo = new StashRepo(CONFIG.DATA_REPO, token.trim());
  await repo.check();
  localStorage.setItem(KEY, repo.token);
  return repo;
}

// Only http(s) links may reach an href or src. Anything else becomes ''.
function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

// Android apps disagree about where the link goes: some use `url`, most bury it
// in `text`. Work out what was shared and shape it into a row.
function parseShare({ title = '', text = '', url = '' }) {
  title = title.trim();
  text = text.trim();
  let link = safeUrl(url.trim());
  if (!link) {
    const match = text.match(/https?:\/\/\S+/);
    if (match) {
      link = safeUrl(match[0].replace(/[)\]}>"'”’.,;!]+$/, ''));
      if (link) text = text.replace(match[0], ' ').trim();
    }
  } else {
    text = text.replace(url.trim(), ' ').trim();
  }

  if (!link) {
    const note = text || title;
    if (!note) return null;
    return { url: null, title: title || note.slice(0, 80), highlight: note, site_name: 'Note' };
  }

  const site = new URL(link).hostname.replace(/^www\./, '');
  // Chrome shares selected text in quotation marks, followed by the link.
  const quote = text.match(/^["“]([\s\S]+)["”]$/);
  return {
    url: link,
    title: title || (!quote && text) || site,
    excerpt: !quote && title && text && text !== title ? text : null,
    highlight: quote ? quote[1].trim() : null,
    site_name: site,
  };
}

// Shares wait here until GitHub confirms them, so being offline or signed out
// never loses one.
const Outbox = {
  key: 'stash-outbox',

  read() {
    try {
      return JSON.parse(localStorage.getItem(this.key)) || [];
    } catch {
      return [];
    }
  },

  write(items) {
    localStorage.setItem(this.key, JSON.stringify(items));
  },

  async add(item) {
    const row = await prepareSave(item);
    this.write([...this.read().filter((r) => r.id !== row.id), row]);
  },

  // Throws on the first failure; whatever is left stays queued.
  async flush(repo) {
    const done = [];
    for (const row of this.read()) {
      const { existed } = await repo.save(row);
      this.write(this.read().filter((r) => r.id !== row.id));
      done.push({ ...row, existed });
    }
    return done;
  },
};

// The library's copy on this device. A file's sha changes whenever its content
// does, so only new or edited files are ever downloaded again.
const Library = {
  open() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('stash', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('cache');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async store(mode, work) {
    const db = await this.open();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction('cache', mode);
        const req = work(tx.objectStore('cache'));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  },

  async cached() {
    return (await this.store('readonly', (s) => s.get('files'))) || new Map();
  },

  clear() {
    return this.store('readwrite', (s) => s.clear());
  },

  async sync(repo) {
    const old = await this.cached();
    const list = await repo.list();
    const fresh = await repo.readMany(list.map((f) => f.sha).filter((sha) => !old.has(sha)));
    const files = new Map();
    for (const { sha } of list) {
      const row = fresh.get(sha) || old.get(sha);
      if (row) files.set(sha, row);
    }
    await this.store('readwrite', (s) => s.put(files, 'files'));
    return [...files.values()];
  },
};
