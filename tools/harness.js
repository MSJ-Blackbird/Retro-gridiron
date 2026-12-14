// Headless loader for Retro Gridiron. Runs index.html's script and game.js in a Node vm
// with stubbed DOM, canvas, IndexedDB and animation frames, the same way they share globals
// in the browser. No dependencies. Used by tools/sim.js and tools/test-saves.js.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");

// Small seeded PRNG so a run can be repeated exactly with --seed.
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Generic DOM element stub: records event listeners so tests can fire them.
function el(tag) {
  const e = {
    tag, style: { setProperty() {}, cssText: "" }, dataset: {}, children: [], listeners: {}, innerHTML: "", textContent: "",
    classList: { toggle() {}, add() {}, remove() {} }, scrollLeft: 0, clientWidth: 844, width: 0, height: 0,
    appendChild(c) { this.children.push(c); c.parent = this; return c; }, remove() { this.removed = true; },
    addEventListener(k, f) { (this.listeners[k] = this.listeners[k] || []).push(f); },
    fire(k, ev) { (this.listeners[k] || []).forEach(f => f(ev)); },
    closest() { return null; }, click() {},
  };
  if (tag === "canvas") {
    // Every 2D context call is a no-op; properties can be set freely.
    const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (o[k] = () => {})), set: (o, k, v) => { o[k] = v; return true; } });
    e.getContext = () => ctx;
  }
  return e;
}

// In-memory IndexedDB, just enough for index.html's DB()/kv() helpers (async like the real one).
function fakeIDB(store) {
  const later = f => setImmediate(f);
  return {
    open() {
      const r = {}; later(() => {
        r.result = {
          objectStoreNames: { contains: () => true }, createObjectStore() {},
          transaction() {
            const t = {};
            const req = res => { const q = { result: res }; return q; };
            t.objectStore = () => ({
              get: k => req(store.has(k) ? JSON.parse(store.get(k)) : undefined), // structured-clone-ish
              put: (v, k) => { store.set(k, JSON.stringify(v)); return req(k); },
              delete: k => { store.delete(k); return req(undefined); },
            });
            later(() => t.oncomplete && t.oncomplete());
            return t;
          },
        };
        if (r.onupgradeneeded && !store.__init) { store.__init = 1; r.onupgradeneeded(); }
        r.onsuccess && r.onsuccess();
      });
      return r;
    },
  };
}

// load({dir, seed, W, H}) -> { ctx, rg, db, app, toasts }
function load(opts = {}) {
  const dir = opts.dir || path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) throw new Error("No inline <script> in index.html");
  const game = fs.readFileSync(path.join(dir, "game.js"), "utf8");
  const rand = mulberry(opts.seed >>> 0 || 1);
  const db = new Map(), nodes = {}, toasts = [];
  const app = el("div"), toast = el("div"), file = el("input");
  const document = {
    documentElement: el("html"), body: el("body"),
    querySelector: s => s === "#app" ? app : s === "#toast" ? toast : s === "#file" ? file : (nodes[s] || null),
    querySelectorAll: () => [], createElement: el,
    // several scripts add document listeners (v2.9+); l[k] calls them all in order and waits for async ones
    addEventListener(k, f) { const L = (this.ls = this.ls || {}); (L[k] = L[k] || []).push(f); (this.l = this.l || {})[k] = async ev => { for (const g of L[k]) await g(ev); }; },
  };
  const ctx = {
    console, document, setTimeout, clearTimeout, setImmediate, URL, Blob, JSON,
    navigator: {}, innerWidth: opts.W || 844, innerHeight: opts.H || 390, devicePixelRatio: 1,
    indexedDB: fakeIDB(db), performance: { now: () => 0 },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}, addEventListener() {},
    confirm: () => true, alert() {},
  };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  vm.runInContext("Math.random=__r;", Object.assign(ctx, { __r: rand }));
  // Expose the top-level consts game.js relies on, plus anything tests need.
  const expose = `;globalThis.__rg={S,T,TEAMS,POS,SLOTS,LAYOUT,newCareer,makeRoster,save,loadAll,dbGet,dbPut,dbDel,render,
    setSeed:s=>{seed=s>>>0},
    upgradeSave:typeof upgradeSave=="function"?upgradeSave:null,
    SAVE_V:typeof SAVE_V!="undefined"?SAVE_V:null,MIGRATE:typeof MIGRATE!="undefined"?MIGRATE:null,okSave:typeof okSave!="undefined"?okSave:null};`;
  vm.runInContext(m[1] + expose, ctx, { filename: "index.html#script" });
  // v2.7+: other scripts the page loads before game.js (sprites.js)
  for (const src of (html.match(/<script src="([^"]+)"/g) || []).map(x => x.slice(13, -1)).filter(x => x !== "game.js"))
    vm.runInContext(fs.readFileSync(path.join(dir, src), "utf8"), ctx, { filename: src });
  vm.runInContext(game, ctx, { filename: "game.js" });
  ctx.__rg.setSeed(opts.seed || 1);
  // Patch toast capture after load (toast() writes textContent on #toast).
  Object.defineProperty(toast, "textContent", { set: v => toasts.push(v), get: () => toasts[toasts.length - 1] || "" });
  return { ctx, rg: ctx.__rg, db, app, toasts, rand };
}

module.exports = { load, mulberry };
