# The gold district

[Play Gold Rush](https://luminarylabs-dev.github.io/NexusEngine-GoldRush/) · [Controls](../README.md) · [Guide 200 project spine](../.agent/gold-rush-spine-v0.0.1.jsonl) · [Previous cutover](mercy-crossing.md)

## The wager

Each train brings up to twenty riders to each of five towns. Only five strikes are available on the main street. A first strike pays 12 gold, enough to make a quick escape worthwhile. Stepping past it brings the rider to a mine where a single deep strike can pay 45. A hidden seam can pay 64. Every extra ounce slows the rider. Outlaws pursue carriers farther, and a rival can collect the bag of a fallen rider.

The host tracks weight, fine gold in hundredths, ounces already refined, and the refining bonus separately. It pays the whole part of the fine gold value plus the bonus. For example, 39 oz at 95% gives 37.05 fine oz. The furnace adds 8 gold, rounding 18% of 39 up once. A second visit without new ore pays no further bonus. Partial theft splits the fine content and refining history along with the ore. Once extracted, gold goes to the browser's vault. A purchase reduces the vault balance while lifetime earnings keep the rider's rank.

## Three reviews per area

Reviews cover the implementation, an inspection with corrections, and a regression check. A successful check applies to the conditions in its row.

| Area | First review | Second review | Third review |
| --- | --- | --- | --- |
| Gold identity | Followed the train ticket, bag and settlement screens. Replaced the generic balance with a nugget, assay scales and permanent ledger. | Inspected the title and in-game HUD. Redirected the rider's eyes to a faceted nugget and kept the portrait off other panels. | Checked the title, claim, carry and extraction screens in Chromium. Removed a fade that made balances hard to read on entry. The 390 × 844 touch review covered the field guide, settings, train lobby, yard, pause and resume. |
| Light and material | Examined the flat portal, wood-like gallery walls and lamp glare. | Added built-up portal stone, striated rock faces, filtered surface grain, local light shafts and gold reflections. Fixed a missing terrain import during browser review. | Rechecked the surface and tunnel. Reflection highlights use an analytic environment. The desert storm changes sky, haze and sunlight. Art remains stylized. |
| Characters | Inspected the earlier rigid ranger, hat, eyes and equipment silhouette. | Built six ranger and six outlaw rigs. Added jaw shapes, blinking, brows, a breathing cycle, mining and shooting poses, cart seating and spring motion for scarf and coat. | Stressed all 12 through 260 steps each including a long frame, checking joint transforms and eyelid travel. Full assemblies contain 27,708–27,828 triangles including stowed tools. Cloth uses secondary joint motion. |
| Factories | Reviewed the locked [Nexus Engine 0.0.7 revision](https://github.com/LuminaryLabs-Dev/NexusEngine/commit/ca2a2584b3d173b245a11101ecf7abd0c8fd968b) and reproduced a model receipt. Upstream package metadata still says 0.0.5. | Counted 548 distinct full position buffers across 74 families. Compared detail recipes without paint at millimetre precision. | Validated 3,812 distinct environmental clusters in 256 pages for seed 1879 and generated three seeds. The 4,243 base placements reuse meshes. Clusters are procedural variations. |
| Mines | Flood-filled all 375 sections across 12 mines. Checked each connection against walkable space and closed walls. | Exercised entry, rail, hidden seams, cave-in injury, refining, return and extraction in all 12 match fixtures. Added open carts for remote riders. | Played Mother Lode with ordinary keys, rode both directions, mined 39 oz, escaped a collapse, refined and cashed out. The remaining eleven mines have simulation coverage. |
| Economy | Checked pure starter deposits, a 99% seam and the distinction between bag weight and payable gold. | Verified a repeat furnace action leaves the payout at 64. Checked death, loss at lockdown, empty cargo and single settlement. | Bought the steel pick after escaping with 45. Reload preserved the pick, 10 spendable gold and 45 lifetime earnings. Saves are local to the browser and origin. |
| Multiplayer | The first room sweep needed retries at 76, 78 and 91. Joining spectators concurrently could change the second actor's spawn order. | Admitted both actors in order. All room sizes passed again. Added an equal placer claim at every arrival town, then raced all 100 clients at once. | Repeated all 99 room sizes without retries. All connected clients agreed on ore depletion, combat, stolen cargo and extraction. See the transport limits below. |
| Performance | Inspected scene cost, repeated props, distant characters and shadow costs. | Batched distant riders by outfit, capped near rigs, culled terrain sectors and props, streamed fine detail and disabled multisampling on software WebGL. | Compared render counters on the same route. Desktop GPU timing remains an open release check. |

## Rendering measurements

The 920 × 580 Chromium run used SwiftShader in a shared, GPU-less sandbox. At the first claim the older draw submitted 149,218 triangles in 162 calls. With sector culling and instancing, the same camera submitted 122,034 in 154 calls. The rail stop submitted 57,978 in 28 calls. The browser reported 2.0–6.2 FPS in sampled 45-frame windows during the underground route, with automatic render scale falling from 0.59 to 0.50. A zero reading before the first window is unmeasured. These figures include concurrent tests and screenshot overhead.

The 60 FPS desktop target still needs a GPU run. Check the title, 100-rider yard, town sprint, a dust storm, a cart trip and a collapse on target hardware. Record frame times at the actual display resolution and report the render scale alongside them.

## Multiplayer evidence

Run the [railway client](../tools/validation/railway-load.mjs) against the optional Node host. Each client opens its own WebSocket, boards using ordinary movement inputs and decodes its own world snapshots. Both servers use the [same match kit](../src/kits/frontier/match.js).

| Test | Conditions | Outcome |
| --- | --- | --- |
| Robbery | One room at every integer size from 2 through 100. Two active participants after boarding, the others witnessing. | 5,049 connections per sweep. All 99 final rooms paid the robber 12. All clients saw one kill, no remaining victim bag and matching ore counts. |
| Scramble | All 100 clients steer to their local claim, race for ore and attempt extraction. | All clients reported the same 25 winners and 300 gold across five towns. |
| Movement and fire | 100 clients steer independently. Every third rider fires. | All 100 reached the field and received combat updates. |
| Leadership | Guest tries to start, owner leaves, replacement starts. | Guest start rejected. The server promoted the remaining rider and isolated the next quick match. |
| Snapshot reconstruction | Decode full and incremental messages for seeds 1879, 1880 and 1881. | All 564 comparisons matched the rounded full state, including roster changes. |

Two isolated Chromium contexts used the static client with local PeerJS signaling and a loopback TURN relay. The guest mined 12 gold. The host shot the guest, stole the dropped bag and extracted. Both browsers agreed on one defeat, 12 banked by the host and zero by the guest. Closing the guest removed the rider. The relay is test infrastructure only. The sandbox lacks a routable network interface. A local relay implementation needed authenticated ChannelBind replies and forwarding of bound ChannelData before long sessions worked.

The [published smoke run](https://github.com/LuminaryLabs-Dev/NexusEngine-GoldRush/actions/runs/52187619496) passed solo extraction and reload. A separate test on the public site created a private room, but the second tab timed out waiting for admission. Admission now sends the first roster directly from the connection event, independently of the host's animation loop. A second local robbery passed with rendering deliberately suspended during admission. Use the browser flags `--heist --suspend-lobby` to reproduce it. The deployed retry on build f12c43a7 still showed a direct connection timeout in the guest tab. Room registration succeeded both times. There is no production TURN relay bundled with this static site. Public peer play remains unverified. The test does not isolate whether the restriction was on the cloud browser network or the public peer path.

The separate local Quick match test reached the field after an unboarded guest left. Two browser contexts also joined the Node service, boarded, observed guest movement on the host and recovered from guest disconnect.

The server load tests are short and local. The built-in static Pages client uses PeerJS and depends on the host's browser. The optional [Node service](../server/railway.mjs) runs separately and was tested over loopback. A public dedicated host, independent networks, long-duration soak testing and a 100-browser rendering test remain unverified.

## Reproduction

Use the commands in the [README](../README.md#reproduce-checks). The [frontier validator](../tools/validation/validate-frontier.mjs) tests geometry, rig motion, collision and settlement including fixtures with staged entrances. The [browser route](../tools/proof/frontier-route.mjs) uses controls from the title to saved gold. Add `--mine --review` to inspect the underground route and purchase recovery. The [two-browser check](../tools/validation/railway-browsers.mjs) accepts `--heist` for a private robbery. The [replay check](../tools/validation/railway-replay.mjs) compares messages to full state.

CI-mode validation includes the production build and public artifact checks. The existing Pages job exercises the starter route on the deployed site. Workflow files are unchanged.
