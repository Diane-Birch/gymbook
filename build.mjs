import fs from 'node:fs';
const parts = ['common', 'runtime', 'diagnostics', 'school', 'parameters', 'runner']
  .map(name => fs.readFileSync(new URL(`./src/${name}.js`, import.meta.url), 'utf8'));
const banner = `/* GymBook Loon 1.1.0 — single-file remote script.
 * https://github.com/Diane-Birch/gymbook
 * Loon argument: {"cookie":"sid=YOUR_SID; BPM_SID=YOUR_BPM_SID","action":"book"}
 * Default: book today (Asia/Shanghai), night session. Enable debug logging.
 * Actions: setup (save locally), query, book, history, logs.
 * Credentials belong in Loon arguments, never in this public source file.
 */\n`;
fs.writeFileSync(new URL('./gymbook.js', import.meta.url), banner +
  '(function () {\n"use strict";\nconst VERSION = "1.1.0";\nconst ENTRY_ACTION = "remote";\n' + parts.join('\n') + '\n})();\n');
console.log('Built gymbook.js v1.1.0 (single file, no external dependencies).');
