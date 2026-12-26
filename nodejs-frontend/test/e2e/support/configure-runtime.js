const { apiURL } = require('./runtime');

/** 앱 소스 대신 이 테스트의 설정 응답에서만 로컬 API 전송 주소를 선택한다. */
async function configureRuntime(context) {
  const target = new URL(apiURL);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
      || !['http:', 'https:'].includes(target.protocol)) throw new Error('E2E_API_URL_INVALID');
  await context.route('**/config/config.js', async route => {
    const response = await route.fetch();
    const body = await response.text();
    const pattern = /(API_BASE_URL\s*:\s*)['"][^'"]+['"]/g;
    if ([...body.matchAll(pattern)].length !== 1) throw new Error('E2E_CONFIG_CONTRACT_MISMATCH');
    await route.fulfill({ response, body: body.replace(pattern, (_, prefix) => prefix + JSON.stringify(apiURL)) });
  });
}

module.exports = { configureRuntime };
