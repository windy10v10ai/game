const { exec, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { getAddonName, getDotaPath, NETCON_PORT } = require('./utils');

async function ensureThumbnailCachePlaceholders() {
  const gameDir = path.resolve(__dirname, '..', '..', 'game');
  const placeholderNames = [
    'tools_thumbnail_cache.sqlite3',
    'tools_thumbnail_cache.sqlite3-shm',
    'tools_thumbnail_cache.sqlite3-wal',
  ];

  for (const name of placeholderNames) {
    const p = path.join(gameDir, name);
    try {
      const stat = await fs.promises.stat(p);
      if (stat.isDirectory()) continue;
      // If it's a file, try to remove it so we can replace with a directory.
      await fs.promises.unlink(p);
    } catch (e) {
      if (e && e.code !== 'ENOENT') {
        // Best-effort: if it's locked/in use, we can't guarantee placeholder creation.
        console.warn(`[launch] Cannot prepare placeholder for ${p}:`, e.message || e);
        continue;
      }
    }

    try {
      await fs.promises.mkdir(p, { recursive: true });
    } catch (e) {
      console.warn(`[launch] Failed to create placeholder directory ${p}:`, e.message || e);
    }
  }
}

const DEBUG_LAUNCH_CONFIG = path.resolve(
  __dirname,
  '..',
  '..',
  'game',
  'scripts',
  'vscripts',
  'debug_launch_config.lua',
);

function writeDebugLaunchConfig() {
  const argv = process.argv.slice(2);
  const heroIndex = argv.indexOf('--hero');
  const hero = heroIndex >= 0 ? argv[heroIndex + 1] : undefined;
  const fields = [];
  if (hero && !hero.startsWith('--')) {
    fields.push(`hero = "npc_dota_hero_${hero}"`);
    console.log(`[launch] player hero: npc_dota_hero_${hero}`);
  }
  if (argv.includes('--script-test')) fields.push('scriptTest = true');
  if (fields.length === 0) {
    fs.rmSync(DEBUG_LAUNCH_CONFIG, { force: true });
    return;
  }
  fs.writeFileSync(DEBUG_LAUNCH_CONFIG, `return { ${fields.join(', ')} }\n`);
}

(async () => {
  // 在启动 Dota2 Tools 之前先放置同名占位目录，阻止 Tools 创建/锁定 tools_thumbnail_cache.sqlite3*，避免发布时因这些缓存文件导致崩溃。
  await ensureThumbnailCachePlaceholders();
  // 性能测试被强行中断时来不及清理临时配置，残留下来会让普通开发也进入自动测试
  fs.rmSync(
    path.resolve(__dirname, '..', '..', 'game', 'scripts', 'vscripts', 'perf_auto_config.lua'),
    {
      force: true,
    },
  );

  writeDebugLaunchConfig();

  const dotaPath = await getDotaPath();
  const win64 = path.join(dotaPath, 'game', 'bin', 'win64');
  const addonName = getAddonName();

  exec('tasklist', (err, stdout, stderr) => {
    if (err) {
      console.error(`exec error: ${err}`);
      return;
    }

    if (!stdout.toLowerCase().includes('dota2.exe')) {
      // 启动 Dota 2 并传递控制台命令
      console.log('Dota 2 is not running. Starting Dota 2...');
      const args = [
        '-novid',
        '-tools',
        // 控制台输出落盘到 game/dota/console.log，便于事后排查
        '-condebug',
        // 远程控制台，供 npm run dota:cmd 从外部发命令
        '-netconport',
        String(NETCON_PORT),
        '-addon',
        addonName,
        '+dota_launch_custom_game',
        addonName,
        'dota',
      ];

      const child = spawn(path.join(win64, 'dota2.exe'), args, {
        detached: true,
        cwd: win64,
        stdio: 'ignore',
      });

      child.unref();
    } else {
      console.log('Dota 2 is already running.');
    }
  });
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
