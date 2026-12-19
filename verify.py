#!/usr/bin/env python3
"""Check Same Pixels integer witnesses and dual bounds. No optimizer or packages."""
import argparse
import csv
import json
import math
import re
import sys
from collections import Counter
from fractions import Fraction
from pathlib import Path


def check(condition, context):
    if not condition:
        raise ValueError(context)


def integer(text, digits=135):
    check(isinstance(text, str) and len(text) <= digits+1
          and re.fullmatch(r"0|-?[1-9][0-9]*", text)
          and len(text.lstrip("-")) <= digits, "noncanonical integer string")
    return int(text)


def unique(pairs):
    obj = dict(pairs)
    check(len(obj) == len(pairs), "duplicate JSON key")
    return obj


def vector(seq, n, context):
    check(type(seq) is list and len(seq) == n, context + " length")
    return seq


def dimension(values, totals):
    check(type(values) is list and 2 <= len(values) <= 40, "axis size")
    axis = [integer(s, 27) for s in values]
    check(axis == sorted(set(axis)), "axis order")
    vector(totals, len(axis), "margin")
    check(all(type(t) is int and 0 < t <= 100000 for t in totals), "bad margin")
    return axis


def canonical(value):
    whole, fraction = divmod(abs(value), 10**9)
    return ("-" if value < 0 else "") + f"{whole}.{fraction:09d}".rstrip("0").rstrip(".")


def verify_csv(path, expected):
    # The app exports a fixed header and two unquoted, canonical decimals per row.
    check(Path(path).stat().st_size <= 8*1024*1024, "CSV size")
    with open(path, encoding="utf-8-sig") as f:
        check(f.readline().rstrip("\n") == "x,y", "expected x,y header")
        for index, line in enumerate(f, 2):
            key = line.rstrip("\n")
            check(expected[key] > 0, f"unexpected CSV pair on line {index}")
            expected[key] -= 1
    check(not any(expected.values()), "missing CSV pairs")


def verify_source(args, x, y, rows, cols, mask):
    """Bind the problem to independent observations, without assuming their order."""
    check(Path(args.source).stat().st_size <= 8*1024*1024, "source exceeds 8 MiB")
    first, second = args.columns
    check(min(first, second) >= 1 and first != second, "use two distinct 1-based columns")
    decimal = re.compile(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[Ee][+-]?[0-9]{1,2})?")
    def read(value):
        value = value.strip()
        check(len(value) <= 64 and decimal.fullmatch(value), "bad source number")
        ticks = Fraction(value) * 10**9
        check(ticks.denominator == 1, "unsupported source precision")
        return ticks.numerator

    values = Counter()
    width = None
    number = 0
    with open(args.source, encoding="utf-8-sig", newline="") as f:
        for record in csv.reader(f, delimiter=args.delimiter, strict=True):
            if not record or (len(record) == 1 and not record[0].strip()):
                continue
            if width is None:
                width = len(record)
                check(max(first, second) <= width <= 64, "source column count")
                if args.header:
                    continue
            check(len(record) == width, "ragged source")
            number += 1
            check(number <= 100000, "source too large")
            values[read(record[first-1]), read(record[second-1])] += 1
    occupied = {(a,b) for i,a in enumerate(x) for j,b in enumerate(y) if mask[i][j]}
    check(set(values) == occupied, "source contains different occupied pairs")
    check([sum(values[a,b] for b in y) for a in x] == rows, "source X totals differ")
    check([sum(values[a,b] for a in x) for b in y] == cols, "source Y totals differ")
    return sum(a*b*k for (a,b),k in values.items())


def verify(proof, args):
    check(proof["format"] == "same-pixels/v1" and proof["scale"] == 9, "format or scale")
    p = proof["problem"]
    rows, cols = p["rows"], p["cols"]
    x, y = dimension(p["x"], rows), dimension(p["y"], cols)
    n = sum(rows)
    check(n == sum(cols) and n <= 100000, "total observations")
    mask = vector(p["mask"], len(x), "mask")
    for row in mask:
        check(all(type(b) is bool for b in vector(row, len(y), "mask row")), "bad mask cell")

    sx, sy = sum(a*k for a, k in zip(x, rows)), sum(b*k for b, k in zip(y, cols))
    # Center directly. These sums equal n times the corresponding scaled variances.
    dx = [n*a - sx for a in x]
    dy = [n*b - sy for b in y]
    left = sum(d*d*k for d, k in zip(dx, rows))
    right = sum(d*d*k for d, k in zip(dy, cols))
    radicand = left * right // (n*n)
    results = []
    for name, sign in [("min", 1), ("max", -1)]:
        w = proof[name]
        u = [integer(s, 80) for s in vector(w["u"], len(x), "row potentials")]
        v = [integer(s, 80) for s in vector(w["v"], len(y), "column potentials")]
        counts = vector(w["counts"], len(x), "table")
        product = centered = baseline = 0
        pairs = Counter()
        for i, a in enumerate(x):
            for j, k in enumerate(vector(counts[i], len(y), "table row")):
                where = f"{name} cell ({i+1},{j+1})"
                check(type(k) is int and 0 <= k <= n, where + " invalid count")
                check((k > 0) == mask[i][j], where + " occupancy mismatch")
                if not k:
                    continue
                pairs[canonical(a)+","+canonical(y[j])] = k
                signed = sign*a*y[j]
                baseline += signed
                product += a*y[j]*k
                centered += dx[i]*dy[j]*k
                check(u[i]+v[j] <= signed, where + " dual inequality violated")
                check(k == 1 or u[i]+v[j] == signed, where + " non-tight residual flow")
            check(sum(counts[i]) == rows[i], f"{name} row {i+1} total")
        check(list(map(sum, zip(*counts))) == cols, name+" column totals")

        # Any feasible allocation costs at least this much. Equality proves optimality.
        bound = baseline + sum(u[i]*(rows[i]-sum(mask[i])) for i in range(len(x)))
        bound += sum(v[j]*(cols[j]-sum(row[j] for row in mask)) for j in range(len(y)))
        check(bound == sign*product, name+" primal/dual gap")
        check(integer(w["cost"]) == product, name+" product")
        check(integer(w["numerator"]) * n == centered, name+" numerator")
        check(integer(w["radicand"]) == radicand, name+" radicand")
        r = centered / math.sqrt(left * right)
        check(type(w["r"]) in (float, int) and math.isfinite(w["r"])
              and math.isclose(w["r"], r, rel_tol=1e-14), name+" display value")
        if getattr(args, name+"_csv"):
            verify_csv(getattr(args, name+"_csv"), pairs)
        results.append(f"{name}={r:+.12g}")
    if args.source:
        product = verify_source(args, x, y, rows, cols, mask)
        r = (n*product-sx*sy)/math.sqrt(radicand)
        results.append(f"source={r:+.12g}")
    return f"PASS  n={n}  occupied={sum(map(sum, mask))}  " + "  ".join(results)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("proof", help="JSON certificate file, or - for stdin")
    parser.add_argument("--min-csv")
    parser.add_argument("--max-csv")
    parser.add_argument("--source", help="original CSV to check against the proof")
    parser.add_argument("--columns", nargs=2, type=int, default=[1,2], metavar=("X","Y"))
    parser.add_argument("--header", action="store_true", help="skip the first record in --source")
    parser.add_argument("--delimiter", choices=[",", ";", "tab"], default=",")
    args = parser.parse_args()
    if args.delimiter == "tab":
        args.delimiter = "\t"
    limit = 1024*1024
    try:
        if args.proof == "-":
            raw = sys.stdin.buffer.read(limit+1)
        else:
            with open(args.proof, "rb") as f:
                raw = f.read(limit+1)
        check(len(raw) <= limit, "proof exceeds 1 MiB")
        proof = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique)
        print(verify(proof, args))
    except (OSError, ValueError, KeyError, TypeError, RecursionError, ArithmeticError, csv.Error) as exc:
        print(f"FAIL  {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
