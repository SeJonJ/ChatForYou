const { expect } = require('@playwright/test');

/** 실제 게임 요청·설정·정답 제출을 통해 결과 모달까지 진행한다. */
async function playGame(leaderPage, partnerPage, capture = async () => {}, progress = () => {}) {
  let leader = leaderPage;
  let partner = partnerPage;
  await leader.locator('.floating-game-canvas button').click();
  await expect(leader.locator('#subjectModal')).toBeVisible();
  await leader.locator('#gameTip-tab').click();
  await expect(leader.locator('#gameTip')).toHaveClass(/active/);
  await capture(leader, 'game-tips');
  await leader.locator('#gameSubject-tab').click();
  await capture(leader, 'game-subject');
  for (let round = 1; round <= 3; round++) {
    progress({ round, stage: 'title-selection' });
    await expect(leader.locator('#titleButtonContainer .title-btn').first()).toBeVisible({ timeout: 30000 });
    await leader.locator('#titleButtonContainer .title-btn').first().click();
    const subject = leader.locator('#subjectButtonContainer .subject-btn').first();
    await expect(subject).toBeVisible({ timeout: 30000 });
    const answer = await subject.getAttribute('data-subject');
    await subject.click();
    progress({ round, stage: 'subject-selected' });
    if (round === 1) {
      await leader.locator('#readyBtn').click();
      await expect(partner.locator('#gameRequestModal')).toBeVisible({ timeout: 15000 });
      await capture(partner, 'game-request');
      await partner.locator('#acceptGameRequest').click();
      await expect(partner.locator('#subjectModal')).toBeVisible();
      await partner.locator('#readyBtn').click();
    }
    await expect(leader.locator('#startBtn')).toBeEnabled();
    await leader.locator('#startBtn').click();
    progress({ round, stage: 'game-start-requested' });
    await expect(leader.locator('#catchMindCanvas')).toBeVisible();
    await expect(partner.locator('#catchMindCanvas')).toBeVisible();
    progress({ round, stage: 'canvas-visible' });
    const canvas = await leader.locator('#mycanvas').boundingBox();
    await leader.mouse.move(canvas.x + 30, canvas.y + 30);
    await leader.mouse.down();
    await leader.mouse.move(canvas.x + 100, canvas.y + 80, { steps: 5 });
    await leader.mouse.up();
    await capture(leader, 'game-canvas-round-' + round);
    // 음성 인식 실패 시 앱이 제공하는 텍스트 입력 전환을 그대로 기다린다.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (await partner.locator('#quickAnswerContainer').isVisible()) break;
      await expect(partner.locator('#answerBtn')).toBeEnabled({ timeout: 12000 });
      await partner.locator('#answerBtn').click();
      await expect.poll(async () => await partner.locator('#quickAnswerContainer').isVisible()
        || await partner.locator('#answerBtn').isEnabled(), { timeout: 12000 }).toBe(true);
    }
    await expect(partner.locator('#quickAnswerInput')).toBeVisible();
    await partner.locator('#quickAnswerInput').fill(answer);
    await partner.locator('#quickAnswerInput').press('Enter');
    progress({ round, stage: 'answer-submitted' });
    if (round < 3) {
      await expect(partner.locator('#subjectModal')).toBeVisible({ timeout: 15000 });
      [leader, partner] = [partner, leader];
    }
  }
  await expect(leader.locator('#gameResultsModal')).toBeVisible({ timeout: 15000 });
  await expect(partner.locator('#gameResultsModal')).toBeVisible({ timeout: 15000 });
  progress({ stage: 'results-visible' });
  await capture(leader, 'game-results');
  await leader.locator('#gameResultsModal .close, #gameResultsModal .btn-close').click();
  await expect(leader.locator('#gameResultsModal')).toBeHidden();
}

module.exports = { playGame };
