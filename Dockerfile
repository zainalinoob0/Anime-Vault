# Serves the static web version in web/. The desktop app (PyQt) cannot run on a server.
FROM caddy:2-alpine
COPY web /srv
CMD ["sh", "-c", "caddy file-server --root /srv --listen :${PORT:-8080}"]
