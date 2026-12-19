# Same Pixels

**An opaque scatterplot can hide a correlation of either +0.800 or −0.800. Which conclusions survive every possible pairing?**

Code Olympics Winter Championship 2026 · **Precision** · English / 中文

Two listeners rate 125 audio clips. Each listener uses each score from 1 through 5 exactly 25 times. Both datasets below put a dot at precisely the same 25 coordinates. Only the number of observations behind each dot changes.

![Two identical plots reveal clusters with opposite correlations.](docs/reveal.svg)

Same Pixels finds the lowest and highest possible Pearson correlations under that information loss. It produces the two actual datasets and an independently checkable proof. It runs locally without accounts, models, uploads or dependencies.

## Run it

Open **[index.html](index.html)** from a checkout in a modern desktop browser. Keep the adjacent scripts and stylesheet together. To serve a local copy, run `python -m http.server 8080 --bind 127.0.0.1` in this folder and visit [localhost](http://127.0.0.1:8080/).

**Single-file build** — run `node build.js`, then open `dist/index.html`. That file works alone, including from disk. Use the language switch or append `?lang=zh` for Chinese.

**Test suite** — run the following from the repository root with Node.js 20+ and Python 3.10+ on PATH. No install step.

```sh
node --test
```

Node runs the JavaScript tests even without Python. The independent Python checks report as skipped in that case.

## A 30-second challenge

1. Select **Reveal overlaps**. Every diagonal stack on the left contains 21 clips. The right side stacks those observations in the opposite direction.
2. Click **Limit the score gap to 2**. The new pattern excludes six coordinates. Now even the lowest possible correlation is +0.280.
3. Click **What if we add just (1, 5)?**. One extra *occupied location* lets the minimum fall to −0.416. The number of observations remains 125. The score distributions stay fixed.
4. Try **Edit dots**. Clear a whole row. The problem becomes infeasible because that score must still appear 25 times. Reset, or try a different pattern.
5. Choose **Import CSV** and try [a small, irregularly spaced example](examples/ratings.csv), or your own two variables. The diamond marks the observed r. View the input counts under **Inspect data** and export a frequency plot for clearer reporting.

| Example | Occupied pairs | Minimum r | Maximum r |
|---|---:|---:|---:|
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

The browser and Node share the same [integer engine](engine.js), [CSV code](data.js) and [raster model](plot.js). [The checker](verify.py) uses independent integer arithmetic and a different formula for centering. [The packager](build.js) only inlines local sources.

OpenAI Codex assisted substantially with ideation, design, algorithm implementation, interface code, tests, verification and documentation. The entrant selected the project and approved the prototype. No AI service is called at runtime. The work uses standard mathematical methods, including minimum-cost flow and linear programming duality. The contribution is the interactive audit with attainable, portable counterexamples and checkable bounds.
