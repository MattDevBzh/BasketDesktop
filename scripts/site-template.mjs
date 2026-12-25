// Only use a complete, stable release. Construct links from expected filenames
// instead of injecting HTML or arbitrary asset URLs from the GitHub response.
export function renderSite(template, release) {
  const version = release.tag_name;
  if (release.draft !== false || release.prerelease !== false || !/^v\d+\.\d+\.\d+$/.test(version)) {
    throw new Error('Version publique stable requise');
  }
  const fields = { version };
  const names = {
    windows: 'BasketDesktop-Windows-x64-' + version + '.zip',
    silicon: 'BasketDesktop-macOS-arm64-' + version + '.zip',
    intel: 'BasketDesktop-macOS-x64-' + version + '.zip',
    sha: 'SHA256SUMS.txt',
  };
  for (const [platform, name] of Object.entries(names)) {
    const url = 'https://github.com/MattDevBzh/BasketDesktop/releases/download/' + version + '/' + name;
    const asset = release.assets.find(entry => entry.name === name);
    if (asset?.state !== 'uploaded' || !(asset.size > 0) || asset.browser_download_url !== url) {
      throw new Error('Fichier absent ou invalide : ' + name);
    }
    fields[platform + 'Url'] = url;
    fields[platform + 'Size'] = Math.ceil(asset.size / 1e6) + ' Mo';
  }
  return template.replace(/{{(.*?)}}/g, (_, key) => {
    if (!Object.hasOwn(fields, key)) throw new Error('Champ inconnu : ' + key);
    return fields[key];
  });
}
