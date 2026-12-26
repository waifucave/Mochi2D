/**
 * The README's pictures (docs/images/): the viewer in
 * headless Chromium, opened on its empty state, where one click opens the
 * sample model «Rosette» (samples/rosette/). The test checks that path every run:
 * the offer, the click, the model drawn. With MOCHI2D_UPDATE_IMAGES=1 it also
 * writes the screenshot and the expression strip from the same model.
 *
 * Needs `npm run build` and the pre-installed Playwright; skipped otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { startStaticServer, type RunningServer } from "../tools/lib/static-server.js";
import { launchChromium, loadPlaywright } from "../tools/lib/browser.js";
import type { Browser, Page } from "../tools/lib/playwright-types.js";
import { decodePng } from "../tools/lib/png.js";

const root = resolve(__dirname, "..");
const SHOT = join(root, "docs", "images", "viewer-rosette.png");
const FACES = join(root, "docs", "images", "rosette-expressions.png");
const UPDATE = process.env.MOCHI2D_UPDATE_IMAGES === "1";
const VIEWPORT = { width: 1280, height: 730 };
const SCALE = 2;

let available = existsSync(join(root, "dist", "web", "index.html"));
try {
  loadPlaywright();
} catch {
  available = false;
}

describe.skipIf(!available)("the README's viewer screenshot (headless Chromium)", () => {
  let server: RunningServer;
  let browser: Browser;
  let page: Page;
  const errors: string[] = [];

  beforeAll(async () => {
    server = await startStaticServer(join(root, "dist", "web"), root, 0, "127.0.0.1");
    browser = await launchChromium();
    page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: SCALE });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(new URL("index.html", server.url).href, { waitUntil: "load" });
  }, 90000);

  afterAll(async () => {
    await page
      ?.evaluate("window.mochi2dViewer && window.mochi2dViewer.stage.stop()")
      .catch(() => {});
    await browser?.close();
    await server?.close();
  }, 60000);

  it("opens the sample in one click and draws the portrait and four expressions", async () => {
    await page.waitForSelector("#sample-offer:not([hidden])", { timeout: 30000 });
    expect(await page.evaluate("document.getElementById('open-sample').textContent")).toContain(
      "Rosette",
    );
    await page.click("#open-sample");
    await page.waitForFunction(
      "/Rosette\\.model3\\.json: moc3 v4|failed/.test(document.getElementById('status').textContent)",
      undefined,
      { timeout: 60000 },
    );
    expect(await page.evaluate("document.getElementById('status').textContent")).toMatch(
      /Rosette\.model3\.json: moc3 v4, 165 drawables, 131 parameters, 2 textures/,
    );
    expect(await page.evaluate("document.getElementById('sample-offer').hidden")).toBe(true);
    expect(await page.evaluate("document.getElementById('show-hit-areas').checked")).toBe(false);
    // Pause on the original portrait with its ornaments. Use the viewer's own
    // display controls, camera and expression player. Capture the full page.
    await page.evaluate(`(async () => {
      const { stage, model } = window.mochi2dViewer;
      const rt = model.runtime, canvas = stage.canvas;
      stage.stop();
      document.getElementById("play-toggle").click();
      document.getElementById("show-fps").click();
      const bg = document.getElementById("bg-color");
      bg.value = "#f4eff2";
      bg.dispatchEvent(new Event("input"));
      for (const e of ["idle", "eyeBlink", "breath", "look", "physics"]) rt.setEffect(e, false);
      rt.stopMotions();
      rt.resetParameters();
      await rt.setExpression("Ornaments", {fadeIn: 0});
      model.resetView();
      const {width, height} = canvas;
      model.view.zoom = height / (1.04 * model.framing(width, height).k);
      model.view.dy = .22;
      stage.tick(.3);
      await document.fonts.ready;
    })()`);

    const shot = await page.screenshot({ type: "png" });
    const img = decodePng(new Uint8Array(shot));
    expect([img.width, img.height]).toEqual([VIEWPORT.width * SCALE, VIEWPORT.height * SCALE]);
    if (UPDATE) {
      mkdirSync(dirname(SHOT), { recursive: true });
      writeFileSync(SHOT, shot);
    }
    const committed = decodePng(new Uint8Array(readFileSync(SHOT)));
    expect([committed.width, committed.height]).toEqual([img.width, img.height]);

    // The stage shows the model: its canvas holds many pixels unlike its corner.
    const stage = (await page.evaluate(`(() => {
      const r = document.getElementById("canvas").getBoundingClientRect();
      return [r.x, r.y, r.width, r.height];
    })()`)) as number[];
    const [sx, sy, sw, sh] = stage.map((v) => Math.round(v * SCALE));
    const px = (x: number, y: number) => {
      const i = (y * img.width + x) * 4;
      return [img.data[i]!, img.data[i + 1]!, img.data[i + 2]!];
    };
    const bg = px(sx! + 4, sy! + 4);
    let differing = 0;
    let total = 0;
    for (let y = sy!; y < sy! + sh!; y += 4)
      for (let x = sx!; x < sx! + sw!; x += 4) {
        total++;
        const p = px(x, y);
        if (Math.abs(p[0]! - bg[0]!) + Math.abs(p[1]! - bg[1]!) + Math.abs(p[2]! - bg[2]!) > 30)
          differing++;
      }
    expect(differing / total).toBeGreaterThan(0.05);

    // Exercise every pose even when not refreshing the checked-in pictures.
    const png = await page.evaluate<string>(`(async () => {
        const {stage,model} = window.mochi2dViewer;
        const rt = model.runtime, {width, height} = stage.canvas;
        const sheet = document.createElement("canvas");
        sheet.width = 4 * 480 + 3 * 8;
        sheet.height = 480;
        const ctx = sheet.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        const poses = [
          [null, 28, 12, 0.33, "#eee8f2"],
          ["SoftSmile", -8, 3, 0.02, "#fae7e8"],
          ["Fond", -20, 10, 0.15, "#eadce7"],
          ["DeathStare", 0, 15, 0, "#342b3b"],
        ];
        for (const [i,[expression,turn,roll,gaze,backdrop]] of poses.entries()) {
          rt.clearExpression({fadeOut:0});
          rt.resetParameters();
          rt.setParameter("ParamAngleX", turn);
          rt.setParameter("ParamAngleZ", roll);
          rt.setParameter("ParamEyeBallX", gaze);
          if (expression === "SoftSmile") {
            rt.setParameter("ParamEyeLOpen", 0);
            rt.setParameter("ParamEyeLSmile", 1);
          }
          if (expression) await rt.setExpression(expression,{fadeIn:0, fadeOut:0});
          const bg = document.getElementById("bg-color");
          bg.value = backdrop;
          bg.dispatchEvent(new Event("input"));
          model.resetView();
          model.view.zoom = width / (.68 * model.framing(width, height).k);
          model.view.dx = turn * .0024 - .019;
          model.view.dy = .391;
          stage.tick(.05);
          const frame = await createImageBitmap(new Blob([await stage.screenshot()], {type:"image/png"}));
          ctx.drawImage(frame,0,(height-width)/2,width,width,i*488,0,480,480);
          frame.close();
        }
        return sheet.toDataURL("image/png").split(",")[1];
      })()`);
    const strip = Buffer.from(png, "base64");
    const poses = decodePng(strip);
    expect([poses.width, poses.height]).toEqual([1944, 480]);
    // The fourth eye line has the dark shadow of Death Stare.
    const brightness = (panel: number) => {
      let sum = 0;
      for (let y = 201; y < 234; y += 2)
        for (let x = 180; x < 300; x += 2)
          sum += poses.data[(y * poses.width + panel * 488 + x) * 4 + 1]!;
      return sum;
    };
    expect(brightness(3)).toBeLessThan(brightness(2) * 0.75);
    if (UPDATE) writeFileSync(FACES, strip);
    const faces = decodePng(new Uint8Array(readFileSync(FACES)));
    expect([faces.width, faces.height]).toEqual([poses.width, poses.height]);
    expect(errors).toEqual([]);
  }, 180000);
});
