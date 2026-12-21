// swift-tools-version: 5.9
import PackageDescription
import Foundation
let infoPlist = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("Helper-Info.plist").path
let package = Package(
  name: "ZeninHelper",
  platforms: [.macOS(.v13)],
  products: [.executable(name: "zenin-helper", targets: ["ZeninHelper"])],
  targets: [
    .executableTarget(name: "ZeninHelper", linkerSettings: [
      .linkedFramework("CoreAudio"), .linkedFramework("AVFoundation"),
      .linkedFramework("AppKit"), .linkedFramework("EventKit"),
      .unsafeFlags(["-Xlinker", "-sectcreate", "-Xlinker", "__TEXT", "-Xlinker", "__info_plist", "-Xlinker", infoPlist]),
    ]),
    .testTarget(name: "ZeninHelperTests", dependencies: ["ZeninHelper"]),
  ]
)
