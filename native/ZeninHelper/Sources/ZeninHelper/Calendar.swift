import EventKit
import Foundation

func calendarStatus() -> String {
  let status = EKEventStore.authorizationStatus(for: .event)
  if #available(macOS 14.0, *) {
    if status == .fullAccess { return "authorized" }
    if status == .writeOnly { return "writeOnly" }
  } else if status == .authorized { return "authorized" }
  switch status {
  case .notDetermined: return "notDetermined"
  case .denied: return "denied"
  case .restricted: return "restricted"
  default: return "unknown"
  }
}

func requestCalendarAccess() -> Never {
  if calendarStatus() == "authorized" { success(["status": "authorized"]); exit(0) }
  let store = EKEventStore()
  let completion: (Bool, Error?) -> Void = { granted, _ in
    _ = store
    success(["status": granted ? "authorized" : calendarStatus()])
    exit(0)
  }
  if #available(macOS 14.0, *) {
    store.requestFullAccessToEvents(completion: completion)
  } else {
    store.requestAccess(to: .event, completion: completion)
  }
  dispatchMain()
}

private func isMeetingURL(_ url: URL) -> Bool {
  guard url.scheme?.lowercased() == "https", let host = url.host?.lowercased() else { return false }
  let path = url.path
  if (host == "zoom.us" || host.hasSuffix(".zoom.us")) && path.range(of: #"^/j/\d+/?$"#, options: .regularExpression) != nil { return true }
  if host == "meet.google.com" && path.range(of: #"^/[A-Za-z]{3}-[A-Za-z]{4}-[A-Za-z]{3}/?$"#, options: .regularExpression) != nil { return true }
  if host == "teams.microsoft.com" || host == "teams.live.com" {
    return path.lowercased().hasPrefix("/l/meetup-join/") || path.lowercased().hasPrefix("/meet/")
  }
  return false
}

func upcomingMeetings() throws -> [[String: Any]] {
  guard calendarStatus() == "authorized" else {
    throw Failure(code: "PERMISSION_DENIED", message: "Enable calendar access before viewing upcoming meetings.")
  }
  let store = EKEventStore()
  let start = Date()
  let end = start.addingTimeInterval(48 * 60 * 60)
  let predicate = store.predicateForEvents(withStart: start, end: end, calendars: nil)
  let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
  let formatter = ISO8601DateFormatter()
  let events = store.events(matching: predicate).sorted { $0.startDate < $1.startDate }
  var meetings: [[String: Any]] = []
  for event in events {
    guard let date = event.startDate, let title = event.title else { continue }
    var candidates: [URL] = []
    if let url = event.url { candidates.append(url) }
    for text in [event.location, event.notes].compactMap({ $0 }) {
      let range = NSRange(text.startIndex..<text.endIndex, in: text)
      if let matches = detector?.matches(in: text, range: range) {
        for match in matches { if let url = match.url { candidates.append(url) } }
      }
    }
    guard let url = candidates.first(where: isMeetingURL) else { continue }
    meetings.append(["title": title, "start": formatter.string(from: date), "url": url.absoluteString])
    if meetings.count == 50 { break }
  }
  return meetings
}
