# Fleet Architecture Lab source

Edit `app.js` for the scenario, architecture graph and browser interactions. Use `styles.css` for the themes and layout. The HTML contains the page shell and accessible controls.

From the project root, run `python3 inline.py` to generate the single-file demo. Open `index.html` directly or serve the root using `python3 -m http.server 8765 --bind 127.0.0.1`. Open `http://127.0.0.1:8765/?selftest=1` to run the browser assertions. To develop against the split files, open `http://127.0.0.1:8765/codebase/` on the same server.

The telemetry, identities, incident timestamps, model output and failover stages are deterministic examples. The Azure components describe a proposed architecture.
