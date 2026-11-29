# Repository Guidelines

## Project Structure

`templates/index.html` is the page source. `static/style.css` contains the responsive visual system, and `static/app.js` handles workout navigation, logging, history, and report creation. `app.py` is an optional local Flask server. `build_pages.py` turns the template and static assets into `_site/` for GitHub Pages. The Pages workflow lives in `.github/workflows/pages.yml`. Do not commit `_site/`, `workouts.json`, virtual environments, or personal workout data.

## Development Commands

- `py app.py` runs the local Flask version at `http://127.0.0.1:5000`.
- `py build_pages.py` builds the static site in `_site/`.
- `py -m http.server 8000 --directory _site` previews the static build at `http://127.0.0.1:8000` after building.

## Style and Interaction

Keep the interface Vietnamese-first and mobile-first. Preserve semantic HTML, keyboard access, clear focus states, reduced-motion support, and comfortable touch targets. Use descriptive kebab-case CSS classes and `data-*` attributes for JavaScript hooks. Keep exercise guidance and report text clear, brief, and beginner-friendly.

## Data and Privacy

Workout entries are stored in the browser's `localStorage`; they do not sync across devices. Never commit user logs, credentials, or API keys. The report flow prepares text for the user to copy; it must not send private workout details automatically.

## Changes and Pull Requests

Use short imperative commit subjects, such as `Add Pages deployment workflow`. For interface changes, check a narrow mobile viewport and the static build. Describe visible changes and note the checks performed in the pull request.
