# Workflow / How it works

At a high level, `networkToDocs` is an interactive helper for turning a raw network recording into a curated API map and then generating docs/templates.

## Stages

### 1) Load data

The CLI loads either:
- a fresh/raw recording ("new recording")
- an existing processed config

Internally, state is stored on a `globalObject` containing:
- `currentFile`
- `currentData`
- `currentConfigData`
- `isRawRecording`

### 2) Process a raw recording

Processing is intentionally manual because the tool needs human naming/structure:
- de-dupe and consolidate API calls
- attach friendly names
- label params

### 3) Explore data

The CLI has menu items to dump or explore:
- raw data
- processed `apiCalls`

### 4) Generate templates

From processed API calls, the CLI can generate:
- C++ templates
- JS “new book” files/templates

Generated output should go into `apiOutput/` (or similar), which is ignored by git in this standalone repo.

## Where to look in code

- CLI entry: `index.js`
- Command registration: `commands.js`
- Main interactive loop: `src/process/processApiCallOutput.js`
