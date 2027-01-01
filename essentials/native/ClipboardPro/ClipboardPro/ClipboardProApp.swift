import SwiftUI
import UIKit
import Foundation
import UniformTypeIdentifiers

struct ClipEntry: Identifiable, Codable, Equatable {
    var id = UUID()
    var text: String
    var savedAt = Date()
    var pinned = false
}

@MainActor
final class ClipStore: ObservableObject {
    static let capacity = 2000
    static let maxBytes = 16_384
    @Published private(set) var entries: [ClipEntry] = []
    @Published var error: String?
    @Published private(set) var ready = false
    private var file: URL?
    private let fm = FileManager.default

    init() { reload() }

    func reload() {
        do {
            var folder = try fm.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
                .appendingPathComponent("ClipboardPro", isDirectory: true)
            try fm.createDirectory(at: folder, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.complete])
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try folder.setResourceValues(values)
            let url = folder.appendingPathComponent("history.json")
            let loaded: [ClipEntry]
            if fm.fileExists(atPath: url.path) {
                loaded = try JSONDecoder().decode([ClipEntry].self, from: Data(contentsOf: url))
            } else { loaded = [] }
            entries = loaded
            file = url
            ready = true
            error = nil
        } catch {
            ready = false
            self.error = "History could not be opened. Unlock your device and retry. Existing data has not been overwritten."
        }
    }

    private func commit(_ next: [ClipEntry]) {
        guard ready, let file else { return }
        do {
            let data = try JSONEncoder().encode(next)
            try data.write(to: file, options: [.atomic, .completeFileProtection])
            entries = next
            error = nil
        } catch { self.error = "Could not save history. No changes were applied." }
    }

    func add(_ text: String) {
        guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        guard text.utf8.count <= Self.maxBytes else {
            error = "Entry exceeds the 16 KB text limit."; return
        }
        var next = entries
        if let index = next.firstIndex(where: { $0.text == text }) {
            var existing = next.remove(at: index)
            existing.savedAt = Date()
            next.insert(existing, at: 0)
        } else {
            if next.count >= Self.capacity {
                guard let oldest = next.lastIndex(where: { !$0.pinned }) else {
                    error = "History is full of pinned entries. Unpin or delete an entry first."; return
                }
                next.remove(at: oldest)
            }
            next.insert(ClipEntry(text: text), at: 0)
        }
        commit(next)
    }

    func togglePin(_ id: UUID) {
        var next = entries
        guard let index = next.firstIndex(where: { $0.id == id }) else { return }
        next[index].pinned.toggle()
        commit(next)
    }

    func delete(_ id: UUID) { commit(entries.filter { $0.id != id }) }
    func clearUnpinned() { commit(entries.filter { $0.pinned }) }
    func clearAll() { commit([]) }

    func expire(days: Int) {
        guard days > 0 else { return }
        let cutoff = Date().addingTimeInterval(-Double(days) * 86_400)
        let next = entries.filter { $0.pinned || $0.savedAt >= cutoff }
        if next.count != entries.count { commit(next) }
    }
}

@main
@MainActor
struct ClipboardProApp: App {
    @StateObject private var store = ClipStore()
    var body: some Scene {
        WindowGroup { HistoryView(store: store) }
    }
}

struct HistoryView: View {
    @ObservedObject var store: ClipStore
    @Environment(\.scenePhase) private var scenePhase
    @AppStorage("expiryDays") private var expiryDays = 0
    @State private var search = ""
    @State private var pinsOnly = false
    @State private var draft = ""
    @State private var showEditor = false
    @State private var showClear = false
    @State private var toast: String?
    @State private var selected: ClipEntry?
    private var filtered: [ClipEntry] {
        store.entries.filter { item in
            (!pinsOnly || item.pinned) && (search.isEmpty || item.text.localizedCaseInsensitiveContains(search))
        }
    }
    private var pinned: [ClipEntry] { filtered.filter { $0.pinned } }
    private var recent: [ClipEntry] { filtered.filter { !$0.pinned } }

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("\(store.entries.count) / \(ClipStore.capacity) saved")
                            .font(.subheadline.weight(.semibold))
                        Text("On this device only").font(.caption).foregroundStyle(.secondary)
                    }
                    Spacer()
                    PasteButton(payloadType: String.self) { strings in
                        if let first = strings.first { store.add(first) }
                    }
                    .tint(.teal).disabled(!store.ready)
                }
                .padding(.horizontal)
                Picker("Filter", selection: $pinsOnly) {
                    Text("All history").tag(false)
                    Text("Pinned").tag(true)
                }
                .pickerStyle(.segmented).padding(.horizontal)
                if !store.ready {
                    Button("Retry opening history") { store.reload() }.padding()
                    Spacer()
                } else if filtered.isEmpty {
                    VStack(spacing: 10) {
                        Image(systemName: "doc.on.clipboard").font(.system(size: 50)).foregroundStyle(.teal)
                        Text(search.isEmpty ? "No saved clips" : "No matching clips").font(.headline)
                        Text("Copy text in any app, then open Clipboard Pro and tap Paste to save it.")
                            .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
                    }.padding(28).frame(maxHeight: .infinity)
                } else {
                    List {
                        if !pinned.isEmpty {
                            Section("Pinned") { ForEach(pinned) { row($0) } }
                        }
                        if !recent.isEmpty {
                            Section("Recent") { ForEach(recent) { row($0) } }
                        }
                    }.listStyle(.insetGrouped)
                }
            }
            .navigationTitle("Clipboard Pro")
            .searchable(text: $search, prompt: "Search saved text")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button { draft = ""; showEditor = true } label: { Image(systemName: "plus.circle") }
                        .accessibilityLabel("Add text").disabled(!store.ready)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Menu {
                        Picker("Auto-delete unpinned entries", selection: $expiryDays) {
                            Text("Never").tag(0); Text("7 days").tag(7); Text("30 days").tag(30); Text("90 days").tag(90)
                        }
                        Button("Clear history", systemImage: "trash", role: .destructive) { showClear = true }
                    } label: { Image(systemName: "ellipsis.circle") }
                }
            }
            .sheet(isPresented: $showEditor) {
                NavigationStack {
                    VStack(alignment: .leading) {
                        Text("Avoid storing passwords, OTPs, or private keys.").font(.caption).foregroundStyle(.secondary)
                        TextEditor(text: $draft).border(.secondary.opacity(0.2))
                    }.padding().navigationTitle("Add text")
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) { Button("Cancel") { showEditor = false } }
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Save") { store.add(draft); if store.error == nil { showEditor = false } }
                                .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        }
                    }
                }
            }
            .sheet(item: $selected) { item in
                NavigationStack {
                    ScrollView { Text(item.text).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading).padding() }
                        .navigationTitle("Saved clip")
                        .toolbar {
                            ToolbarItem(placement: .confirmationAction) { Button("Copy") { copy(item); selected = nil } }
                        }
                }
            }
            .confirmationDialog("Delete saved history?", isPresented: $showClear, titleVisibility: .visible) {
                Button("Clear unpinned", role: .destructive) { store.clearUnpinned() }
                Button("Clear everything, including pins", role: .destructive) { store.clearAll() }
            }
            .alert("Clipboard Pro", isPresented: Binding(get: { store.error != nil }, set: { if !$0 { store.error = nil } })) {
                Button("OK") { store.error = nil }
            } message: { Text(store.error ?? "") }
            .safeAreaInset(edge: .bottom) {
                if let toast { Text(toast).font(.footnote.weight(.medium)).padding(10).frame(maxWidth: .infinity).background(.thinMaterial) }
            }
            .onAppear { store.expire(days: expiryDays) }
            .onChange(of: expiryDays) { _, days in store.expire(days: days) }
            .onChange(of: scenePhase) { _, phase in if phase == .active { store.expire(days: expiryDays) } }
        }
        .tint(.teal)
    }

    private func copy(_ item: ClipEntry) {
        UIPasteboard.general.setItems([[UTType.utf8PlainText.identifier: item.text]], options: [.localOnly: true])
        toast = "Copied"
        Task { try? await Task.sleep(for: .seconds(2)); toast = nil }
    }

    private func row(_ item: ClipEntry) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Button { selected = item } label: {
                VStack(alignment: .leading, spacing: 6) {
                    Text(item.text).lineLimit(4).foregroundStyle(.primary).frame(maxWidth: .infinity, alignment: .leading)
                    Text(item.savedAt.formatted(date: .abbreviated, time: .shortened))
                        .font(.caption2).foregroundStyle(.secondary)
                }
            }.buttonStyle(.plain)
            Button { store.togglePin(item.id) } label: {
                Image(systemName: item.pinned ? "pin.fill" : "pin").frame(width: 28, height: 30)
            }.buttonStyle(.borderless).accessibilityLabel(item.pinned ? "Unpin" : "Pin")
            Button { copy(item) } label: { Image(systemName: "doc.on.doc").frame(width: 28, height: 30) }
                .buttonStyle(.borderless).accessibilityLabel("Copy text")
        }
        .swipeActions { Button(role: .destructive) { store.delete(item.id) } label: { Label("Delete", systemImage: "trash") } }
    }
}
