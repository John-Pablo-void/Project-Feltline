import feltline.lan.Lan;
import java.io.*;
import java.util.*;

// A JVM process hosts independent instances of the actual Android socket engine.
// Stdin/stdout replace only the thin Expo event bridge. TCP still carries every frame.
public final class LanBridge {
  public static void main(String[] args) throws Exception {
    Map<String, Lan> phones = new HashMap<>();
    BufferedReader commands = new BufferedReader(new InputStreamReader(System.in));
    try {
      String line;
      while ((line = commands.readLine()) != null) {
        String[] parts = line.split(" ", 4);
        String id = parts[0];
        Lan lan = phones.computeIfAbsent(id, key -> new Lan((peer, kind, data) ->
          System.out.println(key + " " + kind + " " + peer + " " + data)));
        switch (parts[1]) {
          case "host": lan.listen("127.0.0.1"); break;
          case "dial": lan.dial("127.0.0.1"); break;
          case "write": lan.write(parts[2], parts[3]); continue;
          case "drop": lan.drop(parts[2]); continue;
          case "stop": lan.close(); phones.remove(id); continue;
          default: throw new IllegalArgumentException(line);
        }
        System.out.println(id + " ready");
      }
    } finally { for (Lan lan : phones.values()) lan.close(); }
  }
}
