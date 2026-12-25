// Instala la web en la pantalla de inicio de un iPhone simulado y la abre como app.
import XCTest

final class AppTests: XCTestCase {
    let carpeta = "/tmp/ios"
    func foto(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(carpeta)/\(n).png")) }
    func anotar(_ n: String, _ a: XCUIApplication) { try? a.debugDescription.write(toFile: "\(carpeta)/\(n).txt", atomically: true, encoding: .utf8) }
    // Pulsa lo primero que exista de una lista de nombres.
    func pulsar(_ a: XCUIApplication, _ nombres: [String], _ espera: TimeInterval = 6) -> Bool {
        let fin = Date().addingTimeInterval(espera)
        repeat {
            for n in nombres {
                let p = NSPredicate(format: "identifier == %@ OR label == %@", n, n)
                for c in [a.buttons, a.cells, a.staticTexts] {
                    let e = c.matching(p).firstMatch
                    if e.exists && e.isHittable { e.tap(); return true }
                }
            }
            usleep(400_000)
        } while Date() < fin
        return false
    }
    func testInstalar() throws {
        continueAfterFailure = true
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"), inicio = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        safari.launch(); sleep(3)
        XCUIDevice.shared.system.open(URL(string: "http://localhost:8080/#/plan")!); sleep(75); foto("20-safari")
        _ = pulsar(safari, ["Continue", "Not Now"], 1)
        _ = pulsar(safari, ["xmark.circle.fill", "Close"], 3); sleep(1) // El consejo de Safari tapa el botón «•••».
        do {
            var abierto = false
            for _ in 0..<4 where !abierto {
                _ = pulsar(safari, ["xmark.circle.fill"], 2); sleep(1)
                if !pulsar(safari, ["MoreMenuButton", "More"], 3) { safari.coordinate(withNormalizedOffset: CGVector(dx: 0.856, dy: 0.934)).tap() }
                sleep(2); foto("21-menu"); anotar("21-menu", safari); abierto = pulsar(safari, ["Share", "ShareButton"], 4)
            }
            XCTAssertTrue(abierto)
        }
        sleep(2); foto("22-compartir")
        anotar("22-compartir", safari)
        var puesta = false
        for _ in 0..<6 where !puesta {
            puesta = pulsar(safari, ["Add to Home Screen"], 2)
            if !puesta && !pulsar(safari, ["View More"], 1) { safari.swipeUp() }
        }
        XCTAssertTrue(puesta)
        sleep(2); foto("23-anadir"); anotar("23-anadir", safari)
        XCTAssertTrue(pulsar(safari, ["Add"], 6))
        sleep(3); XCUIDevice.shared.press(.home); sleep(2)
        let icono = inicio.icons["Logros"].firstMatch
        for _ in 0..<4 where !(icono.exists && icono.isHittable) { inicio.swipeLeft(); sleep(1) }
        foto("24-inicio"); sleep(6); guard icono.exists else { anotar("24-inicio", inicio); return XCTFail("No está en la pantalla de inicio") }
        icono.tap(); usleep(350_000); foto("25-arranque-a"); usleep(500_000); foto("25-arranque-b"); sleep(12); foto("26-app")
        let app = XCUIApplication(bundleIdentifier: "com.apple.webapp"); anotar("26-app", app)
        let p = inicio.coordinate(withNormalizedOffset: .zero), t = inicio.frame.size
        func toque(_ x: CGFloat, _ y: CGFloat) { p.withOffset(CGVector(dx: t.width * x, dy: t.height * y)).tap() }
        // Barra de abajo: seis pestañas del mismo ancho.
        for (i, n) in ["biblioteca", "plan", "progreso", "vitrina", "amigos"].enumerated() { toque((CGFloat(i) + 1.5) / 6 * 0.94 + 0.03, 0.935); sleep(4); foto("27-\(n)") }
        toque(0.083, 0.935); sleep(4)
        // Tirar para actualizar
        p.withOffset(CGVector(dx: t.width * 0.5, dy: t.height * 0.3)).press(forDuration: 0.05, thenDragTo: p.withOffset(CGVector(dx: t.width * 0.5, dy: t.height * 0.85)), withVelocity: .default, thenHoldForDuration: 0); usleep(250_000); foto("28-tirar"); sleep(3); foto("28-tirar-despues")
        // Mantener pulsada una carátula de la biblioteca
        toque(0.25, 0.935); sleep(4); p.withOffset(CGVector(dx: t.width * 0.2, dy: t.height * 0.6)).press(forDuration: 0.8); sleep(2); foto("29-menu")
        toque(0.5, 0.2); sleep(1); toque(0.5, 0.6); sleep(5); foto("30-ficha")
        p.withOffset(CGVector(dx: 0, dy: t.height * 0.5)).press(forDuration: 0.02, thenDragTo: p.withOffset(CGVector(dx: t.width * 0.95, dy: t.height * 0.5)), withVelocity: .fast, thenHoldForDuration: 0); sleep(3); foto("31-volver-con-gesto")
        // Buscador con teclado
        let buscar = app.buttons["Buscar"].firstMatch; if buscar.exists { buscar.tap() } else { toque(0.78, 0.105) }; sleep(2); foto("32-buscador"); app.typeText("resident"); sleep(3); foto("33-buscador-escrito")
        XCUIDevice.shared.press(.home); sleep(1); icono.tap(); sleep(3); foto("34-al-volver")
        // Segunda apertura desde cero
        app.terminate(); sleep(2); icono.tap(); for i in 1...8 { usleep(300_000); foto("35-segunda-\(i)") }
    }
}
