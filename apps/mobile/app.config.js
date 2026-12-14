// Local preview is the default. A production package has its own app sandbox.
module.exports = ({ config }) => {
  const target = process.env.EXPO_PUBLIC_CHAPUU_TARGET || 'local';
  if (target === 'local') return config;
  if (target !== 'production') throw new Error('Invalid Chapuu build target');
  if (process.env.EXPO_PUBLIC_LOCAL_BACKEND || process.env.EXPO_PUBLIC_LOCAL_WEB) {
    throw new Error('Remove local endpoint overrides before a production build');
  }
  return {
    ...config,
    name: 'Chapuu',
    scheme: 'chapuu',
    version: '1.0.0',
    ios: { ...config.ios, bundleIdentifier: 'com.chapuu.customer' },
    android: {
      ...config.android,
      package: 'com.chapuu.customer',
      versionCode: 1,
      allowBackup: false,
      adaptiveIcon: {
        foregroundImage: './assets/logo.png',
        backgroundColor: '#101112',
      },
      blockedPermissions: [
        ...config.android.blockedPermissions,
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.WRITE_EXTERNAL_STORAGE',
      ],
    },
  };
};
