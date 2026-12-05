#!/bin/sh
# Xcode Cloud: node_modules is not in git, but the Capacitor Swift packages live there
# (see CapApp-SPM/Package.swift). Install them and generate the native config before xcodebuild.
set -e
export HOMEBREW_NO_AUTO_UPDATE=1
export HOMEBREW_NO_INSTALL_CLEANUP=1

if ! command -v node >/dev/null 2>&1; then
  brew install node
fi

cd "$CI_PRIMARY_REPOSITORY_PATH/mobile"
npm ci --no-audit --no-fund
npx cap sync ios
