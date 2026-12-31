# Local server. Browsers can't read the NHL's feeds directly, so this relays them.
import http.server, urllib.request, os
ROUTES={'/logos/':'https://assets.nhle.com/logos/nhl/svg/','/api/':'https://api-web.nhle.com/v1/','/sprites/':'https://wsr.nhle.com/sprites/'}
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        for prefix,base in ROUTES.items():
            if self.path.startswith(prefix):
                req=urllib.request.Request(base+self.path[len(prefix):],headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.nhl.com/'})
                try:
                    with urllib.request.urlopen(req,timeout=20) as r: body,code=r.read(),200
                except Exception as e: body,code=str(e).encode(),getattr(e,'code',502)
                self.send_response(code); self.send_header('Content-Type','image/svg+xml' if prefix=='/logos/' and code==200 else 'application/json'); self.end_headers(); self.wfile.write(body); return
        super().do_GET()
os.chdir(os.path.dirname(os.path.abspath(__file__)))
print('Open http://localhost:8000')
http.server.ThreadingHTTPServer(('127.0.0.1',8000),H).serve_forever()
