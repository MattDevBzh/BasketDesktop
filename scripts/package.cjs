const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const { packager } = await import('@electron/packager');
  const platform = process.argv[2] || process.platform;
  const arch = process.argv[3] || process.arch;
  if (!['win32','darwin','linux'].includes(platform) || !['x64','arm64'].includes(arch)) throw new Error('Plateforme ou architecture non prise en charge');
  const root = path.resolve(__dirname,'..');
  const paths = await packager({ dir: root, out: path.join(root,'dist'), name: 'BasketDesktop', executableName: 'BasketDesktop',
    platform, arch, electronVersion: require('../package.json').devDependencies.electron, overwrite: true,
    asar: true, prune: true,
    icon: path.join(root,'assets',platform === 'win32' ? 'icon.ico' : platform === 'darwin' ? 'icon.icns' : 'icon.png'),
    appBundleId: 'fr.basketdesktop.app', appCategoryType: 'public.app-category.games',
    darwinDarkModeSupport: true,
    ...(platform === 'darwin' ? {osxSign:{
      identity:'-', identityValidation:false, continueOnError:false, gatekeeperAssess:false,
      // Ad-hoc identities have no Team ID: allow the bundled Electron libraries.
      // Keep Hardened Runtime; the exception applies only to this application's code.
      optionsForFile: () => ({hardenedRuntime:true, entitlements:[
        'com.apple.security.cs.allow-jit',
        'com.apple.security.cs.disable-library-validation'
      ]})
    }} : {}),
    // No runtime npm dependencies. Only ship game code, assets and the manifest.
    ignore: file => Boolean(file) && !/^\/(?:package\.json$|(?:src|assets)(?:\/|$))/.test(file),
    win32metadata: { CompanyName: 'BasketDesktop', FileDescription: 'BasketDesktop — basket de bureau', ProductName: 'BasketDesktop' }
  });
  for (const target of paths) {
    fs.copyFileSync(path.join(root,'DEMARRER.txt'),path.join(target,'DEMARRER.txt'));
    console.log(`Application prête : ${target}`);
  }
})().catch(error => { console.error(error); process.exit(1); });
