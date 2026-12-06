/**
 * Regenerates data/stress-lexicon.csv from src/lexicon-source.txt.
 *
 * The CSV is the convenient form; the brace notation in src/ is the authored
 * one. Keeping the generator in the repo is what makes the dataset reproducible
 * rather than a dead artefact — anyone can add a word to the source, re-run
 * this, and see exactly what changed.
 *
 * The validity rules below are the same ones the production loader applies, on
 * purpose: a form that fails is DROPPED, never repaired. Guessing at a typo is
 * how a data entry turns into a mispronunciation, and a missing word merely
 * leaves pronunciation as it was.
 *
 *   node scripts/build.mjs          # write the CSV
 *   node scripts/build.mjs --check  # verify the committed CSV is up to date
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ACCENTED = "àèéìòóù";
const PLAIN = { à: "a", è: "e", é: "e", ì: "i", ò: "o", ó: "o", ù: "u" };

/** "stem{a,b}" -> ["stema", "stemb"]; a bare word -> itself. */
function expand(token) {
    const m = /^([^{}]*)\{([^{}]*)\}$/.exec(token);
    return m ? m[2].split(",").map((end) => m[1] + end) : [token];
}

const source = readFileSync(resolve(ROOT, "src/lexicon-source.txt"), "utf8");
const tokens = source
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#") && !line.trimStart().startsWith("##"))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);

const rows = [];
const seen = new Map();
const dropped = [];

for (const token of tokens) {
    for (const word of expand(token)) {
        const chars = [...word.normalize("NFC")];
        const hits = chars.map((c, i) => (ACCENTED.includes(c) ? i : -1)).filter((i) => i >= 0);
        // Exactly one accent, and never on the final letter — Italian already
        // writes that one (città, perché), so an entry for it would be noise.
        if (hits.length !== 1) {
            dropped.push(`${word}: ${hits.length} accents`);
            continue;
        }
        if (hits[0] === chars.length - 1) {
            dropped.push(`${word}: accent on the final letter`);
            continue;
        }
        const at = hits[0];
        const plain = chars.map((c) => PLAIN[c] ?? c).join("");
        if (seen.has(plain)) {
            // A duplicate key with a DIFFERENT accent is a contradiction in the
            // source and has to be looked at; an identical repeat is harmless.
            if (seen.get(plain) !== word) dropped.push(`${word}: conflicts with ${seen.get(plain)}`);
            continue;
        }
        seen.set(plain, word);
        rows.push({ plain, accented: word, stress_index: at, stressed_char: chars[at] });
    }
}

rows.sort((a, b) => (a.plain < b.plain ? -1 : a.plain > b.plain ? 1 : 0));

const csv = ["plain,accented,stress_index,stressed_char,syllable_pattern"]
    .concat(rows.map((r) => `${r.plain},${r.accented},${r.stress_index},${r.stressed_char},sdrucciola_or_hiatus`))
    .join("\n") + "\n";

const target = resolve(ROOT, "data/stress-lexicon.csv");

if (process.argv.includes("--check")) {
    const live = readFileSync(target, "utf8");
    if (live !== csv) {
        console.error(`data/stress-lexicon.csv is out of date — run: node scripts/build.mjs`);
        process.exit(1);
    }
    console.log(`up to date: ${rows.length} forms`);
} else {
    writeFileSync(target, csv, "utf8");
    console.log(`wrote ${rows.length} forms to data/stress-lexicon.csv`);
}

if (dropped.length) {
    console.warn(`\n${dropped.length} form(s) dropped as invalid:`);
    for (const d of dropped.slice(0, 20)) console.warn(`  ${d}`);
}
