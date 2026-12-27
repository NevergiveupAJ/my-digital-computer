# My Digital Computer (version 2)

A virtual computer that runs in Safari on your iPhone. Free, no accounts needed to use it, works offline.

## Put it online with your iPhone (free)

1. In the Files app, tap the ZIP. It turns into a folder.
2. In Safari, open github.com/new and sign in. Name it `my-digital-computer`, choose **Public**, turn **Add README** on, tap **Create repository**.
3. Open `github.com/NevergiveupAJ/my-digital-computer/upload/main`. Tap **choose your files**, open the folder, tap **•••**, **Select**, choose every file, tap **Open**.
4. When all the files are listed, scroll down and tap **Commit changes**.
5. Open `github.com/NevergiveupAJ/my-digital-computer/settings/pages`. Under Branch choose **main** and **/ (root)**, then **Save**.
6. Wait about 2 minutes. Open `https://nevergiveupaj.github.io/my-digital-computer/` in Safari.
7. Tap **Share**, then **Add to Home Screen**. Always open it from that icon.

Do step 7 **before** you make files. Safari and the Home Screen app keep separate storage. (To move files between them: Settings > Backup and storage.)

## To update it later

Upload the changed files the same way (step 3). Your saved files are not touched. Make a backup first anyway.

## Which file does what

| File | Job |
|---|---|
| index.html | The page that loads everything |
| style.css | Colors, sizes, layout |
| core.js | Helpers, icons, menus, pop-up boxes, press-and-hold |
| storage.js | The hard drive (IndexedDB), settings, users |
| zip.js | ZIP files, backup and restore |
| windows.js | Moving, resizing and snapping windows |
| runner.js | Runs the apps you make, in a sealed box |
| app-files.js, app-notepad.js, app-media.js, app-tools.js, app-browser.js, app-code.js, app-terminal.js, app-ai.js, app-settings.js | The apps |
| desktop.js | Desktop, taskbar, Start, lock screen, start-up |
| sw.js | Works without internet |
| manifest.webmanifest, icon-*.png | Home Screen name and icon |
| old-version-1.html | Your first version, kept safe. Still works |

All files sit in one folder on purpose: an iPhone cannot upload folders to GitHub.

## Honest limits

- It is a web page that acts like a computer. It cannot run Windows or Mac programs.
- Terminal controls this virtual computer only. It cannot reach the iPhone's own system.
- Many websites refuse to open inside another page. Those open in a normal Safari tab.
- INFINITY AI is a helper with a fixed list of commands until you connect a free key (Groq, Google Gemini or OpenRouter).
- Safari does not share battery level, Wi-Fi name, or processor use.
- Files live only in this browser on this device. If you delete the website data or the app, they are gone. Make backups.
- A PIN hides the desktop. It does not encrypt files.
