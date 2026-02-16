# Development

## Repo layout

- `index.js` – CLI entrypoint
- `commands.js` – wires commander commands to implementation
- `src/` – implementation
  - `process/` – interactive UI + processing + generation

## Local dev

```bash
npm install
npm start
```

## Publishing / naming

The package name is set to `networktodocs`.
The CLI binary is `networktodocs`.

If you want a different published name later (npm), update `package.json:name` and `bin`.

## Generated output

By default we ignore generated artifacts:
- `apiOutput/`

If you want to commit generated docs/templates, remove that entry from `.gitignore` (or output somewhere else).
