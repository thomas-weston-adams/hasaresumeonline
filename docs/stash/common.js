// Shared by the main app (index.html) and the share page (save.html).

function createStashClient() {
  return window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY, {
    auth: { flowType: 'pkce', storageKey: 'stash-session' },
  });
}

function signInWithGoogle(client, page) {
  return client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: new URL(page, location.href).href },
  });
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

// Shares wait here until the database confirms them, so being offline or
// signed out never loses one. Each has a fixed id, so retrying can't duplicate.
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

  add(item) {
    const row = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...item };
    this.write([...this.read(), row]);
    return row;
  },

  // Returns the rows that were saved. Throws on the first failure; what is left stays queued.
  async flush(client) {
    const saved = [];
    for (const row of this.read()) {
      const { error } = await client.from('saves').insert(row);
      if (error && error.code !== '23505') throw new Error(error.message);
      this.write(this.read().filter((r) => r.id !== row.id));
      saved.push(row);
    }
    return saved;
  },
};

// Ask the server to fetch the article text. The link is already saved, so
// failure here (a paywall, a site that blocks robots) costs only the full text.
async function enrich(client, rows) {
  await Promise.allSettled(
    rows
      .filter((r) => r.url && !r.highlight)
      .map((r) => client.functions.invoke('enrich', { body: { id: r.id } }))
  );
}
