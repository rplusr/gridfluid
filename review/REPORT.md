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

### 1. Geometry

| # | Type | Glyph | Weight | Measured | Expected | Why | Fix |
|---|---|---|---|---|---|---|---|
| 2 | OPTICAL | e G | all, Sans; worst in Bold | corner radius at the bar: e 46, G 34. Inside, that leaves 15 and 3 in Regular, nothing in Bold | e 66 to 72, G 66 | The bar meets the bowl with a hard inside corner on two otherwise round letters | g.e: L r-72 264 H r 330. g.G: H c+O 268 V c+O-66 334 |
| 8 | ERROR | @ | all, Sans | the hook starts 118 above the eye's middle, so a round stub sticks out of the bowl | hidden inside the eye | A lump on a big round sign | rules.js g['@']: start the hook at mid, not mid + .72 tall |
| 9 | OPTICAL | ß ẞ | Bold Sans | slit between stem and foot: ß 38, ẞ 25 (Regular 68, 56) | at least 80 | A straight foot almost touches the stem and reads as a mistake | ß end V x 0 L x-14 0. ẞ end L 286 0 |
| 15 | ERROR | eth, arrows | all; 13 glyphs Sans Regular, 4 Mono Bold | self-intersection and repeated points at the tips | none | Tiny flaw, can upset cutters and validators | Drop repeated points after rounding; end the eth stem on the bowl's own extreme |
| 16 | ERROR | Œ | all, Sans | 20.9 degree break at 326,726 in Regular, 14.9 in Bold | 0 | The stem's round cap makes a small bump on top and bottom | rules.js Œ: stem from 680 to 20 |
| 17 | OPTICAL | 6 9 | all, Sans; also Mono 6 9 | breaks of 10 to 24 degrees and pieces under 3 long inside the bowl | none | The tail's hidden cap grazes the counter. Seen only at poster size or by a cutter | Stop the tail 7% short of the bowl. Mono needs the same change |
| 18 | OPTICAL | 3 B K k ß | all, Sans | breaks of 4.8 to 17 degrees at the waist or crotch, 3 to 18 long | clean corner | Leftover cap at a join. Not visible at reading sizes | Pull each hidden end back by 10 |
| 23 | OPTICAL | § | all | side joins make two notches | smooth outside edge, or accept | The stroke ends no longer poke out, but the crossings still nick the outline. Normal for a two-part § | Leave, or draw the outer sides as one line |
| 31 | CHOICE | round ends | all but Thin | caps are 6% flatter than round in Regular, 9% in Bold | a true half circle | Horizontals are thinned on purpose, so ends follow. Consistent everywhere | Confirm |

### 2. Optics

| # | Type | Glyph | Weight | Measured | Expected | Why | Fix |
|---|---|---|---|---|---|---|---|
| 1 | OPTICAL | e | all, Sans | tail reaches 89% of the letter's width, 60 short of the bowl above (Bold 90%, 58) | about 95%, 30 short | The most common letter ends abruptly and looks as if it tips back | rules.js g.e: end with C c+76 0 c+158 26 c+214 86. You approved this shape |
| 7 | OPTICAL | % | Bold Sans | holes 67 wide in rings 273 wide; Regular 108 | about 95 | The holes fill in at text size | Ring radius 85 to 98, ROOMY['%'] .85 to .7 |
| 10 | OPTICAL | W | all, Sans | 1034 wide: 1.39 of O and 1.42 of M | about 965, 1.30 of O | W spreads in WANNEROO and West | Half-width 486 to 452 |
| 13 | OPTICAL | a | Bold Sans | ink share 60% of its box, median of the lowercase 44%, n 47% | under 57% | a is the darkest letter in Bold and speckles text | ROOMY a: .84, which thins its pen from 107.6 to 102 |
| 22 | OPTICAL | ä ï dots | Bold Sans | 124 wide; i dot 150, full stop 160 | 136 to 150 | Dots of three sizes in one weight. Room is tight on i, so it stays smaller there | Pen cap for marks 84 to 96 on a o u e |
| 29 | CHOICE | M | all, Sans | middle stops at 190 of 700 | 0 or this | Softens M, but differs from W | Confirm |
| 30 | CHOICE | D P R B U against O C | all | handle ratio .58 to .60 against .56 | one model per family | Straight-sided letters are a touch squarer. It looks right to me | Confirm |
| 32 | CHOICE | a d u | all | round stem end shows beside a bowl 10 lower | this, or a flush foot | The peg you noticed. Smaller than before, inherent to round ends | Confirm |

### 3. Spacing

| # | Type | Glyph | Weight | Measured | Expected | Why | Fix |
|---|---|---|---|---|---|---|---|
| 3 | OPTICAL | Mono C E F L P c k r J 3 | all, Mono | white left/right in Regular: C 63/175, c 82/172, F 73/179, L 73/185, J 216/106, 3 196/100 | within about 50 of each other | Letters lean to one side of the cell, so words look gappy. This is what you called all over the place | Balance each letter in its cell, widen the slabs on i l j f t r. Drafted in unfinished-mono-spacing-1.7.patch |
| 4 | OPTICAL | Mono m w | all, Mono | white m 24/31, w 86/86 against n 74/89 | m at least 32 a side | mm and wm make dark clots | Half-width m 245 to 238, w 240 to 232, W 242 to 234 |
| 20 | OPTICAL | O C G Q o l | all, Sans | kerning repairs the spacing: Regular OO +24, HO +12, oo +16, no +10, ll -29. 1674 of 3844 letter pairs carry a value, 669 of them 15 or less | round and stem pairs need none | Apps with kerning off show the true, tighter rounds. Kerning tables should fix exceptions only | O C G Q round sides +11, o and its family +7, l -14, then rebuild kerning. Not yet proofed |

### 4. Kerning

| # | Type | Glyph | Weight | Measured | Expected | Why | Fix |
|---|---|---|---|---|---|---|---|
| 5 | ERROR | accented i and Ï with T V W Y F f i í | Regular, Medium, Bold Sans | touching pairs: 73 Regular, 138 Medium, 109 Bold. ïï, îî, Tï all at 0 | at least 30 apart | Marks merge into the next letter: naïïve, maïs beside T, Turkish | Narrower marks on i and j, 16 minimum room each side, and a per-pair guard for accented letters |
| 11 | OPTICAL | TT FT ET EY FY ZT | all, Sans | TT +85, FT +85, ET +79, FY +78 looser than HH and OO after kerning | about 70 or under; that is as far as it can close before the bars crowd | Facing bars leave holes in capitals | Let facing bars come to 72 apart, TRIM -14 for F E Z |
| 12 | OPTICAL | 41 47 71 74 14 17 | all, Sans | 47 +88, 41 +82, 77 +72, 71 +66, 74 +59, none of them kerned | clearly closer; judged by eye in the proof | Years and times look uneven | kern 41 -34, 47 -46, 71 -26, 74 -20, 14 -12, 17 -8, 77 -20, 11 -12. Tabular figures stay unkerned |
| 19 | ERROR | ď ľ ť Ľ đ and accented j | all, Sans | no kerning: Tď 0 against Td -68; Tĵ 0 against Tj -31 | the same as the base letter | Czech, Slovak and Croatian words space unevenly | Add them to their base letter's second-side class |
| 28 | ERROR | Mono Đ Ð with © ® m | Regular, Bold | 2.2 in Regular; touching © and ® in Bold | at least 28 | The bar runs to the cell edge | Start the Mono bar 30 further right |

### 5. Ligatures, accents and features

| # | Type | Glyph | Weight | Measured | Expected | Why | Fix |
|---|---|---|---|---|---|---|---|
| 6 | ERROR | ĥ ȟ ǩ | Bold Sans | gap to the letter ĥ 14, ȟ 14, ǩ 0. Regular 45, 32, 31 | at least 40 | The mark sits between stem and arch, reads as clutter and touches in Bold | font.js accents(): lift by 240 over h and k as already done for l |
| 21 | OPTICAL | Č Š Ć Ó Å | Regular, Sans | gap to capital 22 to 25; lowercase 32 to 37 | about 38 | Cap marks look stuck on | RAISE 190 to 206, and usWinAscent 1230 to 1250 with it |
| 24 | OPTICAL | ţ | Bold | cedilla leaves the foot in a clump of points and a step | clean join | Rare letter, looks lumpy | Start the cedilla at x 340, under the foot |
| 27 | OPTICAL | combining marks | all | no mark, mkmk or GDEF table | present | Letters outside the ready-made set get floating accents | Add anchors and GDEF, or accept and say so |

### 6. Hinting

| # | Type | Glyph | Weight | Measured | Expected | Why | Fix |
|---|---|---|---|---|---|---|---|
| 25 | ERROR | v w | Thin Sans, 11 px | hinted height v 6.16, w 6.27; every other letter 7.00 | the same | v and w look shorter in small Thin text | Ship Thin unhinted |
| 26 | OPTICAL | all lowercase | all, 11 px | x-height snaps to 7 px; true size 6.14 | 6 | Letters jump at 11 px | ttfautohint increase_x_height=0 |

### 7. Production

| # | Type | Glyph | Weight | Measured | Expected | Why | Fix |
|---|---|---|---|---|---|---|---|
| 14 | ERROR | every glyph | all, both cuts | outer contours run counter-clockwise: H area +479398 | clockwise, negative | Against the TrueType rule. Fake bold and some converters can thin or break the letters. You will not see it in normal use | build_fonts.py tt(): reverse_direction=True |
| 33 | CHOICE | whole family | all | 426 of 581 Sans glyphs have different points between weights | matching points | No variable font is possible yet. In-between weights are drawn cleanly by the code instead | Confirm static only |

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
