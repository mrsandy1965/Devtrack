// Imported first, so the app starts with these and never with real keys.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret';
process.env.CLIENT_URL = 'http://client.test';
for (const name of ['RESEND_API_KEY', 'DODO_API_KEY', 'DODO_PRODUCT_ID', 'DODO_WEBHOOK_SECRET', 'GITHUB_TOKEN']) delete process.env[name];
