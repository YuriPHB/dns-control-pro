"""Servidor DNS local: bloqueia dominios da lista e repassa o resto ao upstream."""
from __future__ import annotations

import logging
import ipaddress
import socket
import struct
import threading
import time
from concurrent.futures import ThreadPoolExecutor

log = logging.getLogger("dnscontrol.dns")

QTYPES = {
    1: "A", 2: "NS", 5: "CNAME", 6: "SOA", 12: "PTR", 15: "MX", 16: "TXT",
    28: "AAAA", 33: "SRV", 35: "NAPTR", 43: "DS", 46: "RRSIG", 48: "DNSKEY",
    52: "TLSA", 64: "SVCB", 65: "HTTPS", 255: "ANY",
}

IGNORED_SUFFIXES = (".arpa", "localhost", "_msdcs", "wpad")
SKIP_TYPES = {12, 33, 35, 43, 46, 48, 52}
UNKNOWN_CATEGORY = "Outros"


def parse_question(data: bytes):
    """Extrai (dominio, tipo) da primeira pergunta de um pacote DNS."""
    if len(data) < 12:
        return None
    try:
        qdcount = struct.unpack("!H", data[4:6])[0]
        if qdcount < 1:
            return None
        i = 12
        labels = []
        while True:
            if i >= len(data):
                return None
            length = data[i]
            if length == 0:
                i += 1
                break
            if length & 0xC0:
                i += 2
                break
            i += 1
            label = data[i:i + length]
            if len(label) < length:
                return None
            labels.append(label.decode("ascii", "replace"))
            i += length
        qtype = 0
        if i + 2 <= len(data):
            qtype = struct.unpack("!H", data[i:i + 2])[0]
        name = ".".join(labels).strip(".").lower()
        if not name:
            return None
        return name, QTYPES.get(qtype, str(qtype))
    except (struct.error, IndexError, UnicodeError):
        return None


def question_end(data: bytes) -> int:
    """Posicao logo apos a secao de pergunta (QTYPE + QCLASS incluidos)."""
    i = 12
    while i < len(data):
        length = data[i]
        if length == 0:
            i += 1
            break
        if length & 0xC0:
            i += 2
            break
        i += 1 + length
    return min(i + 4, len(data))


class DNSServer:
    def __init__(
        self,
        store,
        host: str = "0.0.0.0",
        port: int = 53,
        upstreams=("1.1.1.1", "8.8.8.8"),
        dedupe_seconds: int = 45,
        timeout: float = 3.0,
        turbo_ttl: int = 60,
        allowed_networks=("127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "100.64.0.0/10"),
    ):
        self.store = store
        self.allowed_networks = tuple(ipaddress.ip_network(net, strict=False) for net in allowed_networks)
        self.host = host
        self.port = port
        self.upstreams = tuple(upstreams)
        self.dedupe_seconds = max(0, int(dedupe_seconds))
        self.timeout = timeout
        self._base_turbo = max(0, int(turbo_ttl))
        self.turbo_ttl = self._base_turbo

        self._sock = None
        self._tcp_sock = None
        self._thread = None
        self._running = False
        self._seen: dict[tuple, float] = {}
        self._seen_lock = threading.Lock()
        self._rules: dict[str, tuple[bool, str]] = {}
        self._schedules: dict = {}
        self._rules_at = 0.0
        self._rules_lock = threading.Lock()
        self._cache: dict[tuple, tuple[float, bytes]] = {}
        self._cache_lock = threading.Lock()
        self._workers = ThreadPoolExecutor(max_workers=16, thread_name_prefix='dns-req')
        self._slots = threading.BoundedSemaphore(64)

    # ------------------------------------------------------------------ ciclo

    def start(self) -> None:
        self.refresh_rules(force=True)
        sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind((self.host, self.port))
        sock.settimeout(0.5)
        self._sock = sock
        self._running = True
        self._thread = threading.Thread(target=self._loop, name="dns-udp", daemon=True)
        self._thread.start()

        tcp = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        tcp.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            tcp.bind((self.host, self.port))
            tcp.listen(32)
            tcp.settimeout(0.5)
            self._tcp_sock = tcp
            threading.Thread(target=self._tcp_loop, name="dns-tcp", daemon=True).start()
        except OSError as exc:
            log.warning("DNS/TCP indisponivel na porta %s: %s", self.port, exc)
            tcp.close()

        log.info("DNS ouvindo em %s:%s (UDP+TCP)", self.host, self.port)

    def stop(self) -> None:
        self._running = False
        for sock in (self._sock, self._tcp_sock):
            if sock is not None:
                try:
                    sock.close()
                except OSError:
                    pass
        if self._thread is not None:
            self._thread.join(timeout=2)
        self._workers.shutdown(wait=True)

    # ------------------------------------------------------------------ regras

    def refresh_rules(self, force: bool = False) -> None:
        now = time.time()
        if not force and now - self._rules_at < 5:
            return
        with self._rules_lock:
            if not force and time.time() - self._rules_at < 5:
                return
            try:
                self._rules = self.store.blocklist()
                self._schedules = self.store.schedule_rules()
                self._rules_at = time.time()
            except Exception:
                log.exception("falha ao carregar a lista de dominios")

    def _lookup(self, domain: str) -> tuple[bool, str]:
        """Retorna (bloqueado, categoria) considerando subdominios."""
        labels = domain.split(".")
        for i in range(len(labels)):
            hit = self._rules.get(".".join(labels[i:]))
            if hit:
                from policy import domain_is_blocked
                blocked, category = hit
                return domain_is_blocked(".".join(labels[i:]), blocked, self._schedules), category
        return False, UNKNOWN_CATEGORY

    def set_turbo(self, enabled: bool) -> None:
        """Liga/desliga o cache de respostas (ajuste do painel)."""
        self.turbo_ttl = self._base_turbo if enabled else 0
        if not enabled:
            with self._cache_lock:
                self._cache.clear()

    # ------------------------------------------------------------------ interno

    def _submit(self, func, *args) -> bool:
        """Limita concorrencia e fila para evitar exaustao de threads/memoria."""
        if not self._slots.acquire(blocking=False):
            return False
        def job():
            try:
                func(*args)
            finally:
                self._slots.release()
        try:
            self._workers.submit(job)
            return True
        except RuntimeError:
            self._slots.release()
            return False


    def _loop(self) -> None:
        assert self._sock is not None
        while self._running:
            try:
                data, addr = self._sock.recvfrom(4096)
            except socket.timeout:
                continue
            except OSError:
                break
            self._submit(self._handle, data, addr)

    def _tcp_loop(self) -> None:
        assert self._tcp_sock is not None
        while self._running:
            try:
                conn, addr = self._tcp_sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            if not self._submit(self._handle_tcp, conn, addr[0]):
                conn.close()

    @staticmethod
    def _recv_exact(conn: socket.socket, size: int):
        buf = b""
        while len(buf) < size:
            chunk = conn.recv(size - len(buf))
            if not chunk:
                return None
            buf += chunk
        return buf

    def _handle_tcp(self, conn: socket.socket, client_ip: str) -> None:
        conn.settimeout(5.0)
        try:
            while self._running:
                head = self._recv_exact(conn, 2)
                if not head:
                    return
                length = struct.unpack("!H", head)[0]
                if not length:
                    return
                data = self._recv_exact(conn, length)
                if not data:
                    return
                reply = self._resolve(data, client_ip)
                if reply is None:
                    return
                conn.sendall(struct.pack("!H", len(reply)) + reply)
        except OSError:
            pass
        finally:
            try:
                conn.close()
            except OSError:
                pass

    def _handle(self, data: bytes, addr) -> None:
        reply = self._resolve(data, addr[0])
        if reply and self._sock is not None:
            try:
                self._sock.sendto(reply, addr)
            except OSError:
                pass

    def _allowed(self, client_ip: str):
        try:
            address = ipaddress.ip_address(client_ip)
            return any(address in net for net in self.allowed_networks)
        except ValueError:
            return False

    def _resolve(self, data: bytes, client_ip: str):
        """Decide entre bloquear, responder do cache ou repassar ao upstream."""
        if not self._allowed(client_ip):
            return self._error_reply(data, 5)

        is_query = len(data) >= 4 and not (data[2] & 0x80)
        parsed = parse_question(data) if is_query else None
        if parsed:
            domain, qtype = parsed
            if not domain.endswith(IGNORED_SUFFIXES) and qtype not in {str(t) for t in SKIP_TYPES}:
                blocked, category = self._lookup(domain)
                self._record(client_ip, domain, qtype, blocked, category)
                if blocked:
                    return self._blocked_reply(data)

        if self.turbo_ttl > 0 and parsed:
            key = (parsed[0], parsed[1])
            with self._cache_lock:
                entry = self._cache.get(key)
            if entry and entry[0] > time.time():
                cached = entry[1]
                return data[:2] + cached[2:]
            reply = self._forward(data)
            if reply:
                with self._cache_lock:
                    if len(self._cache) > 5000:
                        self._cache.clear()
                    self._cache[key] = (time.time() + self.turbo_ttl, reply)
            return reply

        return self._forward(data)

    def _record(self, client_ip: str, domain: str, qtype: str, blocked: bool, category: str) -> None:
        key = (client_ip, domain, qtype)
        now = time.time()
        with self._seen_lock:
            last = self._seen.get(key, 0.0)
            if now - last < self.dedupe_seconds:
                return
            self._seen[key] = now
            if len(self._seen) > 8000:
                cutoff = now - max(self.dedupe_seconds, 120)
                for k, ts in list(self._seen.items()):
                    if ts < cutoff:
                        del self._seen[k]
        try:
            self.store.add_query(client_ip, domain, qtype, blocked, category, now)
        except Exception:
            log.exception("falha ao gravar consulta %s", domain)

    @staticmethod
    def _error_reply(data: bytes, code: int):
        end = question_end(data)
        if end <= 12 or len(data) < 12:
            return None
        flags = 0x8000 | (struct.unpack("!H", data[2:4])[0] & 0x0100) | 0x0080 | (code & 0xF)
        ident = struct.unpack("!H", data[0:2])[0]
        return struct.pack("!HHHHHH", ident, flags, 1, 0, 0, 0) + data[12:end]

    @staticmethod
    def _blocked_reply(data: bytes):
        """Resposta NXDOMAIN: o dominio 'nao existe' para quem consultou."""
        end = question_end(data)
        if end <= 12:
            return None
        flags = 0x8000 | (struct.unpack("!H", data[2:4])[0] & 0x0100) | 0x0080 | 3
        ident = struct.unpack("!H", data[0:2])[0]
        return struct.pack("!HHHHHH", ident, flags, 1, 0, 0, 0) + data[12:end]

    def _forward(self, data: bytes):
        upstream_sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        upstream_sock.settimeout(self.timeout)
        try:
            for upstream in self.upstreams:
                try:
                    upstream_sock.sendto(data, (upstream, 53))
                    response, _ = upstream_sock.recvfrom(4096)
                    return response
                except (socket.timeout, OSError):
                    continue
        finally:
            upstream_sock.close()
        return None
