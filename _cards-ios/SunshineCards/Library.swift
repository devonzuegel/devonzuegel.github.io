import SwiftUI

struct GroupPicker: View {
    @Environment(Deck.self) private var deck
    @Environment(\.dismiss) private var dismiss
    @State var selection: Set<String>
    let title: String
    var includeFlag = false
    let apply: (Set<String>) -> Void

    @ViewBuilder func option(_ item: CardGroup) -> some View {
        Button {
            if selection.contains(item.key) { selection.remove(item.key) } else { selection.insert(item.key) }
        } label: {
            HStack {
                Text(item.label).foregroundStyle(.primary)
                Spacer()
                if selection.contains(item.key) { Image(systemName: "checkmark") }
            }
        }.accessibilityAddTraits(selection.contains(item.key) ? .isSelected : [])
    }
    var body: some View {
        NavigationStack {
            List {
                Button {
                    selection.removeAll()
                } label: {
                    HStack {
                        Text("All cards")
                        Spacer()
                        if selection.isEmpty { Image(systemName: "checkmark") }
                    }
                }
                Section("Suggested groups") { ForEach(deck.suggested) { option($0) } }
                Section("Notion tags") {
                    ForEach(deck.tags, id: \.self) { option(CardGroup(key: "tag:" + $0, label: $0)) }
                    if includeFlag { option(CardGroup(key: "tag:" + Card.flag, label: Card.flag)) }
                }
            }.navigationTitle(title).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Done") { apply(selection); dismiss() } }
            }
        }
    }
}

struct LibraryScreen: View {
    @Environment(Deck.self) private var deck
    @State private var search = ""
    @State private var filter: Set<String>?
    @State private var filtering = false
    @State private var editing: Card?
    var results: [Card] {
        deck.cards.filter { card in
            deck.matches(card, filter ?? deck.selected) && (search.isEmpty ||
                ([card.title, card.prompt, card.answer] + card.tags).contains { $0.localizedCaseInsensitiveContains(search) })
        }
    }
    var body: some View {
        NavigationStack {
            List {
                Section {
                    ForEach(results) { card in
                        Button { editing = card } label: {
                            VStack(alignment: .leading, spacing: 8) {
                                if card.flagged { Label(Card.flag, systemImage: "flag.fill").foregroundStyle(.orange).font(.caption) }
                                Text(card.title).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                                Text(card.prompt).font(.headline).foregroundStyle(.primary)
                                Text(card.answer).lineLimit(2).foregroundStyle(.secondary)
                                ScrollView(.horizontal, showsIndicators: false) {
                                    HStack {
                                        ForEach(card.groups, id: \.self) { pill($0, .green) }
                                        ForEach(card.tags.filter { $0 != Card.flag }, id: \.self) { pill($0, .purple) }
                                    }
                                }
                            }.padding(.vertical, 5).frame(maxWidth: .infinity, alignment: .leading)
                        }.buttonStyle(.plain)
                    }
                } header: { Text("\(results.count) of \(deck.cards.count) cards") }
            }.navigationTitle("Library").searchable(text: $search, prompt: "Search cards and tags")
            .toolbar {
                Button { filtering = true } label: {
                    Image(systemName: (filter ?? deck.selected).isEmpty ? "line.3.horizontal.decrease.circle" : "line.3.horizontal.decrease.circle.fill")
                }.accessibilityLabel("Library filters")
            }
            .refreshable { await deck.refresh() }
            .task { if deck.pending.isEmpty { await deck.refresh() } }
            .sheet(isPresented: $filtering) {
                GroupPicker(selection: filter ?? deck.selected, title: "Library filters", includeFlag: true) { filter = $0 }
            }
            .sheet(item: $editing) { CardEditor(original: $0) }
        }
    }
    func pill(_ name: String, _ color: Color) -> some View {
        Text(name).font(.caption).padding(.horizontal, 9).padding(.vertical, 4)
            .background(color.opacity(0.16), in: Capsule())
    }
}

struct CardEditor: View {
    @Environment(Deck.self) private var deck
    @Environment(\.dismiss) private var dismiss
    let original: Card
    @State private var draft: Card
    @State private var tag = ""
    @State private var errorText: String?
    init(original: Card) {
        self.original = original
        _draft = State(initialValue: original)
    }
    func addTag() {
        let name = tag.trimmingCharacters(in: .whitespacesAndNewlines)
        if !name.isEmpty && !draft.tags.contains(where: { $0.caseInsensitiveCompare(name) == .orderedSame }) {
            draft.tags.append(name)
        }
        tag = ""
    }
    var body: some View {
        NavigationStack {
            Form {
                Section("Card") { TextField("Title", text: $draft.title, axis: .vertical) }
                Section("Question") { TextField("Question", text: $draft.rawPrompt, axis: .vertical) }
                Section("Answer") {
                    TextField("Answer", text: $draft.answer, axis: .vertical)
                    Citations(card: draft)
                }
                Section {
                    Toggle("Needs fact check", isOn: Binding(get: { draft.flagged }, set: { flag in
                        draft.tags.removeAll { $0 == Card.flag }
                        if flag { draft.tags.append(Card.flag) }
                    }))
                } footer: { Text("Flagged cards stay out of review until you clear the flag.") }
                Section("Notion tags") {
                    ForEach(draft.tags.filter { $0 != Card.flag }, id: \.self) { name in
                        HStack {
                            Text(name)
                            Spacer()
                            Button { draft.tags.removeAll { $0 == name } } label: {
                                Image(systemName: "xmark.circle.fill")
                            }.accessibilityLabel("Remove " + name)
                        }
                    }
                    HStack {
                        TextField("New tag", text: $tag).onSubmit(addTag)
                        Button("Add", action: addTag).disabled(tag.isEmpty)
                    }
                }
                Section {
                    LabeledContent("Due", value: draft.due.map { String($0.prefix(10)) } ?? "New")
                    LabeledContent("Added", value: String(draft.createdAt.prefix(10)))
                    LabeledContent("Last edited", value: String(draft.version.prefix(10)))
                    Link("Open in Notion", destination: draft.url)
                }
                if let errorText { Text(errorText).foregroundStyle(.red) }
            }.navigationTitle("Edit card").navigationBarTitleDisplayMode(.inline)
            .disabled(deck.saving)
            .interactiveDismissDisabled(deck.saving || draft != original || !tag.isEmpty)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.disabled(deck.saving) }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        addTag()
                        Task {
                            do {
                                try await deck.edit(draft, original: original)
                                dismiss()
                            } catch { errorText = error.localizedDescription }
                        }
                    }.disabled(deck.saving || deck.loading || (draft == original && tag.isEmpty))
                }
            }
        }
    }
}
