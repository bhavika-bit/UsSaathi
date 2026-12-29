FROM node:20-alpine
WORKDIR /app
COPY . .
ENV NODE_ENV=production PORT=7860 DATA_DIR=/data
RUN mkdir -p /data && chown -R node /data /app
VOLUME ["/data"]
EXPOSE 7860
USER node
CMD ["node", "server.js"]
