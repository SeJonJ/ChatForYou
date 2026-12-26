const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('node:url');
const { test, expect } = require('@playwright/test');
const { _electron: electron } = require('playwright');
const { collectErrors, saveEvidence, newErrors } = require('../../../nodejs-frontend/test/e2e/support/evidence');

const appRoot = path.resolve(__dirname, '../..');
const runLabel = process.env.E2E_BASELINE === '1' ? 'baseline' : 'after';
const evidenceRoot = path.resolve(appRoot, '../.test-temp/feat_162_frontend_desktop_security_update');
const artifactDir = path.join(evidenceRoot, runLabel, 'desktop', 'runs', process.env.E2E_RUN_ID || String(Date.now()));
let profileDir;
let application;
let page;
let errors;

test.describe('macOS 데스크톱 기준선과 회귀', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    test.skip(process.platform !== 'darwin', 'NOT TESTED: macOS 실행 환경이 필요합니다.');
    fs.mkdirSync(artifactDir, { recursive: true });
    profileDir = fs.mkdtempSync(path.join(artifactDir, 'profile-'));
    const env = { ...process.env, NODE_ENV: 'development' };
    delete env.SAGE_CYCLE_STEM;
    delete env.ELECTRON_RUN_AS_NODE;
    application = await electron.launch({
      executablePath: require('electron'),
      args: [appRoot, '--user-data-dir=' + profileDir],
      env,
      timeout: 30000
    });
    await expect.poll(() => application.windows().some(window => window.url().startsWith('file:')), { timeout: 20000 }).toBe(true);
    page = application.windows().find(window => window.url().startsWith('file:'));
    errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
  });

  test.afterAll(async () => {
    try {
      if (errors) {
        saveEvidence(path.join(artifactDir, 'console-errors.json'), errors);
        if (process.env.E2E_BASELINE !== '1') {
          const baseline = path.join(evidenceRoot, 'baseline/desktop/console-errors.json');
          expect(newErrors(errors, baseline), '기준선에 없는 데스크톱 오류').toEqual([]);
        }
      }
    } finally {
      if (application) await application.close();
      if (profileDir) fs.rmSync(profileDir, { recursive: true, force: true });
    }
  });

  test('D1 앱의 로그인 또는 방 목록 화면이 로드된다', async () => {
    await expect(page).toHaveURL(/file:\/\/.*\/templates\/.*\.html/);
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('#table, #qrLoginBtn').first()).toBeVisible();
    await page.screenshot({ path: path.join(artifactDir, 'startup.png') });
  });

  test('D2 preload API는 노출하고 Node 전역은 숨긴다', async () => {
    const api = await page.evaluate(() => ({
      exposed: !!window.electronAPI,
      getAppVersion: typeof window.electronAPI?.getAppVersion,
      getPlatform: typeof window.electronAPI?.getPlatform,
      update: typeof window.electronAPI?.update?.getInfo,
      downloadFile: typeof window.electronAPI?.downloadFile,
      require: typeof window.require,
      process: typeof window.process
    }));
    fs.writeFileSync(path.join(artifactDir, 'preload.json'), JSON.stringify(api, null, 2));
    expect(api).toEqual({
      exposed: true,
      getAppVersion: 'function',
      getPlatform: 'function',
      update: 'function',
      downloadFile: 'function',
      require: 'undefined',
      process: 'undefined'
    });
  });

  test('D3 실제 webPreferences에 샌드박스와 격리가 적용된다', async () => {
    const preferences = await application.evaluate(({ BrowserWindow }) => {
      const main = BrowserWindow.getAllWindows().find(window => !window.webContents.getURL().startsWith('devtools:'));
      const actual = main.webContents.getLastWebPreferences();
      return {
        sandbox: actual.sandbox,
        contextIsolation: actual.contextIsolation,
        nodeIntegration: actual.nodeIntegration,
        webSecurity: actual.webSecurity
      };
    });
    fs.writeFileSync(path.join(artifactDir, 'web-preferences.json'), JSON.stringify(preferences, null, 2));
    expect(preferences).toEqual({ sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true });
  });

  const probeEnabled = process.env.E2E_DISPLAY_API_PROBE === '1';
  const apiProbe = probeEnabled ? test : test.skip;
  apiProbe('D4 진단: 사용자 동작 getDisplayMedia API probe, 제품 버튼 흐름 제외', probeEnabled ? {} : {
    annotation: { type: 'NOT TESTED', description: 'E2E_DISPLAY_API_PROBE=1 명시적 opt-in 필요. Electron39 API 거부 진단이며 제품 화면 공유 검사는 별도다.' }
  }, async () => {
    await page.evaluate(() => {
      window.__e2eCaptureResult = null;
      const button = document.createElement('button');
      button.id = 'e2e-display-capture';
      button.textContent = 'E2E 화면 공유 확인';
      button.style.cssText = 'position:fixed;top:8px;left:8px;z-index:2147483647';
      button.addEventListener('click', async () => {
        const context = { userActivation: navigator.userActivation.isActive, secureContext: window.isSecureContext };
        try {
          const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
          const tracks = stream.getVideoTracks();
          window.__e2eCaptureResult = {
            status: 'success',
            videoTrackCount: tracks.length,
            live: tracks.every(track => track.readyState === 'live'),
            ...context
          };
          stream.getTracks().forEach(track => track.stop());
        } catch (error) {
          window.__e2eCaptureResult = { status: 'error', name: error.name, message: error.message, ...context };
        }
      });
      document.body.appendChild(button);
    });
    await page.locator('#e2e-display-capture').click();
    let result;
    try {
      await page.waitForFunction(() => window.__e2eCaptureResult !== null, null, { timeout: 15000 });
      result = await page.evaluate(() => window.__e2eCaptureResult);
    } catch {
      result = { status: 'pending', name: 'TimeoutError', message: '화면 선택 또는 OS 권한 응답을 15초 안에 받지 못했습니다.' };
    } finally {
      await page.locator('#e2e-display-capture').evaluate(button => button.remove()).catch(() => {});
    }
    result.scope = 'renderer-api-probe';
    result.productFlowTested = false;
    fs.writeFileSync(path.join(artifactDir, 'screen-share.json'), JSON.stringify(result, null, 2));
    expect(result.status, JSON.stringify(result)).toBe('success');
    expect(result.videoTrackCount).toBeGreaterThan(0);
    expect(result.live).toBe(true);
  });

  test('D5 실제 window.open 자식 창도 샌드박스·격리를 유지한다', async () => {
    const target = pathToFileURL(path.join(appRoot, 'src/templates/login/chatlogin.html')).href;
    await page.evaluate(url => {
      const link = document.createElement('button');
      link.id = 'e2e-child-window'; link.textContent = '자식 창 검사';
      link.addEventListener('click', () => { window.__e2eChildOpenReturned = Boolean(window.open(url, 'e2e-child')); });
      link.style.cssText = 'position:fixed;top:8px;left:8px;z-index:2147483647';
      document.body.appendChild(link);
    }, target);
    await page.locator('#e2e-child-window').click();
    await expect.poll(() => application.windows().filter(window => window.url() === target).length, { timeout: 10000 }).toBe(1);
    const child = application.windows().find(window => window.url() === target);
    try {
      await child.waitForLoadState('domcontentloaded');
      const renderer = await child.evaluate(() => ({ require: typeof window.require, process: typeof window.process, preload: !!window.electronAPI }));
      const actual = await application.evaluate(({ BrowserWindow }, url) => {
        const window = BrowserWindow.getAllWindows().find(window => window.webContents.getURL() === url);
        const prefs = window.webContents.getLastWebPreferences();
        return { sandbox: prefs.sandbox, contextIsolation: prefs.contextIsolation, nodeIntegration: prefs.nodeIntegration, webSecurity: prefs.webSecurity };
      }, child.url());
      saveEvidence(path.join(artifactDir, 'child-window.json'), { renderer, actual });
      // 자식 창에 privileged preload를 추가하는 계약은 없으며 보안 설정 상속만 검사한다.
      expect(renderer).toMatchObject({ require: 'undefined', process: 'undefined' });
      expect(actual).toEqual({ sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true });
    } finally {
      await child.close();
      await page.locator('#e2e-child-window').evaluate(link => link.remove());
    }
  });
});
