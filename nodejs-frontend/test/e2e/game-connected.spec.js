const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { test, expect, configureRuntime } = require('./support/fixtures');
const { apiURL, artifactDir, authPath, hasAuth, backendAvailable } = require('./support/runtime');
const { createRoom, enterRoom, cleanupRunRoom } = require('./support/rooms');
const { collectErrors, saveEvidence } = require('./support/evidence');
const { playGame } = require('./support/game');

test('W5·W8 Python 연결 상태의 실제 2인 게임과 독립 정리', async ({ browser }, testInfo) => {
  test.setTimeout(240000);
  test.skip(process.env.E2E_CONNECTED_GAME !== '1', 'NOT TESTED: 실제 LLM 호출을 허용한 명시적 게임 실행만 진행');
  expect(await backendAvailable(), '로컬 HTTPS 백엔드 연결').toBe(true);
  expect(hasAuth() && hasAuth('E2E_STORAGE_STATE_2'), '두 계정 인증 상태').toBe(true);
  const name = 'e2e162-game-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
  const password = crypto.createHash('sha256').update(name).digest('hex').slice(0, 16);
  const directory = path.join(artifactDir, 'runs', name);
  const result = {
    classification: 'Node 도구 갱신 후·라이브러리/Electron 갱신 전 Python 연결 게임 기준선',
    node: process.version,
    vite: require('vite/package.json').version,
    api: apiURL,
    retries: testInfo.retry,
    completed: [], network: [], progress: [], cleanup: { remaining: [name] }
  };
  const contexts = [];
  const pages = [];
  const errors = [];
  let failure;
  const write = () => saveEvidence(path.join(directory, 'result.json'), result);
  const capture = (page, label) => page.screenshot({ path: path.join(directory, label + '.png') });
  fs.mkdirSync(directory, { recursive: true });
  try {
    for (const storageState of [authPath(), authPath('E2E_STORAGE_STATE_2')]) {
      const context = await browser.newContext({ storageState, permissions: ['camera', 'microphone'], viewport: { width: 1280, height: 900 } });
      contexts.push(context);
      context.setDefaultTimeout(15000);
      await configureRuntime(context);
      const page = await context.newPage();
      pages.push(page);
      errors.push(collectErrors(page));
      const starts = new Map();
      page.on('request', request => {
        if (new URL(request.url()).origin === new URL(apiURL).origin) starts.set(request, Date.now());
      });
      page.on('response', response => {
        const request = response.request();
        if (!starts.has(request) || result.network.length >= 150) return;
        result.network.push({ method: request.method(), path: new URL(request.url()).pathname.replace(/[a-f0-9]{8}-[a-f0-9-]{27,}/gi, '[id]'), status: response.status(), elapsedMs: Date.now() - starts.get(request) });
        write();
      });
    }
    result.stage = 'create-room'; write();
    result.created = true;
    await createRoom(pages[0], name, password);
    for (const page of pages) await enterRoom(page, name, password);
    // 실제 데이터 채널 준비 전 요청을 보내면 참여 요청을 놓칠 수 있다.
    result.stage = 'participants-ready'; write();
    await expect.poll(() => pages[0].locator('#participants .participant').count(), { timeout: 30000 }).toBeGreaterThan(1);
    await capture(pages[0], 'two-participants');
    result.stage = 'game'; write();
    await playGame(pages[0], pages[1], capture, step => { result.progress.push(step); write(); });
    result.completed.push('W5');
  } catch (error) {
    result.errorType = error.name;
    failure = error;
    throw error;
  } finally {
    // 본 검사 실패 후에도 정리에 별도 시간을 할당한다.
    test.setTimeout(testInfo.duration + 45000);
    for (let index = 0; index < pages.length; index++) {
      if (!pages[index].isClosed()) await capture(pages[index], 'final-state-' + index).catch(() => {});
    }
    if (result.created && contexts[0]) {
      try {
        result.cleanup = await cleanupRunRoom(contexts[0], pages, name, password);
        result.completed.push('W8');
      } catch (error) {
        result.cleanup = { remaining: [name], errorType: error.name, reason: '정상 앱 UI 정리 실패' };
      }
    }
    saveEvidence(path.join(directory, 'console-errors.json'), errors.flat());
    await Promise.all(contexts.map(context => context.close()));
    result.cleanup.openContexts = browser.contexts().length;
    write();
    if (!failure) expect(result.cleanup.remaining, '이번 실행의 잔여 테스트 방').toEqual([]);
  }
});
