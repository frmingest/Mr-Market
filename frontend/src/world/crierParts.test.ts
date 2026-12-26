// S316: Mr Market's figure, measured on what is drawn: the part lists, and the geometry built from them.
import { Box3, type BufferGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { dressingBoxes, PATH_CLEAR } from "../places/practice-yard/dressing";
import { landDressing, STALL_TOWER } from "../places/holding-land/dressing";
import { advanceMover, type Box, newMover } from "../engine/move/mover";
import { landColliders, landPlan } from "../places/holding-land/plan";
import { yardPlan } from "../places/practice-yard/plan";
import type { CartLook } from "./cartLogic";
import { yardBoxes } from "./colliders";
import { cartBoxes, cartLayers, cartParts, crierStance } from "./cartParts";
import { CART_POSES } from "./cartPoses";
import type { Part } from "./cartShapes";
import { crierParts } from "./crierParts";
import { partGeometry, triangleCount } from "./partGeometry";

const MOODS = ["gloomy", "glum", "cheery", "giddy"] as const;
const STANDING = [...MOODS, "masked"] as const;
const LOOKS: readonly CartLook[] = [...STANDING, "asleep", "empty", "unreachable"];
const HERO_HEIGHT = 1.6;

function drawnBox(parts: readonly Part[]): Box3 {
  const g = partGeometry(parts) as BufferGeometry;
  const box = new Box3().setFromBufferAttribute(g.getAttribute("position") as never);
  g.dispose();
  return box;
}
const centre = (parts: readonly Part[], id: string) => drawnBox(parts.filter((p) => p.id === id)).getCenter(new Vector3());
const colourOf = (parts: readonly Part[], id: string) => parts.find((p) => p.id === id)?.colour;

describe("Mr Market's figure", () => {
  it("S316-AC1: a person with a face, taller than the hero", () => {
    for (const look of STANDING) {
      const parts = crierParts(CART_POSES[look]);
      const ids = parts.map((p) => p.id);
      const pairs = ["eye", "brow", "ear", "moustache", "arm", "forearm", "hand", "shoe"].flatMap((x) => [`${x}-left`, `${x}-right`]);
      expect(ids, look).toEqual(expect.arrayContaining(["head", "nose", "hair", "hat-crown", "brim-0", "brim-1", "brim-2", "feather", "coat", "coat-hem", "waistcoat", ...pairs]));
      expect([colourOf(parts, "coat"), colourOf(parts, "coat-hem"), colourOf(parts, "waistcoat"), colourOf(parts, "hair")]).toEqual(["crierCoat", "crierTrim", "crierVest", "crierHair"]);
      const { min, max: top } = drawnBox(parts);
      expect(min.y, `${look} feet`).toBeCloseTo(0, 1);
      expect(top.y, `${look} height`).toBeGreaterThan(HERO_HEIGHT);
      expect(top.y, `${look} height`).toBeLessThanOrEqual(2.4);
    }
  });

  it("S316-AC1: the hat and the coat are not inside out: their faces look outward", () => {
    const parts = crierParts(CART_POSES.masked);
    for (const id of ["hat-crown", "coat", "waistcoat"]) {
      const g = partGeometry(parts.filter((p) => p.id === id))!;
      const [p, c] = [g.getAttribute("position"), drawnBox(parts.filter((q) => q.id === id)).getCenter(new Vector3())];
      const [a, b, d] = [new Vector3(), new Vector3(), new Vector3()];
      let [out, all] = [0, 0];
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i);
        const face = b.fromBufferAttribute(p, i + 1).sub(a).cross(d.fromBufferAttribute(p, i + 2).sub(a));
        if (face.length() < 1e-9) continue;
        all += 1;
        if (face.dot(a.setY(0).sub(d.set(c.x, 0, c.z))) >= 0) out += 1;
      }
      g.dispose();
      expect(out / all, id).toBeGreaterThan(0.9);
    }
  });

  it("S316-AC2: each mood has its own body and face", () => {
    for (const mood of MOODS) {
      const parts = crierParts({ ...CART_POSES[mood], headDown: 0, bodyLean: 0, arms: "down" }); // the face alone, held upright
      const end = centre(parts, "moustache-end-left").y - drawnBox(parts.filter((p) => p.id === "moustache-left")).getCenter(new Vector3()).y;
      if (mood === "gloomy" || mood === "glum") expect(end, mood).toBeLessThan(-0.02);
      else expect(end, mood).toBeGreaterThan(0.02);
    }
    const faces = MOODS.map((m) => [CART_POSES[m].brow, CART_POSES[m].moustache, CART_POSES[m].eyes].join());
    expect(new Set(faces).size).toBe(4);
  });

  it("S316-AC2: Gloomy has a cloud with rain, Cheery two notes, Giddy three balls that are not red or green", () => {
    const ids = (l: CartLook) => cartLayers(l).floating.map((p) => p.id);
    expect(ids("gloomy")).toEqual(expect.arrayContaining(["cloud-1", "drop-1"]));
    expect(ids("glum")).toEqual([]);
    expect(ids("cheery").filter((i) => i.startsWith("note-head"))).toHaveLength(2);
    expect(cartLayers("giddy").floating.map((p) => p.colour)).toEqual(["jugglingBall", "crierCoat", "crierTrim"]);
  });

  it("S316-AC3: unknown never looks like a mood", () => {
    const { brow, moustache, scale, arms } = CART_POSES.masked;
    expect([brow, moustache, scale, arms]).toEqual([0, 0, "level", "folded"]);
    for (const m of MOODS) expect([CART_POSES[m].brow, CART_POSES[m].moustache], m).not.toContain(0);
    const masked = cartLayers("masked");
    expect(colourOf(masked.man, "mask")).toBe("crierTrim");
    const mask = drawnBox(masked.man.filter((p) => p.id === "mask"));
    for (const side of ["left", "right"]) {
      const eye = centre(masked.man, `eye-${side}`);
      expect(eye.y > mask.min.y && eye.y < mask.max.y, `${side} eye behind the mask`).toBe(true);
    }
    expect(masked.mist.map((p) => p.id)).toEqual(["mist-pan"]);
    for (const l of ["asleep", "empty", "unreachable"] as const) expect([cartLayers(l).man, cartLayers(l).floating], l).toEqual([[], []]);
    expect(cartLayers("asleep").cart.map((p) => p.id)).toEqual(expect.arrayContaining(["shutters-0", "back-soon-board"]));
    expect(cartLayers("unreachable").cart).toEqual([]);
  });

  it("S316-AC6: he stands where he stood, and off the path's middle", () => {
    const was = { beside: [-1.1, 0.35], onCart: [-0.3, 0] };
    for (const look of STANDING) {
      const pose = CART_POSES[look];
      const [x, , z] = crierStance(look).spot;
      const [ox, oz] = pose.onCart ? was.onCart : was.beside;
      expect(Math.hypot(x - ox, z - oz), look).toBeLessThanOrEqual(0.5);
      const feet = drawnBox(cartParts(look).filter((p) => /^(leg|shoe)-/.test(p.id)));
      if (pose.onCart) {
        const deck = drawnBox(cartParts(look).filter((p) => p.id === "cart-deck"));
        expect(feet.min.x > deck.min.x && feet.max.x < deck.max.x && feet.min.z > deck.min.z && feet.max.z < deck.max.z, "both feet on the deck").toBe(true);
        expect(feet.min.y).toBeCloseTo(deck.max.y, 1);
        continue;
      }
      expect(yardPlan.cart.x + feet.min.x, `${look} beside the path`).toBeGreaterThan(0.4);
      expect(landPlan.cart.x + feet.min.x, `${look} on a land`).toBeGreaterThan(PATH_CLEAR.halfWidth);
      // His own cart is no other solid thing, but his shoes do not stand in its wheels either.
      const wheels = drawnBox(cartParts(look).filter((p) => p.id.startsWith("cart-wheel")));
      expect(feet.max.x < wheels.min.x || feet.min.z > wheels.max.z, `${look} clear of the wheels`).toBe(true);
      const at = (c: { x: number; z: number }) => ({ minX: c.x + feet.min.x, maxX: c.x + feet.max.x, minZ: c.z + feet.min.z, maxZ: c.z + feet.max.z });
      const meets = (a: Box, b: Box) => a.maxX > b.minX && a.minX < b.maxX && a.maxZ > b.minZ && a.minZ < b.maxZ;
      const yard = yardBoxes({ size: yardPlan.size, wall: yardPlan.wall, colliders: [...yardPlan.colliders, yardPlan.bell] });
      expect([...yard, ...dressingBoxes()].filter((b) => meets(at(yardPlan.cart), b)), `${look} in the yard`).toEqual([]);
      const land = [...landColliders(4).filter((c) => c !== landPlan.cart), ...landDressing(STALL_TOWER, true).flatMap((p) => (p.solid ? [{ x: p.x, z: p.z, ...p.solid }] : []))];
      expect(yardBoxes({ size: landPlan.size, wall: landPlan.wall, colliders: land }).filter((b) => meets(at(landPlan.cart), b)), `${look} on a land`).toEqual([]);
    }
  });

  it("S316-AC6: the cart's solid ground is unchanged, the hero walks round him, and the path's middle stays free", () => {
    const { cart, spawn } = yardPlan;
    const box = { minX: 0.8, maxX: 3.2, minZ: 6.2, maxZ: 7.8 };
    for (const look of LOOKS.filter((l) => l !== "unreachable")) {
      const boxes = cartBoxes(look, cart);
      expect(boxes[0], look).toEqual(box);
      expect(boxes.length, look).toBe(["gloomy", "glum", "cheery", "masked"].includes(look) ? 2 : 1);
      const m = newMover(spawn.x, spawn.z);
      for (let i = 0; i < 300; i++) advanceMover(m, 0, -1, 1 / 60, boxes);
      expect([m.x, m.z < 5], `${look}: straight up the path`).toEqual([0, true]);
    }
    const m = newMover(0, 7.9);
    for (let i = 0; i < 300; i++) advanceMover(m, 1, 0, 1 / 60, cartBoxes("cheery", cart));
    expect(m.x, "he stops at his coat").toBeLessThan(0.1);
    expect([cartBoxes(null, cart), cartBoxes("unreachable", cart)]).toEqual([[], []]);
  });

  it("S316-AC6: what touches the ground is inside the cart's own box, or his shoes", () => {
    for (const look of LOOKS.filter((l) => l !== "unreachable")) {
      for (const p of cartParts(look)) {
        const { min, max } = drawnBox([p]);
        if (min.y > 0.05 || p.id.startsWith("shoe")) continue;
        expect(Math.max(-min.x, max.x), `${look} ${p.id}`).toBeLessThanOrEqual(yardPlan.cart.w / 2);
        expect(Math.max(-min.z, max.z), `${look} ${p.id}`).toBeLessThanOrEqual(yardPlan.cart.d / 2);
      }
    }
    expect([yardPlan.cart.w, yardPlan.cart.d, landPlan.cart.w, landPlan.cart.d]).toEqual([2.4, 1.6, 2.4, 1.6]);
  });

  it("S316-AC7: inside the caps: 4,300 triangles or fewer in every look, and no more draws than before", () => {
    // One draw for each material, counted from S101's part lists before this change.
    const drawn: Partial<Record<CartLook, number>> = {};
    const before: Record<CartLook, number> = { gloomy: 5, glum: 4, cheery: 4, giddy: 5, masked: 5, asleep: 2, empty: 2, unreachable: 1 };
    for (const look of LOOKS) {
      const layers = Object.values(cartLayers(look)).filter((l) => l.length > 0);
      const size = (l: readonly Part[]) => {
        const g = partGeometry(l);
        const n = triangleCount(g);
        g?.dispose();
        return n;
      };
      const { cart, man } = cartLayers(look);
      const count = layers.reduce((sum, l) => sum + size(l), 0);
      drawn[look] = count + size(cart) + size(man); // his shadow and the cart's draw them once more
      expect(count, look).toBeLessThanOrEqual(4300);
      expect(layers.length, look).toBeLessThanOrEqual(Math.min(before[look], look === "masked" ? 4 : 3));
    }
    // The browser's count of the fullest yard (e2e/scene/towers.spec.ts) stands him in this look.
    expect(Math.max(...Object.values(drawn)), "Gloomy is the costliest look").toBe(drawn.gloomy);
  });

  it("S316-AC7: a list becomes one geometry with a colour in every corner, and an empty list none", () => {
    const g = partGeometry(cartLayers("gloomy").man)!;
    expect(Object.keys(g.attributes).sort()).toEqual(["color", "normal", "position"]);
    expect(g.getAttribute("color").count).toBe(g.getAttribute("position").count);
    expect([...g.getAttribute("position").array].every(Number.isFinite)).toBe(true);
    g.dispose();
    expect(partGeometry([])).toBeNull();
  });
});
