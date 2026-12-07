---
license: cc-by-4.0
language:
  - it
pretty_name: Italian Lexical Stress Lexicon for TTS
size_categories:
  - n<1K
task_categories:
  - text-to-speech
tags:
  - text-to-speech
  - speech-synthesis
  - prosody
  - lexical-stress
  - pronunciation-lexicon
  - grapheme-to-phoneme
  - italian
  - linguistics
configs:
  - config_name: stress_lexicon
    default: true
    data_files: stress-lexicon.csv
  - config_name: measurements
    data_files: measurements.csv
  - config_name: excluded_homographs
    data_files: excluded-homographs.csv
  - config_name: excluded_dual_stress
    data_files: excluded-dual-stress.csv
---

# Italian Lexical Stress Lexicon for TTS

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.24919218.svg)](https://doi.org/10.5281/zenodo.24919218)

808 Italian word forms annotated with the position of the stressed vowel, for
correcting lexical stress in text-to-speech.

Italian writes stress only when it falls on the final vowel (`città`, `perché`).
Everywhere else the reader is expected to know, so a TTS system has to infer it.
The usual inference — stress the penultimate syllable — is right for most Italian
words and wrong for two large classes that are dense in medical, technical and
academic text:

- **sdrucciole**, stressed third-from-last: `tèndine`, `fèmore`, `cardiòlogo`,
  `diàgnosi`, `mùscolo`
- **learned Greek-derived `-ìa` words**, stressed on the final `i`:
  `artroscopìa`, `fisioterapìa`, `cardiologìa`

A system defaulting to penultimate stress says *artro-SCO-pia* for `artroscopia` —
audibly wrong to any Italian speaker.

## Loading

```python
from datasets import load_dataset

lex = load_dataset("vocallab/italian-tts-stress", "stress_lexicon", split="train")
lex[0]
# {'plain': 'acida', 'accented': 'àcida', 'stress_index': 0,
#  'stressed_char': 'à', 'syllable_pattern': 'sdrucciola_or_hiatus'}
```

Use it as a pre-pass: look up a lower-cased token by `plain`, and if it hits,
substitute `accented` before sending the text to the voice. Writing the accent that
Italian normally omits is enough — it needs no vendor-specific pronunciation
feature.

## Configs

| Config | Rows | What it is |
|---|---|---|
| `stress_lexicon` | 808 | `plain` key → `accented` form, index of the stressed vowel, the accented character |
| `measurements` | 7 | run counts behind the findings below |
| `excluded_homographs` | 10 | pairs where stress carries meaning — deliberately *not* in the lexicon |
| `excluded_dual_stress` | 5 | words with two accepted stresses — also excluded |

A companion rule set for the `-ìa` suffixes (48 suffixes, 18 exceptions, a
6-character floor) lives in the
[GitHub repository](https://github.com/vocallab-ai/italian-tts-stress) as
`data/ia-rules.json`, since it is a rule rather than a table.

## What was measured

One commercial neural TTS API, Italian (`it-IT`), on 2026-11-23. Three voices: two
stock and one cloned. The provider is not named — the finding is about the task,
not a vendor scorecard, and the same default is likely shared by any system that
infers Italian stress from orthography alone.

Stress was measured from **vowel durations in per-phone timings, not by ear**. A
trap worth recording: the aligner's own stress marks in the API response do not
describe the audio. One response reported `omˈero` while the audio stressed the
first `o`. Those marks come from a lexicon on the alignment side and cannot be used
as evidence of what was spoken. Durations can.

| Condition | Result |
|---|---|
| Plain orthography (`artroscopia`) | stress misplaced in ~21 of 36 runs, across all three voices |
| A "stable" delivery setting | no change in error rate |
| Written grave accent (`artroscopìa`, `tèndine`, `collàgene`) | correct 18/18 per word |
| Pronunciation-dictionary entry | correct 8/8 |
| Inline IPA | no effect — stress marks dropped |

Two things follow. The error is **not voice-specific or clone-specific** — it
appeared on stock and cloned voices at similar rates, placing it in the
text-to-phoneme stage rather than in anything learned from a speaker sample. And
**orthography is a sufficient fix**, which is what makes this lexicon portable
across systems.

## Precision over coverage, deliberately

A missing word leaves pronunciation as it was. A wrong entry breaks a word that was
already correct. That asymmetry is the design, so three categories are **excluded on
purpose** rather than guessed at.

**Homographs where stress carries meaning** — no context-free lexicon can resolve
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

**Suffix families that look regular and are not** — `-uria` would catch `fùria` and
`penùria`; `-odia` would catch `custòdia`. Those endings are absent from the rule and
their genuine members are listed word-by-word instead.

One homograph is kept with a guard: `tendine` is `tèndine` (tendon) by default,
suppressed after a feminine plural determiner (`le tendìne`, small curtains).

Every accented form is written as a dictionary headword prints it (Treccani, DOP).

## Limitations

- **One system, one language, one date.** Vendors update models; this is a snapshot,
  not a standing claim about any product.
- **Small samples.** 36 plain runs, 18 accented, 8 dictionary — enough to show the
  effect is real and the fixes work, not enough for an error rate with a meaningful
  confidence interval.
- **Three voices**, two stock and one cloned. Not a survey of a catalogue.
- **Vowel duration is a proxy** for perceived stress. It correlates well in Italian
  and is objective, but it is not a listening test. No human raters were used.
- **Not exhaustive.** Coverage is medical, technical and common academic vocabulary,
  where the error does damage.
- **Not peer reviewed.**

## Citation

> VocalLab AI (2026). *Italian lexical stress in neural TTS: a misplacement
> pattern, and two fixes*. Zenodo. https://doi.org/10.5281/zenodo.24919218

`10.5281/zenodo.24919218` is the concept DOI and always resolves to the latest
version. The [Zenodo record](https://doi.org/10.5281/zenodo.24919218) is the
archived snapshot, with the same tables plus the build scripts.

Machine-readable metadata is in `CITATION.cff` in the
[GitHub repository](https://github.com/vocallab-ai/italian-tts-stress).

Built while fixing Italian pronunciation in production at
[VocalLab](https://www.vocallab.ai).
