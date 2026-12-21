#!/bin/sh
# Serves the collaboration and storage services on the app's own address, so
# that whatever guards that address guards them too:
#
#   COLLAB_UPSTREAM=collab:80               /socket.io/
#   STORAGE_UPSTREAM=storage-backend:8082   /api/v2/{scenes,rooms,files}/
#
# Without these the app calls the services at their own addresses, as before.
set -e

dir=/etc/nginx/same-origin-services
mkdir -p "$dir"
rm -f "$dir"/*.conf

# The upstreams are variables, so that nginx looks their names up again: a
# service may be recreated with another address, or start after the app.
resolver=$(awk '$1 == "nameserver" { print ($2 ~ /:/ ? "[" $2 "]" : $2) }' /etc/resolv.conf | tr '\n' ' ')

if [ -n "$COLLAB_UPSTREAM" ]; then
  cat > "$dir/collab.conf" <<EOF
location /socket.io/ {
    resolver $resolver valid=10s;
    set \$collab_upstream $COLLAB_UPSTREAM;
    proxy_pass http://\$collab_upstream;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header Upgrade \$http_upgrade;
    proxy_set_header Connection "upgrade";
}
EOF
fi

if [ -n "$STORAGE_UPSTREAM" ]; then
  cat > "$dir/storage.conf" <<EOF
location ~ ^/api/v2/(scenes|rooms|files)(/|\$) {
    resolver $resolver valid=10s;
    set \$storage_upstream $STORAGE_UPSTREAM;
    proxy_pass http://\$storage_upstream;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    client_max_body_size ${STORAGE_BODY_LIMIT:-50m};
}

# anything else the storage service answers, such as its health check
location /api/ {
    return 404;
}
EOF
fi
