import SwiftUI
import UniformTypeIdentifiers
import CoreText
import AVFoundation
import MediaPlayer
import UIKit

@main
struct EssentialsHubApp: App {
    var body: some Scene {
        WindowGroup {
            NavigationStack {
                List {
                    NavigationLink("Font Manager Pro", systemImage: "textformat") { FontManagerView() }
                    NavigationLink("Slim Volume", systemImage: "speaker.wave.2") { VolumeView() }
                    NavigationLink("Media Saver", systemImage: "folder") { MediaSaverView() }
                    NavigationLink("Quick Notes", systemImage: "note.text") { QuickNotesView() }
                    NavigationLink("Text Editor Pro", systemImage: "text.cursor") { TextEditorProView() }
                    NavigationLink("Quick Calculator", systemImage: "plus.forwardslash.minus") { CalculatorView() }
                    NavigationLink("Image Compressor", systemImage: "photo") { CompressorView() }
                }.navigationTitle("Ribhu Essentials")
            }
        }
    }
}

func localFolder(_ name: String) throws -> URL {
    var url = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        .appendingPathComponent(name, isDirectory: true)
    try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.complete])
    var values = URLResourceValues(); values.isExcludedFromBackup = true
    try url.setResourceValues(values)
    return url
}

func copyImportedFile(_ source: URL, into directory: URL) throws -> URL {
    let access = source.startAccessingSecurityScopedResource()
    defer { if access { source.stopAccessingSecurityScopedResource() } }
    let destination = directory.appendingPathComponent(UUID().uuidString + "-" + source.lastPathComponent)
    try FileManager.default.copyItem(at: source, to: destination)
    try FileManager.default.setAttributes([.protectionKey: FileProtectionType.complete], ofItemAtPath: destination.path)
    return destination
}

struct FontItem: Identifiable {
    let id: String
    let postScriptName: String
    let filename: String
}

struct FontManagerView: View {
    @State private var files: [URL] = []
    @State private var fonts: [FontItem] = []
    @State private var selected = ""
    @State private var sample = "The quick brown fox jumps over the lazy dog."
    @State private var size = 28.0
    @State private var showImport = false
    @State private var message = ""
    @AppStorage("favoriteFontNames") private var favorites = ""
    private var favoriteSet: Set<String> { Set(favorites.split(separator: "\n").map(String.init)) }
    private var allowedTypes: [UTType] {
        ["ttf", "otf", "ttc"].compactMap { UTType(filenameExtension: $0) }
    }
    private func reload() {
        do {
            let folder = try localFolder("Fonts")
            files = try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
            var available: [FontItem] = []
            for file in files {
                guard let descriptors = CTFontManagerCreateFontDescriptorsFromURL(file as CFURL) as? [CTFontDescriptor] else { continue }
                _ = CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
                for descriptor in descriptors {
                    guard let name = CTFontDescriptorCopyAttribute(descriptor, kCTFontNameAttribute) as? String else { continue }
                    guard UIFont(name: name, size: 20) != nil else { continue }
                    if !available.contains(where: { $0.postScriptName == name }) {
                        available.append(FontItem(id: name, postScriptName: name, filename: file.lastPathComponent))
                    }
                }
            }
            fonts = available.sorted { $0.postScriptName.localizedStandardCompare($1.postScriptName) == .orderedAscending }
            if !fonts.contains(where: { $0.id == selected }) { selected = fonts.first?.id ?? "" }
        } catch { message = error.localizedDescription }
    }
    var body: some View {
        Form {
            Section("Preview") {
                TextField("Preview text", text: $sample)
                Text(sample).font(selected.isEmpty ? .system(size: size) : .custom(selected, size: size))
                    .frame(maxWidth: .infinity, alignment: .leading)
                Slider(value: $size, in: 12...64, step: 1)
                Text("\(Int(size)) pt").font(.caption)
                Button("Reset preview") { selected = ""; size = 28 }
            }
            Section("Imported fonts") {
                Button("Import TTF / OTF / TTC", systemImage: "square.and.arrow.down") { showImport = true }
                ForEach(fonts) { item in
                    HStack {
                        Button(item.postScriptName) { selected = item.id }
                        Spacer()
                        Button {
                            var set = favoriteSet
                            if set.contains(item.id) { set.remove(item.id) } else { set.insert(item.id) }
                            favorites = set.sorted().joined(separator: "\n")
                        } label: { Image(systemName: favoriteSet.contains(item.id) ? "star.fill" : "star") }.buttonStyle(.borderless)
                        if selected == item.id { Image(systemName: "checkmark") }
                    }
                }
            }
            Section { Text("Fonts are registered only inside this app. System fonts remain unchanged.").font(.caption).foregroundStyle(.secondary) }
            if !message.isEmpty { Text(message).foregroundStyle(.secondary) }
        }
        .navigationTitle("Font Manager")
        .onAppear(perform: reload)
        .fileImporter(isPresented: $showImport, allowedContentTypes: allowedTypes, allowsMultipleSelection: true) { result in
            do {
                let folder = try localFolder("Fonts")
                for file in try result.get() { _ = try copyImportedFile(file, into: folder) }
                reload()
                message = "Imported fonts. Only recognized usable faces appear in the list."
            } catch { message = error.localizedDescription }
        }
    }
}

struct NativeVolumeSlider: UIViewRepresentable {
    func makeUIView(context: Context) -> MPVolumeView {
        MPVolumeView(frame: .zero)
    }
    func updateUIView(_ uiView: MPVolumeView, context: Context) {}
}
struct VolumeView: View {
    @State private var volume: Float = AVAudioSession.sharedInstance().outputVolume
    @State private var observation: NSKeyValueObservation?
    var body: some View {
        VStack(spacing: 22) {
            Image(systemName: volume == 0 ? "speaker.slash.fill" : "speaker.wave.2.fill").font(.largeTitle)
            ZStack(alignment: .bottom) {
                Capsule().fill(.secondary.opacity(0.15)).frame(width: 20, height: 180)
                Capsule().fill(.teal).frame(width: 20, height: 180 * CGFloat(volume))
            }
            Text("\(Int(volume * 100))%").font(.title.bold()).monospacedDigit()
            NativeVolumeSlider().frame(height: 44).padding(.horizontal, 32)
            Text("In-app display. The system volume HUD is unchanged.").font(.caption).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
            .navigationTitle("Slim Volume")
            .onAppear {
                volume = AVAudioSession.sharedInstance().outputVolume
                observation = AVAudioSession.sharedInstance().observe(\.outputVolume, options: [.new]) { _, change in
                    if let value = change.newValue { DispatchQueue.main.async { volume = value } }
                }
            }
            .onDisappear { observation = nil }
    }
}

struct MediaSaverView: View {
    @State private var files: [URL] = []
    @State private var showImport = false
    @State private var message = ""
    private func reload() {
        do {
            files = try FileManager.default.contentsOfDirectory(at: localFolder("Media"), includingPropertiesForKeys: nil).sorted { $0.lastPathComponent < $1.lastPathComponent }
        } catch { message = error.localizedDescription }
    }
    var body: some View {
        List {
            Section {
                Button("Import video or photo", systemImage: "plus.circle") { showImport = true }
                Text("Import files you own or have permission to save. Use the source app's official export or download option first.").font(.caption).foregroundStyle(.secondary)
            }
            Section("Saved media") {
                ForEach(files, id: \.self) { file in
                    HStack {
                        Text(file.lastPathComponent.split(separator: "-", maxSplits: 5).last.map(String.init) ?? file.lastPathComponent).lineLimit(2)
                        Spacer()
                        ShareLink(item: file)
                    }.swipeActions {
                        Button(role: .destructive) {
                            do { try FileManager.default.removeItem(at: file); reload() } catch { message = error.localizedDescription }
                        } label: { Label("Delete", systemImage: "trash") }
                    }
                }
            }
            if !message.isEmpty { Text(message).foregroundStyle(.secondary) }
        }.navigationTitle("Media Saver")
            .onAppear(perform: reload)
            .fileImporter(isPresented: $showImport, allowedContentTypes: [.movie, .image], allowsMultipleSelection: true) { result in
                do {
                    let folder = try localFolder("Media")
                    for file in try result.get() { _ = try copyImportedFile(file, into: folder) }
                    reload()
                } catch { message = error.localizedDescription }
            }
    }
}

struct QuickNotesView: View {
    @State private var note = ""
    @State private var status = ""
    @State private var loaded = false
    private func url() throws -> URL { try localFolder("Notes").appendingPathComponent("note.txt") }
    var body: some View {
        VStack(alignment: .leading) {
            TextEditor(text: $note).disabled(!loaded).padding(8)
            Text(status).font(.caption).foregroundStyle(.secondary)
        }.padding().navigationTitle("Quick Notes")
            .toolbar { Button("Save") {
                do { try Data(note.utf8).write(to: url(), options: [.atomic, .completeFileProtection]); status = "Saved" }
                catch { status = error.localizedDescription }
            }.disabled(!loaded) }
            .onAppear {
                do { let path = try url(); note = FileManager.default.fileExists(atPath: path.path) ? try String(contentsOf: path, encoding: .utf8) : ""; loaded = true }
                catch { status = "Unable to open notes; existing note not overwritten." }
            }
    }
}

struct CalculatorView: View {
    @State private var a = ""
    @State private var b = ""
    @State private var op = "+"
    var result: String {
        guard let x = Double(a), let y = Double(b), x.isFinite, y.isFinite else { return "Enter two valid numbers" }
        let n: Double
        switch op {
        case "-": n = x-y
        case "×": n = x*y
        case "÷": if y == 0 { return "Cannot divide by zero" }; n = x/y
        default: n = x+y
        }
        return n.isFinite ? n.formatted(.number.precision(.significantDigits(1...12))) : "Out of range"
    }
    var body: some View {
        Form {
            TextField("First number", text: $a).keyboardType(.numbersAndPunctuation)
            Picker("Operation", selection: $op) { ForEach(["+","-","×","÷"], id: \.self) { Text($0) } }.pickerStyle(.segmented)
            TextField("Second number", text: $b).keyboardType(.numbersAndPunctuation)
            Text(result).font(.title2.bold()).textSelection(.enabled)
        }.navigationTitle("Quick Calculator")
    }
}

struct CompressorView: View {
    @State private var image: UIImage?
    @State private var quality = 0.7
    @State private var originalSize = 0
    @State private var exported: URL?
    @State private var message = ""
    @State private var picker = false
    var body: some View {
        Form {
            Button("Choose image") { picker = true }
            if let image {
                Image(uiImage: image).resizable().scaledToFit().frame(maxHeight: 230)
                Text("Original: \(ByteCountFormatter.string(fromByteCount: Int64(originalSize), countStyle: .file))")
                Slider(value: $quality, in: 0.1...1, step: 0.05)
                Text("JPEG quality: \(Int(quality * 100))%")
                Button("Compress") {
                    do {
                        guard let data = image.jpegData(compressionQuality: quality) else { return }
                        let path = try localFolder("Compressed").appendingPathComponent(UUID().uuidString + ".jpg")
                        try data.write(to: path, options: [.atomic, .completeFileProtection])
                        exported = path; message = "Output: \(ByteCountFormatter.string(fromByteCount: Int64(data.count), countStyle: .file))"
                    } catch { message = error.localizedDescription }
                }
                if let exported { ShareLink(item: exported) }
            }
            if !message.isEmpty { Text(message).foregroundStyle(.secondary) }
        }.navigationTitle("Image Compressor")
            .fileImporter(isPresented: $picker, allowedContentTypes: [.image]) { result in
                do {
                    let file = try result.get()
                    let access = file.startAccessingSecurityScopedResource()
                    defer { if access { file.stopAccessingSecurityScopedResource() } }
                    let data = try Data(contentsOf: file)
                    guard data.count <= 25_000_000, let decoded = UIImage(data: data) else { message = "Unsupported image or file exceeds 25 MB."; return }
                    image = decoded; originalSize = data.count; exported = nil; message = ""
                } catch { message = error.localizedDescription }
            }
    }
}


// A visible editing toolbar for this editor only, using public UIKit APIs.
struct TextEditorProView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> TextEditorProController {
        TextEditorProController()
    }
    func updateUIViewController(_ controller: TextEditorProController, context: Context) {}
}

final class TextEditorProController: UIViewController, UITextViewDelegate {
    private let editor = UITextView()
    private let copyButton = UIButton(type: .system)
    private let selectButton = UIButton(type: .system)
    private let cutButton = UIButton(type: .system)
    private let status = UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Text Editor Pro"
        view.backgroundColor = .systemBackground
        editor.font = .preferredFont(forTextStyle: .body)
        editor.adjustsFontForContentSizeCategory = true
        editor.backgroundColor = .secondarySystemBackground
        editor.layer.cornerRadius = 12
        editor.textContainerInset = UIEdgeInsets(top: 12, left: 10, bottom: 12, right: 10)
        editor.delegate = self

        copyButton.setTitle("Copy", for: .normal)
        copyButton.addTarget(self, action: #selector(copySelection), for: .touchUpInside)
        cutButton.setTitle("Cut", for: .normal)
        cutButton.addTarget(self, action: #selector(cutSelection), for: .touchUpInside)
        selectButton.setTitle("Select All", for: .normal)
        selectButton.addTarget(self, action: #selector(selectEverything), for: .touchUpInside)

        // The system paste control requests user-initiated paste, not background access.
        var configuration = UIPasteControl.Configuration()
        configuration.displayMode = .iconAndLabel
        let paste = UIPasteControl(configuration: configuration)
        paste.target = editor
        paste.accessibilityLabel = "Paste"

        let toolbar = UIStackView(arrangedSubviews: [selectButton, copyButton, cutButton, paste])
        toolbar.axis = .horizontal
        toolbar.alignment = .center
        toolbar.distribution = .fillEqually
        toolbar.spacing = 6

        status.font = .preferredFont(forTextStyle: .caption1)
        status.textColor = .secondaryLabel
        status.numberOfLines = 0
        status.text = "Selection tools stay visible above this editor."
        let stack = UIStackView(arrangedSubviews: [toolbar, editor, status])
        stack.axis = .vertical
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -16),
            stack.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor, constant: -12),
            toolbar.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)
        ])
        refreshButtons()
    }

    @objc private func selectEverything() {
        editor.becomeFirstResponder()
        editor.selectedRange = NSRange(location: 0, length: (editor.text as NSString).length)
        refreshButtons()
    }
    @objc private func copySelection() {
        guard editor.selectedRange.length > 0 else { return }
        editor.copy(nil)
        status.text = "Copied selection."
    }
    @objc private func cutSelection() {
        guard editor.selectedRange.length > 0 else { return }
        editor.cut(nil)
        refreshButtons()
    }
    func textViewDidChange(_ textView: UITextView) { refreshButtons() }
    func textViewDidChangeSelection(_ textView: UITextView) { refreshButtons() }
    private func refreshButtons() {
        selectButton.isEnabled = !editor.text.isEmpty
        copyButton.isEnabled = editor.selectedRange.length > 0
        cutButton.isEnabled = editor.selectedRange.length > 0
    }
}
