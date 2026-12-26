const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { test, expect } = require('@playwright/test');
const { _electron: electron } = require('playwright');
const { collectErrors, saveEvidence } = require('../../../nodejs-frontend/test/e2e/support/evidence');

test('A19 복사한 arm64 DMG 앱을 OS 네트워크 차단 상태에서 기동한다', async () => {
  test.setTimeout(60000);
  test.skip(process.platform !== 'darwin', 'NOT TESTED: macOS sandbox-exec 필요');
  test.skip(process.env.E2E_INSTALLED_OFFLINE !== '1' || !process.env.E2E_INSTALLED_APP_PATH,
    'NOT TESTED: E2E_INSTALLED_OFFLINE=1 및 ignored 복사본의 E2E_INSTALLED_APP_PATH를 명시해야 한다');
  const evidence = path.resolve(__dirname, '../../../.test-temp/feat_162_frontend_desktop_security_update/final-qa/dmg-offline', process.env.E2E_RUN_ID || String(Date.now()));
  fs.mkdirSync(evidence, { recursive: true });
  const applicationPath = fs.realpathSync(path.resolve(process.env.E2E_INSTALLED_APP_PATH));
  const copiedRoot = fs.realpathSync(path.resolve(__dirname, '../../../.test-temp/feat_162_frontend_desktop_security_update/desktop-upgrade/dmg-installed'));
  expect(applicationPath.startsWith(copiedRoot + path.sep), '기존 /Applications 대신 ignored 복사본만 실행').toBe(true);
  const executable = path.join(applicationPath, 'Contents/MacOS/ChatForYou');
  const asar = path.join(applicationPath, 'Contents/Resources/app.asar');
  const hash = () => crypto.createHash('sha256').update(fs.readFileSync(asar)).digest('hex');
  const result = { scope: 'offline-installed-startup-only', networkPolicy: 'deny network-outbound from process launch', asarBefore: hash() };
  const policy = '(version 1) (allow default) (deny network-outbound)';
  const probe = spawnSync('/usr/bin/sandbox-exec', ['-p', policy, process.execPath, '-e', 'const net=require("node:net");const s=net.connect(8443,"127.0.0.1");s.on("connect",()=>{process.exitCode=1;s.destroy();});s.on("error",e=>console.log(e.code));setTimeout(()=>{s.destroy();process.exitCode=2;},2000).unref();'], { encoding: 'utf8' });
  result.guardProbe = { exitCode: probe.status, errorCode: probe.stdout.trim() === 'EPERM' ? 'EPERM' : 'UNKNOWN' };
  saveEvidence(path.join(evidence, 'result.json'), result);
  expect(result.guardProbe).toEqual({ exitCode: 0, errorCode: 'EPERM' });
  const quote = value => "'" + value.replaceAll("'", "'\\''") + "'";
  const wrapper = path.join(evidence, 'guarded-launch.sh');
  fs.writeFileSync(wrapper, '#!/bin/sh\nexec /usr/bin/sandbox-exec -p ' + quote(policy) + ' ' + quote(executable) + ' "$@"\n', { mode: 0o700 });
  const profile = fs.mkdtempSync(path.join(evidence, 'profile-'));
  let application;
  let errors = [];
  try {
    const env = { ...process.env, NODE_ENV: 'production' };
    delete env.ELECTRON_RUN_AS_NODE;
    result.stage = 'launch';
    application = await electron.launch({ executablePath: wrapper, args: ['--user-data-dir=' + profile], env, timeout: 30000 });
    result.stage = 'file-window';
    await expect.poll(() => application.windows().some(page => page.url().startsWith('file:')), { timeout: 15000 }).toBe(true);
    result.stage = 'file-view';
    const page = application.windows().find(page => page.url().startsWith('file:'));
    errors = collectErrors(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.locator('body')).toBeVisible();
    await expect(page.locator('#table, #qrLoginBtn').first()).toBeVisible();
    result.stage = 'runtime';
    result.runtime = await application.evaluate(({ app }) => ({ version: app.getVersion(), electron: process.versions.electron, packaged: app.isPackaged }));
    expect(result.runtime).toEqual({ version: require('../../package.json').version, electron: require('electron/package.json').version, packaged: true });
    await page.screenshot({ path: path.join(evidence, 'startup.png') });
    result.startup = 'PASS';
  } catch (error) {
    result.testOutcome = 'FAIL';
    result.startup = 'UNVERIFIED';
    result.errorType = error.name;
    result.errorCode = { launch: 'E2E_DMG_LAUNCH_ERROR', 'file-window': 'E2E_DMG_FILE_WINDOW_UNOBSERVED', 'file-view': 'E2E_DMG_FILE_VIEW_ASSERTION', runtime: 'E2E_DMG_RUNTIME_ASSERTION' }[result.stage] || 'E2E_DMG_UNKNOWN';
    result.acceptanceRecommendation = result.stage === 'file-window' ? 'NOT TESTED: OS 네트워크 차단 조건에서 15초 내 file: 창 미관측' : '판정 보류: 해당 단계 실패 원인 확인 필요';
    throw error;
  } finally {
    if (application) await application.close();
    fs.rmSync(profile, { recursive: true, force: true });
    result.profileRemaining = fs.existsSync(profile);
    result.asarAfter = hash();
    if (result.asarAfter !== result.asarBefore) result.acceptanceRecommendation = 'FAIL: 앱 artifact 변경';
    saveEvidence(path.join(evidence, 'result.json'), result);
    saveEvidence(path.join(evidence, 'console-errors.json'), errors);
    expect(result.asarAfter).toBe(result.asarBefore);
  }
});
