/** Exercise the examples as shipped, with no external model or URL override. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { startStaticServer, type RunningServer } from "../tools/lib/static-server.js";
import { launchChromium, loadPlaywright } from "../tools/lib/browser.js";
import type { Browser } from "../tools/lib/playwright-types.js";

const root = resolve(__dirname, "..");
let available = existsSync(join(root, "dist", "lib", "mochi2d.js"));
try {
  loadPlaywright();
} catch {
  available = false;
}

describe.skipIf(!available)("Rosette in the browser examples", () => {
  let server: RunningServer;
  let browser: Browser;
  beforeAll(async () => {
    server = await startStaticServer(root, root);
    browser = await launchChromium();
  }, 90000);
  afterAll(async () => {
    await browser?.close();
    await server?.close();
  }, 60000);

  it.each(["embed", "pixi"])(
    "%s loads Rosette and plays the matching tap and button motions",
    async (example) => {
      const page = await browser.newPage({ viewport: { width: 860, height: 920 } });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      try {
        await page.goto(new URL(`examples/${example}/index.html`, server.url).href);
        await page.waitForFunction("window.mochi2dExample !== undefined", undefined, {
          timeout: 120000,
        });
        const model = "(window.mochi2dExample.model ?? window.mochi2dExample.chan.model)";
        expect(await page.evaluate(model + ".name")).toBe("Rosette.model3.json");
        // The centre of the fitted pose is the blouse. A tap plays TapBody.
        await page.click("canvas");
        await page.waitForFunction(model + ".motions.includes('motions/Greeting.motion3.json')");
        await page.evaluate(model + ".stopMotions()");
        await page.click("#motion");
        await page.waitForFunction(model + ".motions.includes('motions/HeadTurn.motion3.json')");
        await page.click("#expression");
        await page.waitForFunction(
          "document.getElementById('log').textContent === 'Expression SoftSmile'",
        );
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    },
    210000,
  );
});
