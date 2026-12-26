#!/bin/bash
# [--local|--large] [--disk] solo|crowd|split|party|field PLAYERS DURATION [--ticks] [--mixed] [--plain] [--validate]
# split needs t0.sav and 0.sav on different encounter-free maps.
# --ticks interprets the duration as exact ticks per player (7200 includes two
# periodic checkpoints). --local is an uncapped smoke test, not a capacity run.
# Add --validate to a fixed crowd/split run to decode two viewers per map
# through the same inputs, then hide, reconnect and reveal one. No timing claims.
# --large keeps one CPU but gives the container 6 GiB including temporary files.
# --disk keeps the disposable database on the host filesystem instead of tmpfs.
set -euo pipefail
umask 077
cd "$(git rev-parse --show-toplevel)"
: "${DQIX_ROM:?Set DQIX_ROM}" "${DQIX_PARTY_SAVES:?Set DQIX_PARTY_SAVES}"
local_run=false
memory=2650
case ${1:-} in
  --local) local_run=true; shift ;;
  --large) memory=6144; shift ;;
esac
disk=false
if [[ ${1:-} == --disk ]]; then disk=true; shift; fi
stage=$(mktemp -d "${TMPDIR:-/tmp}/dqix-load.XXXXXXXX")
trap 'rm -rf "$stage"' EXIT
stage=$(cd "$stage" && pwd -P)
if [[ ! -O "$stage" ]] || git -C "$stage" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo 'Use a private temporary directory outside the checkout' >&2
  exit 1
fi
mkdir -p "$stage"/{fixtures,server,game/build,node_modules/@dqix,packages,e2e,tmp}
cp "$DQIX_ROM" "$stage/fixtures/game.nds"
case ${1:-} in
  party|field) cp "$DQIX_PARTY_SAVES"/{f0,f1,f2,f3}.sav "$stage/fixtures/" ;;
  split) cp "$DQIX_PARTY_SAVES"/{t0,0}.sav "$stage/fixtures/" ;;
  *) cp "$DQIX_PARTY_SAVES/t0.sav" "$stage/fixtures/" ;;
esac
cp -R server/src "$stage/server"
# Fail closed on server changes. Never edit the real admission limit, game
# clock or scheduler. Only fix the simulated RTC, not session/timeout clocks.
patch_copy() {
  local file="$stage/server/src/$1.ts" anchor=$2 replacement=$3
  awk -v anchor="$anchor" -v replacement="$replacement" '
    (pos = index($0, anchor)) {
      $0 = substr($0, 1, pos - 1) replacement substr($0, pos + length(anchor))
      matches++
    }
    {print}
    END {if (matches != 1) exit 1}
  ' "$file" > "$file.tmp" || {
    echo "Update benchmark instrumentation for $1.ts ($anchor)" >&2
    exit 1
  }
  mv "$file.tmp" "$file"
}
patch_copy online 'limit > 8)' 'limit > 100)'
patch_copy main '      advance();' '      probe.tick(sockets, advance);'
patch_copy main 'data.lastMessage = now;' 'data.lastMessage = now; if (message?.type === "input") probe.received.set(data.hero, message.number);'
patch_copy main 'const firsts = commitFrame(groups, ready);' 'const advancing = performance.now(); const firsts = commitFrame(groups, ready); probe.committed(batch, performance.now()); probe.timings.add("advance", advancing);'
patch_copy main 'function commitFrame(groups:' 'const batch: Game[] = []; function commitFrame(groups:'
patch_copy main 'const firsts: MapFirst[] = [];' 'batch.length = 0; const firsts: MapFirst[] = [];'
patch_copy main 'firsts.push(...group.advance(inputs));' 'firsts.push(...group.advance(inputs)); batch.push(...games);'
patch_copy main 'if (news) firsts.push(...news);' 'batch.push(game); if (news) firsts.push(...news);'
patch_copy main 'const shown = shownBy(' 'let at = performance.now(); const shown = shownBy('
patch_copy main 'const ghosts = data.online' 'probe.timings.add("drawing", at); at = performance.now(); const ghosts = data.online'
patch_copy main 'const packet = data.encoder.encode(' 'probe.timings.add("visibility", at); at = performance.now(); const packet = data.encoder.encode('
patch_copy main 'data.listen = false;' 'probe.timings.add("encode", at); probe.picture(game.hero, ghosts); at = performance.now(); data.listen = false;'
patch_copy main 'throw new Error("Dropped frame");' 'throw new Error("Dropped frame"); probe.timings.add("send", at);'
patch_copy main 'online.refresh();' 'const at = performance.now(); online.refresh(); probe.timings.add("roster", at);'
patch_copy main 'else data.listen = true;' 'else { probe.backpressure++; data.listen = true; }'
patch_copy main 'missingArt++;' 'missingArt++; probe.missingArt++;'
patch_copy game 'Number.parseInt(hero.slice(0, 6), 16) || 0' 'probe.phase(hero)'
patch_copy game 'bootTime: Math.floor(Date.now() / 1000)' 'bootTime: 1760000000'
patch_copy game 'throw new Error("stale checkpoint");' 'throw new Error("stale checkpoint"); probe.checkpoint(this.hero);'
patch_copy game 'this.console.frame(input);' 'const sim = performance.now(); this.console.frame(input); probe.timings.add("simulation", sim);'
patch_copy visit 'this.party.frame(inputs);' 'const sim = performance.now(); this.party.frame(inputs); probe.timings.add("simulation", sim);'
patch_copy game 'this.checkpoint();' '{ const at = performance.now(); this.checkpoint(); probe.timings.add("checkpoint", at); }'
patch_copy visit 'this.host.frame % 3600 === 0) this.save();' 'this.host.frame % 3600 === 0) { const at = performance.now(); this.save(); probe.timings.add("checkpoint", at); }'
patch_copy game 'let save: Uint8Array | undefined;' 'const at = performance.now(); let save: Uint8Array | undefined;'
patch_copy game 'if (save) return this.#store(save, true);' 'try { if (save) { probe.quickSave(this.hero); return this.#store(save, true); } } finally { probe.timings.add("quickSave", at); }'
# Count actual pose attempts and fallbacks, including local and remote models.
patch_copy motion 'export function motion(' 'function measuredMotion('
cat >> "$stage/server/src/motion.ts" <<'EOF'
export function motion(...args: Parameters<typeof measuredMotion>) {
  probe.motions++;
  const result = measuredMotion(...args);
  if (!result) probe.fallbacks++;
  return result;
}
EOF
for name in main game visit motion; do
  echo 'import { probe } from "../../e2e/load-probe.ts";' >> "$stage/server/src/$name.ts"
done
cp game/build/game.{json,wasm} "$stage/game/build"
cp e2e/{load,load-probe,load-validation}.ts "$stage/e2e/"
for package in rom sound wire; do
  mkdir -p "$stage/packages/$package"
  cp -R "packages/$package/src" "packages/$package/package.json" "$stage/packages/$package"
  ln -s "../../packages/$package" "$stage/node_modules/@dqix/$package"
done
for package in openid-client jose oauth4webapi; do
  cp -RL node_modules/.bun/"$package"@*/node_modules/"$package" "$stage/node_modules/"
done
if $local_run; then
  cd "$stage"
  env -i PATH="$PATH" DQIX_LOAD_LOCAL=1 TMPDIR="$stage/tmp" DQIX_ROM="$stage/fixtures/game.nds" \
    DQIX_PARTY_SAVES="$stage/fixtures" bun e2e/load.ts "$@"
  exit
fi
# A hundred distinct snapshots plus saves, WAL and checkpoint writes can fill 256 MiB.
storage=(--tmpfs /tmp:rw,noexec,nosuid,size=512m -e DQIX_LOAD_STORAGE=tmpfs)
if $disk; then storage=(-v "$stage/tmp:/tmp:rw" -e DQIX_LOAD_STORAGE=host); fi
docker run --rm --cpus=1 --memory="${memory}m" --memory-swap="${memory}m" --network=none --read-only \
  "${storage[@]}" --cap-drop=ALL --security-opt=no-new-privileges \
  --pids-limit=100 --user "$(id -u):$(id -g)" -v "$stage:/app:ro" -w /app \
  -e DQIX_LOAD_MIB="$memory" -e DQIX_ROM=/app/fixtures/game.nds -e DQIX_PARTY_SAVES=/app/fixtures \
  oven/bun:1.4.5-slim bun e2e/load.ts "$@"
