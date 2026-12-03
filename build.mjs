import fs from 'node:fs';
const parts = ['common', 'runtime', 'diagnostics', 'school', 'parameters', 'capture', 'runner']
  .map(name => fs.readFileSync(new URL(`./src/${name}.js`, import.meta.url), 'utf8'));
const banner = `/* GymBook Loon 1.3.1 — single-file remote script.
 * https://github.com/Diane-Birch/gymbook
 * Loon argument: {"cookie":"sid=YOUR_SID; BPM_SID=YOUR_BPM_SID","action":"book"}
 * Default: book today (Asia/Shanghai), night session. Enable debug logging.
 * Actions: setup (save locally), settings (preview), query, book, history, logs.
 * Optional native settings UI: GymBook-Settings.plugin (uses this same JS).
 * HTTP response entry: capture Cookie after the booking page loads successfully.
 * Credentials belong in Loon arguments, never in this public source file.
 */\n`;
fs.writeFileSync(new URL('./gymbook.js', import.meta.url), banner +
  '(function () {\n"use strict";\nconst VERSION = "1.3.1";\nconst ENTRY_ACTION = "remote";\n' + parts.join('\n') + '\n})();\n');
console.log('Built gymbook.js v1.3.1 (single file, with native Loon settings support).');
