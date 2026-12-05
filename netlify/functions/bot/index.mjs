// telegram-ai-bot-lite — a minimal, free AI chatbot for Telegram on Netlify Functions.
// Text chat only: Google Gemini (free tier) first, Groq as automatic fallback.
// Stateless: each message is answered on its own (no memory, no database).
// Settings come from environment variables — see .env.example and README.md.

const env = process.env;

const SYSTEM_PROMPT = () =>
  env.SYSTEM_PROMPT ||
  "You are a helpful, friendly assistant in a Telegram chat. Answer clearly and concisely, in the same language the user writes in.";
const MAX_TOKENS = () => Number(env.MAX_OUTPUT_TOKENS) || 1024;
const GEMINI_MODEL = () => env.GEMINI_MODEL || "gemini-3.5-flash";
const GROQ_MODEL = () => env.GROQ_MODEL || "openai/gpt-oss-120b";
const PRIVATE_ONLY = () => !/^(0|false|no|off)$/i.test(env.PRIVATE_CHATS_ONLY || "");

const HELP =
  "Just send me a message and I'll answer.\n\n" +
  "/start — welcome message\n/help — this help\n\n" +
  "This is the free Lite bot: text chat only, no memory between messages.";

// ---------- HTTP entry ----------
export default async function handler(request) {
  const url = new URL(request.url);

  // One-time setup: registers the webhook and the command menu.
  // Open https://YOUR-SITE.netlify.app/_setup?key=YOUR_TELEGRAM_WEBHOOK_SECRET once.
  if (request.method === "GET" && url.pathname === "/_setup") {
    if (!(await safeEqual(url.searchParams.get("key") || "", env.TELEGRAM_WEBHOOK_SECRET || "")))
      return new Response("Forbidden", { status: 403 });
    await tg("setMyCommands", {
      commands: [
        { command: "start", description: "Welcome message" },
        { command: "help", description: "How to use this bot" }
      ]
    });
    const r = await tg("setWebhook", {
      url: url.origin + "/",
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
      drop_pending_updates: true,
      allowed_updates: ["message"]
    });
    return Response.json(r);
  }

  if (request.method === "GET") return new Response("bot is running");
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405 });

  // Only Telegram knows the secret token we registered with setWebhook.
  if (!(await safeEqual(request.headers.get("X-Telegram-Bot-Api-Secret-Token") || "", env.TELEGRAM_WEBHOOK_SECRET || "")))
    return new Response("Forbidden", { status: 403 });

  let update;
  try { update = await request.json(); } catch { return new Response("Bad Request", { status: 400 }); }
  try { await handleUpdate(update); } catch (e) { log("handleUpdate", e && e.stack ? e.stack : e); }
  // Always answer 200 so Telegram doesn't retry the same update.
  return new Response("ok");
}

export const config = { path: "/*" };

// ---------- update handling ----------
export async function handleUpdate(update) {
  const msg = update && update.message;
  if (!msg || !msg.chat) return;
  if (PRIVATE_ONLY() && msg.chat.type !== "private") return;
  const chatId = msg.chat.id;

  if (typeof msg.text !== "string") {
    return tg("sendMessage", { chat_id: chatId, text: "I can only read text messages in the Lite version." });
  }
  const text = msg.text.trim();
  if (!text) return;

  if (text.startsWith("/")) {
    const cmd = text.split(/[\s@]/)[0].toLowerCase();
    if (cmd === "/start") {
      const name = (msg.from && msg.from.first_name) || "there";
      return tg("sendMessage", { chat_id: chatId, text: `Hi ${name}! 👋\n\n` + HELP });
    }
    if (cmd === "/help") return tg("sendMessage", { chat_id: chatId, text: HELP });
    return tg("sendMessage", { chat_id: chatId, text: "Unknown command. Send /help." });
  }

  await tg("sendChatAction", { chat_id: chatId, action: "typing" });
  let reply;
  try {
    reply = await generate(text.slice(0, 8000));
  } catch (e) {
    log("generate", e);
    reply = "Sorry, the AI service is busy right now. Please try again in a minute.";
  }
  for (const part of splitText(reply)) await tg("sendMessage", { chat_id: chatId, text: part });
}

// ---------- AI: Gemini first, Groq fallback ----------
export async function generate(text) {
  const providers = [];
  if (env.GEMINI_API_KEY) providers.push(["gemini", askGemini]);
  if (env.GROQ_API_KEY) providers.push(["groq", askGroq]);
  if (!providers.length) throw new Error("set GEMINI_API_KEY and/or GROQ_API_KEY");
  let lastErr;
  for (const [name, fn] of providers) {
    try {
      const out = (await fn(text)).trim();
      if (out) return out;
      lastErr = new Error(name + ": empty response");
    } catch (e) {
      lastErr = e;
      log("fallback:" + name, e);
    }
  }
  throw lastErr;
}

async function askGemini(text) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL()}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT() }] },
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { maxOutputTokens: Math.max(MAX_TOKENS(), 2048) }
    }),
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`gemini http ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  return parts.map((p) => p.text || "").join("");
}

async function askGroq(text) {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + env.GROQ_API_KEY },
    body: JSON.stringify({
      model: GROQ_MODEL(),
      messages: [{ role: "system", content: SYSTEM_PROMPT() }, { role: "user", content: text }],
      max_tokens: MAX_TOKENS(),
      temperature: 0.7
    }),
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`groq http ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const c = data.choices && data.choices[0];
  return (c && c.message && typeof c.message.content === "string" && c.message.content) || "";
}

// ---------- helpers ----------
async function tg(method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) log("telegram:" + method, data.description || res.status);
  return data;
}

// Constant-time comparison of two strings (via SHA-256), false if the secret is unset.
async function safeEqual(a, b) {
  if (!b) return false;
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b))
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// Telegram messages are limited to 4096 characters.
export function splitText(text, limit = 4000) {
  const chunks = [];
  let rest = text;
  while (rest.length > limit) {
    let cut = rest.lastIndexOf("\n", limit);
    if (cut < limit * 0.5) cut = rest.lastIndexOf(" ", limit);
    if (cut < limit * 0.5) cut = limit;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\s+/, "");
  }
  if (rest) chunks.push(rest);
  return chunks;
}

function log(where, error) {
  console.log(JSON.stringify({ where, error: String(error).slice(0, 400) }));
}
