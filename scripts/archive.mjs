// Build a portable ZIP on the target OS and verify the exact archive before upload.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extractFile, listPackage } from '@electron/asar';

const run = (binary, args, opts = {}) => execFileSync(binary, args, {
  encoding: 'utf8', timeout: 120_000, ...opts
});
const mac = process.platform === 'darwin';
const arch = process.arch;
assert(mac ? ['arm64', 'x64'].includes(arch) : process.platform === 'win32' && arch === 'x64');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const folder = 'BasketDesktop-' + process.platform + '-' + arch;
const filename = 'BasketDesktop-' + (mac ? 'macOS' : 'Windows') + '-' + arch + '-v' + pkg.version + '.zip';
const zip = path.resolve('dist', filename);
const temp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'basketdesktop-'));

function verifyPayload(asar) {
  const manifest = JSON.parse(extractFile(asar, 'package.json'));
  for (const key of ['name', 'main', 'version']) assert.equal(manifest[key], pkg[key], key);
  const expected = new Set(['package.json']);
  for (const root of ['src', 'assets']) {
    for (const item of fs.readdirSync(root, { recursive: true })) {
      const file = path.join(root, item);
      if (!fs.statSync(file).isFile()) continue;
      // ASAR walks directories using the host separator. Normalize only for the file list.
      const name = file.split(path.sep).join('/');
      assert(fs.readFileSync(file).equals(extractFile(asar, file)), name);
      expected.add(name);
    }
  }
  for (const item of listPackage(asar)) {
    const name = item.split(path.sep).join('/').replace(/^\/+/, '');
    assert(expected.has(name) || ['assets', 'assets/sprites', 'src'].includes(name), name);
  }
  console.log('PAYLOAD_OK', manifest.version, expected.size);
}

function verifyMac(app, executable) {
  const actual = run('lipo', ['-archs', executable]).trim();
  assert.equal(actual, arch === 'arm64' ? 'arm64' : 'x86_64');
  run('codesign', ['--verify', '--deep', '--strict', app]);
  const frameworks = path.join(app, 'Contents', 'Frameworks');
  const helpers = fs.readdirSync(frameworks).filter(f => f.endsWith('.app')).map(f => path.join(frameworks, f));
  assert(helpers.length > 0);
  for (const target of [app, ...helpers]) {
    const plist = run('codesign', ['-d', '--entitlements', ':-', target], { stdio: ['ignore', 'pipe', 'ignore'] });
    for (const key of ['allow-jit', 'disable-library-validation']) {
      assert(plist.replace(/\s/g, '').includes('<key>com.apple.security.cs.' + key + '</key><true/>'), key);
    }
  }
  const minimum = run('plutil', ['-extract', 'LSMinimumSystemVersion', 'raw', '-o', '-', path.join(app, 'Contents/Info.plist')]).trim();
  console.log('MAC_SIGNATURE_OK', actual, 'macOS', minimum, 'helpers', helpers.length);
}

try {
  fs.rmSync(zip, { force: true });
  console.log('Creating and extracting', filename);
  if (mac) {
    run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', path.join('dist', folder), zip]);
    run('ditto', ['-x', '-k', zip, temp]);
  } else {
    run('tar.exe', ['-a', '-cf', zip, '-C', 'dist', folder]);
    run('tar.exe', ['-xf', zip, '-C', temp]);
  }
  console.log('Checking archive', fs.statSync(zip).size, 'bytes');
  const extracted = path.join(temp, folder);
  const app = path.join(extracted, 'BasketDesktop.app');
  const executable = mac ? path.join(app, 'Contents/MacOS/BasketDesktop') : path.join(extracted, 'BasketDesktop.exe');
  const asar = mac ? path.join(app, 'Contents/Resources/app.asar') : path.join(extracted, 'resources/app.asar');
  assert(fs.readFileSync('DEMARRER.txt').equals(fs.readFileSync(path.join(extracted, 'DEMARRER.txt'))));
  verifyPayload(asar);
  if (mac) verifyMac(app, executable);

  // The smoke test writes its frame only once the renderer has reported that the game is ready.
  const args = ['--smoke-test', '--user-data-dir=' + path.join(temp, 'user')];
  // Use the software renderer on GitHub's virtual Apple Silicon display only.
  // Normal launches and local tests keep Electron's default graphics settings.
  if (mac && arch === 'arm64' && process.env.GITHUB_ACTIONS === 'true') {
    args.push('--disable-gpu');
    console.log('Virtual Apple Silicon display: software rendering');
  }
  const env = { ...process.env, BASKET_SMOKE_DIR: temp };
  console.log('Launching extracted app', filename);
  // A helper process can keep stdout open after the main app has stopped.
  // Write into files and bound the lifetime of the test process itself.
  const out = path.join(temp, 'direct.log');
  const err = path.join(temp, 'direct.err');
  const outFd = fs.openSync(out, 'w');
  const errFd = fs.openSync(err, 'w');
  try {
    run(executable, args, {
      env, timeout: 45_000, killSignal: 'SIGKILL', stdio: ['ignore', outFd, errFd]
    });
  } catch (error) {
    console.error(fs.readFileSync(err, 'utf8').slice(-2000));
    throw error;
  } finally {
    fs.closeSync(outFd);
    fs.closeSync(errFd);
  }
  const stdout = fs.readFileSync(out, 'utf8');
  const image = fs.readFileSync(path.join(temp, 'electron-smoke.png'));
  assert.equal(image.readUInt32BE(0), 0x89504e47);
  assert(image.readUInt32BE(16) > 0 && image.readUInt32BE(20) > 0);
  console.log('SMOKE_OK', filename, stdout.trim());
  if (mac) {
    console.log('Launching with macOS LaunchServices');
    const log = path.join(temp, 'launch.log');
    run('open', ['-n', '-W', '--stdout', log, '--stderr', path.join(temp, 'launch.err'), app, '--args', ...args], { timeout: 45_000, killSignal: 'SIGKILL' });
    assert(fs.readFileSync(log, 'utf8').includes('SMOKE_OK'));
    console.log('LAUNCH_SERVICES_OK');
  }
  console.log('ZIP_OK', filename, fs.statSync(zip).size);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
