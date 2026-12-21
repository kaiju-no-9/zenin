import Foundation
import XCTest
@testable import ZeninHelper

final class CalendarTests: XCTestCase {
  func testRecognizesMeetingLinks() throws {
    for link in [
      "https://zoom.us/j/123456789?pwd=example",
      "https://meet.google.com/abc-defg-hij",
      "https://teams.microsoft.com/l/meetup-join/example",
      "https://teams.live.com/meet/123456",
    ] {
      XCTAssertTrue(isMeetingURL(try XCTUnwrap(URL(string: link))), link)
    }
  }

  func testIgnoresCalendarLinksWithoutMeetings() throws {
    XCTAssertFalse(isMeetingURL(try XCTUnwrap(URL(string: "https://calendar.google.com/calendar/"))))
  }
}
