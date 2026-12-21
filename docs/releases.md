# Release preparation

## Checks

On macOS, install Node.js 22.14 or newer and the Xcode command line tools, then run the following from the repository root.

```sh
npm ci
npm run typecheck
npm test
npm run lint
npm run build
npm run test:swift
npm run build:helper
```

The Raycast lint command contacts Raycast to validate the author and extension schema. It requires network access. Use the Raycast account username in the manifest before submission.

The GitHub Actions build runs on Apple Silicon and Intel macOS runners. Hardware routing, permission prompts, visible capture windows and Raycast restart recovery still need the [manual validation](../ZENIN.md#manual-validation-before-public-beta) on real Macs.

## Helper artifacts

Run `npm run package:helper` on macOS with Xcode tools. It builds a universal helper and writes `zenin-helper-macos-universal`, `SHA256SUMS`, and `BUILD-INFO.txt` into `dist/helper-release/`. The build information records the source commit and toolchain versions. A tag matching `v*` or a manual workflow run produces the same files as a GitHub Actions artifact.

To use the downloaded helper, place it at a stable local path, make it executable if needed, and set that full path in Zenin's extension preferences. The checksum can be checked from the directory containing the files with `shasum -a 256 -c SHA256SUMS`. Rebuilding with a different Xcode version may change the binary bytes.

## Release checklist

1. Run the automated checks and complete the hardware validation on supported Macs.
2. Update [release notes](../CHANGELOG.md) and choose a version tag.
3. Capture screenshots of the dashboard and profile editor using sample data. Raycast recommends 2000 × 1250 PNG images with a consistent background for Store screenshots.
4. Tag the tested commit. Download the helper workflow artifact and attach the binary, checksums, and build information to the GitHub release with the release notes.
5. Review [Raycast’s preparation guidance](https://developers.raycast.com/basics/prepare-an-extension-for-store) and [publishing instructions](https://developers.raycast.com/basics/publish-an-extension). Confirm the helper distribution approach and author account are suitable for Store review before submitting a pull request to Raycast.

Store publication and release creation are separate steps. No release is created automatically by the artifact workflow.
