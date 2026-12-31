// LockHTML - a live web page / animated HTML behind the lock screen (and/or the home screen).
//
// A WKWebView is inserted as a subview just above the wallpaper on the cover sheet (the same place VideoLockscreen
// puts its video), so it renders over the wallpaper but under the clock and notifications. Two sources that need no
// file access: a self-contained built-in animation (loadHTMLString), or any URL (loadRequest) - point it at your own
// hosted HTML. WKWebView runs in SpringBoard, so every step is guarded and logged; WebKit is loaded if it is missing.

const LOCK_HOSTS = ["CSCoverSheetView", "PRUIPosterView", "PRUIWallpaperView", "SBFWallpaperView",
                    "SBFStaticWallpaperView", "CSBackgroundView", "SBWallpaperView"];
const HOME_HOSTS = ["SBWallpaperView", "SBFWallpaperView", "SBHomeScreenWallpaperView", "SBFStaticWallpaperView"];
const LOCK_MANAGERS = ["SBLockScreenManager", "SBLockStateAggregator"];
const BG_RE = /Wallpaper|Poster|Background|Backdrop|Canvas/i;                 // subviews we want the web view to sit above
const WEB_TAG = 934521;

const DEFAULT_HTML =
"<!doctype html><html><head><meta name=viewport content='width=device-width,initial-scale=1,viewport-fit=cover'>" +
"<style>html,body{margin:0;padding:0;width:100%;height:100%;background:#05060a;overflow:hidden}" +
"canvas{display:block;position:fixed;top:0;left:0;width:100%;height:100%}</style></head>" +
"<body><canvas id=c></canvas><script>" +
"var c=document.getElementById('c'),x=c.getContext('2d'),W,H,DPR=Math.min(2,window.devicePixelRatio||1);" +
"function size(){W=c.width=innerWidth*DPR;H=c.height=innerHeight*DPR;}size();addEventListener('resize',size);" +
"var P=[];for(var i=0;i<90;i++)P.push({x:Math.random(),y:Math.random(),r:(Math.random()*2+0.4)*DPR,s:Math.random()*0.00008+0.00002,a:Math.random()*0.6+0.2});" +
"function aurora(t){var g=x.createLinearGradient(0,0,W,H);var h=(t*0.00003)%1;" +
"g.addColorStop(0,'hsla('+(200+Math.sin(t*0.0002)*40)+',70%,10%,1)');" +
"g.addColorStop(0.5,'hsla('+(270+Math.sin(t*0.00015)*50)+',65%,14%,1)');" +
"g.addColorStop(1,'hsla('+(190+Math.cos(t*0.00018)*40)+',75%,9%,1)');x.fillStyle=g;x.fillRect(0,0,W,H);}" +
"function blob(t,cx,cy,rad,hue){var g=x.createRadialGradient(cx,cy,0,cx,cy,rad);" +
"g.addColorStop(0,'hsla('+hue+',80%,55%,0.22)');g.addColorStop(1,'hsla('+hue+',80%,55%,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,rad,0,7);x.fill();}" +
"function frame(t){aurora(t);" +
"blob(t,W*(0.3+0.1*Math.sin(t*0.0003)),H*(0.35+0.08*Math.cos(t*0.00025)),Math.max(W,H)*0.5,265);" +
"blob(t,W*(0.72+0.1*Math.cos(t*0.0002)),H*(0.7+0.06*Math.sin(t*0.0003)),Math.max(W,H)*0.45,195);" +
"x.globalCompositeOperation='lighter';" +
"for(var i=0;i<P.length;i++){var p=P[i];p.y-=p.s;if(p.y<-0.05)p.y=1.05;var px=p.x*W+Math.sin(t*0.0004+i)*6*DPR,py=p.y*H;" +
"x.beginPath();x.arc(px,py,p.r,0,7);x.fillStyle='rgba(180,210,255,'+p.a+')';x.fill();}" +
"x.globalCompositeOperation='source-over';requestAnimationFrame(frame);}requestAnimationFrame(frame);" +
"</script></body></html>";

let on = true, lastSaid = "", dumped = false;
let webs = [];                                                  // our WKWebViews

function say(msg) { if (msg !== lastSaid) { lastSaid = msg; log("LockHTML:", msg); } }
function arrLen(a) { return a ? (a.length !== undefined ? a.length : (a.count ? a.count() : 0)) : 0; }
function arrAt(a, i) { return a[i] !== undefined ? a[i] : a.objectAtIndex_(i); }
function trim(s) { return String(s || "").replace(/^\s+|\s+$/g, ""); }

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
// "Is the lock screen / cover sheet actually on screen" - the right signal to hide the backdrop once you reach home.
function lockVisible() {
  const c = cls("SBCoverSheetPresentationManager");
  if (c) { try { const m = c.sharedInstance ? c.sharedInstance() : null;
    if (m) { if (m.isVisible) return !!m.isVisible(); if (m.isPresented) return !!m.isPresented(); } } catch (e) {} }
  return locked();
}

// --- WebKit ---------------------------------------------------------------------------------------------------
function webClass() {
  let k = cls("WKWebView");
  if (!k) { try { const b = cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/WebKit.framework"); if (b) b.load(); } catch (e) {} k = cls("WKWebView"); }
  return k;
}
function loadContent(web) {
  const src = String(pref("source") || "Built-in animation");
  if (src.indexOf("Web") >= 0) {
    const u = trim(pref("url"));
    if (u) { try { web.call("loadRequest:", cls("NSURLRequest").requestWithURL_(cls("NSURL").URLWithString_(u))); say("loading " + u); return; } catch (e) { say("could not load URL (" + e + ") - using the built-in animation"); } }
    else say("no URL set - using the built-in animation");
  }
  try { web.call("loadHTMLString:baseURL:", DEFAULT_HTML, null); say("built-in animation loaded"); } catch (e) { say("loadHTMLString failed: " + e); }
}

// --- mounting: a web-view subview above the wallpaper --------------------------------------------------------
function bgInsertIndex(host) {                                   // index just above the last background-ish subview
  const subs = host.subviews(), n = arrLen(subs); let idx = n > 0 ? 1 : 0, dump = [];
  for (let i = 0; i < n; i++) { try { const v = arrAt(subs, i), c = String(v.class()); dump.push(i + ":" + c); if (BG_RE.test(c)) idx = i + 1; } catch (e) {} }
  if (!dumped) { dumped = true; log("LockHTML:", String(host.class()), "subviews [" + dump.join(", ") + "] -> insert at", idx); }
  return idx;
}
function makeWeb(host) {
  const WK = webClass();
  if (!WK) { say("WebKit is not available in SpringBoard - HTML cannot render here"); return null; }
  const b = host.bounds(), frame = [0, 0, b[2], b[3]];
  try {
    const cfg = cls("WKWebViewConfiguration").alloc().init();
    const web = WK.alloc().call("initWithFrame:configuration:", frame, cfg);
    web.setTag_(WEB_TAG); web.setOpaque_(false);
    const clear = cls("UIColor").clearColor(); web.setBackgroundColor_(clear);
    web.setUserInteractionEnabled_(!!pref("touch"));
    try { const sv = web.scrollView(); if (sv) { sv.setScrollEnabled_(false); sv.setOpaque_(false); sv.setBackgroundColor_(clear); } } catch (e) {}
    whenGone(web, "setHidden:", 1);
    host.call("insertSubview:atIndex:", web, bgInsertIndex(host)); webs.push(web);
    loadContent(web);
    return web;
  } catch (e) { say("web view could not be created: " + e); return null; }
}
function ensureWebOn(host) {
  const subs = host.subviews(), n = arrLen(subs);
  for (let i = 0; i < n; i++) { try { const v = arrAt(subs, i); if (v.tag && v.tag() === WEB_TAG) return v; } catch (e) {} }
  return makeWeb(host);
}
function applyHosts(names) {
  const hosts = hostsFor(names);
  if (!hosts.length) { say("no wallpaper view found yet"); unmount(); return; }
  const desc = [];
  for (const h of hosts) {
    const b = h.bounds(), frame = [0, 0, b[2], b[3]];
    const web = ensureWebOn(h); if (!web) return;
    web.setFrame_(frame); web.setUserInteractionEnabled_(!!pref("touch")); web.setHidden_(false);
    desc.push(String(h.class()) + " " + Math.round(b[2]) + "x" + Math.round(b[3]));
  }
  const s = screenSize();
  say("showing on " + hosts.length + " view(s): " + desc.join(", ") + " | screen " + Math.round(s[0]) + "x" + Math.round(s[1]));
}
function unmount() { for (const web of webs) { try { web.setHidden_(true); } catch (e) {} } }
function teardown() { for (const web of webs) { try { web.removeFromSuperview(); } catch (e) {} } webs = []; }

// --- tick ----------------------------------------------------------------------------------------------------
function tick() {
  if (!on) { unmount(); return; }
  const where = String(pref("where") || "Lock screen"), onLock = lockVisible();
  if (onLock && (where === "Lock screen" || where === "Both")) applyHosts(LOCK_HOSTS);
  else if (!onLock && (where === "Home screen" || where === "Both")) applyHosts(HOME_HOSTS);
  else unmount();
}

log("LockHTML: start on", device.model, "iOS", device.system, "| WKWebView:", !!webClass());
tick();
every(1, tick);
onPrefs(() => { teardown(); tick(); });
onSwitch(state => { on = state; if (!on) unmount(); tick(); });
