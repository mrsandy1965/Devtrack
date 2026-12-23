/**
 * Fails fast on startup so the server never runs in a broken or unsafe state.
 */
const validateEnv = (): void => {
  const problems = ['MONGO_URI', 'JWT_SECRET'].filter((v) => !process.env[v]).map((v) => `${v} is missing`);

  if (process.env.NODE_ENV === 'production') {
    if ((process.env.JWT_SECRET || '').length < 32) problems.push('JWT_SECRET must be at least 32 characters (try: openssl rand -hex 32)');
    if (!process.env.CLIENT_URL) problems.push('CLIENT_URL is missing (the public address, used in emails and CORS)');
  }

  const dodo = ['DODO_API_KEY', 'DODO_PRODUCT_ID', 'DODO_WEBHOOK_SECRET'].filter((v) => !process.env[v]);
  if (dodo.length > 0 && dodo.length < 3) problems.push(`billing is half configured: ${dodo.join(', ')} missing`);

  if (problems.length > 0) {
    console.error(`\n❌ Environment problems:\n   ${problems.join('\n   ')}\n\n   See server/.env.example.\n`);
    process.exit(1);
  }

  if (process.env.NODE_ENV === 'production') {
    if (dodo.length === 3) console.warn('⚠️  Billing is not configured, so every account has Pro features.');
    if (!process.env.RESEND_API_KEY) console.warn('⚠️  RESEND_API_KEY is not set, so password reset and reminder emails will not send.');
  }
};

export const clientUrl = (): string => (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

export default validateEnv;
