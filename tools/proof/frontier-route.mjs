import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import {
  sanitizedConsoleJson,
  writeSanitizedJsonArtifact,
  sanitizePathForOutput,
} from "../safety/publicArtifactSanitizer.mjs";
const repoRoot = process.cwd();
const option = process.argv.indexOf("--url");
const url =
  option > 0
    ? process.argv[option + 1]
    : process.env.URL ||
      process.env.GOLDRUSH_PUBLIC_URL ||
      "https://luminarylabs-dev.github.io/NexusEngine-GoldRush/";
const config = {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: [
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
};
const browser = await chromium.launch(config);
const report = { steps: [], errors: [] };
await mkdir("output/route", { recursive: true });
const page = await browser.newPage({ viewport: { width: 920, height: 580 } });
page.setDefaultTimeout(90000);
page.on("pageerror", (e) => {
  console.error("Page", e.message);
  report.errors.push(e.message);
});
page.on("console", (m) => {
  if (m.type() === "error") {
    console.error(m.text().slice(0, 1500));
    report.errors.push(m.text().slice(0, 250));
  }
});
const state = () => page.evaluate(() => window.GoldRushHost.getState());
const phase = (p) =>
  page.waitForFunction((p) => window.GoldRushHost?.getState().screen === p, p);
const click = (a) => page.locator('[data-action="' + a + '"]').click();
const hold = async (key, test) => {
  await page.keyboard.down(key);
  try {
    await page.waitForFunction(test);
  } finally {
    await page.keyboard.up(key);
  }
};
async function snap(name) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const file = "output/route/" + name + ".jpg";
  await page.screenshot({ path: file, quality: 88, animations: "disabled" });
  const s = await state();
  report.steps.push({
    name,
    screen: s.screen,
    frames: s.graphics.frame,
    calls: s.graphics.calls,
    fps: s.graphics.fps,
    software: s.graphics.software,
    scale: s.graphics.scale,
    pages: s.graphics.pages,
    detail: s.graphics.detail,
    triangles: s.graphics.triangles,
    gold: s.localPlayer.gold,
    cash: s.localPlayer.cash,
    proof: sanitizePathForOutput(file, { repoRoot }),
  });
  console.log(
    name,
    s.screen,
    s.graphics.frame,
    s.localPlayer.x,
    s.localPlayer.z,
  );
}
try {
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await phase("start");
  await snap("01-title");
  assert((await state()).models >= 500);
  await click("play-title");
  await phase("lobby");
  await click("enter-run");
  await phase("yard");
  await page.keyboard.down("e");
  await hold("w", () => window.GoldRushHost.getState().phase === "ride");
  await page.keyboard.up("e");
  await phase("run");
  await snap("02-claim");
  if (process.argv.includes("--mine")) {
    const act = async (key, f) => {
      await hold(key, f);
      await page.waitForFunction(
        () => !window.GoldRushHost.getState().localPlayer.latch,
      );
    };
    await page.keyboard.press("q");
    await hold("w", () => window.GoldRushHost.getState().localPlayer.z <= -18);
    await snap("gate");
    await act("e", () => window.GoldRushHost.getState().localPlayer.zone === 1);
    await snap("tunnel");
    await hold("w", () => window.GoldRushHost.getState().localPlayer.z <= -4.5);
    await act("e", () => window.GoldRushHost.getState().localPlayer.cart < 0);
    await page.waitForFunction(
      () => !window.GoldRushHost.getState().localPlayer.cart,
    );
    await snap("rail");
    await hold("w", () => window.GoldRushHost.getState().localPlayer.z <= -54);
    await hold("e", () => window.GoldRushHost.getState().localPlayer.gold > 0);
    await snap("gold");
    await hold(
      "s",
      () => window.GoldRushHost.getState().localPlayer.z >= -47.5,
    );
    await page.waitForFunction(
      () => window.GoldRushHost.getState().falls[0]?.fallen,
    );
    await snap("fall");
    await act("e", () => window.GoldRushHost.getState().localPlayer.cart < 0);
    await page.waitForFunction(
      () => !window.GoldRushHost.getState().localPlayer.cart,
    );
    await hold(
      "w",
      () => window.GoldRushHost.getState().localPlayer.z <= -16.7,
    );
    await act("e", () => window.GoldRushHost.getState().localPlayer.bonus > 0);
    await snap("assay");
    await hold("s", () => window.GoldRushHost.getState().localPlayer.z >= 0.14);
    await act("e", () => window.GoldRushHost.getState().localPlayer.zone === 0);
    await hold("w", () => window.GoldRushHost.getState().localPlayer.z >= 0.7);
    await hold("a", () => window.GoldRushHost.getState().localPlayer.x > 1.67);
  } else {
    await hold("w", () => window.GoldRushHost.getState().localPlayer.z <= -8.8);
    await hold("e", () => window.GoldRushHost.getState().localPlayer.gold > 0);
    await snap("03-cargo");
    await hold("s", () => window.GoldRushHost.getState().localPlayer.z >= 0.6);
    await hold("d", () => window.GoldRushHost.getState().localPlayer.x > 1.67);
  }
  await hold("e", () => window.GoldRushHost.getState().screen === "results");
  await snap("04-results");
  const result = await state();
  assert(
    result.localPlayer.cash > 0 && result.bank === result.localPlayer.cash,
  );
  assert(
    result.events.some((x) => x.type === "mine") &&
      result.events.some((x) => x.type === "cash"),
  );
  await click("play-title");
  await phase("lobby");
  assert.equal((await state()).bank, result.bank);
  await page.reload();
  await phase("start");
  assert.equal((await state()).bank, result.bank);
  assert.equal(
    result.localPlayer.cash,
    process.argv.includes("--mine") ? 45 : 12,
  );
  if (process.argv.includes("--review")) {
    await page.setViewportSize({ width: 390, height: 844 });
    await click("ledger");
    await phase("ledger");
    assert.equal(
      await page.locator("tbody tr:first-child td:last-child").textContent(),
      String(result.bank),
    );
    await snap("05-ledger");
    await click("home");
    await click("play-title");
    await page.selectOption("#gear", "pick");
    if (result.bank >= 35) {
      await click("buy");
      await page.reload();
      await phase("start");
      await click("play-title");
      assert.equal((await state()).bank, result.bank - 35);
      assert.equal((await state()).earned, result.bank);
      assert.equal(await page.locator("#gear").inputValue(), "pick");
    } else assert(await page.locator("[data-action=buy]").isDisabled());
  }
  assert.deepEqual(report.errors, []);
  report.status = "passed";
} finally {
  await writeSanitizedJsonArtifact("output/route/results.json", report, {
    repoRoot,
  });
  console.log(sanitizedConsoleJson(report, { repoRoot }));
  await browser.close();
}
