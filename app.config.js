/**
 * Name und App-ID kommen aus brand.json (eine zentrale Stelle).
 * Alle übrigen Einstellungen stehen in app.json.
 */
const brand = require('./brand.json');

module.exports = ({ config }) => ({
  ...config,
  name: brand.name,
  slug: brand.slug,
  scheme: brand.scheme,
  ios: { ...config.ios, bundleIdentifier: brand.appId },
  android: { ...config.android, package: brand.appId },
});
