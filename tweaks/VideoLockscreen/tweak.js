// VideoLockscreen - a looping video behind the lock screen (and/or the home screen).
//
// How it works: the script builds an AVQueuePlayer with an AVPlayerLooper and puts its AVPlayerLayer at the
// back of SpringBoard's wallpaper view, with an optional dark overlay on top. A 1 s timer follows the lock
// state and the settings: it mounts the video on the right wallpaper, plays or pauses it, and re-attaches it
// if iOS rebuilt the wallpaper (rotation, a second display, waking the screen).
//
// Everything is guarded: if AVFoundation is not available in SpringBoard, or the file or a wallpaper view is
// missing, the tweak logs one line and does nothing rather than crash. Run the probe in the tweak's notes
// (README) to confirm the class names on your iOS build, then adjust the lists below if needed.

// --- what to look for (first match that is on screen and full-size wins) -------------------------------------
const LOCK_HOSTS = ["CSCoverSheetView", "PRUIPosterView", "PRUIWallpaperView", "SBFWallpaperView",
                    "SBFStaticWallpaperView", "CSBackgroundView", "SBWallpaperView"];
const HOME_HOSTS = ["SBWallpaperView", "SBFWallpaperView", "SBHomeScreenWallpaperView", "SBFStaticWallpaperView"];
const LOCK_MANAGERS = ["SBLockScreenManager", "SBLockStateAggregator"];      // -isUILocked / -lockState
const DIRS = ["/var/mobile/Media/jinsb/", "/var/mobile/Media/Downloads/", "/var/mobile/Media/", "/var/mobile/"];
const GRAVITY = { Fill: "resizeAspectFill", Fit: "resizeAspect", Stretch: "resize" };
const VIDEO_EXT = ["mp4", "mov", "m4v"];

// --- state ---------------------------------------------------------------------------------------------------
let player = null, looper = null, videoLayer = null, dimView = null;   // SpringBoard objects we hold on to
let builtFor = null;           // the file path the current player was built from
let host = null;               // the wallpaper view the video is mounted in right now
let on = true;

// --- small helpers -------------------------------------------------------------------------------------------
function screenSize() { const b = cls("UIScreen").mainScreen().bounds(); return [b[2], b[3]]; }

function fullSize(view) {       // a wallpaper view fills (about) the screen
  try { const b = view.bounds(), s = screenSize(); return b[2] >= s[0] - 1 && b[3] >= s[1] - 1; } catch (e) { return false; }
}

function firstHost(names) {
  for (const name of names) { if (!cls(name)) continue; for (const v of views(name)) if (fullSize(v)) return v; }
  return null;
}

function locked() {
  for (const name of LOCK_MANAGERS) {
    const c = cls(name); if (!c) continue;
    try {
      const mgr = c.sharedInstance ? c.sharedInstance() : c.sharedInstance;
      if (mgr && mgr.isUILocked) return !!mgr.isUILocked();
      if (mgr && mgr.lockState) return mgr.lockState() >= 2;     // SBLockStateAggregator: 2+ == locked
    } catch (e) {}
  }
  return false;       // can't tell -> treat as unlocked
}

function isVideo(name) { const d = name.lastIndexOf("."); return d >= 0 && VIDEO_EXT.indexOf(name.slice(d + 1).toLowerCase()) >= 0; }

function modTime(fm, path) {                                      // best-effort; 0 if the date can't be read
  try {
    const a = fm.attributesOfItemAtPath_error_(path, null); if (!a) return 0;
    const d = a.objectForKey_ ? a.objectForKey_("NSFileModificationDate") : a["NSFileModificationDate"];
    return d && d.timeIntervalSince1970 ? d.timeIntervalSince1970() : 0;
  } catch (e) { return 0; }
}

function newestIn(fm, dir) {                                      // the most recently changed video in one folder
  let names = null;
  try { names = fm.contentsOfDirectoryAtPath_error_(dir, null); } catch (e) { return null; }
  if (!names) return null;
  const n = names.length !== undefined ? names.length : (names.count ? names.count() : 0);
  let best = null, bestT = -1;
  for (let i = 0; i < n; i++) {
    const name = String(names[i] !== undefined ? names[i] : names.objectAtIndex_(i));
    if (!isVideo(name)) continue;
    const t = modTime(fm, dir + name);
    if (t > bestT) { bestT = t; best = dir + name; }
  }
  return best;
}

// The jinsb app's own Documents folder (On My iPhone -> jinsb in Files). NSString is a local class, so the tilde is
// expanded against the app's home, not SpringBoard's. Playback still needs SpringBoard to be able to read this path.
function appDocs() {
  try { const p = cls("NSString").stringWithString_("~/Documents").stringByExpandingTildeInPath(); return p ? String(p) + "/" : null; } catch (e) { return null; }
}

function searchDirs() {
  const dirs = []; const d = appDocs(); if (d) dirs.push(d);     // where files dropped in Files actually land
  for (const x of DIRS) dirs.push(x);
  return dirs;
}

function findFile() {
  const fm = cls("NSFileManager").defaultManager();
  const raw = String(pref("file") || "").replace(/^\s+|\s+$/g, "");
  if (raw) {                                                     // an explicit name or absolute path still wins
    if (raw[0] === "/") { try { return fm.fileExistsAtPath_(raw) ? raw : null; } catch (e) { return null; } }
    for (const dir of searchDirs()) { const p = dir + raw; try { if (fm.fileExistsAtPath_(p)) return p; } catch (e) {} }
    return null;
  }
  for (const dir of searchDirs()) { const v = newestIn(fm, dir); if (v) return v; }   // blank = newest video in the first folder that has one
  return null;
}

// --- build / tear down the player ----------------------------------------------------------------------------
function build() {
  const path = findFile();
  if (!path) { const want = String(pref("file") || "").replace(/^\s+|\s+$/g, ""); log("VideoLockscreen: no video found (" + (want ? "looked for '" + want + "'" : "no .mp4/.mov/.m4v") + " in " + searchDirs().join(", ") + ")"); return false; }
  if (player && builtFor === path) return true;                 // already built from this file
  teardown();
  if (!cls("AVQueuePlayer") || !cls("AVPlayerLooper") || !cls("AVPlayerLayer")) {
    log("VideoLockscreen: AVFoundation is not available in SpringBoard - cannot play video"); return false;
  }
  const url = cls("NSURL").fileURLWithPath_(path);
  const item = cls("AVPlayerItem").playerItemWithURL_(url);
  player = cls("AVQueuePlayer").alloc().init();
  looper = cls("AVPlayerLooper").alloc().initWithPlayer_templateItem_(player, item);   // kept so looping stays alive
  videoLayer = cls("AVPlayerLayer").alloc().init();
  videoLayer.setPlayer_(player);
  videoLayer.setHidden_(true);
  whenGone(videoLayer, "setHidden:", 1);                        // if the app goes away, iOS hides our layer
  builtFor = path;
  log("VideoLockscreen: ready from", path);
  return true;
}

function teardown() {
  try { if (player) player.pause(); } catch (e) {}
  try { if (videoLayer) videoLayer.removeFromSuperlayer(); } catch (e) {}
  try { if (dimView) dimView.removeFromSuperview(); } catch (e) {}
  player = looper = videoLayer = dimView = null; builtFor = null; host = null;
}

// --- mount the video in a wallpaper view and keep it there ---------------------------------------------------
function dim() {
  if (!dimView) {
    dimView = cls("UIView").alloc().init();
    dimView.setUserInteractionEnabled_(false);
    dimView.setBackgroundColor_(cls("UIColor").blackColor());
    whenGone(dimView, "setHidden:", 1);
  }
  return dimView;
}

function mount(target) {
  if (!target) return;
  const b = target.bounds(), frame = [0, 0, b[2], b[3]];
  // video layer at the very back of the wallpaper view
  if (videoLayer.superlayer() !== target.layer()) target.layer().insertSublayer_atIndex_(videoLayer, 0);
  videoLayer.setFrame_(frame);
  videoLayer.setVideoGravity_(GRAVITY[String(pref("fill"))] || "resizeAspectFill");
  videoLayer.setHidden_(false);
  // dark overlay just above the video (a subview, so it stays below the clock and widgets)
  const d = Number(pref("dim")) / 100;
  if (d > 0) { const v = dim(); if (v.superview() !== target) target.insertSubview_atIndex_(v, 0); v.setFrame_(frame); v.setAlpha_(d); v.setHidden_(false); }
  else if (dimView) dimView.setHidden_(true);
  try { player.setMuted_(!pref("sound")); } catch (e) {}
  player.play();
  host = target;
}

function unmount() {
  try { if (player) player.pause(); } catch (e) {}
  try { if (videoLayer) videoLayer.setHidden_(true); } catch (e) {}
  try { if (dimView) dimView.setHidden_(true); } catch (e) {}
  host = null;
}

// --- the tick: decide where the video should be and keep it there --------------------------------------------
function tick() {
  if (!on) { unmount(); return; }
  if (!build()) return;
  const where = String(pref("where") || "Lock screen"), isLocked = locked();
  const wantLock = isLocked && (where === "Lock screen" || where === "Both");
  const wantHome = !isLocked && (where === "Home screen" || where === "Both");
  let target = null;
  if (wantLock) target = firstHost(LOCK_HOSTS);
  else if (wantHome) target = firstHost(HOME_HOSTS);
  if (target) mount(target); else unmount();
}

tick();
every(1, tick);
onPrefs(() => { if (builtFor && findFile() !== builtFor) teardown(); tick(); });   // rebuild if the file changed
onSwitch(state => { on = state; if (!on) unmount(); tick(); });
