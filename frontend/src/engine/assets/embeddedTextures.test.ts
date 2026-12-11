import { ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, MirroredRepeatWrapping, NearestFilter, RepeatWrapping } from "three";
import { describe, expect, it } from "vitest";
import { samplerSettings } from "./embeddedTextures";

describe("embedded textures: the glTF sampler, as GLTFLoader applies it", () => {
  it("S303-AC1: no sampler gives linear, trilinear with mipmaps, repeat", () => {
    expect(samplerSettings()).toEqual({
      magFilter: LinearFilter,
      minFilter: LinearMipmapLinearFilter,
      wrapS: RepeatWrapping,
      wrapT: RepeatWrapping,
      generateMipmaps: true,
    });
  });
  it("S303-AC1: nearest filters and clamp or mirror wraps map one to one; no mipmaps without a mipmap filter", () => {
    expect(samplerSettings({ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33648 })).toEqual({
      magFilter: NearestFilter,
      minFilter: NearestFilter,
      wrapS: ClampToEdgeWrapping,
      wrapT: MirroredRepeatWrapping,
      generateMipmaps: false,
    });
  });
  it("S303-AC1: an unknown enum falls back to the default, never to nothing", () => {
    expect(samplerSettings({ magFilter: 1, minFilter: 2, wrapS: 3 })).toMatchObject({
      magFilter: LinearFilter,
      minFilter: LinearMipmapLinearFilter,
      wrapS: RepeatWrapping,
    });
  });
});
