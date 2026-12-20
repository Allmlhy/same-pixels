# Same Pixels

**Four dots. Twenty audio clips. How can the correlation flip from +0.80 to −0.80 without changing a single pixel?**

Code Olympics Winter Championship 2026 · **Precision** · English / 中文

Two listeners each give ten low scores and ten high scores. In the opening experiment they agree on 18 of 20 clips. Press **Flip to −0.80** and they agree on only two. Repeated score pairs stack into one opaque dot, hiding the difference.

Before publishing a scatterplot, check whether the dots and both score distributions determine the direction of the relationship. Same Pixels finds the exact lowest and highest Pearson correlations, exports two datasets that attain them, and provides an independently checkable proof. Use the count plot to show readers what the dots hide. All computations run locally.

## Run it

Open **[index.html](index.html)** from a checkout in a modern desktop browser. Keep the adjacent scripts and stylesheet together. To serve a local copy, run `python -m http.server 8080 --bind 127.0.0.1` in this folder and visit [localhost](http://127.0.0.1:8080/).

**Single-file build** — run `node build.js`, then open `dist/index.html`. That file works alone, including from disk. Use the language switch or append `?lang=zh` for Chinese.

**Test suite** — run the following from the repository root with Node.js 20+ and Python 3.10+ on PATH. No install step.

```sh
node --test
```

Node runs the JavaScript tests even without Python. The independent Python checks report as skipped in that case.

## A 30-second challenge

1. Watch the **left** plot and press **Flip to −0.80**. The four dots stay put. On the right the stacks swap places. Drag to ten matches for zero correlation. [The opening 20 rows](examples/20-clips.csv) reproduce the initial +0.80 setting.
2. Select **Analyze these 20 clips**. The white diamond marks the current slider setting. A and B are the two extremes under the same constraints. **Inspect data** shows the underlying table.
3. Click **Test my CSV** on the experiment or **Import CSV** in the header. Try [the second sample](examples/ratings.csv) or your own two discrete variables. You can export the actual input counts as a PNG.

## A harder case

In the analyzer, choose **All rating pairs** or click **Try the 125-clip example**. Two listeners now use each score from 1 to 5 exactly 25 times. Select **Reveal overlaps** to see how 125 clips fit behind 25 dots.

![Two identical plots reveal clusters with opposite correlations.](docs/reveal.svg)

Click **Limit the score gap to 2**. Even the lowest possible correlation is positive. Select **What if we add just (1, 5)?**. One more occupied coordinate lets the minimum fall below zero. Try **Edit dots** and clear a whole row. The mask is infeasible because that score must still appear 25 times.

| Example | Occupied pairs | Minimum r | Maximum r |
|---|---:|---:|---:|
| 20-clip experiment | 4 | −0.800 | +0.800 |
| All rating pairs | 25 | −0.800 | +0.800 |
| At most 2 apart | 19 | +0.280 | +0.936 |
| One extra dot | 20 | −0.416 | +0.896 |
| Perfect agreement | 5 | +1.000 | +1.000 |

The UI displays rounded values. Endpoint signs and equality come from exact integers. The rail connects the extremes for comparison. Discrete frequencies can leave gaps between attainable values.

## Audit the result

The **A · CSV**, **B · CSV** and **Proof JSON** buttons export two synthetic witnesses and a certificate. Put them beside `verify.py` and run the command below.

```sh
python verify.py proof.json --max-csv maximum.csv --min-csv minimum.csv
```

The independent verifier reads the proof, checks both witnesses, all margins, every dual inequality and both objective gaps. It uses Python's standard library and never calls the JavaScript solver. A nonzero exit means verification failed. To bind the proof to the exact support and margins of an original file, also supply `--source`.

For a completely headless reproduction, use a **new** output folder for each command. The CLI writes the same three files and two PGM images containing the actual 720 × 420 binary dot layers. The two images have identical bytes.

```sh
node audit.js examples/20-clips.csv audit-clips --header 1 2
python verify.py audit-clips/proof.json --source examples/20-clips.csv --header --max-csv audit-clips/maximum.csv --min-csv audit-clips/minimum.csv

node audit.js --demo audit-full
python verify.py audit-full/proof.json --max-csv audit-full/maximum.csv --min-csv audit-full/minimum.csv

node audit.js --band audit-band
node audit.js --corner audit-corner
node audit.js examples/ratings.csv audit-input --header 1 2
python verify.py audit-input/proof.json --source examples/ratings.csv --header --columns 1 2
```

Column numbers start at 1. For headerless data omit `--header`. The JS importer detects commas, tabs or semicolons using the first unquoted separator. In Python use `--delimiter tab` or `--delimiter ";"` for non-comma source files. The Python source check expects standard CSV quoting. Exported witnesses always use the canonical `x,y` header and comma separator.

## Why the extrema are provable

Fixed marginal frequencies determine both means and variances. Rearranging the pairs changes only the cross-product sum. Each occupied cell first receives one mandatory observation. The remaining counts solve an integer transportation problem on the visible pairs. Negating costs turns the maximization into a second minimization.

The solver provides row and column prices. Every allowed edge must satisfy a price inequality, and every edge carrying extra observations must be tight. These facts let a reader check optimality without repeating the search. [Derivation, proof schema and complexity](docs/math.md) · [中文讲解](docs/zh.md)

## What the comparison means

- **Fixed** — the exact set of occupied coordinates, both one-dimensional frequency tables, and the observation count.
- **Variable** — how many times each occupied pair occurs. Original identities, order and unselected fields are excluded from the witnesses.
- The opaque layer uses linear axes and fixed-size dots. Labels and controls sit outside that layer. Accidental collisions between *different* coordinates at screen resolution do not merge their constraints. This is an exact-support audit, not a search over arbitrary screenshots.
- Reveal and Counts space the ordered levels evenly for legibility. Dense tables use proportional-area bubbles. Inspect data shows all exact coordinates when space is tight or ticks use # indices.
- The exercise measures visual ambiguity. It cannot recover hidden records, test significance, infer causation or establish research misconduct. For ordinal scales, the numeric coding is part of the question.
- All examples are synthetic. Real data stays on your machine. Exported files disclose coordinates and counts, so review them before sharing.

## Limits and tests

Input must be UTF-8, up to 8 MiB, 100,000 observations, 64 columns, one million fields and 4,096 UTF-16 code units per field. Ignore blank lines. Confirm the header and choose two distinct numeric columns. A numeric token accepts a sign, decimal point and optional one- or two-digit exponent. It must fit in 64 characters and be exactly representable in units of 10⁻⁹ with absolute value below 10¹⁸. Missing values, non-finite inputs and over-precision are rejected. Each selected variable needs 2–40 distinct values. Constant variables have undefined r. Continuous data with few repeats may have no flexibility.

The suite enumerates every seven-observation 2 × 3 table with positive margins. A second oracle pairs nine individual observations with fixed histograms on a 3 × 3 grid. For all 512 possible patterns it checks feasibility and, whenever feasible, both endpoint costs. Neither enumeration uses a flow solver.

[The tests](tests/) also cover 200 deterministic transformation trials, 100,000 rows, the 8 MiB and million-field boundaries, sub-nanounit rejection, large offsets, broken quoting, malformed bytes, disconnected graphs, zero endpoints, CSV round trips, deliberate certificate tampering, mismatched sources and distinct coordinates that collide at screen resolution.

## Design and AI disclosure

The browser and Node share the same [integer engine](engine.js), [CSV code](data.js) and [raster model](plot.js). The [slider](experiment.js) pairs 20 individual scores at each of nine positions. [Tests](tests/experiment.test.js) check each setting against the exact solver and compare all 302,400 opaque pixels. [The checker](verify.py) uses independent integer arithmetic and a different formula for centering. [The packager](build.js) only inlines local sources.

OpenAI Codex assisted substantially with ideation, design, algorithm implementation, interface code, tests, verification and documentation. The entrant selected the project and approved the prototype. No AI service is called at runtime. The work uses standard mathematical methods, including minimum-cost flow and linear programming duality. The contribution is the interactive audit with attainable, portable counterexamples and checkable bounds.
