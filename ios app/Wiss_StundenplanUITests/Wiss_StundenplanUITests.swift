//
//  Wiss_StundenplanUITests.swift
//  Wiss_StundenplanUITests
//
//  Goes through the real app on a simulator with the demo account (invented data):
//  tabs, homework, requested absence, notification, calendar file, restart, and the way to the sign-in page.
//  Runs on GitHub: Actions > iPhone app > Run workflow without "upload" (.github/workflows/ios.yml).
//

import XCTest

final class Wiss_StundenplanUITests: XCTestCase {
    private let app = XCUIApplication()
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private var web: XCUIElement { app.webViews.firstMatch }

    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    private func button(_ start: String) -> XCUIElement {
        web.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", start)).firstMatch
    }

    private func text(_ part: String) -> XCUIElement {
        web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch
    }

    /// Waits for the element, scrolls to it if needed and taps it.
    @MainActor
    private func tap(_ e: XCUIElement, _ name: String, wait: TimeInterval = 20) {
        guard e.waitForExistence(timeout: wait) else { shot("missing " + name); return XCTFail("not found: " + name) }
        for _ in 0..<12 where !e.isHittable { app.swipeUp(velocity: .slow) }
        XCTAssertTrue(e.isHittable, "can't be tapped: " + name)
        e.tap()
    }

    @MainActor
    func testDemoAccount() throws {
        app.launch()
        tap(button("Verstanden"), "Verstanden", wait: 90)
        tap(button("Demokonto testen"), "Demokonto testen")
        XCTAssertTrue(button("Demo beenden").waitForExistence(timeout: 20), "demo did not start")
        shot("1 week")

        // homework in the lesson at the top
        tap(text("DEMO-"), "lesson")
        let field = web.textFields["Neue Aufgabe"]
        tap(field, "homework field")
        field.typeText("Kapitel 3\n")
        XCTAssertTrue(text("Kapitel 3").waitForExistence(timeout: 10), "homework not saved")
        shot("2 homework")
        restart()
        XCTAssertTrue(button("Demo beenden").waitForExistence(timeout: 60), "demo gone after a restart")
        XCTAssertTrue(text("Kapitel 3").waitForExistence(timeout: 10), "homework gone after a restart")

        for (i, tab) in ["Prüfungen", "Noten", "Räume", "Absenzen"].enumerated() {
            tap(button(tab), tab)
            sleep(1)
            shot("\(i + 3) \(tab)")
        }
        let request = web.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH 'Beantragt'")).firstMatch
        if request.waitForExistence(timeout: 5) { tap(request, "Beantragt"); sleep(1); shot("7 Beantragt") }

        // notifications: permission, then a real one
        tap(button("Einstellungen"), "settings")
        tap(button("Erlauben"), "Erlauben")
        let allow = springboard.buttons.matching(NSPredicate(format: "label IN {'Allow', 'Erlauben'}")).firstMatch
        XCTAssertTrue(allow.waitForExistence(timeout: 15), "iOS did not ask for permission")
        allow.tap()
        tap(button("Test-Benachrichtigung"), "test notification")
        let banner = springboard.descendants(matching: .any)
            .matching(NSPredicate(format: "label CONTAINS 'Benachrichtigungen funktionieren'")).firstMatch
        XCTAssertTrue(banner.waitForExistence(timeout: 15), "no notification")
        shot("8 notification")
        sleep(7)                                                    // banner gone

        // calendar file → share sheet
        tap(button("Lektionen"), "calendar file")
        let sheet = app.descendants(matching: .any)
            .matching(NSPredicate(format: "identifier IN {'ActivityListView', 'UIActivityContentView'}")).firstMatch
        let opened = sheet.waitForExistence(timeout: 20)
        shot("9 calendar file")
        XCTAssertTrue(opened, "no share sheet for the calendar file")
    }

    /// Only up to the sign-in page. Nothing is typed there.
    @MainActor
    func testWayToSignIn() throws {
        app.launch()
        if button("Verstanden").waitForExistence(timeout: 90) { tap(button("Verstanden"), "Verstanden") }
        if button("Demo beenden").waitForExistence(timeout: 5) { tap(button("Demo beenden"), "Demo beenden") }
        tap(button("Anmelden"), "Anmelden")
        let field = web.textFields.firstMatch
        let there = field.waitForExistence(timeout: 90)
        shot("sign-in page")
        XCTAssertTrue(there, "the sign-in page did not open")
    }

    @MainActor
    private func restart() {
        XCUIDevice.shared.press(.home)
        sleep(3)
        app.terminate()
        app.launch()
    }
}
