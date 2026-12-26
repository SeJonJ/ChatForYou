const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { test, expect } = require('@playwright/test');
const { _electron: electron, chromium } = require('playwright');
const { baseURL, apiURL, authPath, hasAuth, backendAvailable, captureArgs } = require('../../../nodejs-frontend/test/e2e/support/runtime');
const { configureRuntime } = require('../../../nodejs-frontend/test/e2e/support/configure-runtime');
const { createRoom, enterRoom, cleanupRoom } = require('../../../nodejs-frontend/test/e2e/support/rooms');
const { mediaSnapshot } = require('../../../nodejs-frontend/test/e2e/support/media');
const { collectErrors, saveEvidence } = require('../../../nodejs-frontend/test/e2e/support/evidence');

const appRoot = path.resolve(__dirname, '../..');
const stage = process.env.E2E_BASELINE === '1' ? 'baseline' : 'after';
const productRoot = path.resolve(appRoot, '../.test-temp/feat_162_frontend_desktop_security_update', stage, 'desktop-product');

test('실제 데스크톱 방 입장 후 화면 공유 버튼과 상대 프레임 수신', async () => {
  test.setTimeout(150000);
  test.skip(process.platform !== 'darwin', 'NOT TESTED: macOS 필요');
  test.skip(!await backendAvailable() || !hasAuth() || !hasAuth('E2E_STORAGE_STATE_2'), 'NOT TESTED: 로컬 백엔드와 두 로그인 상태 필요');
  const roomName = 'e2e162-desktop-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
  const artifactDir = path.join(productRoot, 'runs', roomName);
  fs.mkdirSync(artifactDir, { recursive: true });
  const profileDir = fs.mkdtempSync(path.join(artifactDir, 'profile-'));
  const password = crypto.createHash('sha256').update(roomName).digest('hex').slice(0, 16);
  const result = { scope: 'product-screen-share-button', webApi: apiURL, desktopTransport: '기존 동기화 local config의 HTTP 8080', roomCreated: false, desktopEntered: false, beforeMedia: null, capture: 'NOT TESTED' };
  const archive = path.join(artifactDir, 'result.json');
  result.captureAutomation = 'fake-device/fake-ui 플래그 조건';
  result.manualPickerTested = false;
  let browser;
  let application;
  let web;
  let desktop;
  let errors = [];
  let webErrors = [];
  try {
    browser = await chromium.launch({ headless: true, args: captureArgs });
    const context = await browser.newContext({ storageState: authPath(), permissions: ['camera', 'microphone'], viewport: { width: 1280, height: 900 } });
    context.setDefaultTimeout(15000);
    await configureRuntime(context);
    web = await context.newPage();
    webErrors = collectErrors(web);
    const started = new Map();
    result.network = [];
    web.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname.endsWith('/chat/room') && request.method() === 'POST') started.set(request, Date.now());
    });
    web.on('response', response => {
      const request = response.request();
      if (started.has(request)) result.network.push({ method: 'POST', path: '/chat/room', status: response.status(), elapsedMs: Date.now() - started.get(request) });
    });
    result.stage = 'web-create';
    saveEvidence(path.join(artifactDir, 'result.json'), result);
    result.roomCreationAttempted = true;
    await createRoom(web, roomName, password);
    result.roomCreated = true;
    result.stage = 'web-enter';
    saveEvidence(path.join(artifactDir, 'result.json'), result);
    await enterRoom(web, roomName, password);
    result.stage = 'desktop-launch';
    saveEvidence(path.join(artifactDir, 'result.json'), result);
    application = await electron.launch({
      executablePath: require('electron'),
      args: [appRoot, ...captureArgs, '--user-data-dir=' + profileDir],
      env: { ...process.env, NODE_ENV: 'development' }
    });
    await expect.poll(() => application.windows().some(page => page.url().startsWith('file:')), { timeout: 20000 }).toBe(true);
    desktop = application.windows().find(page => page.url().startsWith('file:'));
    desktop.setDefaultTimeout(15000);
    await desktop.setViewportSize({ width: 1280, height: 900 });
    errors = collectErrors(desktop);
    const state = JSON.parse(fs.readFileSync(authPath('E2E_STORAGE_STATE_2'), 'utf8'));
    const origin = state.origins.find(row => row.origin === new URL(baseURL).origin);
    if (!origin) throw new Error('E2E_DESKTOP_AUTH_ORIGIN_MISSING');
    await desktop.addInitScript(({ entries, allowedRoot }) => {
      if (window.location.protocol !== 'file:' || !decodeURIComponent(window.location.pathname).startsWith(allowedRoot)) return;
      for (const entry of entries) localStorage.setItem(entry.name, entry.value);
      sessionStorage.setItem('hideAnnouncement', 'true');
    }, { entries: origin.localStorage, allowedRoot: appRoot + '/src/templates/' });
    await desktop.reload();
    result.stage = 'desktop-enter';
    saveEvidence(path.join(artifactDir, 'result.json'), result);
    await expect(desktop.getByRole('link', { name: roomName, exact: true })).toBeVisible({ timeout: 20000 });
    await desktop.getByRole('link', { name: roomName, exact: true }).click();
    await desktop.locator('#enterPwd').fill(password);
    await desktop.locator('#enterRoomBtn').click();
    await expect(desktop).toHaveURL(/\/room\/kurentoroom\.html\?roomId=/);
    await expect(desktop.locator('#room')).toBeVisible();
    result.desktopEntered = true;
    result.stage = 'two-peer-media';
    saveEvidence(path.join(artifactDir, 'result.json'), result);
    await expect.poll(async () => (await mediaSnapshot(desktop)).remoteLive, { timeout: 45000 }).toBeGreaterThan(0);
    await expect.poll(async () => (await mediaSnapshot(web)).remoteLive, { timeout: 45000 }).toBeGreaterThan(0);
    await expect.poll(async () => (await mediaSnapshot(desktop)).framesDecoded, { timeout: 15000 }).toBeGreaterThan(0);
    await expect.poll(async () => (await mediaSnapshot(web)).framesDecoded, { timeout: 15000 }).toBeGreaterThan(0);
    result.beforeMedia = { web: await mediaSnapshot(web), desktop: await mediaSnapshot(desktop) };
    await desktop.locator('#screenShareBtn').click();
    const startingFrames = (await mediaSnapshot(web)).framesDecoded;
    try {
      await expect.poll(async () => (await mediaSnapshot(desktop)).senderIsScreen, { timeout: 15000 }).toBe(true);
      result.screenSettings = await desktop.evaluate(() => {
        const settings = shareView.getVideoTracks()[0].getSettings();
        return { displaySurface: settings.displaySurface || null, width: settings.width, height: settings.height };
      });
      expect(result.screenSettings.displaySurface).toMatch(/^(monitor|window|browser)$/);
      await expect.poll(async () => (await mediaSnapshot(web)).framesDecoded, { timeout: 15000 }).toBeGreaterThan(startingFrames);
      result.capture = 'PASS';
      result.afterMedia = { web: await mediaSnapshot(web), desktop: await mediaSnapshot(desktop) };
      await desktop.locator('#screenShareBtn').click();
      await expect.poll(async () => (await mediaSnapshot(desktop)).senderIsScreen).toBe(false);
    } catch {
      result.capture = 'FAIL';
      result.afterMedia = { web: await mediaSnapshot(web), desktop: await mediaSnapshot(desktop) };
    }
    saveEvidence(path.join(artifactDir, 'console-errors.json'), { desktop: errors, web: webErrors });
    await desktop.screenshot({ path: path.join(artifactDir, 'product-screen-share.png') });
    expect(result.capture, '실제 제품 화면 공유 버튼 결과는 로컬 요약 JSON에 기록').toBe('PASS');
  } catch (error) {
    result.errorType = error.name;
    throw error;
  } finally {
    if (web && !web.isClosed()) await web.screenshot({ path: path.join(artifactDir, 'web-final.png') }).catch(() => {});
    if (desktop && !desktop.isClosed()) await desktop.screenshot({ path: path.join(artifactDir, 'desktop-final.png') }).catch(() => {});
    saveEvidence(path.join(artifactDir, 'result.json'), result);
    saveEvidence(archive, result);
    saveEvidence(path.join(productRoot, 'result.json'), result);
    if (desktop && !desktop.isClosed()) {
      if (await desktop.locator('#button-leave').isVisible().catch(() => false)) await desktop.locator('#button-leave').click().catch(() => {});
    }
    if (application) await application.close();
    if (web && !web.isClosed()) {
      if (await web.locator('#button-leave').isVisible().catch(() => false)) await web.locator('#button-leave').click().catch(() => {});
      if (result.roomCreationAttempted) {
        try { result.cleanup = await cleanupRoom(web, roomName, password); }
        catch { result.cleanup = { remaining: [roomName], reason: '앱 UI 정리 실패' }; }
      }
    }
    saveEvidence(path.join(artifactDir, 'result.json'), result);
    saveEvidence(archive, result);
    saveEvidence(path.join(productRoot, 'result.json'), result);
    saveEvidence(path.join(artifactDir, 'desktop-console.json'), errors);
    saveEvidence(path.join(artifactDir, 'web-console.json'), webErrors);
    if (browser) await browser.close();
    fs.rmSync(profileDir, { recursive: true, force: true });
    result.cleanup = { ...result.cleanup, openBrowserContexts: browser ? browser.contexts().length : 0, profileRemaining: fs.existsSync(profileDir) };
    saveEvidence(archive, result);
  }
});
