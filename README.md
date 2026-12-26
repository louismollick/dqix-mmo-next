# DQIX MMO

A development build of an online DQIX. Bun runs the C++ game on the server. A browser worker draws the game and reads the player's own USA ROM. The player can close the page and return to the same Hero. Solo play also requires a connection.

This is an unofficial fan project with no connection to the game's makers. It contains no ROM, save, artwork or music. You need your own copy of the game.

**Keep this build on loopback.** The client build excludes game code. The browser rebuilds tiles, palettes, textures and meshes from local files and drawing commands. A temporary unknown image keeps its last verified pixels for up to two frames. A third consecutive failure stops the session. Untested screens can still trigger this, and other display commands and text still need review. The game links with checks for missing calls and unknown table entries. Replaced and unused callbacks are listed in `game/build/cleared-pointers.txt`. The regression suite covers selected routes through the ending and some postgame systems. It does not cover every story branch or side quest. Keep all accounts, saves and databases separate from the live service.

## Run locally

Use Bun 1.4.5, Python 3 and the LLVM and Binaryen tools from Emscripten. Set `LLVM_BIN` to the directory containing `clang`, `wasm-ld` and `wasm-opt`. Run from the repository root.

```sh
bun install --frozen-lockfile
bun run setup
bun game/tools/build.ts --debug
bun run --cwd client build
```

The operator supplies a local USA ROM for the server's data tables. Use a fresh database for a new service. For upgrades follow the transfer procedure below. A local copy of the landing illustration is optional. Set `DQIX_ILLUSTRATION` to its absolute path to serve it at runtime.

```sh
umask 077
mkdir -p local
export DQIX_ROM="$PWD/rom/dqix.nds"
export DQIX_DB="$PWD/local/preview.sqlite"
bun server/src/provision.ts
bun server/src/main.ts
```

Provisioning prints a private sign-in code. Run it once per test account, optionally passing a local 64 KiB save path as its only argument. Keep the code out of logs. Open http://127.0.0.1:8080, select a matching ROM or zip and enter the code. The browser validates the file locally and keeps it in origin-private storage when available. If private browsing blocks storage, select the unzipped ROM again after a reload to resume your Hero. Clearing site data removes the local ROM and sign-in cookie. The server keeps the Heroes.

To enable DQVC, set `DQIX_SHOP` to an external JSON file with 52 weekly sales, starting on the Friday of 16 July 2010 at 08:00 UTC. Each sale contains at least six distinct `[item ID, quantity, price]` rows. Keep this numeric schedule outside Git. Changing it changes the checkpoint version. Without a schedule, the preview has no weekly refresh.

For the optional Japanese reader, set `DQIX_DICTIONARIES` to a directory outside the checkout. Place Yomitan-format releases of Jitendex, English KANJIDIC, JPDB v2.2 kana frequency and JPDB Kanji there as `0.zip` through `3.zip`, in that order. The server requires sign-in for these four downloads. Review the dictionary terms before offering them to other people.

## Private releases

For local development with no external origin the server accepts preview codes. To test external sign-in, use a separate OpenID Connect client and a fresh database. Set `DQIX_DB` explicitly. The server refuses to share a database between preview codes and external sign-in. Configure `DQIX_ORIGIN` as the exact HTTPS origin without a trailing slash. Set `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET` on the server. Register the origin followed by `/api/callback` as the redirect URL. The client must support the authorization code flow with PKCE and signed ID tokens. Only the issuer and subject identify an account. Preview codes are disabled in this mode. Keep callback query strings out of proxy logs. Never point a test release at existing accounts or data.

The server listens on loopback. Keep any preview behind a separate access gate. `DQIX_SEATS` accepts 4 through 8 and defaults to 8. Start with 4 on a shared machine. A Visit with one connected Hero still needs space for all its members. An empty Visit takes no running seats. Check `GET /healthz` for HTTP 204 and set `DQIX_METRICS=1` for aggregate server logs every 30 seconds. Watch tick rate, memory, database and WAL sizes, missing images and stopped sessions.

After building, run `scripts/stage-release.sh /absolute/path/to/new-release` from the repository root. It copies the private runtime and browser build without the ROM, accounts or configuration. Keep the release outside Git. On a Docker host with a separate local ROM, run `DQIX_ROM=/absolute/path/to/game.nds sh /absolute/path/to/new-release/rehearse.sh`. This starts a disposable release with a blank database, one CPU, 2400 MiB of memory and no network access. It signs in a temporary account, checks health, takes a backup and restarts on a restored copy. It verifies the original session before exiting. It never replaces a running service.

## Local browser checks

Build the game and client first. Set `DQIX_ROM` and `DQIX_PARTY_SAVES` to absolute paths outside Git. These checks use the single-Hero church saves from the multiplayer tests. Put `f0.sav` and `f1.sav` together in Western Stornway with different names and access to Visits. Use `t0.sav` for a Hero in Stornway town with room to walk left. The capacity test also uses `f2.sav` and `f3.sav` with three or more players.

```sh
e2e/node_modules/.bin/playwright-core install chromium webkit
bun run e2e
E2E_BROWSER=webkit bun run e2e
```

Each scenario runs a separate loopback server and temporary database. The six cases cover creation, solo combat, recovery, chat, a two-player Visit and phone controls. Recovery kills the server with a menu open, then tests the downloaded save in a second account. Set `E2E_SHOTS` to a private directory outside the checkout for local inspection. WebKit and phone-sized windows are useful compatibility checks. Test on hardware before drawing conclusions about phone performance.

For supported field Heroes, including your own, the browser uses local model and animation files. Each server tick captures the visible Hero once and checks the joints and blended matrices against the ROM. Viewers share that pose only after their individual visibility checks. The browser calculates material texture transforms and puts other Heroes in its own camera in both display modes. It also builds model lighting commands, message letters, battle popups, cursors and fades. The server still runs animation clocks, tests visibility, maintains the matrices the game reads and supplies drawing commands for other effects. It owns gameplay and camera decisions. Older tabs need a refresh for the new display protocol. A browser that loses its drawing history reconnects once in plain mode, which includes the full joint transforms.

Active games share one durable SQLite commit per tick. Each solo game and Visit has its own savepoint. A failed individual write stops that game or group. A failed outer commit discards every affected session before any of its pictures or rewards can be sent. Reconnecting reloads the last committed frame. The server builds downloadable Quick Saves in a separate instance with a fresh copy of the active game's writable memory.

### Replay and save checks

For the opening, set `DQIX_MOVIE_INPUT` to the unzipped English USA DSM from [TASVideos submission 5777S](https://tasvideos.org/5777S) outside the checkout. Run `bun test server/test/replay.test.ts` with `DQIX_ROM` set. This checks power-on, a suspended battle against continuous play and a branch from the first controllable field. Build both variants first to check transfer between them.

To collect the story, use Docker with the `node:24` image and set `DESMUME_SOURCE` to the original DeSmuME 0.9.11 source tar.gz. The scripts check the input hashes and build an offline interpreter inside the container. Use absolute paths and fresh private directories outside Git. Keep every output private, including traces and hashes.

```sh
umask 077
root=$(mktemp -d)
export DQIX_HARVEST_DIR="$root/original" DQIX_STORY_SAVES="$root/library"
scripts/replay-reference.sh "$DQIX_HARVEST_DIR"
bun server/test/library.ts "$DQIX_HARVEST_DIR" "$DQIX_STORY_SAVES"
scripts/check-reference.sh "$DQIX_HARVEST_DIR" "$DQIX_STORY_SAVES" 18548 105439 161600
bun test --timeout 600000 server/test
```

The interpreter formats an empty save chip before movie playback. It retains the default firmware bytes beyond the lengths written by the Windows frontend. Both details affect the recorded timing. Each frame in `state.tsv` follows exactly one input row, starting at 1. `scenes.tsv` indexes changes in map, event, battle and story, including scenes too short for a portable save. Replay a segment with `scripts/replay-reference.sh "$root/segment" 31000 "$DQIX_HARVEST_DIR/0018548.dst"`. The first observation is frame 18549. Use resumed segments for diagnosis only. The library needs one uninterrupted run from frame 1 because the capture schedule restarts on resume.

`library.tsv` records each accepted field save or rejection. An emulator checkpoint preserves the entire machine. A Quick Save preserves gameplay progress and reloads the field. The collector uses the game’s isolated save writer, checks the party, position, flags, inventory, clock and other records, then saves again. Only use trusted local captures. The independent check above boots the listed saves in the original emulator and compares gameplay fields against the original RAM. To check every accepted save, replace the frame arguments with `$(awk '$5=="saved"{print $1}' "$DQIX_STORY_SAVES/library.tsv")`.

Record a server baseline before changing the implementation. Keep the fixtures unchanged and check the same baseline on both builds.

```sh
bun server/test/story.ts record "$root/baseline"
bun server/test/story.ts check "$root/baseline"
DQIX_BUILD="$PWD/game/build/checked" bun server/test/story.ts check "$root/baseline"
```

The comparison treats short inline scenery meshes and their ROM references alike. It also reduces the previous build’s full visibility test sequence to the same marker as the new build. The resulting mesh choices and draw order must still match.

Each scenario tries up to 360 subsequent movie inputs, restores its starting point and opens and closes the menu. It compares decoded pictures, gameplay state and exports, reporting the original capture and first differing server tick. The server has its own timing. The movie can miss a dialogue prompt there even when the cartridge replay completes. The boss tests use recorded approaches and adapt commands to the actual battle, then verify the database, restart and fresh import. Set `DQIX_STORY_SAVES` only for a complete library. Missing boss fixtures then fail the tests.

### Performance

Run benchmarks separately on an otherwise idle machine.

```sh
bun e2e/performance.ts 0
bun e2e/performance.ts 80
bun e2e/performance.ts 40 160
bun e2e/capacity.ts 4 600
scripts/bench-load.sh crowd 20 120 --mixed
scripts/bench-load.sh --disk crowd 20 7200 --mixed --ticks
scripts/bench-load.sh --large crowd 50 7200 --mixed --ticks
scripts/bench-load.sh --large crowd 100 7200 --mixed --ticks
scripts/bench-load.sh crowd 20 7200 --mixed --ticks --validate
```

The Chromium benchmark samples the game canvas during field play, walking, menus, a map change and a battle. One argument adds a fixed round-trip delay in milliseconds to game messages. Two values alternate every second while preserving message order. Compare starts that require a turn with starts facing the right way. The area around the Hero can change with a turn or the background. Read scenery motion, corrections and minimap changes separately. The wall probe samples at four-pixel intervals. Menu results separate the first opening from repeat openings, cursor changes and closing. A missed first attempt gives a null first opening time even when a retry succeeds. Check missed taps and corrections alongside latency. Capture adds overhead. Packet loss and physical display latency are outside this measurement.

The capacity test uses the browser’s compact mode by default. Append `--plain` to measure fallback mode. It takes a player count (1 to 8), sample length in seconds and optionally a machine price in USD per hour. It runs separate Heroes on the same server through local WebSockets, with no browser. Compare the slowest player's update rate with the target and check server CPU and peak sampled memory. It reports payload rates before WebSocket compression and samples memory and database files every 15 seconds. The price per player assumes constant occupancy and excludes bandwidth and storage.

For larger loads, `scripts/bench-load.sh` runs the built server and loopback clients in a network-isolated Docker container with one CPU, 2,650 MiB of memory and a disposable database on temporary storage. Only the test copy raises the seat limit and assigns reproducible autosave and checkpoint timing to each seat. Pass a scene, player count and sample length in seconds. Use `--large` before the scene for a 6 GiB container. Add `--disk` after that option to use a private directory on the host filesystem for the database. The default container uses memory-backed storage. Local runs always use the host temporary directory. The test accepts up to 100 players in one crowd. The `split` scene requires an even count and puts half the players on each of two maps using `t0.sav` and `0.sav`. Use `solo` for separate town games without online visibility, `crowd` for the same town with everyone visible, `field` for outdoor movement or `party` for groups of four. Players alternate directions. Outdoor encounters can interrupt walking. Use `--mixed` to cycle through five appearances. Repeat with `--plain` for full transforms. Fixed town runs check the expected actor count. For a separate correctness run add `--validate` to a fixed crowd or split run. This decodes two viewers per map, checks appearances, frame numbers and input acknowledgements, then hides, reconnects and reveals a player. It waits for the readers and gives no capacity measurement.

By default the clients send commands over WebSockets for the requested number of seconds. With `--ticks`, the last number sets the exact number of game ticks per Hero after 480 warm-up ticks. The test queues staggered direction changes every 24 ticks at the server and measures the compressed responses over real sockets. Use 7,200 ticks to include two periodic checkpoints. Compare runs with the same mode, player count, appearances and number of visible players per picture.

Read `minHz` as the slowest Hero’s committed frames per second over the run, with a target near 59.83. Check `slowestWindow` for stalls. It counts the fewest commits by any player in a complete one-second interval from the start, including empty intervals. Subsecond runs have no such interval. `downKiB` samples compressed WebSocket bytes per viewer per second, including framing. Slow simulation also sends fewer pictures. At full speed, `simulatedKiB` shows nearest-rank percentiles across viewers and `meanKiB` gives the average per viewer for estimating total traffic. On eight connections, p50 is the fourth lowest rate and p95 is the highest. Use `cpuUsPerPlayerTick` for CPU per committed tick and `gapMs` and `checkpointTickMs` for delays. Check `commitGapMs` for each Hero’s time between successful outer commits, including absent seats in a Visit. Check that the run produced the expected number of pictures and no missing art. `animated` and `ordinary` count remote actors across all pictures, including unchanged poses. CPU and memory include the socket readers. The run excludes browser rendering, TLS and production disk costs.

## Play

Use WASD or the arrows to walk, Enter to confirm, Escape to go back and Tab for the menu. N toggles the minimap. The game also accepts a standard gamepad and has touch controls. Open Controls with **?** or the on-screen button for the full button list, Enhanced or Classic display and battery saver. The saver limits the browser to 30 presentations per second. Simulation stays at full speed. The chosen native language applies when a game first boots. Changing it leaves running Heroes and reconnects in their original language.

For an English game, load a local language file under Controls and re-enter the game. Recognised labels and complete dialogue pages use that file. Unrecognised text stays in English. For Japanese, install the four dictionaries under Controls, then open the book in Enhanced display. Lookups and recent dialogue stay in the browser. The reader releases your controls while the online game continues. To add cards to a local AnkiConnect instance, import your Yomitan settings and choose Add to Anki on a word. A card template may include a screenshot of the current page. Remote Anki servers and external audio sources are disabled.

A new Hero can skip the opening dialogue and scenes before and after the first battle. You can also skip the first offering at the tree and the first solo descent to Angel Falls once you confirm each choice in the game. Press Tab, use the menu button or click Skip to bring up the confirmation. The battle itself stays playable. The server runs the story events and commits the jump only when it reaches the battle or returns control at the expected destination.

Press T for chat. Nearby lists other Heroes on the map. Ghosts show them in the field. Select a visible Hero’s name or your own party portrait for a Hero card. Progress shows the last complete save. Other Heroes’ cards show map totals only. Your own card includes individual maps and the Registry. Cards close when the Hero leaves the map or becomes hidden. Friends and Privacy let you exchange codes, restrict visibility, mute, block and report. Reports stay in the local database. Whisper with `/w Name message`. Use `/invite Name` or `/visit Name` to request a Visit. For this build, both Heroes need a church save, access to Pavo in Stornway, the same chapter and control in the field. The host needs a free party slot. Disconnecting keeps the seat. Use Leave visit or End visit in the field to return home. In ordinary field battles and legacy map boss fights with all visiting Heroes together and no companions, once everyone online has chosen, you may continue one turn without the offline Heroes. A guest who takes over cannot donate the host’s experience. Offline Heroes keep their battle rewards. Use Continue again if a guest disconnects while reading the results. The game advances passive results for an absent guest so the host can end the Visit. The host can also end a Visit during an offline guest’s field conversation if the guest’s personal progress matches their last complete snapshot. This closes the conversation without choosing an answer. Other battles and prompts can still require everyone to reconnect. DS Wi-Fi setup and adventure log uploads are unavailable. With a private stock schedule, Sellma opens the shop directly. The server rotates six entries from the weekly sale, so individual items can differ from the old draw. Visits use the host’s shop until everyone goes home.

At the Quester’s Rest, two solo Heroes in the same room automatically exchange guest cards when both can move, see and hear each other. Check the guestbook at Erinn’s desk. A card can include the first cleared treasure map and a greeting. Birth date, age and home region stay private. The server filters greetings like chat, but disguised personal details can still get through. Cards stay in the recipient’s save. A full guestbook keeps all 30 guests until you make room. Sending a guest home stops that Hero from checking back in automatically.

The server checkpoints every session for exact reconnects. **Download** exports a separate game save. Solo play makes a Quick Save in the first controllable field for a new Hero and about once per minute of play thereafter. It keeps the church log intact. Menus, battles, Visits and temporarily separated party members can delay the next export, so the file can predate the online position. Collection and the Adventure log title also use this save. Rare and Legendary first discoveries and clears appear in chat when saved, subject to privacy settings. The Adventure log keeps the last field portrait in the current browser only. Keep both the database and matching server build when preserving a session. An incompatible checkpoint refuses to open.

### Backups and rollback

Use a private directory on reliable storage. A backup can run while the server is online. Each command requires a new destination directory.

```sh
bun server/tools/backup.ts "$DQIX_DB" /private/backups/new
bun server/tools/backup.ts /private/backups/new/preview.sqlite /private/restores/test
```

The copy includes committed changes in the write-ahead log. Both commands check SQLite integrity and foreign keys. Keep matching release directories and configuration alongside the backups. Protect them as account data. Rehearse on an isolated host with the restored copy as `DQIX_DB`. Verify sign-in, a suspended game and a Visit before relying on a backup. Never replace a running database or copy an open SQLite file by itself.

### Changing server builds

To test with a real previous build, set `DQIX_TEST_RELEASE` to its trusted staged directory, including its original `client/dist`. Run `bun test server/test/upgrade.test.ts` with the fixture variables above, then `bun test --timeout 300000 ./e2e/upgrade.ts` in Chromium and with `E2E_BROWSER=webkit`. An older session already in a menu may lack a captured field background. Its margins remain black until it returns to the field.

Keep the old build, its configuration and its database together. Stop the preview and keep it stopped while making both copies. Use a new directory for each command. Use the replacement tool for both steps, including the first upgrade from a release that cannot defer games. Set the replacement ROM and shop settings. Stage the retiring release with its original build. Include any still-needed older releases in `DQIX_PREVIOUS` separated by the system path delimiter. Supply the original shop schedule as `local/shop.json` inside each release that used one. Then run

```sh
export DQIX_PREVIOUS=/absolute/path/to/retiring-release
bun server/tools/upgrade.ts prepare "$DQIX_DB" local/staged
```

Preparation replays each active checkpoint up to its last committed input. A Hero in a controllable solo field gets a fresh Quick Save. Visits and unsafe solo games keep their full checkpoints on their original release. They never expire. Never serve the staging database.

The previous releases are trusted server code directories. Mount them read-only and keep this setting for the next server and subsequent upgrades. Use the same ROM. A missing or mismatched release prevents verification.

On the replacement build, with its intended settings, run

```sh
bun server/tools/upgrade.ts finish local/staged/pending.sqlite local/next
```

The new build boots every transferred Hero and checks the map, position, party, story flags, equipment, items and gold. On success, use `local/next/preview.sqlite` as `DQIX_DB`. Heroes resume from the field with the language selected at their next boot. A retained Hero resumes on the original release and can finish an existing Visit. New Visits and guest card exchange wait until transfer. Repeat the stopped transfer on the current release after the Hero reaches a safe field to retire old builds. Test compatibility of the retained code with the current schema and display protocol before opening access.

Before admitting players, rollback means restarting the old build against its untouched database. Once play resumes, reverting to that database would lose progress. Stop the new server, back it up and use the same verified transfer process with the intended replacement. Only roll back after play to a release that supports the current authentication mode, schema and retained checkpoints. Otherwise fix forward. Never run both copies as active servers.

See [game terms](CONTEXT.md), [development checks](AGENTS.md) and [decisions](docs/adr).

## License

The server, client, packages, `game/host` and `game/tools` are [GPL-3.0-or-later](LICENSE), as the Yomitan packages in the reader require. The movie code tables follow the MIT-licensed [mobiclip](packages/movie/LICENSE-MOBICLIP) crate.

`game/src`, `game/include` and `game/config` come from a public decompilation. [game/UPSTREAM](game/UPSTREAM) records the revision and [game/LICENSE](game/LICENSE) is the notice its authors ship. That notice covers their work. It cannot grant rights to the original game, which belong to its owners.
