# Test tools (Node 18+, no installs)

These run the real `index.html` script and `game.js` headlessly (stubbed DOM, canvas and
IndexedDB). They are not loaded by the app and do not need to be in the service worker cache.

    node tools/sim.js                    # 20 games with the mixed bot, prints balance and errors
    node tools/sim.js --bot tap --games 50 --seed 7
    node tools/sim.js --load save.json   # play from an exported save (goes through Load + upgrades)
    node tools/test-saves.js             # save-format / migration tests

`sim.js` options: `--games N`, `--seed N`, `--bot tap|mixed|run`, `--qmins 1-5`, `--team BUF`,
`--swipes` (swipe run control instead of joystick), `--nodraw`, `--json`, `--dir other/build`, `--v`.
It exits with code 1 on any crash, NaN position or stuck play, and checks the career saved after
the games loads back identical.

Bots: `tap` only taps receivers and never steers (the bot quoted in the handoff). `mixed` also
calls RB runs, QB keepers, pull-back passes, steers with the joystick, dodges and dives. `run` is
mostly RB runs. The bots are crude, so treat their numbers as relative (before vs after a change,
same seed), not as how a human will do.

Changing anything saved: bump `SAVE_V` in index.html, add `MIGRATE[newVersion]`, keep the old
`tools/fixtures/save-vN.json` and add a new fixture for the new version, then run test-saves.

v2.7+ notes: the harness also loads every `<script src>` the page lists (sprites.js, season.js, frontoffice.js,
offseason.js, awards.js, sound.js). The sim bot picks a random play from the playbook each down; `--plays` prints
yards per play and per matchup (1 = play is good against the defensive look, -1 = weak). When a season ends the bot
runs the offseason with Auto-finish and keeps going, so long runs cover several seasons.
