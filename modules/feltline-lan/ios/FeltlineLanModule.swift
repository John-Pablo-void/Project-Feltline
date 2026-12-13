import Foundation
import ExpoModulesCore
import Network
import Darwin

private func localAddress() throws -> String {
  var head: UnsafeMutablePointer<ifaddrs>?
  guard getifaddrs(&head) == 0, let first = head else { throw URLError(.notConnectedToInternet) }
  defer { freeifaddrs(first) }
  var cursor: UnsafeMutablePointer<ifaddrs>? = first
  while let item = cursor {
    cursor = item.pointee.ifa_next
    guard let addr = item.pointee.ifa_addr, addr.pointee.sa_family == UInt8(AF_INET) else { continue }
    let name = String(cString: item.pointee.ifa_name)
    guard name.hasPrefix("en") || name.hasPrefix("bridge") else { continue }
    var buf = [CChar](repeating: 0, count: Int(NI_MAXHOST))
    if getnameinfo(addr, socklen_t(addr.pointee.sa_len), &buf, socklen_t(buf.count), nil, 0, NI_NUMERICHOST) == 0 {
      let ip = String(cString: buf)
      let parts = ip.split(separator: ".").compactMap { Int($0) }
      if parts.count == 4 && (parts[0] == 10 || (parts[0] == 192 && parts[1] == 168) ||
          (parts[0] == 172 && (16...31).contains(parts[1]))) { return ip }
    }
  }
  throw URLError(.notConnectedToInternet)
}

public final class FeltlineLanModule: Module {
  private let queue = DispatchQueue(label: "feltline.lan")
  private var listener: NWListener?
  private var session = ""
  private let port: NWEndpoint.Port = 42839
  private var links: [String: NWConnection] = [:]
  private var lines: [String: Data] = [:]

  public func definition() -> ModuleDefinition {
    Name("FeltlineLan")
    Events("packet")
    Function("entropy") {
      (0..<24).map { _ in Int.random(in: 0...255) }
    }
    AsyncFunction("start") { (target: String, session: String) throws -> String in
      self.stop()
      self.session = session
      let params = NWParameters.tcp
      params.allowLocalEndpointReuse = true
      params.prohibitedInterfaceTypes = [.cellular]
      if !target.isEmpty {
        self.attach(NWConnection(host: NWEndpoint.Host(target), port: self.port, using: params))
        return target
      }
      let ip = try localAddress()
      params.requiredLocalEndpoint = .hostPort(host: NWEndpoint.Host(ip), port: self.port)
      let server = try NWListener(using: params)
      self.listener = server
      server.newConnectionHandler = { [weak self] connection in
        guard let self, self.session == session else { connection.cancel(); return }
        self.attach(connection)
      }
      server.stateUpdateHandler = { [weak self] state in
        if case .failed = state, self?.session == session { self?.emit("", "failed") }
      }
      server.start(queue: self.queue)
      return ip
    }.runOnQueue(queue)
    AsyncFunction("send") { (peer: String, line: String) in
      self.links[peer]?.send(content: Data((line + "\n").utf8), completion: .contentProcessed { [weak self] err in
        if err != nil { self?.drop(peer) }
      })
    }.runOnQueue(queue)
    AsyncFunction("drop") { (peer: String) in self.drop(peer) }.runOnQueue(queue)
    AsyncFunction("stop") { self.stop() }.runOnQueue(queue)
    OnDestroy {
      self.queue.async { self.stop() }
    }
  }

  private func emit(_ peer: String, _ kind: String, _ data: String = "") {
    sendEvent("packet", ["session": session, "peer": peer, "kind": kind, "data": data])
  }

  private func attach(_ connection: NWConnection) {
    guard links.count < 20 else { connection.cancel(); return }
    let peer = UUID().uuidString
    links[peer] = connection
    connection.stateUpdateHandler = { [weak self] state in
      guard let self, self.links[peer] != nil else { return }
      switch state {
      case .ready:
        if self.lines[peer] == nil {
          self.lines[peer] = Data()
          self.emit(peer, "open")
          self.read(peer)
        }
      case .failed, .cancelled: self.drop(peer)
      default: break
      }
    }
    connection.start(queue: queue)
  }

  private func read(_ peer: String) {
    links[peer]?.receive(minimumIncompleteLength: 1, maximumLength: 8192) { [weak self] data, _, done, error in
      guard let self, var line = self.lines[peer] else { return }
      if let data {
        for byte in data {
          if byte == 10 {
            self.emit(peer, "message", String(decoding: line, as: UTF8.self))
            line.removeAll(keepingCapacity: true)
          } else if line.count < 65536 && (32...126).contains(byte) {
            line.append(byte)
          } else { self.drop(peer); return }
        }
        self.lines[peer] = line
      }
      if done || error != nil { self.drop(peer) } else { self.read(peer) }
    }
  }

  private func drop(_ peer: String) {
    guard let connection = links.removeValue(forKey: peer) else { return }
    connection.cancel()
    lines.removeValue(forKey: peer)
    emit(peer, "close")
  }

  private func stop() {
    session = ""
    listener?.cancel()
    listener = nil
    for connection in links.values { connection.cancel() }
    links.removeAll()
    lines.removeAll()
  }
}
