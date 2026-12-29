"""Verify local service detection before switching data.
在切换资料前核对本机服务的探测结果。
"""

from http.server import BaseHTTPRequestHandler, HTTPServer
import os
import socket
from threading import Thread
import unittest
from unittest.mock import patch

from routing.runtime_control import RuntimeControlError, _service_probe


class Status(BaseHTTPRequestHandler):
    def do_GET(self):
        self.server.requests.append(self.path)
        self.send_response(self.server.status)
        if self.server.status == 302:
            self.send_header("Location", "/other")
        self.end_headers()
        self.wfile.write(b'{"ready": true}')

    def log_message(self, *args):
        pass


class ServiceDetection(unittest.TestCase):
    def test_unused_port_is_refused(self):
        # Reserve the local port without listening so no competing server can claim it.
        # 绑定空闲端口但不监听，避免其他服务在探测前抢占。
        with socket.socket() as reserved:
            reserved.bind(("127.0.0.1", 0))
            self.assertIsNone(_service_probe(*reserved.getsockname()))

    def test_proxy_and_redirects_never_change_the_endpoint(self):
        env = {"http_proxy": "http://127.0.0.1:1", "no_proxy": ""}
        with HTTPServer(("127.0.0.1", 0), Status) as server, patch.dict(os.environ, env):
            server.requests = []
            server.status = 200
            worker = Thread(target=server.serve_forever, args=(0.05,), daemon=True)
            worker.start()
            try:
                self.assertEqual(_service_probe("localhost", server.server_port), {"ready": True})
                server.status = 302
                with self.assertRaisesRegex(RuntimeControlError, "302"):
                    _service_probe(*server.server_address)
                self.assertEqual(server.requests, ["/api/runtime/state"] * 2)
            finally:
                server.shutdown()
                worker.join()

    def test_refusal_is_required_before_offline_activation(self):
        with patch("routing.runtime_control.HTTPConnection") as connection:
            for host in ("127.invalid", "127.0.0.1.example", "0.0.0.0"):
                with self.assertRaisesRegex(RuntimeControlError, "loopback"):
                    _service_probe(host, 8433)
            connection.assert_not_called()
            connection.return_value.connect.side_effect = TimeoutError("timed out")
            with self.assertRaisesRegex(RuntimeControlError, "timed out"):
                _service_probe("127.0.0.1", 8433)
            connection.return_value.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()
