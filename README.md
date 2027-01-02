# jxyytf's Repo — a source for [jinsb](https://github.com/34306/jinsb)

A hostable jinsb source with fourteen tweaks:

- **VideoLockscreen**: a looping video behind the lock screen.
- **LockHTML Reborn**: a built-in animation or any web page behind the lock screen.
- **Volume Bar**: your own colors, shape and side for the iOS volume bar.
- **Edge Glow**: light along the edge of the screen for notifications, charging, low battery and new songs.
- **Zeppelin Reborn**: your own text, colors and signal icons in the status bar.
- **Slide to Unlock**: the classic slider on the lock screen.
- **ShortLook Reborn**: notifications light up your lock screen like on the Apple Watch.
- **Icon Changer**: any photo as an app icon, picked from the menu of the app itself.
- **Location Toggle**: Location Services on and off from Control Center.
- **Lagoon**: notifications grow out of the Dynamic Island, in Liquid Glass.
- **LastLook Reborn**: a black lock screen with the time and the apps you missed something from.
- **Carrier Name**: your own text instead of the name of your carrier.
- **Axon27**: the apps of your notifications in a row under the lock screen clock.
- **Barmoji Reborn**: a row of emoji in the empty space under the keyboard.

Use VideoLockscreen or LockHTML Reborn, not both at a time: they fill the same place.

## Add it to the app

In jinsb → **Sources** tab, add this address:

```
https://raw.githubusercontent.com/JayyBG/jinsb-cooltweaks/main/
```

The app appends `repo.json` itself. (GitHub Pages works too if you enable it: `https://jayybg.github.io/jinsb-cooltweaks/`.)

## After an update

An update does not restart a tweak that is already running. Switch the tweak off and on again in jinsb to start the new version.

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

## Zeppelin Reborn

Puts your own text or emoji in the status bar. "Next to the clock" has room for about 6 characters (longer text gets
smaller). "Takes turns with the clock" shows the clock, your text, the date and the current song one after the other; long
titles scroll. The silent bell and the location arrow make room for your text. Want no text at all? Turn on "No text or emoji,
only the colors". Other settings: colors (nine gradients, two colors of your own, or Apple's), hearts, stars or dots as
signal bars, and hiding the signal or Wi-Fi. The battery stays as it is. It does not change the clock itself, so it works
together with clock tweaks such as jinsb's own "2nd".

Icons you hide stay hidden when jinsb is closed. They come back when you turn the setting or the tweak off, or after a
respring.

## Slide to Unlock

The classic slider on the lock screen. Styles: Glass, Classic (the original look) and Only text. You can change the words
and the colors (White, eight gradients or two colors of your own). It sits between the flashlight and the camera; hide those
for a slider as wide as the original. The white bar at the bottom is hidden too, unless you turn that off.

It does not get around Face ID or your passcode: if the iPhone has not recognized you yet, you get the passcode screen.
Swiping up still unlocks.

## ShortLook Reborn

When a notification arrives on the locked iPhone, the screen first shows a large icon or the sender's photo, the name, and a
glow in the app's colors. Then the icon flies down into the normal notification. Tap to close it early.

With **Go dark again afterwards** (off by default) the screen turns off again instead, or goes back to the always-on display. Tap
before that to stay on the lock screen. It also stays on for a call, or if something else turns on the screen.

Settings: how long it stays (1 to 10 seconds), the glow (from the app, five gradients or none), a black or blurred
background, normal or round app icon, size, the sender's photo, the name, the message text (off by default), lighting up the
always-on display, and apps to skip.

It follows Settings → Notifications → Show Previews: if iOS hides your previews, only the app is shown until Face ID has
recognized you. Silent notifications do not light up the screen, and in your pocket it stays dark. Whether you see a photo
depends on the app that sends the notification. Written from scratch, inspired by the jailbreak tweak ShortLook.

## Icon Changer

Hold an app on the Home Screen or in the App Library, tap **Change icon**, pick a photo and crop it. **Original icon** in the
same menu puts the old one back. The new icon shows on the Home Screen, in the Dock, folders, the App Library and the app
switcher; other places, such as Settings, can still show the original. With dark, tinted or clear icons your photo keeps its
own colors. The app itself is not changed.

After a respring your icons come back when you inject the tweak again. Turn the tweak off to see all the originals. When you
are done changing icons you can hide the button in the settings.

## Location Toggle

A round button at the top of Control Center, next to the power button. Tap it to turn Location Services on (blue) or off
(gray). In the settings you can move it next to the plus instead. On an iPhone with a notch it can sit just below the notch.

It is the same switch as in Settings → Privacy & Security, so off means off for every app, and Find My cannot locate your
iPhone either. The button only shows while your iPhone is unlocked, so nobody can turn off your location from the lock screen.
Removing the tweak leaves Location Services the way you last set it. Idea: Ahmed (ahmadof_ on X).

## Lagoon

A notification that arrives while you use your iPhone grows out of the Dynamic Island, and goes back into it when it is done.
It is made of Liquid Glass, with the color of the app at the top. Pictures and the Time Sensitive label fit inside.

Is the text cut off? Tap the banner to read all of it. Tap the text again to open the app, tap the small arrow to make the
banner small again, or swipe up to send it away. New notifications wait until you are done, except time-sensitive ones. After
45 seconds the banner closes by itself. Turn off **Tap shows the full text** if you want a tap to open the app right away.

Settings: the background (glass or solid, in the color of the app or in black), and **Show examples**, which shows up to ten of
your apps one after another. The examples make no sound and nothing stays behind.

Only the banner changes, not the lock screen or Notification Center. Without a Dynamic Island, and in landscape, the banner
gets the color but does not move. Idea for the glass: peaceman_12 on X. Idea for the full text: heyitspavy on X.

## LastLook Reborn

Lock your iPhone and the screen turns black, with only the time, the date, the battery, the song that plays and the apps you
missed something from.

- **Automatic** stays if the always-on display of your iPhone is turned on. Otherwise it shows for a few seconds after you lock.
- **Always** also stays on iPhones without an always-on display. That keeps the screen on and uses more battery, so it goes dark
  after the minutes you choose, below a battery level, in Low Power Mode and in a pocket.

Tap it for the lock screen (Face ID waits until then), or press the side button to make it dark. Settings: the style, color,
brightness and place of the clock, app icons, colored dots or only a number, and switches for the date, the battery and the song.
The idea is from LastLook by AnthoPak. Asked for by unknown89390 on X.

## Carrier Name

Type your own text in the settings and it takes the place of your carrier's name, on the lock screen and in Control Center.
Emoji work too. A second SIM can have a text of its own, and you can also hide the name completely. An empty field keeps the
real name.

"No Service" and "SOS" stay as they are, so you still see when you have no connection. Nothing changes on your SIM or your
connection, and Settings keeps showing the real name. Asked for by Black_Hacker_ on X, and many others.

## Axon27

The apps that sent you something stand in a row under the clock, on the lock screen and in Notification Center. Tap one to see
only what it sent, tap it again for everything. With many apps the row scrolls sideways.

Nothing is deleted. Everything is back when another app sends you something new, when you unlock, and when the screen turns off.
Older notifications count too once you swipe up to see them; the X then clears only the app you are looking at. What a Focus
hides stays hidden. The row shows when two or more apps sent you something.

Settings: glass or no background, the size of the icons, the order (newest first, most notifications or by name), the numbers, and
a small vibration when you tap. Written from scratch, inspired by the jailbreak tweak Axon by Nepeta, which goes back to Priority
Hub by Thomas Finch.

## Barmoji Reborn

A row of emoji in the empty space under the keyboard, between the emoji key and the microphone. Tap one and it is typed. Swipe
the row for more. It shows the emoji you used last, or the ones you choose yourself.

It needs a recent jinsb with **Stay without jinsb** turned on, and an iPhone without a home button. In landscape and on the lock
screen the row stays away. If a tap types nothing in an app, set **Typing** to "Copy and paste"; the emoji then replaces what you
copied. On a new iPhone the row can cover the "Continue" button of Apple's keyboard tips: switch the tweak off for a moment.

Written from scratch, the idea is from the jailbreak tweak Barmoji by CPDigitalDarkroom. Asked for by ZooByYear23 on X.

## Repo layout

- `source.json`, `tweaks/` — the editable source
- `repo.json`, `packages/` — the built output the app reads (regenerate with jinsb's `tools/make_source.py`)
- [Releases](https://github.com/JayyBG/jinsb-cooltweaks/releases/tag/packages) — where the app downloads the packages from, so that GitHub counts the downloads
- `release.py` — uploads new packages to the release and points `repo.json` at them

## Rebuild after editing

In this folder, with a clone of [jinsb](https://github.com/34306/jinsb) for its `tools/`. (The output has to be another folder.)

```
python3 /path/to/jinsb/tools/make_source.py . -o /tmp/build
cp -R /tmp/build/repo.json /tmp/build/packages /tmp/build/icons .
python3 release.py
```

`python3 release.py stats` shows the downloads of every version.
