# Personal Energy Monitor

**Personal Energy Monitor** is a portable local-first electricity ledger. It tracks appliances, manual energy observations, estimated costs, and consumption summaries in a JSON file stored on your own computer.

> **Important distinction:** A **measured** kWh reading is entered from a meter, smart plug, or appliance display. An **estimated** kWh value is calculated as `rated watts × runtime minutes ÷ 60,000`. Estimated energy and cost may differ from utility billing because actual draw, duty cycles, standby load, tariffs, taxes, and billing periods vary.

| Capability | Local behavior |
|---|---|
| Appliance catalog | Stores appliance name, rated watts, category, and local totals. |
| Manual readings | Records date, optional hour, measured kWh or runtime-based estimate. |
| Tariff and cost | Uses your editable tariff per kWh to calculate estimated energy cost. |
| Summaries | Builds daily, weekly, monthly, appliance, and recorded-hour peak comparisons. |
| Dashboard | Includes data-entry forms, appliance table, consumption and cost charts, filters, tariff controls, and browser downloads. |
| Exports | Produces local JSON, CSV, and self-contained HTML. |

## Local Linux and Windows use

Install **Node.js 22+** and pnpm. This is a portable local app rather than a hosted service or native installer, so it has no public website URL.

| Task | Linux / macOS shell | Windows PowerShell or Command Prompt |
|---|---|---|
| Generate the clearly simulated demo | `./run-local.sh demo --out reports/demo` | `run-local.cmd demo --out reports\demo` |
| Create a ledger | `./run-local.sh create --tariff 0.28 --currency USD --out data/home.json` | `run-local.cmd create --tariff 0.28 --currency USD --out data\home.json` |
| Add appliance | `./run-local.sh appliance --ledger data/home.json --name "Desk fan" --watts 45 --category Comfort` | `run-local.cmd appliance --ledger data\home.json --name "Desk fan" --watts 45 --category Comfort` |
| Add runtime estimate | `./run-local.sh record --ledger data/home.json --appliance APPLIANCE_ID --date 2026-08-24 --runtime-minutes 180 --hour 18` | `run-local.cmd record --ledger data\home.json --appliance APPLIANCE_ID --date 2026-08-24 --runtime-minutes 180 --hour 18` |
| Add measured kWh | `./run-local.sh record --ledger data/home.json --appliance APPLIANCE_ID --date 2026-08-24 --measured-kwh 0.42` | `run-local.cmd record --ledger data\home.json --appliance APPLIANCE_ID --date 2026-08-24 --measured-kwh 0.42` |
| Export interactive dashboard | `./run-local.sh export --ledger data/home.json --format html --out reports/home.html` | `run-local.cmd export --ledger data\home.json --format html --out reports\home.html` |
| Serve demo/report locally on a chosen port | `./run-local.sh serve reports/demo --port=4055` | `run-local.cmd serve reports\demo --port=4055` |

The report server binds only to `127.0.0.1`. Browser form changes exist only in that tab until you download the updated JSON ledger and intentionally save/import it with the CLI.

## Validation

```bash
pnpm install
pnpm test
pnpm check
pnpm demo
```

Tests cover kWh and tariff calculations, validation, daily/weekly/monthly aggregation, date grouping, local persistence, and dashboard controls. All values in `fixtures/demo-ledger.json` are simulated.

## License

MIT.

## Live Render Demo

A responsive, synthetic/demo report is available at [https://energy-monitor-3ckp.onrender.com](https://energy-monitor-3ckp.onrender.com). The hosted view is read-only and preserves the repository's documented local-first boundaries.

<!-- render-live-url:https://energy-monitor-3ckp.onrender.com -->

<!-- clear-use-guide -->
## Clear use guide

### Install

Use Node.js 22 or newer, clone this repository, and install its dependencies:

```bash
git clone https://github.com/nandurpm/energy-monitor.git
cd energy-monitor
pnpm install
```

### Open it locally

Start the local web/report server:

```bash
pnpm start
```

Then open the URL printed by the terminal. The production report hosts use http://localhost:4080 unless a different PORT value is set. To choose another port, use PORT=5050 pnpm start on Linux/macOS or set PORT=5050 && pnpm start in Windows Command Prompt.


### Use the hosted version

**Live URL:** [https://energy-monitor-3ckp.onrender.com](https://energy-monitor-3ckp.onrender.com)

The hosted version is a browser-friendly report or application view. It runs on Render’s free tier, so the first request after inactivity can take longer while the instance starts.

### Windows and Linux

The same Node.js commands work in Windows PowerShell, Windows Command Prompt, and a Linux terminal. Use the platform-specific port command above only when you need a non-default local port.

### Important scope

This project follows its existing local-first and read-only boundaries. Demo/report content is generated or supplied through the documented local workflow; a hosted page does not provide hidden access to your device, private files, hardware, accounts, or network.

## Project structure

| Path | Responsibility |
|---|---|
| [`fixtures/`](fixtures/README.md) | Contains deterministic synthetic input used by Personal Energy Monitor's demonstrations and tests. |
| [`src/`](src/README.md) | Contains the production implementation of Personal Energy Monitor: command handling, domain rules, storage, reports, and local serving as applicable. |
| [`tests/`](tests/README.md) | Contains automated regression tests for Personal Energy Monitor's public behavior and important safety constraints. |

Important root files include `package.json` for supported commands, `run-local.sh` and `run-local.cmd` where present for platform launchers, and this README as the primary developer entry point.

## Documentation map

- [`fixtures/README.md`](fixtures/README.md) — Contains deterministic synthetic input used by Personal Energy Monitor's demonstrations and tests.
- [`src/README.md`](src/README.md) — Contains the production implementation of Personal Energy Monitor: command handling, domain rules, storage, reports, and local serving as applicable.
- [`tests/README.md`](tests/README.md) — Contains automated regression tests for Personal Energy Monitor's public behavior and important safety constraints.

