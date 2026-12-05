# Contributing

Thanks for helping improve Telegram AI Bot Lite! Bug reports, docs fixes and small, focused pull requests are all welcome.

## Ground rules

- **Keep it zero-dependency.** The bot is one file using only Node's built-ins and `fetch`. Please don't add npm packages.
- **Keep it small.** Lite is meant to be easy to read in one sitting. Larger features (memory, images, voice, admin tools) are out of scope here.
- **Never commit secrets.** No real bot tokens, API keys or `.env` files. Use `.env.example` for new variables.

## Reporting a bug

Open an issue with the **Bug report** template and include:

- what you did and what you expected,
- the error from **Netlify → Logs → Functions** (remove tokens and keys first),
- which providers you configured (Gemini, Groq or both) and any non-default model IDs.

## Making a change

1. Fork the repo and create a branch: `git checkout -b fix/short-description`.
2. Make your change in `netlify/functions/bot/index.mjs` (and `README.md` / `.env.example` if you add or change a setting).
3. Run the checks — they need no keys and no network:

   ```bash
   npm run check
   npm test
   ```

4. If behaviour changes, add or update a case in `test/mock.test.mjs`.
5. Add a line under **Unreleased** in `CHANGELOG.md`.
6. Open a pull request describing what changed and why.

## Code style

- Modern JavaScript (ES modules, `async`/`await`), Node 18+.
- Two-space indentation, double quotes, semicolons — match the surrounding code.
- Log errors as one-line JSON (see the existing `log()` helper) so they're readable in Netlify's logs.

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
