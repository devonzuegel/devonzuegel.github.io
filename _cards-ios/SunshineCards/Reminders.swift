import UserNotifications
import SwiftUI

@Observable @MainActor final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    private let center = UNUserNotificationCenter.current()
    var enabled = UserDefaults.standard.bool(forKey: "phoneNotifications")
    var denied = false
    var next: Date?
    private var revision = 0

    override init() {
        super.init()
        center.delegate = self
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
        willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound]
    }

    func setEnabled(_ value: Bool) async throws {
        if value {
            let allowed = try await center.requestAuthorization(options: [.alert, .sound])
            denied = !allowed
            guard allowed else { return }
        } else { cancel() }
        enabled = value
        UserDefaults.standard.set(value, forKey: "phoneNotifications")
    }
    func cancel() {
        revision += 1
        next = nil
        center.removeAllPendingNotificationRequests()
        center.removeAllDeliveredNotifications()
    }

    func schedule(_ settings: ReminderSettings, earliest: Date?) async throws {
        revision += 1
        let version = revision
        let status = await center.notificationSettings().authorizationStatus
        guard version == revision else { return }
        denied = status == .denied
        guard enabled, !denied, settings.enabled == 1, let earliest else { cancel(); return }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = settings.zone
        let now = Date()
        let start = max(now, earliest)
        var time = DateComponents()
        time.hour = settings.hour
        time.minute = 0
        guard let first = calendar.nextDate(after: start.addingTimeInterval(-1), matching: time, matchingPolicy: .nextTime) else { return }
        let content = UNMutableNotificationContent()
        content.title = "Sunshine Cards"
        content.body = "You have cards ready to review."
        content.sound = .default
        // Calendar triggers keep the chosen wall time across DST changes.
        // Rebuild the rolling schedule after a sync or a grade.
        for offset in 0..<60 {
            guard version == revision else { return }
            let date = calendar.date(byAdding: .day, value: offset, to: first)!
            var parts = calendar.dateComponents([.year,.month,.day,.hour,.minute], from: date)
            parts.timeZone = settings.zone
            let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
            try await center.add(UNNotificationRequest(identifier: "daily-\(offset)", content: content, trigger: trigger))
        }
        next = first
    }
    func test() async throws {
        let content = UNMutableNotificationContent()
        content.title = "Sunshine Cards"
        content.body = "Your reminders are working."
        content.sound = .default
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 2, repeats: false)
        try await center.add(UNNotificationRequest(identifier: "test", content: content, trigger: trigger))
    }
}
