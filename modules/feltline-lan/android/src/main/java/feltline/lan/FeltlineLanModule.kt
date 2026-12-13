package feltline.lan

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.security.SecureRandom

class FeltlineLanModule : Module() {
  private var room: Lan? = null
  private val random = SecureRandom()

  override fun definition() = ModuleDefinition {
    Name("FeltlineLan")
    Events("packet")

    Function("entropy") {
      ByteArray(24).also { random.nextBytes(it) }.map { it.toInt() and 255 }
    }

    AsyncFunction("start") { target: String, session: String ->
      room?.close()
      val network = Lan { peer, kind, data ->
        sendEvent("packet", mapOf("session" to session, "peer" to peer, "kind" to kind, "data" to data))
      }
      room = network
      if (target.isEmpty()) Lan.address().also { network.listen(it) }
      else target.also { network.dial(it) }
    }
    AsyncFunction("send") { peer: String, data: String -> room?.write(peer, data); Unit }
    AsyncFunction("drop") { peer: String -> room?.drop(peer); Unit }
    AsyncFunction("stop") { room?.close(); room = null }
    OnDestroy { room?.close() }
  }
}
