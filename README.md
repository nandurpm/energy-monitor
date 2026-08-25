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
