// Turn a page's HTML into the columns Stash stores. No network, no database.
export function extractArticle(html, url, { parseHTML, Readability }) {
  const { document } = parseHTML(html);
  const meta = (name) =>
    document.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content')?.trim() || null;

  // Read these first: Readability rearranges the document.
  const found = {
    title: meta('og:title') || document.querySelector('title')?.textContent?.trim() || null,
    excerpt: meta('og:description') || meta('description'),
    image_url: meta('og:image'),
    site_name: meta('og:site_name') || new URL(url).hostname.replace(/^www\./, ''),
    author: meta('author'),
    content: null,
  };

  const article = new Readability(document).parse();
  if (article?.content) {
    const body = parseHTML(`<!DOCTYPE html><html><body>${article.content}</body></html>`).document;
    const blocks = [...body.querySelectorAll('p, h2, h3, h4, li, blockquote')]
      .filter((el) => !el.querySelector('p, li')) // avoid counting nested text twice
      .map((el) => el.textContent.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    found.content = (blocks.join('\n\n') || article.textContent?.trim() || '').slice(0, 200_000) || null;
    found.author ||= article.byline || null;
    found.excerpt ||= article.excerpt || null;
  }
  return found;
}

// Refuse addresses that point inside a private network.
export function isPublicUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (url.port || url.username) return false;
  const host = url.hostname;
  if (host.startsWith('[') || /^[\d.]+$/.test(host)) return false; // bare IP addresses
  return host.includes('.') && !/\.(local|internal|localhost)$/.test(host);
}
