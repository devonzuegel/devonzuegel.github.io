import SwiftUI
import AuthenticationServices

struct Card: Identifiable, Decodable, Hashable {
    struct Source: Decodable, Hashable { let label: String; let href: URL }
    static let flag = "Needs fact check"
    let id, version, createdAt: String
    var title, rawPrompt, prompt, answer: String
    var tags, groups: [String]
    var due: String?
    let next: [String: Double]
    let sources: [Source]
    let url: URL
    var flagged: Bool { tags.contains(Self.flag) }
    var scenario: String? {
        ["Base", "Upside"].first { title.hasSuffix(" — " + $0) }
    }
    var pair: String? {
        scenario.map { String(title.dropLast($0.count + 3)) }
    }
    func deadline(in zone: TimeZone) -> Date {
        guard let due else { return .distantPast }
        if due.count == 10 {
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = zone
            let parts = due.split(separator: "-").compactMap { Int($0) }
            if parts.count == 3 {
                return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])) ?? .distantFuture
            }
        }
        return (try? Date(due, strategy: .iso8601.time(includingFractionalSeconds: true)))
            ?? (try? Date(due, strategy: .iso8601)) ?? .distantFuture
    }

    static func ordered(_ cards: [Card]) -> [Card] {
        let pairs = Dictionary(grouping: cards.filter { $0.pair != nil }, by: \.pair)
        var result: [Card] = []
        var seen = Set<String>()
        for card in cards where !seen.contains(card.id) {
            if let pair = card.pair, let members = pairs[pair], members.count == 2,
               let base = members.first(where: { $0.scenario == "Base" }),
               let upside = members.first(where: { $0.scenario == "Upside" }) {
                result += [base, upside]
                seen.formUnion([base.id, upside.id])
            } else {
                result.append(card)
                seen.insert(card.id)
            }
        }
        return result
    }
}

struct Review: Codable {
    let id, cardId, version, rating: String
}
struct Day: Decodable { let date: String; let count: Int }
struct Activity: Decodable {
    let days: [Day]
    let today, week, month, uniqueCards, currentStreak, bestStreak: Int
    let ratingCounts: [String: Int]
}
struct ReminderSettings: Decodable {
    let enabled, hour: Int
    let timezone: String
    var zone: TimeZone { TimeZone(identifier: timezone) ?? .current }
}
struct CardGroup: Decodable, Identifiable {
    let key, label: String
    var id: String { key }
}
struct GroupList: Decodable { let suggested: [CardGroup]; let tags: [String] }
struct LibraryPage: Decodable { let cards: [Card]; let cursor: String? }
struct ReviewResult: Decodable { let due: String }

@Observable @MainActor final class Deck {
    let account = Account()
    let reminders = Reminders()
    var signedIn = false
    var loading = false
    var saving = false
    var message: String?
    var cards: [Card] = []
    var queue: [Card] = []
    var reviewed = 0
    var activity: Activity?
    var settings = ReminderSettings(enabled: 1, hour: 9, timezone: "America/New_York")
    var suggested: [CardGroup] = []
    var selected = Set(UserDefaults.standard.stringArray(forKey: "priority") ?? ["auto:fundraise"])
    var active = Set<String>()
    var pending = (try? JSONDecoder().decode([Review].self, from: UserDefaults.standard.data(forKey: "ratings") ?? Data())) ?? []
    private var syncing = false
    private var failed = false
    var needsRetry: Bool { failed && !pending.isEmpty }

    var tags: [String] { Set(cards.flatMap(\.tags)).subtracting([Card.flag]).sorted() }
    var choices: [CardGroup] { suggested + tags.map { CardGroup(key: "tag:" + $0, label: $0) } }
    func matches(_ card: Card, _ filter: Set<String>) -> Bool {
        filter.isEmpty || card.tags.contains { filter.contains("tag:" + $0) }
            || suggested.contains { filter.contains($0.key) && card.groups.contains($0.label) }
    }

    func rebuild() {
        let now = Date()
        let blocked = Set(pending.map(\.cardId))
        let eligible = cards.filter { !$0.flagged && !blocked.contains($0.id) && matches($0, active) }
        let dated = eligible.map { ($0, $0.deadline(in: settings.zone)) }.filter { $0.1 <= now }
        queue = Card.ordered(dated.sorted { $0.1 < $1.1 }.map { $0.0 })
    }

    func handle(_ error: Error) {
        if (error as? RequestError)?.status == 401 {
            try? account.clear()
            clearPrivateData()
            message = "Sign in again to sync your cards."
        } else if !(error is CancellationError) && (error as? URLError)?.code != .cancelled {
            message = error.localizedDescription
        }
    }
    func clearPrivateData() {
        signedIn = false
        cards = []
        queue = []
        activity = nil
        reviewed = 0
        reminders.cancel()
    }
    func signOut() async {
        guard pending.isEmpty, !loading, !saving else { return }
        loading = true
        defer { loading = false }
        do {
            let _: Account.OK = try await account.request("/auth/logout", body: [String:String]())
            try account.clear()
            clearPrivateData()
        } catch { handle(error) }
    }

    func start(_ browser: WebAuthenticationSession? = nil) async {
        guard !loading, !signedIn, browser != nil || account.hasToken else { return }
        loading = true
        do {
            if let browser { try await account.signIn(browser) }
            try await account.verify()
            active = selected
            signedIn = true
        } catch {
            loading = false
            if (error as? ASWebAuthenticationSessionError)?.code != .canceledLogin { handle(error) }
            return
        }
        loading = false
        await refresh()
    }

    func refresh() async {
        guard signedIn, !loading, !saving, !syncing else { return }
        loading = true
        defer { loading = false }
        do {
            let interrupted: [Review] = try await account.request("/api/pending")
            for operation in interrupted where !pending.contains(where: { $0.id == operation.id }) {
                pending.append(operation)
            }
            if !pending.isEmpty { await sync() }
            guard signedIn else { return }
            async let prefs: ReminderSettings = account.request("/api/settings")
            async let groups: GroupList = account.request("/api/groups")
            var all: [Card] = []
            var cursor: String?
            repeat {
                let query = cursor.map { [URLQueryItem(name: "cursor", value: $0)] } ?? []
                let page: LibraryPage = try await account.request("/api/library", query: query)
                all += page.cards
                cursor = page.cursor
            } while cursor != nil
            settings = try await prefs
            suggested = try await groups.suggested
            var ids = Set<String>()
            cards = all.filter { ids.insert($0.id).inserted }
            rebuild()
            await updateReminders()
        } catch { handle(error) }
    }

    func loadProgress() async {
        guard signedIn else { return }
        do {
            let result: Activity = try await account.request("/api/progress")
            if signedIn { activity = result }
        } catch { handle(error) }
    }

    func grade(_ card: Card, _ rating: String) {
        guard !loading, !saving, queue.first?.id == card.id, !card.flagged else { return }
        pending.append(Review(id: UUID().uuidString, cardId: card.id, version: card.version, rating: rating))
        persist()
        queue.removeFirst()
        reviewed += 1
        Task { await sync() }
    }

    private func persist() {
        // Persist operation IDs and ratings only, never prompts or answers.
        UserDefaults.standard.set(try? JSONEncoder().encode(pending), forKey: "ratings")
    }
    func sync() async {
        guard !syncing, signedIn else { return }
        syncing = true
        failed = false
        defer { syncing = false }
        while let next = pending.first {
            do {
                let result: ReviewResult = try await account.request("/api/review", body: next)
                if let index = cards.firstIndex(where: { $0.id == next.cardId }) {
                    cards[index].due = result.due
                }
            } catch let error as RequestError where [404,409].contains(error.status) {
                message = "A card changed in Notion. Its grade wasn’t saved. Pull down to refresh."
            } catch {
                failed = true
                handle(error)
                return
            }
            pending.removeFirst()
            persist()
        }
        if !loading {
            await updateReminders()
            if activity != nil { await loadProgress() }
        }
        if !pending.isEmpty {
            Task { await self.sync() }
        }
    }

    func edit(_ card: Card, original: Card) async throws {
        guard !saving, !loading, !pending.contains(where: { $0.cardId == card.id }) else {
            throw RequestError(0, "Wait for syncing to finish, then save again.")
        }
        saving = true
        defer { saving = false }
        struct Changes: Encodable {
            let cardId, version: String
            let title, prompt, answer: String?
            let tags: [String]?
        }
        let changes = Changes(cardId: card.id, version: card.version,
                              title: card.title == original.title ? nil : card.title,
                              prompt: card.rawPrompt == original.rawPrompt ? nil : card.rawPrompt,
                              answer: card.answer == original.answer ? nil : card.answer,
                              tags: card.tags == original.tags ? nil : card.tags)
        let updated: Card = try await account.request("/api/card", body: changes)
        if let index = cards.firstIndex(where: { $0.id == updated.id }) { cards[index] = updated }
        rebuild()
        await updateReminders()
    }
    func updateReminders() async {
        let earliest = cards.filter { !$0.flagged }.map { $0.deadline(in: settings.zone) }.min()
        do { try await reminders.schedule(settings, earliest: earliest) }
        catch { message = error.localizedDescription }
    }
}
