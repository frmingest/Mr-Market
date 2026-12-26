"""S314-T1, step 1 of 2: freeze four KayKit figures in one pose and give every corner its colour.

Run by hand (see README.md), never in a build. Needs numpy and Pillow.

    python3 skin.py <folder with Barbarian.glb, Rogue.glb, Mage.glb, Knight.glb> <empty folder for the parts>

For each figure it poses the skin on one frame of "Idle", leaves out the weapons, reads each corner's colour from the
file's texture, turns green and red cloth slate blue (3D standard rules 14 and 20), and writes <person>.json.
"""

import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

KINDS = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
SIZES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}

# person: (file, moment of "Idle" in seconds, the weapons and props left out)
PEOPLE = {
    "guard": ("Barbarian", 0.3, {"1H_Axe_Offhand", "Barbarian_Round_Shield", "1H_Axe", "2H_Axe", "Mug"}),
    "scout": ("Rogue", 0.6, {"Knife", "Knife_Offhand", "1H_Crossbow", "2H_Crossbow", "Throwable"}),
    "oracle": ("Mage", 0.3, {"Spellbook", "Spellbook_open", "1H_Wand", "2H_Staff"}),
    "partner": (
        "Knight",
        0.3,
        {"1H_Sword_Offhand", "Badge_Shield", "Rectangle_Shield", "Round_Shield", "Spike_Shield", "1H_Sword", "2H_Sword"},
    ),
}

# The colour audit reads red at hue 340 to 10 and green at 75 to 165 degrees. The ranges here are a little wider, so a
# corner next to the edge does not slip back over it after packing.
SLATE_HUE = 210.0


def retint(rgb):
    """Green and red cloth become slate blue; saturation and value are kept, so the folds stay."""
    c = rgb.astype(np.float64) / 255
    mx, mn = c.max(1), c.min(1)
    d = mx - mn
    r, g, b = c[:, 0], c[:, 1], c[:, 2]
    safe = np.where(d == 0, 1, d)
    hue = np.where(mx == r, ((g - b) / safe) % 6, np.where(mx == g, (b - r) / safe + 2, (r - g) / safe + 4)) * 60
    hue = np.where(d == 0, 0, hue)
    sat = np.where(mx == 0, 0, d / np.where(mx == 0, 1, mx))
    green = (hue >= 70) & (hue <= 170)
    red = (hue >= 338) | (hue <= 12)
    change = (green | red) & (sat >= 0.2) & (mx >= 0.15)
    # hue 210 lies in the sector where blue is highest and green falls: (min, mid, value)
    low = mx - sat * mx
    slate = np.stack([low, low + (mx - low) * ((240 - SLATE_HUE) / 60), mx], 1)
    out = np.where(change[:, None], slate, c)
    return np.round(out * 255).astype(np.uint8), int(change.sum())


def rotation(q):
    x, y, z, w = q
    return np.array(
        [
            [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
            [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
            [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
        ]
    )


class Glb:
    def __init__(self, path):
        data = path.read_bytes()
        length = struct.unpack("<I", data[12:16])[0]
        self.json = json.loads(data[20 : 20 + length])
        self.bin = data[28 + length :]

    def view(self, index):
        v = self.json["bufferViews"][index]
        start = v.get("byteOffset", 0)
        return self.bin[start : start + v["byteLength"]]

    def read(self, index):
        a = self.json["accessors"][index]
        v = self.json["bufferViews"][a["bufferView"]]
        kind = np.dtype(KINDS[a["componentType"]])
        width = SIZES[a["type"]]
        start = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        stride = v.get("byteStride", 0) or kind.itemsize * width
        rows = [self.bin[start + i * stride : start + i * stride + kind.itemsize * width] for i in range(a["count"])]
        out = np.frombuffer(b"".join(rows), kind).reshape(a["count"], width)
        if a.get("normalized"):
            out = out.astype(np.float32) / np.iinfo(kind).max
        return out


def bake(glb, moment, hide):
    """(positions, colours, triangle corners) of the posed figure."""
    j = glb.json
    texture = np.asarray(Image.open(io.BytesIO(glb.view(j["images"][0]["bufferView"]))).convert("RGB"))
    height, width = texture.shape[:2]
    nodes = j["nodes"]
    pose = [
        {
            "translation": np.array(n.get("translation", [0, 0, 0]), float),
            "rotation": np.array(n.get("rotation", [0, 0, 0, 1]), float),
            "scale": np.array(n.get("scale", [1, 1, 1]), float),
        }
        for n in nodes
    ]
    idle = next(a for a in j["animations"] if a["name"] == "Idle")
    for channel in idle["channels"]:
        sampler = idle["samplers"][channel["sampler"]]
        times = glb.read(sampler["input"])[:, 0]
        frame = min(np.searchsorted(times, moment), len(times) - 1)
        target = channel["target"]
        pose[target["node"]][target["path"]] = glb.read(sampler["output"]).astype(float)[frame]

    world = [None] * len(nodes)

    def walk(i, parent):
        m = np.eye(4)
        q = pose[i]["rotation"]
        m[:3, :3] = rotation(q / np.linalg.norm(q)) * pose[i]["scale"]
        m[:3, 3] = pose[i]["translation"]
        if "matrix" in nodes[i]:
            m = np.array(nodes[i]["matrix"], float).reshape(4, 4).T
        world[i] = parent @ m
        for child in nodes[i].get("children", []):
            walk(child, world[i])

    for root in j["scenes"][0]["nodes"]:
        walk(root, np.eye(4))

    positions, colours, corners, first = [], [], [], 0
    for i, node in enumerate(nodes):
        if "mesh" not in node or node.get("name") in hide:
            continue
        for primitive in j["meshes"][node["mesh"]]["primitives"]:
            attributes = primitive["attributes"]
            p = glb.read(attributes["POSITION"]).astype(float)
            p = np.c_[p, np.ones(len(p))]
            if "skin" in node:
                skin = j["skins"][node["skin"]]
                inverse = glb.read(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
                bones = np.array([world[x] for x in skin["joints"]]) @ inverse
                joints = glb.read(attributes["JOINTS_0"])
                weights = glb.read(attributes["WEIGHTS_0"]).astype(float)
                weights = weights / weights.sum(1, keepdims=True)
                posed = np.einsum("vk,vkab,vb->va", weights, bones[joints], p)[:, :3]
            else:
                posed = (world[i] @ p.T).T[:, :3]
            uv = glb.read(attributes["TEXCOORD_0"])
            y = np.clip((uv[:, 1] % 1 * height).astype(int), 0, height - 1)
            x = np.clip((uv[:, 0] % 1 * width).astype(int), 0, width - 1)
            positions.append(posed)
            colours.append(texture[y, x])
            corners.append(glb.read(primitive["indices"])[:, 0].astype(np.uint32) + first)
            first += len(posed)
    return np.concatenate(positions), np.concatenate(colours), np.concatenate(corners)


def main():
    if len(sys.argv) != 3:
        sys.exit("usage: python3 skin.py <models folder> <parts folder>")
    source, parts = Path(sys.argv[1]), Path(sys.argv[2])
    parts.mkdir(parents=True, exist_ok=True)
    for person, (file, moment, hide) in PEOPLE.items():
        positions, colours, corners = bake(Glb(source / f"{file}.glb"), moment, hide)
        colours, changed = retint(colours)
        part = {
            "p": positions.astype(np.float32).ravel().round(5).tolist(),
            "c": colours.ravel().tolist(),
            "i": corners.tolist(),
        }
        (parts / f"{person}.json").write_text(json.dumps(part))
        print(f"{person}: {file}, {len(corners) // 3} triangles, {changed} corners retinted")


if __name__ == "__main__":
    main()
