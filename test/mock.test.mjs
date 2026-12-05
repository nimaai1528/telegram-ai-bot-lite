// Offline test: mocks fetch (Telegram + Gemini + Groq) and sends fake webhook updates.
// Run: npm test   (no network, no real keys needed)
import assert from "node:assert/strict";

process.env.TELEGRAM_BOT_TOKEN = "TEST_TOKEN";
process.env.TELEGRAM_WEBHOOK_SECRET = "test-secret";
process.env.GEMINI_API_KEY = "test-gemini";
process.env.GROQ_API_KEY = "test-groq";

const calls = [];
let geminiFails = false;
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  const body = opts.body ? JSON.parse(opts.body) : null;
  calls.push({ url, body });
  if (url.includes("api.telegram.org")) return Response.json({ ok: true, result: {} });
  if (url.includes("generativelanguage.googleapis.com")) {
    if (geminiFails) return new Response("quota exceeded", { status: 429 });
    return Response.json({ candidates: [{ content: { parts: [{ text: "Hello from Gemini" }] } }] });
  }
  if (url.includes("api.groq.com")) return Response.json({ choices: [{ message: { content: "Hello from Groq" } }] });
  throw new Error("unexpected fetch " + url);
};

const { default: handler } = await import("../netlify/functions/bot/index.mjs");

const update = (text) => ({ update_id: 1, message: { message_id: 1, chat: { id: 42, type: "private" }, from: { id: 42, first_name: "Ada" }, text } });
const post = (u, secret = "test-secret") =>
  handler(new Request("https://example.netlify.app/", { method: "POST", headers: { "content-type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret }, body: JSON.stringify(u) }));
const sent = () => calls.filter((c) => c.url.endsWith("/sendMessage")).map((c) => c.body);

// 1) A text update is answered with Gemini's reply.
let res = await post(update("Hi bot"));
assert.equal(res.status, 200);
assert.deepEqual(sent().at(-1), { chat_id: 42, text: "Hello from Gemini" });
console.log("ok - text update answered by Gemini");

// 2) Gemini fails → Groq fallback answers.
calls.length = 0; geminiFails = true;
await post(update("Hi again"));
assert.equal(sent().at(-1).text, "Hello from Groq");
console.log("ok - Groq fallback when Gemini fails");
geminiFails = false;

// 3) /start greets the user by name.
calls.length = 0;
await post(update("/start"));
assert.match(sent().at(-1).text, /^Hi Ada!/);
console.log("ok - /start command");

// 4) Wrong secret is rejected and nothing is sent.
calls.length = 0;
res = await post(update("hack"), "wrong");
assert.equal(res.status, 403);
assert.equal(calls.length, 0);
console.log("ok - wrong webhook secret rejected");

console.log("all tests passed");
