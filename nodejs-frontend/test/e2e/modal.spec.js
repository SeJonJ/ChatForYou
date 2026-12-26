/* global showConnectionFailModal, ws, participants, userId */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { test, expect, configureRuntime } = require('./support/fixtures');
const { artifactDir, artifactRoot, isBaseline, authPath, hasAuth, backendAvailable } = require('./support/runtime');
const { createRoom, enterRoom, cleanupRunRoom } = require('./support/rooms');
const { collectErrors, saveEvidence, newErrors } = require('./support/evidence');

async function reloadAndReconnect(page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.jQuery && (window.jQuery('#reconnectModal').is(':visible')
    || (typeof ws !== 'undefined' && ws?.readyState === WebSocket.OPEN)));
  if (await page.locator('#reconnectModal').isVisible()) await page.locator('#reconnectModalBtn').click();
  await expect(page.locator('#reconnectModal')).toBeHidden();
  await page.waitForFunction(() => typeof ws !== 'undefined' && ws?.readyState === WebSocket.OPEN
    && typeof userId !== 'undefined' && userId && typeof participants !== 'undefined' && participants[userId]?.rtcPeer);
}

test('W4 정상 재연결 후 새 문서의 첫 연결 실패 모달 닫힘 규칙', async ({ browser }) => {
  test.setTimeout(120000);
  test.skip(!await backendAvailable() || !hasAuth(), 'NOT TESTED: 로컬 HTTPS 백엔드와 로그인 필요');
  const name = 'e2e162-modal-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
  const password = crypto.createHash('sha256').update(name).digest('hex').slice(0, 16);
  const output = path.join(artifactDir, 'runs', name);
  fs.mkdirSync(output, { recursive: true });
  const context = await browser.newContext({ storageState: authPath(), permissions: ['camera', 'microphone'], viewport: { width: 1280, height: 900 } });
  context.setDefaultTimeout(15000);
  await configureRuntime(context);
  const page = await context.newPage();
  const errors = collectErrors(page);
  const result = { completedModes: [], cleanup: { remaining: [] } };
  try {
    result.creationAttempted = true;
    await createRoom(page, name, password);
    await enterRoom(page, name, password);
    for (const dismissible of [false, true]) {
      await reloadAndReconnect(page);
      await page.evaluate(value => showConnectionFailModal({ dismissible: value, message: 'E2E 닫힘 확인' }), dismissible);
      const modal = page.locator('#connectionFailModal');
      const close = modal.locator('.modal-header .close, .modal-header .btn-close');
      await expect(modal).toBeVisible();
      if (dismissible) await expect(close).toBeVisible();
      else await expect(close).toBeHidden();
      await page.screenshot({ path: path.join(output, dismissible ? 'dismissible.png' : 'static.png') });
      await page.keyboard.press('Escape');
      if (dismissible) {
        await expect(modal).toBeHidden();
        await page.evaluate(() => showConnectionFailModal({ dismissible: true }));
        await close.click();
        await expect(modal).toBeHidden();
        await page.evaluate(() => showConnectionFailModal({ dismissible: true }));
      } else await expect(modal).toBeVisible();
      await modal.click({ position: { x: 2, y: 2 } });
      if (dismissible) await expect(modal).toBeHidden();
      else await expect(modal).toBeVisible();
      result.completedModes.push(dismissible ? 'dismissible' : 'static');
    }
  } catch (error) {
    result.errorType = error.name;
    throw error;
  } finally {
    test.setTimeout(150000);
    await page.screenshot({ path: path.join(output, 'final-state.png') }).catch(() => {});
    saveEvidence(path.join(output, 'result.json'), result);
    if (result.creationAttempted) {
      try { result.cleanup = await cleanupRunRoom(context, [page], name, password); }
      catch { result.cleanup = { remaining: [name], reason: '앱 UI 정리 실패' }; }
    }
    saveEvidence(path.join(output, 'result.json'), result);
    saveEvidence(path.join(output, 'console.json'), errors);
    await context.close();
    result.cleanup.openContexts = browser.contexts().length;
    saveEvidence(path.join(output, 'result.json'), result);
    if (!isBaseline) expect(newErrors(errors, path.join(artifactRoot, 'baseline/web/runs/e2e162-modal-1793983035368-9d2f78/console.json'))).toEqual([]);
  }
});
