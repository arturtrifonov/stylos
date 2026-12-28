FROM caddy:2
COPY Caddyfile /etc/caddy/Caddyfile
COPY public/ /srv/
# Only the shared edge proxy needs to bind privileged ports.
RUN setcap -r /usr/bin/caddy && chmod -R a+rX /srv /etc/caddy/Caddyfile
USER 1000:1000
