#!/bin/sh
# Xcode Cloud: node_modules is not in git, but the Capacitor Swift packages live there
# (see CapApp-SPM/Package.swift). Install them and generate the native config before xcodebuild.
# Capacitor 9 needs Node >= 24, so install it when the runner's Node is older or missing.
set -e
export HOMEBREW_NO_AUTO_UPDATE=1
export HOMEBREW_NO_INSTALL_CLEANUP=1

node_major() { node -v 2>/dev/null | sed 's/^v//; s/\..*//'; }

if [ "$(node_major || echo 0)" -lt 24 ] 2>/dev/null || ! command -v node >/dev/null 2>&1; then
  brew install node@24
  export PATH="$(brew --prefix node@24)/bin:$PATH"
fi
echo "node $(node -v), npm $(npm -v)"

cd "$CI_PRIMARY_REPOSITORY_PATH/mobile"
npm ci --no-audit --no-fund
npx cap sync ios
