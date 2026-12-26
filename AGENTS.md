# Working on DQIX MMO

This repository is public. Treat every push, comment and Actions log as published. Use isolated accounts and test databases. Leave the live service and its data alone. Keep ROMs, saves, extracted art or text, generated tables, music, screenshots and working notes outside Git. Store scratch work outside the checkout. Stop test servers, browsers and watchers when finished.

## Boundaries

- The decompiled game source is under `game/`. The upstream revision is in `game/UPSTREAM`. Compare future imports against that revision. Review upstream scripts first and run them only in a credential-free container.
- Game code and executable tables stay on the server. Keep the client, its workers and worklet independent of the game source, server and the older project's GPL engine. Keep source maps off.
- The server alone changes Heroes. Validate ownership and message fields. Commit each frame before sending it. A Visit advances and recovers as one group, including absent members.
- Check staged files with the hook installed by `bun run setup`. Review text changes manually for copied game material. The binary guard cannot recognize it all.

## Checks

From the repository root, install with `bun install --frozen-lockfile`. Rebuild after C++ changes as described in the README. Run these checks locally.

```sh
scripts/check-no-game-files.sh --all
scripts/test-guards.sh
bun run check
bun run --cwd client build
git diff --check
```

After a change to the C++ also test the checked build, which stops at memory the DS and WebAssembly read differently:

```sh
bun game/tools/build.ts --checked --debug
DQIX_BUILD="$PWD/game/build/checked" bun test --timeout 600000
```

For game coverage set `DQIX_ROM` to the local USA ROM, `DQIX_BASE_SAVE` to the reference postgame save, `DQIX_PARTY_SAVES` to the private multiplayer fixture directory, `DQIX_MOVIE_SCREENS` to the local movie references and `DQIX_CARTRIDGE` to the RAM dumps taken from the original cartridge. Check the skipped count. Tests without fixtures cover only the independent parts. The multiplayer tests describe the required starting positions in `server/src/party.test.ts`.

For visible changes run the local app in a muted headless browser, check desktop and phone layouts against the same state on the original app, and exercise a reconnect. For progress changes compare continuous play, restart and the saved game. Use two or more independent clients for shared play. Keep hosted Actions manual.
