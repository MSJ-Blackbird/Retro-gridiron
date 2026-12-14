#!/usr/bin/env node
// Headless bot simulation for Retro Gridiron (see handoff section 12).
// Plays whole games through the real menu clicks and pointer gestures, steps the game at
// 30 fps, and checks for crashes, NaN positions and stuck plays. Prints balance numbers.
//
//   node tools/sim.js                      20 games, mixed bot, seed 1
//   node tools/sim.js --games 50 --bot tap --seed 7 --qmins 2
//   node tools/sim.js --dir path/to/build  test another copy of the game
//   node tools/sim.js --json               machine-readable summary
//   node tools/sim.js --load save.json     start from an exported save (goes through the Load button and upgrades)
//
// Bots:  tap   = only taps receivers and never steers (the bot quoted in the handoff)
//        mixed = taps, pull-back passes, RB runs, QB keepers, joystick steering, dodges, dives
//        run   = mostly RB runs with steering
// Exit code 1 if any game crashed, produced NaN, or got stuck.
"use strict";
const { load } = require("./harness");

const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf("--" + k); return i < 0 ? d : (A[i + 1] && !A[i + 1].startsWith("--") ? A[i + 1] : true); };
const OPT = { games: +arg("games", 20), seed: +arg("seed", 1), bot: arg("bot", "mixed"), qmins: +arg("qmins", 2), team: arg("team", "BUF"),
  dir: arg("dir", undefined), load: arg("load", undefined), json: !!arg("json", false), draw: !arg("nodraw", false), joy: arg("swipes", false) ? false : true, verbose: !!arg("v", false), plays: !!arg("plays", false) };

const FW = 53.3, PX = 14, FPS = 30, DT = 1 / FPS;

async function main() {
  const env = load({ dir: OPT.dir, seed: OPT.seed });
  const { ctx, rg, rand } = env, S = rg.S, doc = ctx.document;
  const tick = () => new Promise(r => setImmediate(r));
  const click = async ds => { await doc.l.click({ target: { closest: () => ({ dataset: ds }) } }); await tick(); await tick(); };
  S.set.qmins = OPT.qmins; S.set.joy = OPT.joy;
  if (OPT.load) { // start from an existing save file, opened through the real Load button (runs save upgrades)
    await rg.dbPut("slot0", JSON.parse(require("fs").readFileSync(OPT.load, "utf8")));
    await rg.loadAll(); await click({ a: "load", i: "0" });
    if (env.toasts.length && !OPT.json) console.log("Load message:", env.toasts[env.toasts.length - 1]);
  } else { await rg.loadAll(); await click({ a: "new", i: "0" }); await click({ a: "pick", id: OPT.team }); }
  if (!S.career || S.view !== "home") throw new Error("Career did not start (view " + S.view + ")");

  const tot = { games: 0, w: 0, l: 0, t: 0, pf: 0, pa: 0, plays: {}, res: {}, yds: 0, nplays: 0, tdGames: 0, opp: {}, errors: [], frames: 0 };
  const inc = (o, k, n = 1) => (o[k] = (o[k] || 0) + n), byCall = {};
  let call = null, cur = null; const byPlay = {}, byMu = {}; const called = k => { call = k; inc(tot.plays, k); };

  for (let gi = 0; gi < OPT.games; gi++) {
    const err = e => { tot.errors.push(`game ${gi + 1}: ${e}`); };
    try {
      // v2.8 season: sim weeks without a game for us (missed playoffs / eliminated), start the next season when it ends
      for (let k = 0; k < 30 && ctx.RGS2 && S.career.season && !ctx.RGS2.myGame(S.career); k++) { if (S.career.season.ph === "done") { await click({ a: "nextyr" }); await click({ a: "offauto" }); tot.seasons = (tot.seasons || 0) + 1; } else await click({ a: "simwk" }); tot.simmed = (tot.simmed || 0) + 1; }
      await click({ a: "play" });
      const d = ctx.startGame.dbg(), g = d.g, el0 = doc.body.children[doc.body.children.length - 1], gu = el0.children[1];
      const press = p => gu.fire("click", { target: { dataset: { p } } });
      let now = 1000, think = 0, plan = null, lastPh = "", playT = 0, snapX = g.x, myTD = 0, frames = 0, hold = false;
      const H = ctx.innerHeight, W = ctx.innerWidth, PY = (H - 34) / FW;
      const scr = (x, y) => [(x - g.cam.x) * PX * g.z + W / 2, (y - g.cam.y) * PY * g.z + H / 2 + 10];
      // v2.5+: in mirrored quarters (g.fl < 0) the screen is flipped, so a real finger lands at W - x
      const ev = (x, y, t) => ({ clientX: g.fl < 0 ? W - x : x, clientY: y, timeStamp: t, target: { closest: () => null } });
      const gesture = (x0, y0, x1, y1, ms) => { el0.fire("pointerdown", ev(x0, y0, now)); el0.fire("pointermove", ev(x1, y1, now + ms)); el0.fire("pointerup", ev(x1, y1, now + ms)); };
      const tapAt = (x, y) => gesture(x, y, x, y, 80);
      const tapEnt = e => { const s = scr(e.x, e.y); tapAt(s[0], s[1] - 12); };
      const open = r => Math.min(...g.dfs.map(dd => Math.hypot(dd.x - r.x, dd.y - r.y)));
      const bestRec = () => g.el.filter(r => r !== g.rb || OPT.bot !== "tap").map(r => ({ r, s: open(r) * 1.0 + (r.x - g.x) * .25 + rand() * 2 })).sort((a, b) => b.s - a.s)[0].r;
      const release = () => { if (hold) { el0.fire("pointerup", ev(W / 2, H / 2, now + 1000)); hold = false; } };

      while (g.ph !== "end") {
        if (++frames > FPS * 60 * 60) { err("stuck: game ran over 60 real minutes, phase " + g.ph); break; }
        const ph = g.ph;
        if (ph !== lastPh) {
          if (ph === "set") { snapX = g.x; playT = 0; cur = g.pid ? [g.pid + (g.kind === "run" || g.kind === "qb" ? "/" + g.kind : ""), g.mu] : null; if (g.fl !== (g.q % 2 ? 1 : -1)) err(`field direction wrong in Q${g.q}`); }
          if (ph === "dead" && g.res && g.kr) { tot.kr = (tot.kr || 0) + 1; tot.krYds = (tot.krYds || 0) + Math.round(g.res.x); release(); }
          else if (ph === "dead" && g.res) { inc(tot.res, g.res.kind); tot.yds += g.res.kind === "int" ? 0 : Math.round(g.res.x - snapX); tot.nplays++; if (g.res.kind === "td") myTD++; release();
            if (call && g.res.kind !== "knee") { const b = byCall[call] = byCall[call] || { n: 0, yds: 0, td: 0 }; b.n++; b.yds += g.res.kind === "int" ? 0 : Math.round(g.res.x - snapX); if (g.res.kind === "td") b.td++; } call = null; if (cur && g.res.kind !== "knee") { const yy = g.res.kind === "int" ? 0 : Math.round(g.res.x - snapX), a = byPlay[cur[0]] = byPlay[cur[0]] || { n: 0, yds: 0 }, m = byMu[cur[1]] = byMu[cur[1]] || { n: 0, yds: 0 }; a.n++; a.yds += yy; m.n++; m.yds += yy; } cur = null; }
          if (ph === "sim" && g.bn && g.bn.b.includes("drive: ")) inc(tot.opp, g.bn.b.replace(/^.*drive: /, ""));
          if (ph === "pre" || ph === "ko" || ph === "pat") { think = .3 + rand() * .5; plan = null; }
          lastPh = ph;
        }
        if (ph === "pocket" || ph === "fly" || ph === "run") { playT += DT; if (playT > 40) { err(`stuck: play lasted 40s in phase ${ph}`); break; } }
        // ---- bot decisions ----
        // v2.6+: kickoff (return, or touchback when the kick is in the end zone) and the extra point / 2-pt choice
        if (ph === "ko" && (think -= DT) <= 0) { think = .4; const tb = g.kl < 0 && rand() < .5; press(tb ? "ktb" : "kret"); inc(tot.plays, tb ? "touchback" : "kick return"); }
        else if (ph === "pat" && (think -= DT) <= 0) { think = .4; const two = rand() < .15; press(two ? "two" : "xp"); inc(tot.plays, two ? "2-pt try" : "extra point"); }
        else if (ph === "pre" && !(g.wait > 0) && (think -= DT) <= 0) {
          if (g.down === 4 && !g.go) {
            const behind = g.sc[0] < g.sc[1] && g.q === 4;
            if (g.x >= 62) { press("fg"); inc(tot.plays, "fg"); }
            else if (behind || (g.ytg <= 2 && g.x >= 40)) { press("go"); think = .3; }
            else { press("punt"); inc(tot.plays, "punt"); }
          } else {
            if (g.pb && rand() < .7) gu.fire("click", { target: { dataset: { p: "pk", id: g.pb[Math.floor(rand() * g.pb.length)] } } }); else if (rand() < .4) press("chg");
            const r = rand(), bot = OPT.bot;
            const pRun = bot === "tap" ? 0 : bot === "run" ? .75 : .3, pTap = bot === "tap" ? 1 : bot === "run" ? .15 : .35, pQB = bot === "mixed" ? .05 : 0;
            if (r < pRun) { called("rb run"); tapEnt(g.rb); }
            else if (r < pRun + pQB) { called("qb keeper"); gesture(W / 2, H / 2, W / 2 + 80, H / 2, 120); }
            else if (r < pRun + pQB + pTap) { called("quick tap"); tapEnt(g.el.filter(x => x !== g.rb)[Math.floor(rand() * 4)]); }
            else { called("dropback"); gesture(W / 2, H / 2, W / 2 - 60, H / 2, 200); plan = { at: .7 + rand() * 1.6, pull: rand() < .35 }; }
          }
        } else if (ph === "pocket" && plan && g.t >= plan.at) {
          const q = g.qb, rush = Math.min(...g.dl.map(x => Math.hypot(x.x - q.x, x.y - q.y)));
          if (OPT.bot === "mixed" && rush < 2.5 && rand() < .3) { gesture(W / 2, H / 2, W / 2 + 70, H / 2, 120); call = "scramble"; inc(tot.plays, "scramble"); }
          else {
            const r = bestRec();
            if (plan.pull) { // slingshot: drag opposite to where the ball should land (lead the receiver a bit)
              const tx = r.x + r.vx * .9, ty = r.y + r.vy * .9, dx = (tx - q.x) / 2.7 * PX, dy = (ty - q.y) / 2.7 * PX;
              gesture(W / 2, H / 2, W / 2 - dx, H / 2 - dy, 300);
            } else tapEnt(r);
          }
          plan = null;
        } else if (ph === "run" && g.cr && OPT.bot !== "tap") {
          const c = g.cr;
          if (!hold) { el0.fire("pointerdown", ev(W / 2, H / 2, now)); hold = true; }
          // steer: forward plus push away from defenders ahead, stay in bounds
          let vx = 1, vy = 0;
          for (const dd of g.dfs) { if (dd.gr > 0) continue; const dx = dd.x - c.x, dy = dd.y - c.y, dist = Math.hypot(dx, dy); if (dist < 6 && dx > 0.5 && Math.abs(dy) < 3) { vy -= Math.sign(dy || (rand() - .5)) * (6 - dist) / 6 * .7; } }
          // v2.8: like a player following the yellow arrow, aim for the called hole until past the line
          if (g.runp && g.hy != null && c.x < g.x + 1.5) { vy = Math.max(-1.2, Math.min(1.2, (g.hy - c.y) * .6)); }
          if (c.y < 5) vy += .8; if (c.y > FW - 5) vy -= .8;
          const m = Math.hypot(vx, vy); el0.fire("pointermove", ev(W / 2 + vx / m * 50, H / 2 + vy / m * 50, now));
          const near = g.dfs.find(dd => !(dd.gr > 0) && Math.hypot(dd.x - c.x, dd.y - c.y) < 1.8);
          if ((c.x > 96 && c.x < 100) || (near && rand() < .04)) { release(); gesture(W / 2, H / 2, W / 2 + 40, H / 2, 100); } // dive
          else if (near && !(c.jcd > 0) && rand() < .15) { release(); gesture(W / 2, H / 2, W / 2, H / 2 + (rand() < .5 ? -40 : 40), 100); } // dodge
        }
        // ---- step the game ----
        d.step(DT); now += 1000 / FPS;
        if (OPT.draw && frames % 2 === 0) d.draw();
        for (const e of [...g.off, ...g.dfs]) if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) { err(`NaN position (${e.role}) in phase ${g.ph}`); g.ph = "end"; break; }
        if (!Number.isFinite(g.clk) || !Number.isFinite(g.x) || !g.sc.every(Number.isFinite)) { err("NaN in clock/ball/score"); break; }
      }
      tot.frames += frames; if (g.ot) tot.ot = (tot.ot || 0) + 1;
      const sc = g.sc.slice();
      press("done"); await tick(); await tick();
      tot.games++; tot.pf += sc[0]; tot.pa += sc[1]; sc[0] > sc[1] ? tot.w++ : sc[0] < sc[1] ? tot.l++ : tot.t++; if (myTD) tot.tdGames++;
      if (OPT.verbose && !OPT.json) console.log(`game ${gi + 1}: ${sc[0]}-${sc[1]} vs ${g.opp.id}, ${myTD} TD`);
    } catch (e) { err("crash: " + (e && e.stack || e)); if (ctx.startGame.dbg) { try { ctx.startGame.dbg().g.el0.remove(); } catch (_) {} } }
  }
  // Save round trip: the career written by finish() must load back identical.
  const saved = await rg.dbGet("slot0");
  const roundTrip = saved && JSON.stringify(saved) === JSON.stringify(S.career);
  if (!roundTrip) tot.errors.push("saved career in slot0 differs from the in-memory career");

  const n = tot.nplays || 1, R = tot.res, pct = x => (100 * (x || 0) / n).toFixed(1) + "%";
  const out = { bot: OPT.bot, seed: OPT.seed, qmins: OPT.qmins, games: tot.games, record: `${tot.w}-${tot.l}-${tot.t}`,
    avgFor: +(tot.pf / (tot.games || 1)).toFixed(1), avgAgainst: +(tot.pa / (tot.games || 1)).toFixed(1), gamesWithTD: tot.tdGames,
    plays: tot.nplays, yardsPerPlay: +(tot.yds / n).toFixed(2), playCalls: tot.plays, yardsByCall: Object.fromEntries(Object.entries(byCall).map(([k, b]) => [k, { plays: b.n, avg: +(b.yds / b.n).toFixed(2), td: b.td }])), outcomes: R, oppDrives: tot.opp,
    kickReturns: tot.kr || 0, avgReturnTo: +((tot.krYds || 0) / (tot.kr || 1)).toFixed(1), otGames: tot.ot || 0, careerWeek: S.career.week, careerRecord: S.career.rec, saveRoundTrip: roundTrip, errors: tot.errors };
  if (OPT.json) console.log(JSON.stringify(out, null, 2));
  else {
    if (OPT.plays) { for (const [k, b] of Object.entries(byPlay).sort()) console.log(`  ${k.padEnd(14)} ${String(b.n).padStart(4)} plays ${(b.yds / b.n).toFixed(2).padStart(6)} yds`); for (const [k, b] of Object.entries(byMu)) console.log(`  matchup ${k}: ${b.n} plays ${(b.yds / b.n).toFixed(2)} yds`); }
    console.log(`Retro Gridiron bot sim: ${out.games} games, bot=${out.bot}, seed=${out.seed}, ${out.qmins}-min quarters`);
    console.log(`Record ${out.record}, avg score ${out.avgFor}-${out.avgAgainst}, games with a TD: ${out.gamesWithTD}/${out.games}`);
    console.log(`Plays ${out.plays}, yards/play ${out.yardsPerPlay}, TD ${pct(R.td)}, tackle ${pct(R.tackle)}, incomplete ${pct(R.inc)}, sack ${pct(R.sack)}, INT ${pct(R.int)}, out of bounds ${pct(R.oob)}`);
    console.log("Play calls:", JSON.stringify(out.playCalls));
    for (const [k, b] of Object.entries(out.yardsByCall)) console.log(`  ${k.padEnd(10)} ${String(b.plays).padStart(4)} plays  ${String(b.avg).padStart(6)} yds/play  ${b.td} TD`);
    if (out.kickReturns) console.log(`Kick returns ${out.kickReturns}, average end at own ${out.avgReturnTo}, overtime games ${out.otGames}`);
    console.log("Opponent drives:", JSON.stringify(out.oppDrives));
    console.log(`Career after sim: week ${out.careerWeek}, record ${JSON.stringify(out.careerRecord)}, save round trip ${roundTrip ? "OK" : "FAILED"}`);
    console.log(out.errors.length ? "ERRORS:\n  " + out.errors.join("\n  ") : "No crashes, NaN or stuck plays.");
  }
  process.exit(out.errors.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
