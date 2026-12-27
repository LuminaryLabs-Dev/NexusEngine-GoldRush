import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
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
      page.on("pageerror", (e) => console.log("ERROR", e.stack));
      page.on("console", (m) => {
        if (!["debug", "info"].includes(m.type()))
          console.log(m.type(), m.text().slice(0, 260));
      });
      await page.goto(
        process.env.URL || "http://127.0.0.1:8091/NexusEngine-GoldRush/",
        { waitUntil: "domcontentloaded" },
      );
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
  await click(host, "host");
  await host.waitForFunction(() =>
    document.querySelector("#notice").textContent.startsWith("Room "),
  );
  const code = (await state(host)).room;
  console.log("host open");
  await guest.locator("#code").fill(code);
  await click(guest, "join");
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
} finally {
  await b.close();
}
