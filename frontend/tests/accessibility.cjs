const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const base = "http://localhost:5173";
async function run(browser) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 940 },
  });
  page.setDefaultTimeout(5000);
  const issues = [];
  let count = 0;
  assert(process.env.AUDIT_PORT);
  await page.route("**/api/**", async (route) => {
    const { pathname, search } = new URL(route.request().url());
    const response = await route.fetch({
      url: "http://127.0.0.1:" + process.env.AUDIT_PORT + pathname + search,
    });
    await route.fulfill({ response });
  });
  await page.route("https://tile.openstreetmap.org/**", (r) => r.abort());
  await page.addInitScript({ path: require.resolve("axe-core/axe.min.js") });
  async function audit(name) {
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    assert(overflow <= 1, name + " overflow: " + overflow);
    const result = await page.evaluate(async () => {
      const report = await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
        },
      });
      return report.violations.map((v) => [
        v.id,
        v.nodes.length,
        v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
        v.nodes[0].failureSummary,
      ]);
    });
    count++;
    if (result.length) {
      console.log(name, JSON.stringify(result));
      issues.push(name);
    }
  }
  const press = (key) => page.keyboard.press(key);
  async function click(selector) {
    await page.locator(selector).first().click();
  }
  async function visit(path) {
    await page.goto(base + path);
    await page.waitForSelector("main");
  }
  const focused = (selector) => page.waitForSelector(selector + ":focus");
  await visit("/");
  await page.waitForSelector(".school");
  await audit("home");
  await press("Tab");
  assert(
    await page.locator(".skip").evaluate((el) => el === document.activeElement),
  );
  await press("Enter");
  await press("Tab");
  await focused(".hero input");
  await press("Tab");
  await press("Shift+Tab");
  await focused(".hero input");
  await press("Enter");
  await focused("#results h2");
  await press("Tab");
  await focused(".tabs button:first-child");
  await page.locator(".hero [aria-expanded]").press("Space");
  await focused("#extra-filters h2");
  await audit("filters");
  const mode = page.locator(".filterGrid select").last();
  await page.fill(".hero input", "Аналитика Минск");
  await mode.selectOption({ label: "Заочная" });
  await page.waitForSelector("#results .empty");
  await mode.selectOption({ label: "Дневная" });
  await page.waitForSelector(".school");
  assert.equal(await page.locator(".school").count(), 1);
  await click(".filterHeader button");
  await press("Escape");
  await focused(".hero [aria-expanded]");
  await page.fill(".hero input", "Минск Альфа");
  await page.locator(".quick button").filter({ hasText: "Лифт" }).click();
  await page
    .locator(".quick button")
    .filter({ hasText: "Доступный вход" })
    .click();
  await page.waitForSelector("#results .empty");
  await audit("conditions split across buildings");
  await click(".empty button");
  await focused("#results h2");
  assert.equal(await page.locator(".school").count(), 1);
  await click(".resetAll");
  await click(".adjust");
  await focused("#extra-filters h2");
  await page.setViewportSize({ width: 320, height: 740 });
  await audit("mobile filters");
  await page.locator("header .mobile").press("Enter");
  await focused("#site-nav button:first-child");
  await audit("mobile navigation");
  await press("Escape");
  await focused("header .mobile");
  await page.setViewportSize({ width: 1280, height: 940 });
  await click(".displayTrigger");
  await audit("appearance");
  const themes = page.locator(".palettes button");
  for (let i = (await themes.count()) - 1; i >= 0; i--) {
    await themes.nth(i).press("Space");
    await audit("theme " + i);
  }
  await press("Escape");
  assert(
    await page
      .locator(".displayTrigger")
      .evaluate((el) => el === document.activeElement),
  );
  await click("#site-nav button:last-child");
  await audit("about");
  await press("Escape");
  await page.locator(".tabs button:last-child").press("Space");
  await page.waitForSelector(".leaflet-container");
  await audit("map");
  const marker = page.locator(".leaflet-marker-icon").first();
  await marker.focus();
  assert.match(
    await marker.getAttribute("aria-label"),
    /^(Открыть|Приблизить)/,
  );
  await press("Equal");
  await page.waitForTimeout(500);
  await focused(".leaflet-marker-icon");
  await click(".tabs button:first-child");
  await click(".cardActions button:last-child");
  await page.locator(".cardActions button:last-child").nth(1).click();
  await click(".compare button:first-of-type");
  await audit("comparison");
  await press("Escape");
  await focused(".compare button:first-of-type");
  await page
    .getByRole("button", { name: /^Подробнее — .+/ })
    .first()
    .press("Enter");
  await focused("main h1");
  await page.waitForSelector(".profile");
  await audit("institution");
  await page.locator(".programList summary").first().press("Enter");
  await audit("program details");
  await page.setViewportSize({ width: 320, height: 740 });
  await audit("mobile institution");
  await page.setViewportSize({ width: 1280, height: 940 });
  await click(".feedback button");
  for (const path of [
    "login",
    "register",
    "forgot-password",
    "resend",
    "reset-email",
    "verify-email",
    "invite-email",
    "account",
  ]) {
    await visit("/" + path);
    await audit(path);
    await page.setViewportSize({ width: 320, height: 740 });
    await audit("mobile " + path);
    await page.setViewportSize({ width: 1280, height: 940 });
  }
  for (const [user, n] of [
    ["applicant", 5],
    ["office", 9],
    ["moderator", 2],
    ["admin", 10],
  ]) {
    await visit("/login");
    await page.fill("[name=username]", user);
    await page.fill("[name=password]", process.env.AUDIT_PASSWORD);
    await press("Enter");
    await page.waitForSelector(".dashboard");
    for (let i = 0; i < n; i++) {
      await page.locator(".dashboard aside button").nth(i).press("Enter");
      await audit(user + i);
      await page.setViewportSize({ width: 320, height: 740 });
      await audit("mobile " + user + i);
      await page.setViewportSize({ width: 1280, height: 940 });
      if (user === "moderator" && i === 0) {
        await click(".modRow");
        await audit("decision");
        await click(".officeTitle button");
      }
      if (user === "admin") {
        if (i === 4) continue;
        const tabs = page.locator(".adminTabs button");
        for (let j = 0; j < (await tabs.count()); j++) {
          await tabs.nth(j).click();
          await audit("admin " + i + "/" + j);
        }
        if (i === 1) {
          await click(".adminTools .primary");
          await audit("invitation");
        }
      }
    }
    await page.getByRole("button", { name: "Выйти", exact: true }).click();
    await page.waitForSelector(".hero");
  }
  console.log("States:", count, "failed:", issues.length);
  assert.deepEqual(issues, []);
}
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    await run(browser);
  } finally {
    await browser.close();
  }
})();
