const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const { baseURL, authPath, backendAvailable } = require('./runtime');
const { configureRuntime } = require('./configure-runtime');

function fail(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function toLocalQrUrl(qrUrl, frontendUrl = baseURL) {
  const frontend = new URL(frontendUrl);
  const qr = new URL(qrUrl);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(frontend.hostname)
      || !['http:', 'https:'].includes(frontend.protocol)
      || !['http:', 'https:'].includes(qr.protocol)) {
    throw fail('E2E_QR_URL_INVALID');
  }
  // QR에 들어 있는 경로와 세션 쿼리는 유지하고 로컬 프론트 origin만 적용한다.
  const target = new URL(frontend.origin);
  target.pathname = qr.pathname;
  target.search = qr.search;
  return target.href;
}

async function openQrInChrome(page) {
  const responsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname.endsWith('/login/qr/create') && response.status() === 200;
  });
  await page.goto(baseURL + '/login/qr/qrlogin.html');
  const response = await responsePromise;
  const payload = await response.json();
  if (typeof payload?.data?.qrUrl !== 'string') throw fail('E2E_QR_RESPONSE_INVALID');
  const target = toLocalQrUrl(payload.data.qrUrl);
  await new Promise((resolve, reject) => {
    // 세션 URL은 명령 출력이나 파일에 남기지 않고 직접 인자로만 전달한다.
    const child = spawn('open', ['-a', 'Google Chrome', target], { stdio: 'ignore' });
    child.once('error', () => reject(fail('E2E_QR_BROWSER_OPEN_FAILED')));
    child.once('exit', code => code === 0 ? resolve() : reject(fail('E2E_QR_BROWSER_OPEN_FAILED')));
  });
}

/** 사람이 로그인한 상태만 무시 목록에 저장하며 자격증명은 읽거나 출력하지 않는다. */
async function login() {
  if (!await backendAvailable()) throw fail('E2E_BACKEND_UNREACHABLE');
  const stateVariable = process.argv.includes('--second') ? 'E2E_STORAGE_STATE_2' : 'E2E_STORAGE_STATE';
  authPath(stateVariable);
  const browser = await chromium.launch({ headless: false });
  try {
    const context = await browser.newContext();
    await configureRuntime(context);
    const page = await context.newPage();
    if (process.argv.includes('--qr')) {
      await openQrInChrome(page);
      console.log('열린 Google Chrome에서 직접 QR 인증을 완료해 주세요. Chromium은 앱의 인증 완료를 기다립니다.');
    } else {
      await page.goto(baseURL + '/login/chatlogin.html');
      console.log('열린 Chromium에서 직접 로그인해 주세요. Google이 자동화 브라우저 로그인을 거부하면 --qr을 사용해 주세요.');
    }
    await page.waitForFunction(() => Boolean(localStorage.getItem('access_token')), null, { timeout: 600000 });
    const state = await context.storageState({ indexedDB: true });
    const target = authPath(stateVariable);
    fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
    const flags = fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_NOFOLLOW;
    const fd = fs.openSync(authPath(stateVariable), flags, 0o600);
    try {
      const entry = fs.fstatSync(fd);
      if (!entry.isFile() || entry.nlink !== 1) throw fail('E2E_AUTH_PATH_INVALID');
      fs.fchmodSync(fd, 0o600);
      fs.ftruncateSync(fd);
      fs.writeFileSync(fd, JSON.stringify(state));
    } finally {
      fs.closeSync(fd);
    }
    console.log('로그인 상태를 무시 목록의 로컬 파일에 저장했습니다.');
  } finally {
    await browser.close();
  }
}

function reportFailure(error) {
  const knownCodes = new Set(['E2E_BACKEND_UNREACHABLE', 'E2E_QR_URL_INVALID', 'E2E_QR_RESPONSE_INVALID', 'E2E_QR_BROWSER_OPEN_FAILED']);
  const code = error?.name === 'TimeoutError' ? 'E2E_LOGIN_TIMEOUT'
    : knownCodes.has(error?.code) ? error.code : 'E2E_LOGIN_FAILED';
  // Playwright 예외 메시지에는 URL이나 세션 쿼리가 들어갈 수 있으므로 출력하지 않는다.
  console.error(code);
  process.exitCode = 1;
}

if (require.main === module) login().catch(reportFailure);

module.exports = { toLocalQrUrl, reportFailure };
