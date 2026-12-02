import { XcodeProject } from 'expo/config-plugins';

import {
  NS_ENTITLEMENTS_FILE_NAME,
  NS_FILES,
  NS_MAIN_FILE_NAME,
  NS_SPM_MIN_VERSION,
  NS_SPM_PACKAGE_NAME,
  NS_SPM_PACKAGE_URL,
  NS_SPM_PRODUCT,
  NS_TARGET_NAME,
} from './withIosPushNotifications.constants';

const fs = require('fs');

/**
 * Create a file if it doesn't exist.
 * @param filePath - The path to the file
 * @param content - The content to write to the file
 */
export const createFileIfNoneExists = (
  filePath: string,
  content: string
): void => {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, content);
  }
};

/**
 * Xcode build settings
 */
type BuildSettings = {
  SWIFT_VERSION?: string;
  CODE_SIGN_STYLE?: string;
  CODE_SIGN_IDENTITY?: string;
  OTHER_CODE_SIGN_FLAGS?: string;
  DEVELOPMENT_TEAM?: string;
  PROVISIONING_PROFILE_SPECIFIER?: string;
  PRODUCT_NAME?: string;
  CODE_SIGN_ENTITLEMENTS?: string;
};

/**
 * Retrieve Swift version and code signing settings from main target to apply to
 * dependency targets.
 * @param xcconfigs - Xcode project configuration
 * @returns Build settings
 */
export const extractBuildSettings = (
  xcconfigs: Record<string, any>
): BuildSettings => {
  let swiftVersion;
  for (const configUUID of Object.keys(xcconfigs)) {
    const buildSettings = xcconfigs[configUUID]?.buildSettings;
    if (!swiftVersion && buildSettings && buildSettings.SWIFT_VERSION) {
      swiftVersion = buildSettings.SWIFT_VERSION;
      return buildSettings;
    }
  }

  return { SWIFT_VERSION: swiftVersion };
};

/**
 * Add the notification service target to the Xcode project
 * @param xcodeProject - The Xcode project
 * @param bundleIdentifier - The bundle identifier
 * @returns The target
 */
export const addNotificationServiceTarget = (
  xcodeProject: XcodeProject,
  bundleIdentifier: string
) => {
  return xcodeProject.addTarget(
    NS_TARGET_NAME,
    'app_extension',
    NS_TARGET_NAME,
    `${bundleIdentifier}.${NS_TARGET_NAME}`
  );
};

/**
 * Add the notification service group to the Xcode project
 * @param xcodeProject - The Xcode project
 * @returns The group
 */
export const addNotificationServiceGroup = (xcodeProject: XcodeProject) => {
  const objects = xcodeProject.hash.project.objects;
  const groups = objects.PBXGroup;

  // Add the relevant files to the PBX group.
  const itblNotificationServiceGroup = xcodeProject.addPbxGroup(
    NS_FILES,
    NS_TARGET_NAME,
    NS_TARGET_NAME
  );

  for (const groupUUID of Object.keys(groups)) {
    if (
      typeof groups[groupUUID] === 'object' &&
      groups[groupUUID].name === undefined &&
      groups[groupUUID].path === undefined
    ) {
      xcodeProject.addToPbxGroup(itblNotificationServiceGroup.uuid, groupUUID);
    }
  }

  return itblNotificationServiceGroup;
};

/**
 * Apply the build settings to the notification service target
 * @param currentBuildSettings - The current build settings
 * @param newBuildSettings - The new build settings
 */
const applyBuildSettings = (
  currentBuildSettings: BuildSettings,
  newBuildSettings: BuildSettings
) => {
  currentBuildSettings.CODE_SIGN_ENTITLEMENTS = `${NS_TARGET_NAME}/${NS_ENTITLEMENTS_FILE_NAME}`;

  const valuesToUpdate = [
    'SWIFT_VERSION',
    'CODE_SIGN_STYLE',
    'CODE_SIGN_IDENTITY',
    'OTHER_CODE_SIGN_FLAGS',
    'DEVELOPMENT_TEAM',
    'PROVISIONING_PROFILE_SPECIFIER',
  ] as (keyof BuildSettings)[];

  valuesToUpdate.forEach((value) => {
    if (newBuildSettings[value]) {
      currentBuildSettings[value] = newBuildSettings[value];
    }
  });
};

/**
 * Update the build settings for the notification service target
 * @param xcodeProject - The Xcode project
 * @param buildSettings - The build settings
 */
export const updateBuildSettings = (xcodeProject: XcodeProject) => {
  const xcconfigs = xcodeProject.hash.project.objects.XCBuildConfiguration;
  const newBuildSettings = extractBuildSettings(xcconfigs);

  for (const configUUID of Object.keys(xcconfigs)) {
    const buildSettings = xcconfigs[configUUID].buildSettings;
    if (buildSettings && buildSettings.PRODUCT_NAME === `"${NS_TARGET_NAME}"`) {
      applyBuildSettings(buildSettings, newBuildSettings);
    }
  }
};

/**
 * Add the build phases for the notification service target
 * @param xcodeProject - The Xcode project
 * @param targetUUID - The target UUID
 */
export const addBuildPhases = (
  xcodeProject: XcodeProject,
  targetUUID: string
) => {
  xcodeProject.addBuildPhase(
    [NS_MAIN_FILE_NAME],
    'PBXSourcesBuildPhase',
    'Sources',
    targetUUID
  );

  xcodeProject.addBuildPhase(
    ['UserNotifications.framework'],
    'PBXFrameworksBuildPhase',
    'Frameworks',
    targetUUID
  );
};

/**
 * Get the UUID of the notification service target
 * @param xcodeProject - The Xcode project
 * @returns The target UUID, or `undefined` if the target does not exist
 */
export const getNotificationServiceTargetUUID = (
  xcodeProject: XcodeProject
): string | undefined => {
  const targets = xcodeProject.hash.project.objects.PBXNativeTarget ?? {};
  return Object.keys(targets)
    .find((key) => key.endsWith('_comment') && targets[key] === NS_TARGET_NAME)
    ?.replace(/_comment$/, '');
};

/**
 * Link the `IterableAppExtensions` Swift package product to the notification
 * service target. Adds the package reference to the project if it is missing.
 * Does nothing if the target already links the product.
 * @param xcodeProject - The Xcode project
 * @param targetUUID - The notification service target UUID
 */
export const addAppExtensionsPackage = (
  xcodeProject: XcodeProject,
  targetUUID: string
) => {
  const objects = xcodeProject.hash.project.objects;
  objects.XCRemoteSwiftPackageReference =
    objects.XCRemoteSwiftPackageReference || {};
  objects.XCSwiftPackageProductDependency =
    objects.XCSwiftPackageProductDependency || {};
  const packages = objects.XCRemoteSwiftPackageReference;
  const products = objects.XCSwiftPackageProductDependency;
  const target = objects.PBXNativeTarget[targetUUID];
  const packageComment = `XCRemoteSwiftPackageReference "${NS_SPM_PACKAGE_NAME}"`;
  const normalizeURL = (url?: string) =>
    url
      ?.replace(/"/g, '')
      .replace(/\/$/, '')
      .replace(/\.git$/, '')
      .toLowerCase();

  let packageUUID = Object.keys(packages).find(
    (key) =>
      !key.endsWith('_comment') &&
      normalizeURL(packages[key].repositoryURL) ===
        normalizeURL(NS_SPM_PACKAGE_URL)
  );

  const isLinked = (target.packageProductDependencies ?? []).some(
    ({ value }: { value: string }) =>
      products[value]?.package === packageUUID &&
      products[value]?.productName === NS_SPM_PRODUCT
  );
  if (packageUUID && isLinked) {
    return;
  }

  if (!packageUUID) {
    packageUUID = xcodeProject.generateUuid() as string;
    packages[packageUUID] = {
      isa: 'XCRemoteSwiftPackageReference',
      repositoryURL: `"${NS_SPM_PACKAGE_URL}"`,
      requirement: {
        kind: 'upToNextMajorVersion',
        minimumVersion: NS_SPM_MIN_VERSION,
      },
    };
    packages[`${packageUUID}_comment`] = packageComment;

    const project = xcodeProject.getFirstProject().firstProject;
    project.packageReferences = project.packageReferences || [];
    project.packageReferences.push({
      value: packageUUID,
      comment: packageComment,
    });
  }

  const productUUID = xcodeProject.generateUuid() as string;
  products[productUUID] = {
    isa: 'XCSwiftPackageProductDependency',
    package: packageUUID,
    package_comment: packageComment,
    productName: NS_SPM_PRODUCT,
  };
  products[`${productUUID}_comment`] = NS_SPM_PRODUCT;
  target.packageProductDependencies = target.packageProductDependencies || [];
  target.packageProductDependencies.push({
    value: productUUID,
    comment: NS_SPM_PRODUCT,
  });

  const buildFileUUID = xcodeProject.generateUuid() as string;
  const buildFileComment = `${NS_SPM_PRODUCT} in Frameworks`;
  objects.PBXBuildFile[buildFileUUID] = {
    isa: 'PBXBuildFile',
    productRef: productUUID,
    productRef_comment: NS_SPM_PRODUCT,
  };
  objects.PBXBuildFile[`${buildFileUUID}_comment`] = buildFileComment;
  xcodeProject
    .pbxFrameworksBuildPhaseObj(targetUUID)
    .files.push({ value: buildFileUUID, comment: buildFileComment });
};
