# Yearmix privacy and data handling

## Default behavior

Yearmix reads supported exports locally in the browser. Raw records are not sent to a Yearmix server, external model, analytics provider or advertising system. The application itself must be downloaded, but the enabled import and statistics paths do not transmit source data.

## Local persistence

Persistence is disabled by default. If enabled, Yearmix stores normalized derived events and import reports in browser local storage. The original ZIP, JSON, CSV or HTML file is not stored by Yearmix. Users can clear the complete local session from the dashboard or privacy page.

## Sharing

Share cards contain only fields visible in the preview. Raw messages, precise timestamps, private filenames, account IDs, locations and source credentials are excluded. A top-item label can be removed before export.

## Parser safety

- Maximum compressed input: 80 MB
- Maximum expanded ZIP content: 250 MB
- Maximum ZIP file count: 200
- Absolute paths and parent-directory traversal are rejected
- Source HTML is parsed as text and never rendered
- Unsupported and malformed files are skipped with warnings

## Provider limits

Yearmix uses user-provided exports and does not imply endorsement by ChatGPT, YouTube, Netflix, Spotify or GitHub. Provider rules and export schemas can change; adapters are versioned and should be rechecked before public release.
