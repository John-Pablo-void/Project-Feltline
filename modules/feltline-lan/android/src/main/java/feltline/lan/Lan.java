package feltline.lan;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

// One bounded, ordered stream per phone. Never run blocking I/O on the UI or JS thread.
public final class Lan implements Closeable {
  public interface Events { void emit(String peer, String kind, String data); }
  private final Events events;
  private final Map<String, Link> links = new ConcurrentHashMap<>();
  private final AtomicBoolean stopped = new AtomicBoolean();
  private volatile ServerSocket listener;
  private static final int PORT = 42839;
  public Lan(Events events) { this.events = events; }

  public static String address() throws IOException {
    for (NetworkInterface nic : Collections.list(NetworkInterface.getNetworkInterfaces())) {
      String name = nic.getName();
      if (!(name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan") ||
          name.startsWith("wifi") || name.startsWith("eth") || name.startsWith("softap"))) continue;
      for (InetAddress ip : Collections.list(nic.getInetAddresses())) {
        if (ip instanceof Inet4Address && ip.isSiteLocalAddress()) return ip.getHostAddress();
      }
    }
    throw new IOException("Connect to a private Wi-Fi network or hotspot first.");
  }

  public void listen(String ip) throws IOException {
    ServerSocket server = new ServerSocket();
    listener = server;
    try {
      server.setReuseAddress(true);
      server.bind(new InetSocketAddress(ip, PORT), 12);
      if (stopped.get()) throw new IOException("Room closed");
    } catch (IOException e) {
      server.close();
      throw e;
    }
    new Thread(() -> {
      try {
        while (!stopped.get()) {
          Socket client = server.accept();
          if (links.size() >= 20 || stopped.get()) client.close();
          else new Link(client).start();
        }
      } catch (IOException e) {
        if (!stopped.get()) events.emit("", "failed", "");
      }
    }, "Feltline-room").start();
  }

  public void dial(String ip) throws IOException {
    Socket socket = new Socket();
    try {
      socket.connect(new InetSocketAddress(ip, PORT), 6000);
      new Link(socket).start();
    } catch (IOException e) {
      socket.close();
      throw e;
    }
  }

  public void write(String peer, String data) {
    Link link = links.get(peer);
    if (link != null && !link.out.offer(data)) link.close();
  }

  public void drop(String peer) {
    Link link = links.get(peer);
    if (link != null) link.close();
  }

  @Override public void close() {
    stopped.set(true);
    try { if (listener != null) listener.close(); } catch (IOException ignored) {}
    for (Link link : links.values()) link.close();
  }

  private final class Link {
    final String id = UUID.randomUUID().toString();
    final Socket socket;
    final AtomicBoolean closed = new AtomicBoolean();
    final ArrayBlockingQueue<String> out = new ArrayBlockingQueue<>(32);
    final Thread writer = new Thread(this::send, "Feltline-out");

    Link(Socket socket) { this.socket = socket; }

    void start() {
      links.put(id, this);
      if (stopped.get()) { close(); return; }
      events.emit(id, "open", "");
      writer.start();
      new Thread(this::read, "Feltline-in").start();
    }

    void send() {
      try {
        OutputStream stream = socket.getOutputStream();
        while (!closed.get()) stream.write((out.take() + "\n").getBytes(StandardCharsets.US_ASCII));
      } catch (InterruptedException | IOException ignored) {
      } finally { close(); }
    }

    void read() {
      try {
        socket.setTcpNoDelay(true);
        socket.setSoTimeout(24000);
        InputStream input = socket.getInputStream();
        byte[] chunk = new byte[8192];
        StringBuilder line = new StringBuilder();
        int n;
        while ((n = input.read(chunk)) != -1) {
          for (int i = 0; i < n; i++) {
            if (chunk[i] == 10) {
              events.emit(id, "message", line.toString());
              line.setLength(0);
            } else if (line.length() >= 65536 || chunk[i] < 32 || chunk[i] > 126) return;
            else line.append((char)chunk[i]);
          }
        }
      } catch (IOException ignored) {
      } finally { close(); }
    }

    void close() {
      if (!closed.compareAndSet(false, true)) return;
      links.remove(id);
      writer.interrupt();
      try { socket.close(); } catch (IOException ignored) {}
      if (!stopped.get()) events.emit(id, "close", "");
    }
  }
}
