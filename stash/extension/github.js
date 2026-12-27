// Saves live in a private GitHub repo, one JSON file each: saves/<id>.json
// The web app and the extension both use this file. The copy in
// stash/extension/ must match the one in docs/stash/.

const MAX_CONTENT = 200_000;
const TRACKING = /^(utm_\w+|fbclid|gclid|igshid|igsh|mc_eid)$/;

// Drop tracking junk, so the same page shared from two apps is one save.
function cleanUrl(value) {
  const url = new URL(value);
  for (const name of [...url.searchParams.keys()]) {
    if (TRACKING.test(name)) url.searchParams.delete(name);
  }
  if (/(^|\.)(youtube\.com|youtu\.be)$/.test(url.hostname)) url.searchParams.delete('si');
  url.hash = url.hash.replace(/:~:text=.*$/, '');
  return url.href.replace(/#$/, '');
}

// The id comes from what was saved. Retrying, or saving the same thing from
// another device, lands on the same file instead of making a second one.
async function prepareSave(row) {
  const url = row.url ? cleanUrl(row.url) : null;
  const seed = JSON.stringify([url || row.title, row.highlight || '']);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed));
  const id = [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return {
    id,
    created_at: new Date().toISOString(),
    ...row,
    url,
    content: row.content?.slice(0, MAX_CONTENT) || null,
  };
}

function toBase64(text) {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(base64) {
  const binary = atob(base64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

class StashRepo {
  constructor(repo, token) {
    this.repo = repo;
    this.token = token;
  }

  async request(path, { method = 'GET', body } = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
      method,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body && JSON.stringify(body),
    });
    if (res.ok) return res.json();
    const detail = (await res.json().catch(() => ({}))).message || '';
    const limited = res.status === 429 || /rate limit/i.test(detail);
    const err = new Error(
      res.status === 401 ? 'GitHub no longer accepts this key. Sign out and paste a new one'
      : limited ? 'GitHub asked us to slow down. Try again in a few minutes'
      : res.status === 403 ? 'This key needs Contents set to "Read and write"'
      : detail || `GitHub answered ${res.status}`
    );
    err.status = res.status;
    throw err;
  }

  api(path, options) {
    return this.request(`/repos/${this.repo}${path}`, options);
  }

  // Does this key open the repo, and is the repo still private?
  async check() {
    let info;
    try {
      info = await this.api('');
    } catch (err) {
      if (err.status === 401) throw new Error("GitHub doesn't recognize that key");
      if (err.status === 404) throw new Error(`That key can't open ${this.repo}`);
      throw err;
    }
    if (!info.private) throw new Error(`${this.repo} is public. Make it private first`);
  }

  // Two devices saving at once collide with a 409. Wait a moment and go again.
  async retry(work) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await work();
      } catch (err) {
        if (err.status !== 409 || attempt === 4) throw err;
        await new Promise((r) => setTimeout(r, 300 * 2 ** attempt + Math.random() * 300));
      }
    }
  }

  file(id) {
    return `/contents/saves/${id}.json`;
  }

  async get(id) {
    const { content, sha } = await this.api(this.file(id));
    return { row: JSON.parse(fromBase64(content)), sha };
  }

  put(row, message, sha) {
    const content = toBase64(JSON.stringify(row, null, 1));
    return this.api(this.file(row.id), { method: 'PUT', body: { message, content, sha } });
  }

  // Takes a row from prepareSave. Says whether it was already there.
  async save(row) {
    const needsText = row.url && !row.highlight && !row.content;
    try {
      // "[fetch]" tells the repo's job to go and get the article text.
      await this.retry(() => this.put(row, needsText ? 'Save link [fetch]' : 'Save'));
      return { existed: false };
    } catch (err) {
      if (err.status !== 422) throw err; // 422: the file is already there
    }
    if (row.content) {
      await this.update(row.id, (old) => (old.content ? {} : { ...row, created_at: old.created_at }));
    } else {
      await this.get(row.id); // make sure 422 meant what we think
    }
    return { existed: true };
  }

  update(id, change) {
    return this.retry(async () => {
      const { row, sha } = await this.get(id);
      const changes = typeof change === 'function' ? change(row) : change;
      if (Object.keys(changes).length) await this.put({ ...row, ...changes }, 'Update', sha);
      return { ...row, ...changes };
    });
  }

  remove(id) {
    return this.retry(async () => {
      const { sha } = await this.get(id);
      await this.api(this.file(id), { method: 'DELETE', body: { message: 'Delete', sha } });
    });
  }

  // Many files in one commit, adding or deleting. Used for Kindle.
  commit(message, entries) {
    return this.retry(async () => {
      const head = (await this.api('/git/ref/heads/main')).object.sha;
      const base = (await this.api(`/git/commits/${head}`)).tree.sha;
      const tree = await this.api('/git/trees', { method: 'POST', body: { base_tree: base, tree: entries } });
      const commit = await this.api('/git/commits', {
        method: 'POST',
        body: { message, tree: tree.sha, parents: [head] },
      });
      try {
        await this.api('/git/refs/heads/main', { method: 'PATCH', body: { sha: commit.sha } });
      } catch (err) {
        if (err.status === 422) err.status = 409; // someone saved in between
        throw err;
      }
    });
  }

  entry(id, row) {
    const file = { path: `saves/${id}.json`, mode: '100644', type: 'blob' };
    return row ? { ...file, content: JSON.stringify(row, null, 1) } : { ...file, sha: null };
  }

  async list() {
    const { tree } = await this.api('/git/trees/main?recursive=1');
    return tree
      .filter((f) => f.type === 'blob' && /^saves\/\w+\.json$/.test(f.path))
      .map((f) => ({ id: f.path.slice(6, -5), sha: f.sha }));
  }

  // Fifty files per request where GitHub allows it, one at a time where not.
  async readMany(shas) {
    const found = new Map();
    for (let i = 0; i < shas.length; i += 50) {
      const batch = shas.slice(i, i + 50);
      const [owner, name] = this.repo.split('/');
      const fields = batch.map((sha, n) => `f${n}: object(oid: "${sha}") { ... on Blob { text isTruncated } }`);
      const query = `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${fields.join(' ')} } }`;
      const answer = await this.request('/graphql', { method: 'POST', body: { query, variables: { owner, name } } })
        .catch(() => null);
      await Promise.all(batch.map(async (sha, n) => {
        const blob = answer?.data?.repository?.[`f${n}`];
        const text = blob?.text && !blob.isTruncated
          ? blob.text
          : fromBase64((await this.api(`/git/blobs/${sha}`)).content);
        try {
          found.set(sha, JSON.parse(text));
        } catch {
          console.error('Skipping a file that is not valid JSON:', sha);
        }
      }));
    }
    return found;
  }
}
