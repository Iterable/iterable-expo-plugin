import fs from 'fs';
import os from 'os';
import path from 'path';
import xcode from 'xcode';

import {
  NS_SPM_MIN_VERSION,
  NS_SPM_PACKAGE_URL,
  NS_SPM_PRODUCT,
  NS_TARGET_NAME,
} from '../src/withPushNotifications/withIosPushNotifications.constants';
import {
  addAppExtensionsPackage,
  getNotificationServiceTargetUUID,
} from '../src/withPushNotifications/withIosPushNotifications.utils';

const TARGET_UUID = '00000000000000000000000A';

const PBXPROJ = `// !$*UTF8*$!
{
	archiveVersion = 1;
	classes = {
	};
	objectVersion = 54;
	objects = {

/* Begin PBXBuildFile section */
/* End PBXBuildFile section */

/* Begin PBXFrameworksBuildPhase section */
		00000000000000000000000B /* Frameworks */ = {
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXNativeTarget section */
		${TARGET_UUID} /* ${NS_TARGET_NAME} */ = {
			isa = PBXNativeTarget;
			buildPhases = (
				00000000000000000000000B /* Frameworks */,
			);
			name = ${NS_TARGET_NAME};
			productType = "com.apple.product-type.app-extension";
		};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		00000000000000000000000C /* Project object */ = {
			isa = PBXProject;
			targets = (
				${TARGET_UUID} /* ${NS_TARGET_NAME} */,
			);
		};
/* End PBXProject section */
	};
	rootObject = 00000000000000000000000C /* Project object */;
}
`;

const parseProject = (contents = PBXPROJ) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iterable-pbxproj-'));
  const file = path.join(dir, 'project.pbxproj');
  fs.writeFileSync(file, contents);
  return xcode.project(file).parseSync();
};

const count = (str: string, value: string) => str.split(value).length - 1;

describe('getNotificationServiceTargetUUID', () => {
  it('returns the notification service target UUID', () => {
    expect(getNotificationServiceTargetUUID(parseProject())).toBe(TARGET_UUID);
  });

  it('returns undefined when the target does not exist', () => {
    const project = parseProject(PBXPROJ.replace(/IterableExpoRichPush/g, 'X'));
    expect(getNotificationServiceTargetUUID(project)).toBeUndefined();
  });
});

describe('addAppExtensionsPackage', () => {
  it('adds the Swift package and links the product to the target', () => {
    const project = parseProject();
    addAppExtensionsPackage(project, TARGET_UUID);
    const output = project.writeSync();

    expect(output).toContain(`repositoryURL = "${NS_SPM_PACKAGE_URL}";`);
    expect(output).toContain('kind = upToNextMajorVersion;');
    expect(output).toContain(`minimumVersion = ${NS_SPM_MIN_VERSION};`);
    expect(output).toContain(`productName = ${NS_SPM_PRODUCT};`);
    expect(output).toMatch(
      /packageReferences = \(\s+\w+ \/\* XCRemoteSwiftPackageReference "iterable-swift-sdk" \*\/,/
    );
    expect(output).toMatch(
      new RegExp(
        `packageProductDependencies = \\(\\s+\\w+ /\\* ${NS_SPM_PRODUCT} \\*/,`
      )
    );
    expect(output).toMatch(
      new RegExp(
        `files = \\(\\s+\\w+ /\\* ${NS_SPM_PRODUCT} in Frameworks \\*/,`
      )
    );
    expect(output).toMatch(
      new RegExp(
        `isa = PBXBuildFile; productRef = \\w+ /\\* ${NS_SPM_PRODUCT} \\*/;`
      )
    );
  });

  it('writes a project that parses back to the same package graph', () => {
    const project = parseProject();
    addAppExtensionsPackage(project, TARGET_UUID);
    const reparsed = parseProject(project.writeSync());
    const objects = reparsed.hash.project.objects;
    const target = objects.PBXNativeTarget[TARGET_UUID];
    const product =
      objects.XCSwiftPackageProductDependency[
        target.packageProductDependencies[0].value
      ];

    expect(product.productName).toBe(NS_SPM_PRODUCT);
    expect(
      objects.XCRemoteSwiftPackageReference[product.package].repositoryURL
    ).toBe(`"${NS_SPM_PACKAGE_URL}"`);
  });

  it('does not add the package or product twice', () => {
    const project = parseProject();
    addAppExtensionsPackage(project, TARGET_UUID);
    addAppExtensionsPackage(project, TARGET_UUID);
    const output = parseProject(project.writeSync());
    addAppExtensionsPackage(output, TARGET_UUID);
    const contents = output.writeSync();

    expect(count(contents, 'isa = XCRemoteSwiftPackageReference;')).toBe(1);
    expect(count(contents, 'isa = XCSwiftPackageProductDependency;')).toBe(1);
    expect(count(contents, `${NS_SPM_PRODUCT} in Frameworks */,`)).toBe(1);
  });

  it('reuses a package reference that already exists in the project', () => {
    const project = parseProject();
    const objects = project.hash.project.objects;
    objects.XCRemoteSwiftPackageReference = {
      EXISTING: {
        isa: 'XCRemoteSwiftPackageReference',
        repositoryURL: `"${NS_SPM_PACKAGE_URL.replace(/\.git$/, '/')}"`,
        requirement: { kind: 'upToNextMajorVersion', minimumVersion: '6.0.0' },
      },
      EXISTING_comment: 'XCRemoteSwiftPackageReference "iterable-swift-sdk"',
    };

    addAppExtensionsPackage(project, TARGET_UUID);

    const productUUID =
      objects.PBXNativeTarget[TARGET_UUID].packageProductDependencies[0].value;
    expect(objects.XCSwiftPackageProductDependency[productUUID].package).toBe(
      'EXISTING'
    );
    expect(
      Object.keys(objects.XCRemoteSwiftPackageReference).filter(
        (key) => !key.endsWith('_comment')
      )
    ).toEqual(['EXISTING']);
  });
});
