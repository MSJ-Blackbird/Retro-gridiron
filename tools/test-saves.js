#!/usr/bin/env node
// Save-format tests for Retro Gridiron.  node tools/test-saves.js [--dir path]
// Checks upgradeSave() in index.html and the real Load / Import paths, using the frozen
// save in tools/fixtures/save-v4.json. When you bump SAVE_V, keep the old fixture and add a
// new one (save-v5.json ...): every old fixture must still upgrade to the current version.
"use strict";
const fs = require("fs"), path = require("path"), { load } = require("./harness");
const A = process.argv.slice(2), dir = A.includes("--dir") ? A[A.indexOf("--dir") + 1] : undefined;
const FIX = path.join(__dirname, "fixtures");
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log("FAIL: " + msg); } };
const J = x => JSON.stringify(x), clone = x => JSON.parse(J(x));
const tick = () => new Promise(r => setImmediate(r));

// A career is usable if every team has a full starting lineup with numeric ratings.
function valid(rg, c) {
  if (!rg.okSave(c) || c.v !== rg.SAVE_V) return "bad header";
  for (const t of rg.TEAMS) { const ps = c.league[t.id]; if (!Array.isArray(ps)) return "no roster " + t.id;
    for (const [pos, n] of rg.LAYOUT) for (let i = 0; i < n; i++) { const p = ps.find(x => x.pos === pos && !x.bench && x.slot === i);
      if (!p) return `${t.id} missing ${pos}${i + 1}`; if (![...p.attrs, ...p.vis].every(Number.isFinite)) return `${t.id} ${p.name} bad ratings`; } }
  return null;
}

(async () => {
  const env = load({ dir, seed: 3 }), rg = env.rg, doc = env.ctx.document;
  const click = async ds => { await doc.l.click({ target: { closest: () => ({ dataset: ds }) } }); for (let i = 0; i < 4; i++) await tick(); };
  ok(typeof rg.upgradeSave === "function", "index.html has upgradeSave()");
  if (!rg.upgradeSave) return finish();

  // 1. current fresh career is valid and passes through untouched
  const fresh = rg.newCareer("KC");
  ok(fresh.v === rg.SAVE_V, "newCareer writes v = SAVE_V");
  ok(valid(rg, fresh) === null, "fresh career valid: " + valid(rg, fresh));
  const u0 = rg.upgradeSave(fresh); ok(u0.why === "ok" && u0.c === fresh, "current save is returned unchanged");

  // 2. every frozen fixture upgrades to a valid current save, keeping team, players and progress
  const fx = fs.readdirSync(FIX).filter(f => /^save-v\d+\.json$/.test(f));
  ok(fx.length > 0, "at least one fixture in tools/fixtures");
  for (const f of fx) {
    const old = JSON.parse(fs.readFileSync(path.join(FIX, f), "utf8")), before = J(old);
    const u = rg.upgradeSave(old);
    ok(u.c && valid(rg, u.c) === null, `${f}: upgrades to a valid v${rg.SAVE_V} save (${u.c ? valid(rg, u.c) : u.why})`);
    ok(J(old) === before, `${f}: upgrade does not modify the original object (needed for the backup)`);
    if (old.v >= 4) {
      ok(u.why !== "regen", `${f}: v${old.v} save is migrated, not regenerated`);
      ok(u.c.team === old.team && u.c.week === old.week && u.c.year === old.year, `${f}: keeps team/week/year`);
      const ids = c => Object.values(c.league).flat().map(p => p.id).sort().join();
      ok(ids(u.c) === ids(old), `${f}: keeps every player`);
      ok(J(rg.upgradeSave(u.c).c) === J(u.c), `${f}: upgrading twice changes nothing`);
    }
  }

  // 3. pre-v4 saves (and saves with no version) are regenerated for the same team
  for (const v of [undefined, 1, 3]) { const o = clone(fresh); if (v === undefined) delete o.v; else o.v = v;
    const u = rg.upgradeSave(o); ok(u.why === "regen" && u.c.team === "KC" && valid(rg, u.c) === null, `v${v} save regenerated for same team`); }

  // 4. a save from a newer build is left alone; junk is rejected
  const nw = clone(fresh); nw.v = rg.SAVE_V + 1; nw.future = { x: 1 };
  const un = rg.upgradeSave(nw); ok(un.why === "newer" && un.c === nw, "newer save left untouched");
  for (const bad of [null, 5, "x", {}, { league: {} }, { league: {}, team: "ZZZ" }, { league: {}, team: "KC" }]) ok(rg.upgradeSave(bad).why === "bad", "rejects " + J(bad));

  // 5. a future migration chain runs in order (simulated with temporary MIGRATE steps)
  const M = rg.MIGRATE, to = rg.SAVE_V + 2, had = { ...M };
  M[rg.SAVE_V + 1] = c => { for (const id in c.league) for (const p of c.league[id]) p.inj = 0; c.log.push("m1"); };
  M[rg.SAVE_V + 2] = c => { c.future = { wk: c.week }; c.log.push("m2"); };
  const um = rg.upgradeSave(fresh, to);
  ok(um.why === "migrated" && um.c.v === to && um.c.future.wk === fresh.week && um.c.log.join() === "m1,m2", "migration steps run in order and set v");
  ok(Object.values(um.c.league).flat().every(p => p.inj === 0), "migration step reaches every player");
  ok(fresh.v === rg.SAVE_V && !fresh.future, "migration works on a copy");
  delete M[rg.SAVE_V + 2]; let threw = false; try { rg.upgradeSave(fresh, to); } catch (e) { threw = true; }
  ok(threw, "a missing migration step throws instead of half-upgrading");
  for (const k of Object.keys(M)) if (!(k in had)) delete M[k];

  // 6. real Load button: a current save opens as-is with no backup; an older save is migrated and backed up;
  //    a v3 save regenerates and is backed up
  const fx4 = JSON.parse(fs.readFileSync(path.join(FIX, "save-v4.json"), "utf8"));
  const cur = fs.existsSync(path.join(FIX, `save-v${rg.SAVE_V}.json`)) ? JSON.parse(fs.readFileSync(path.join(FIX, `save-v${rg.SAVE_V}.json`), "utf8")) : null;
  ok(!!cur, `fixture for the current version (save-v${rg.SAVE_V}.json) exists`);
  if (cur) { await rg.dbPut("slot0", cur); await rg.loadAll(); await click({ a: "load", i: "0" });
    ok(rg.S.view === "home" && J(rg.S.career) === J(cur), "Load opens a current save without changing it");
    ok((await rg.dbGet("backup0")) === undefined, "no backup written when nothing changed"); }
  await rg.dbPut("slot1", fx4); await rg.loadAll(); await click({ a: "load", i: "1" });
  ok(rg.S.view === "home" && rg.S.career.team === fx4.team && J(rg.S.career.league) === J(fx4.league) && rg.S.career.v === rg.SAVE_V, "Load migrates a v4 save without changing players");
  if (rg.SAVE_V > 4) ok(J(await rg.dbGet("backup1")) === J(fx4), "original v4 save kept under backup1");
  const v3 = clone(fx4); v3.v = 3; await rg.dbPut("slot2", v3); await click({ a: "load", i: "2" });
  ok(rg.S.career.v === rg.SAVE_V && rg.S.career.team === fx4.team, "Load regenerates a v3 save");
  ok(J(await rg.dbGet("backup2")) === J(v3), "original v3 save kept under backup2");
  ok(env.toasts.some(t => /Old save upgraded/.test(t)), "player is told the save was upgraded");
  // damaged save does not crash or open
  rg.S.view = "title"; await rg.dbPut("slot0", { junk: 1 }); await click({ a: "load", i: "0" });
  ok(rg.S.view === "title" && env.toasts[env.toasts.length - 1].includes("damaged"), "damaged save shows a message and stays on title");
  finish();
})().catch(e => { console.log("CRASH: " + (e.stack || e)); fails++; finish(); });

function finish() { console.log(`${passes} passed, ${fails} failed`); process.exit(fails ? 1 : 0); }
