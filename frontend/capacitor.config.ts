const config = {
  appId: 'com.csimudalur.church',
  appName: 'CSI Mudalur Church',
  webDir: 'out',
  server: {
    url: 'https://mudalur-church.vercel.app',
    cleartext: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#0B1F3A',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0B1F3A',
    },
  },
};

export default config;
