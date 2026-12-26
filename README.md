# QuietPlay for YouTube

QuietPlay is a Manifest V3 extension for desktop Chrome. It blocks requests to known ad services, hides sponsored cards, and clicks YouTube’s **Skip** button when it becomes available. While a detected ad is playing, QuietPlay can mute it and try to play it at 4× speed.

Some video ads still play. YouTube can change its player controls or reject a skip or speed change. QuietPlay does not skip sponsorships recorded into a creator’s video.

## Install locally

Use Chrome 103 or later. The extension runs directly from this folder without a build step.

1. If you have a ZIP, extract it to a folder you can keep on your computer.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the folder containing [manifest.json](manifest.json).
4. Refresh any open [YouTube](https://www.youtube.com/) tabs.
5. Open **Extensions → QuietPlay for YouTube** on a YouTube tab. Look for **Connected to YouTube** or **Video ad detected** in the popup.

Keep the folder in place while the extension is installed. After changing the source files, click **Reload** on the extension card and refresh YouTube.

## Controls

All four switches are on by default. The browser saves your choices locally.

| Switch | What it does |
| --- | --- |
| **Protection** | Controls network filtering and all three features below. Turning it off pauses QuietPlay across YouTube tabs. |
| **Auto-skip ads** | Looks for a visible, enabled Skip button inside a player showing an ad. It cannot make an unavailable button appear. |
| **Mute & speed up** | Temporarily mutes a detected video ad and tries to raise playback speed to 4×. When the ad ends, QuietPlay restores the settings it changed unless you or the player changed them again. |
| **Hide sponsored cards** | Hides recognized ad placements in feeds, search results, and beside the player. |

**Skipped on this page** is an estimate. QuietPlay counts a skip when the player leaves its ad state within 1.5 seconds of an automatic click. The count resets on a full page reload. Blocked requests and hidden cards do not increase it.

## Privacy and permissions

- **YouTube page access** lets [content.js](content.js) inspect player state and operate playback controls. The page script and [hide.css](hide.css) run on `https://www.youtube.com/*`.
- **`declarativeNetRequest`** lets Chrome apply [rules.json](rules.json) to requests initiated by YouTube. The rules target four advertising domains and YouTube’s `/pagead/` path. They exclude top-level navigation.
- **`storage`** saves the four switch settings in local browser storage. The skip counter stays in page memory. QuietPlay has no analytics or external server.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| **Open or refresh YouTube to see activity** | Open a desktop YouTube tab, refresh it, and check that Chrome allows QuietPlay to run on the site. |
| **OFF** on the toolbar icon | Turn on **Protection** in the popup. |
| **!** on the toolbar icon | QuietPlay could not sync its network rules. Reload the extension in Chrome and refresh YouTube. |
| Playback stalls or behaves unexpectedly | Turn off **Protection** and refresh the page. If playback recovers, re-enable protection and try the individual controls one at a time. |

To uninstall, open `chrome://extensions`, find **QuietPlay for YouTube**, and choose **Remove**.
