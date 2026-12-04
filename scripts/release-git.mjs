#!/usr/bin/env node
// Release this plugin from a git tag - no npm publish.
//
// The install contract is the committed payload on `main`: `lib/index.js`,
// `lib/client.js`, `lib/agent-toolset.js` and `lib/types/**/*.d.ts` are tracked,
// so a `github:` install needs no build step on the user's machine. This script
// is the only release path:
//
// 1. require a clean `main` and a new version that already has a CHANGELOG section
// 2. set package.json to that version and run typecheck, tests, build, pack check
// 3. commit the source, the changelog and the rebuilt payload
// 4. tag `v<version>` and push `main` + the tag
// 5. pack the tarball, record its sha256 and create the GitHub Release
//
// There is no registry step. A tag on GitHub is the release.
//
// Usage: node scripts/release-git.mjs <x.y.z> [--dry-run]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const version = args.find((arg) => /^\d+\.\d+\.\d+$/.test(arg));
const dryRun = args.includes('--dry-run');
const tag = version ? `v${version}` : '';
const manifestPath = join(root, 'package.json');
const changelogPath = join(root, 'CHANGELOG.md');
const pkg = JSON.parse(readFileSync(manifestPath, 'utf8'));
const changelog = readFileSync(changelogPath, 'utf8');

const payload = ['lib/index.js', 'lib/client.js', 'lib/agent-toolset.js', 'lib/types'];
const payloadStage = [
  'lib/index.js',
  'lib/client.js',
  'lib/agent-toolset.js',
  ':(glob)lib/types/**/*.d.ts',
];

function run(command, commandArgs, options = {}) {
  const output = execFileSync(command, commandArgs, {
    cwd: root,
    encoding: 'utf8',
    stdio: options.stdio ?? 'pipe',
    shell: options.shell ?? process.platform === 'win32',
    maxBuffer: 128 * 1024 * 1024,
  });
  return typeof output === 'string' ? output.trim() : '';
}
function git(...gitArgs) {
  return run('git', gitArgs);
}
function pnpmRun(script) {
  return run('pnpm', ['run', script], { stdio: 'inherit' });
}
function fail(message) {
  console.error(`release: ${message}`);
  process.exit(1);
}
function notesFor(v) {
  const lines = changelog.split(/\r?\n/);
  const escaped = v.replaceAll('.', '\\.');
  const start = lines.findIndex((line) => new RegExp(`^##\\s+\\[?${escaped}\\]?\\b`).test(line));
  if (start < 0) return null;
  const end = lines.findIndex((line, index) => index > start && /^##\s/.test(line));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim();
}
function releaseExists() {
  try {
    run('gh', ['release', 'view', tag]);
    return true;
  } catch (error) {
    if (error.status === 1) return false;
    fail(`could not check GitHub releases: ${error.stderr ?? error.message}`);
  }
}

if (!version) fail('usage: node scripts/release-git.mjs <x.y.z> [--dry-run]');
if (git('status', '--porcelain') !== '') fail('working tree is not clean');
if (git('branch', '--show-current') !== 'main') fail('release from main');
if (git('tag', '--list', tag) !== '') fail(`${tag} already exists locally`);
if (
  git('ls-remote', '--tags', 'origin', tag)
    .split(/\r?\n/)
    .some((line) => line.endsWith(`refs/tags/${tag}`))
) {
  fail(`${tag} already exists on origin`);
}
if (version.localeCompare(pkg.version, undefined, { numeric: true }) <= 0) {
  fail(`new version ${version} must be newer than ${pkg.version}`);
}
const notes = notesFor(version);
if (!notes) fail(`CHANGELOG.md has no "## ${version}" section`);
if (releaseExists()) fail(`GitHub release ${tag} already exists`);

console.log(`release ${tag} from ${pkg.version}`);
console.log(`  commits the payload: ${payload.join(', ')}`);
if (dryRun) {
  console.log('dry run: preflight passed; nothing changed');
  process.exit(0);
}

let tarball = '';
let notesFile = '';
let packDir = '';
try {
  run('npm', ['version', version, '--no-git-tag-version', '--ignore-scripts'], { stdio: 'inherit' });

  pnpmRun('typecheck');
  pnpmRun('test');
  pnpmRun('build');
  pnpmRun('pack:check');

  for (const path of payload) {
    if (!existsSync(join(root, path))) fail(`build did not produce ${path}`);
  }

  // `lib/` is gitignored so source maps and transient chunks stay out; the
  // shipped subset is force-added deliberately, because `main` is the artifact.
  git('add', '--force', ...payloadStage);
  git('add', 'package.json', 'CHANGELOG.md');
  git('commit', '-m', `chore(release): ${version} - GitHub-main distribution`);
  const codeCommit = git('rev-parse', 'HEAD');
  git('tag', '-a', tag, '-m', tag, codeCommit);
  console.log(`  commit ${codeCommit}, tagged ${tag}`);

  // Tag first: the release workflow keys off it, and the GitHub Release below
  // is idempotent when that workflow wins the race.
  git('push', 'origin', tag);
  git('push', 'origin', 'main');

  packDir = mkdtempSync(join(tmpdir(), 'dsh-arya-image-gen-release-'));
  const packOutput = run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', packDir]);
  const packJson = JSON.parse(packOutput.slice(packOutput.indexOf('{'), packOutput.lastIndexOf('}') + 1));
  tarball = join(packDir, (Array.isArray(packJson) ? packJson[0] : Object.values(packJson)[0]).filename);
  const checksum = createHash('sha256').update(readFileSync(tarball)).digest('hex');
  writeFileSync(`${tarball}.sha256`, `${checksum}  ${tarball.split(/[\\/]/).pop()}\n`);
  console.log(`  tarball ${tarball}`);
  console.log(`  sha256 ${checksum}`);

  notesFile = join(packDir, `release-notes-${version}.md`);
  writeFileSync(notesFile, `${notes}\n`);

  if (releaseExists()) {
    run('gh', ['release', 'edit', tag, '--title', tag, '--notes-file', notesFile], { stdio: 'inherit' });
    run('gh', ['release', 'upload', tag, tarball, `${tarball}.sha256`, '--clobber'], { stdio: 'inherit' });
  } else {
    run(
      'gh',
      [
        'release',
        'create',
        tag,
        tarball,
        `${tarball}.sha256`,
        '--verify-tag',
        '--title',
        tag,
        '--notes-file',
        notesFile,
      ],
      { stdio: 'inherit' },
    );
  }

  const remoteTag = git('ls-remote', '--tags', 'origin', tag);
  if (!remoteTag.includes(`refs/tags/${tag}`)) fail(`origin does not serve ${tag}`);
  console.log(`release ${tag} pushed, tarball attached, no npm publish involved`);
} finally {
  if (notesFile && existsSync(notesFile)) rmSync(notesFile, { force: true });
  if (packDir) rmSync(packDir, { recursive: true, force: true });
}