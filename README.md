# AI Assembled

> Work in progress. This is an early version, and things will change.

A map of the physical side of AI: who makes the lasers, memory, packaging and power gear behind it, who depends on whom, and where it looks tight.

**[Open the live site](https://ashtonbendavid.github.io/ai-assembled/)**

![The map, tracing indium through lasers to data centers](docs/map.png)

## Why I built it

Most AI coverage is about models and stock prices. I wanted to see what is physically happening: a factory order in Korea, a laser maker falling behind demand, a transformer plant that won't open until 2029. Those facts are public, but they're scattered across filings, permits and trade press, so nobody sees how they connect.

## What's in it

| | |
| --- | --- |
| Companies | 392 (100 on the watch list, 292 that supply them) |
| Links between companies, parts and materials | 785, with 764 backed by a quote checked in the source |
| Signals (checked physical facts) | 155 |
| AI data centers | 101 |
| Deals and headlines | 231, not fact-checked, labeled as leads |

Counts are from the December 25, 2026 snapshot.

![Data centers, with power running now against the plan](docs/data-centers.png)

## The agents

Three AI agents keep the map honest. Each has one narrow job.

- **Checker** sees only a claim and its source page, and tries to prove the claim wrong.
- **Gap hunter** picks a missing answer, goes looking, and says so when it finds nothing.
- **Bottleneck keeper** calls something tight only when two independent sources agree. Otherwise it writes "We don't know."

I tested the Checker on 108 claims it hadn't seen, 48 of them wrong. It caught 39 of the 48 and wrongly sent back 6 of the 60 good ones. So it still misses about one mistake in five, mostly old facts told without their date.

## What it can't do yet

- The agents have been run by hand, one question at a time. They don't run on their own yet.
- This repo holds the site and its data. The collection and agent code isn't here yet.
- A "squeezed" label is a judgment, not a measurement.
- Suppliers in Korea and Japan are the biggest blind spot.

None of this is financial advice.

## Run it

No build step. Clone the repo and open `index.html`, or:

```bash
python3 -m http.server 8000
```

## Built with

Plain HTML, CSS and JavaScript. I set the direction, scope and rules for what counts as evidence, and built it with Claude Code.

The agent instructions adapt ideas from [STORM](https://github.com/stanford-oval/storm), the [Serenity skill](https://github.com/W-Y-P/Serenity-aleabitoreddit-skill) and [Vibe-Trading](https://github.com/HKUDS/Vibe-Trading), all MIT licensed.

## Data credits

Data center records: Epoch AI, Frontier Data Centers, CC BY, trimmed and reworded. Some descriptions quote Wikipedia, CC BY-SA 4.0. Other quotes are short excerpts that link to their source and belong to their publishers.
