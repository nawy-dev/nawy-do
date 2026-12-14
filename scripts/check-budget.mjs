// Fails the build when what a first visit downloads grows past its budget. Sizes are gzip, the
// way they travel. Run after `vite build`. Raise a limit on purpose, with a reason, never to
// make a red build green.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

// D-039 set 160 / 8 / 180 at ~136 / ~5.4 / ~142. The offline-parity round (D-0043: smart add, trash,
// import, export, calendar file, alerts, repeat end and lead time) brought it to ~160 / ~7 / ~168,
// so js is raised to 170 and total to 190 on purpose. Next saving to make is lazy-loading the
// rarely used sheets (trash, export, data) rather than raising this again.
// The Android app (ADR 0045, 0046) adds the web fallbacks of its Capacitor plugins as lazy chunks
// (~5 kB gzip, used only inside the app, never on the first screen): js goes to 178 on purpose,
// `critical` is unchanged. Next saving: keep those chunks out of the browser's precache.
// Archive, intention of the day and snooze (ADR 0052–0054) took `js` from ~177 to ~178.5 kB
// (`critical` unchanged): js goes to 180 and total to 194 on purpose.
// `critical` is what the first screen loads: the scripts index.html names (entry and the chunks
// it preloads). Rarely opened sheets load on first use, so they count in `js` but not here.
// The picture share (ADR 0056) adds ~1.5 kB to `js`; it loads on first use, so `critical` is
// unchanged: js goes to 184 and total to 198 on purpose.
// Statistics (ADR 0057) is a sheet loaded on first use with its own block of styles, which took
// `css` from 7.9 to 8.1 kB: css goes to 9 on purpose. `js` is ~183 and `critical` ~159 (its strings
// and two icons are in the first bundle): both stay under their limits, with ~1 kB to spare.
// The celebration (ADR 0058) is a chunk of its own, fetched when the app is idle (sounds and
// confetti, 1.7 kB gzip): it counts in `js`, not in `critical`. What it leaves in the first bundle
// is small (the side-menu switch, the row's tick, the loader and some text): `critical` went from
// 159.1 to 159.7 kB and stays at 160. `js` went from 182.9 to 185.2 kB, so its limit goes to 186.
// The wide-screen round (ADR 0059–0061: details pane, command palette, row menu) adds two lazy
// chunks (the palette and the row menu, ~3 kB gzip together, loaded on first use) and ~0.5 kB of
// styles: `js` went from 185.2 to 187.0 kB and `css` from 8.4 to 8.9 kB, `critical` did not grow
// (159.1). js goes to 190, css to 9.5 and total to 202 on purpose.
// The phone round (ADR 0064–0068: text size, accent colour, app bar, collapsible card actions, touch
// feel) is small code in the first screen (the settings pickers live in the side menu, the app bar and
// the card actions are on the first screen) plus ~0.7 kB of styles: `critical` went from ~159.9 to
// 160.2 kB and `css` from ~9.4 to 9.6 kB, `js` 188.1 and `total` 199.2 stay under their limits.
// critical goes to 161 and css to 10 on purpose. Next saving: the settings pickers could load with
// the side menu instead of the first bundle.
const BUDGET_KB = { critical: 161, js: 190, css: 10, total: 202 };
const dir = 'dist/assets';
const sizes = { js: 0, css: 0 };
for (const file of readdirSync(dir)) {
  const kind = file.endsWith('.js') ? 'js' : file.endsWith('.css') ? 'css' : undefined;
  if (kind) sizes[kind] += gzipSync(readFileSync(join(dir, file))).length / 1024;
}
const html = readFileSync('dist/index.html', 'utf8');
const named = new Set([...html.matchAll(/assets\/([^"']+\.js)/g)].map((m) => m[1]));
sizes.critical = 0;
for (const file of named) sizes.critical += gzipSync(readFileSync(join(dir, file))).length / 1024;
sizes.total = sizes.js + sizes.css + gzipSync(readFileSync('dist/index.html')).length / 1024;

let failed = false;
for (const [name, limit] of Object.entries(BUDGET_KB)) {
  const size = sizes[name];
  const ok = size <= limit;
  failed ||= !ok;
  console.log(
    `${ok ? 'ok  ' : 'OVER'} ${name.padEnd(5)} ${size.toFixed(1)} kB gzip (limit ${limit})`,
  );
}
if (failed) {
  console.error(
    '::error title=bundle budget::the app got heavier than its budget (see scripts/check-budget.mjs)',
  );
  process.exit(1);
}
