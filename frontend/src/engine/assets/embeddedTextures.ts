// Textures inside a .glb, decoded without a blob: URL (S303 plan decision 2, found in T2). three's GLTFLoader turns an
// embedded image into a blob: URL and fetches it, which the app's Content-Security-Policy refuses (connect-src 'self',
// img-src 'self' data:, S901-AC9). This plugin decodes the same bytes with createImageBitmap, which needs no URL, and
// applies the glTF sampler exactly as GLTFLoader does. Images given by a URI are left to GLTFLoader.
import {
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearMipmapNearestFilter,
  MirroredRepeatWrapping,
  NearestFilter,
  NearestMipmapLinearFilter,
  NearestMipmapNearestFilter,
  RepeatWrapping,
  Texture,
  type MagnificationTextureFilter,
  type MinificationTextureFilter,
  type Wrapping,
} from "three";
import type { GLTFLoaderPlugin, GLTFParser } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface GltfSampler {
  magFilter?: number;
  minFilter?: number;
  wrapS?: number;
  wrapT?: number;
}

export interface SamplerSettings {
  magFilter: MagnificationTextureFilter;
  minFilter: MinificationTextureFilter;
  wrapS: Wrapping;
  wrapT: Wrapping;
  generateMipmaps: boolean;
}

// The glTF (WebGL) enums, as GLTFLoader maps them.
const FILTERS: Record<number, MinificationTextureFilter> = {
  9728: NearestFilter,
  9729: LinearFilter,
  9984: NearestMipmapNearestFilter,
  9985: LinearMipmapNearestFilter,
  9986: NearestMipmapLinearFilter,
  9987: LinearMipmapLinearFilter,
};
const WRAPS: Record<number, Wrapping> = { 33071: ClampToEdgeWrapping, 33648: MirroredRepeatWrapping, 10497: RepeatWrapping };

/** The same defaults GLTFLoader uses: linear magnify, trilinear minify, repeat. Pure. */
export function samplerSettings(s: GltfSampler = {}): SamplerSettings {
  const minFilter = (s.minFilter !== undefined ? FILTERS[s.minFilter] : undefined) ?? LinearMipmapLinearFilter;
  return {
    magFilter: s.magFilter === 9728 ? NearestFilter : LinearFilter,
    minFilter,
    wrapS: (s.wrapS !== undefined ? WRAPS[s.wrapS] : undefined) ?? RepeatWrapping,
    wrapT: (s.wrapT !== undefined ? WRAPS[s.wrapT] : undefined) ?? RepeatWrapping,
    generateMipmaps: minFilter !== NearestFilter && minFilter !== LinearFilter,
  };
}

interface GltfJson {
  textures?: { source?: number; sampler?: number; name?: string }[];
  images?: { bufferView?: number; mimeType?: string; name?: string }[];
  samplers?: GltfSampler[];
}

/** Register with `loader.register((parser) => new EmbeddedTextures(parser))`. */
export class EmbeddedTextures implements GLTFLoaderPlugin {
  readonly name = "mm_embedded_textures";
  private readonly cache = new Map<string, Promise<Texture>>();
  constructor(private readonly parser: GLTFParser) {}

  loadTexture(textureIndex: number): Promise<Texture> | null {
    const json = this.parser.json as GltfJson;
    const def = json.textures?.[textureIndex];
    const image = def?.source !== undefined ? json.images?.[def.source] : undefined;
    if (!def || image?.bufferView === undefined || typeof createImageBitmap !== "function") return null;
    const key = `${image.bufferView}:${def.sampler}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const made = this.parser
      .getDependency("bufferView", image.bufferView)
      .then((bytes: ArrayBuffer) =>
        createImageBitmap(new Blob([bytes], { type: image.mimeType }), { premultiplyAlpha: "none", colorSpaceConversion: "none" }),
      )
      .then((bitmap) => {
        const t = new Texture(bitmap);
        Object.assign(t, samplerSettings(def.sampler !== undefined ? json.samplers?.[def.sampler] : undefined));
        t.flipY = false;
        t.name = def.name ?? image.name ?? "";
        t.userData.mimeType = image.mimeType;
        t.needsUpdate = true;
        this.parser.associations.set(t, { textures: textureIndex });
        return t;
      });
    this.cache.set(key, made);
    return made;
  }
}

/** For fiber's useLoader: `useLoader(GLTFLoader, url, withEmbeddedTextures)`. */
export function withEmbeddedTextures(loader: { register(cb: (parser: GLTFParser) => GLTFLoaderPlugin): unknown }): void {
  loader.register((parser) => new EmbeddedTextures(parser));
}
