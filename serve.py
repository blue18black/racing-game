"""開発用の簡易サーバー。ファイルを直したら、ふつうの再読み込みですぐ反映される。

使い方: python serve.py [ポート番号(省略時は8000)]
"""
import os
import socket
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    # Windows の設定によっては .js の種類を間違えるので、ここで決めておく
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.glb': 'model/gltf-binary'}

    def end_headers(self):
        # 毎回「新しくなったか」を確認させる。変わっていなければ送り直さないので遅くならない
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass


def in_use(port):
    """別のサーバーが動いているか。Windows では二重に起動できてしまい、古いほうにつながることがある"""
    for host in ('127.0.0.1', '::1'):
        try:
            socket.create_connection((host, port), timeout=0.5).close()
            return True
        except OSError:
            pass
    return False


class Server(ThreadingHTTPServer):
    request_queue_size = 128                      # いくつものブラウザが同時に開いても、断らない


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    if in_use(port):
        sys.exit(f'ポート {port} は使用中です。先に動いているサーバーを Ctrl+C で止めてください。')
    server = Server(('', port), Handler)
    print(f'http://localhost:{port}/ を開いてください(終了は Ctrl+C)', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
