/* global shareView */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { test, expect, configureRuntime } = require('./support/fixtures');
const { apiURL, artifactDir, artifactRoot, isBaseline, authPath, hasAuth, backendAvailable } = require('./support/runtime');
const { createRoom, enterRoom, cleanupRunRoom } = require('./support/rooms');
const { collectErrors, saveEvidence, newErrors } = require('./support/evidence');
const { mediaSnapshot } = require('./support/media');
const { playGame } = require('./support/game');

test('W3·W5–W8 실제 방·2인 미디어·화면 공유·게임·정리', async ({ browser }) => {
  test.setTimeout(300000);
  test.skip(!await backendAvailable() || !hasAuth() || !hasAuth('E2E_STORAGE_STATE_2'), 'NOT TESTED: 로컬 HTTPS 백엔드와 두 로그인 상태 필요');
  const name = 'e2e162-web-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
  const password = crypto.createHash('sha256').update(name).digest('hex').slice(0, 16);
  const result = { api: apiURL, completed: [], cleanup: { remaining: [] } };
  const archive = path.join(artifactDir, 'runs', name + '.json');
  const screenshotDir = path.join(artifactDir, 'runs', name);
  fs.mkdirSync(screenshotDir, { recursive: true });
  const capture = (page, label) => page.screenshot({ path: path.join(screenshotDir, label + '.png') });
  const contexts = [];
  const pages = [];
  const errors = [];
  result.network = [];
  try {
    for (const storageState of [authPath(), authPath('E2E_STORAGE_STATE_2')]) {
      const context = await browser.newContext({ storageState, permissions: ['camera', 'microphone'], viewport: { width: 1280, height: 900 } });
      context.setDefaultTimeout(15000);
      contexts.push(context);
      await configureRuntime(context);
      const page = await context.newPage();
      pages.push(page);
      errors.push(collectErrors(page));
      const requests = new Map();
      page.on('request', request => {
        if (new URL(request.url()).origin === new URL(apiURL).origin) requests.set(request, Date.now());
      });
      page.on('response', response => {
        const request = response.request();
        if (requests.has(request) && result.network.length < 100) {
          const pathname = new URL(request.url()).pathname.replace(/[a-f0-9]{8}-[a-f0-9-]{27,}/gi, '[id]');
          result.network.push({ method: request.method(), path: pathname, status: response.status(), elapsedMs: Date.now() - requests.get(request) });
        }
      });
    }
    const [first, second] = pages;
    await test.step('W3 테스트 비밀방 생성과 실제 입장·설정 모달', async () => {
      result.stage = 'W3';
      result.created = true;
      await createRoom(first, name, password);
      await enterRoom(first, name, password);
      await first.locator('#userSetting').click();
      await expect(first.locator('#userSettingsModal')).toBeVisible();
      await capture(first, 'user-settings');
      await first.locator('#userSettingsModal .close, #userSettingsModal .btn-close').click();
      await expect(first.locator('#userSettingsModal')).toBeHidden();
      await first.locator('#userSetting').click();
      await first.locator('#userSettingsModal .modal-footer button').click();
      await expect(first.locator('#userSettingsModal')).toBeHidden();
      result.completed.push('W3');
      saveEvidence(path.join(artifactDir, 'meeting-result.json'), result);
    });
    await test.step('W6 양방향 원격 live 트랙과 실제 새 프레임', async () => {
      result.stage = 'W6';
      await enterRoom(second, name, password);
      for (const page of pages) {
        await expect.poll(async () => (await mediaSnapshot(page)).remoteLive, { timeout: 45000 }).toBeGreaterThan(0);
        const initial = (await mediaSnapshot(page)).framesDecoded;
        await expect.poll(async () => (await mediaSnapshot(page)).framesDecoded, { timeout: 15000 }).toBeGreaterThan(initial);
      }
      result.completed.push('W6');
      result.media = await Promise.all(pages.map(mediaSnapshot));
      await capture(first, 'two-participants');
      saveEvidence(path.join(artifactDir, 'meeting-result.json'), result);
    });
    await test.step('W7 제품 화면 공유 버튼·송신 트랙·상대 새 프레임·복귀', async () => {
      result.stage = 'W7';
      const before = (await mediaSnapshot(second)).framesDecoded;
      await first.locator('#screenShareBtn').click();
      await expect.poll(async () => (await mediaSnapshot(first)).senderIsScreen, { timeout: 15000 }).toBe(true);
      result.captureSettings = await first.evaluate(() => {
        const settings = shareView.getVideoTracks()[0].getSettings();
        return { displaySurface: settings.displaySurface || null, width: settings.width, height: settings.height };
      });
      expect(result.captureSettings.displaySurface).toMatch(/^(monitor|window|browser)$/);
      await capture(first, 'screen-sharing');
      await expect.poll(async () => (await mediaSnapshot(second)).framesDecoded, { timeout: 15000 }).toBeGreaterThan(before);
      await first.locator('#screenShareBtn').click();
      await expect.poll(async () => (await mediaSnapshot(first)).senderIsScreen).toBe(false);
      result.completed.push('W7');
    });
    if (process.env.E2E_SKIP_GAME !== '1') await test.step('W5 실제 게임 요청부터 서버 결과 모달까지', async () => {
      result.stage = 'W5';
      await playGame(first, second, capture);
      result.completed.push('W5');
    });
  } catch (error) {
    result.errorType = error.name;
    throw error;
  } finally {
    test.setTimeout(360000);
    if (pages[0] && !pages[0].isClosed()) await capture(pages[0], 'final-state').catch(() => {});
    saveEvidence(path.join(artifactDir, 'meeting-result.json'), result);
    saveEvidence(archive, result);
    if (pages[0] && result.created) {
      try { result.cleanup = await cleanupRunRoom(contexts[0], pages, name, password); result.completed.push('W8'); }
      catch { result.cleanup = { remaining: [name], reason: '앱 UI 정리 실패' }; }
    }
    saveEvidence(path.join(artifactDir, 'meeting-result.json'), result);
    saveEvidence(archive, result);
    saveEvidence(path.join(artifactDir, 'meeting-console.json'), errors.flat());
    saveEvidence(path.join(screenshotDir, 'console-errors.json'), errors.flat());
    await Promise.all(contexts.map(context => context.close()));
    result.cleanup.openContexts = browser.contexts().length;
    saveEvidence(archive, result);
    if (!isBaseline) expect(newErrors(errors.flat(), path.join(artifactRoot, 'baseline/web/meeting-console.json')), '기준선에 없는 회의실 오류').toEqual([]);
  }
});
