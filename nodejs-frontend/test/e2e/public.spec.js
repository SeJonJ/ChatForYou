/* global RoomPopup */
const fs = require('fs');
const path = require('path');
const { test, expect, configureRuntime } = require('./support/fixtures');
const { baseURL, isBaseline, artifactRoot, artifactDir, authPath, hasAuth, backendAvailable } = require('./support/runtime');
const { collectErrors, saveEvidence, newErrors } = require('./support/evidence');
const { openRoomList } = require('./support/rooms');

async function capture(page, name) {
  fs.mkdirSync(artifactDir, { recursive: true });
  const mask = page.locator('#qr-code-area');
  await page.screenshot({ path: path.join(artifactDir, name + '.png'), mask: [mask] });
}

function assertConsole(errors, name) {
  saveEvidence(path.join(artifactDir, name + '-console.json'), errors);
  if (!isBaseline) {
    expect(newErrors(errors, path.join(artifactRoot, 'baseline/web', name + '-console.json')), '기준선에 없는 웹 오류').toEqual([]);
  }
}

async function requireBackend() {
  test.skip(!await backendAvailable(), 'NOT TESTED: E2E_BACKEND_UNREACHABLE. 로컬 백엔드 기동이 필요합니다.');
}

/** DOM 참조뿐 아니라 실행 버전·CSS 응답·DOMContentLoaded 뒤 플러그인 등록을 검사한다. */
async function assertLibrarySupply(page, usesBootstrap) {
  const supply = await page.evaluate(async () => {
    const scripts = [...document.scripts].map(script => script.getAttribute('src')).filter(Boolean);
    const styles = [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => link.getAttribute('href'));
    const css = styles.find(href => href === 'static/vendor/bootstrap/css/bootstrap.min.css');
    let cssStatus = null;
    let cssVersion = null;
    if (css) {
      const response = await fetch(new URL(css, document.baseURI));
      cssStatus = response.status;
      cssVersion = (await response.text()).match(/Bootstrap\s+v([\d.]+)/)?.[1] || null;
    }
    return {
      jquery: window.jQuery?.fn.jquery,
      bootstrap: window.bootstrap?.Modal.VERSION,
      plugins: { modal: typeof window.jQuery?.fn.modal, tab: typeof window.jQuery?.fn.tab, tooltip: typeof window.jQuery?.fn.tooltip },
      scripts, styles, cssStatus, cssVersion,
    };
  });
  expect(supply.jquery).toBe('3.7.1');
  expect(supply.scripts).toContain('static/vendor/jquery/jquery.min.js');
  if (usesBootstrap) {
    expect(supply.bootstrap).toBe('5.3.8');
    expect(supply.scripts).toContain('static/vendor/bootstrap/js/bootstrap.bundle.min.js');
    expect(supply.styles).toContain('static/vendor/bootstrap/css/bootstrap.min.css');
    expect(supply.cssStatus).toBe(200);
    expect(supply.cssVersion).toBe('5.3.8');
    expect(supply.plugins).toEqual({ modal: 'function', tab: 'function', tooltip: 'function' });
  } else {
    expect(supply.bootstrap).toBeUndefined();
    expect(supply.cssStatus).toBeNull();
  }
  return supply;
}

for (const screen of [
  { name: 'login', url: '/login/chatlogin.html', selector: '#googleOauth' },
  { name: 'qrlogin', url: '/login/qr/qrlogin.html', selector: '#qr-code-area' },
  { name: 'qrscan', url: '/login/qr/qrscan.html', selector: '#firebaseui-auth-container' }
]) {
  test('W1 로그인 화면 ' + screen.name, async ({ page }) => {
    await requireBackend();
    const errors = collectErrors(page);
    try {
      await page.goto(baseURL + screen.url);
      await expect(page.locator(screen.selector)).toBeVisible();
      const version = await page.evaluate(() => window.jQuery?.fn.jquery);
      expect(version).toBeTruthy();
      if (!isBaseline) saveEvidence(path.join(artifactDir, screen.name + '-supply.json'), await assertLibrarySupply(page, screen.name === 'login'));
      if (screen.name === 'qrlogin') await expect(page.locator('#qr-code-area img:visible')).toBeVisible();
      await capture(page, screen.name);
    } finally {
      assertConsole(errors, screen.name);
    }
  });
}

test('W2 방 목록 모달·비밀번호 표시·공지·입력 오류 토스트', async ({ browser }) => {
  await requireBackend();
  test.skip(!hasAuth(), 'NOT TESTED: test:e2e:login으로 사용자 로그인이 필요합니다.');
  const context = await browser.newContext({ storageState: authPath(), viewport: { width: 1280, height: 900 } });
  await configureRuntime(context);
  const page = await context.newPage();
  const errors = collectErrors(page);
  try {
    await openRoomList(page);
    if (!isBaseline) {
      saveEvidence(path.join(artifactDir, 'roomlist-supply.json'), await assertLibrarySupply(page, true));
    }
    await capture(page, 'roomlist');
    await page.locator('[data-bs-target="#roomModal"]').click();
    await expect(page.locator('#roomModal')).toBeVisible();
    await page.locator('#modalRoomPwd').fill('e2e162-test-room');
    await page.locator('#roomModal .input-group-text').click();
    await expect(page.locator('#modalRoomPwd')).toHaveAttribute('type', 'text');
    await page.locator('#roomModal .input-group-text').click();
    await expect(page.locator('#modalRoomPwd')).toHaveAttribute('type', 'password');
    // 입력 검증만 호출하여 서버에 방을 만들지 않고 앱의 오류 토스트를 확인한다.
    await page.evaluate(() => RoomPopup.createRoom());
    await expect(page.locator('.toastify').first()).toBeVisible();
    await capture(page, 'roomlist-modal');
    await page.locator('#roomModal .btn-close').click();
    await expect(page.locator('#roomModal')).toBeHidden();
    await page.locator('#showUpdatesButton').click();
    await expect(page.locator('#updateHistoryModal')).toBeVisible();
  } finally {
    try { assertConsole(errors, 'roomlist'); }
    finally { await context.close(); }
  }
});
