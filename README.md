# LEGO Experience Audit — mobile app (public shell)

A self-contained mobile web app (PWA) for the LEGO Model Experience Audit.

**It contains no audit data and no keys.** On first open it asks for a read-only access key
(stored only on the device, in local storage) and fetches `data.json` from a separate **private**
data repository via the GitHub API. Served via GitHub Pages.

- Single-page, dependency-free. Hand-rolled SVG charts (journey curve + component radar).
- Installable to the iOS home screen; pull-to-refresh re-fetches the latest data.
- Settings → update/clear the access key.
