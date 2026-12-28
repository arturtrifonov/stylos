FROM node:24-alpine
WORKDIR /app
COPY server.mjs release.json ./
COPY dist ./dist
RUN chmod -R a+rX /app
USER node
ENTRYPOINT ["node", "server.mjs"]
CMD ["serve"]
