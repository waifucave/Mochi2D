/** The default sample, including when a static site bundles only one model. */
import { describe, expect, it } from "vitest";
import { join, resolve } from "node:path";
import { loadModelFromDisk } from "../src/lib/node.js";
import { rosetteView, viewerSample } from "../src/viewer/samples.js";
import { listModelFiles } from "../tools/lib/model-roots.js";

const root = resolve(__dirname, "..");
const settings = "samples/rosette/Rosette.model3.json";
const mochi = "samples/mochi/mochi.model3.json";

describe("Rosette", () => {
  it("offers Rosette first regardless of file order and falls back on older static sites", () => {
    const sample = { name: "Rosette", path: settings };
    expect(viewerSample(listModelFiles(root))).toEqual(sample);
    expect(viewerSample([mochi, settings])).toEqual(sample);
    expect(viewerSample(["rosette/Rosette.model3.json"])).toEqual({
      name: "Rosette",
      path: "rosette/Rosette.model3.json",
    });
    expect(viewerSample(["mochi/mochi.model3.json"])).toEqual({
      name: "Mochi",
      path: "mochi/mochi.model3.json",
    });
    expect(viewerSample(["my/Rosette.model3.json"])).toBeUndefined();
  });

  it.each([
    [590, 673, 569],
    [390, 797, 740],
    [1250, 993, 898],
    [238, 383, 214],
  ])("fits the portrait above the controls at %i × %i", (w, h, bar) => {
    const base = Math.min(w / 2.5, h / 2) * 0.95;
    const { zoom, dy } = rosetteView(w, h, bar, base);
    const k = zoom * base;
    const top = h / 2 - (0.6875 - dy) * k,
      bottom = h / 2 - (-0.8125 - dy) * k;
    expect(k).toBeLessThan(w);
    expect(top).toBeGreaterThan(0);
    expect(bottom).toBeLessThan(bar);
    expect((top + bottom) / 2).toBeCloseTo(bar / 2);
    expect(Math.max(k / w, (bottom - top) / bar)).toBeGreaterThan(0.85);
  });

  it("loads the supplied motions, expressions, physics and hit areas without warnings", async () => {
    const rt = await loadModelFromDisk(join(root, settings), { strictDrawOrders: true });
    expect(rt.model.version).toBe(4);
    expect(rt.parameters).toHaveLength(131);
    expect(rt.model.meshes.ids).toHaveLength(165);
    expect(rt.animator.physics?.file.settings).toHaveLength(59);
    for (const effect of ["physics", "eyeBlink", "lipSync", "idle", "expressions"] as const)
      expect(rt.effectAvailable(effect), effect).toBe(true);
    expect(rt.hitAreas.map((h) => h.name)).toEqual(["Head", "Body", "Skirt", "Ribbon"]);
    expect(rt.motionGroups).toHaveLength(10);
    for (const { name } of rt.motionGroups) {
      expect(await rt.startMotion(name, 0, { priority: 3 }), name).toBeTruthy();
      rt.update(1 / 60);
      rt.stopMotions();
    }
    expect(rt.expressionNames).toHaveLength(12);
    for (const name of rt.expressionNames) {
      await rt.setExpression(name, { fadeIn: 0, fadeOut: 0 });
      rt.update(1 / 60);
      expect(rt.getParameter("ParamAnger"), name).toBe(
        ["Glare", "DeathStare"].includes(name) ? 1 : 0,
      );
      expect(rt.getParameter("ParamDeathStare"), name).toBe(name === "DeathStare" ? 1 : 0);
      expect(rt.getParameter("ParamDecorations"), name).toBe(name === "Ornaments" ? 1 : 0);
    }
    expect(rt.warnings).toEqual([]);
  });

  it("turns both ways with physics running", async () => {
    const rt = await loadModelFromDisk(join(root, settings));
    await rt.startMotion("Turn", 0);
    const angles: number[] = [],
      hair: number[] = [];
    for (let i = 0; i < 270; i++) {
      rt.update(1 / 60);
      angles.push(rt.getParameter("ParamAngleX"));
      hair.push(rt.getParameter("ParamHairFront"));
    }
    expect(Math.max(...angles)).toBeGreaterThan(20);
    expect(Math.min(...angles)).toBeLessThan(-20);
    expect(Math.max(...hair) - Math.min(...hair)).toBeGreaterThan(0.1);
  });
});
