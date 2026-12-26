// @vitest-environment node
import { afterEach, describe, test, vi } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const frontendRoot = path.resolve(import.meta.dirname, '..');
const sourcePath = process.env.CATCH_MIND_TEST_SOURCE || path.join(frontendRoot, 'static/js/rtc/catchMind.js');
const source = fs.readFileSync(sourcePath, 'utf8');
const jquery = fs.readFileSync(require.resolve('jquery'), 'utf8');
const quotaMessage = '개발자의 API 사용 한도가 소진되어 게임을 실행할 수 없습니다. 죄송합니다.';
const temporaryMessage = '요청이 일시적으로 제한되어 게임을 시작할 수 없습니다. 잠시 후 다시 시도해 주세요.';
const secret = '<b>synthetic-provider-secret</b>';
const windows = [];

afterEach(() => {
    for (const window of windows.splice(0)) window.close();
});

/** 실제 classic 스크립트와 jQuery 이벤트를 실행하고 외부 I/O만 관측한다. */
function fixture(round = 1) {
    const dom = new JSDOM(`<!doctype html><body>
        <div id="subjectModal"><div id="titleButtonContainer"></div><div id="subjectButtonContainer"></div></div>
        <input id="nickName_ld"><input id="maxGameCount">
        <button id="readyBtn" disabled>ready</button><button id="startBtn" hidden disabled>start</button>
        <button id="exitBtn"></button><button id="answerBtn"></button>
        <button id="acceptGameRequest"></button><div id="gameRequestModal"></div>
        <div id="gameSubject"></div><div id="gameTip"></div>
        <button id="gameSubject-tab"></button><button id="gameTip-tab"></button>
        <div id="loadingIndicator"></div><div id="progress-container"></div>
        <div id="readyUser"></div><div id="loadingUser"></div><div id="roundIndicator"></div>
        <div id="maxClearCount"></div><div id="catchMindCanvas"></div>
    </body>`, { url: 'https://fixture.invalid/chatforyou/', runScripts: 'outside-only' });
    const window = dom.window;
    windows.push(window);
    window.eval(jquery);
    const $ = window.jQuery;
    const requests = [];
    const modalCalls = [];
    const toast = vi.fn(() => ({ showToast: vi.fn() }));
    const send = vi.fn();
    const spinner = { active: false, init: vi.fn(), initByOption: vi.fn() };
    spinner.start = vi.fn(() => { spinner.active = true; });
    spinner.stop = vi.fn(() => { spinner.active = false; });
    window.console = { log: vi.fn(), error: vi.fn(), warn: vi.fn() };
    window.__CONFIG__ = { API_BASE_URL: 'https://api.fixture.invalid' };
    window.isMobile = () => false;
    window.roomId = 'synthetic-room';
    window.userId = 'synthetic-user';
    window.participants = { self: {}, peer: {} };
    window.spinnerOpt = spinner;
    window.Toastify = toast;
    window.dataChannel = { sendMessage: send };
    window.ajax = window.ajaxToJson = (url, method, async, data, success, error) => {
        requests.push({ url, method, data, success, error });
    };
    $.fn.modal = function (action) {
        modalCalls.push({ id: this.attr('id'), action });
        if (action === 'show') this.addClass('show').trigger('shown.bs.modal');
        if (action === 'hide') this.removeClass('show');
        return this;
    };
    $.fn.tab = function () { return this; };
    window.eval(`${source}\nwindow.fixtureGame = catchMind;`);
    const game = window.fixtureGame;
    game.currentGameRound = round;
    game.nickName = 'synthetic-leader';
    game.startTimer = vi.fn();
    game.showRoundSubject = vi.fn();
    game.canvas = { width: 640, height: 480 };
    game.ctx = { clearRect: vi.fn() };
    game.initClickEvent();
    const open = () => $('#subjectModal').modal('show');
    const titles = () => requests.at(-1).success({ data: { titles: ['동물', '과일'] } });
    const chooseTitle = () => $('#titleButtonContainer .title-btn').first().trigger('click');
    const subjects = () => requests.at(-1).success({ data: { subjects: ['AI: 고양이', '강아지'] } });
    const chooseSubject = () => $('#subjectButtonContainer .subject-btn').first().trigger('click');
    return { $, game, requests, modalCalls, toast, send, spinner, window, open, titles, chooseTitle, subjects, chooseSubject };
}

function stale(f) {
    f.game.title = '이전제목';
    f.game.subject = '이전소주제';
    f.$('#subjectButtonContainer').html('<button class="subject-btn active" data-subject="이전소주제">이전소주제</button>');
    f.$('#titleButtonContainer .title-btn').addClass('active');
    f.$('#readyBtn, #startBtn').prop('disabled', false);
}

function requestFailure(f, stage, error) {
    f.open();
    if (stage === 'subjects') {
        f.titles();
        f.chooseTitle();
    }
    stale(f);
    f.requests.at(-1).error(error);
}

function assertClean(f, stage) {
    assert.equal(f.spinner.active, false, '실패 후 spinner 종료');
    assert.equal(f.game.title, '', 'stale title 제거');
    assert.equal(f.game.subject, '', 'stale subject 제거');
    assert.equal(f.$('.title-btn.active, .subject-btn.active').length, 0);
    assert.equal(f.$('#subjectButtonContainer').children().length, 0);
    assert.equal(f.$('#readyBtn').prop('disabled'), true);
    assert.equal(f.$('#startBtn').prop('disabled'), true);
    if (stage === 'titles') assert.equal(f.$('#titleButtonContainer').children().length, 0);
    else assert.equal(f.$('#titleButtonContainer').hasClass('d-none'), false, '제목 재선택 가능');
    assert.notEqual(f.$('#subjectModal').attr('disabled'), 'disabled', 'modal 재사용 가능');
}

function assertNoStart(f) {
    const before = f.requests.length;
    f.$('#readyBtn').trigger('click');
    f.$('#startBtn').trigger('click');
    assert.equal(f.requests.length, before, 'game_setting 요청 없음');
    assert.equal(f.send.mock.calls.length, 0, '게임 protocol 전송 없음');
    assert.equal(f.game.startTimer.mock.calls.length, 0, '게임 timer 시작 없음');
}

/** 실제 준비·시작에서 숨겨진 버튼 상태를 다음 라운드 진행자에게 전달한다. */
function advanceToNextLeaderRound(f, previousRole) {
    if (previousRole === 'leader') {
        f.open();
        f.titles();
        f.chooseTitle();
        f.subjects();
        f.chooseSubject();
        f.$('#readyBtn').trigger('click');
        f.game.addGameReady('other', 'synthetic-peer', 'synthetic-peer');
        f.$('#startBtn').trigger('click');
        assert.ok(f.requests.at(-1).url.endsWith('/catchmind/game_setting'));
        f.requests.at(-1).success({ data: {} });
    } else {
        f.game.newRoundSubject({ title: '수신한주제' });
        f.$('#acceptGameRequest').trigger('click');
        f.$('#readyBtn').trigger('click');
        f.game.addGameReady('other', 'synthetic-peer', 'synthetic-peer');
        f.game.participantGameStartEvent();
    }
    assert.equal(f.$('#exitBtn').css('display'), 'none', '이전 준비가 EXIT를 숨김');
    assert.equal(f.game.isGameStart, true, '이전 라운드 시작');
    f.game.resetGameRound(f.game.nickName);
    assert.equal(f.game.currentGameRound, 2, '실제 라운드 전환');
    assert.equal(f.game.isGameLeader, true);
    assert.equal(f.game.isGameParticipant, false);
    assert.equal(f.game.isGameStart, false);
    assert.ok(f.requests.at(-1).url.includes('/catchmind/titles'));
    f.send.mockClear();
    f.game.startTimer.mockClear();
}

describe('이전 준비 상태를 이어받은 후속 주제 조회 오류', () => {
    for (const previousRole of ['leader', 'participant']) {
        for (const stage of ['titles', 'subjects']) {
            for (const code of ['G002', 'G003', 'UNKNOWN']) {
                test(`${previousRole}에서 다음 진행자가 된 뒤 ${stage} ${code}429는 EXIT로 재시도할 수 있다`, () => {
                    const f = fixture();
                    advanceToNextLeaderRound(f, previousRole);
                    if (stage === 'subjects') {
                        f.titles();
                        f.chooseTitle();
                    }
                    const keys = Object.keys(f.game);
                    const users = f.game.gameUserList;
                    const readyUsers = f.game.gameReadyUser;
                    const requestCount = f.requests.length;
                    f.requests.at(-1).error({ status: 429, responseJSON: { code, message: secret } });
                    assert.equal(f.requests.length, requestCount, '실패 자체는 자동 재요청하지 않음');
                    assert.notEqual(f.$('#exitBtn').css('display'), 'none', '후속 실패 후 닫기 경로 복원');
                    assertClean(f, stage);
                    assertNoStart(f);
                    assert.equal(f.game.gameUserList, users);
                    assert.equal(f.game.gameReadyUser, readyUsers);
                    assert.equal(f.game.currentGameRound, 2);
                    assert.deepEqual(Object.keys(f.game), keys);
                    f.$('#subjectModal').modal('hide');
                    f.open();
                    assert.ok(f.requests.at(-1).url.includes('/catchmind/titles'));
                    f.titles();
                    f.chooseTitle();
                    f.subjects();
                    f.chooseSubject();
                    assert.equal(f.game.title, '동물');
                    assert.equal(f.game.subject, '고양이');
                    assert.equal(f.$('#startBtn').prop('disabled'), false);
                });
            }
        }
    }

    test('현재 참가자의 늦은 429는 숨겨진 EXIT를 노출하지 않는다', () => {
        const f = fixture();
        f.game.newRoundSubject({ title: '수신한주제' });
        f.$('#acceptGameRequest').trigger('click');
        assert.equal(f.$('#exitBtn').css('display'), 'none');
        f.game.handleTopicLoadError({ status: 429, responseJSON: { code: 'G002' } }, true);
        assert.equal(f.$('#exitBtn').css('display'), 'none');
        assert.equal(f.game.isGameParticipant, true);
        assert.equal(f.$('#startBtn').prop('hidden'), true);
    });

    test('이미 시작한 진행자의 늦은 429는 숨겨진 EXIT를 노출하지 않는다', () => {
        const f = fixture();
        f.open();
        f.titles();
        f.chooseTitle();
        f.subjects();
        f.chooseSubject();
        f.$('#readyBtn').trigger('click');
        f.game.addGameReady('other', 'synthetic-peer', 'synthetic-peer');
        f.$('#startBtn').trigger('click');
        f.requests.at(-1).success({ data: {} });
        assert.equal(f.game.isGameStart, true);
        assert.equal(f.$('#exitBtn').css('display'), 'none');
        f.game.handleTopicLoadError({ status: 429, responseJSON: { code: 'G002' } }, true);
        assert.equal(f.$('#exitBtn').css('display'), 'none');
        assert.equal(f.game.isGameStart, true);
    });
});

describe('실제 CatchMind 주제 조회 오류 이벤트', () => {
    for (const round of [1, 2]) {
        for (const stage of ['titles', 'subjects']) {
            test(`${round}라운드 ${stage} quota는 고정 6초 알림과 선택 정리 후 시작하지 않는다`, () => {
                const f = fixture(round);
                const users = [{ nickName: 'preserved', score: 7 }];
                Object.assign(f.game, { gameUserList: users, gameReadyUser: 2, gameUserCount: 2,
                    totalGameRound: 3, timerId: 123, timeLeft: 37, roundResolved: true });
                const keys = Object.keys(f.game);
                requestFailure(f, stage, { status: 429, responseJSON: { code: 'G002', message: secret, detail: secret } });
                assert.equal(f.toast.mock.calls.at(-1)?.[0].text, quotaMessage);
                assert.equal(f.toast.mock.calls.at(-1)[0].duration, 6000);
                assertClean(f, stage);
                assertNoStart(f);
                assert.equal(f.game.gameUserList, users);
                assert.equal(f.game.gameReadyUser, 2);
                assert.equal(f.game.currentGameRound, round);
                assert.equal(f.game.timerId, 123);
                assert.equal(f.game.timeLeft, 37);
                assert.equal(f.game.roundResolved, true);
                assert.deepEqual(Object.keys(f.game), keys, '새 persistent 상태 없음');
                assert.ok(!JSON.stringify([f.toast.mock.calls, f.window.console.error.mock.calls, f.window.console.log.mock.calls, f.window.console.warn.mock.calls]).includes(secret));
            });
        }
    }

    const bodies = [
        { name: '일시 제한', body: { code: 'G003', message: secret } },
        { name: '미상 code', body: { code: 'UNKNOWN', message: secret } },
        { name: 'quota 유사 code', body: { code: 'G002-suffix', message: secret } },
        { name: 'code가 배열', body: { code: ['G002'], message: secret } },
        { name: '빈 본문', body: undefined },
        { name: 'null 본문', body: null },
        { name: '문자열 본문', body: secret },
        { name: '배열 본문', body: [{ code: 'G002' }] },
    ];
    for (const stage of ['titles', 'subjects']) {
        for (const { name, body } of bodies) {
            test(`${stage} ${name} 429는 중립 3초 알림이며 서버 원문을 출력하지 않는다`, () => {
                const f = fixture();
                requestFailure(f, stage, { status: 429, responseJSON: body, responseText: secret });
                assert.equal(f.toast.mock.calls.at(-1)?.[0].text, temporaryMessage);
                assert.equal(f.toast.mock.calls.at(-1)[0].duration, 3000);
                assertClean(f, stage);
                assertNoStart(f);
                assert.ok(!JSON.stringify([f.toast.mock.calls, f.window.console.error.mock.calls, f.window.console.log.mock.calls, f.window.console.warn.mock.calls]).includes(secret));
            });
        }
    }

    for (const stage of ['titles', 'subjects']) {
        test(`${stage} 429 실패 뒤 동일 modal 재열기·제목 재선택·새 소주제 선택으로 복구한다`, () => {
            const f = fixture(2);
            f.game.gameReadyUser = 2;
            f.game.gameUserCount = 2;
            requestFailure(f, stage, { status: 429, responseJSON: { code: 'G002' } });
            assertClean(f, stage);
            if (stage === 'titles') {
                f.$('#subjectModal').modal('hide');
                f.open();
                assert.ok(f.requests.at(-1).url.includes('/catchmind/titles'));
                f.titles();
            }
            assert.equal(f.$('#readyBtn').prop('disabled'), true, '제목 성공만으로 ready 복구 금지');
            assert.equal(f.$('#startBtn').prop('disabled'), true, '제목 성공만으로 start 복구 금지');
            f.chooseTitle();
            f.subjects();
            assert.equal(f.$('#readyBtn').prop('disabled'), true, '소주제 목록만으로 ready 복구 금지');
            assert.equal(f.$('#startBtn').prop('disabled'), true);
            f.chooseSubject();
            assert.equal(f.game.title, '동물');
            assert.equal(f.game.subject, '고양이');
            assert.equal(f.$('#readyBtn').prop('disabled'), false);
            assert.equal(f.$('#startBtn').prop('disabled'), false);
            assert.equal(f.spinner.active, false);
            assert.equal(f.send.mock.calls.length, 0);
            assert.equal(f.game.startTimer.mock.calls.length, 0);
        });
    }

    test('정상 ready→상대 준비→start는 기존 요청·게임 전송·timer를 유지한다', () => {
        const f = fixture();
        f.open();
        f.titles();
        f.chooseTitle();
        f.subjects();
        f.chooseSubject();
        assert.equal(f.$('#readyBtn').prop('disabled'), false);
        f.$('#readyBtn').trigger('click');
        assert.equal(f.game.isGameReady, true);
        assert.equal(f.game.gameReadyUser, 1);
        assert.equal(f.$('#startBtn').prop('disabled'), true);
        f.game.addGameReady('other', 'synthetic-peer', 'synthetic-peer');
        assert.equal(f.$('#startBtn').prop('disabled'), false);
        f.$('#startBtn').trigger('click');
        const setting = f.requests.at(-1);
        assert.ok(setting.url.endsWith('/catchmind/game_setting'));
        assert.equal(setting.data.currentGameSubject, '고양이');
        setting.success({ data: {} });
        assert.equal(f.game.startTimer.mock.calls.length, 1);
        assert.ok(f.send.mock.calls.some(([message]) => message.gameEvent === 'newGame'));
        assert.ok(f.send.mock.calls.some(([message]) => message.gameEvent === 'gameStart'));
    });

    for (const missing of ['title', 'subject']) {
        test(`모두 준비돼도 ${missing} 선택이 없으면 start는 비활성이다`, () => {
            const f = fixture();
            f.open();
            f.titles();
            f.chooseTitle();
            f.subjects();
            f.game.title = missing === 'title' ? '' : '동물';
            f.game.subject = missing === 'subject' ? '' : '고양이';
            f.game.isGameLeader = true;
            f.game.gameUserCount = 2;
            f.game.gameReadyUser = 1;
            f.game.addGameReady('other', 'synthetic-peer', 'synthetic-peer');
            assert.equal(f.$('#startBtn').prop('disabled'), true);
            assert.equal(f.game.startTimer.mock.calls.length, 0);
        });
    }

    test('참가자는 기존처럼 title만 수신해 준비하고 start는 숨겨 둔다', () => {
        const f = fixture();
        f.game.isGameParticipant = true;
        f.game.title = '수신한주제';
        f.open();
        assert.equal(f.requests.length, 0);
        f.$('#readyBtn').prop('disabled', false).trigger('click');
        assert.equal(f.game.subject, '');
        assert.equal(f.game.gameReadyUser, 1);
        assert.ok(f.send.mock.calls.some(([message]) => message.gameEvent === 'addReadyUser'));
        assert.equal(f.$('#startBtn').prop('hidden'), true);
    });

    test('선택 뒤 다른 제목을 요청하는 동안 stale subject로 준비/시작하지 않는다', () => {
        const f = fixture();
        f.open();
        f.titles();
        f.chooseTitle();
        f.subjects();
        f.chooseSubject();
        f.$('#titleButtonContainer .title-btn').last().trigger('click');
        assert.equal(f.game.subject, '');
        assert.equal(f.$('#subjectButtonContainer').children().length, 0);
        assert.equal(f.$('#readyBtn').prop('disabled'), true);
        assert.equal(f.$('#startBtn').prop('disabled'), true);
        assertNoStart(f);
    });

    test('일반 제목 실패는 기존 기본 안내·3초를 유지하며 raw message를 쓰지 않는다', () => {
        const f = fixture();
        requestFailure(f, 'titles', { status: 500, responseJSON: { message: secret } });
        assert.equal(f.toast.mock.calls.at(-1)?.[0].text, '게임 제목을 불러오지 못했습니다.');
        assert.equal(f.toast.mock.calls.at(-1)[0].duration, 3000);
        assert.ok(!JSON.stringify([f.toast.mock.calls, f.window.console.error.mock.calls, f.window.console.log.mock.calls, f.window.console.warn.mock.calls]).includes(secret));
    });

    test('일반 소주제 실패는 기존처럼 새 알림 없이 spinner를 정리한다', () => {
        const f = fixture();
        requestFailure(f, 'subjects', { status: 500, responseJSON: { message: secret } });
        assert.equal(f.toast.mock.calls.length, 0);
        assert.equal(f.spinner.active, false);
    });

    test('비429 G001은 기존 공개 안내를 보존하고 서버 임의 문자열은 무시한다', () => {
        const f = fixture();
        requestFailure(f, 'titles', { status: 400, responseJSON: { code: 'G001', message: secret } });
        assert.equal(f.toast.mock.calls.at(-1)?.[0].text, '이미 게임을 플레이하셨기에 더 이상 게임을 실행할 수 없습니다.');
        assert.equal(f.toast.mock.calls.at(-1)[0].duration, 3000);
        assert.ok(!JSON.stringify([f.toast.mock.calls, f.window.console.error.mock.calls, f.window.console.log.mock.calls, f.window.console.warn.mock.calls]).includes(secret));
    });

    test('기존 showToast 호출의 기본 duration은 3000ms다', () => {
        const f = fixture();
        f.game.showToast('기존 안내');
        assert.equal(f.toast.mock.calls.at(-1)[0].duration, 3000);
    });
});

describe('참가 응답 순서와 게임 시작', () => {
    test.each(['ready-first', 'reject-first'])('3인 방에서 %s 순서로 두 명이 준비하면 시작할 수 있다', order => {
        const f = fixture();
        f.window.participants.third = {};
        f.open();
        f.titles();
        f.chooseTitle();
        f.subjects();
        f.chooseSubject();
        f.$('#readyBtn').trigger('click');
        assert.equal(f.$('#startBtn').prop('disabled'), true);

        const ready = () => f.game.addGameReady('other', 'peer', 'peer');
        const reject = () => f.game.rejectGame();
        const [first, last] = order === 'ready-first' ? [ready, reject] : [reject, ready];
        first();
        assert.equal(f.$('#startBtn').prop('disabled'), true);
        last();

        assert.equal(f.game.gameReadyUser, 2);
        assert.equal(f.game.gameUserCount, 2);
        assert.equal(f.$('#startBtn').prop('disabled'), false);
        f.$('#startBtn').trigger('click');
        assert.ok(f.requests.at(-1).url.endsWith('/catchmind/game_setting'));
    });

    test('나머지가 모두 거절하면 혼자서 시작할 수 없다', () => {
        const f = fixture();
        f.open();
        f.titles();
        f.chooseTitle();
        f.subjects();
        f.chooseSubject();
        f.$('#readyBtn').trigger('click');
        f.game.rejectGame();
        assert.equal(f.game.gameUserCount, 1);
        assert.equal(f.$('#startBtn').prop('disabled'), true);
        assert.equal(f.game.isGameLeader, false);
    });

    test('거절 뒤 모두 준비 상태여도 주제 선택이 없으면 시작할 수 없다', () => {
        const f = fixture();
        f.game.isGameLeader = true;
        f.game.gameUserCount = 3;
        f.game.gameReadyUser = 2;
        f.game.rejectGame();
        assert.equal(f.game.isAllUserReady(), true);
        assert.equal(f.$('#startBtn').prop('disabled'), true);
    });
});
