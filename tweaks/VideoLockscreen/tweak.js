// VideoLockscreen - a looping video behind the lock screen (and/or the home screen).
//
// Files: the tweak runs in the jinsb app and reads the clip from the app's own Documents (On My iPhone -> jinsb),
// then has SpringBoard copy the bytes to /var/mobile/Media (which it can read) and plays from there.
// Display: on the iPhone Duo the lock screen is ONE tall CSCoverSheetView spanning both display segments. The
// system paints an opaque poster over the top segment, so a sublayer at the back only shows on the bottom segment.
// Fix: host the video in a UIView SUBVIEW inserted just above the wallpaper/background subviews - subviews always
// render above a view's own sublayers, so this clears the poster, yet it stays below the clock/notifications.
//
// Everything is guarded and logged (throttled): a missing class, an unwritable cache or no host view logs one line.

const LOCK_HOSTS = ["CSCoverSheetView", "PRUIPosterView", "PRUIWallpaperView", "SBFWallpaperView",
                    "SBFStaticWallpaperView", "CSBackgroundView", "SBWallpaperView"];
const HOME_HOSTS = ["SBWallpaperView", "SBFWallpaperView", "SBHomeScreenWallpaperView", "SBFStaticWallpaperView"];
const LOCK_MANAGERS = ["SBLockScreenManager", "SBLockStateAggregator"];
const DIRS = ["/var/mobile/Media/jinsb/", "/var/mobile/Media/Downloads/", "/var/mobile/Media/", "/var/mobile/"];
const GRAVITY = { Fill: "resizeAspectFill", Fit: "resizeAspect", Stretch: "resize" };
const VIDEO_EXT = ["mp4", "mov", "m4v"];
const CACHE = "/var/mobile/Media/jinsb_videolockscreen.mov";
const DEFAULT_NAMES = ["lockscreen.mov", "lockscreen.MOV", "lockscreen.mp4", "lockscreen.MP4", "lockscreen.m4v", "lockscreen"];
const BG_RE = /Wallpaper|Poster|Background|Backdrop|Canvas/i;                 // subviews we want the video to sit above
const VIDEO_TAG = 934511, DIM_TAG = 934512;

let player = null, looper = null, builtFor = null, on = true, lastSaid = "", dumped = false;
let vhosts = [], dims = [];                                      // our video-host UIViews and dim views

function say(msg) { if (msg !== lastSaid) { lastSaid = msg; log("VideoLockscreen:", msg); } }
function arrLen(a) { return a ? (a.length !== undefined ? a.length : (a.count ? a.count() : 0)) : 0; }
function arrAt(a, i) { return a[i] !== undefined ? a[i] : a.objectAtIndex_(i); }

// --- geometry / lock state -----------------------------------------------------------------------------------
function screenSize() { const b = cls("UIScreen").mainScreen().bounds(); return [b[2], b[3]]; }
function fullSize(view) { try { const b = view.bounds(), s = screenSize(); return b[2] >= s[0] - 1 && b[3] >= s[1] - 1; } catch (e) { return false; } }
function hostsFor(names) {
  for (const name of names) { if (!cls(name)) continue;
    const found = []; for (const v of views(name)) if (fullSize(v)) found.push(v);
    if (found.length) return found; }
  return [];
}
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
function newestIn(fm, dir) {
  let names = null; try { names = fm.contentsOfDirectoryAtPath_error_(dir, null); } catch (e) { return null; }
  if (!names) return null; const n = arrLen(names); let best = null, bestT = -1;
  for (let i = 0; i < n; i++) { const name = String(arrAt(names, i));
    if (!isVideo(name) || name === "jinsb_videolockscreen.mov") continue;
    const t = modTime(fm, dir + name); if (t > bestT) { bestT = t; best = dir + name; } }
  return best;
}
function appDocs() { try { const p = __send("~/Documents", "stringByExpandingTildeInPath", []); return (p && String(p)[0] === "/") ? String(p) + "/" : null; } catch (e) { return null; } }
function candidateNames() {
  const raw = String(pref("file") || "").replace(/^\s+|\s+$/g, "");
  const list = []; if (raw && raw[0] !== "/") list.push(raw);
  for (const n of DEFAULT_NAMES) if (list.indexOf(n) < 0) list.push(n);
  return list;
}
function copyFromAppDocs() {
  const docs = appDocs(); if (!docs) return null;
  let data = null, used = null;
  for (const n of candidateNames()) { try { const d = cls("NSData").dataWithContentsOfFile_(docs + n); if (d && d.length && d.length() > 0) { data = d; used = n; break; } } catch (e) {} }
  if (!data) return null;
  const fm = cls("NSFileManager").defaultManager();
  let ok = false; try { ok = fm.createFileAtPath_contents_attributes_(CACHE, data, null); } catch (e) { say("SpringBoard could not write the cache: " + e); return null; }
  if (!ok) { say("SpringBoard could not write " + CACHE); return null; }
  say("copied '" + used + "' (" + data.length() + " bytes) from Files to " + CACHE);
  return CACHE;
}
function resolvePlayable() {
  const fm = cls("NSFileManager").defaultManager();
  const raw = String(pref("file") || "").replace(/^\s+|\s+$/g, "");
  if (raw && raw[0] === "/") { try { return fm.fileExistsAtPath_(raw) ? raw : null; } catch (e) { return null; } }
  for (const dir of DIRS) { if (raw) { const p = dir + raw; try { if (fm.fileExistsAtPath_(p)) return p; } catch (e) {} } else { const v = newestIn(fm, dir); if (v) return v; } }
  try { if (fm.fileExistsAtPath_(CACHE)) return CACHE; } catch (e) {}
  return copyFromAppDocs();
}

// --- build / tear down the player ----------------------------------------------------------------------------
function build() {
  const path = resolvePlayable();
  if (!path) { say("no video found - put a clip named lockscreen.mov in On My iPhone \u2192 jinsb (Files), or set its name in the settings"); return false; }
  if (player && builtFor === path) return true;
  teardown();
  if (!cls("AVQueuePlayer") || !cls("AVPlayerLayer")) { say("AVFoundation is not available in SpringBoard - cannot play video"); return false; }
  const item = cls("AVPlayerItem").playerItemWithURL_(cls("NSURL").fileURLWithPath_(path));
  player = cls("AVQueuePlayer").alloc().init();
  try { looper = cls("AVPlayerLooper").call("playerLooperWithPlayer:templateItem:", player, item); }
  catch (e) { looper = null; say("looper failed (" + e + ") - playing without a loop"); }
  builtFor = path; say("ready from " + path);
  return true;
}
function teardown() {
  try { if (player) player.pause(); } catch (e) {}
  for (const v of vhosts) { try { v.removeFromSuperview(); } catch (e) {} }
  for (const v of dims) { try { v.removeFromSuperview(); } catch (e) {} }
  vhosts = []; dims = []; player = looper = null; builtFor = null;
}

// --- mounting: a video-host subview above the wallpaper ------------------------------------------------------
function bgInsertIndex(host) {                                   // index just above the last background-ish subview
  const subs = host.subviews(), n = arrLen(subs); let idx = n > 0 ? 1 : 0, dump = [];
  for (let i = 0; i < n; i++) { try { const v = arrAt(subs, i), c = String(v.class()); dump.push(i + ":" + c); if (BG_RE.test(c)) idx = i + 1; } catch (e) {} }
  if (!dumped) { dumped = true; log("VideoLockscreen:", String(host.class()), "subviews [" + dump.join(", ") + "] -> insert at", idx); }
  return idx;
}
function videoLayerOf(vh) { const s = vh.layer().sublayers(); return arrLen(s) ? arrAt(s, 0) : null; }
function ensureVideoHost(host) {                                // reuse our video-host subview on a host, else add
  const subs = host.subviews(), n = arrLen(subs);
  for (let i = 0; i < n; i++) { try { const v = arrAt(subs, i); if (v.tag && v.tag() === VIDEO_TAG) return v; } catch (e) {} }
  const vh = cls("UIView").alloc().init(); vh.setTag_(VIDEO_TAG); vh.setUserInteractionEnabled_(false);
  const l = cls("AVPlayerLayer").alloc().init(); l.setPlayer_(player); vh.layer().addSublayer_(l);
  whenGone(vh, "setHidden:", 1);
  host.call("insertSubview:atIndex:", vh, bgInsertIndex(host)); vhosts.push(vh); return vh;
}
function ensureDimOn(parent) {                                  // a dim overlay above the video, inside the host
  const subs = parent.subviews(), n = arrLen(subs);
  for (let i = 0; i < n; i++) { try { const v = arrAt(subs, i); if (v.tag && v.tag() === DIM_TAG) return v; } catch (e) {} }
  const v = cls("UIView").alloc().init(); v.setTag_(DIM_TAG); v.setUserInteractionEnabled_(false);
  v.setBackgroundColor_(cls("UIColor").blackColor()); whenGone(v, "setHidden:", 1);
  parent.addSubview_(v); dims.push(v); return v;
}
function applyHosts(names) {
  const hosts = hostsFor(names);
  if (!hosts.length) { say("no wallpaper view found yet"); unmount(); return; }
  const g = GRAVITY[String(pref("fill"))] || "resizeAspectFill", d = Number(pref("dim")) / 100, desc = [];
  for (const h of hosts) {
    const b = h.bounds(), frame = [0, 0, b[2], b[3]];
    const vh = ensureVideoHost(h); vh.setFrame_(frame); vh.setHidden_(false);
    const l = videoLayerOf(vh); if (l) { l.setFrame_(frame); l.setVideoGravity_(g); }
    if (d > 0) { const dv = ensureDimOn(vh); dv.setFrame_(frame); dv.setAlpha_(d); dv.setHidden_(false); }
    desc.push(String(h.class()) + " " + Math.round(b[2]) + "x" + Math.round(b[3]));
  }
  try { player.setMuted_(!pref("sound")); } catch (e) {}
  player.play();
  const s = screenSize();
  say("playing on " + hosts.length + " view(s): " + desc.join(", ") + " | screen " + Math.round(s[0]) + "x" + Math.round(s[1]));
}
function unmount() {
  try { if (player) player.pause(); } catch (e) {}
  for (const v of vhosts) { try { v.setHidden_(true); } catch (e) {} }
}

// --- tick ----------------------------------------------------------------------------------------------------
function tick() {
  if (!on) { unmount(); return; }
  if (!build()) return;
  const where = String(pref("where") || "Lock screen"), isLocked = locked();
  if (isLocked && (where === "Lock screen" || where === "Both")) applyHosts(LOCK_HOSTS);
  else if (!isLocked && (where === "Home screen" || where === "Both")) applyHosts(HOME_HOSTS);
  else unmount();
}

log("VideoLockscreen: start on", device.model, "iOS", device.system, "| AVFoundation:", !!cls("AVQueuePlayer"), "| app folder:", appDocs());
tick();
every(1, tick);
onPrefs(() => { const fm = cls("NSFileManager").defaultManager(); try { fm.removeItemAtPath_error_(CACHE, null); } catch (e) {} teardown(); tick(); });
onSwitch(state => { on = state; if (!on) unmount(); tick(); });
