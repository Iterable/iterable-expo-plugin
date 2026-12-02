# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic
Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- The `IterableExpoRichPush` notification service extension now links
  `IterableAppExtensions` from `iterable-swift-sdk` through Swift Package
  Manager instead of the `Iterable-iOS-AppExtensions` pod, because CocoaPods
  trunk is read-only and 6.7.5 is the last version published there (SDK-873).
  `expo prebuild` removes the extension's `Podfile` target added by earlier
  versions of this plugin.
- `ExpoAdapterIterable` now finds `IterableSDK` when
  `@iterable/react-native-sdk` installs it through Swift Package Manager
  (4.1.0 and later). It still builds with 3.x and 4.0.x, which use the pod.
- Widened the `@iterable/react-native-sdk` peer dependency to
  `^3.0.0 || ^4.0.0`.

## [1.1.1] - 2026-11-16

### Added
- Podfile `post_install` injection that sets `IPHONEOS_DEPLOYMENT_TARGET` to 15.1
  for Pods targets below 15.1 (Xcode 27 / IterableSDKResources workaround).

### Changed
- Verified against `@iterable/react-native-sdk` 3.2.1 (lockfiles; peer remains
  `^3.0.0`).

## [1.1.0] - 2026-07-01

### Changed
- Updated `expo` to `^55.0.0` (Expo SDK 55)
- Updated `react` to `19.2.0`
- Updated `react-native` to `0.83.2`
- Updated `@iterable/react-native-sdk` peer dependency to `^3.0.0`
- Updated minimum Node.js version to `20.19.4`

### Notes
- Expo SDK 55 requires React Native's New Architecture
- Tested with Expo SDK 55

## [1.1.0] - 2026-06-24

### Changed
- Updated to Expo SDK 55 (React Native 0.83.2, React 19.2.0)
- Updated `@iterable/react-native-sdk` peer dependency to `^3.0.0`
- Updated minimum Node.js version to 20.19.4

## [1.0.1] - 2025-07-16

### Changed
- Updated `@iterable/react-native-sdk` to `^2.0.2`
- Updated `expo` to `~53.0.19`
- Updated `react` to `19.0.0`
- Updated `react-native` to `0.79.5`

## [1.0.0] - 2025-05-12

### Added
- Initial release of `@iterable/expo-plugin`
- Config plugin for integrating `@iterable/react-native-sdk` with Expo projects
- Example project setup
- Comprehensive documentation

### Dependencies
- Compatible with `@iterable/react-native-sdk` version ^2.0.0-beta.1
- Supports Expo SDK 52
- Requires React Native 0.75.3 or higher
