// Barmoji Reborn - a row of emoji in the empty space under the keyboard. Tap one and it is typed.
// The idea is from the jailbreak tweak Barmoji by CPDigitalDarkroom. All of this is written new. Asked for by ZooByYear23 on X.
// The row is a small window of SpringBoard, just above the keyboard. It is only as large as the row, so all keys still work.
// The emoji goes to the text field as a text event, the kind Braille keyboards send: the clipboard is only used with the setting "Copy and paste".

const HOST = "_UIKeyboardLayerHostView", FIRST = 73900;          // where SpringBoard shows a keyboard; the tag of my first button
const CELL = 46, HIGH = 44, SIDE = 64, MID = 41, KEYS = 240, NEAR = 6;      // width and height of an emoji, room for the keys left and right, the middle of the row above the bottom edge, a height where there are keys for sure
const LATER = 0.034;                                             // the keyboard starts to slide this much after SpringBoard hears of it
const LEVEL = 1306;                                              // the keyboard is at 1305
const POPULAR = "😂❤️🔥😭👍🙏😍💀🎉😊👀🥹";
const TOOLS = typeof __jinsb === "object" && __jinsb && __jinsb.tools && __jinsb.tools.C ? __jinsb.tools : null;     // only the newer jinsb can send events
let until = 0;                                                   // the row came together with a keyboard that is still sliding in: believe it until then
let first = 0, begin = 0, way = 0;                                // the slide: when SpringBoard heard of it, when it starts, how far it goes
let top = 0, from = 9999, pulled = false;                        // where the keyboard begins, where a finger came down, and is it pulling the keyboard down?
let on = true, bar = null, shown = false, coming = false, watching = false, round = 0, quiet = 0, moving = 0, settled = 0, swipe = 0, left = 0, told = false, bent = false, client = 0n;       // bar: { box, scroll, fade, faces: [[text, button], ...], key }

const say = text => log("Barmoji: " + text);
function safely(what, fn) { try { return fn(); } catch (e) { say(what + " failed: " + String(e).slice(0, 200)); return null; } }
const app = () => cls("UIApplication").sharedApplication(), screen = () => cls("UIScreen").mainScreen();
const remote = () => cls("_UIRemoteKeyboards").sharedRemoteKeyboards();     // what iOS says to all about the keyboard: it knows first when one leaves
const now = () => Number(cls("NSProcessInfo").processInfo().systemUptime());
const keyboards = () => app().systemUIScenesCoordinator().inputUISceneController();

// --- the emoji ---------------------------------------------------------------------------------------------------
function split(text) {                                           // one piece for each emoji, also for families, flags and skin colors
  const all = typeof Intl === "object" && Intl.Segmenter ? [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].map(x => x.segment) : [...text];
  return all.filter(x => x.trim()).slice(0, 40);
}
function emoji() {
  const own = split(String(pref("own") || "")); if (String(pref("emoji")) === "My own" && own.length) return own;
  const used = safely("the recently used emoji", () => cls("EMFEmojiPreferencesClient").alloc().init().recentEmojisByFillingWithPrepopulatedEmojisUpTo_(24).map(x => String(x.string())));
  return used && used.length ? used : split(POPULAR);
}

// --- typing ------------------------------------------------------------------------------------------------------
const bytes = text => { let n = 0; for (const c of text) { const u = c.codePointAt(0); n += u < 0x80 ? 1 : u < 0x800 ? 2 : u < 0x10000 ? 3 : 4; } return n; };
function type(text) {                                            // to the app that has the cursor
  const C = TOOLS.C, e = C("IOHIDEventCreateUnicodeEvent", C("CFAllocatorGetDefault"), C("mach_absolute_time"), TOOLS.mem(text), BigInt(bytes(text)), 0n, 0n, 0n); if (!e) return say("no text event");
  TOOLS.wrap(TOOLS.nativeAt(e)).setDoubleValue_forField_(1, 0x1E0001); C("BKSHIDEventSendToFocusedProcess", e); C("CFRelease", e);
}
function key(usage, down) {                                      // a key of a hardware keyboard, the way jinsb's ClipLog does it
  const C = TOOLS.C, memory = C("CFAllocatorGetDefault"); if (!client) client = C("IOHIDEventSystemClientCreate", memory); if (!client) return say("no key event");
  const e = C("IOHIDEventCreateKeyboardEvent", memory, C("mach_absolute_time"), 7n, BigInt(usage), BigInt(down), 0n); if (!e) return say("no key event");
  C("IOHIDEventSetSenderID", e, 0x8000000817319375n); C("IOHIDEventSystemClientDispatchEvent", client, e); C("CFRelease", e);
}
function paste(text) {                                           // the other way: the emoji on the clipboard, then Command-V
  cls("UIPasteboard").generalPasteboard().setString_(text); [[0xE3, 1], [0x19, 1], [0x19, 0], [0xE3, 0]].forEach(([usage, down], i) => after(0.05 + i * 0.04, () => safely("pasting", () => key(usage, down))));
}

// --- the row -----------------------------------------------------------------------------------------------------
function animate(seconds, fn) { const V = cls("UIView"); V.beginAnimations_context_(null, null); V.setAnimationDuration_(seconds); fn(); V.commitAnimations(); }
function make(scene) {
  const box = cls("UIWindow").alloc().initWithWindowScene_(scene), scroll = cls("UIScrollView").alloc().initWithFrame_([0, 0, 100, HIGH]);
  scroll.setShowsHorizontalScrollIndicator_(false); scroll.setShowsVerticalScrollIndicator_(false); scroll.setContentInsetAdjustmentBehavior_(2); scroll.setScrollsToTop_(false); scroll.setAlwaysBounceHorizontal_(true); scroll.setDecelerationRate_(0.99);
  box.setWindowLevel_(LEVEL); box.setBackgroundColor_(cls("UIColor").clearColor()); box.addSubview_(scroll); box.setAlpha_(0); box.setHidden_(true); whenGone(box, "setHidden:", 1);
  const fade = cls("SBHGradientView").alloc().initWithFrame_([0, 0, 100, HIGH]), C = cls("UIColor"), solid = C.blackColor(), none = C.clearColor();        // the emoji fade out at both ends
  safely("the soft ends", () => { fade.setStartPoint_([0, 0.5]); fade.setEndPoint_([1, 0.5]); fade.setColors_([none, solid, solid, none]); fade.setLocations_([0, 0.05, 0.95, 1]); box.setMaskView_(fade); });
  bar = { box, scroll, fade, faces: [], key: null };
}
function fill() {
  const list = emoji(), id = list.join(" "); if (bar.key === id) return; bar.key = id; for (const f of bar.faces) f[1].removeFromSuperview();
  const wide = Number(bar.scroll.bounds()[2]), start = Math.max(0, (wide - list.length * CELL) / 2);       // a few emoji sit in the middle
  bar.faces = list.map((text, i) => {
    const b = cls("UIButton").buttonWithType_(0); b.setFrame_([start + i * CELL, 0, CELL, HIGH]); b.setTag_(FIRST + i); b.setTitle_forState_(text, 0); b.titleLabel().setFont_(cls("UIFont").systemFontOfSize_(29));
    b.addTarget_action_forControlEvents_(b, "accessibilityActivate", 64); bar.scroll.addSubview_(b); return [text, b];
  });
  bar.scroll.setContentSize_([list.length * CELL, HIGH]); bar.scroll.setContentOffset_([0, 0]);
}
function place() {                                               // a small window of its own, one level above the keyboard
  const scene = app().windowSceneManager().activeDisplayWindowScene(), [, , w, h] = screen().bounds(), inside = [0, 0, w - 2 * SIDE, HIGH];
  if (!bar) make(scene); if (!bar.box.windowScene() || !bar.box.windowScene().isEqual_(scene)) bar.box.setWindowScene_(scene);
  bar.box.setTransform_([1, 0, 0, 1, 0, 0]); bar.box.setFrame_([SIDE, h - MID - HIGH / 2, w - 2 * SIDE, HIGH]); bar.scroll.setFrame_(inside); bar.fade.setFrame_(inside);
}
function show() { safely("showing the row", () => { place(); fill(); shown = true; bar.box.setHidden_(false); animate(0.12, () => bar.box.setAlpha_(1)); }); }      // a keyboard that is there already
function trust() { until = Date.now() + 1500; after(1.52, () => { if (shown && !coming) look(); }); }      // then look if it is really there
function arrive(far, heard) {                                    // with a keyboard that slides in now: the same way, in the same time
  safely("sliding in the row", () => { place(); if (!bar.key) fill(); shown = true; trust(); first = heard; glide(far, heard + LATER); bar.box.setAlpha_(1); bar.box.setHidden_(false); });
}
function glide(far, start) {
  const layer = bar.box.layer(), move = cls("CASpringAnimation").animationWithKeyPath_("transform.translation.y"); begin = start; way = far;
  move.setMass_(1); move.setStiffness_(438.65); move.setDamping_(41.888); move.setFromValue_(far); move.setToValue_(0); move.setDuration_(0.6);        // measured on an iPhone: a spring with a response of 0.3 s
  move.setBeginTime_(Number(layer.convertTime_fromLayer_(start, null))); move.setFillMode_("backwards"); layer.addAnimation_forKey_(move, "barmoji");
}
function prepare() { if (on && !shown) safely("getting ready", () => { place(); fill(); }); }        // so that nothing has to be loaded when a keyboard comes
function hide(seconds = 0.12, down = 0) {                        // down: how far it goes along with a keyboard that leaves
  if (!shown) return; shown = false; until = 0; const mine = bar; animate(seconds, () => { mine.box.setAlpha_(0); mine.box.setTransform_([1, 0, 0, 1, 0, down]); }); after(seconds + 0.05, () => { if (!shown) { mine.box.setHidden_(true); mine.box.layer().removeAnimationForKey_("barmoji"); } }); after(1, prepare);
}
hook("UIButton", "accessibilityActivate", (self, orig) => {       // what a tap on one of my buttons calls
  const i = Number(self.tag()) - FIRST; if (!(i >= 0 && i < 100)) return orig(); if (!on || !shown || !bar.faces[i]) return true;
  safely("typing", () => { const [text, b] = bar.faces[i]; if (String(pref("way")) === "Copy and paste") paste(text); else type(text);
    if (pref("tap") !== false) cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(0).impactOccurred();
    b.setTransform_([1.35, 0, 0, 1.35, 0, 0]); animate(0.25, () => b.setTransform_([1, 0, 0, 1, 0, 0])); });
  return true;
});

// --- when the keyboard comes and goes ----------------------------------------------------------------------------
function free() {                                                // a place for the row: upright, and not the lock screen. isUILocked comes more than a second late
  const lock = cls("SBLockScreenManager").sharedInstance(); return Number(app().activeInterfaceOrientation()) === 1 && !lock.isUILocked() && !lock.isLockScreenVisible();
}
const covers = up => { const s = screen(), [, , w, h] = s.bounds(); return !!keyboards().pointInScreenFixedCoordinateSpace_isInsideKeyboardContentOnDisplay_([w / 2, h - up], s.displayIdentity()); };
const CARD = "SBFluidSwitcherItemContainer";                     // every open app is in one: a card in the app switcher, as large as the screen when you use it
function seen(card) {                                            // 0: not on the screen, 1: a part of it, 2: it fills the screen. Measured where it is now, also halfway an animation
  if (!card.window() || card.isHidden()) return 0; const [, , w, h] = screen().bounds(), [x, y, a, b] = (card.layer().presentationLayer() || card.layer()).frame(); if (x >= w || y >= h || x + a <= 0 || y + b <= 0) return 0;
  return Math.abs(x) > NEAR || Math.abs(y) > NEAR || Math.abs(a - w) > NEAR || Math.abs(y + b - h) > NEAR ? 1 : 2;
}
function hosted() {                                              // does SpringBoard show a keyboard? An iPhone keeps it alive in the card of an app you left, so only the app in front counts
  let other = false; for (const v of views(HOST)) { if (!v.window()) continue; let x = v.superview(); while (x && !x.isKindOfClass_(cls(CARD))) x = x.superview(); if (!x) other = true; else if (seen(x) === 2) return true; }
  return other && (Date.now() - settled > 700 || ![...views(CARD)].some(x => seen(x)));           // not in an app: like the one of Spotlight
}
function full() {                                                // does the app fill the screen? (or is there none)
  if (Date.now() - swipe < 10000 || cls("SBMainSwitcherControllerCoordinator").sharedInstance().isAnySwitcherVisible()) { moving = 0; settled = Date.now(); return false; }
  const yes = ![...views(CARD)].some(x => seen(x) === 1); if (!yes) settled = Date.now(); moving = yes ? 0 : moving || Date.now(); return yes;
}
const whole = () => safely("looking at the app", full) !== false;
function ready() {                                               // is there a keyboard with the empty space under it?
  if (!on || pulled || !whole() || !hosted() || !free()) return false;
  // The honest sign is the text field the keyboard types into (focus). What iOS announced last (told) and keyboardVisible stay at "yes" when an app closes its keyboard while you leave it, and after the app switcher keyboardVisible can say "no" with a keyboard there.
  // The place alone proves nothing: while you swipe to another page iOS still gives the place of the keyboard that just closed. And after a finger pulled the keyboard down and let go (bent), iOS thinks it ends where the finger was, also the next time it opens
  const focus = !!keyboards().valueForKey_("_focusContext"), visible = remote().keyboardVisible(), place = covers(MID) && covers(KEYS); if (place) bent = false;
  if (!place && !(told && (bent || visible))) return false;
  return focus && (told || visible || !left);                    // once iOS said it is gone (left), only a new announcement brings it back: during a slow swipe to another page the text field and the place stay for as long as the finger does
}
const lost = () => bar.box.isHidden() || Number(bar.box.alpha()) < 0.5;       // the row should be there, but is not
function look() {
  if (shown && Date.now() < until && whole()) return;
  const yes = safely("looking for the keyboard", ready) === true; if (!yes) { coming = false; hide(moving || swipe ? 0.06 : 0.12); return; }
  if (coming || (shown && !safely("looking for the row", lost))) return; coming = true;
  after(0.05, () => { if (coming && safely("looking for the keyboard", ready) === true) show(); coming = false; });      // (normally arrive() was first)
}
const busy = () => Date.now() - swipe < 10000 || Date.now() - moving < 3000;       // a swipe from the bottom, or the app is on its way to or from the app switcher
function watch(again) {                                          // as long as there is a keyboard, so that the row is never missing and never left behind: it can come back or shrink without a word from iOS
  quiet = 0; if ((watching && !again) || !on) return; watching = true; const mine = ++round;
  const next = () => after(busy() ? 0.03 : 0.2, () => { if (mine !== round) return; look(); quiet = shown || busy() || safely("looking for a keyboard", () => hosted() && covers(MID)) ? 0 : quiet + 1; if (quiet > 15) watching = false; else next(); }); next();       // 3 seconds without one: enough, the next one says hello
}
function start() { if (until) until = Math.min(until, Date.now() + 400); look(); watch(); }      // after unlocking, iOS takes almost a second to get here
function stop() {
  pulled = false; coming = false; if (!on || Date.now() >= until) return hide(0.04);
  const was = until; after(0.12, () => { if (until === was && !hosted()) hide(0.04); });          // while the keyboard slides in, iOS often swaps the view: a new one comes at once
}

const fits = !/^iPad/.test(String(device.model)) && Number(screen()._displayCornerRadius()) > 0;       // an iPhone with a home button has no empty space
if (!TOOLS) say("needs a recent jinsb with \"Stay without jinsb\" on"); else if (!fits) say("no empty space under the keyboard of this device");
else {
  hook(HOST, "didMoveToWindow", (self, orig) => { orig(); safely("a keyboard", () => { if (!on) return; if (self.window()) start(); else if (!hosted()) stop(); else look(); }); });
  hook("_UIRemoteKeyboards", "didHandleKeyboardChange:shouldConsiderSnapshottingKeyboard:isLocalEvent:", (self, orig, x, snap, local) => {
    const heard = on ? now() : 0, r = orig(x, snap, local); if (on && x) safely("a keyboard that moves", () => {
      const [, y, , h] = x.keyboardPosition(), tall = Number(screen().bounds()[3]); if (x.keyboardOnScreen() && h >= KEYS && y > tall / 3 && y + h < tall + 1) { top = y; told = true; watch(); if (!shown && !pulled && y + h > tall - 1 && free() && whole()) { coming = false; if (x.animated() && heard) arrive(h, heard); else { show(); trust(); } }
        else if (shown && heard - first > 0.032 && heard - first < 0.12) glide(way, heard + 0.008 + Math.min(0.04, Math.max(0, heard - first - 0.035))); }      // iOS says it again with the exact height, normally after 0.03 s. Later: a slow start, like the first keyboard after a restart. The row is still below the screen then
      else { told = false; left = Date.now(); if (shown) { coming = false; hide(0.08, 70); } }
    }); return r;
  });
  hook("_UISystemGestureWindow", "sendEvent:", (self, orig, e) => {         // SpringBoard sees all fingers, for its own gestures. Only looked at while the row shows: is one pulling the keyboard down?
    if (shown || pulled) safely("a finger", () => { const all = e.allTouches(); if (!all || Number(all.count()) !== 1) return; const t = all.anyObject(), phase = Number(t.phase()), y = Number(t.locationInView_(null)[1]);
      if (phase === 0) from = y; else if (phase === 1) { if (shown && top && from < top - 50 && y > top - 50) { pulled = true; hide(0.1, 40); } } else if (phase > 2) { from = 9999; if (pulled) after(0.18, () => { pulled = false; bent = true; look(); }); } });
    return orig(e);
  });
  const swiping = (name, yes) => hook("SBMainSwitcherControllerCoordinator", "fluidSwitcherGestureManager:" + name + ":", (self, orig, a, b) => { const r = orig(a, b); swipe = yes ? Date.now() : 0; if (on) safely("a swipe", () => { if (yes) { coming = false; hide(0.03); } watch(true); }); return r; });
  swiping("didBeginGesture", true); swiping("didEndGesture", false);
  hook("SBInputUISceneController", "keyboardInputRehostingSceneDidUpdate:", (self, orig, x) => { orig(x); if (on) after(0, () => { look(); watch(); }); });
  const find = () => { look(); watch(); };
  onSwitch(yes => { on = !!yes; if (on) { look(); watch(true); } else stop(); });
  onPrefs(() => { if (shown) safely("the settings", fill); else prepare(); });
  after(0.1, () => { if (on) find(); }); after(1, prepare);
  say("1.0 ready, " + device.model + ", iOS " + device.system);
}
