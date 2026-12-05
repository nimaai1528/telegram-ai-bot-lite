# Changelog

All notable changes to this project are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- `CHANGELOG.md`, `CONTRIBUTING.md` and GitHub issue templates (bug report, feature request).
- Badge row in the README (license, Node version, dependencies, Netlify).

### Changed
- README: clearer note that the public demo bot runs the Pro version, so its extra features are not part of this Lite code.

## [1.0.0] - 2026-12-05

### Added
- First public release.
- Netlify Function webhook (`netlify/functions/bot/index.mjs`), zero npm dependencies.
- Text chat via Google Gemini, with automatic fallback to Groq on errors, rate limits or empty answers.
- Webhook protected by Telegram's secret-token header; `/_setup` endpoint to register the webhook.
- Configurable models, system prompt, max output tokens, and private-chats-only mode.
- Offline mock test (`npm test`) covering the Gemini answer, Groq fallback, `/start`, and secret rejection.

[Unreleased]: https://github.com/nimaai1528/telegram-ai-bot-lite/compare/db6a934...HEAD
[1.0.0]: https://github.com/nimaai1528/telegram-ai-bot-lite/commit/db6a934
