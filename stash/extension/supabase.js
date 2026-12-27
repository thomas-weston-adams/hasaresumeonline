// Minimal Supabase client: Google sign-in, token refresh, insert and select.
class SupabaseClient {
  constructor(url, key) {
    this.url = url;
    this.key = key;
    this.refreshing = null;
  }

  async session() {
    return (await chrome.storage.local.get('session')).session || null;
  }

  async requestToken(grantType, body) {
    const res = await fetch(`${this.url}/auth/v1/token?grant_type=${grantType}`, {
      method: 'POST',
      headers: { apikey: this.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.msg || data.error_description || 'Sign-in failed');
      err.status = res.status;
      throw err;
    }
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + data.expires_in * 1000,
    };
    await chrome.storage.local.set({ session });
    return session;
  }

  // OAuth with PKCE: the code that comes back is useless without `verifier`.
  async signInWithGoogle() {
    const base64url = (bytes) =>
      btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));

    const url = new URL(`${this.url}/auth/v1/authorize`);
    url.search = new URLSearchParams({
      provider: 'google',
      redirect_to: chrome.identity.getRedirectURL(),
      code_challenge: base64url(new Uint8Array(digest)),
      code_challenge_method: 's256',
    });

    const result = await chrome.identity.launchWebAuthFlow({ url: url.href, interactive: true });
    const params = new URL(result).searchParams;
    if (!params.get('code')) {
      throw new Error(params.get('error_description') || 'Sign-in was cancelled');
    }
    await this.requestToken('pkce', { auth_code: params.get('code'), code_verifier: verifier });
  }

  async signOut() {
    const session = await this.session();
    await chrome.storage.local.remove('session');
    if (session) {
      await fetch(`${this.url}/auth/v1/logout?scope=local`, {
        method: 'POST',
        headers: { apikey: this.key, Authorization: `Bearer ${session.access_token}` },
      }).catch(() => {});
    }
  }

  // Refresh tokens work once, so simultaneous callers must share one refresh.
  async accessToken() {
    const session = await this.session();
    if (!session) throw new Error('Sign in first: click the Stash icon');
    if (session.expires_at > Date.now() + 60_000) return session.access_token;

    this.refreshing ??= this.requestToken('refresh_token', { refresh_token: session.refresh_token })
      .finally(() => { this.refreshing = null; });
    try {
      return (await this.refreshing).access_token;
    } catch (err) {
      if (err.status >= 400 && err.status < 500 && err.status !== 429) {
        await chrome.storage.local.remove('session');
        throw new Error('Signed out: click the Stash icon to sign in');
      }
      throw err;
    }
  }

  async rest(path, options = {}) {
    const res = await fetch(`${this.url}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: this.key,
        Authorization: `Bearer ${await this.accessToken()}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Server error ${res.status}`);
    }
    return res;
  }

  insert(table, row) {
    return this.rest(table, {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    });
  }

  async select(path) {
    return (await this.rest(path)).json();
  }
}
