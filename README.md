# jxyytf's Repo — a source for [jinsb](https://github.com/34306/jinsb)

A hostable jinsb source with two lock screen tweaks:

- **VideoLockscreen**: a looping video behind the lock screen.
- **LockHTML Reborn**: a built-in animation or any web page behind the lock screen.

Use one of the two at a time: both fill the same place.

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

## Repo layout

- `source.json`, `tweaks/` — the editable source
- `repo.json`, `packages/` — the built output the app reads (regenerate with jinsb's `tools/make_source.py`)

## Rebuild after editing

In this folder, with a clone of [jinsb](https://github.com/34306/jinsb) for its `tools/`. (The output has to be another folder.)

```
python3 /path/to/jinsb/tools/make_source.py . -o /tmp/build
cp -R /tmp/build/repo.json /tmp/build/packages /tmp/build/icons .
```
