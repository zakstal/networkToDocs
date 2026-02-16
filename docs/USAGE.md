# Usage

## Start the CLI

```bash
npm install
node index.js process
```

The CLI is menu-driven.

### Typical flow

1) **Load config**
   - load current recording
   - or load an existing config

2) **Process most recent api record**
   - de-dupe calls
   - name calls
   - name params

3) **Templates**
   - generate code templates from the processed API calls
   - generate “new book” files (JS template path)

## Tips

- If you start the CLI with no args, it will prompt you to run the config/load option first.
- If you see “This requires already processed data…”, load an existing processed config or process a raw recording first.
