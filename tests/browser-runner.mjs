import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { access, appendFile, cp, mkdtemp, rm, stat } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPages } from '../scripts/build-pages.mjs';

const projectRoot = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png'
};

function chromeExecutable() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const absoluteCandidates = process.platform === 'darwin' ? [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium'
  ] : [];
  for (const candidate of absoluteCandidates) if (existsSync(candidate)) return candidate;
  for (const command of ['google-chrome', 'chromium', 'chromium-browser']) {
    const found = spawnSync('which', [command], { encoding: 'utf8' });
    if (found.status === 0) return found.stdout.trim();
  }
  throw new Error('Chrome/Chromium not found. Set CHROME_BIN to its executable path.');
}

function serveProject(releases) {
  let shellOffline = false;
  let selectedRelease = 'initial';
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const pathname = decodeURIComponent(url.pathname);
      if (pathname === '/__TEST_RELEASE__') {
        const version = url.searchParams.get('version');
        if (!releases.has(version)) {
          response.writeHead(400).end('Unknown test release');
          return;
        }
        selectedRelease = version;
        response.writeHead(200).end();
        return;
      }
      if (pathname === '/__TEST_OFFLINE__') {
        shellOffline = true;
        response.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Shell requests disabled');
        return;
      }
      if (shellOffline && pathname.startsWith('/site/')) {
        response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Simulated shell outage');
        return;
      }
      const isSite = pathname.startsWith('/site/');
      const basePath = isSite ? releases.get(selectedRelease) : projectRoot;
      const relative = isSite ? pathname.slice('/site/'.length) : pathname.slice(1);
      const filePath = path.resolve(basePath, relative);
      if (!filePath.startsWith(`${basePath}${path.sep}`)) {
        response.writeHead(403).end('Forbidden');
        return;
      }
      const fileStat = await stat(filePath);
      if (!fileStat.isFile()) throw new Error('Not a file');
      response.writeHead(200, {
        'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      createReadStream(filePath).pipe(response);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function decodeHtmlText(value) {
  return value.replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
}

function parseSummary(html, label) {
  const match = html.match(/<pre id="test-results"[^>]*>([\s\S]*?)<\/pre>/i);
  if (!match) throw new Error(`${label}: test result element not found`);
  const summary = JSON.parse(decodeHtmlText(match[1]));
  if (!summary || !Number.isInteger(summary.passed) || summary.passed < 1 || summary.failed !== 0) {
    throw new Error(`${label}: ${JSON.stringify(summary, null, 2)}`);
  }
  return summary;
}

async function runChromeScenario(executable, baseUrl, scenario) {
  const profile = await mkdtemp(path.join(tmpdir(), 'job-tracker-chrome-'));
  const args = [
    '--headless=new', '--disable-gpu', '--disable-extensions', '--disable-background-networking',
    '--disable-dev-shm-usage', '--no-first-run', '--force-device-scale-factor=1',
    `--user-data-dir=${profile}`, `--window-size=${scenario.width},${scenario.height}`,
    '--virtual-time-budget=10000', '--dump-dom', `${baseUrl}/tests/${scenario.file}`
  ];
  if (!scenario.allowNetwork) args.push('--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1');
  if (process.env.CI) args.unshift('--no-sandbox');

  try {
    const html = await new Promise((resolve, reject) => {
      const child = spawn(executable, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      const timeout = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error(`${scenario.label}: Chrome timed out`));
      }, 20000);
      child.stdout.on('data', chunk => { stdout += chunk; });
      child.stderr.on('data', chunk => { stderr += chunk; });
      child.once('error', reject);
      child.once('close', code => {
        clearTimeout(timeout);
        if (code === 0) resolve(stdout);
        else reject(new Error(`${scenario.label}: Chrome exited ${code}\n${stderr.slice(-2000)}`));
      });
    });
    const summary = parseSummary(html, scenario.label);
    console.log(`${scenario.label}: ${summary.passed} passed, 0 failed`);
  } finally {
    await rm(profile, { recursive: true, force: true });
  }
}

async function runRealTimeChromeScenario(executable, baseUrl, scenario) {
  const profile = await mkdtemp(path.join(tmpdir(), 'job-tracker-chrome-realtime-'));
  const args = [
    '--headless=new', '--disable-gpu', '--disable-extensions', '--disable-background-networking',
    '--disable-dev-shm-usage', '--no-first-run', '--force-device-scale-factor=1',
    `--user-data-dir=${profile}`, `--window-size=${scenario.width},${scenario.height}`,
    '--remote-debugging-port=0', 'about:blank'
  ];
  if (!scenario.allowNetwork) args.push('--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1');
  if (process.env.CI) args.unshift('--no-sandbox');

  let child;
  let socket;
  try {
    child = spawn(executable, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    const browserWebSocket = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error(`${scenario.label}: DevTools did not start\n${stderr.slice(-2000)}`)), 15000);
      child.stderr.on('data', chunk => {
        stderr += chunk;
        const match = stderr.match(/DevTools listening on (ws:\/\/\S+)/);
        if (match) {
          clearTimeout(timeout);
          resolve(match[1]);
        }
      });
      child.once('error', error => {
        clearTimeout(timeout);
        reject(error);
      });
    });

    socket = new WebSocket(browserWebSocket);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', () => reject(new Error(`${scenario.label}: DevTools socket failed`)), { once: true });
    });
    let nextId = 0;
    const pending = new Map();
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (!message.id || !pending.has(message.id)) return;
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    });
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

    const { targetId } = await send('Target.createTarget', { url: `${baseUrl}/tests/${scenario.file}` });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Runtime.enable', {}, sessionId);
    const deadline = Date.now() + 15000;
    let summary;
    while (Date.now() < deadline) {
      const evaluation = await send('Runtime.evaluate', {
        expression: 'window.__PWA_RESULTS__ || null', returnByValue: true
      }, sessionId);
      if (evaluation.result?.value) {
        summary = evaluation.result.value;
        break;
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (!summary || !Number.isInteger(summary.passed) || summary.passed < 1 || summary.failed !== 0) {
      throw new Error(`${scenario.label}: ${JSON.stringify(summary || { error: 'No test result' }, null, 2)}`);
    }
    console.log(`${scenario.label}: ${summary.passed} passed, 0 failed`);
  } finally {
    socket?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill('SIGKILL');
      await new Promise(resolve => child.once('close', resolve));
    }
    await rm(profile, { recursive: true, force: true });
  }
}

let server;
const pages = await mkdtemp(path.join(tmpdir(), 'job-tracker-pages-test-'));
try {
  const releases = new Map(['initial', 'second', 'third'].map(version => [version, path.join(pages, version)]));
  const source = path.join(pages, 'source');
  await cp(path.join(projectRoot, 'site'), source, { recursive: true });
  await buildPages(releases.get('initial'), source);
  for (const version of ['second', 'third']) {
    await appendFile(path.join(source, 'assets/styles.css'), `\n:root { --tracker-release-test: ${version}; }\n`);
    await buildPages(releases.get(version), source);
  }
  server = await serveProject(releases);
  const { port } = server.address();
  const executable = chromeExecutable();
  const baseUrl = `http://127.0.0.1:${port}`;
  const scenarios = [
    { label: 'Desktop dashboard', file: 'browser.html', width: 1440, height: 1000 },
    { label: 'Phone dashboard', file: 'browser.html', width: 390, height: 844 },
    { label: 'Narrow phone dashboard', file: 'dashboard-narrow.html', width: 600, height: 800 },
    { label: 'Follow-up Radar', file: 'followups.html', width: 1440, height: 1000 },
    { label: 'Phone Follow-up Radar', file: 'followups.html', width: 390, height: 844 },
    { label: 'Topbar actions', file: 'topbar.html', width: 1440, height: 1000 },
    { label: 'Phone topbar actions', file: 'topbar.html', width: 390, height: 844 },
    { label: 'Narrow phone topbar actions', file: 'topbar-narrow.html', width: 800, height: 900 },
    { label: 'Quick Action dialogs', file: 'actions-ui.html', width: 1440, height: 1000 },
    { label: 'Phone Quick Action dialogs', file: 'actions-ui.html', width: 390, height: 844 },
    { label: 'Quick Action production integration', file: 'actions-integration.html', width: 1280, height: 900 },
    { label: 'Connection and reconnect', file: 'connect.html', width: 1280, height: 900 },
    { label: 'Remembered browser reconnect', file: 'remember.html', width: 390, height: 844 },
    { label: 'Silent reconnect fallback', file: 'remember.html?fail=1', width: 390, height: 844 },
    { label: 'CSS release refresh in a connected session', file: 'remember.html?release=1', width: 390, height: 844 },
    { label: 'Production HTML, CSP and Google library', file: 'production.html', width: 1280, height: 900, allowNetwork: true },
    { label: 'PWA shell and offline fallback', file: 'pwa.html', width: 390, height: 844, realTime: true }
  ];
  for (const scenario of scenarios) {
    if (scenario.realTime) await runRealTimeChromeScenario(executable, baseUrl, scenario);
    else await runChromeScenario(executable, baseUrl, scenario);
  }
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
  await rm(pages, { recursive: true, force: true });
}
