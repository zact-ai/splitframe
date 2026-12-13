<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Splitframe

- Halo result.json parsing and all interpretation rules (status, first failure, headline) live in src/lib/halo.ts with tests in src/test/halo.test.ts; components only render. Why: one tested source of truth for evidence semantics.
- No backend: files are read in the browser; recent results (raw text, re-parsed on load) persist only in localStorage via src/lib/history.ts. Why: local, account-free use; user chose on-device history.
- The bundled fixture lives in src/lib/example-result.json (copied to public/ for download); the synthetic banner is driven solely by `_splitframe.synthetic === true`. Why: the marker must survive re-import.
- Layout: opens the submitted Gemma first run with MechanismStory's One-Pass Press, a fixed illustrative print-room challenge with state-driven lever, rollers, paper and reject stamps above Timeline; the separate measured reveal derives only from parsed JSON. Sweep handles the synthetic stress-test and other result types; Table/Compare remain view tabs. Why: human mechanism teaching leads without fabricating timings or losing fixture correctness.
- Failed points keep their measured rates visible (muted marks with coral ring, "Rejected"), never hidden. Why: rejection is about validity, not missing data.
- MCP: public server in src/lib/mcp/ (tools reuse halo.ts via mcp/describe.ts); browser WebMCP tools in src/hooks/use-splitframe-tools.ts reuse the page's pick/setMode. Why: no accounts or stored data, so only the synthetic example and caller-sent files are exposed.
- Per-point verdict text (`pointVerdict`) and scrubber labels (`pointLabel`) live in halo.ts with tests. Why: same tested evidence rules.
- Theme follows the OS via `prefers-color-scheme` overrides of the base tokens in src/styles.css; components use tokens/`var(--rule)`, never literal white/black. Why: user wants system-based theme.
- Share links: built-in case, point, mode and view mirror into the query string; uploaded files are never serialized into links. Why: public evidence is reopenable while visitor files stay local.
- Verdict sentence (`verdictSentence`) and two-run comparison (`compareRuns`, aligned by point key) live in halo.ts; Compare view picks the second run from Recent. Why: same tested rules as the rest of the viewer.

- Source JSON in src/lib is copied unchanged to public for inspection/download; cases.ts parses built-ins through halo.ts. Why: UI and downloadable evidence agree.
- Preparation launch clocks, revisions and nested check details are parsed in halo.ts; Timeline scrubs recorded seconds and selects actual repeats, never interpolates performance. Why: interaction must not fabricate measurements.
- The public writeup is a separate content route and distinguishes JSON evidence from separately attributed launch logs. Why: factual attribution and reproduction remain auditable.

- Built-in case IDs append to the existing order; never reorder reserved negative history identities. Why: saved selections must reopen the same evidence case.
- Timeline uses one pointer/keyboard time lens spanning both recorded clocks; movement never interpolates performance. Why: interaction inspects actual finish times.

- Case presentation metadata and stable writeup anchors live in cases.ts; the grouped CaseSelector keeps primary Gemma and fabricated stress-test separate. Why: model tracks grow without crowded tabs or duplicated labels.
- TrackEvidence renders each branch's recorded JSON, reproduction command and limits at a stable anchor. Why: a branch can cite its own evidence without conflating other comparisons.
