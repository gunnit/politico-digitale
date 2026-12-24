set -euo pipefail
device=$(cat simulator-id)
xcrun simctl bootstatus "$device" -b > /dev/null
app=LayoutCheck.app
mkdir -p "$app" proof/iphone
cp .github/qa/layout.js "$app/"
for route in *.html; do echo "${route%.html}"; done > "$app/routes.txt"
cat > "$app/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleExecutable</key><string>LayoutCheck</string>
<key>CFBundleIdentifier</key><string>eu.politicodigitale.LayoutCheck</string>
<key>CFBundleName</key><string>LayoutCheck</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>UIDeviceFamily</key><array><integer>1</integer></array>
<key>MinimumOSVersion</key><string>17.0</string>
<key>UILaunchScreen</key><dict/>
</dict></plist>
EOF
sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
xcrun --sdk iphonesimulator swiftc -swift-version 5 -sdk "$sdk" -target "$(uname -m)-apple-ios17.0-simulator" .github/qa/main.swift -o "$app/LayoutCheck"
codesign --force --sign - "$app"
xcrun simctl install "$device" "$app"
xcrun simctl launch "$device" eu.politicodigitale.LayoutCheck
docs="$(xcrun simctl get_app_container "$device" eu.politicodigitale.LayoutCheck data)/Documents"
for i in {1..100}; do
  if test -f "$docs/complete.txt"; then break; fi
  sleep 5
done
cp -R "$docs/." proof/iphone/
python3 - <<'PY'
from pathlib import Path
import json
data=json.loads(Path('proof/iphone/ios-pages.json').read_text())
for row in data:
 print('iOS',row['path'],row['w'],row['sw'],row['flags'][:1],row['broken'])
assert len(data)==len(list(Path('.').glob('*.html')))
left,right=json.loads(Path('proof/iphone/ios-controls.json').read_text())
print('Time',left,'Trip',right)
assert left[2] < right[0] and abs(left[1]-right[1])<1
PY
