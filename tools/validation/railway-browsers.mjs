import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = new URL(
  process.env.URL ||
    process.env.GOLDRUSH_PUBLIC_URL ||
    "http://127.0.0.1:8091/NexusEngine-GoldRush/",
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
      page.setDefaultTimeout(120000);
      page.on("pageerror", (e) => {
        console.error("page", i, e.message);
        errors.push(e.message);
      });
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
  const suspended = process.argv.includes("--suspend-lobby");
  if (suspended) {
    // Simulate a browser suspending the host's rendering while the guest joins.
    await host.evaluate(() => {
      const pending = [];
      const next = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => pending.push(callback);
      window.resumeFrames = () => {
        window.requestAnimationFrame = next;
        pending.forEach((callback) => next(callback));
      };
    });
  }
  if (!quick) await guest.locator("#code").fill(code);
  await click(guest, quick ? "express" : "join");
  await Promise.all(
    pages.map((p) =>
      p.waitForFunction(
        () => window.GoldRushHost.getState().players.length === 2,
        null,
        { timeout: 40000, polling: 125 },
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
  if (suspended) {
    await host.evaluate(() => window.resumeFrames());
    console.log("Guest admitted with host rendering suspended");
  }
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
    if (process.argv.includes("--heist")) {
      const until = async (page, key, fn, observe = page) => {
        await page.keyboard.down(key);
        try {
          await observe
            .waitForFunction(fn, null, { timeout: 65000 })
            .catch(async (e) => {
              for (const p of pages) {
                const s = await state(p);
                console.log(
                  "While holding",
                  key,
                  s.screen,
                  s.time,
                  s.graphics,
                  s.players.map(({ x, z, hp, gold, mag, done }) => ({
                    x,
                    z,
                    hp,
                    gold,
                    mag,
                    done,
                  })),
                  s.target,
                  await p.locator("#notice").allTextContents(),
                );
              }
              throw e;
            });
        } finally {
          await page.keyboard.up(key);
        }
      };
      // Release the strafe on the first rendered frame in the sight line.
      // On software WebGL an extra automation round trip can move a full metre.
      await host.evaluate(() => {
        const stop = () => {
          if (window.GoldRushHost.getState().localPlayer.x > -0.45)
            requestAnimationFrame(stop);
          else
            window.dispatchEvent(
              new KeyboardEvent("keyup", { key: "a", code: "KeyA" }),
            );
        };
        requestAnimationFrame(stop);
      });
      await until(
        host,
        "a",
        () => window.GoldRushHost.getState().localPlayer.x <= -0.45,
      );
      await until(
        guest,
        "w",
        () => window.GoldRushHost.getState().players[1].z <= -8.75,
        host,
      );
      console.log(
        "At claim",
        (await state(host)).players.map((p) => [p.x, p.z]),
      );
      await until(
        guest,
        "e",
        () => window.GoldRushHost.getState().players[1].gold > 0,
        host,
      );
      console.log("Guest struck gold");
      await until(
        host,
        "Space",
        () => window.GoldRushHost.getState().players[1].done === "Lost",
      );
      await wait(guest, "results");
      const amount = (await state(host)).events
        .filter((e) => e.type === "mine")
        .reduce((n, e) => n + e.amount, 0);
      console.log("Combat settled", amount);
      await until(
        host,
        "w",
        () => window.GoldRushHost.getState().target?.kind === "loot",
      );
      await until(
        host,
        "e",
        () => window.GoldRushHost.getState().localPlayer.stolen > 0,
      );
      await until(
        host,
        "s",
        () => window.GoldRushHost.getState().localPlayer.z > 0.75,
      );
      await until(
        host,
        "d",
        () => window.GoldRushHost.getState().localPlayer.x > 1.55,
      );
      await until(
        host,
        "e",
        () => window.GoldRushHost.getState().localPlayer.done === "Extracted",
      );
      await guest.waitForFunction(
        () => window.GoldRushHost.getState().players[0].cash > 0,
      );
      const [a, b] = await Promise.all(pages.map(state));
      for (const view of [a, b]) {
        assert.equal(view.players[0].kills, 1);
        assert.equal(view.players[0].stolen, amount);
        assert.equal(view.players[0].cash, amount);
        assert.equal(view.players[1].cash, 0);
      }
      assert.equal(a.bank, amount);
      assert.equal(b.bank, 0);
      console.log(
        "Confirmed across both browsers",
        amount,
        "mined, stolen and extracted",
      );
    } else {
      await guest.keyboard.down("w");
      await host.waitForFunction(
        () => window.GoldRushHost.getState().players[1].z < -2,
      );
      await guest.keyboard.up("w");
      console.log("guest movement on host", (await state(host)).players[1].z);
    }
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
