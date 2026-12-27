/** The default sample, including when a static site bundles only one model. */
import { describe, expect, it } from "vitest";
import { join, resolve } from "node:path";
import { loadModelFromDisk } from "../src/lib/node.js";
import { rosetteView, viewerSample } from "../src/viewer/samples.js";
import { listModelFiles } from "../tools/lib/model-roots.js";

const root = resolve(__dirname, "..");
const settings = "samples/rosette/Rosette.model3.json";
const wideEyes = ["DeathStare", "HollowShock", "Lunatic"];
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
    expect(rt.parameters).toHaveLength(135);
    expect(rt.model.meshes.ids).toHaveLength(203);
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
    expect(rt.expressionNames).toHaveLength(15);
    for (const name of rt.expressionNames) {
      await rt.setExpression(name, { fadeIn: 0, fadeOut: 0 });
      rt.update(1 / 60);
      expect(rt.getParameter("ParamAnger"), name).toBe(["Glare", "Crimson"].includes(name) ? 1 : 0);
      expect(rt.getParameter("ParamAlarm"), name).toBe(wideEyes.includes(name) ? 1 : 0);
      for (const expression of ["Crimson", ...wideEyes]) {
        expect(rt.getParameter("Param" + expression), name).toBe(name === expression ? 1 : 0);
      }
      expect(rt.getParameter("ParamDecorations"), name).toBe(name === "Ornaments" ? 1 : 0);
    }
    expect(rt.warnings).toEqual([]);
  });

  it("keeps the eyes open through the light change and releases every expression on clear", async () => {
    const rt = await loadModelFromDisk(join(root, settings));
    await rt.setExpression("DeathStare", { fadeIn: 0 });
    rt.update(0);
    for (const name of ["HollowShock", "Lunatic", "DeathStare"]) {
      await rt.setExpression(name);
      const weights: number[] = [];
      for (let i = 0; i < 24; i++) {
        rt.update(1 / 60);
        weights.push(rt.getParameter("Param" + name));
        expect(rt.getParameter("ParamAlarm")).toBeCloseTo(1);
        const sum = wideEyes.reduce((a, id) => a + rt.getParameter("Param" + id), 0);
        expect(sum).toBeCloseTo(1);
      }
      expect(weights.some((v) => v > 0 && v < 1)).toBe(true);
      expect(weights.at(-1)).toBe(1);
    }
    rt.clearExpression({ fadeOut: 0.3 });
    for (let i = 0; i < 24; i++) rt.update(1 / 60);
    for (const id of ["Alarm", ...wideEyes]) expect(rt.getParameter("Param" + id)).toBe(0);
  });

  it("blinks behind the lids and still moves the mouth during all three expressions", async () => {
    const rt = await loadModelFromDisk(join(root, settings));
    for (const fx of ["eyeBlink", "lipSync", "physics", "idle", "look", "breath"] as const)
      rt.setEffect(fx, false);
    const index = (name: string) => {
      const i = rt.model.meshes.ids.indexOf("ArtMesh" + name);
      expect(i, name).toBeGreaterThanOrEqual(0);
      return i;
    };
    for (const [expression, art] of [
      ["DeathStare", "Vesper"],
      ["HollowShock", "Rime"],
      ["Lunatic", "Fever"],
    ] as const) {
      await rt.setExpression(expression, { fadeIn: 0 });
      rt.resetParameters();
      rt.update(1 / 60);
      const iris = index(art + "IrisL"),
        other = index(art + "IrisR");
      expect(Array.from(rt.model.meshes.masks[iris]!)).toEqual([index("WhiteL")]);
      expect(Array.from(rt.model.meshes.masks[other]!)).toEqual([index("WhiteR")]);
      expect(rt.instance.drawableOpacity[iris]).toBe(1);
      const lips = index(art + "Lip");
      expect(rt.instance.drawableOpacity[lips]).toBe(1);
      const closed = rt.instance.drawableVertices[lips]!.slice();
      rt.setParameter("ParamEyeLOpen", 0);
      rt.setParameter("ParamMouthOpenY", 0.7);
      rt.update(1 / 60);
      expect(rt.instance.drawableOpacity[iris]).toBe(0);
      expect(rt.instance.drawableOpacity[other]).toBe(1);
      expect(rt.instance.drawableOpacity[index(art + "BloomL")]).toBe(0);
      expect(rt.getParameter("ParamMouthOpenY")).toBeCloseTo(0.7);
      expect(
        rt.instance.drawableVertices[lips]!.some((x, i) => Math.abs(x - closed[i]!) > 0.005),
      ).toBe(true);
    }
    expect(rt.warnings).toEqual([]);
  });

  it("keeps Lunatic nearly upright and still follows head roll", async () => {
    const rt = await loadModelFromDisk(join(root, settings));
    for (const fx of ["eyeBlink", "physics", "idle", "look", "breath"] as const)
      rt.setEffect(fx, false);
    await rt.setExpression("Lunatic", { fadeIn: 0 });
    // The painting already leans at zero roll. Measure the line between
    // the two irises after deformation in model space.
    const center = (side: string) => {
      const index = rt.model.meshes.ids.indexOf("ArtMeshFeverIris" + side);
      expect(rt.instance.drawableOpacity[index]).toBe(1);
      const points = rt.instance.drawableVertices[index]!;
      let x = 0,
        y = 0;
      for (let i = 0; i < points.length; i += 2) {
        x += points[i]!;
        y += points[i + 1]!;
      }
      return { x: (2 * x) / points.length, y: (2 * y) / points.length };
    };
    const roll = (input: number) => {
      rt.setParameter("ParamAngleZ", input);
      rt.update(1 / 60);
      const l = center("L"),
        r = center("R");
      return (Math.atan2(l.y - r.y, r.x - l.x) * 180) / Math.PI;
    };
    const rest = roll(0);
    expect(Math.abs(rest)).toBeLessThan(8);
    expect(roll(-8)).toBeLessThan(rest - 4);
    expect(roll(8)).toBeGreaterThan(rest + 4);
    rt.clearExpression({ fadeOut: 0 });
    rt.update(1 / 60);
    expect(rt.getParameter("ParamAngleZ")).toBe(8);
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
