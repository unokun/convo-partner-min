# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a minimal conversational partner application for language learning, using OpenAI's Realtime API with WebRTC. The app role-plays a hotel check-in scenario where an AI tutor plays the hotel clerk and the learner practices as a guest.

## Architecture

**Server (server.js)**
- Express server serving static files and proxying OpenAI session token requests
- `/session` endpoint: Fetches ephemeral tokens from OpenAI Realtime API to avoid exposing API keys to the browser
- ESM modules with `dotenv` for configuration

**Client (public/client.js)**
- WebRTC-based connection to OpenAI Realtime API using RTCPeerConnection
- RTCDataChannel for bidirectional event messaging (session config, text I/O)
- Audio tracks for voice input/output (sendrecv)
- Loads dialog scenarios from JSON files and embeds them in model instructions
- Tracks conversation progress through structured dialog steps

**Dialog System (public/dialog.hotel-checkin.json)**
- JSON schema defines conversation flow with steps, criteria, and hints
- Each step has: speaker role, scripted line, completion criteria (keywords), and fallback hints
- Model receives the entire dialog JSON in system instructions and must parse `NEXT:{stepIndex}:{stepId}` markers in its responses to advance steps

## Development Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The server runs on port 8787 by default (configurable via PORT env var).

## Environment Configuration

Create `.env` file based on `.env.sample`:

```
OPENAI_API_KEY=sk-xxxx          # Required: OpenAI API key with Realtime API access
REALTIME_MODEL=gpt-realtime-mini # Optional: Model to use
REALTIME_VOICE=verse             # Optional: Voice preset
PORT=8787                        # Optional: Server port
```

## Key Integration Points

- **OpenAI Realtime API flow**: Client gets ephemeral token via `/session` → Creates WebRTC offer → POSTs SDP to `https://api.openai.com/v1/realtime?model=...` → Receives answer SDP → Establishes bidirectional audio + DataChannel
- **Dialog progression**: Model instructions include the full dialog JSON. Model must output `NEXT:{index}:{id}` in text responses to signal step completion. Client parses this from `response.output_text` to update UI.
- **Modalities**: Both audio and text are enabled. User can speak (mic track) or type text (via `conversation.item.create` events).

## Dialog JSON Schema

When adding new scenarios, follow the structure in `dialog.hotel-checkin.json`:
- `schema`: "convo-partner.dialog.v1"
- `steps`: Array of step objects with `id`, `speaker`, `line`, `criteria`, `hint`
- Keep criteria as simple keyword arrays for flexible matching
- Model interprets and enforces progression based on criteria
