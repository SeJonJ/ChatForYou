// @vitest-environment node
import { describe, test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const frontendRoot = path.resolve(import.meta.dirname, '..');

/** 실제 사용자 상태 대신 독립 프로젝트의 synthetic 파일로 CLI 동작을 확인한다. */
function fixture() {
    const parent = path.resolve(frontendRoot, '../.test-temp/feat_162_frontend_desktop_security_update/phase05-rework/auth-cleanup/fixtures');
    fs.mkdirSync(parent, { recursive: true });
    const temporary = fs.mkdtempSync(path.join(parent, 'case-'));
    const root = path.join(temporary, 'frontend');
    const support = path.join(root, 'test/e2e/support');
    const auth = path.join(root, 'test/e2e/.auth');
    fs.mkdirSync(support, { recursive: true });
    fs.mkdirSync(auth);
    for (const name of ['cleanup-auth.js', 'runtime.js']) {
        fs.copyFileSync(path.join(frontendRoot, 'test/e2e/support', name), path.join(support, name));
    }
    const create = name => {
        const target = path.resolve(auth, name);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, '{"synthetic":true}\n', { mode: 0o600 });
        return target;
    };
    const run = (settings = {}) => {
        const env = { ...process.env };
        for (const key of ['E2E_STORAGE_STATE', 'E2E_STORAGE_STATE_2', 'E2E_ARTIFACT_SET', 'SAGE_CYCLE_STEM']) delete env[key];
        return spawnSync(process.execPath, [path.join(support, 'cleanup-auth.js')], {
            cwd: root, env: { ...env, ...settings }, encoding: 'utf8', timeout: 5000,
        });
    };
    return { root, auth, create, run, close: () => fs.rmSync(temporary, { recursive: true, force: true }) };
}

function assertFailure(result) {
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'E2E_AUTH_CLEANUP_FAILED\n');
}

describe('로그인 상태 정리의 실제 파일 경계', () => {
    test('기본 두 파일만 삭제하고 다른 상태 파일은 보존한다', () => {
        const f = fixture();
        try {
            const first = f.create('user1.json');
            const second = f.create('user2.json');
            const other = f.create('unrelated.json');
            const inode = fs.statSync(other).ino;
            const result = f.run();
            assert.equal(result.status, 0);
            assert.equal(result.stdout, 'E2E_AUTH_CLEANUP_COMPLETE\n');
            assert.equal(result.stderr, '');
            assert.equal(fs.existsSync(first), false);
            assert.equal(fs.existsSync(second), false);
            assert.equal(fs.statSync(other).ino, inode);
        } finally { f.close(); }
    });

    test('두 환경변수의 상대·절대 custom 경로만 삭제하고 기본 파일은 보존한다', () => {
        const f = fixture();
        try {
            const defaults = [f.create('user1.json'), f.create('user2.json')];
            const first = f.create('selected-a.json');
            const second = f.create('nested/selected-b.json');
            const other = f.create('unrelated.json');
            const result = f.run({ E2E_STORAGE_STATE: path.relative(f.root, first), E2E_STORAGE_STATE_2: second });
            assert.equal(result.status, 0);
            assert.equal(result.stdout, 'E2E_AUTH_CLEANUP_COMPLETE\n');
            assert.equal(result.stderr, '');
            assert.equal(fs.existsSync(first), false);
            assert.equal(fs.existsSync(second), false);
            for (const preserved of [...defaults, other]) assert.equal(fs.existsSync(preserved), true);
        } finally { f.close(); }
    });

    for (const invalid of ['first-outside', 'second-outside', 'similar-root']) {
        test(`${invalid}: 두 경로 모두 검증하기 전에는 어느 상태도 삭제하지 않는다`, () => {
            const f = fixture();
            try {
                const defaults = [f.create('user1.json'), f.create('user2.json')];
                const selected = f.create('selected.json');
                const outside = f.create(invalid === 'similar-root' ? '../.auth-other/outside.json' : '../../outside.json');
                const settings = invalid === 'first-outside'
                    ? { E2E_STORAGE_STATE: outside, E2E_STORAGE_STATE_2: selected }
                    : { E2E_STORAGE_STATE: selected, E2E_STORAGE_STATE_2: outside };
                assertFailure(f.run(settings));
                for (const preserved of [...defaults, selected, outside]) assert.equal(fs.existsSync(preserved), true);
            } finally { f.close(); }
        });
    }

    test('인증 루트 내부의 디렉터리 심볼릭 링크를 따라가지 않는다', () => {
        const f = fixture();
        try {
            const outside = f.create('../outside/user.json');
            const inside = f.create('user2.json');
            fs.symlinkSync(path.dirname(outside), path.join(f.auth, 'linked'), 'dir');
            assertFailure(f.run({ E2E_STORAGE_STATE: path.join(f.auth, 'linked/user.json') }));
            assert.equal(fs.existsSync(outside), true);
            assert.equal(fs.existsSync(inside), true);
        } finally { f.close(); }
    });

    test('링크로 된 로그인 상태 경로는 일반 파일로 취급하지 않는다', () => {
        const f = fixture();
        try {
            const outside = f.create('../outside/user.json');
            const first = path.join(f.auth, 'user1.json');
            fs.symlinkSync(outside, first);
            assertFailure(f.run());
            assert.equal(fs.lstatSync(first).isSymbolicLink(), true);
            assert.equal(fs.existsSync(outside), true);
        } finally { f.close(); }
    });

    test('선택된 경로가 폴더이면 재귀 삭제하지 않고 generic 실패만 출력한다', () => {
        const f = fixture();
        try {
            const inside = f.create('folder/keep.json');
            const second = f.create('selected.json');
            assertFailure(f.run({ E2E_STORAGE_STATE: path.dirname(inside), E2E_STORAGE_STATE_2: second }));
            assert.equal(fs.existsSync(inside), true);
            assert.equal(fs.existsSync(second), true);
        } finally { f.close(); }
    });
});
