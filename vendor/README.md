# Vendored Blood packages (official, MIT)

Copies of Anomaly `pkg/*` from `anomalyco/blood` **v0.0.23** (the
toolchain Blood Native 0.2.2 pins), test files stripped:
`csv, syntax, fuzzy, md, ansi, html, pdf, zip, tar, image, xml,
color, svg`.

Status: **not yet wired as dependencies** — this sandbox has no Blood
compiler to verify dependency resolution (see `docs/SPIKE_RESULTS.md`
template + `scripts/verify.sh`). The app currently ships equivalent
in-Blood implementations behind small wrapper functions
(`parse_csv`, `lex_colors`, `fuzzy_ok`, md/text rendering).

To enable a package on a machine with Blood 0.0.23 + clang:

```sh
blood pkg add csv syntax fuzzy   # fetches matching 0.0.23 releases
# add to src/package.blood deps, e.g.:
#   Dep { name: "syntax", source: .Blood }
blood check && npm test          # must pass before swapping call sites
```

License: MIT, Copyright Anomaly — see
https://github.com/anomalyco/blood (LICENSE in that repo).
