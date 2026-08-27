export default () => ({
  app: {
    nodeEnv: process.env.NODE_ENV,
    port: parseInt(process.env.APP_PORT ?? '3000', 10),
    url: process.env.APP_URL,
  },
  database: {
    url: process.env.DATABASE_URL,
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    accessTtl: process.env.JWT_ACCESS_TTL,
    refreshTtl: process.env.JWT_REFRESH_TTL,
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
  },
  verification: {
    codeTtlMinutes: parseInt(
      process.env.VERIFICATION_CODE_TTL_MINUTES ?? '10',
      10,
    ),
    codeLength: parseInt(process.env.VERIFICATION_CODE_LENGTH ?? '6', 10),
    showDevCode: process.env.SHOW_DEV_VERIFICATION_CODE === 'true',
  },
});
