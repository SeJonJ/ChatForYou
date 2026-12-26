// @vitest-environment node
import { describe, test } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'vite';
import config, { copyVendorLibraries } from '../vite.config.js';

const frontendRoot = path.resolve(import.meta.dirname, '..');
const requireFromFrontend = createRequire(path.join(frontendRoot, 'package.json'));
const versions = { jquery: '3.7.1', bootstrap: '5.3.8' };
const files = [
    ['jquery', 'dist/jquery.min.js', 'static/vendor/jquery/jquery.min.js'],
    ['jquery', 'dist/jquery.min.map', 'static/vendor/jquery/jquery.min.map'],
    ['bootstrap', 'dist/css/bootstrap.min.css', 'static/vendor/bootstrap/css/bootstrap.min.css'],
    ['bootstrap', 'dist/css/bootstrap.min.css.map', 'static/vendor/bootstrap/css/bootstrap.min.css.map'],
    ['bootstrap', 'dist/js/bootstrap.bundle.min.js', 'static/vendor/bootstrap/js/bootstrap.bundle.min.js'],
    ['bootstrap', 'dist/js/bootstrap.bundle.min.js.map', 'static/vendor/bootstrap/js/bootstrap.bundle.min.js.map'],
];
const entries = ['templates/roomlist.html', 'templates/login/chatlogin.html', 'templates/login/qr/qrlogin.html', 'templates/login/qr/qrscan.html'];

function write(root, relative, contents) {
    const absolute = path.join(root, relative);
    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.writeFileSync(absolute, contents);
}

/** 원래 설치본·소스를 건드리지 않고 실제 Vite 마무리 단계를 실행할 작은 프로젝트. */
function fixture() {
    const parent = path.resolve(frontendRoot, '../.test-temp/feat_162_frontend_desktop_security_update/web-contract-qa/fixtures');
    fs.mkdirSync(parent, { recursive: true });
    const root = fs.mkdtempSync(path.join(parent, 'vendor-'));
    write(root, 'package.json', JSON.stringify({ name: 'private-vendor-fixture', private: true, dependencies: versions }));
    for (const [name, version] of Object.entries(versions)) {
        write(root, `node_modules/${name}/package.json`, JSON.stringify({ name, version }));
    }
    for (const [name, source] of files) {
        write(root, `node_modules/${name}/${source}`, Buffer.from(`private ${name}/${source}\n\u0000\u00ff`));
    }
    for (const entry of entries) write(root, entry, '<html><script type="module" src="/entry.js"></script></html>');
    write(root, 'entry.js', 'globalThis.privateVendorFixture = true;');
    write(root, 'templates/room/kurentoroom.html', '<html></html>');
    write(root, 'static/js/roomlist/bootstrap-show-password.min.js', '/* fixture */');
    write(root, 'config/config.js', 'window.__CONFIG__ = {};');
    for (const directory of ['templates/popup', 'static/js/common', 'static/js/popup', 'static/js/rtc', 'static/js/chatroom', 'static/css', 'static/scss', 'static/images', 'static/fonts', 'static/vendor']) {
        fs.mkdirSync(path.join(root, directory), { recursive: true });
    }
    return root;
}

async function buildFixture(root) {
    return build({
        ...config,
        configFile: false,
        root,
        logLevel: 'silent',
        build: { ...config.build, rollupOptions: { input: entries.map(entry => path.join(root, entry)) } },
    });
}

function assertCopied(root, outDir) {
    for (const [name, source, destination] of files) {
        assert.deepEqual(fs.readFileSync(path.join(outDir, destination)), fs.readFileSync(path.join(root, 'node_modules', name, source)), destination);
    }
}

function assertNoPartialSupply(outDir, collision = null) {
    for (const [, , destination] of files) {
        if (destination !== collision) assert.equal(fs.existsSync(path.join(outDir, destination)), false, `사전 검사 실패에도 일부를 복사했다: ${destination}`);
    }
    if (collision) assert.equal(fs.readFileSync(path.join(outDir, collision), 'utf8'), 'existing-file');
}

describe('npm 라이브러리 공급 계약', () => {
    test('설치본·잠금·정확 버전과 실제 dist 6파일이 바이트까지 일치한다', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(frontendRoot, 'package.json'), 'utf8'));
        const lock = JSON.parse(fs.readFileSync(path.join(frontendRoot, 'package-lock.json'), 'utf8'));
        for (const [name, expected] of Object.entries(versions)) {
            assert.equal(manifest.dependencies[name], expected);
            assert.equal(lock.packages[''].dependencies[name], expected);
            assert.equal(lock.packages[`node_modules/${name}`].version, expected);
            assert.equal(requireFromFrontend(`${name}/package.json`).version, expected);
        }
        for (const [name, source, destination] of files) {
            const packageRoot = path.dirname(requireFromFrontend.resolve(`${name}/package.json`));
            assert.deepEqual(fs.readFileSync(path.join(frontendRoot, 'dist', destination)), fs.readFileSync(path.join(packageRoot, source)), destination);
        }
        assert.equal(fs.readFileSync(path.join(frontendRoot, 'dist/.build-complete'), 'utf8'), 'complete\n');
    });

    test('구 Bootstrap·jQuery 사본 세 종류가 소스 트리에 없다', () => {
        for (const relative of ['static/vendor/bootstrap', 'static/vendor/jquery', 'static/js/chatroom/jquery-3.6.1.js']) {
            assert.equal(fs.existsSync(path.join(frontendRoot, relative)), false, relative);
        }
    });

    test('빌드한 5페이지에 런타임 static/vendor 경로가 그대로 남는다', () => {
        for (const entry of [...entries, 'templates/room/kurentoroom.html']) {
            const html = fs.readFileSync(path.join(frontendRoot, 'dist', entry), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
            const resources = [...html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)].map(match => match[1]);
            assert.ok(resources.includes('static/vendor/jquery/jquery.min.js'), entry);
            if (!entry.includes('/login/qr/')) {
                assert.ok(resources.includes('static/vendor/bootstrap/js/bootstrap.bundle.min.js'), entry);
                assert.ok(resources.includes('static/vendor/bootstrap/css/bootstrap.min.css'), entry);
            }
            assert.ok(!resources.some(resource => /^vendor\/(jquery|bootstrap)\//.test(resource)));
            assert.ok(!resources.some(resource => /\/build\/.*(?:jquery|bootstrap)/.test(resource)));
        }
    });

    test('비공개 패키지 fixture를 복사하고 실제 Vite 빌드가 끝나야 완료 표식을 남긴다', async () => {
        const root = fixture();
        try {
            copyVendorLibraries(root, path.join(root, 'probe'));
            assertCopied(root, path.join(root, 'probe'));
            await buildFixture(root);
            assertCopied(root, path.join(root, 'dist'));
            assert.equal(fs.readFileSync(path.join(root, 'dist/.build-complete'), 'utf8'), 'complete\n');
            assert.equal(fs.existsSync(path.join(root, '.dist-build.lock')), false);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    test('프로젝트 바로 아래에 node_modules 가 없어도 상위 설치 위치를 해석한다', () => {
        const root = fixture();
        try {
            const workspace = path.join(root, 'workspace');
            write(workspace, 'package.json', JSON.stringify({ private: true, dependencies: versions }));
            copyVendorLibraries(workspace, path.join(workspace, 'dist'));
            assertCopied(root, path.join(workspace, 'dist'));
            assert.equal(fs.existsSync(path.join(workspace, 'node_modules')), false);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    for (const kind of ['원본 누락', '버전 불일치', '경로 충돌']) {
        test(`${kind}는 부분 복사 없이 실제 빌드를 실패시키고 완료 표식을 남기지 않는다`, async () => {
            const root = fixture();
            const destination = files.at(-1)[2];
            const outDir = path.join(root, 'dist');
            const message = kind === '원본 누락' ? /배포 파일이 없습니다/ : kind === '버전 불일치' ? /버전이 고정값과 다릅니다/ : /경로가 충돌합니다/;
            try {
                if (kind === '원본 누락') {
                    fs.unlinkSync(path.join(root, 'node_modules/bootstrap', files.at(-1)[1]));
                } else if (kind === '버전 불일치') {
                    write(root, 'node_modules/bootstrap/package.json', JSON.stringify({ name: 'bootstrap', version: '5.3.7' }));
                } else {
                    write(root, 'probe/' + destination, 'existing-file');
                    // 소스에 되살아난 사본이 기존 자산 복사를 거쳐 공급 경로와 충돌한다.
                    write(root, destination, 'existing-file');
                }
                assert.throws(() => copyVendorLibraries(root, path.join(root, 'probe')), message);
                assertNoPartialSupply(path.join(root, 'probe'), kind === '경로 충돌' ? destination : null);
                write(root, 'dist/.build-complete', 'stale-complete\n');
                await assert.rejects(() => buildFixture(root), message);
                assert.equal(fs.existsSync(path.join(outDir, '.build-complete')), false, '실패한 빌드에 완료 표식이 남았다');
                assert.equal(fs.existsSync(path.join(root, '.dist-build.lock')), false, '실패한 빌드가 잠금을 남겼다');
                assertNoPartialSupply(outDir, kind === '경로 충돌' ? destination : null);
            } finally {
                fs.rmSync(root, { recursive: true, force: true });
            }
        });
    }
});
