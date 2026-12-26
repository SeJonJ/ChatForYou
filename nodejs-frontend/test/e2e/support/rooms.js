const { baseURL } = require('./runtime');

async function openRoomList(page) {
  await page.addInitScript(origin => {
    if (window.location.origin === origin) sessionStorage.setItem('hideAnnouncement', 'true');
  }, new URL(baseURL).origin);
  const loaded = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/chat/room/list') && response.request().method() === 'GET');
  await page.goto(baseURL);
  const response = await loaded;
  if (!response.ok()) throw new Error('E2E_ROOM_LIST_REQUEST_FAILED');
  await page.locator('#table').waitFor({ state: 'visible' });
  await page.locator('#roomTableBody').waitFor({ state: 'attached' });
  await page.waitForFunction(() => typeof window.RoomPopup?.handleCreateRoom === 'function');
  const close = page.locator('#announcementModal [data-bs-dismiss="modal"]').first();
  if (await close.isVisible()) await close.click();
}

async function createRoom(page, roomName, roomPassword) {
  if (!roomName.startsWith('e2e162-')) throw new Error('테스트 접두사가 없는 방은 생성하지 않습니다.');
  await openRoomList(page);
  await page.locator('[data-bs-target="#roomModal"]').click();
  await page.locator('#modalRoomName').fill(roomName);
  await page.locator('#modalRoomPwd').fill(roomPassword);
  await page.locator('#modalMaxUserCnt').fill('2');
  await page.locator('#modalSecret').check();
  const validity = await page.locator('#modalCreateRoomForm').evaluate(form => ({ valid: form.checkValidity(), invalid: [...form.querySelectorAll(':invalid')].map(input => input.id) }));
  if (!validity.valid) throw new Error('E2E_ROOM_FORM_INVALID:' + validity.invalid.join(','));
  // 브라우저가 실제 라우팅 쿠키를 받은 뒤 따르는 중간 redirect와 최종 응답을 구분한다.
  const request = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/chat/room')
    && response.request().method() === 'POST' && (response.status() < 300 || response.status() >= 400), { timeout: 15000 });
  const [response] = await Promise.all([request, page.locator('#modalCreateRoomBtn').click()]);
  if (!response.ok()) {
    const body = await response.json().catch(() => ({}));
    const code = typeof body.code === 'string' && /^[A-Z0-9_]+$/.test(body.code) ? body.code : 'UNKNOWN';
    throw new Error('E2E_ROOM_CREATE_HTTP_' + response.status() + '_' + code);
  }
  await page.getByRole('link', { name: roomName, exact: true }).waitFor({ state: 'visible' });
}

async function enterRoom(page, roomName, roomPassword) {
  await openRoomList(page);
  await page.getByRole('link', { name: roomName, exact: true }).click();
  await page.locator('#enterPwd').fill(roomPassword);
  await page.locator('#enterRoomBtn').click();
  await page.waitForURL(/\/room\/kurentoroom\.html\?roomId=/);
  await page.locator('#room').waitFor({ state: 'visible' });
}

/** 이번 실행에서 만든 방 하나만 앱 UI를 통해 삭제한다. */
async function cleanupRoom(page, roomName, roomPassword) {
  if (!roomName.startsWith('e2e162-')) throw new Error('테스트 접두사가 없는 방의 정리를 거부합니다.');
  await openRoomList(page);
  const row = page.locator('#roomTableBody tr').filter({ has: page.getByRole('link', { name: roomName, exact: true }) });
  if (await row.count() === 0) return { remaining: [] };
  // visible 은 fade 시작에도 참이므로 shown 이후 채워야 모달 초기화가 입력을 지우지 않는다.
  const shown = page.locator('#validatePwdModal').evaluate(element => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      window.jQuery(element).off('shown.bs.modal', handler);
      reject(new Error('E2E_CLEANUP_PASSWORD_MODAL_TIMEOUT'));
    }, 5000);
    const handler = () => { clearTimeout(timeout); resolve(true); };
    window.jQuery(element).one('shown.bs.modal', handler);
  }));
  await row.locator('.configRoomBtn').click();
  await shown;
  await page.locator('#validatePwd').fill(roomPassword);
  await page.waitForFunction(() => document.getElementById('configRoomBtn').getAttribute('aria-disabled') === 'false');
  await page.locator('#configRoomBtn').click();
  await page.locator('#roomConfigModal').waitFor({ state: 'visible' });
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#deleteRoomBtn').click();
  await page.getByRole('link', { name: roomName, exact: true }).waitFor({ state: 'hidden' });
  return { remaining: [] };
}

/** 모달에 가로막힌 실패도 정상 닫기·퇴장을 시도하고 별도 방 목록에서 정리한다. */
async function cleanupRunRoom(context, pages, roomName, roomPassword) {
  const actions = [];
  const cleanupPage = await context.newPage();
  cleanupPage.setDefaultTimeout(5000);
  try {
    for (const page of [...pages].reverse()) {
      if (page.isClosed()) continue;
      const dismiss = page.locator('#gameResultsModal [data-dismiss="modal"], #gameResultsModal [data-bs-dismiss="modal"], #rejectGameRequest, #exitBtn').filter({ visible: true }).first();
      if (await dismiss.isVisible().catch(() => false)) {
        await dismiss.click({ timeout: 2000 }).then(() => actions.push('modal-dismissed')).catch(() => actions.push('modal-dismiss-unavailable'));
      }
      const leave = page.locator('#button-leave');
      if (await leave.isVisible().catch(() => false)) {
        await leave.click({ timeout: 2000 }).then(() => actions.push('leave-clicked')).catch(() => actions.push('leave-obstructed'));
      }
      await page.close();
    }
    const result = await cleanupRoom(cleanupPage, roomName, roomPassword);
    return { ...result, actions, strategy: 'separate-roomlist-page' };
  } finally {
    await cleanupPage.close();
  }
}

module.exports = { openRoomList, createRoom, enterRoom, cleanupRoom, cleanupRunRoom };
