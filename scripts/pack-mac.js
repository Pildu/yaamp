// Собирает релиз для macOS: zip для обеих архитектур одним запуском (тогда
// latest-mac.yml для автообновления перечисляет оба файла) и pkg для каждой
// архитектуры по очереди: при параллельной сборке pkg для x64 и arm64 мешают
// друг другу общими временными файлами в artifacts/.
const { spawnSync } = require('child_process');

const extra = process.argv.slice(2);
const steps = [
  ['-m', 'zip', '--x64', '--arm64'],
  ['-m', 'pkg', '--x64'],
  ['-m', 'pkg', '--arm64'],
];

for (const args of steps) {
  const result = spawnSync('npx', ['electron-builder', 'build', ...args, ...extra], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) {
    process.exit(result.status === null ? 1 : result.status);
  }
}
