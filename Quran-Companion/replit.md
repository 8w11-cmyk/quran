# Khatmah (ختمة) - Quran Reading & Listening App

## Overview

Khatmah is a mobile-first Quran application built with Expo/React Native that provides Quran reading, prayer times, and audio recitation features. The app name "ختمة" means "completion" in Arabic, referring to completing a full reading of the Quran. It features an Arabic-first UI with RTL layout, surah browsing and reading, bookmarking, progress tracking, prayer time calculations based on user location, and audio playback from multiple famous Quran reciters.

The project uses a dual architecture: an Expo React Native frontend for the mobile/web UI and an Express.js backend server. Data persistence on the client side uses AsyncStorage, while the server side has a PostgreSQL database configured via Drizzle ORM (though currently using in-memory storage).

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend (Expo/React Native)

- **Framework**: Expo SDK 54 with React Native 0.81, using the new architecture
- **Routing**: expo-router v6 with file-based routing and typed routes enabled
  - Tab-based navigation with 4 tabs: Home (الرئيسية), Quran (القرآن), Prayer (الصلاة), Reciters (الاستماع)
  - Dynamic route for individual surah reading: `app/surah/[id].tsx`
  - Supports both native tab layout (using expo-router unstable-native-tabs with SF Symbols) and classic tab layout
- **State Management**: React Context for global state (QuranContext for reading progress/bookmarks, AudioContext for audio playback), React Query (TanStack Query) for server state
- **Fonts**: Cairo (UI text) and Amiri (Arabic Quran text) loaded via expo-font and @expo-google-fonts
- **Styling**: Plain StyleSheet (no styling library), with a centralized color constants file. Light theme focused with Islamic green/gold color palette
- **Local Storage**: AsyncStorage for persisting reading progress, bookmarks, completed surahs, and prayer time cache
- **Audio**: expo-av for Quran recitation playback from mp3quran.net CDN servers
- **Location**: expo-location for getting user coordinates to fetch prayer times
- **Animations**: react-native-reanimated for animations, expo-haptics for haptic feedback

### Backend (Express.js)

- **Server**: Express v5 running on the same deployment, serves both API and static assets
- **Database Schema**: PostgreSQL via Drizzle ORM with a users table (id, username, password). Schema defined in `shared/schema.ts`
- **Current Storage**: In-memory storage (`MemStorage` class in `server/storage.ts`) — the database schema exists but isn't actively connected to routes yet
- **API Pattern**: Routes registered in `server/routes.ts`, prefixed with `/api`. Currently minimal — the app primarily uses external APIs directly from the client
- **CORS**: Configured to allow Replit dev/deployment domains and localhost origins
- **Build**: Server bundled with esbuild for production; tsx for development

### Shared Layer

- `shared/schema.ts`: Drizzle ORM schema definitions and Zod validation schemas, shared between frontend and backend
- Path aliases: `@/*` maps to project root, `@shared/*` maps to `./shared/*`

### Key Data Sources (Client-Side)

- **Quran Text**: Fetched from `api.alquran.cloud` API (Arabic text of surahs/ayahs)
- **Prayer Times**: Fetched from `api.aladhan.com` API using device GPS coordinates
- **Surah Metadata**: Static data in `constants/quran-data.ts` (all 114 surahs with Arabic/English names, verse counts, revelation type)
- **Reciters**: 15 reciters configured in `constants/reciters.ts` with mp3quran.net CDN server URLs

### Build & Deployment

- Development: Expo dev server + Express server running concurrently on Replit
- Production: Static web build via custom `scripts/build.js`, Express serves the built assets
- Database migrations managed by drizzle-kit (`db:push` command)

## External Dependencies

### APIs
- **Al Quran Cloud API** (`api.alquran.cloud`): Fetches Quran ayah text in Arabic
- **Aladhan API** (`api.aladhan.com`): Prayer times calculation based on GPS coordinates, also provides Hijri calendar dates
- **mp3quran.net**: CDN servers hosting Quran audio recitations from 15 different reciters (Mishary Alafasy, Abdul Rahman Al-Sudais, etc.)

### Database
- **PostgreSQL**: Configured via `DATABASE_URL` environment variable, managed with Drizzle ORM. Schema includes a users table. Drizzle-kit handles migrations (output to `./migrations` directory)

### Key NPM Dependencies
- `expo` ~54.0.27 — Core framework
- `expo-router` ~6.0.17 — File-based routing
- `express` ^5.0.1 — Backend server
- `drizzle-orm` ^0.39.3 + `pg` ^8.16.3 — Database ORM and PostgreSQL driver
- `@tanstack/react-query` ^5.83.0 — Server state management
- `@react-native-async-storage/async-storage` 2.2.0 — Local persistence
- `expo-av` ^16.0.8 — Audio playback
- `expo-location` ~19.0.8 — GPS for prayer times
- `react-native-reanimated` ~4.1.1 — Animations
- `expo-haptics` ~15.0.8 — Haptic feedback
- `patch-package` — Applied via postinstall for any needed patches