// swift-tools-version: 5.9
import PackageDescription
let package = Package(name: "ZeninHelper", platforms: [.macOS(.v13)], products: [.executable(name: "zenin-helper", targets: ["ZeninHelper"])], targets: [.executableTarget(name: "ZeninHelper", linkerSettings: [.linkedFramework("CoreAudio"), .linkedFramework("AVFoundation"), .linkedFramework("AppKit")])])
