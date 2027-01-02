// Axon27 - the apps of your notifications in a row under the clock. Tap one to see only what it sent, tap it again for everything.
//
// Nothing is deleted or changed: iOS itself can keep the notifications of an app out of the list (it does so in a Focus), and this asks it to.
// The row stands still under the clock, and goes up with the list when you scroll further.
//
// Written from scratch. Idea: Axon by Nepeta, after Priority Hub by Thomas Finch.

const ROW = 771100, BADGE = 771101, FIRST = 771110, GAP = 10, DOWN = 4;      // tags to find my views again; the space below the row, and above it
const TAP = "accessibilityActivate";                             // what a tap on one of my buttons calls (VoiceOver calls it too)
const SPACER = "CSProminentUISpacerViewController", SETTLE = "_scrollToSystemPreferredPageTypeIfPossible";
let spacer = null, known = false;                                // the empty item in the list that stands for the clock; known: I have its real height
let on = true, keep = "", row = null, base = 236, room = 0, soon = false, asking = false;      // keep: the app you tapped; base: how high the clock is for the list; room: what the row takes below it

const safely = (what, fn) => { try { return fn(); } catch (e) { log("Axon27: " + what + " failed: " + String(e).slice(0, 200)); return null; } };
const choice = (key, other) => String(pref(key) || other);
const white = (w, a) => cls("UIColor").colorWithWhite_alpha_(w, a);
const size = () => ({ Small: 36, Medium: 44, Large: 52 })[choice("size", "Medium")] || 44;
const high = () => size() + (bare() ? 12 : 20);                   // how high the row is
const bare = () => choice("look", "Glass") === "No background";
function smooth(seconds, fn) { const V = cls("UIView"); V.beginAnimations_context_(null, null); V.setAnimationDuration_(seconds); V.setAnimationCurve_(0); V.setAnimationBeginsFromCurrentState_(true); try { fn(); } finally { V.commitAnimations(); } }
function still(fn) { const V = cls("UIView"), was = V.areAnimationsEnabled(); V.setAnimationsEnabled_(false); try { fn(); } finally { V.setAnimationsEnabled_(was); } }

// --- what is in the list -----------------------------------------------------------------------------------------
const OLDER = "NCNotificationCombinedSectionList";
let list = null;                                                 // { view: the list, owner: the controller of it, root: its sections, lock: the lock screen's controller above it }
function parts() {
  if (list && list.view.window()) return list;
  const view = views("NCNotificationModernListView")[0]; if (!view) return null;
  let r = view, owner = null, lock = null;
  for (let i = 0; r && i < 40 && !lock; i++, r = r.nextResponder()) { const c = String(r.class()); if (c === "NCNotificationStructuredListViewController") owner = r; else if (c === "CSCombinedListViewController") lock = r; }
  return list = owner && lock ? { view, owner, lock, root: owner.listModel() } : null;
}
function sections(l, every) {                                    // the new ones, and the older ones ("Notification Center") if you see them; every: also if you do not
  const past = every || !!l.root.isNotificationHistoryRevealed(); return l.root.notificationListSections().filter(s => { const c = String(s.class()); return c === "NCNotificationStructuredSectionList" || (past && c === OLDER); });
}
const array = x => !x ? [] : Array.isArray(x) ? x : x.respondsToSelector_("array") ? [...x.array()] : [...x.allObjects()];
function count(l, every) {                                       // [{ id, number, at, request }]
  const found = [], add = r => { const id = String(r.sectionIdentifier()), t = r.timestamp(), at = t ? (t instanceof Date ? t.getTime() / 1000 : Number(t.timeIntervalSince1970())) : 0; let a = found.find(x => x.id === id); if (!a) found.push(a = { id, number: 0, at: 0, request: r }); a.number++; if (at > a.at) { a.at = at; a.request = r; } };
  asking = true;
  try {
    for (const s of sections(l, every)) {
      for (const r of s.allNotificationRequests() || []) add(r);
      if (keep) for (const x of [s, ...(String(s.class()) === OLDER ? s.sectionLists() || [] : [])]) { const away = x.filteredNotificationRequests() || {}; for (const id of Object.keys(away)) for (const r of array(away[id])) if (!x._shouldFilterNotificationRequest_(r)) add(r); }      // (what a Focus hides stays a secret)
    }
  } finally { asking = false; }
  const order = choice("order", "Newest first"); for (const a of found) a.name = nameOf(a.id);
  return found.sort((a, b) => order === "Most notifications" && b.number !== a.number ? b.number - a.number : order === "App name" ? a.name.localeCompare(b.name) : b.at - a.at);
}
const names = [];
function nameOf(id) { const k = names.find(x => x[0] === id); if (k) return k[1]; const a = cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(id), n = a ? String(a.displayName()) : id.split(".").pop(); names.push([id, n]); return n; }
const isApp = id => !!cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(id);
function iconOf(a) { const own = a.request.content() ? a.request.content().icon() : null; return own && !isApp(a.id) ? own : cls("UIImage")._applicationIconImageForBundleIdentifier_format_scale_(a.id, 2, 3); }

// --- showing one app ---------------------------------------------------------------------------------------------
// iOS asks here about each notification whether it stays out of the list. What iOS itself keeps out stays out.
hook("NCNotificationStructuredSectionList", "_shouldFilterNotificationRequest:", (self, orig, r) => on && keep && !asking && r && String(r.sectionIdentifier()) !== keep ? true : orig(r));
// Back from a short pile to a longer one, iOS leaves it too low. SETTLE is its own way to put that right; a list you have opened stays where it is.
// The cards get the shape for their new place in the pile only when the list moves, so once it stands still it moves by one point and back.
let turns = 0, later = false;                                    // later: the list was not on screen when the filter ended
const busy = v => !v.window() || v.isTracking() || v.isDecelerating();
function settle(l) {
  later = !l.view.window(); if (busy(l.view)) return; l.view.layoutIfNeeded(); if (l.root.respondsToSelector_(SETTLE)) l.root[SETTLE]();
  const turn = ++turns; let tries = 0; const wait = () => { if (turn !== turns || busy(l.view)) return; if (l.view.performingContentOffsetAnimation() && ++tries < 20) after(0.08, wait); else safely("the shape of the cards", () => nudge(l.view)); }; after(0.05, wait);
}
const nudge = v => still(() => { const y = v.contentOffset()[1]; for (const d of [1, 0]) { v.setContentOffset_([0, y + d]); v.layoutIfNeeded(); } });
function show(id) {                                              // only this app; "" is everything
  if (keep === id) return; const l = parts() || list; if (!l) return; const all = count(l, true).map(a => a.id); keep = id;      // (also the older ones you do not see now: they may not stay away when the filter ends)
  for (const a of all) l.owner.toggleFilteringForSectionIdentifier_shouldFilter_(a, !!id && a !== id);
  safely("the place of the list", () => settle(l)); fresh();
}

// --- the row -----------------------------------------------------------------------------------------------------
function build(l) {
  const V = cls("UIView"), box = V.alloc().init(); box.setTag_(ROW); box.setAlpha_(0); whenGone(box, "removeFromSuperview", 0);
  const scroll = cls("UIScrollView").alloc().init(); scroll.setShowsHorizontalScrollIndicator_(false); scroll.setScrollsToTop_(false); scroll.setClipsToBounds_(true);
  let glass = null; if (!bare()) { glass = cls("UIVisualEffectView").alloc().initWithEffect_(cls("UIGlassEffect").effectWithStyle_(1)); glass.setUserInteractionEnabled_(false); glass.layer().setCornerCurve_("continuous"); box.addSubview_(glass); }
  box.addSubview_(scroll); const host = l.view.superview().superview(), mark = V.alloc().init(); host.addSubview_(box);
  // Auto Layout holds the row under the clock and lets the list push it up, so no script has to run while you scroll. The mark goes along with the list, where its first notification begins.
  mark.setUserInteractionEnabled_(false); whenGone(mark, "removeFromSuperview", 0); l.view.addSubview_(mark); box.setTranslatesAutoresizingMaskIntoConstraints_(false);
  const top = box.topAnchor().constraintEqualToAnchor_constant_(host.topAnchor(), base + DOWN), push = box.bottomAnchor().constraintLessThanOrEqualToAnchor_constant_(mark.topAnchor(), DOWN - GAP - 7), W = box.widthAnchor().constraintEqualToConstant_(100), H = box.heightAnchor().constraintEqualToConstant_(high());
  top.setPriority_(750); for (const c of [top, push, W, H, box.centerXAnchor().constraintEqualToAnchor_(host.centerXAnchor())]) c.setActive_(true);
  row = { box, scroll, glass, host, mark, top, W, H, cells: [], look: looks() };
}
const gone = r => { r.box.removeFromSuperview(); r.mark.removeFromSuperview(); };
const style = () => Number(cls("UIScreen").mainScreen().traitCollection().userInterfaceStyle());      // light or dark
const looks = () => [choice("look", ""), choice("size", ""), !!pref("numbers"), style()].join();
function cell(a, i) {
  const s = size(), b = cls("UIButton").buttonWithType_(0), pic = cls("UIImageView").alloc().initWithImage_(iconOf(a)), n = cls("UILabel").alloc().init(), C = s + 14;
  b.setTag_(FIRST); b.setBounds_([0, 0, C, high()]); pic.setFrame_([7, (high() - s) / 2, s, s]); pic.setUserInteractionEnabled_(false); pic.setOverrideUserInterfaceStyle_(style()); b.addSubview_(pic);      // (the lock screen counts as dark and would give the dark icons)
  n.setTag_(BADGE); n.setFont_(cls("UIFont").systemFontOfSize_weight_(12, 0.3)); n.setTextAlignment_(1); n.setBackgroundColor_(white(1, 1)); n.setTextColor_(white(0, 1)); n.setClipsToBounds_(true); n.layer().setCornerRadius_(9); n.setHidden_(true); b.addSubview_(n);
  b.addTarget_action_forControlEvents_(b, TAP, 64); row.scroll.addSubview_(b); b.setAlpha_(0);
  return { id: a.id, b, pic, n, number: -1 };
}
function fill(l, apps) {
  const s = size(), C = s + 14, H = high(), wide = Number(l.view.bounds()[2]), all = apps.length * C, W = Math.min(all + (bare() ? 0 : 8), wide - 28), left = (W - all) / 2, old = row.cells;
  row.cells = apps.map((a, i) => old.find(c => c.id === a.id) || null);
  for (const c of old) if (!row.cells.includes(c)) { smooth(0.25, () => c.b.setAlpha_(0)); after(0.3, () => c.b.removeFromSuperview()); }
  const first = old.length === 0, place = () => { row.top.setConstant_(base + DOWN); row.W.setConstant_(W); row.H.setConstant_(H); row.mark.setFrame_([0, l.view.firstItemOffset(), 1, 1]); row.host.layoutIfNeeded(); row.scroll.setFrame_([0, 0, W, H]); if (row.glass) { row.glass.setFrame_([0, 0, W, H]); row.glass.layer().setCornerRadius_(H / 2); } row.scroll.layer().setCornerRadius_(bare() ? 0 : H / 2); row.scroll.setContentSize_([Math.max(W, all + (bare() ? 0 : 8)), H]); };
  const spot = i => [Math.max(left, bare() ? 0 : 4) + i * C + C / 2, H / 2];
  still(() => { if (first) place(); apps.forEach((a, i) => { if (!row.cells[i]) { const c = row.cells[i] = cell(a, i); c.b.setCenter_(spot(i)); } }); });
  apps.forEach((a, i) => { const c = row.cells[i]; if (c.number === a.number) return; c.number = a.number; const show = !!pref("numbers") && a.number > 1; c.n.setHidden_(!show); c.b.setAccessibilityLabel_(a.name + ", " + a.number); if (!show) return;
    const t = a.number > 99 ? "99+" : String(a.number), w = Math.max(18, 10 + t.length * 8); c.n.setText_(t); still(() => c.n.setFrame_([7 + s - w + 6, (H - s) / 2 - 5, w, 18])); });
  (first ? still : f => smooth(0.3, f))(() => { place(); row.cells.forEach((c, i) => { c.b.setCenter_(spot(i)); }); });
  smooth(0.25, () => row.cells.forEach(c => { const me = c.id === keep; c.b.setAlpha_(!keep || me ? 1 : 0.38); c.pic.setTransform_(me ? [1.1, 0, 0, 1.1, 0, 0] : [1, 0, 0, 1, 0, 0]); }));
}
function space(l, want) {                                        // the list keeps the room for the row free, so an open list begins below it
  if (Math.abs(room - want) < 0.5) return; room = want;
  if (!spacer) for (const s of l.root.notificationListSections()) if (!spacer && s.respondsToSelector_("supplementaryViewControllers")) spacer = [...(s.supplementaryViewControllers() || [])].find(v => String(v.class()) === SPACER) || null;
  if (spacer) { if (!known) base = spacer.topMarginToMimic(); known = true; spacer.setTopMarginToMimic_(base); }
}
function update() {
  const l = parts(); if (!l) return; let apps = on ? count(l) : [];
  if (keep && !apps.find(a => a.id === keep)) { show(""); return; }      // the last one of this app is gone: everything again
  if (apps.length < 2 && !keep) apps = [];
  if (row && (row.look !== looks() || !row.box.superview())) { gone(row); row = null; }
  if (!apps.length) { if (row && !on) { gone(row); row = null; } else if (row) { const r = row; row = null; smooth(0.25, () => r.box.setAlpha_(0)); after(0.3, () => gone(r)); } space(l, 0); return; }
  if (!row) still(() => build(l)); space(l, high() + GAP); fill(l, apps);
  if (row.box.alpha() < 1) smooth(0.3, () => row.box.setAlpha_(1));
  if (later && l.view.window()) settle(l);
}
function fresh() { if (soon) return; soon = true; after(0.03, () => { soon = false; safely("the row", update); }); }

// --- when something changes --------------------------------------------------------------------------------------
// iOS has an empty item at the top of the list that is as high as the clock. With the row it is a little higher, and iOS works out everything else from that.
hook(SPACER, "setTopMarginToMimic:", (self, orig, h) => { spacer = self; known = true; if (h !== base) { base = h; fresh(); } orig(h + room); });
const LIST = "NCNotificationStructuredListViewController";
hook(LIST, "insertNotificationRequest:", (self, orig, r) => { if (keep && r && String(r.sectionIdentifier()) !== keep) safely("showing everything", () => show("")); orig(r); fresh(); });      // (something new of another app: never hide that)
for (const m of ["removeNotificationRequest:", "modifyNotificationRequest:", "notificationsLoadedForSectionIdentifier:"]) hook(LIST, m, (self, orig, x) => { orig(x); fresh(); });
hook("CSCombinedListViewController", "notificationStructuredListViewController:isNotificationsHistoryRevealed:", (self, orig, l, yes) => { orig(l, yes); fresh(); });
hook("UIButton", TAP, (self, orig) => {
  if (self.tag() !== FIRST || !row) return orig();
  const c = row.cells.find(c => c.b.isEqual_(self)); if (c) after(0, () => safely("a tap", () => { if (pref("buzz")) cls("UISelectionFeedbackGenerator").alloc().init().selectionChanged(); show(keep === c.id ? "" : c.id); })); return true;
});
hook("CSCoverSheetViewController", "viewWillAppear:", (self, orig, animated) => { orig(animated); fresh(); });
// The next time you look, everything is there again: after unlocking, and after the display went dark.
const again = () => { if (keep) safely("showing everything", () => show("")); };
hook("CSCoverSheetViewController", "viewDidDisappear:", (self, orig, animated) => { orig(animated); again(); });
hook("SBBacklightController", "_notifyObserversWillTransitionToBacklightState:source:", (self, orig, state, source) => { if (state !== 1) again(); else fresh(); orig(state, source); });      // (1 is on; then the icons may have to become light or dark)
onPrefs(fresh);
onSwitch(now => { if (!now) safely("showing everything", () => show("")); on = now; soon = false; safely("the row", update); });      // (jinsb's timers stop with the tweak)
log("Axon27: ready, " + device.model + ", iOS " + device.system); fresh();
