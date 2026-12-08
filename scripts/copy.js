// Копирует статические ресурсы (bundled и res) в dist.
// Кроссплатформенная замена `xcopy bundled dist /e /Y && xcopy res dist /e /Y`.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');

for (const source of ['bundled', 'res']) {
  fs.cpSync(path.join(root, source), dist, { recursive: true, force: true });
  console.log(`Copied ${source} -> dist`);
}
