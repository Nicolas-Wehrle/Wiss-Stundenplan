#!/usr/bin/env python3
"""Used by .github/workflows/ios.yml: switches the project to manual signing with the two App Store
profiles, installs them and writes the export options. Only changes the checkout it runs in.

Usage (in "ios app"): sign-manual.py <app profile> <widget profile> <export.plist>
"""
import datetime, plistlib, re, shutil, sys
from pathlib import Path

PROJECT = Path('Wiss_Stundenplan.xcodeproj/project.pbxproj')
FOLDERS = [Path.home() / 'Library/Developer/Xcode/UserData/Provisioning Profiles',
           Path.home() / 'Library/MobileDevice/Provisioning Profiles']


def profile(path):
    raw = Path(path).read_bytes()          # signed file with a plist inside
    return plistlib.loads(raw[raw.index(b'<?xml'):raw.index(b'</plist>') + 8])


def patch(project, bundle, uuid):
    """manual signing in every build configuration of this bundle ID"""
    count = 0

    def block(m):
        nonlocal count
        t = m.group(0)
        if f'PRODUCT_BUNDLE_IDENTIFIER = "{bundle}";' not in t:
            return t
        count += 1
        return t.replace('CODE_SIGN_STYLE = Automatic;',
                         'CODE_SIGN_STYLE = Manual;\n\t\t\t\t"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";\n'
                         f'\t\t\t\t"PROVISIONING_PROFILE_SPECIFIER[sdk=iphoneos*]" = "{uuid}";')
    out = re.sub(r'buildSettings = \{.*?\n\t\t\t\};', block, project, flags=re.S)
    if not count:
        sys.exit(f'{bundle} is not in the Xcode project')
    return out


def main(app, widget, export):
    text, used, team = PROJECT.read_text(encoding='utf-8'), {}, None
    for path, want in ((app, 'dandev.Wiss-Stundenplan'), (widget, 'dandev.Wiss-Stundenplan.Widget')):
        p = profile(path)
        team, bundle = p['Entitlements']['application-identifier'].split('.', 1)
        if bundle != want:
            sys.exit(f'{Path(path).name}: this profile is for {bundle}, expected {want}')
        if p.get('ProvisionedDevices') or p.get('ProvisionsAllDevices'):
            sys.exit(f'{want}: this is not an "App Store" profile')
        if p['ExpirationDate'] < datetime.datetime.now():
            sys.exit(f'{want}: the profile has run out')
        for folder in FOLDERS:
            folder.mkdir(parents=True, exist_ok=True)
            shutil.copy(path, folder / (p['UUID'] + '.mobileprovision'))
        text = patch(text, bundle, p['UUID'])
        used[bundle] = p['UUID']
    PROJECT.write_text(text, encoding='utf-8')
    with open(export, 'wb') as f:
        plistlib.dump({'method': 'app-store-connect', 'destination': 'export', 'signingStyle': 'manual',
                       'signingCertificate': 'Apple Distribution', 'teamID': team, 'provisioningProfiles': used,
                       'manageAppVersionAndBuildNumber': False}, f)
    print('manual signing ready for', ', '.join(used))


if __name__ == '__main__':
    main(*sys.argv[1:4])
