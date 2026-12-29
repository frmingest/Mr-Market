// The licence gate (3D standard rule 10, S319-T5). From Aladdin scripts/import-pack.mjs.
//   node scripts/assets/import-pack.mjs <pack folder> <licence-name> [models folder, default public/models]
//     vets a downloaded pack and copies its licence text in as LICENSE-<licence-name>.txt. Converts nothing.
//   node scripts/assets/import-pack.mjs --check [models folder]
//     every .glb there needs a CREDITS.md table row that names it and a CC0 licence text beside it.
// Exit 1, with the reason, on a missing licence or one that is not CC0 / public domain.
import { copyFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const MODELS = join(dirname(fileURLToPath(import.meta.url)), "../../public/models");
const USAGE = "usage: node scripts/assets/import-pack.mjs <pack folder> <licence-name> [models folder] | --check [models folder]";

const fail = (message) => {
  console.error(`STOP: ${message}`);
  process.exit(1);
};

/** Why a licence text is refused, or null when it is CC0 / public domain with no restrictive term. */
function refusal(text) {
  const free = /creative\s+commons\s+zero|creativecommons\.org\/publicdomain\/zero\/1\.0|\bCC0\b/i.test(text);
  if (!free) return "does not say CC0 (Creative Commons Zero)";
  if (/non-?commercial|\bCC[ -]BY\b|\bCC[ -]NC\b/i.test(text)) return "mentions a restrictive licence term: read it by hand first";
  return null;
}

function check(folder) {
  if (!existsSync(folder)) fail(`folder not found: ${folder}`);
  const creditsFile = join(folder, "CREDITS.md");
  if (!existsSync(creditsFile)) fail(`no CREDITS.md in ${folder}`);
  const rows = readFileSync(creditsFile, "utf8").split(/\r?\n/).filter((line) => line.startsWith("|"));
  const bad = [];
  const models = readdirSync(folder).filter((f) => f.endsWith(".glb"));
  for (const model of models) {
    const row = rows.find((line) => line.split("|")[1].includes(`\`${model}\``));
    const texts = row?.match(/LICENSE-[A-Za-z0-9._-]+\.txt/g) ?? [];
    if (!row) bad.push(`${model}: no CREDITS.md row`);
    else if (texts.length === 0) bad.push(`${model}: its row names no licence text`);
    for (const name of texts) {
      const path = join(folder, name);
      const why = existsSync(path) ? refusal(readFileSync(path, "utf8")) : "is missing";
      if (why) bad.push(`${model}: ${name} ${why}`);
    }
  }
  if (bad.length) fail(bad.join("\nSTOP: "));
  console.log(`OK  ${models.length} model file(s), each with a CREDITS.md row and a CC0 licence text`);
}

function importPack(pack, name, folder) {
  if (!/^[A-Za-z0-9._-]+$/.test(name)) fail(`licence name "${name}" must be letters, digits, dot, dash or underscore only`);
  const root = resolve(pack);
  if (!existsSync(root)) fail(`pack folder not found: ${root}`);
  const file = readdirSync(root).find((f) => /^licen[cs]e(\.(txt|md))?$/i.test(f));
  if (!file) fail(`no licence text in ${root}. Save the licence from the download page, then run again.`);
  const why = refusal(readFileSync(join(root, file), "utf8"));
  if (why) fail(`${file} ${why}. Not importing.`);
  const out = join(folder, `LICENSE-${name}.txt`);
  copyFileSync(join(root, file), out);
  console.log(`OK  CC0 confirmed in ${file}, copied to ${out}`);
}

const [first, second, third] = process.argv.slice(2);
if (first === "--check") check(resolve(second ?? MODELS));
else if (first && second) importPack(first, second, resolve(third ?? MODELS));
else fail(USAGE);
