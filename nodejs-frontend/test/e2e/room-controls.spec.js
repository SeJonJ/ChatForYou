const { test, expect } = require('./support/fixtures');
const { baseURL } = require('./support/runtime');

const CONTROL_IDS = [
  'screenShareBtn', 'videoBtn', 'audioBtn', 'subtitleBtn',
  'recordingStartBtn', 'recordingStopBtn', 'userSetting'
];
const COLUMN_RATIO = 1 / 12;
const MOBILE_COLUMN_WIDTH = 48;

// 배치만 확인하므로 스크립트를 꺼서 로그인·백엔드 없이 회의실 화면을 연다.
test.use({ javaScriptEnabled: false });

for (const width of [1280, 800, 390]) {
  test('회의실 상단 버튼 그림이 실제로 그려지는 크기를 가진다 ' + width + 'px', async ({ page }) => {
    // 외부 글꼴·스타일 서버의 지연이 배치 검사를 실패시키지 않게 로컬 요청만 허용한다.
    await page.route(url => url.origin !== new URL(baseURL).origin, route => route.abort());
    await page.setViewportSize({ width, height: 900 });
    await page.goto(baseURL + '/room/kurentoroom.html');
    for (const id of CONTROL_IDS) {
      const button = page.locator('#' + id);
      await expect.soft(button, id + ' 표시').toBeVisible({ timeout: 1000 });
      if (await button.count() === 0) {
        continue;
      }
      // 패딩만 남고 그림 크기가 0이어도 toBeVisible과 click은 통과하므로 패딩을 뺀 크기를 잰다.
      const drawn = await button.evaluate(image => {
        const style = getComputedStyle(image);
        return {
          loaded: image.complete && image.naturalWidth > 0,
          opacity: Number(style.opacity),
          width: image.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
          height: image.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
          column: image.getBoundingClientRect().width,
          row: image.parentElement.clientWidth
        };
      });
      expect.soft(drawn.loaded, id + ' 이미지 로드').toBe(true);
      expect.soft(drawn.opacity, id + ' 투명도').toBeGreaterThan(0);
      expect.soft(drawn.width, id + ' 그림 폭').toBeGreaterThanOrEqual(16);
      expect.soft(drawn.height, id + ' 그림 높이').toBeGreaterThanOrEqual(16);
      const column = width >= 768 ? drawn.row * COLUMN_RATIO : MOBILE_COLUMN_WIDTH;
      expect.soft(Math.abs(drawn.column - column), id + ' 열 폭 차이').toBeLessThanOrEqual(1);
    }
  });
}
