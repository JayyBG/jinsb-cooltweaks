// VideoLockscreen - a looping video behind the lock screen (and/or the home screen).
//
// The file problem this solves: the tweak's code runs in the jinsb app, but the video has to be PLAYED by
// SpringBoard, which cannot read the app's own Documents folder (where files dropped in Files land). So the
// script reads the clip's bytes locally (the app can read its own file) and asks SpringBoard to write them to
// /var/mobile/Media (which SpringBoard can read), then plays from there. If the clip is already somewhere
// SpringBoard can read, it is used directly with no copy.
//
// Everything is guarded and logged: if AVFoundation is missing in SpringBoard, or SpringBoard cannot write the
// cache, or no wallpaper view is found, the tweak logs one line and does nothing rather than crash.

const LOCK_HOSTS = ["CSCoverSheetView", "PRUIPosterView", "PRUIWallpaperView", "SBFWallpaperView",
                    "SBFStaticWallpaperView", "CSBackgroundView", "SBWallpaperView"];
const HOME_HOSTS = ["SBWallpaperView", "SBFWallpaperView", "SBHomeScreenWallpaperView", "SBFStaticWallpaperView"];
const LOCK_MANAGERS = ["SBLockScreenManager", "SBLockStateAggregator"];
const DIRS = ["/var/mobile/Media/jinsb/", "/var/mobile/Media/Downloads/", "/var/mobile/Media/", "/var/mobile/"];
const GRAVITY = { Fill: "resizeAspectFill", Fit: "resizeAspect", Stretch: "resize" };
const VIDEO_EXT = ["mp4", "mov", "m4v"];
const CACHE = "/var/mobile/Media/jinsb_videolockscreen.mov";     // SpringBoard-readable copy we write once
const DEFAULT_NAMES = ["lockscreen.mov", "lockscreen.MOV", "lockscreen.mp4", "lockscreen.MP4", "lockscreen.m4v", "lockscreen"];

let player = null, looper = null, videoLayer = null, dimView = null;
let builtFor = null, host = null, on = true, lastSaid = "";

function say(msg) { if (msg !== lastSaid) { lastSaid = msg; log("VideoLockscreen:", msg); } }   // log once, not every tick

// --- geometry / lock state -----------------------------------------------------------------------------------
function screenSize() { const b = cls("UIScreen").mainScreen().bounds(); return [b[2], b[3]]; }
function fullSize(view) { try { const b = view.bounds(), s = screenSize(); return b[2] >= s[0] - 1 && b[3] >= s[1] - 1; } catch (e) { return false; } }
function firstHost(names) { for (const name of names) { if (!cls(name)) continue; for (const v of views(name)) if (fullSize(v)) return v; } return null; }
function locked() {
  for (const name of LOCK_MANAGERS) { const c = cls(name); if (!c) continue;
    try { const mgr = c.sharedInstance ? c.sharedInstance() : c.sharedInstance;
      if (mgr && mgr.isUILocked) return !!mgr.isUILocked();
      if (mgr && mgr.lockState) return mgr.lockState() >= 2; } catch (e) {} }
  return false;
}

// --- finding / preparing the file ----------------------------------------------------------------------------
function isVideo(name) { const d = name.lastIndexOf("."); return d >= 0 && VIDEO_EXT.indexOf(name.slice(d + 1).toLowerCase()) >= 0; }

function modTime(fm, path) {
  try { const a = fm.attributesOfItemAtPath_error_(path, null); if (!a) return 0;
    const d = a.objectForKey_ ? a.objectForKey_("NSFileModificationDate") : a["NSFileModificationDate"];
    return d && d.timeIntervalSince1970 ? d.timeIntervalSince1970() : 0; } catch (e) { return 0; }
}

function newestIn(fm, dir) {                                      // newest video SpringBoard can see in one folder
  let names = null; try { names = fm.contentsOfDirectoryAtPath_error_(dir, null); } catch (e) { return null; }
  if (!names) return null;
  const n = names.length !== undefined ? names.length : (names.count ? names.count() : 0);
  let best = null, bestT = -1;
  for (let i = 0; i < n; i++) { const name = String(names[i] !== undefined ? names[i] : names.objectAtIndex_(i));
    if (!isVideo(name) || name === "jinsb_videolockscreen.mov") continue;
    const t = modTime(fm, dir + name); if (t > bestT) { bestT = t; best = dir + name; } }
  return best;
}

// The jinsb app's own Documents folder. NSString results are copied to JS strings (so method chaining on them
// does not work); __send routes the message to the string as a local NSString, expanding "~" to the app's home.
function appDocs() {
  try { const p = __send("~/Documents", "stringByExpandingTildeInPath", []); return (p && String(p)[0] === "/") ? String(p) + "/" : null; } catch (e) { return null; }
}

function candidateNames() {
  const raw = String(pref("file") || "").replace(/^\s+|\s+$/g, "");
  const list = []; if (raw && raw[0] !== "/") list.push(raw);
  for (const n of DEFAULT_NAMES) if (list.indexOf(n) < 0) list.push(n);
  return list;
}

// Read the clip from the app's Documents (local read) and have SpringBoard write it to a readable cache.
function copyFromAppDocs() {
  const docs = appDocs(); if (!docs) return null;
  let data = null, used = null;
  for (const n of candidateNames()) {
    try { const d = cls("NSData").dataWithContentsOfFile_(docs + n); if (d && d.length && d.length() > 0) { data = d; used = n; break; } } catch (e) {}
  }
  if (!data) return null;                                        // nothing to copy (the file is not in the app folder)
  const fm = cls("NSFileManager").defaultManager();
  let ok = false; try { ok = fm.createFileAtPath_contents_attributes_(CACHE, data, null); } catch (e) { say("SpringBoard could not write the cache: " + e); return null; }
  if (!ok) { say("SpringBoard could not write " + CACHE + " (read '" + used + "', " + data.length() + " bytes, from Files)"); return null; }
  say("copied '" + used + "' (" + data.length() + " bytes) from Files to " + CACHE);
  return CACHE;
}

function resolvePlayable() {
  const fm = cls("NSFileManager").defaultManager();
  const raw = String(pref("file") || "").replace(/^\s+|\s+$/g, "");
  if (raw && raw[0] === "/") { try { return fm.fileExistsAtPath_(raw) ? raw : null; } catch (e) { return null; } }
  for (const dir of DIRS) {                                      // already somewhere SpringBoard can read?
    if (raw) { const p = dir + raw; try { if (fm.fileExistsAtPath_(p)) return p; } catch (e) {} }
    else { const v = newestIn(fm, dir); if (v) return v; }
  }
  try { if (fm.fileExistsAtPath_(CACHE)) return CACHE; } catch (e) {}   // a cache we wrote earlier
  return copyFromAppDocs();                                       // otherwise bring it over from the app folder
}

// --- build / tear down the player ----------------------------------------------------------------------------
function build() {
  const path = resolvePlayable();
  if (!path) { say("no video found - put a clip named lockscreen.mov in On My iPhone \u2192 jinsb (Files), or set its name in the settings"); return false; }
  if (player && builtFor === path) return true;
  teardown();
  if (!cls("AVQueuePlayer") || !cls("AVPlayerLooper") || !cls("AVPlayerLayer")) { say("AVFoundation is not available in SpringBoard - cannot play video"); return false; }
  const item = cls("AVPlayerItem").playerItemWithURL_(cls("NSURL").fileURLWithPath_(path));
  player = cls("AVQueuePlayer").alloc().init();
  // Use the class factory: -initWithPlayer:templateItem: does not resolve on a raw alloc'd remote object
  // (methodSignatureForSelector: returns nil). If the looper still fails, play once rather than abort.
  try { looper = cls("AVPlayerLooper").call("playerLooperWithPlayer:templateItem:", player, item); }
  catch (e) { looper = null; say("looper failed (" + e + ") - playing without a loop"); }
  videoLayer = cls("AVPlayerLayer").alloc().init();
  videoLayer.setPlayer_(player);
  videoLayer.setHidden_(true);
  whenGone(videoLayer, "setHidden:", 1);
  builtFor = path;
  say("ready from " + path);
  return true;
}

function teardown() {
  try { if (player) player.pause(); } catch (e) {}
  try { if (videoLayer) videoLayer.removeFromSuperlayer(); } catch (e) {}
  try { if (dimView) dimView.removeFromSuperview(); } catch (e) {}
  player = looper = videoLayer = dimView = null; builtFor = null; host = null;
}

// --- mount in a wallpaper view -------------------------------------------------------------------------------
function dim() {
  if (!dimView) { dimView = cls("UIView").alloc().init(); dimView.setUserInteractionEnabled_(false);
    dimView.setBackgroundColor_(cls("UIColor").blackColor()); whenGone(dimView, "setHidden:", 1); }
  return dimView;
}

function mount(target) {
  if (!target) return;
  const b = target.bounds(), frame = [0, 0, b[2], b[3]];
  if (videoLayer.superlayer() !== target.layer()) target.layer().call("insertSublayer:atIndex:", videoLayer, 0);
  videoLayer.setFrame_(frame);
  videoLayer.setVideoGravity_(GRAVITY[String(pref("fill"))] || "resizeAspectFill");
  videoLayer.setHidden_(false);
  const d = Number(pref("dim")) / 100;
  if (d > 0) { const v = dim(); if (v.superview() !== target) target.call("insertSubview:atIndex:", v, 0); v.setFrame_(frame); v.setAlpha_(d); v.setHidden_(false); }
  else if (dimView) dimView.setHidden_(true);
  try { player.setMuted_(!pref("sound")); } catch (e) {}
  player.play();
  host = target;
  say("playing on " + String(target.class()));
}

function unmount() {
  try { if (player) player.pause(); } catch (e) {}
  try { if (videoLayer) videoLayer.setHidden_(true); } catch (e) {}
  try { if (dimView) dimView.setHidden_(true); } catch (e) {}
  host = null;
}

// --- the tick ------------------------------------------------------------------------------------------------
function tick() {
  if (!on) { unmount(); return; }
  if (!build()) return;
  const where = String(pref("where") || "Lock screen"), isLocked = locked();
  const wantLock = isLocked && (where === "Lock screen" || where === "Both");
  const wantHome = !isLocked && (where === "Home screen" || where === "Both");
  let target = null;
  if (wantLock) target = firstHost(LOCK_HOSTS);
  else if (wantHome) target = firstHost(HOME_HOSTS);
  if (target) mount(target); else { if (wantLock || wantHome) say("no wallpaper view found yet"); unmount(); }
}

log("VideoLockscreen: start on", device.model, "iOS", device.system, "| AVFoundation:", !!cls("AVQueuePlayer"), "| app folder:", appDocs());
tick();
every(1, tick);
onPrefs(() => { const fm = cls("NSFileManager").defaultManager(); try { fm.removeItemAtPath_error_(CACHE, null); } catch (e) {} teardown(); tick(); });   // settings change -> re-copy
onSwitch(state => { on = state; if (!on) unmount(); tick(); });
