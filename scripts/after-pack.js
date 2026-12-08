const fs = require('fs');
const path = require('path');

// Puts the app icon and version info into the Windows .exe.
// resedit is pure JavaScript, so this also works when building on macOS or Linux
// (rcedit needed wine there).
module.exports = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') {
    return;
  }

  const ResEdit = await import('resedit');
  const { appInfo } = context.packager;
  const exePath = path.join(context.appOutDir, `${appInfo.productFilename}.exe`);
  const iconPath = path.join(context.packager.info.buildResourcesDir, 'icon.ico');

  const exe = ResEdit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(iconPath));
  const [iconGroup] = ResEdit.Resource.IconGroupEntry.fromEntries(res.entries);
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    iconGroup ? iconGroup.id : 1,
    iconGroup ? iconGroup.lang : 1033,
    iconFile.icons.map((item) => item.data)
  );

  const [versionInfo] = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  if (versionInfo) {
    const [major, minor, patch] = appInfo.version.split('.').map((n) => parseInt(n, 10) || 0);
    versionInfo.setFileVersion(major, minor, patch, 0);
    versionInfo.setProductVersion(major, minor, patch, 0);
    for (const lang of versionInfo.getAllLanguagesForStringValues()) {
      versionInfo.setStringValues(lang, {
        FileDescription: appInfo.productName,
        ProductName: appInfo.productName,
        InternalName: appInfo.productFilename,
        OriginalFilename: `${appInfo.productFilename}.exe`,
        CompanyName: appInfo.companyName || appInfo.productName,
        LegalCopyright: appInfo.copyright,
        FileVersion: appInfo.version,
        ProductVersion: appInfo.version,
      });
    }
    versionInfo.outputToResourceEntries(res.entries);
  }

  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
};
