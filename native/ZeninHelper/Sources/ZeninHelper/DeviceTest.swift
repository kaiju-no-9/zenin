import AppKit
import AVFoundation

final class DeviceTestController: NSObject, NSWindowDelegate {
  private let kind: String
  private var window: NSWindow!
  private var engine: AVAudioEngine?
  private var capture: AVCaptureSession?
  private let status = NSTextField(labelWithString: "Waiting for permission…")
  private let meter = NSLevelIndicator()

  init(kind: String) { self.kind = kind }

  func run() {
    let app = NSApplication.shared
    app.setActivationPolicy(.regular)
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 480, height: 340), styleMask: [.titled, .closable, .miniaturizable], backing: .buffered, defer: false)
    window.title = "Zenin \(kind == "camera" ? "Camera Preview" : "Microphone Test")"
    window.delegate = self
    window.center()
    let content = window.contentView!
    let help = NSTextField(labelWithString: "Live only. Close this window to stop the test.")
    help.frame = NSRect(x: 20, y: 300, width: 440, height: 22)
    content.addSubview(help)
    status.frame = NSRect(x: 20, y: 270, width: 440, height: 22)
    content.addSubview(status)
    if kind == "microphone" {
      meter.levelIndicatorStyle = .continuousCapacity
      meter.minValue = 0; meter.maxValue = 100
      meter.frame = NSRect(x: 20, y: 220, width: 440, height: 22)
      content.addSubview(meter)
    }
    window.makeKeyAndOrderFront(nil)
    app.activate(ignoringOtherApps: true)
    let media: AVMediaType = kind == "camera" ? .video : .audio
    AVCaptureDevice.requestAccess(for: media) { [weak self] granted in
      DispatchQueue.main.async {
        guard let self = self, self.window.isVisible else { return }
        guard granted else { self.status.stringValue = "Access denied. Change permission in System Settings."; return }
        if self.kind == "camera" { self.startCamera() } else { self.startMicrophone() }
      }
    }
    app.run()
  }

  private func startMicrophone() {
    let audio = AVAudioEngine()
    let input = audio.inputNode
    let format = input.outputFormat(forBus: 0)
    guard format.sampleRate > 0, format.channelCount > 0 else { status.stringValue = "No microphone input is available."; return }
    input.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
      guard let channels = buffer.floatChannelData, buffer.frameLength > 0 else { return }
      let samples = channels[0]
      let count = Int(buffer.frameLength)
      var sum: Float = 0
      for index in 0..<count { sum += samples[index] * samples[index] }
      let level = min(100, max(0, Double(sqrt(sum / Float(count))) * 300))
      DispatchQueue.main.async { self?.meter.doubleValue = level }
    }
    do { try audio.start(); engine = audio; status.stringValue = "Microphone active" }
    catch { input.removeTap(onBus: 0); status.stringValue = "Could not start the microphone." }
  }

  private func startCamera() {
    guard let device = AVCaptureDevice.default(for: .video), let input = try? AVCaptureDeviceInput(device: device) else { status.stringValue = "No camera is available."; return }
    let session = AVCaptureSession()
    guard session.canAddInput(input) else { status.stringValue = "Could not start the camera."; return }
    session.addInput(input)
    let preview = NSView(frame: NSRect(x: 20, y: 20, width: 440, height: 240))
    preview.wantsLayer = true
    let layer = AVCaptureVideoPreviewLayer(session: session)
    layer.frame = preview.bounds
    layer.videoGravity = .resizeAspect
    preview.layer?.addSublayer(layer)
    window.contentView?.addSubview(preview)
    capture = session
    session.startRunning()
    status.stringValue = "Camera preview active"
  }

  func windowWillClose(_ notification: Notification) {
    if let engine = engine { engine.inputNode.removeTap(onBus: 0); engine.stop(); self.engine = nil }
    capture?.stopRunning(); capture = nil
    NSApplication.shared.terminate(nil)
  }
}
