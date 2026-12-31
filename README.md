# jxyytf's Repo — a source for [jinsb](https://github.com/34306/jinsb)

A hostable jinsb source. First tweak: **VideoLockscreen**, a looping video behind the lock screen.

## Add it to the app

In jinsb → **Sources** tab, add this address:

```
https://raw.githubusercontent.com/JayyBG/jinsb-cooltweaks/main/
```

The app appends `repo.json` itself. (GitHub Pages works too if you enable it: `https://jayybg.github.io/jinsb-cooltweaks/`.)

## VideoLockscreen — how to use

Install **VideoLockscreen** from the source, enable it in the **Tweaks** tab, then inject / respring.
Settings: which video, where to show it (lock / home / both), fit, darken %, and sound (off by default).
Keep the clip small and short — it loops. A 3–10 s 1080p H.264 clip is ideal.

### Pick a video from your gallery

1. Open **Photos** and pick a video.
2. **Share** → **Save to Files** → **On My iPhone → jinsb** → Save.
3. In the tweak's settings leave **Video file** blank — the newest video in the folder is used automatically.
   (Add a newer one anytime and it switches within a second. Or type an exact file name / absolute path to pin one.)

**One-tap Shortcut (optional).** Make a Shortcut so it's two taps from the share sheet:

- New Shortcut → add **Save File**.
- In Save File: turn **Ask Where to Save** off, set the destination folder to **On My iPhone → jinsb**, turn **Overwrite If File Exists** on.
- Tap the shortcut's ⓘ → **Show in Share Sheet**, accept **Media**.
- Now in Photos: **Share → [your shortcut]** drops the chosen video straight into the jinsb folder.

### If the video does not appear

The clip has to sit where SpringBoard can read it. The jinsb Files folder usually works; if your build can't
read it, copy the clip to `/var/mobile/Media/jinsb/` instead — the tweak looks there first (see `DIRS` in `tweak.js`).
Supported types: `.mp4`, `.mov`, `.m4v`.

## If the video does not appear — the 30-second probe

The only parts that depend on your exact iOS build are (a) whether AVFoundation is loaded in SpringBoard and
(b) what the lock-screen wallpaper view is called. Confirm both with the built-in console:

1. Launch jinsb with the arguments `inject cmd` (Settings → inject on launch, or the Shortcuts "Inject" action).
2. Open **Files → On My iPhone → jinsb**, create/edit `rl_cmd.txt`, and paste these lines one at a time
   (each result appears in the app's log):

```
js log("AVQueuePlayer:", !!cls("AVQueuePlayer"), "AVPlayerLooper:", !!cls("AVPlayerLooper"), "AVPlayerLayer:", !!cls("AVPlayerLayer"))
js for (const n of ["CSCoverSheetView","PRUIPosterView","PRUIWallpaperView","SBFWallpaperView","SBFStaticWallpaperView","CSBackgroundView","SBWallpaperView"]) log(n, cls(n) ? views(n).length + " on screen" : "no such class")
js log("locked?", (()=>{try{return cls("SBLockScreenManager").sharedInstance().isUILocked()}catch(e){return e+""}})())
```

- If the first line says `AVQueuePlayer: false`, AVFoundation is not loaded in SpringBoard on your build, and a
  frame-by-frame fallback is needed instead.
- The second line tells you which wallpaper view is actually on screen while locked. If it is not already first in
  `LOCK_HOSTS` in `tweak.js`, move it to the front and rebuild.

## Repo layout

- `source.json`, `tweaks/VideoLockscreen/` — the editable source
- `repo.json`, `packages/` — the built output the app reads (regenerate with jinsb's `tools/make_source.py`)

## Rebuild after editing

From a clone of the [jinsb](https://github.com/34306/jinsb) repo (for its `tools/`):

```
python3 /path/to/jinsb/tools/make_source.py /path/to/jinsb-cooltweaks -o /path/to/jinsb-cooltweaks
```
