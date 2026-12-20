import AuthenticationServices
import CryptoKit
import SwiftUI

struct RequestError: LocalizedError {
    var status: Int
    var errorDescription: String?
    init(_ status: Int, _ message: String) {
        self.status = status
        errorDescription = message
    }
}

private enum Vault {
    static let key: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.devonzuegel.sunshinecards",
        kSecAttrAccount as String: "owner"
    ]
    static func read() -> String? {
        var query = key
        query[kSecReturnData as String] = true
        var item: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &item) == errSecSuccess,
              let data = item as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
    static func save(_ value: String?) throws {
        let deletion = SecItemDelete(key as CFDictionary)
        guard deletion == errSecSuccess || deletion == errSecItemNotFound else {
            throw RequestError(0, "Unlock your phone to change accounts.")
        }
        guard let value else { return }
        var entry = key
        entry[kSecValueData as String] = Data(value.utf8)
        entry[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        guard SecItemAdd(entry as CFDictionary, nil) == errSecSuccess else {
            throw RequestError(0, "Couldn’t save this sign-in to Keychain.")
        }
    }
}

private extension Data {
    var urlSafe: String {
        base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}

@MainActor final class Account {
    private let origin = "https://cards-api.devonzuegel.com"
    private let network = URLSession(configuration: .ephemeral)
    private var token = Vault.read()
    private var csrf: String?
    var hasToken: Bool { token != nil }

    struct Session: Decodable { let csrf: String }
    struct Grant: Decodable { let token: String }
    struct OK: Decodable {}

    func signIn(_ browser: WebAuthenticationSession) async throws {
        let verifier = SymmetricKey(size: .bits256).withUnsafeBytes { Data($0).urlSafe }
        let challenge = Data(SHA256.hash(data: Data(verifier.utf8))).urlSafe
        let start = URL(string: origin + "/auth/login?ios_challenge=" + challenge)!
        let callback = try await browser.authenticate(using: start, callback: .customScheme("com.devonzuegel.sunshinecards"), additionalHeaderFields: [:])
        guard callback.host == "login",
              let code = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "code" })?.value
        else { throw RequestError(0, "Couldn’t verify this sign-in. Please try again.") }
        let grant: Grant = try await request("/auth/ios", body: ["code":code, "verifier":verifier])
        try Vault.save(grant.token)
        token = grant.token
    }

    func verify() async throws {
        let session: Session = try await request("/api/session")
        csrf = session.csrf
    }

    func clear() throws {
        try Vault.save(nil)
        token = nil
        csrf = nil
    }

    func request<T: Decodable>(_ path: String, query: [URLQueryItem] = [], body: (any Encodable)? = nil) async throws -> T {
        var request = URLRequest(url: URL(string: origin + path)!.appending(queryItems: query))
        request.httpShouldHandleCookies = false
        request.timeoutInterval = 30
        if let token { request.setValue("__Host-cards_session=" + token, forHTTPHeaderField: "Cookie") }
        if let body {
            request.httpMethod = "POST"
            request.httpBody = try JSONEncoder().encode(body)
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.setValue("https://devonzuegel.com", forHTTPHeaderField: "Origin")
            request.setValue(csrf, forHTTPHeaderField: "X-CSRF-Token")
        }
        let (data, response) = try await network.data(for: request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard status == 200 else {
            let message = (try? JSONDecoder().decode([String:String].self, from: data))?["error"]
            throw RequestError(status, message ?? "Couldn’t load your cards. Please try again.")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}
