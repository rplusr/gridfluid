# Gridfluid 1.6 review

Every number is in units of 1000 per em, measured from the outlines. All 33 findings are also in `findings.csv`. Nothing outside `review/` was changed.

## Verdict

1. **Not ready to release.** The fixes are small: the design holds up, the details do not yet.
2. Two faults show in ordinary text: the short tail on `e`, and the uneven rhythm of the Mono.
3. Accented text is broken in places. In Regular 73 pairs touch, such as `ïï` and `Tï`, and the marks on ĥ ȟ ǩ collide in Bold.
4. The Sans letters, stroke weight and curves are sound. No stroke is thinner than 98.6% of its pen.
5. Every outline runs the wrong way round for TrueType. You cannot see it, but it must be fixed before release.

## The ten fixes that show most

| | Fix | Before | After | Image |
|---|---|---|---|---|
| 1 | `e`: longer tail, rounder corner (**shape approved**) | tail reaches 89% | 95% | `top-01-e-tail-and-corner.png` |
| 2 | Mono: balance letters in their cells | C 63/175 | 91/147 | `top-02-mono-rhythm.png` |
| 3 | Accented `i`: stop marks touching | 73 touching pairs | 0 | `top-03-accented-i.png` |
| 4 | ĥ ȟ ǩ: lift the mark over the stem | Bold gaps 14, 14, 0 | 40 or more | `top-04-marks-on-h-k.png` |
| 5 | `%`: open the rings in Bold | holes 67 | 100 | `top-05-percent.png` |
| 6 | `@`: remove the stub | sticks out | hidden | `top-06-at-sign.png` |
| 7 | `ß ẞ`: clear the foot | Bold gaps 38, 25 | 80, 106 | `top-07-eszett.png` |
| 8 | `W`: narrower | 1.39 of O | 1.30 | `top-08-W-width.png` |
| 9 | Facing bars and figures: close the holes | TT +85, 47 +88 | TT +70, 47 +42 | `top-09-bars-and-figures.png` |
| 10 | Bold `a`: lighter | ink 60% | 58% | `top-10-bold-a.png` |

The "after" letters come from test fonts built in Regular and Bold from `proposed-fixes.patch`. I revised three fixes after looking at them: the dots on Bold `ï` merged, `@` kept a shoulder, and loosening `AV` made AVATAR worse, so I dropped it.

## Your list, checked first

| Item | State | Evidence |
|---|---|---|
| r beak | Fixed | arm ends level and starts inside the stem |
| tt, ff too close | Fixed | stems 325 and 300 apart; the gap between two n is 228 |
| fl hairpin | Fixed | the ligature is gone; f and l sit 101 apart |
| c white on the right | Fixed in Sans, still there in Mono | Sans 95 against 99 for o. Mono 172 against 82 on the left |
| e, G hard corner | Partly | finding 2 |
| S, s tighten at the ends | Fixed in Sans, partly in Mono | tightest bend is 1.5 times the median in Sans, 2.2 in Mono s. No jumps |
| m dark join | Fixed in Sans, still there in Mono | Sans ink 44%, the lowercase median. Mono: finding 4 |
| a d u peg | Partly | finding 32, a consequence of round ends |
| Caps too tight | Fixed | HH gap is .49 of the H counter; nn is .46 of its own |
| Holes after L, around T | Partly | LT, LY fixed; TT, FT, ET not: finding 11 |
| ß square waist | Fixed | round end. The foot is a separate fault: finding 9 |
| § ends poke out | Partly | ends hidden, two notches remain: finding 23 |
| Dot on ĵ ǰ | Fixed | |
| Acute through ĺ | Fixed | |
| Stacked accents collide | Fixed | nearest marks 56 apart in Regular, 36 in Bold |
| D P R B U squarer than O C | Partly | .58 to .60 against .56: finding 30 |
| 3, 8 flatter than 6, 9 | Fixed | .55 to .58 against .55 to .56 |

## Setup

- **Source and truth:** pen strokes in `plotter/rules.js` (Sans), `mono.js` (Mono) and `font.js` (shared). `outlines.mjs` adds weight, `build_fonts.py` builds. There are no masters: one skeleton makes every weight. I reviewed the last commit, `4248f44`.
- **Stale builds:** none in that commit. All ten TTFs match a clean rebuild point for point, and each WOFF2 matches its TTF.
- **Warning:** your working folder is mixed. It holds unfinished 1.7 Mono edits with only Regular and Bold rebuilt; Thin, Light and Medium are still 1.6.

| | Thin | Light | Regular | Medium | Bold |
|---|---|---|---|---|---|
| Vertical stroke | 22 | 42 | 62 | 82 | 110 |
| Horizontal stroke | 21.5 | 40.3 | 58.3 | 76.1 | 100.1 |
| End radius, across / up | 11 / 10.8 | 21 / 20.1 | 31 / 29.1 | 41 / 38 | 55 / 50 |
| Dot on i, Sans / Mono | 62 / 88 | 82 / 108 | 102 / 128 | 122 / 148 | 150 / 176 |
| Cap height | 760 | 759 | 758 | 757 | 755 |
| x-height | 560 | 559 | 558 | 557 | 555 |
| Ascender, Sans / Mono | 816 / 800 | 815 / 799 | 814 / 798 | 813 / 797 | 811 / 795 |
| Descender | -242 | -241 | -240 | -239 | -237 |

Units per em 2000. Overshoot 10 in every weight. Line height 1020 / -260.

## Findings by section
{{FINDINGS}}
### Proofs

Section 8 is proofs only. Grids with nodes and handles are `8-grid-*`, combs `1-combs-*`, both for all ten fonts. Words, paragraphs and the blurred paragraph are `8-words`, `8-paragraphs` and `8-blur`. The blur shows even colour in the Sans and gaps after r, f and t in the Mono.

## Method for spacing

White is the average gap across the shared letter height, sampled every 10. Open shapes count to 120 past each letter's furthest edge. References in Regular: HH 230, HO 246, OO 262, nn 183, no 192, oo 197. Before kerning, capital pairs spread by 20 and lowercase by 22 (standard deviation). The loosest capitals are FT +85 and ET +78; the loosest lowercase are ft +103 and ff +101, which the ligatures cover.

## Proposed sidebearings, Sans

| Glyphs | Side | Regular now | Proposed | Bold now | Proposed |
|---|---|---|---|---|---|
| H I M N, stems of B D E F K L P R | straight | 115 | 115 | 102 | 102 |
| O Q, left of C G | round | 76 | 87 | 62 | 71 |
| n h m | left / right | 89 / 77 | keep | 76 / 62 | keep |
| o, round sides of b c d e g p q | round | 54 | 61 | 38 | 45 |
| l | both | 99 | 85 | 86 | 72 |
| i | both | 81 | keep | 68 | keep |
| v w x y | both | 34 | keep | 34 | keep |
| ï | both | overhangs | 16 to the mark | overhangs | 16 to the mark |

The O, o and l changes fix a pattern, not one word, and must be followed by new kerning. They are calculated, **not yet proofed**. Everything else is in `data/sidebearings-proposed.csv`, which lists the test fonts as built.

**Capitals:** keep `cpsp` at 20 a side, 40 in total.

## Kerning classes

Classes with every value are in `data/kern-classes-Regular.txt` and `kern-classes-Bold.txt`: 62 and 71 first-side classes in the test fonts. No contradictions between a base letter and its accents, other than the missing letters in finding 19. The values that change from 1.6:

| Pairs | Change |
|---|---|
| T F E Z L before T Y V W Z | may close to 72 apart |
| 41, 47, 71, 74 | -34, -46, -26, -20 |
| 14, 17, 77, 11 | -12, -8, -20, -12 |
| ď ľ ť Ľ đ ħ ŧ, accented j | join their base letter, second side |
| accented letters too near a neighbour | opened one pair at a time |

## Hinting

All fonts use ttfautohint with gasp, prep, fpgm and cvt. Baselines and cap heights land on the same pixel in every size I tried.

| Weight | Recommendation |
|---|---|
| Thin | Unhinted: v and w miss the pixel the others hit, and strokes are under one pixel anyway |
| Light, Regular, Medium, Bold | ttfautohint, range 8 to 60, limit 200, as now, with `increase_x_height=0` |

This is **not a Windows test**. On Windows check 9 to 16 px in Word, Edge and Notepad: the bar of e, the holes of a and %, and whether Bold fills in.

## Good, and must not be touched

- Stroke weight, including in-between weights at pens 32, 52, 72 and 96: thinnest point 98.7%.
- The curve model of O C G Q o b d p q, and the shared arch of n h m u.
- The new r, the tt ff ft ligatures, and leaving fi and fl as separate letters.
- AV, AY, LT, LY. They measure tight, but look right.
- Crossbars: E H B S 3 8 sit at 51%, e at 52.5%.
- Every substitution I could type produced the right glyph in HarfBuzz, and `14:10` lifts its colon.
- Names, style links, weight classes and vertical metrics agree. FontBakery: 0 fails on all ten fonts. Its warnings are missing GDEF and overlapping segments, both real and small, and notes about caron letters.

## What I could not verify

- Windows, Mac, Figma or Adobe apps, print, and a real plotter or cutter.
- The old-style and tabular figure combinations beyond the default set.
- Collisions in Thin and Light Sans, and Thin, Light and Medium Mono. I scanned Regular, Medium and Bold Sans, and Regular and Bold Mono.
- Every accented letter and symbol by eye. I looked at the main letters and the suspects.
- The fixes in Thin, Light and Medium. The test fonts cover Regular and Bold only.
- Findings 15, 17 (Mono), 18, 20, 22, 24, 25, 26, 27 and 28 have no tested fix yet.

`Th`, `Ti` and `Tl` measure +156 to +162 even after kerning. The bar of T hangs over a tall letter, so they cannot close further without touching. I judged them acceptable in words.
