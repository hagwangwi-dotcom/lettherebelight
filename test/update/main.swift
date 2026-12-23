// 자동 업데이트의 판단 부분을 실제 Swift로 시험합니다.
// swiftc LightRemote.swiftpm/UpdateStore.swift test/update/main.swift -o /tmp/update && /tmp/update
import Foundation

var passed = 0, failed = 0
func ok(_ name: String, _ condition: Bool) {
    if condition { passed += 1 } else { failed += 1; print("FAIL", name) }
}
func sum(_ d: Data) -> String { var h: UInt64 = 1469598103934665603; for b in d { h = (h ^ UInt64(b)) &* 1099511628211 }; return String(h, radix: 16) }
let root = FileManager.default.temporaryDirectory.appendingPathComponent("lr-\(UUID().uuidString)")
func store(_ name: String, embedded: Int = 10, api: Int = 2) -> UpdateStore {
    UpdateStore(folder: root.appendingPathComponent(name), api: api, embeddedBuild: embedded, embedded: { Data("original".utf8) }, hash: sum)
}
func page(_ n: Int) -> Data { Data("page \(n)".utf8) }
func info(_ n: Int, api: Int = 2) -> UpdateStore.Manifest { .init(build: n, api: api, size: page(n).count, sha256: sum(page(n))) }

var s = store("a")
ok("처음에는 앱에 든 원본", s.choose().build == 10 && !s.choose().downloaded)
ok("같은 버전은 받지 않음", s.decide(info(10)) == .none)
ok("옛 버전은 받지 않음", s.decide(info(9)) == .none)
ok("새 버전은 받음", s.decide(info(11)) == .download)
ok("바탕 앱이 오래됐으면 받지 않고 알림", s.decide(info(11, api: 3)) == .needsNewApp)
ok("내용이 바뀌었으면 저장 안 함", !s.install(Data("page 1x".utf8), info(11)) && s.choose().build == 10)
ok("일부만 받았으면 저장 안 함", !s.install(Data("page".utf8), info(11)))
ok("새 버전 저장", s.install(page(11), info(11)))
s = store("a")
ok("다시 켜면 새 버전", s.choose().build == 11 && s.choose().html == page(11) && s.choose().downloaded)
ok("받은 버전은 또 받지 않음", s.decide(info(11)) == .none)
func fail(_ n: Int, _ times: Int) { for _ in 0..<times { s.failed(n) } }
fail(11, UpdateStore.maxFails - 1); s = store("a")
ok("몇 번 실패는 다시 시도", s.choose().build == 11)
ok("방금 실패한 버전을 빼고 고르기", s.choose(except: 11).build == 10)
s.failed(11); s = store("a")
ok("계속 실패하면 원본으로", s.choose().build == 10)
ok("버린 버전은 다시 받지 않음", s.decide(info(11)) == .none)
ok("고친 다음 버전은 받음", s.decide(info(12)) == .download && s.install(page(12), info(12)))
s.opened(12)
ok("정상으로 열림", s.choose().build == 12)
_ = s.install(page(13), info(13)); fail(13, UpdateStore.maxFails); s = store("a")
ok("새 버전이 실패하면 직전 정상 버전으로", s.choose().build == 12)
_ = s.install(page(14), info(14)); fail(14, UpdateStore.maxFails - 1); s.opened(14); s.failed(14); s = store("a")
ok("한 번 열린 뒤에는 실패 횟수를 새로 셈", s.choose().build == 14)
ok("서버가 옛 버전을 보여줘도 내려가지 않음", s.decide(info(12)) == .none && s.decide(info(13)) == .none)
try! Data("broken".utf8).write(to: root.appendingPathComponent("a/page-14.html"))
ok("저장된 파일이 깨지면 직전 정상 버전으로", store("a").choose().build == 12)
let kept = try! FileManager.default.contentsOfDirectory(atPath: root.appendingPathComponent("a").path).filter { $0.hasPrefix("page-") }
ok("쓰지 않는 파일은 지움", kept.count <= 3)
ok("앱을 새로 설치해 원본이 더 새로우면 원본", store("a", embedded: 20).choose().build == 20)
s = store("b"); _ = s.install(page(11), info(11)); try! Data("{".utf8).write(to: root.appendingPathComponent("b/index.json"))
ok("기록이 깨져도 원본으로 열림", store("b").choose().build == 10)
ok("너무 큰 파일은 받지 않음", s.decide(.init(build: 99, api: 2, size: 9_000_000, sha256: "")) == .none)
try? FileManager.default.removeItem(at: root)
print("자동 업데이트 판단 시험 \(passed)개 통과, \(failed)개 실패")
exit(failed == 0 ? 0 : 1)
