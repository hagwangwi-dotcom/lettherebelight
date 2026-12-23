import CoreBluetooth
import CryptoKit
import UIKit
import WebKit

/// 화면(JavaScript)이 부탁한 블루투스·저장·공유·진동을 실행하고 결과를 돌려줍니다.
@MainActor
final class Native: NSObject, WKScriptMessageHandler, WKNavigationDelegate, CBCentralManagerDelegate, CBPeripheralDelegate {
    weak var web: WKWebView?

    private var central: CBCentralManager?
    private var found: [String: CBPeripheral] = [:]
    private var links: [String: Link] = [:]
    private var wantsScan = false
    private var stateCalls: [Int] = []

    /// 화면이 쓰는 기능의 판 번호. 요청(op)을 더하거나 바꾸면 여기와 tools/build.py의 API를 함께 올립니다.
    static let api = 2
    private static let updates = URL(string: "https://hagwangwi-dotcom.github.io/lettherebelight/")!
    private lazy var store = UpdateStore(
        folder: ((try? folder()) ?? FileManager.default.temporaryDirectory).appendingPathComponent("update"),
        api: Self.api,
        embeddedBuild: WebContent.build,
        embedded: { Data(base64Encoded: WebContent.base64, options: .ignoreUnknownCharacters) ?? Data() },
        hash: { SHA256.hash(data: $0).map { String(format: "%02x", $0) }.joined() }
    )
    private var page: UpdateStore.Page?
    private var ready = false
    private var loads = 0
    private var checking = false
    private var lastCheck = Date.distantPast
    private var needsNewApp = false
    private var avoid: Int? // 이번 실행에서 열리지 않은 버전

    private static let services = ["1827", "1828", "FFF0"].map { CBUUID(string: $0) }

    /// 연결 하나의 진행 상황
    private final class Link {
        let peripheral: CBPeripheral
        var call: Int?
        var pendingServices = 0
        var chars: [String: CBCharacteristic] = [:]
        var notifyCalls: [String: Int] = [:]
        var writes: [(call: Int, char: CBCharacteristic, data: Data)] = []
        var waitingResponse: Int?
        init(_ peripheral: CBPeripheral, call: Int) {
            self.peripheral = peripheral
            self.call = call
        }
    }

    // MARK: 화면

    override init() {
        super.init()
        NotificationCenter.default.addObserver(self, selector: #selector(becameActive), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    /// 켤 때 고른 버전은 앱을 닫거나 사용자가 적용을 누를 때까지 바꾸지 않습니다.
    func loadPage() {
        let current = page ?? store.choose(except: avoid)
        page = current
        ready = false
        loads += 1
        if current.downloaded {
            store.failed(current.build)
            watch(loads)
        }
        web?.loadHTMLString(String(decoding: current.html, as: UTF8.self), baseURL: nil)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        for id in Array(links.keys) { drop(id) }
        if !ready { leavePage() }
        loadPage()
    }

    // MARK: 자동 업데이트. 새 화면은 뒤에서 받아 두기만 하고, 다음에 앱을 켤 때 씁니다.

    /// 받은 화면이 15초 안에 열리지 않으면 이전 버전으로 돌아갑니다.
    private func watch(_ load: Int) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 15) { [weak self] in
            guard let self, self.loads == load, !self.ready else { return }
            guard UIApplication.shared.applicationState == .active else { return self.watch(load) }
            for id in Array(self.links.keys) { self.drop(id) }
            self.leavePage()
            self.loadPage()
        }
    }

    private func leavePage() {
        guard let bad = page, bad.downloaded else { return }
        avoid = bad.build
        page = store.choose(except: avoid)
    }

    private func pageReady() {
        guard !ready else { return }
        ready = true
        if let page, page.downloaded { store.opened(page.build) }
    }

    @objc private func becameActive() {
        if ready { check(call: nil) }
    }

    private func updateState(offline: Bool = false) -> [String: Any] {
        let current = page?.build ?? WebContent.build, next = store.choose(except: avoid).build
        let state = next > current ? "ready" : needsNewApp ? "app" : offline ? "offline" : "current"
        return ["build": current, "next": next, "state": state]
    }

    private func check(call: Int?) {
        let load = loads
        if call == nil, checking || Date().timeIntervalSince(lastCheck) < 600 { return }
        checking = true
        Task { [weak self] in
            var offline = false
            do { try await self?.fetchUpdate() } catch { offline = true }
            guard let self else { return }
            self.checking = false
            if !offline { self.lastCheck = Date() }
            // 그사이 화면을 새로 열었으면 이전 화면의 요청 번호이므로 답하지 않습니다.
            guard self.loads == load else { return }
            if call != nil { self.done(call, self.updateState(offline: offline)) } else { self.event("update", self.updateState(offline: offline)) }
        }
    }

    private func fetchUpdate() async throws {
        let info = try JSONDecoder().decode(UpdateStore.Manifest.self, from: try await get("app.json", query: "t=\(Int(Date().timeIntervalSince1970))"))
        switch store.decide(info) {
        case .none: needsNewApp = false
        case .needsNewApp: needsNewApp = true
        case .download:
            needsNewApp = false
            let html = try await get("app.html", query: "b=\(info.build)")
            guard store.install(html, info) else { throw URLError(.cannotDecodeContentData) }
        }
    }

    private func get(_ name: String, query: String) async throws -> Data {
        guard let url = URL(string: "\(name)?\(query)", relativeTo: Self.updates) else { throw URLError(.badURL) }
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return data
    }

    private func applyUpdate() {
        for id in Array(links.keys) { drop(id) }
        wantsScan = false
        scan()
        stateCalls = []
        page = nil
        loadPage()
    }

    private func json(_ value: Any?) -> String {
        guard let value, let data = try? JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed]) else { return "null" }
        return String(decoding: data, as: UTF8.self)
    }

    private func done(_ id: Int?, _ value: Any? = nil, error: String? = nil) {
        guard let id else { return }
        web?.evaluateJavaScript("LRNative.done(\(id),\(json(value)),\(json(error)))", completionHandler: nil)
    }

    private func event(_ name: String, _ value: Any) {
        web?.evaluateJavaScript("window.LRNative&&LRNative.event('\(name)',\(json(value)))", completionHandler: nil)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let id = m["id"] as? Int, let op = m["op"] as? String else { return }
        let dev = m["dev"] as? String ?? ""
        let char = (m["char"] as? String ?? "").uppercased()
        switch op {
        case "bt.state": state(id)
        case "bt.scan": wantsScan = m["on"] as? Bool ?? false; scan(); done(id)
        case "bt.connect": connect(dev, call: id)
        case "bt.disconnect": drop(dev); done(id)
        case "bt.notify": notify(dev, char, call: id)
        case "bt.write": write(dev, char, hex: m["hex"] as? String ?? "", call: id)
        case "load": load(id)
        case "save": save(m["text"] as? String ?? "", call: id)
        case "share": share(name: m["name"] as? String ?? "기록.txt", text: m["text"] as? String ?? "", call: id)
        case "page.ready": pageReady(); done(id); check(call: nil)
        case "update.state": done(id, updateState())
        case "update.check": check(call: id)
        case "update.apply": done(id); applyUpdate()
        case "haptic": haptic(m["kind"] as? String ?? "light"); done(id)
        default: done(id, error: "지원하지 않는 기능입니다: \(op)")
        }
    }

    // MARK: 블루투스

    private func state(_ id: Int) {
        if let central, central.state != .unknown, central.state != .resetting {
            done(id, stateName(central.state))
        } else {
            stateCalls.append(id)
            if central == nil { central = CBCentralManager(delegate: self, queue: .main) }
        }
    }

    private func stateName(_ s: CBManagerState) -> String {
        switch s {
        case .poweredOn: return "on"
        case .unauthorized: return "denied"
        default: return "off"
        }
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard central.state != .unknown, central.state != .resetting else { return }
        let name = stateName(central.state)
        for id in stateCalls { done(id, name) }
        stateCalls = []
        if central.state != .poweredOn {
            for id in Array(links.keys) { fail(id, "블루투스가 꺼졌습니다.") }
            found = [:]
        }
        event("state", name)
        scan()
    }

    private func scan() {
        guard let central, central.state == .poweredOn else { return }
        if wantsScan {
            central.scanForPeripherals(withServices: [Self.services[0], Self.services[1]], options: [CBCentralManagerScanOptionAllowDuplicatesKey: true])
        } else {
            central.stopScan()
        }
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral, advertisementData: [String: Any], rssi: NSNumber) {
        let id = peripheral.identifier.uuidString
        found[id] = peripheral
        let services = (advertisementData[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] ?? []).map { $0.uuidString.lowercased() }
        var data: [String: String] = [:]
        for (key, value) in advertisementData[CBAdvertisementDataServiceDataKey] as? [CBUUID: Data] ?? [:] {
            data[key.uuidString.lowercased()] = hex(value)
        }
        let name = advertisementData[CBAdvertisementDataLocalNameKey] as? String ?? peripheral.name ?? ""
        event("adv", ["id": id, "name": name, "rssi": rssi.intValue, "services": Array(Set(services + data.keys)), "data": data] as [String: Any])
    }

    private func connect(_ id: String, call: Int) {
        guard let central, central.state == .poweredOn else { return done(call, error: "블루투스가 꺼져 있습니다.") }
        guard let peripheral = found[id] else { return done(call, error: "조명을 찾을 수 없습니다. 가까이에서 다시 해보세요.") }
        if links[id] != nil { drop(id) }
        let link = Link(peripheral, call: call)
        links[id] = link
        peripheral.delegate = self
        central.connect(peripheral, options: nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 12) { [weak self, weak link] in
            guard let self, let link, link.call != nil, self.links[id] === link else { return }
            self.fail(id, "조명에 연결하지 못했습니다. 다른 앱이 연결 중이면 그 앱을 닫으세요.")
        }
    }

    /// 화면이 먼저 끊은 경우: 알림 없이 정리합니다.
    private func drop(_ id: String) {
        guard let link = links.removeValue(forKey: id) else { return }
        settle(link, "연결을 끊었습니다.")
        central?.cancelPeripheralConnection(link.peripheral)
    }

    /// 문제가 생겨 끊긴 경우: 기다리던 요청에 오류를 돌려주고 화면에 알립니다.
    private func fail(_ id: String, _ message: String) {
        guard let link = links.removeValue(forKey: id) else { return }
        let connecting = link.call != nil
        settle(link, message)
        central?.cancelPeripheralConnection(link.peripheral)
        if !connecting { event("disconnect", ["id": id]) }
    }

    private func settle(_ link: Link, _ message: String) {
        done(link.call, error: message)
        link.call = nil
        for id in link.notifyCalls.values { done(id, error: message) }
        link.notifyCalls = [:]
        for w in link.writes { done(w.call, error: message) }
        link.writes = []
        done(link.waitingResponse, error: message)
        link.waitingResponse = nil
    }

    private func active(_ peripheral: CBPeripheral) -> (String, Link)? {
        let id = peripheral.identifier.uuidString
        guard let link = links[id] else { return nil }
        return (id, link)
    }

    func centralManager(_ central: CBCentralManager, didConnect peripheral: CBPeripheral) {
        guard active(peripheral) != nil else { return central.cancelPeripheralConnection(peripheral) }
        peripheral.discoverServices(Self.services)
    }

    func centralManager(_ central: CBCentralManager, didFailToConnect peripheral: CBPeripheral, error: Error?) {
        fail(peripheral.identifier.uuidString, "조명에 연결하지 못했습니다.")
    }

    func centralManager(_ central: CBCentralManager, didDisconnectPeripheral peripheral: CBPeripheral, error: Error?) {
        // 끊자마자 다시 연결하는 중이면 이전 연결의 종료 알림이므로 무시합니다.
        guard peripheral.state == .disconnected else { return }
        fail(peripheral.identifier.uuidString, "조명과 연결이 끊겼습니다.")
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverServices error: Error?) {
        guard let (id, link) = active(peripheral) else { return }
        let services = peripheral.services ?? []
        guard error == nil, !services.isEmpty else { return fail(id, "조명의 블루투스 서비스를 찾지 못했습니다.") }
        link.pendingServices = services.count
        link.chars = [:]
        for s in services { peripheral.discoverCharacteristics(nil, for: s) }
    }

    func peripheral(_ peripheral: CBPeripheral, didDiscoverCharacteristicsFor service: CBService, error: Error?) {
        guard let (_, link) = active(peripheral) else { return }
        for c in service.characteristics ?? [] { link.chars[c.uuid.uuidString.uppercased()] = c }
        link.pendingServices -= 1
        guard link.pendingServices == 0, let call = link.call else { return }
        link.call = nil
        done(call, ["max": peripheral.maximumWriteValueLength(for: .withoutResponse), "chars": link.chars.keys.map { $0.lowercased() }] as [String: Any])
    }

    func peripheral(_ peripheral: CBPeripheral, didModifyServices invalidatedServices: [CBService]) {
        // 등록 직후 조명의 서비스 구성이 바뀝니다. 다시 연결해서 새 구성을 읽습니다.
        guard active(peripheral) != nil else { return }
        fail(peripheral.identifier.uuidString, "조명의 구성이 바뀌어 다시 연결합니다.")
    }

    private func notify(_ id: String, _ char: String, call: Int) {
        guard let link = links[id], let c = link.chars[char] else { return done(call, error: "조명과 연결이 끊겼습니다.") }
        if c.isNotifying { return done(call) }
        link.notifyCalls[char] = call
        link.peripheral.setNotifyValue(true, for: c)
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateNotificationStateFor characteristic: CBCharacteristic, error: Error?) {
        guard let (_, link) = active(peripheral), let call = link.notifyCalls.removeValue(forKey: characteristic.uuid.uuidString.uppercased()) else { return }
        done(call, error: error == nil ? nil : "조명의 응답을 받을 수 없습니다.")
    }

    func peripheral(_ peripheral: CBPeripheral, didUpdateValueFor characteristic: CBCharacteristic, error: Error?) {
        guard error == nil, let (id, _) = active(peripheral), let value = characteristic.value else { return }
        event("notify", ["id": id, "char": characteristic.uuid.uuidString.lowercased(), "hex": hex(value)])
    }

    private func write(_ id: String, _ char: String, hex text: String, call: Int) {
        guard let link = links[id], let c = link.chars[char], let data = bytes(text) else { return done(call, error: "조명과 연결이 끊겼습니다.") }
        link.writes.append((call, c, data))
        flush(link)
    }

    private func flush(_ link: Link) {
        while let w = link.writes.first, link.waitingResponse == nil {
            if w.char.properties.contains(.writeWithoutResponse) {
                guard link.peripheral.canSendWriteWithoutResponse else { return }
                link.writes.removeFirst()
                link.peripheral.writeValue(w.data, for: w.char, type: .withoutResponse)
                done(w.call)
            } else {
                link.writes.removeFirst()
                link.waitingResponse = w.call
                link.peripheral.writeValue(w.data, for: w.char, type: .withResponse)
            }
        }
    }

    func peripheralIsReady(toSendWriteWithoutResponse peripheral: CBPeripheral) {
        if let (_, link) = active(peripheral) { flush(link) }
    }

    func peripheral(_ peripheral: CBPeripheral, didWriteValueFor characteristic: CBCharacteristic, error: Error?) {
        guard let (_, link) = active(peripheral), let call = link.waitingResponse else { return }
        link.waitingResponse = nil
        done(call, error: error == nil ? nil : "조명에 명령을 보내지 못했습니다.")
        flush(link)
    }

    private func hex(_ data: Data) -> String { data.map { String(format: "%02x", $0) }.joined() }

    private func bytes(_ text: String) -> Data? {
        let c = Array(text.utf8)
        guard c.count % 2 == 0 else { return nil }
        var out = Data(capacity: c.count / 2)
        for i in stride(from: 0, to: c.count, by: 2) {
            guard let b = UInt8(String(decoding: c[i...(i + 1)], as: UTF8.self), radix: 16) else { return nil }
            out.append(b)
        }
        return out
    }

    // MARK: 저장. 조명 키가 들어 있으므로 직전 정상본을 항상 하나 더 둡니다.

    private func folder() throws -> URL {
        let url = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        return url
    }

    private func load(_ id: Int) {
        do {
            let dir = try folder()
            let main = dir.appendingPathComponent("state.json"), spare = dir.appendingPathComponent("state.backup.json")
            guard FileManager.default.fileExists(atPath: main.path) || FileManager.default.fileExists(atPath: spare.path) else { return done(id) }
            for url in [main, spare] {
                guard let data = try? Data(contentsOf: url), (try? JSONSerialization.jsonObject(with: data)) != nil else { continue }
                if url == main { try? data.write(to: spare, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]) }
                return done(id, String(decoding: data, as: UTF8.self))
            }
            pageReady() // 저장 파일 문제이지 화면 버전의 문제가 아닙니다.
            done(id, error: "저장 파일이 손상되었습니다.")
        } catch {
            done(id, error: error.localizedDescription)
        }
    }

    private func save(_ text: String, call: Int) {
        do {
            let url = try folder().appendingPathComponent("state.json")
            try Data(text.utf8).write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            done(call)
        } catch {
            done(call, error: error.localizedDescription)
        }
    }

    // MARK: 공유와 진동

    private func share(name: String, text: String, call: Int) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name.replacingOccurrences(of: "/", with: "-"))
        do { try Data(text.utf8).write(to: url, options: .atomic) } catch { return done(call, error: "파일을 만들지 못했습니다.") }
        guard let web, var top = web.window?.rootViewController else { return done(call, error: "공유 창을 열지 못했습니다.") }
        while let next = top.presentedViewController { top = next }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = web
        sheet.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
        sheet.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: url) }
        top.present(sheet, animated: true)
        done(call)
    }

    private func haptic(_ kind: String) {
        switch kind {
        case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
        case "heavy": UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
        case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
        }
    }
}
