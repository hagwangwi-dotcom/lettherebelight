import Foundation

/// 받아 둔 화면 버전을 보관하고, 켤 때 어느 버전을 쓸지 정합니다.
/// 화면과 무관한 순수한 판단만 있어서 test/update/main.swift로 따로 시험합니다.
final class UpdateStore {
    struct Manifest: Codable, Equatable {
        var build: Int
        var api: Int
        var size: Int
        var sha256: String
    }

    struct Entry: Codable {
        var build: Int
        var api: Int
        var sha256: String
        var fails: Int
        var good: Bool
    }

    struct Page {
        var build: Int
        var html: Data
        /// 앱에 들어 있는 원본이면 false
        var downloaded: Bool
    }

    /// 제대로 열리지 않은 횟수가 이만큼 되면 그 버전은 더 쓰지 않습니다.
    static let maxFails = 3
    static let maxSize = 5_000_000

    private let folder: URL
    private let api: Int
    private let embeddedBuild: Int
    private let embedded: () -> Data
    private let hash: (Data) -> String
    private(set) var entries: [Entry] = []

    private var index: URL { folder.appendingPathComponent("index.json") }
    private func file(_ build: Int) -> URL { folder.appendingPathComponent("page-\(build).html") }

    init(folder: URL, api: Int, embeddedBuild: Int, embedded: @escaping () -> Data, hash: @escaping (Data) -> String) {
        self.folder = folder
        self.api = api
        self.embeddedBuild = embeddedBuild
        self.embedded = embedded
        self.hash = hash
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        if let data = try? Data(contentsOf: index), let list = try? JSONDecoder().decode([Entry].self, from: data) { entries = list }
        prune()
    }

    /// 가장 새로운 정상 버전. 받아 둔 것이 없거나 모두 문제가 있으면 앱에 들어 있는 원본을 씁니다.
    func choose(except: Int? = nil) -> Page {
        for e in entries.sorted(by: { $0.build > $1.build }) where usable(e) && e.build != except {
            if let html = try? Data(contentsOf: file(e.build)), hash(html) == e.sha256 {
                return Page(build: e.build, html: html, downloaded: true)
            }
        }
        return Page(build: embeddedBuild, html: embedded(), downloaded: false)
    }

    private func usable(_ e: Entry) -> Bool {
        e.build > embeddedBuild && e.api <= api && e.fails < Self.maxFails
    }

    enum Decision: Equatable { case none, download, needsNewApp }

    /// 서버의 버전 정보를 보고 받을지 정합니다.
    func decide(_ m: Manifest) -> Decision {
        guard m.build > embeddedBuild, m.build > 0, m.size > 0, m.size <= Self.maxSize else { return .none }
        if m.api > api { return .needsNewApp }
        if let e = entries.first(where: { $0.build == m.build && $0.sha256 == m.sha256.lowercased() }) {
            // 이미 받았거나, 열리지 않아서 버린 버전입니다.
            if e.fails >= Self.maxFails || FileManager.default.fileExists(atPath: file(e.build).path) { return .none }
        }
        if let newest = entries.filter(usable).map(\.build).max(), newest > m.build { return .none }
        return .download
    }

    /// 받은 내용이 버전 정보와 정확히 같을 때만 저장합니다.
    @discardableResult
    func install(_ html: Data, _ m: Manifest) -> Bool {
        guard decide(m) == .download, html.count == m.size, hash(html) == m.sha256.lowercased() else { return false }
        do {
            try html.write(to: file(m.build), options: .atomic)
        } catch {
            return false
        }
        entries.removeAll { $0.build == m.build }
        entries.append(Entry(build: m.build, api: m.api, sha256: m.sha256.lowercased(), fails: 0, good: false))
        prune()
        return true
    }

    /// 화면이 끝까지 정상으로 열렸습니다.
    func opened(_ build: Int) {
        change(build) { $0.good = true; $0.fails = 0 }
    }

    /// 열기 시작할 때마다 하나 세고, 정상으로 열리면 opened가 지웁니다. 그래서 앱이 켜지다 꺼져도 셀 수 있습니다.
    func failed(_ build: Int) {
        change(build) { $0.fails += 1 }
    }

    private func change(_ build: Int, _ edit: (inout Entry) -> Void) {
        guard let i = entries.firstIndex(where: { $0.build == build }) else { return }
        edit(&entries[i])
        prune()
    }

    /// 최신 버전과, 정상으로 열렸던 버전 두 개만 남깁니다. 버린 버전은 다시 받지 않도록 기록만 남깁니다.
    private func prune() {
        let live = entries.filter(usable).sorted { $0.build > $1.build }
        var keep = Set<Int>()
        if let newest = live.first { keep.insert(newest.build) }
        for e in live.filter(\.good).prefix(2) { keep.insert(e.build) }
        let bad = entries.filter { $0.build > embeddedBuild && $0.fails >= Self.maxFails }.sorted { $0.build > $1.build }.prefix(5).map(\.build)
        entries.removeAll { !keep.contains($0.build) && !bad.contains($0.build) }
        let names = (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []
        for name in names where name.hasPrefix("page-") && !keep.contains(where: { name == "page-\($0).html" }) {
            try? FileManager.default.removeItem(at: folder.appendingPathComponent(name))
        }
        if let data = try? JSONEncoder().encode(entries) { try? data.write(to: index, options: .atomic) }
    }
}
