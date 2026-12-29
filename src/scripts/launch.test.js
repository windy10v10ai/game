const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'launch.js'), 'utf8');

async function runLaunch(args) {
  const files = new Map([
    ['debug_launch_config.lua', 'stale launch config'],
    ['perf_auto_config.lua', 'stale perf config'],
  ]);
  const spawn = jest.fn();
  const modules = {
    child_process: { exec: (_, callback) => callback(null, 'dota2.exe'), spawn },
    fs: {
      promises: { stat: async () => ({ isDirectory: () => true }) },
      rmSync: (file) => files.delete(path.basename(file)),
      writeFileSync: (file, body) => files.set(path.basename(file), body),
    },
    path,
    './utils': { getAddonName: () => 'test', getDotaPath: async () => 'fake-dota', NETCON_PORT: 1 },
  };
  await vm.runInNewContext(source, {
    __dirname,
    require: (id) => modules[id],
    process: { argv: ['node', 'launch.js', ...args] },
  });
  expect(spawn).not.toHaveBeenCalled();
  expect(files.has('perf_auto_config.lua')).toBe(false);
  return files.get('debug_launch_config.lua');
}

test.each([
  { args: [], config: undefined },
  { args: ['--hero', 'axe'], config: 'return { hero = "npc_dota_hero_axe" }\n' },
  { args: ['--script-test'], config: 'return { scriptTest = true }\n' },
  {
    args: ['--script-test', '--hero', 'axe'],
    config: 'return { hero = "npc_dota_hero_axe", scriptTest = true }\n',
  },
])('writes only the requested launch settings for $args', async ({ args, config }) => {
  expect(await runLaunch(args)).toBe(config);
});
