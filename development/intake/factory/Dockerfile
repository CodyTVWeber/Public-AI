FROM node:lts-alpine
RUN apk add --no-cache git
WORKDIR /pack
COPY shared ./shared
COPY development/intake ./development/intake
ENV HOME=/tmp
USER node
ENTRYPOINT ["node", "/pack/development/intake/factory/factory_tick.mjs"]
