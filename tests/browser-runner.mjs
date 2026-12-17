import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { access, mkdtemp, rm, stat } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

function serveProject() {
  const server = http.createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
      const filePath = path.resolve(projectRoot, `.${pathname}`);
      if (!filePath.startsWith(`${projectRoot}${path.sep}`)) {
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

let server;
try {
  server = await serveProject();
  const { port } = server.address();
  const executable = chromeExecutable();
  const baseUrl = `http://127.0.0.1:${port}`;
  const scenarios = [
    { label: 'Desktop dashboard', file: 'browser.html', width: 1440, height: 1000 },
    { label: 'Phone dashboard', file: 'browser.html', width: 390, height: 844 },
    { label: 'Connection and reconnect', file: 'connect.html', width: 1280, height: 900 },
    { label: 'Production HTML, CSP and Google library', file: 'production.html', width: 1280, height: 900, allowNetwork: true }
  ];
  for (const scenario of scenarios) await runChromeScenario(executable, baseUrl, scenario);
} finally {
  if (server) await new Promise(resolve => server.close(resolve));
}
