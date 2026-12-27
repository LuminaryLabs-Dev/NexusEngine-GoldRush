import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = new URL(
  process.env.URL || "http://127.0.0.1:8091/NexusEngine-GoldRush/",
);
const quick = process.argv.includes("--quick");
const early = process.argv.includes("--leave-yard");
const errors = [];
if (process.env.LOCAL_TURN_USER) {
  assert.equal(url.hostname, "127.0.0.1");
  assert(url.searchParams.has("relay") && process.env.LOCAL_TURN_CREDENTIAL);
}
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
    ...(process.env.LOCAL_TURN_USER
      ? ["--allow-loopback-in-peer-connection"]
      : []),
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
try {
  const pages = await Promise.all(
    [0, 1].map(async (i) => {
      const page = await b.newPage({ viewport: { width: 480, height: 360 } });
      page.setDefaultTimeout(75000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (!["debug", "info"].includes(m.type()))
          console.log(m.type(), m.text().slice(0, 260));
      });
      // Local-only ICE configuration for a sandbox without a routable interface.
      // Chromium still provides the native WebRTC handshake and data channels.
      if (process.env.LOCAL_TURN_USER)
        await page.addInitScript(
          ({ username, credential }) => {
            if (location.hostname !== "127.0.0.1") return;
            const NativeRTC = window.RTCPeerConnection;
            window.RTCPeerConnection = class extends NativeRTC {
              constructor(config) {
                super({
                  ...config,
                  iceServers: [
                    { urls: "turn:127.0.0.1:3478", username, credential },
                  ],
                  iceTransportPolicy: "relay",
                });
              }
            };
          },
          {
            username: process.env.LOCAL_TURN_USER,
            credential: process.env.LOCAL_TURN_CREDENTIAL,
          },
        );
      await page.goto(url.href, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.GoldRushHost);
      await page.locator("[data-action=play-title]").click();
      await page.locator("#name").fill("Rider" + i);
      return page;
    }),
  );
  const [host, guest] = pages;
  const state = (p) => p.evaluate(() => window.GoldRushHost.getState());
  const click = (p, a) => p.locator("[data-action=" + a + "]").click();
  const wait = (p, phase) =>
    p.waitForFunction(
      (phase) => window.GoldRushHost.getState().screen === phase,
      phase,
    );
  await click(host, quick ? "express" : "host");
  await host.waitForFunction(() =>
    document.querySelector("#notice").textContent.startsWith("Room "),
  );
  const code = (await state(host)).room;
  console.log("host open");
  if (!quick) await guest.locator("#code").fill(code);
  await click(guest, quick ? "express" : "join");
  await Promise.all(
    pages.map((p) =>
      p.waitForFunction(
        () => window.GoldRushHost.getState().players.length === 2,
        null,
        { timeout: 33000 },
      ),
    ),
  ).catch(async (e) => {
    console.log(
      await Promise.all(pages.map((p) => p.locator("#notice").textContent())),
    );
    throw e;
  });
  console.log(
    "two riders joined",
    (await state(guest)).players.map((p) => p.name),
  );
  await click(host, "enter-run");
  await Promise.all(pages.map((p) => wait(p, "yard")));
  console.log("yard");
  if (early) {
    await host.keyboard.down("w");
    await host.keyboard.down("e");
    await host.waitForFunction(
      () => window.GoldRushHost.getState().localPlayer.ready,
    );
    await host.keyboard.up("w");
    await host.keyboard.up("e");
    assert.equal((await state(host)).players[1].ready, false);
    await guest.goto("about:blank");
    await host.waitForFunction(
      () => window.GoldRushHost.getState().players.length === 1,
    );
    await wait(host, "run");
    console.log("Train reached field after unboarded guest left");
  } else {
    await Promise.all(
      pages.map(async (p) => {
        await p.keyboard.down("w");
        await p.keyboard.down("e");
        await wait(p, "ride");
        await p.keyboard.up("w");
        await p.keyboard.up("e");
      }),
    );
    console.log("both ready");
    await Promise.all(pages.map((p) => wait(p, "run")));
    const all = await Promise.all(pages.map(state));
    assert.deepEqual(
      all[0].players.map((p) => p.id),
      all[1].players.map((p) => p.id),
    );
    await guest.keyboard.down("w");
    await host.waitForFunction(
      () => window.GoldRushHost.getState().players[1].z < -2,
    );
    await guest.keyboard.up("w");
    console.log("guest movement on host", (await state(host)).players[1].z);
    await guest.close();
    await host.waitForFunction(
      () => window.GoldRushHost.getState().players.length === 1,
    );
    console.log("disconnect recovered");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
