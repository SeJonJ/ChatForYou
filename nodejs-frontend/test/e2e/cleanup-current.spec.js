const crypto = require('crypto');
const path = require('path');
const { test, expect, configureRuntime } = require('./support/fixtures');
const { authPath, artifactDir } = require('./support/runtime');
const { cleanupRoom } = require('./support/rooms');
const { saveEvidence } = require('./support/evidence');

test('W8 지정한 테스트 방 하나의 정상 UI 정리', async ({ browser }) => {
  const name = process.env.E2E_CLEANUP_ROOM;
  test.skip(!name, '명시적으로 지정한 실패 실행만 정리');
  expect(name).toMatch(/^e2e162-game-\d+-[a-f0-9]{6}$/);
  const password = crypto.createHash('sha256').update(name).digest('hex').slice(0, 16);
  const context = await browser.newContext({ storageState: authPath(), viewport: { width: 1280, height: 900 } });
  context.setDefaultTimeout(10000);
  const result = { remaining: [name], stage: 'open-roomlist' };
  try {
    await configureRuntime(context);
    const page = await context.newPage();
    Object.assign(result, await cleanupRoom(page, name, password), { stage: 'deleted' });
    expect(result.remaining).toEqual([]);
  } catch (error) {
    result.errorType = error.name;
    throw error;
  } finally {
    await context.close();
    result.openContexts = browser.contexts().length;
    saveEvidence(path.join(artifactDir, 'runs', name, 'cleanup-confirmed.json'), result);
  }
});
