import SwiftUI
import Charts

struct ProgressScreen: View {
    @Environment(Deck.self) private var deck
    @State private var days = 7
    var body: some View {
        NavigationStack {
            List {
                if let activity = deck.activity {
                    Section {
                        HStack {
                            metric("Today", activity.today)
                            metric("7 days", activity.week)
                            metric("30 days", activity.month)
                        }
                    }
                    Section("Cards reviewed per day") {
                        Picker("Date range", selection: $days) {
                            Text("7 days").tag(7)
                            Text("30 days").tag(30)
                        }.pickerStyle(.segmented)
                        Chart(activity.days.suffix(days), id: \.date) { day in
                            BarMark(x: .value("Day", String(day.date.suffix(5))), y: .value("Reviews", day.count))
                                .cornerRadius(4)
                                .foregroundStyle(Color.accentColor)
                                .annotation(position: .top) {
                                    if days == 7 { Text("\(day.count)").font(.caption2) }
                                }
                        }.frame(height: 190).padding(.top, 12)
                        LabeledContent("Current streak", value: "\(activity.currentStreak) days")
                        LabeledContent("Best streak in 90 days", value: "\(activity.bestStreak) days")
                    }
                    Section("Last 30 days") {
                        LabeledContent("Distinct cards", value: String(activity.uniqueCards))
                        ForEach(["again","hard","good","easy"], id: \.self) { rating in
                            LabeledContent(rating.capitalized, value: String(activity.ratingCounts[rating] ?? 0))
                        }
                    }
                } else { ProgressView() }
            }.navigationTitle("Progress")
                .task { await deck.loadProgress() }.refreshable { await deck.loadProgress() }
        }
    }
    func metric(_ label: String, _ count: Int) -> some View {
        VStack(spacing: 6) {
            Text("\(count)").font(.system(.title, design: .rounded, weight: .semibold))
            Text(label).font(.caption).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity)
    }
}

struct SettingsScreen: View {
    @Environment(Deck.self) private var deck
    @Environment(\.openURL) private var openURL
    @State private var choosing = false
    @State private var working = false
    @AppStorage("appearance") private var appearance = "System"

    var body: some View {
        NavigationStack {
            Form {
                Section("Daily review") {
                    Button { choosing = true } label: {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Priority groups")
                            Text(deck.selected.isEmpty ? "All cards" : deck.choices.filter { deck.selected.contains($0.key) }.map(\.label).joined(separator: ", "))
                                .font(.subheadline).foregroundStyle(.secondary)
                        }
                    }
                    Picker("Appearance", selection: $appearance) {
                        ForEach(["System","Light","Dark"], id: \.self) { Text($0) }
                    }
                }
                Section {
                    Toggle("Remind me on this iPhone", isOn: Binding(get: {
                        deck.reminders.enabled && !deck.reminders.denied && deck.settings.enabled == 1
                    }, set: { enabled in
                        perform {
                            try await deck.reminders.setEnabled(enabled)
                            if enabled && !deck.reminders.denied && deck.settings.enabled == 0 {
                                try await updateHour(deck.settings.hour)
                            }
                            await deck.updateReminders()
                        }
                    }))
                    if deck.reminders.denied {
                        Button("Allow notifications in iOS Settings") {
                            openURL(URL(string: UIApplication.openSettingsURLString)!)
                        }
                    } else if deck.reminders.enabled {
                        Picker("Time", selection: Binding(get: { deck.settings.hour }, set: { hour in
                            perform { try await updateHour(hour); await deck.updateReminders() }
                        })) {
                            ForEach(0..<24, id: \.self) { hour in
                                Text("\(hour % 12 == 0 ? 12 : hour % 12):00 \(hour < 12 ? "AM" : "PM")").tag(hour)
                            }
                        }
                        LabeledContent("Time zone", value: deck.settings.timezone.replacingOccurrences(of: "_", with: " "))
                        if let next = deck.reminders.next {
                            LabeledContent("Next on this phone", value: next.formatted(date: .abbreviated, time: .shortened))
                        }
                        Button("Send test notification") { perform { try await deck.reminders.test() } }
                    }
                } header: { Text("Notifications") }
                footer: { Text("This iPhone uses the last synced due dates across all groups. The reminder time is shared with the website.") }
                .disabled(working || deck.loading)
                Section {
                    Button("Sign out", role: .destructive) { Task { await deck.signOut() } }
                        .disabled(!deck.pending.isEmpty || deck.saving || deck.loading || working)
                }
            }.navigationTitle("Settings")
            .sheet(isPresented: $choosing) {
                GroupPicker(selection: deck.selected, title: "Priority groups") { choices in
                    UserDefaults.standard.set(Array(choices), forKey: "priority")
                    deck.selected = choices
                    deck.active = choices
                    deck.rebuild()
                }
            }
        }
    }
    func perform(_ operation: @escaping () async throws -> Void) {
        working = true
        Task {
            defer { working = false }
            do { try await operation() } catch { deck.handle(error) }
        }
    }
    func updateHour(_ hour: Int) async throws {
        struct Preferences: Encodable { let enabled: Bool; let hour: Int; let timezone: String }
        let zone = deck.settings.timezone
        let _: Account.OK = try await deck.account.request("/api/settings", body: Preferences(enabled: true, hour: hour, timezone: zone))
        deck.settings = ReminderSettings(enabled: 1, hour: hour, timezone: zone)
    }
}
