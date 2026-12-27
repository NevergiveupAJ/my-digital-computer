# My Digital Computer: rules for AI helpers

The owner is Jonathan (GitHub: NevergiveupAJ). He isn't a programmer and works from an iPhone. Keep replies short and in plain words.

**ChatGPT (Codex)** and **Claude** both work on this project, and Jonathan can give either one a job. You can't talk to each other, so GitHub is the shared memory: branches, commits and pull requests.

## How to work

1. Get the newest `main`. Read the last 15 commits and any open pull requests. If someone is already changing the same thing, stop and tell Jonathan.
2. Do what Jonathan asked, and only that. One job = one branch from `main`, named `chatgpt/<short-name>` or `claude/<short-name>`.
3. Test it. If a test can't run in your workspace, say so. Never claim it passed.
4. Open a pull request into `main`. Say in plain words what changed, what you tested, what to try on a phone, and anything unfinished.
5. `main` is live. Don't push to it or merge unless Jonathan says to put that change live.

## Never

- Put passwords, API keys or private details in this repo. **It is public.**
- Force-push, or delete or undo someone else's work.
- Rename or clear the browser storage (IndexedDB, settings). Jonathan's saved files live only there.
- Move files into folders. Everything stays in one folder so he can upload from his iPhone.

## About this project

- A virtual computer that runs in Safari, in plain HTML, CSS and JavaScript. No build step, and it must stay free to run. `README.md` says what each file does.
- Live at https://nevergiveupaj.github.io/my-digital-computer/ (GitHub Pages).
- When you add a file the app needs, load it in `index.html` and add it to `FILES` in `sw.js`, or it won't work offline.
- `MY_DIGITAL_COMPUTER.zip` and `old-version-1.html` are old copies. Don't edit them.
- Check it at iPhone size, with touch.
