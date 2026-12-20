# The website with the app at /app, built for local testing in Docker.
# See "Running it in Docker" in README.md.
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile
# Public build-time values for the app. Left empty, the app uses the development login.
ARG EXPO_PUBLIC_SUPABASE_URL=""
ARG EXPO_PUBLIC_SUPABASE_ANON_KEY=""
ARG EXPO_PUBLIC_MATCH_ENABLED=""
ARG EXPO_PUBLIC_PREVIEW_FEATURES=""
ENV NEXT_TELEMETRY_DISABLED=1
# Builds the app for the web, copies it into the website at /app, then builds the website.
RUN pnpm turbo run build --filter=@surrender/web

FROM node:22-slim
RUN corepack enable
WORKDIR /repo
COPY --from=build /repo /repo
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
EXPOSE 3000
CMD ["pnpm", "--filter", "@surrender/web", "start"]
