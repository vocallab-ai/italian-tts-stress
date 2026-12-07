# Italian lexical stress in neural TTS: a misplacement pattern, and two fixes

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24919218.svg)](https://doi.org/10.5281/zenodo.24919218)
[![License: CC BY 4.0](https://img.shields.io/badge/License-CC%20BY%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/)

An 808-form Italian stress lexicon, the rule set that goes with it, and the
measurements that motivated them.

Italian writes stress only when it falls on the final vowel (`città`, `perché`).
Everywhere else the reader is expected to know, and a text-to-speech system has to
infer it. The default inference — stress the penultimate syllable — is right for
most Italian words and wrong for two large, specific classes:

- **sdrucciole**, stressed on the third-from-last syllable: `tèndine`, `fèmore`,
  `cardiòlogo`, `diàgnosi`, `mùscolo`
- **learned Greek-derived `-ìa` words**, stressed on the final `i`:
  `artroscopìa`, `fisioterapìa`, `cardiologìa`

Both are dense in medical, technical and academic copy, which is exactly where
synthesised Italian gets used for narration. A system that defaults to penultimate
stress says *artro-SCO-pia* for `artroscopia` — audibly wrong to any Italian
speaker, and wrong in a way that undermines an otherwise good voice.

Also on the Hugging Face Hub, with the tables browsable and loadable:
[`vocallab/italian-tts-stress`](https://huggingface.co/datasets/vocallab/italian-tts-stress),
and archived on Zenodo with a citable DOI:
[10.5281/zenodo.24919218](https://doi.org/10.5281/zenodo.24919218).

## What was measured

One commercial neural TTS API, Italian (`it-IT`), on 2026-11-23. Three voices: two
stock Italian voices and one custom cloned voice. The provider is not named here —
the finding is about the task, not a vendor scorecard, and the same default is
likely shared by any system that infers Italian stress from orthography alone.

**Stress was measured from vowel durations in the API's own phone timings, not by
ear.** That distinction matters, and so does a trap worth recording: the aligner's
*own* stress marks in the response do not describe the audio. One response reported
`omˈero` while the audio stressed the first `o`. Those marks come from a lexicon on
the alignment side, so they cannot be used as evidence of what was spoken. Phone
*durations* can.

| Condition | Result |
|---|---|
| Plain orthography (`artroscopia`) | stress misplaced in ~21 of 36 runs, across all three voices |
| A "stable" delivery setting | no change in error rate |
| Written grave accent (`artroscopìa`, `tèndine`, `collàgene`) | correct in 18/18 runs per word |
| Pronunciation-dictionary entry | correct in 8/8 runs |
| Inline IPA | no effect — stress marks were dropped |

Two findings follow.

**It is not a voice-specific or clone-specific defect.** The same error appeared on
stock voices and on a cloned voice at similar rates, which places it in the text-to-
phoneme stage rather than in anything learned from a speaker sample.

**Orthography is a sufficient fix.** Writing the accent that Italian normally omits
moved every tested word to correct stress. This is useful precisely because it needs
no vendor feature: it is a text transformation that works on any system reading
Italian orthography.

A third, narrower note for anyone using a pronunciation-dictionary API: stress has
to be supplied as its own token immediately before the vowel — `["p","ˈ","i","a"]`.
Attaching it to the vowel as `"ˈi"` was rejected outright.

## The dataset

| File | Contents |
|---|---|
| `data/stress-lexicon.csv` | 808 forms: unaccented key, accented form, index of the stressed vowel, the accented character |
| `data/ia-rules.json` | 48 `-ìa` suffixes, 18 exceptions, the 6-character floor |
| `data/excluded-homographs.csv` | 10 pairs where stress carries meaning |
| `data/excluded-dual-stress.csv` | words with two accepted stresses |
| `data/measurements.csv` | the run counts behind the table above, with the approximate and unrecorded figures marked as such |
| `src/lexicon-source.txt` | the authored source, in brace notation |

Every accented form is written as a dictionary headword prints it (Treccani, DOP).

### Precision over coverage, deliberately

A missing word leaves pronunciation as it was. A wrong entry breaks a word that was
already correct. The asymmetry is the whole design, so three categories are
**excluded on purpose** rather than guessed at:

**Homographs where stress carries meaning.** No context-free lexicon can resolve
these, and getting one wrong inverts the sentence:

| Written | One reading | The other |
|---|---|---|
| `ancora` | `àncora` — anchor | `ancóra` — still, again |
| `principi` | `prìncipi` — princes | `princìpi` — principles |
| `subito` | `sùbito` — immediately | `subìto` — undergone |
| `capitano` | `càpitano` — they happen | `capitàno` — captain |
| `retina` | `rètina` — small net | `retìna` — retina |

**Words with two accepted stresses** — `catètere`/`catetère`, `sinapsi`, `emostasi`,
`clitoride`, `edema`. Both are correct; imposing one is an error, not a fix.

**Suffix families that look regular and are not.** `-uria` would catch `fùria` and
`penùria`; `-odia` would catch `custòdia`. Those endings are absent from the rule and
their genuine members are listed word-by-word instead. The same reasoning keeps
`accadèmia` and `Boèmia` out of the `-emìa` rule, which is why that rule is written as
a set of preceding letters rather than as `-emia`.

One homograph is kept, with a guard: `tendine` is `tèndine` (tendon) by default,
suppressed when preceded by a feminine plural determiner (`le tendìne`, small
curtains). That is the only context rule in the set.

### A methodological note that cost time to learn

The original report of this bug claimed the system said "BIcipite". It does not
follow that `bicipite` is stressed on the first syllable — Treccani gives
**bicìpite**, and the reporter's capitalisation was itself non-standard. Check a
dictionary before adding an entry; a bug report describes a symptom, not the target.

## Reproducing

```bash
node scripts/build.mjs           # regenerate data/stress-lexicon.csv from src/
node scripts/build.mjs --check   # verify the committed CSV matches its source
```

CI runs the `--check` on every push, and separately verifies that each accented
form deaccents back to its key, that `stress_index` points at the character
`stressed_char` names, and that no key appears twice. A hand-edit to the CSV that
drifts from the source fails the build.

The build asserts what the production loader asserts: exactly one accent per form,
never on the final letter, and no duplicate keys. A form that fails is dropped rather
than repaired, so a typo cannot silently become a pronunciation.

To re-run the audio measurement you need a TTS API that returns per-phone timings.
Synthesise a carrier sentence containing the target word, locate the word in the
timings, and compare the durations of its vowels — the stressed vowel is materially
longer. Do not read the aligner's stress marks.

## Limitations

- **One system, one language, one date.** Vendors update models; this is a snapshot
  from 2026-11-23, not a standing claim about any product.
- **Small samples.** 36 plain runs, 18 accented, 8 dictionary — enough to establish
  that the effect is real and that the fixes work, not enough for an error rate with
  a meaningful confidence interval.
- **Three voices**, two stock and one cloned. Not a survey of a voice catalogue.
- **Vowel duration is a proxy** for perceived stress. It correlates well in Italian
  and it is objective, but it is not a listening test. No human raters were used.
- **The lexicon is not exhaustive** and is not meant to be. It covers medical,
  technical and common academic vocabulary, which is where the error does damage.
- **Not peer reviewed.**

## Citing

> VocalLab AI (2026). *Italian lexical stress in neural TTS: a misplacement
> pattern, and two fixes*. Zenodo. https://doi.org/10.5281/zenodo.24919218

`10.5281/zenodo.24919218` is the concept DOI: it always resolves to the latest
version. Cite it unless you specifically need to pin this deposit, which is
`10.5281/zenodo.24919219`.

Machine-readable metadata is in `CITATION.cff`. Data is CC BY 4.0 — use it,
including commercially, with attribution.

Built while fixing Italian pronunciation in production at
[VocalLab](https://www.vocallab.ai).
