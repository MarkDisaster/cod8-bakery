# PocketBase with the hooks, migrations and both built front-ends (admin, pre-order module).
# Data lives in /pb/pb_data, which must be a persistent volume.

FROM node:26.14.0-alpine3.24 AS build
WORKDIR /app
ENV CI=true
COPY package.json package-lock.json ./
COPY packages ./packages
RUN npm ci
COPY . .
RUN npm run build

FROM alpine:3.24
ARG PB_VERSION=0.40.6
ARG PB_SHA256=0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f
RUN apk add --no-cache ca-certificates tzdata unzip
ADD https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip /tmp/pb.zip
RUN echo "${PB_SHA256}  /tmp/pb.zip" | sha256sum -c - \
   && unzip /tmp/pb.zip pocketbase -d /pb \
   && rm /tmp/pb.zip
COPY pocketbase/pb_migrations /pb/pb_migrations
COPY pocketbase/pb_hooks /pb/pb_hooks
COPY --from=build /app/pocketbase/pb_public /pb/pb_public
COPY docker-entrypoint.sh /pb/docker-entrypoint.sh

EXPOSE 8080
ENTRYPOINT ["/pb/docker-entrypoint.sh"]
