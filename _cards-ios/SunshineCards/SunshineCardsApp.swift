import SwiftUI
import AuthenticationServices

extension Color {
    static let pine = Color(red: 0.18, green: 0.35, blue: 0.25)
    static let mintInk = Color(red: 0.69, green: 0.85, blue: 0.7)
    static let paper = Color(red: 0.97, green: 0.96, blue: 0.93)
}

@main
struct SunshineCardsApp: App {
    @State private var deck = Deck()
    @AppStorage("appearance") private var appearance = "System"
    @Environment(\.scenePhase) private var phase
    @State private var leftAt: Date?
    @State private var tab = 0

    var body: some Scene {
        WindowGroup {
            Group {
                if deck.signedIn {
                    TabView(selection: $tab) {
                        Tab("Review", systemImage: "rectangle.stack", value: 0) { ReviewScreen() }
                        Tab("Library", systemImage: "books.vertical", value: 1) { LibraryScreen() }
                        Tab("Progress", systemImage: "chart.bar", value: 2) { ProgressScreen() }
                        Tab("Settings", systemImage: "gearshape", value: 3) { SettingsScreen() }
                    }
                } else { Welcome() }
            }
            .environment(deck)
            .modifier(Theme())
            .preferredColorScheme(appearance == "System" ? nil : appearance == "Light" ? .light : .dark)
            .task { await deck.start() }
            .onChange(of: phase) { _, newValue in
                if newValue == .background { leftAt = Date() }
                if newValue == .active, let leftAt {
                    self.leftAt = nil
                    if Date().timeIntervalSince(leftAt) > 60 {
                        Task { await deck.refresh() }
                    } else if deck.needsRetry { Task { await deck.sync() } }
                }
            }
            .onChange(of: deck.signedIn) { _, _ in tab = 0 }
            .alert("Sunshine Cards", isPresented: Binding(get: { deck.message != nil }, set: { if !$0 { deck.message = nil } })) {
                Button("OK", role: .cancel) {}
            } message: { Text(deck.message ?? "") }
        }
    }
}

struct Theme: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    func body(content: Content) -> some View {
        content.tint(scheme == .dark ? .mintInk : .pine)
    }
}

struct Welcome: View {
    @Environment(Deck.self) private var deck
    @Environment(\.webAuthenticationSession) private var browser
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        VStack(spacing: 18) {
            Spacer()
            Image(systemName: "rectangle.stack.fill").font(.system(size: 56)).foregroundStyle(.tint)
            Text("Sunshine Cards").font(.system(.largeTitle, design: .serif, weight: .semibold))
            Text("Sign in to review your private Notion cards.").foregroundStyle(.secondary).multilineTextAlignment(.center)
            Spacer()
            if deck.loading { ProgressView() }
            else {
                Button { Task { await deck.start(browser) } } label: {
                    Text("Sign in with GitHub").frame(maxWidth: .infinity).padding(.vertical, 7)
                }.buttonStyle(.borderedProminent).controlSize(.large).tint(.pine)
            }
        }.padding(26).frame(maxWidth: .infinity).background(scheme == .dark ? Color.black : .paper)
    }
}

struct Citations: View {
    let card: Card
    var body: some View {
        ForEach(card.sources, id: \.self) { source in
            Link(destination: source.href) {
                Label(source.label, systemImage: "arrow.up.right").font(.caption).multilineTextAlignment(.leading)
            }.foregroundStyle(.secondary)
        }
    }
}

private struct ReviewShimmer: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var active = false

    var body: some View {
        GeometryReader { bounds in
            let width = bounds.size.width
            let band = min(100, width * 0.6)
            if reduceMotion {
                Color.white.opacity(active ? 0.28 : 0)
            } else {
                LinearGradient(colors: [.clear, .white.opacity(0.75), .clear],
                               startPoint: .leading, endPoint: .trailing)
                    .frame(width: band)
                    .offset(x: active ? width : -band)
                    .animation(.linear(duration: 1).repeatForever(autoreverses: false), value: active)
            }
        }
        .clipShape(Capsule())
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        .task {
            do {
                try await Task.sleep(for: .milliseconds(300))
                try Task.checkCancellation()
                active = true
            } catch { return }
        }
    }
}

struct ReviewScreen: View {
    @Environment(Deck.self) private var deck
    @Environment(\.colorScheme) private var scheme
    @State private var revealed = false
    @State private var filters = false
    @State private var editing: Card?
    var body: some View {
        NavigationStack {
            VStack(spacing: 10) {
                HStack {
                    Text("\(deck.queue.count) ready")
                    Spacer()
                    if deck.needsRetry {
                        Button("Retry sync") { Task { await deck.sync() } }
                    }
                    Text("\(deck.reviewed) reviewed")
                }.font(.subheadline).foregroundStyle(.secondary)
                let fraction = Double(deck.reviewed) / Double(max(1, deck.reviewed + deck.queue.count))
                ProgressView(value: fraction)
                    .tint(.orange)
                    .overlay(alignment: .leading) {
                        if !deck.pending.isEmpty && !deck.needsRetry {
                            GeometryReader { bounds in
                                ReviewShimmer()
                                    .frame(width: bounds.size.width * CGFloat(fraction))
                            }
                        }
                    }
                if let card = deck.queue.first {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 18) {
                            HStack {
                                if let scenario = card.scenario {
                                    ForEach(["Base","Upside"], id: \.self) { label in
                                        Text(label).font(.caption.bold()).padding(.horizontal, 12).padding(.vertical, 6)
                                            .background(label == scenario ? Color.accentColor.opacity(0.22) : .clear, in: Capsule())
                                            .foregroundStyle(label == scenario ? .primary : .secondary)
                                            .accessibilityAddTraits(scenario == label ? .isSelected : [])
                                    }
                                } else { Text(card.tags.first ?? "Review").font(.caption).foregroundStyle(.secondary) }
                                Spacer()
                                Button { editing = card } label: { Image(systemName: "pencil").padding(6) }.accessibilityLabel("Edit card")
                            }
                            Text(card.prompt).font(.system(.title, design: .serif, weight: .medium)).fixedSize(horizontal: false, vertical: true)
                            if revealed {
                                Divider()
                                Text(card.answer.isEmpty ? "Add an answer before grading this card." : card.answer)
                                    .font(.title3).lineSpacing(5).textSelection(.enabled)
                                Citations(card: card)
                            }
                        }.padding(21).frame(maxWidth: .infinity, alignment: .leading)
                        .background(scheme == .dark ? Color.black : .white, in: RoundedRectangle(cornerRadius: 22))
                        .overlay(RoundedRectangle(cornerRadius: 22).stroke(.secondary.opacity(0.28)))
                        .padding(.vertical, 10)
                    }.id(card.id).refreshable { await deck.refresh() }
                    if revealed && !card.answer.isEmpty {
                        HStack(spacing: 6) {
                            ForEach(["again","hard","good","easy"], id: \.self) { rating in
                                Button {
                                    revealed = false
                                    deck.grade(card, rating)
                                } label: {
                                    VStack(spacing: 6) {
                                        Text(rating.capitalized).font(.subheadline.bold())
                                        Text(interval(card.next[rating] ?? 0)).font(.caption)
                                    }.frame(maxWidth: .infinity).padding(.vertical, 14)
                                        .background((rating == "again" ? Color.orange : Color.accentColor).opacity(0.14), in: RoundedRectangle(cornerRadius: 16))
                                }.buttonStyle(.plain)
                            }
                        }.disabled(deck.loading || deck.saving)
                    } else {
                        Button {
                            if card.answer.isEmpty { editing = card } else { revealed = true }
                        } label: {
                            Text(card.answer.isEmpty ? "Add answer" : "Reveal answer").frame(maxWidth: .infinity).padding(.vertical, 8)
                        }.buttonStyle(.borderedProminent).controlSize(.large).tint(.pine)
                    }
                } else if deck.loading { Spacer(); ProgressView(); Spacer() }
                else {
                    ContentUnavailableView {
                        Label("No cards due", systemImage: "checkmark.circle")
                    } actions: { Button("Check again") { Task { await deck.refresh() } } }
                }
            }.padding(.horizontal, 18).padding(.bottom, 12)
            .background(scheme == .dark ? Color.black : .paper)
            .navigationTitle("Review").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button { filters = true } label: {
                        Label("Review groups", systemImage: deck.active.isEmpty ? "line.3.horizontal.decrease.circle" : "line.3.horizontal.decrease.circle.fill")
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button { Task { await deck.refresh() } } label: { Image(systemName: "arrow.clockwise") }.accessibilityLabel("Refresh cards")
                }
            }
            .onChange(of: deck.queue.first?.id) { _, _ in revealed = false }
            .sensoryFeedback(.selection, trigger: revealed)
            .sheet(isPresented: $filters) { GroupPicker(selection: deck.active, title: "Review groups") { deck.active = $0; deck.rebuild() } }
            .sheet(item: $editing) { CardEditor(original: $0) }
        }
    }
    private func interval(_ days: Double) -> String {
        if days < 1 { return "\(Int((days * 1440).rounded())) min" }
        return days == 1 ? "1 day" : "\(Int(days)) days"
    }
}
