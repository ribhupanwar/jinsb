import SwiftUI

enum CallKind: String, Codable, CaseIterable, Identifiable {
    case missed = "Missed", outgoing = "Outgoing", incoming = "Incoming"
    var id: String { rawValue }
    var color: Color {
        switch self {
        case .missed: .red
        case .outgoing: .green
        case .incoming: .blue
        }
    }
    var icon: String {
        switch self {
        case .missed: "phone.down.fill"
        case .outgoing: "arrow.up.right"
        case .incoming: "arrow.down.left"
        }
    }
}

struct CallEntry: Codable, Identifiable {
    var id = UUID()
    var name: String
    var kind: CallKind
    var date: Date
}

@main
struct ColorCallLogApp: App {
    var body: some Scene { WindowGroup { CallLogView() } }
}

struct CallLogView: View {
    @State private var entries: [CallEntry] = []
    @State private var search = ""
    @State private var filter: CallKind?
    @State private var showAdd = false
    @State private var showClear = false
    @State private var name = ""
    @State private var kind: CallKind = .missed
    @State private var date = Date()
    @State private var error: String?
    @State private var ready = false
    private var filtered: [CallEntry] {
        entries.filter { (filter == nil || $0.kind == filter) && (search.isEmpty || $0.name.localizedCaseInsensitiveContains(search)) }
    }
    private func fileURL() throws -> URL {
        var dir = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("ColorCallLog", isDirectory: true)
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.complete])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try dir.setResourceValues(values)
        return dir.appendingPathComponent("calls.json")
    }
    private func load() {
        do {
            let url = try fileURL()
            entries = FileManager.default.fileExists(atPath: url.path) ? try JSONDecoder().decode([CallEntry].self, from: Data(contentsOf: url)) : []
            ready = true; error = nil
        } catch { ready = false; self.error = "Unable to open records. Existing history has not been overwritten." }
    }
    private func save(_ next: [CallEntry]) -> Bool {
        guard ready else { return false }
        do {
            try JSONEncoder().encode(next).write(to: fileURL(), options: [.atomic, .completeFileProtection])
            entries = next; error = nil; return true
        } catch { self.error = "Unable to save changes."; return false }
    }
    var body: some View {
        NavigationStack {
            VStack(spacing: 8) {
                HStack(spacing: 12) {
                    ForEach(CallKind.allCases) { type in
                        Button {
                            filter = filter == type ? nil : type
                        } label: {
                            VStack(spacing: 4) {
                                Image(systemName: type.icon)
                                Text(type.rawValue).font(.caption.weight(.semibold))
                            }
                            .frame(maxWidth: .infinity)
                            .padding(10)
                            .foregroundStyle(type.color)
                            .background(type.color.opacity(filter == type ? 0.24 : 0.09), in: RoundedRectangle(cornerRadius: 14))
                        }.buttonStyle(.plain)
                    }
                }.padding(.horizontal)
                if !ready {
                    Button("Retry opening history") { load() }.padding()
                    Spacer()
                } else if filtered.isEmpty {
                    VStack(spacing: 8) {
                        Image(systemName: "phone.circle").font(.system(size: 50)).foregroundStyle(.secondary)
                        Text("No saved calls").font(.headline)
                        Text("Tap + to add a call record manually.").font(.subheadline).foregroundStyle(.secondary)
                    }.frame(maxHeight: .infinity)
                } else {
                    List(filtered) { call in
                        HStack(spacing: 14) {
                            Image(systemName: call.kind.icon).foregroundStyle(call.kind.color)
                                .frame(width: 32, height: 32)
                                .background(call.kind.color.opacity(0.12), in: Circle())
                            VStack(alignment: .leading, spacing: 4) {
                                Text(call.name).font(.headline).foregroundStyle(call.kind.color)
                                Text(call.kind.rawValue).font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Text(call.date.formatted(date: .abbreviated, time: .shortened))
                                .font(.caption).foregroundStyle(.secondary)
                        }
                        .accessibilityElement(children: .combine)
                        .swipeActions {
                            Button(role: .destructive) { _ = save(entries.filter { $0.id != call.id }) } label: {
                                Label("Delete", systemImage: "trash")
                            }
                        }
                    }.listStyle(.insetGrouped)
                }
            }
            .navigationTitle("Color Call Log")
            .searchable(text: $search, prompt: "Search saved calls")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button { showClear = true } label: { Image(systemName: "trash") }
                        .disabled(!ready || entries.isEmpty).accessibilityLabel("Clear history")
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button { name = ""; kind = .missed; date = Date(); showAdd = true } label: {
                        Image(systemName: "plus.circle.fill")
                    }.disabled(!ready).accessibilityLabel("Add call")
                }
            }
            .sheet(isPresented: $showAdd) {
                NavigationStack {
                    Form {
                        TextField("Contact name or number", text: $name)
                        Picker("Call type", selection: $kind) {
                            ForEach(CallKind.allCases) { type in Text(type.rawValue).tag(type) }
                        }
                        DatePicker("Date", selection: $date)
                        Text("Manually saved record. This app does not read the Phone app's call history.")
                            .font(.caption).foregroundStyle(.secondary)
                    }.navigationTitle("Add call")
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) { Button("Cancel") { showAdd = false } }
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Save") {
                                let item = CallEntry(name: name.trimmingCharacters(in: .whitespacesAndNewlines), kind: kind, date: date)
                                if save((entries + [item]).sorted { $0.date > $1.date }) { showAdd = false }
                            }.disabled(name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                        }
                    }
                }
            }
            .confirmationDialog("Clear all manually saved calls?", isPresented: $showClear) {
                Button("Clear all", role: .destructive) { _ = save([]) }
            }
            .alert("Color Call Log", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
                Button("OK") { error = nil }
            } message: { Text(error ?? "") }
            .onAppear { if !ready { load() } }
        }
    }
}
