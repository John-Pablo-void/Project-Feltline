// The side-by-side APK must never replace a differently signed installation.
// Keep the original application ID for builds with the original credentials.
module.exports = ({ config }) =>
  process.env.FELTLINE_SIDE_BY_SIDE === '1'
    ? {
        ...config,
        name: 'FELTLINE Preview',
        scheme: 'feltline-preview',
        android: { ...config.android, package: config.android.package + '.preview' },
      }
    : config;
