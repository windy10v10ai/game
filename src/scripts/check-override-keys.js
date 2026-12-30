/** Checks ability override AbilityValues keys against the latest Dota 2 reference snapshot. */
const fs = require('fs');
const path = require('path');

const VERSION_RE = /^(\d+(?:\.\d+)+)([a-z]*)$/;
const EXEMPT_MARKER = '原版不存在';

function parseVersion(name) {
  const match = VERSION_RE.exec(name);
  if (!match) return null;
  return {
    nums: match[1].split('.').map(Number),
    suffix: match[2],
  };
}

function compareVersions(a, b) {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  const len = Math.max(pa.nums.length, pb.nums.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa.nums[i] || 0) - (pb.nums[i] || 0);
    if (diff !== 0) return diff;
  }
  if (pa.suffix.length !== pb.suffix.length) {
    return pa.suffix.length - pb.suffix.length;
  }
  if (pa.suffix === pb.suffix) return 0;
  return pa.suffix < pb.suffix ? -1 : 1;
}

function sortVersionDirs(names) {
  return names.filter((name) => VERSION_RE.test(name)).sort(compareVersions);
}

function tokenize(text) {
  const tokens = [];
  const commentsByLine = new Map();
  let line = 1;
  let i = 0;
  const len = text.length;

  while (i < len) {
    const ch = text[i];
    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (ch === '\r' || ch === ' ' || ch === '\t' || ch === '\ufeff') {
      i++;
      continue;
    }
    if (ch === '/' && text[i + 1] === '/') {
      const start = i + 2;
      while (i < len && text[i] !== '\n') i++;
      const comment = text.slice(start, i);
      const prev = commentsByLine.get(line);
      commentsByLine.set(line, prev ? `${prev}\n${comment}` : comment);
      continue;
    }
    if (ch === '{' || ch === '}') {
      tokens.push({ type: ch, line });
      i++;
      continue;
    }
    if (ch === '"') {
      const startLine = line;
      i++;
      let value = '';
      while (i < len && text[i] !== '"') {
        if (text[i] === '\\' && i + 1 < len) {
          if (text[i + 1] === '\n') line++;
          value += text[i + 1];
          i += 2;
          continue;
        }
        if (text[i] === '\n') line++;
        value += text[i];
        i++;
      }
      if (i < len) i++;
      tokens.push({ type: 'str', value, line: startLine, endLine: line });
      continue;
    }
    // Valve KV permits bare tokens without quotes.
    const startLine = line;
    let value = '';
    while (i < len && !/[\s{}"]/.test(text[i]) && !(text[i] === '/' && text[i + 1] === '/')) {
      value += text[i];
      i++;
    }
    tokens.push({ type: 'str', value, line: startLine, endLine: line });
  }

  return { tokens, commentsByLine };
}

function parseKv(text) {
  const { tokens, commentsByLine } = tokenize(text);
  let pos = 0;

  function parseBlock() {
    // Preserve duplicate keys in source order instead of overwriting.
    const entries = [];
    while (pos < tokens.length) {
      const tok = tokens[pos];
      if (tok.type === '}') {
        pos++;
        break;
      }
      if (tok.type !== 'str') {
        pos++;
        continue;
      }
      const key = tok.value;
      const line = tok.line;
      pos++;
      if (pos >= tokens.length) break;
      const next = tokens[pos];
      if (next.type === '{') {
        pos++;
        const children = parseBlock();
        const endLine = tokens[pos - 1] ? tokens[pos - 1].line : line;
        entries.push({ key, value: children, line, endLine });
      } else if (next.type === 'str') {
        pos++;
        entries.push({ key, value: next.value, line, endLine: next.endLine });
      }
    }
    return entries;
  }

  return { entries: parseBlock(), commentsByLine };
}

function extractAbilitiesFromEntries(entries) {
  const abilities = [];
  for (const root of entries) {
    if (!Array.isArray(root.value)) continue;
    if (root.key === 'DOTAAbilities') {
      for (const child of root.value) {
        if (Array.isArray(child.value)) abilities.push(child);
      }
    } else if (root.key === 'DOTAHeroes') {
      // Hero reference files nest abilities under each hero's AbilityDefinitions block.
      for (const hero of root.value) {
        if (!Array.isArray(hero.value)) continue;
        for (const prop of hero.value) {
          if (prop.key === 'AbilityDefinitions' && Array.isArray(prop.value)) {
            for (const ability of prop.value) {
              if (Array.isArray(ability.value)) abilities.push(ability);
            }
          }
        }
      }
    }
  }
  return abilities;
}

function getTalentEntries(entry) {
  if (!Array.isArray(entry.value)) return [];
  return entry.value.filter((child) => child.key.startsWith('special_bonus_unique_'));
}

function extractReferenceAbilities(kvTexts) {
  const texts = Array.isArray(kvTexts) ? kvTexts : [kvTexts];
  const map = new Map();
  for (const text of texts) {
    const { entries } = parseKv(text);
    for (const ability of extractAbilitiesFromEntries(entries)) {
      let info = map.get(ability.key);
      if (!info) {
        info = { topKeys: new Set(), abilityValues: new Set(), talents: new Set() };
        map.set(ability.key, info);
      }
      for (const prop of ability.value) {
        if (prop.key === 'AbilityValues' && Array.isArray(prop.value)) {
          for (const kv of prop.value) {
            info.abilityValues.add(kv.key);
            for (const talent of getTalentEntries(kv)) info.talents.add(`${kv.key}/${talent.key}`);
          }
        } else {
          info.topKeys.add(prop.key);
        }
      }
    }
  }
  return map;
}

function hasExemptComment(commentsByLine, startLine, endLine) {
  for (let ln = startLine; ln <= endLine; ln++) {
    const comment = commentsByLine.get(ln);
    if (comment && comment.includes(EXEMPT_MARKER)) return true;
  }
  return false;
}

function findInvalidOverrideKeys(overrideText, referenceVersions, file = '') {
  if (referenceVersions.length === 0) return [];
  const ordered = [...referenceVersions].sort((a, b) => compareVersions(a.version, b.version));
  const latest = ordered[ordered.length - 1].abilities;
  const earlier = ordered.slice(0, -1).reverse();

  const { entries, commentsByLine } = parseKv(overrideText);
  const issues = [];

  for (const ability of extractAbilitiesFromEntries(entries)) {
    const ref = latest.get(ability.key);
    if (!ref) continue;
    for (const prop of ability.value) {
      // Once Valve moves a key into AbilityValues, the engine ignores a top-level override of it.
      if (ref.abilityValues.has(prop.key) && !ref.topKeys.has(prop.key)) {
        issues.push({
          file,
          line: prop.line,
          ability: ability.key,
          key: prop.key,
          expectedLocation: 'AbilityValues',
        });
        continue;
      }
      if (prop.key !== 'AbilityValues' || !Array.isArray(prop.value)) continue;
      for (const entry of prop.value) {
        if (ref.abilityValues.has(entry.key)) {
          // Only talents Valve once bound here are stale; never-seen ones are this map's own talents.
          for (const talent of getTalentEntries(entry)) {
            const id = `${entry.key}/${talent.key}`;
            if (ref.talents.has(id)) continue;
            if (hasExemptComment(commentsByLine, talent.line, talent.endLine)) continue;
            const lastSeen = earlier.find((prev) =>
              prev.abilities.get(ability.key)?.talents.has(id),
            );
            if (!lastSeen) continue;
            issues.push({
              file,
              line: talent.line,
              ability: ability.key,
              key: id,
              expectedLocation: null,
              lastSeenVersion: lastSeen.version,
            });
          }
          continue;
        }
        if (hasExemptComment(commentsByLine, entry.line, entry.endLine)) continue;

        let lastSeenVersion = null;
        for (const prev of earlier) {
          const prevRef = prev.abilities.get(ability.key);
          if (prevRef && prevRef.abilityValues.has(entry.key)) {
            lastSeenVersion = prev.version;
            break;
          }
        }

        issues.push({
          file,
          line: entry.line,
          ability: ability.key,
          key: entry.key,
          expectedLocation: ref.topKeys.has(entry.key) ? '技能块顶层' : null,
          lastSeenVersion,
        });
      }
    }
  }

  return issues;
}

function formatIssue(issue) {
  const location = issue.file ? `${issue.file}:${issue.line}` : `line ${issue.line}`;
  if (issue.expectedLocation) {
    return `${location} ${issue.ability} ${issue.key} [位置不同：应写在 ${issue.expectedLocation}]`;
  }
  const history = issue.lastSeenVersion
    ? `最后出现于 ${issue.lastSeenVersion}`
    : '更早版本从未出现';
  return `${location} ${issue.ability} ${issue.key} (${history})`;
}

function loadReferenceVersion(versionDir) {
  const texts = [];
  for (const name of ['npc_abilities.txt', 'items.txt']) {
    const file = path.join(versionDir, name);
    if (fs.existsSync(file)) texts.push(fs.readFileSync(file, 'utf8'));
  }
  const heroesDir = path.join(versionDir, 'heroes');
  if (fs.existsSync(heroesDir)) {
    const heroFiles = fs
      .readdirSync(heroesDir)
      .filter((file) => /^npc_dota_hero_.*\.txt$/.test(file))
      .sort();
    for (const file of heroFiles) {
      texts.push(fs.readFileSync(path.join(heroesDir, file), 'utf8'));
    }
  }
  return extractReferenceAbilities(texts);
}

function main() {
  const repoRoot = path.resolve(__dirname, '..', '..');
  const referenceDir = path.join(repoRoot, 'docs', 'reference');
  const dirNames = fs
    .readdirSync(referenceDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const versions = sortVersionDirs(dirNames);

  if (versions.length === 0) {
    console.error('[check-override-keys] No version directories found under docs/reference');
    process.exit(1);
  }

  const referenceVersions = versions.map((version) => ({
    version,
    abilities: loadReferenceVersion(path.join(referenceDir, version)),
  }));
  const latestVersion = versions[versions.length - 1];

  const overrideRelPaths = [
    'game/scripts/npc/npc_abilities_override.txt',
    'game/scripts/npc/npc_abilities_creep.txt',
    'game/scripts/npc/npc_items_override.txt',
    'game/scripts/npc/npc_items_override_neutral.txt',
    'game/scripts/npc/npc_items_override_neutral_passive.txt',
  ];

  const issues = [];
  for (const relPath of overrideRelPaths) {
    const fullPath = path.join(repoRoot, relPath);
    if (!fs.existsSync(fullPath)) continue;
    const text = fs.readFileSync(fullPath, 'utf8');
    issues.push(...findInvalidOverrideKeys(text, referenceVersions, relPath));
  }

  if (issues.length > 0) {
    for (const issue of issues) {
      console.error(`[check-override-keys] ${formatIssue(issue)}`);
    }
    console.error(
      `[check-override-keys] FAILED: ${issues.length} issue(s) against ${latestVersion}`,
    );
    process.exit(1);
  }

  console.log(`[check-override-keys] OK: 0 issues against ${latestVersion}`);
}

if (require.main === module) {
  main();
}

module.exports = {
  compareVersions,
  sortVersionDirs,
  parseKv,
  extractReferenceAbilities,
  findInvalidOverrideKeys,
  formatIssue,
};
