FROM php:8.2-apache

# Send every request to index.php; only gateway/public is served.
COPY apache.conf /etc/apache2/sites-available/000-default.conf
COPY src/ /var/www/gateway/src/
COPY public/ /var/www/gateway/public/

EXPOSE 80

# The JSON 404 proves Apache and PHP work, whether or not Flask is running.
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=5 \
  CMD curl --silent http://127.0.0.1/ | grep -q '"Not found"'
