import AppKit
import AVFoundation
import CoreAudio
import Foundation

struct Failure: Error { let code: String; let message: String; let retryable: Bool = false }
func success(_ data: Any) { emit(["protocolVersion": 1, "ok": true, "requestId": UUID().uuidString, "data": data]) }
func failure(_ error: Failure) { emit(["protocolVersion": 1, "ok": false, "requestId": UUID().uuidString, "error": ["code": error.code, "message": error.message, "retryable": error.retryable]]) }
func emit(_ envelope: [String: Any]) { guard JSONSerialization.isValidJSONObject(envelope), let data = try? JSONSerialization.data(withJSONObject: envelope, options: [.sortedKeys]), let text = String(data: data, encoding: .utf8) else { print("{\"protocolVersion\":1,\"ok\":false,\"error\":{\"code\":\"SERIALIZATION_FAILED\",\"message\":\"The helper could not encode its response.\",\"retryable\":false}}") ; return }; print(text) }
func address(_ selector: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal, _ element: AudioObjectPropertyElement = kAudioObjectPropertyElementMain) -> AudioObjectPropertyAddress { AudioObjectPropertyAddress(mSelector: selector, mScope: scope, mElement: element) }
func stringProperty(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector) -> String? {
  var a = address(selector)
  var size = UInt32(MemoryLayout<Unmanaged<CFString>>.size)
  var value: Unmanaged<CFString>?
  let status = withUnsafeMutablePointer(to: &value) { pointer in
    AudioObjectGetPropertyData(object, &a, 0, nil, &size, UnsafeMutableRawPointer(pointer))
  }
  guard status == noErr, let string = value else { return nil }
  return string.takeUnretainedValue() as String
}
func uint32(_ object: AudioObjectID, _ selector: AudioObjectPropertySelector, _ scope: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> UInt32? { var a = address(selector, scope); var size = UInt32(MemoryLayout<UInt32>.size); var value: UInt32 = 0; guard AudioObjectGetPropertyData(object, &a, 0, nil, &size, &value) == noErr else { return nil }; return value }
func devices() -> [AudioObjectID] { var a = address(kAudioHardwarePropertyDevices); var size: UInt32 = 0; guard AudioObjectGetPropertyDataSize(AudioObjectID(kAudioObjectSystemObject), &a, 0, nil, &size) == noErr else { return [] }; var ids = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size); guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &a, 0, nil, &size, &ids) == noErr else { return [] }; return ids }
func defaultID(_ selector: AudioObjectPropertySelector) -> AudioObjectID? { uint32(AudioObjectID(kAudioObjectSystemObject), selector) }
func deviceUID(_ id: AudioObjectID) -> String? { stringProperty(id, kAudioDevicePropertyDeviceUID) }
func volume(_ id: AudioObjectID) -> Float? { var a = address(kAudioDevicePropertyVolumeScalar, kAudioDevicePropertyScopeOutput); var size = UInt32(MemoryLayout<Float>.size); var value: Float = 0; guard AudioObjectGetPropertyData(id, &a, 0, nil, &size, &value) == noErr else { return nil }; return value }
func hasStreams(_ id: AudioObjectID, _ scope: AudioObjectPropertyScope) -> Bool { var a = address(kAudioDevicePropertyStreamConfiguration, scope); var size: UInt32 = 0; guard AudioObjectGetPropertyDataSize(id, &a, 0, nil, &size) == noErr, size > 0 else { return false }; let raw = UnsafeMutableRawPointer.allocate(byteCount: Int(size), alignment: MemoryLayout<AudioBufferList>.alignment); defer { raw.deallocate() }; guard AudioObjectGetPropertyData(id, &a, 0, nil, &size, raw) == noErr else { return false }; let list = raw.assumingMemoryBound(to: AudioBufferList.self); return list.pointee.mNumberBuffers > 0 }
func settable(_ id: AudioObjectID, _ addr: AudioObjectPropertyAddress) -> Bool { var a = addr; var yes = DarwinBoolean(false); return AudioObjectIsPropertySettable(id, &a, &yes) == noErr && yes.boolValue }
func audioList() -> [[String: Any]] {
  let input = defaultID(kAudioHardwarePropertyDefaultInputDevice)
  let output = defaultID(kAudioHardwarePropertyDefaultOutputDevice)
  return devices().compactMap { id in
    guard let uid = deviceUID(id) else { return nil }
    var item: [String: Any] = [
      "id": uid,
      "name": stringProperty(id, kAudioObjectPropertyName) ?? "Unknown device",
      "hasInput": hasStreams(id, kAudioDevicePropertyScopeInput),
      "hasOutput": hasStreams(id, kAudioDevicePropertyScopeOutput),
      "isDefaultInput": id == input,
      "isDefaultOutput": id == output,
      "isConnectedOrAvailable": true,
      "canSetOutputVolume": settable(id, address(kAudioDevicePropertyVolumeScalar, kAudioDevicePropertyScopeOutput)),
      "canSetOutputMute": false,
    ]
    if let manufacturer = stringProperty(id, kAudioObjectPropertyManufacturer) { item["manufacturer"] = manufacturer }
    if let outputVolume = volume(id) { item["outputVolume"] = outputVolume } else { item["outputVolume"] = NSNull() }
    return item
  }
}
func setDefault(_ uid: String, direction: String) throws -> String { guard let id = devices().first(where: { deviceUID($0) == uid }) else { throw Failure(code: "DEVICE_NOT_FOUND", message: "The selected audio device is not currently available.") }; let selector = direction == "input" ? kAudioHardwarePropertyDefaultInputDevice : kAudioHardwarePropertyDefaultOutputDevice; var a = address(selector); guard settable(AudioObjectID(kAudioObjectSystemObject), a) else { throw Failure(code: "PROPERTY_NOT_SETTABLE", message: "macOS does not allow changing this default audio device.") }; var value = id; let status = AudioObjectSetPropertyData(AudioObjectID(kAudioObjectSystemObject), &a, 0, nil, UInt32(MemoryLayout<AudioObjectID>.size), &value); guard status == noErr else { throw Failure(code: "CORE_AUDIO_ERROR", message: "macOS could not change the default audio device.") }; for _ in 0..<20 { if defaultID(selector) == id { return uid }; Thread.sleep(forTimeInterval: 0.05) }; throw Failure(code: "OPERATION_TIMEOUT", message: "macOS did not verify the selected audio device.") }
func setVolume(_ percent: Float) throws -> Float { guard let id = defaultID(kAudioHardwarePropertyDefaultOutputDevice) else { throw Failure(code: "DEVICE_NOT_FOUND", message: "No default output device is available.") }; var a = address(kAudioDevicePropertyVolumeScalar, kAudioDevicePropertyScopeOutput); guard settable(id, a) else { throw Failure(code: "PROPERTY_UNSUPPORTED", message: "The current output device does not expose writable volume.") }; var value = percent / 100; let status = AudioObjectSetPropertyData(id, &a, 0, nil, UInt32(MemoryLayout<Float>.size), &value); guard status == noErr else { throw Failure(code: "CORE_AUDIO_ERROR", message: "macOS could not set output volume.") }; for _ in 0..<20 { if let actual = volume(id), abs(actual - value) < 0.02 { return actual * 100 }; Thread.sleep(forTimeInterval: 0.05) }; throw Failure(code: "OPERATION_TIMEOUT", message: "macOS did not verify the requested output volume.") }
func launchApp(_ bundleID: String) throws { guard let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: bundleID) else { throw Failure(code: "APP_NOT_INSTALLED", message: "The selected meeting application is not installed.") }; NSWorkspace.shared.openApplication(at: url, configuration: NSWorkspace.OpenConfiguration()) }
func parse(_ flag: String, _ args: [String]) -> String? { guard let i = args.firstIndex(of: flag), i + 1 < args.count else { return nil }; return args[i + 1] }
let args = Array(CommandLine.arguments.dropFirst());
if args.count == 2 && args[0] == "--interactive" && ["microphone", "camera"].contains(args[1]) {
  let controller = DeviceTestController(kind: args[1])
  withExtendedLifetime(controller) { controller.run() }
  exit(0)
}
do {
  guard args.first == "--json" else { throw Failure(code: "INVALID_REQUEST", message: "Use the --json protocol.") }; let a = Array(args.dropFirst()); guard a.count >= 2 else { throw Failure(code: "INVALID_REQUEST", message: "An operation is required.") }
  switch "\(a[0]) \(a[1])" {
  case "audio list": success(audioList())
  case "audio get-defaults": let i = defaultID(kAudioHardwarePropertyDefaultInputDevice).flatMap(deviceUID); let o = defaultID(kAudioHardwarePropertyDefaultOutputDevice).flatMap(deviceUID); let v = defaultID(kAudioHardwarePropertyDefaultOutputDevice).flatMap(volume).map { Double($0 * 100) }; success(["inputId": i as Any? ?? NSNull(), "outputId": o as Any? ?? NSNull(), "outputVolume": v as Any? ?? NSNull()])
  case "audio set-default": guard let uid = parse("--device-id", a), let d = parse("--direction", a), ["input", "output"].contains(d) else { throw Failure(code: "INVALID_REQUEST", message: "A direction and device ID are required.") }; success(["deviceId": try setDefault(uid, direction: d)])
  case "audio set-volume": guard let raw = parse("--value", a), let value = Float(raw), (0...100).contains(value) else { throw Failure(code: "INVALID_REQUEST", message: "Volume must be between 0 and 100.") }; success(["percent": try setVolume(value)])
  case "apps list": let values: [[String: Any]] = NSWorkspace.shared.runningApplications.compactMap { app in guard let bid = app.bundleIdentifier else { return nil }; return ["bundleId": bid, "name": app.localizedName ?? bid, "running": true, "hidden": app.isHidden] }; success(values)
  case "apps resolve": guard let bid = parse("--bundle-id", a), let url = NSWorkspace.shared.urlForApplication(withBundleIdentifier: bid) else { throw Failure(code: "APP_NOT_INSTALLED", message: "The selected application is not installed.") }; success(["bundleId": bid, "path": url.path])
  case "apps launch": guard let bid = parse("--bundle-id", a) else { throw Failure(code: "INVALID_REQUEST", message: "A bundle ID is required.") }; try launchApp(bid); success(["bundleId": bid])
  case "apps hide", "apps unhide": guard let bid = parse("--bundle-id", a), let app = NSRunningApplication.runningApplications(withBundleIdentifier: bid).first else { throw Failure(code: "APP_NOT_INSTALLED", message: "The selected application is not currently running.") }; let hide = a[1] == "hide"; let ok = hide ? app.hide() : app.unhide(); guard ok else { throw Failure(code: "PERMISSION_DENIED", message: "macOS did not allow the application visibility change. You can hide or show it manually.") }; guard app.isHidden == hide else { throw Failure(code: "OPERATION_TIMEOUT", message: "macOS did not verify the application visibility change.") }; success(["bundleId": bid, "hidden": hide])
  case "camera list": var cameraTypes: [AVCaptureDevice.DeviceType] = [.builtInWideAngleCamera]; if #available(macOS 14.0, *) { cameraTypes.append(.external) }; let discovery = AVCaptureDevice.DiscoverySession(deviceTypes: cameraTypes, mediaType: .video, position: .unspecified); success(discovery.devices.map { ["id": $0.uniqueID, "name": $0.localizedName] })
  case "calendar status": success(["status": calendarStatus()])
  case "calendar request": requestCalendarAccess()
  case "calendar list": success(try upcomingMeetings())
  case "system open-privacy-settings": let pane = parse("--pane", a) ?? "camera"; guard ["camera", "microphone", "calendar", "accessibility"].contains(pane), let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_\(pane.capitalized)") else { throw Failure(code: "INVALID_REQUEST", message: "Unsupported privacy settings pane.") }; success(["opened": NSWorkspace.shared.open(url)])
  case "shortcuts run": guard let name = parse("--name", a), !name.isEmpty else { throw Failure(code: "INVALID_REQUEST", message: "A Shortcut name is required.") }; let path = "/usr/bin/shortcuts"; guard FileManager.default.isExecutableFile(atPath: path) else { throw Failure(code: "SHORTCUT_NOT_FOUND", message: "The macOS Shortcuts command is not available on this Mac.") }; let task = Process(); task.executableURL = URL(fileURLWithPath: path); task.arguments = ["run", name]; task.standardOutput = FileHandle.nullDevice; task.standardError = FileHandle.nullDevice; try task.run(); task.waitUntilExit(); guard task.terminationStatus == 0 else { throw Failure(code: "SHORTCUT_FAILED", message: "The configured Shortcut did not complete successfully.") }; success(["name": name])
  case "url open": guard let raw = parse("--value", a), let url = URL(string: raw), ["https", "http"].contains(url.scheme?.lowercased() ?? "") else { throw Failure(code: "INVALID_URL", message: "Only HTTP and HTTPS meeting links are allowed.") }; success(["opened": NSWorkspace.shared.open(url)])
  default: throw Failure(code: "INVALID_REQUEST", message: "The requested operation is not supported.")
  }
} catch let error as Failure { failure(error) } catch { failure(Failure(code: "OPERATION_FAILED", message: "The operation could not be completed.")) }
