// Builds the Linux packages. On macOS, puts scripts/gnu-ar first in PATH so that
// fpm assembles a valid .deb (see scripts/gnu-ar/ar).
const path = require('path');
const { spawnSync } = require('child_process');

const env = { ...process.env };
if (process.platform === 'darwin') {
  env.PATH = path.join(__dirname, 'gnu-ar') + path.delimiter + env.PATH;
}

const result = spawnSync(
  'npx',
  ['electron-builder', 'build', '-l', '--x64', '--config.npmRebuild=false', ...process.argv.slice(2)],
  { stdio: 'inherit', env, shell: process.platform === 'win32' }
);
process.exit(result.status === null ? 1 : result.status);
