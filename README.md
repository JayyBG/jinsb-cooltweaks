# jxyytf's Repo — a source for [jinsb](https://github.com/34306/jinsb)

A hostable jinsb source with four tweaks:

- **VideoLockscreen**: a looping video behind the lock screen.
- **LockHTML Reborn**: a built-in animation or any web page behind the lock screen.
- **Volume Bar**: your own colors, shape and side for the iOS volume bar.
- **Edge Glow**: light along the edge of the screen for notifications, charging, low battery and new songs.

Use VideoLockscreen or LockHTML Reborn, not both at a time: they fill the same place.

## Add it to the app

In jinsb → **Sources** tab, add this address:

```
https://raw.githubusercontent.com/JayyBG/jinsb-cooltweaks/main/
```

The app appends `repo.json` itself. (GitHub Pages works too if you enable it: `https://jayybg.github.io/jinsb-cooltweaks/`.)

## After an update

An update does not restart a tweak that is already running. Close jinsb completely, open it again and tap **Inject**.

## VideoLockscreen

1. Open **Photos**, pick a video, **Share** → **Save to Files** → **On My iPhone → jinsb**.
2. Name it `lockscreen.mov` or `lockscreen.mp4`. (Any other name works too if you type it into the tweak's settings.)
3. Turn the tweak on and inject.

Settings: where to show it, fit, darken %, and sound (off by default). A short, small clip loops best. Supported types:
`.mp4`, `.mov`, `.m4v`. If you replace the clip, change any setting or inject again to load it.

## LockHTML Reborn

Shows the built-in animation. For a page of your own, set **Show** to "Web page (URL)" and paste its address.
Leave touches off so that swiping up still unlocks.

## Volume Bar

Restyles the volume bar of iOS, so dragging it works as before. Settings: colors (eight gradients, "Loudness" from green
to red, two colors of your own, or Apple's), shape (Apple, Slim, Chunky, Tall), left or right side, the volume as a
number, and how long the bar stays. It shows up when you change a setting, so you see the new look right away.

## Edge Glow

Light runs along the edge of the screen, on top of any app and on the lock screen. Settings: style (Comet, Twins, Ring),
colors (nine gradients or two colors of your own), thickness, speed, laps, and a switch for each event. Charging is always
green; low battery pulses red at 20, 10 and 5 percent. Silent notifications do not glow. While the always-on display is
dimmed nothing can glow, so it waits up to 10 seconds for the screen to wake.

## Repo layout

- `source.json`, `tweaks/` — the editable source
- `repo.json`, `packages/` — the built output the app reads (regenerate with jinsb's `tools/make_source.py`)

## Rebuild after editing

In this folder, with a clone of [jinsb](https://github.com/34306/jinsb) for its `tools/`. (The output has to be another folder.)

```
python3 /path/to/jinsb/tools/make_source.py . -o /tmp/build
cp -R /tmp/build/repo.json /tmp/build/packages /tmp/build/icons .
```
