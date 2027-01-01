const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { getAddonName, getDotaPath } = require('./utils');

const SOURCE_EXTENSIONS = new Set(['.js', '.css', '.xml']);

// Dota Tools 只在对应界面加载时才编译它，没开局就发布会把旧界面打进包里
(async () => {
  const dotaPath = await getDotaPath();
  if (dotaPath === undefined) {
    console.log('[compile-panorama] No Dota 2 installation found, skipped.');
    return;
  }

  const addonContent = path.join(dotaPath, 'content', 'dota_addons', getAddonName());
  const repoContent = path.resolve(__dirname, '../../content');
  // worktree 的 content 没有链接到 Dota，编译的会是主目录的文件
  if (
    !fs.existsSync(addonContent) ||
    fs.realpathSync(addonContent) !== fs.realpathSync(repoContent)
  ) {
    console.log('[compile-panorama] This checkout is not linked to Dota 2, skipped.');
    return;
  }

  const files = fs
    .readdirSync(path.join(addonContent, 'panorama'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name)))
    .map((entry) => path.join(entry.parentPath, entry.name));

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'compile-panorama-'));
  const fileList = path.join(tempDir, 'files.txt');
  fs.writeFileSync(fileList, files.join('\r\n'));

  const win64 = path.join(dotaPath, 'game', 'bin', 'win64');
  const result = spawnSync(
    path.join(win64, 'resourcecompiler.exe'),
    ['-nop4', '-game', path.join(dotaPath, 'game', 'dota'), '-filelist', fileList],
    { cwd: win64, encoding: 'utf8' },
  );
  fs.rmSync(tempDir, { recursive: true, force: true });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(result.stdout);
    process.exit(1);
  }
  console.log(`[compile-panorama] ${result.stdout.match(/OK: .*skipped/)?.[0] ?? 'done'}`);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
