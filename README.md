# Gold Rush · Mercy Crossing

[Play on GitHub Pages](https://luminarylabs-dev.github.io/NexusEngine-GoldRush/) · [Gold expansion and evidence](docs/gold-district.md)

Catch the train and race for five strikes of pure gold in each town. Each ounce slows you down and draws outlaws. Bank the first 12 gold or take a cart deep into one of twelve mines. Find a hidden seam, outrun its collapse, then decide if a stop at the furnace is worth risking the whole bag. The wagons leave after four minutes.

Gold carried in the field is at risk. A rival can take your bag and bank the proceeds. The assay office pays for the fine gold in the bag plus the refining bonus. The ledger records your balance, career earnings, best haul and twelve most recent runs. Spending on a pick, carbine or larger bag leaves your career rank intact.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Walk | WASD, Shift to sprint | Drag on the left |
| Look | Click for mouse capture, drag or use arrow keys | Drag on the right |
| Board, mine, loot, ride, refine or bank | Hold E | Hold Use |
| Mark a mine or prospect underground | Q | Pan |
| Fire | Left click or Space | Fire |
| Aim and reload | Right click to aim, R to reload | Automatic targeting tolerance, R to reload |
| Pause | Escape or pause button | Pause button |

Online matches continue while the menu is open. Gold, equipment and settings are saved in the current browser. No account or payment is required. Closing a peer host ends its room.

## Launch

Use Node 24 and a WebGL 2 browser. Run from the repository root.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the printed address under `/NexusEngine-GoldRush/`. Choose Stake a claim and Depart solo. Walk forward and hold E at the first carriage. In the field, the closest vein is 11 metres straight ahead. Walk back and right to the covered wagon after your first strike.

For a deeper run, keep walking past the first claim. Enter Mother Lode, ride the rail, walk to the end and mine the 95% seam. Retreat immediately to the platform and take the return cart. Look for the furnace beside the rails about 17 metres from the entrance. Refine, walk back to the boarded gate and leave. The wagon pays 45 gold for the first refined load.

### Multiplayer

The static site uses PeerJS. Choose Host and share the displayed room code, or choose Quick match for the public Express room. When all riders have joined, the conductor starts the train. Everyone must board. Actual peer connectivity depends on WebRTC support and network conditions. In the latest public browser check the host registered, but the guest timed out. For tested local multiplayer, run the server below.

The optional Node server runs the same simulation and serves the built client over HTTP with same-origin WebSockets. This is the tested path for larger rooms. It binds to loopback by default. It is separate from GitHub Pages.

```sh
npm run build
npm run serve:online
```

Open [the local railway](http://127.0.0.1:8091/NexusEngine-GoldRush/). The server assigns a new conductor if one leaves. Rooms are in memory. Set HOST and PORT to configure a different listener. This is a development server with local player profiles. Public competitive hosting still needs operational controls and a trusted economy.

## Engine and assets

The active entry is `src/frontier/main.js`. Nexus Engine's 0.0.7 branch is pinned at `ca2a2584b3d173b245a11101ecf7abd0c8fd968b`. Upstream still labels the package 0.0.5. The build verifies the locked commit. The match kit runs on the Nexus scheduler. Frontier.nexus and Model.nexus instantiate the roster, landscape and mesh parts. Three.js handles WebGL presentation and batching.

The catalog contains 548 geometry variants across 74 families. The district factory also generates 3,812 distinct environmental detail clusters across 256 pages for seed 1879. The tailor builds six rangers and six outlaws with shared articulated geometry per outfit. Some differ in dimensions. The full and reduced meshes, repaints and repeated instances are counted separately from the variant total. The art direction is stylized. Original score by OpenAI Sound, with game effects generated through Web Audio. Rye and Oswald are supplied by Fontsource under the SIL Open Font License.

## Reproduce checks

```sh
CI=true npm run check
npx playwright install chromium
npm run preview -- --host 127.0.0.1
```

In another terminal, use the printed preview address for the route check. Run the railway commands while the Node server is running. See the [PeerJS test setup](docs/mercy-crossing.md#multiplayer-follow-up) to exercise the static client instead.

```sh
npm run proof:public -- --url http://127.0.0.1:4173/NexusEngine-GoldRush/
npm run proof:public -- --url http://127.0.0.1:4173/NexusEngine-GoldRush/ --mine --review
node tools/validation/railway-browsers.mjs --heist
node tools/validation/railway-replay.mjs
node tools/validation/railway-browsers.mjs --quick --leave-yard
node tools/validation/railway-load.mjs 100
node tools/validation/railway-load.mjs 100 --scramble
node tools/validation/railway-load.mjs 100 --heist
```

The public route uses player controls. Its screenshots and sanitized report go under ignored output/route. Existing NexusRealtime, ProtoKit and legacy import checks remain available as migration evidence.

---

## Historical prototype reference

The following notes describe the prior runtime and its tooling. Use the instructions above for the playable edition.


![NexusEngine Gold Rush playable-loop overview](docs/assets/brand/cover-1280x640.png)

`NexusEngine-GoldRush` is the destination repo for a NexusRealtime-driven browser rebuild of the old Gold Rush Unity games.

The repo is intentionally structured as a thin game host:

- NexusRealtime owns the runtime contract.
- NexusRealtime-Kits and ProtoKits provide reusable domain behavior.
- Gold Rush custom kits compose the game loop, network contract, and asset registry.
- Legacy assets arrive through cloud-side import and sanitation gates.
- Legacy source intake is represented by a browser-safe `engine.n.goldrushLegacySources` API and a concrete cloud-worker manifest.

## Local Rule

Only this repository should be cloned and edited locally for this workflow. Legacy Gold Rush assets must be moved by GPT-it/cloud/GitHub-side work into this repo.

## First Playable Shape

- 2-100 player target.
- `engine.n.goldrushNetwork` owns multiplayer topology; 50-player partitions are internal infrastructure.
- Player joining UI is deferred from the first-screen workflow; multi-browser testing can exercise that externally.
- Exploration/extraction and combat use over-the-shoulder third-person camera descriptors.
- Asset registry reads promoted runtime assets only from `public/assets`.
- The current playable loop lets the player mine gold, survive an ambush, and cash out through NexusRealtime kit APIs.
- Placeholder asset slots are stable IDs that future sanitized legacy assets can fill.
- Scene, transition, audio, and animation slots are represented in NexusRealtime scene state before legacy files are imported.
- The visible arena is a GoldRush-local procedural terrain kit stack with many small tessellated patches, not a circular primitive placeholder.
- Towns, mountains, paths, gold zones, loading gates, and room patch windows are represented by `engine.n.goldrushWorld`.
- Terrain windows, town layouts, path networks, gold zones, loading gates, camera descriptors, audio state, and animation state are split into dedicated `engine.n.*` APIs for validation and future asset promotion.
- The match lifecycle now includes final rush pressure, extraction receipts, room handoff receipts, scoring, final results, and deterministic replay summaries.
- The legacy source intake bridge tracks two Unity source projects, playable asset families, required promotion slots, and approval readiness for future cloud asset copy work.
- `window.GoldRushHost.getState()` exposes the current kit snapshots for browser-side validation.
- Agent perspective packets in `.agent/perspectives/` simulate creative, Unity, C#, runtime, player, market, and release viewpoints before new passes.

## Commands

```bash
npm install
npm run check
npm run dev
npm run proof:peer-party-boarding
npm run proof:peer-party-disconnect
```

`npm run check` validates the network kit, room compatibility boundaries, NexusRealtime `engine.n.*` kit wiring, match lifecycle/receipt/scoring behavior, legacy source intake readiness, world/domain descriptors, procedural renderer kits, runtime asset boundaries, asset registry promotion fields, and the production build.

`npm run proof:peer-party-boarding` is a local Playwright proof for the PeerJS party lobby. It opens two browser contexts, creates and joins a party code, launches the loading-yard train scene, boards both clients, and verifies `goldrush-peer-party-boarding-sync-v1` reaches `2/2` ready on both sides.

`npm run proof:peer-party-disconnect` proves the late-disconnect policy during loading-yard boarding: a member can leave before boarding, the active roster reduces, a disconnect receipt is retained, and the remaining boarded player is released into train departure.

## Deploy

Pushing the `Build` branch runs `.github/workflows/deploy-build.yml` and publishes the static Vite build to GitHub Pages.

## Documentation

- [Documentation index](docs/README.md)
- [Current playable loop](docs/current-playable-loop.md)
- [Reality status](docs/reality-status.md)
- [Domain Service Kits](docs/domain-service-kits.md)
- [Asset ingestion policy](docs/asset-ingestion-policy.md)
- [Local validation gates](docs/local-validation-gates.md)
- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
