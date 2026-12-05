import fs from 'node:fs';
const parts = ['common', 'runtime', 'diagnostics', 'problems', 'school', 'parameters', 'capture', 'dates', 'batches', 'calendar', 'runner']
  .map(name => fs.readFileSync(new URL(`./src/${name}.js`, import.meta.url), 'utf8'));
const calendarHTML = fs.readFileSync(new URL('./src/calendar.html', import.meta.url), 'utf8')
  .replace('/*__GYMBOOK_CSS__*/', fs.readFileSync(new URL('./src/calendar.css', import.meta.url), 'utf8'));
const banner = `/* GymBook Loon 1.6.0 — single-file remote script.
 * https://github.com/Diane-Birch/gymbook
 * Loon argument: {"cookie":"sid=YOUR_SID; BPM_SID=YOUR_BPM_SID","action":"book"}
 * Default: book today (Asia/Shanghai), night session. Enable debug logging.
 * Actions: setup (save locally), settings (preview), query, book, bookDates, calendar, history, logs.
 * Native plugins: GymBook-Settings.plugin and GymBook-Dates.plugin (same JS).
 * HTTP entries: local calendar page / booking, and successful school-page Cookie capture.
 * Credentials belong in Loon arguments, never in this public source file.
 */\n`;
fs.writeFileSync(new URL('./gymbook.js', import.meta.url), banner +
  '(function () {\n"use strict";\nconst VERSION = "1.6.0";\nconst ENTRY_ACTION = "remote";\n' +
  'const CALENDAR_HTML = ' + JSON.stringify(calendarHTML) + ';\n' +
  parts.join('\n') + '\n})();\n');
console.log('Built gymbook.js v1.6.0 (single file, with popup booking calendar).');
