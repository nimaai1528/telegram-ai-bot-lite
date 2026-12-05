# Telegram AI Bot Lite

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Node.js >=18](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)](package.json)
[![Dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)
[![Runs on Netlify Functions](https://img.shields.io/badge/runs%20on-Netlify%20Functions-00C7B7?logo=netlify&logoColor=white)](https://docs.netlify.com/functions/overview/)

A free, minimal AI chatbot for Telegram that runs on **Netlify Functions** — no server, no database, no dependencies.

- 💬 **Text chat** powered by **Google Gemini** (free tier)
- 🔁 **Automatic fallback to Groq** when Gemini is rate-limited or down
- ⚡ **Serverless webhook** on Netlify's free plan
- 🔒 Webhook protected by Telegram's secret token
- 📦 One file (`netlify/functions/bot/index.mjs`), zero npm packages

**Live demo:** [@nimaaaai_bot](https://t.me/nimaaaai_bot)

> **Note:** the demo bot runs the **Pro** version. Text chat with Gemini → Groq fallback is what this Lite code does; the demo's extras (memory, images, photos, voice, model switcher) are not in this repo. See [Lite vs Pro](#want-more).

---

## 10-minute setup

You need: a Telegram account, a free [Netlify](https://www.netlify.com/) account, and a GitHub account.

### 1. Create the bot (1 min)
Open [@BotFather](https://t.me/BotFather) in Telegram, send `/newbot`, follow the prompts, and copy the **bot token**.

### 2. Get free AI keys (3 min)
- **Gemini:** https://aistudio.google.com/apikey → *Create API key*
- **Groq (fallback, recommended):** https://console.groq.com/keys → *Create API Key*

One key is enough; both makes the bot more reliable.

### 3. Deploy to Netlify (3 min)
1. Click **Use this template** (or fork) to copy this repo to your GitHub.
2. In Netlify: **Add new site → Import an existing project → GitHub** → pick your copy. Leave build settings as they are and deploy.
3. Go to **Site configuration → Environment variables** and add:

| Variable | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | token from BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | any long random string, e.g. `my_s3cret-abc123xyz` (letters, digits, `_`, `-`) |
| `GEMINI_API_KEY` | your Gemini key |
| `GROQ_API_KEY` | your Groq key (optional) |

4. **Deploys → Trigger deploy → Deploy site** so the new variables take effect.

### 4. Connect Telegram to your site (1 min)
Open this URL once in your browser (use your own site name and secret):

```
https://YOUR-SITE.netlify.app/_setup?key=YOUR_TELEGRAM_WEBHOOK_SECRET
```

You should see `{"ok":true,"result":true,"description":"Webhook was set"}`.

### 5. Chat
Open your bot in Telegram, press **Start**, and send a message. Done. 🎉

---

## Configuration

All optional except the first two. See [`.env.example`](.env.example).

| Variable | Default | What it does |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | — | **Required.** Bot token |
| `TELEGRAM_WEBHOOK_SECRET` | — | **Required.** Protects the webhook and `/_setup` |
| `GEMINI_API_KEY` | — | Gemini key (tried first) |
| `GROQ_API_KEY` | — | Groq key (fallback) |
| `GEMINI_MODEL` | `gemini-3.5-flash` | Any Gemini model ID available to your key |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Any Groq model ID |
| `SYSTEM_PROMPT` | friendly assistant | The bot's personality and rules |
| `MAX_OUTPUT_TOKENS` | `1024` | Max answer length |
| `PRIVATE_CHATS_ONLY` | `true` | Ignore groups and channels |

## Test locally (no keys, no network)

```bash
npm test
```

The test mocks Telegram, Gemini and Groq, sends fake webhook updates, and checks that a text message gets an answer, that Groq takes over when Gemini fails, and that requests with a wrong secret are rejected.

## How it works

```
Telegram ──POST update──▶ Netlify Function (index.mjs)
                              │ checks secret header
                              ├─▶ Gemini  ──(error/empty)──▶ Groq
                              ◀── answer
Telegram ◀──sendMessage──────┘
```

The Lite bot is **stateless**: each message is answered on its own, with no memory of earlier messages.

## Troubleshooting

- **Bot doesn't answer:** re-open the `/_setup` URL and check it says `"Webhook was set"`. Make sure you redeployed after adding variables.
- **`Forbidden` on `/_setup`:** the `key` in the URL doesn't match `TELEGRAM_WEBHOOK_SECRET`.
- **"AI service is busy":** both providers failed. Check your keys, or look at **Netlify → Logs → Functions** for the error.

---

## Want more?

**Telegram AI Bot Pro** builds on this with:

- 🧠 **Conversation memory** (Upstash Redis)
- 🎨 **Image generation** (`/image`)
- 🖼️ **Photo understanding** — send a photo and ask about it
- 🎤 **Voice notes** — speak instead of typing
- 🔀 **Model switcher** with more free models (incl. OpenRouter)
- 👑 **Admin panel** — user stats, user list, direct messages
- 🌐 English & Persian interface

👉 **Get it at https://nimaco.biz.id/** · try it live: [@nimaaaai_bot](https://t.me/nimaaaai_bot)

## Contributing

Issues and small pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) — free for personal and commercial use.
