# Small image: PHP CLI on Alpine, using PHP's built-in web server (no Apache/Nginx).
# Good for running the project locally or as a demo, not meant for production traffic.
FROM php:8.3-cli-alpine

# Only two extensions are missing from the base image:
#   pdo_mysql -> database access
#   zip       -> ZipArchive, used to export a work
# Build tools are removed afterwards; only the libzip runtime library stays.
RUN apk add --no-cache libzip \
 && apk add --no-cache --virtual .build-deps $PHPIZE_DEPS libzip-dev \
 && docker-php-ext-install pdo_mysql zip \
 && apk del .build-deps

COPY docker/php.ini $PHP_INI_DIR/conf.d/app.ini

WORKDIR /app
COPY . .

# The app writes only to uploads/ and logs/
RUN mkdir -p uploads logs \
 && chown -R www-data:www-data uploads logs

USER www-data

# Lets the built-in server handle several requests in parallel (the editor loads many images)
ENV PHP_CLI_SERVER_WORKERS=4

EXPOSE 8080
CMD ["php", "-S", "0.0.0.0:8080", "-t", "/app", "/app/docker/router.php"]
