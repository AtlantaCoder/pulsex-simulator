# Fictional crowd activity: v1.2 → v1.3

Reproduce `node --expose-gc --import tsx engine/crowd-release-comparison.mjs`. Baseline was generated from a separate immutable checkout of `c27b6e0`, not a fabricated baseline. Candidate was generated from the final crowd and Chinese-language theme engine after the recorded-cooldown and concentration optimizations. Both use `pulsex-lab-01`, 181 consecutive snapshots (0–180 simulated seconds) at each requested market size. All values are invented SIM-only data. Source market observation methodology remains in [market-observation.md](market-observation.md); the v1.3 foreground is deliberately enhanced to respond to playability feedback, **not** presented as a measured real-world activity distribution.

| Metric | Baseline v1.2 (120) | Current v1.3 (120) |
|---|---:|---:|
| Same-ID 1-second changed mark | 11.36% | 43.29% |
| New/final 1-second changed mark | 15.77% | 60.42% |
| Mature 1-second changed mark | 7.2% | 27.16% |
| 5m median swaps (all rows) | 2 | 118 |
| 5m median swaps (new/final) | 5 | 283 |
| Default chart true swaps first 60s | 231 | 341 |
| Default chart true swaps next 60s (60–120) | 453 | 340 |
| Default chart distinct NPC IDs in sampled 120s | 9 | 36 |
| Default chart repeating NPC IDs in sampled 120s | 9 | 36 |

The new default chart uses past activity only: minimum of trailing 10-second count scaled to one minute and trailing five-minute count divided to one minute, plus minimum eligible depth and known remaining synthetic listing lifetime. It pins the selected project, never picks a chart based on future returns or redirects an open chart. On this seed the new selection remained active in both halves of the first two minutes, rather than a brief burst. Total two-minute throughput is not systematically higher than the already-active old default; breadth across ordinary projects and distinct persistent NPCs are the main improvements. True quiet projects and periods are retained.

## Performance and limits

| Lanes | Snapshot p95 (warm + cold sample) | Longest in run | After-GC JS heap |
|---:|---:|---:|---:|
| 120 | 22.33ms | 1978.94ms | 23.17MiB |
| 1000 | 63.21ms | 2335.18ms | 22.60MiB |

Benchmarks are Node 24 shared-machine simulations, not physical handset guarantees. The default 120-lane UI is the supported interactive configuration. The 1,000-lane model is a capacity/invariant test; arbitrary cold seeks can take seconds and consume sizable typed-array memory (independent reviewer sampled ~159 MiB ArrayBuffer and ~554 MiB total process RSS under concurrent load). See [full engine benchmark](../../engine/crowd-benchmark-results.json) and independent QA/security reports. JS heap alone excludes typed arrays and native memory.

[Legacy aggregate JSON](v12-crowd-baseline.json) · [Final aggregate JSON](v13-crowd-benchmark.json). No real names, data feeds or monetary trades are present.

## Fictional language-theme check

Fresh default seed has 15 Chinese-language themed projects, all original additive creative labels on unchanged canonical game IDs, original names and ticker symbols. In a separate deterministic scenario check the first lane’s next generation (game ID `px-m6hq1n-0-2`) had a staged fictional demand event spanning ticks 151–202. Across that observed synthetic wave the model executed 273 actual swaps; first-to-last mark growth was approximately +644%, then the later archive quote was roughly 58% below the wave mark. Such a synthetic trajectory is not a forecast or guaranteed price direction. Only actual funded large-holder buys receive the specific wave execution flag; contemporaneous sells remain ordinary real game fills. The generated participant names and stories have no actual people, currencies, national attributes or trade feeds.
