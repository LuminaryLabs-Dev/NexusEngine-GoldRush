# Mercy Crossing production review

27 December 2026 · [Current game](../README.md) · [Project spine](../.agent/gold-rush-spine-v0.0.1.jsonl)

This review describes the original Mercy Crossing cutover. See the [gold expansion](gold-district.md) for the current runtime and playtests.

## Scope and acceptance

The browser entry opens a stylized frontier extraction game. The first claim is intentionally close to the train and the first wagon. Continuing after the first strike increases the reward and gives outlaws time to catch the rider. Additional settlements spread players across the map. Each run lasts at most four minutes in the field.

| Area | Review 1 · source and behavior | Review 2 · inspection and corrections | Review 3 · regression and limits |
| --- | --- | --- | --- |
| Foundation | Inspected the Unity project lineage, active prototype, Engine source and existing deploy checks. | Pinned the 0.0.7 revision and resolved its Three.js peer requirement. | Ran native sequence reproduction and kit ticks. The upstream version label remains 0.0.5. |
| Art | Checked sunset, haze, skyline and storefront contrast in Chromium. | Reframed the locomotive clear of the title. Added contact shade, rail smoke and roadside plants. | Inspected the revised title, field and narrow viewport. Stylized meshes still need individual artistic review for a realistic release. |
| Models | Filtered paint out of the duplicate check. Found a duplicate bandit and gave it a face covering. | Built every full and reduced geometry buffer. Checked positive dimensions, finite coordinates and unique full position buffers. | Rebuilt three seeds and verified the placement references. 548 variants, 74 families, 14,301 parts at full detail and 7,165 reduced parts. |
| World | Checked boarding and start positions, ore, supply and wagon interaction distances. | Moved spawn lanes away from the starting wagon. Added streetside silhouettes and track marks. | Five settlements, 34 veins and 20 supply points. The shipping route has a 366 m square playable boundary. The prior 10.24 km experimental terrain is retained in source. |
| Gameplay | Walked from train through mining to a 12-gold extraction and reloaded the save. | Tested gun damage, defeat, reload, lockdown, single settlement and full-bag guidance. | Repeated headless matches with 1, 2, 12, 50 and 100 riders. Currency and equipment are browser-local. |
| Multiplayer | Local PeerJS signaling reached offer and answer. Direct browser ICE gathering returned no candidates. Local TURN enabled real WebRTC data channels. | Added a separate Node authority. Tested two Chromium contexts, their movement and disconnect, and 100 WebSocket clients. | Used ordered deltas with full resync on roster or phase changes. Verified 188 reconstructed frames at each of three seeds. Rechecked PeerJS disconnects during boarding and combat. No WAN or 100-browser qualification. |
| Presentation | Checked music start, first interaction, heading, cargo and ledger. | Added character gear, leg motion, sound panning and feedback. A recoil edit broke field rendering in a local candidate. | Corrected the actor reference. Inspected controls at 390 × 844 and 920 × 580. Verified settings, field guide, credits, pause and resume. |
| Delivery | Passed baseline CI-mode checks and artifact sanitation. | Kept the legacy proof available separately. Public proof now uses normal player inputs and verifies persisted earnings. | The [public browser run](https://github.com/LuminaryLabs-Dev/NexusEngine-GoldRush/actions/runs/52181025146) passed on revision 80ae6c3, including a 12-gold extraction, replay and persisted balance. A static publication cannot start the Node server. |

## Evidence and reproducibility

- [Frontier validation](../tools/validation/validate-frontier.mjs) checks the Engine pin, roster, placement references, receipts, collision clearances and match outcomes. Full geometry at seed 1879 has 278,542 triangles across the library, compared with 126,874 at reduced detail. These are catalog totals. The scene uses distance bands and instanced draws. The 4,240 fixed placements use 294 distinct IDs. Dynamic actors, equipment and deposits are additional.
- [Browser route](../tools/proof/frontier-route.mjs) operates the title, lobby, carriage, mine, covered wagon, replay and reload. It has no method to grant gold or force a successful result.
- [Two browsers](../tools/validation/railway-browsers.mjs) exercises the optional same-origin Node server. [Load test](../tools/validation/railway-load.mjs) runs independent loopback sockets, sends steering and firing commands, and waits until every rider reaches the field. One 100-client run received 312,808,619 bytes in 10.22 s before the delta change. A repeat received 35,332,778 bytes in 9.67 s. These are application payload totals for short scripted runs. The figures exclude network overhead.
- [State reconstruction](../tools/validation/railway-replay.mjs) compares each decoded snapshot to the server state rounded to three decimal places. It covers changing roster, boarding, game start, movement and combat. Run with Node from the repository root.
- [Active factories](../src/kits/frontier) author deterministic recipes and construct mesh parts. The first seed uses 16 town, 16 industrial, 20 camp, 16 wilderness and 6 character or equipment families. Multiple dimensions and arrangements share construction logic. No unapproved Unity source was promoted.

## Multiplayer follow-up

The local network only exposed loopback. Two separate Chromium contexts completed native WebRTC negotiation through a local TURN relay and exchanged movement through PeerJS. Closing a guest tab left a rider in the host roster for over 75 seconds on the initial test. The app now removes a failed connection and gives a transient disconnection 4.5 seconds to recover. A roster change resets the delta stream. The renderer retires old riders in the lobby to prevent old equipment carrying over between runs.

- **Invitation** — enter the room code, board both riders, check guest movement on the host and close the guest tab. The remaining roster returned to one.
- **Quick match** — meet in the Express room and board only the host. Navigate the guest away. The train departed with one rider and reached the field.
- **Reproduction** — use the two-browser command from the README. For the static client, start a local PeerJS signaling server on 127.0.0.1 port 9065 at /rush, and set URL to the preview address on 127.0.0.1 with the query string ?relay. On hosts without usable network interfaces, run a local TURN server on port 3478 and supply LOCAL_TURN_USER and LOCAL_TURN_CREDENTIAL to the test. These settings only apply to the loopback test browser. Pass --quick --leave-yard to exercise the second scenario.

These checks exercise local networking. They do not measure public PeerJS reliability or prove sustained 100-player browser performance.

## Release limits

The outdoor arena has decorative mine entrances, fixed town positions, a repeating original 64-second score and simple articulated characters. It has no traversable mine interiors, photoreal character rigs, permanent accounts, competitive inventory verification or public dedicated server. The desktop client uses WebGL 2. Software rendering selects a lower resolution and omits dynamic shadows. Vite reports large chunks and externalized Node-only modules in the upstream graph. Hardware frame rates and long-session stability need device testing.
