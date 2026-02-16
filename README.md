# networkToDocs

CLI tool to take recorded network/API-call output (JSON) and turn it into:

- human-readable API documentation (README-style)
- generated code templates (currently includes C++ and JS template generators in `src/`)

This repo is the extracted standalone version of `intercept-websockets/outputApi`.

## Install

```bash
npm install
```

## Run

```bash
npm start
# or
node index.js
```

If you want to install the CLI locally:

```bash
npm link
networktodocs --help
```

## Commands

This project is built as a small interactive CLI (inquirer-based).

```bash
node index.js --help
```

Primary command today:

```bash
node index.js process
```

## Input / Output

This tool expects a recorded JSON file produced by an API/network recorder (e.g. Cypress intercept tooling).

- Raw recordings are loaded and then manually “processed” inside the CLI:
  - de-dupe API calls
  - name API calls
  - name/label params
- Once processed, you can generate docs/templates from the processed data.

Generated output is intentionally **not** committed by default.
See `.gitignore` (excludes `apiOutput/`).

## Documentation

- `docs/USAGE.md` – day-to-day usage
- `docs/WORKFLOW.md` – how the processing pipeline works
- `docs/DEVELOPMENT.md` – repo structure + how to extend generators

## Notes

- Node ESM project (`"type": "module"`).
- Tests exist via Jest, but may require dependency install.

## License

ISC (inherited from original project) — change if you want something else.
