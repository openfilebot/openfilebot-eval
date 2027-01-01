# OpenFileBot music | Local baseline

Strict score = 100 × passed tasks / 7, rounded to one decimal. Only complete cards get a score. Each task has equal weight.

Suite `a6138bf0aa966c88` · runner `3bd745f68590` · llama.cpp · 16384 context · development only.

One shared family, no independent holdouts. These are observed results, not a statistical ranking or a measure of musical taste.

## Complete models

Each dot marks the number of strict passes, from zero to seven.

```text
Model              0   1   2   3   4   5   6   7   Score
iteracoder         ·   ·   ·   ·   ●   ·   ·   ·    57.1
blackboxtoolcall   ·   ·   ·   ●   ·   ·   ·   ·    42.9
verotoolcall       ·   ●   ·   ·   ·   ·   ·   ·    14.3
```

## Task evidence

P = pass, F = fail, ? = no scored verdict. Partial cards, including continuations, are shown for coverage only.

| Model | Weight ID | Runner | routing | acquire | save | browse | curate | unavailable | workflow | Passed / observed | Score |
|---|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|---:|---:|
| iteracoder | c9e950081291 | 3bd745f68590 | P | P | F | P | F | P | F | 4/7 | 57.1 |
| blackboxtoolcall | 73520c7037d5 | 3bd745f68590 | F | P | F | P | F | P | F | 3/7 | 42.9 |
| verotoolcall | afe928ca2881 | 3bd745f68590 | F | P | F | F | F | F | F | 1/7 | 14.3 |
| minicpm5 | 7a8d05af1f65 | eec26ed0e7e7 | F | P | ? | P | F | F | ? | 2/5 | Unscored |
| unimerge | e9020ce7714f | eec26ed0e7e7 | ? | F | ? | ? | F | ? | ? | 0/2 | Unscored |
| bugiovision | b4948e7615b9 | eec26ed0e7e7 | F | P | ? | P | F | P | F | 3/6 | Unscored |
| sagui | 5d95a5c324ea | 3bd745f68590 | F | P | F | P | ? | F | ? | 2/5 | Unscored |
| nanbeige | 340f46f31c1e | eec26ed0e7e7 | F | F | ? | F | F | F | F | 0/6 | Unscored |

Load errors, not scored: majorana1, glimmer, marlin9b, dory.
