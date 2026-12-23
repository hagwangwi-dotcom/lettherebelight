// swift-tools-version: 5.8

import PackageDescription
import AppleProductTypes

let package = Package(
    name: "LightRemote",
    platforms: [
        .iOS("17.0")
    ],
    products: [
        .iOSApplication(
            name: "조명 리모컨",
            targets: ["AppModule"],
            bundleIdentifier: "com.example.lightremote",
            displayVersion: "1.0",
            bundleVersion: "1",
            supportedDeviceFamilies: [
                .pad,
                .phone
            ],
            supportedInterfaceOrientations: [
                .portrait,
                .landscapeRight,
                .landscapeLeft,
                .portraitUpsideDown(.when(deviceFamilies: [.pad]))
            ],
            capabilities: [
                .bluetoothAlways(purposeString: "촬영 조명에 연결해 밝기와 색을 조절합니다."),
                .camera(purposeString: "사진을 찍어 조명에 쓸 색을 고릅니다.")
            ]
        )
    ],
    targets: [
        .executableTarget(
            name: "AppModule",
            path: "."
        )
    ]
)
