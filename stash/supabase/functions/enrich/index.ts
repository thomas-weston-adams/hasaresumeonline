// Given the id of a saved link, fetch the page and fill in its text.
// Works entirely with the caller's own token, so the database rules decide
// what it may touch. It never uses the service-role key.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { parseHTML } from "npm:linkedom@0.18.15";
import { Readability } from "npm:@mozilla/readability@0.6.0";
import { extractArticle, isPublicUrl } from "./extract.js";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MAX_BYTES = 5_000_000;

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

// Follow redirects by hand so that each hop is checked.
async function fetchPage(start: string) {
  let url = start;
  const signal = AbortSignal.timeout(15_000);
  for (let hop = 0; hop < 6; hop++) {
    if (!isPublicUrl(url)) throw new Error("Address not allowed");
    const res = await fetch(url, {
      redirect: "manual",
      signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Stash)", Accept: "text/html" },
    });
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) {
      await res.body?.cancel();
      url = new URL(next, url).href;
      continue;
    }
    if (!res.ok) throw new Error(`Site answered ${res.status}`);
    if (!res.headers.get("content-type")?.includes("html")) throw new Error("Not a web page");

    const decoder = new TextDecoder();
    let html = "";
    let size = 0;
    for await (const chunk of res.body!) {
      size += chunk.length;
      if (size > MAX_BYTES) throw new Error("Page too large");
      html += decoder.decode(chunk, { stream: true });
    }
    return { html, url };
  }
  throw new Error("Too many redirects");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user } } = await db.auth.getUser(authorization.replace(/^Bearer /, ""));
    if (!user) return reply(401, { error: "Sign in first" });

    const { id } = await req.json();
    const { data: save } = await db.from("saves").select("url,title,site_name,excerpt").eq("id", id).maybeSingle();
    if (!save?.url) return reply(404, { error: "No such link" });

    const page = await fetchPage(save.url);
    const found = extractArticle(page.html, page.url, { parseHTML, Readability });
    const changes = Object.fromEntries(Object.entries(found).filter(([, value]) => value));

    const { error } = await db.from("saves").update(changes).eq("id", id).is("content", null);
    if (error) throw error;
    return reply(200, { success: true });
  } catch (err) {
    return reply(422, { error: (err as Error).message });
  }
});
