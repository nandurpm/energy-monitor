# Src

## Purpose

Contains the production implementation of Personal Energy Monitor: command handling, domain rules, storage, reports, and local serving as applicable.

## Contents

- `cli.mjs` — Implements Personal Energy Monitor's command-line interface and coordinates validation, persistence, report generation, and local serving.
- `model.mjs` — Defines Personal Energy Monitor's domain model, validation rules, calculations, and aggregation helpers.
- `render.mjs` — Generates and serves Personal Energy Monitor's demonstration report through a deployment-friendly HTTP host.
- `report.mjs` — Builds Personal Energy Monitor's self-contained report artifacts and browser-side interactions from validated data.
- `store.mjs` — Loads, validates, and persists Personal Energy Monitor records in local JSON or SQLite storage.

## Responsibilities

Production behavior belongs here. Generated reports, user data, and repository documentation should remain outside this folder.

## Important Notes

- This folder is part of **Personal Energy Monitor** and should be kept consistent with the commands and architecture documented in the root README.
- Paths and file roles listed above reflect the current repository implementation.

