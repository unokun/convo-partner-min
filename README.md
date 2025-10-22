# Convo Partner (Minimal)

A minimal conversational partner application for language learning using OpenAI's Realtime API. Practice real-world scenarios through voice conversations with an AI tutor.

## Features

- **Real-time voice conversation** using WebRTC and OpenAI's Realtime API
- **Structured dialog scenarios** with step-by-step progression tracking
- **Dual input modes**: Speak naturally or type text responses
- **Interactive feedback**: AI tutor provides hints when learners go off-track
- **Hotel check-in scenario** included as a sample dialog

## Prerequisites

- Node.js (v18 or higher recommended)
- OpenAI API key with access to the Realtime API
- Modern web browser with WebRTC support (Chrome, Firefox, Safari, Edge)

## Setup

1. **Clone the repository and install dependencies:**

```bash
npm install
```

2. **Configure environment variables:**

Create a `.env` file in the project root:

```bash
cp .env.sample .env
```

Edit `.env` and add your OpenAI API key:

```
OPENAI_API_KEY=sk-your-actual-api-key-here
REALTIME_MODEL=gpt-4o-realtime-preview-2024-12-17
REALTIME_VOICE=verse
PORT=8787
```

3. **Start the development server:**

```bash
npm run dev
```

4. **Open your browser:**

Navigate to `http://localhost:8787`

## Usage

1. Click the **Start** button
2. Allow microphone access when prompted
3. Wait for the connection to establish
4. The AI tutor will greet you as a hotel front-desk clerk
5. Respond naturally by speaking or typing
6. Follow the conversation through each step
7. Click **Stop** when finished

## How It Works

### Architecture

- **Server** (`server.js`): Express server that serves the frontend and provides a secure `/session` endpoint to obtain ephemeral tokens from OpenAI
- **Client** (`public/client.js`): WebRTC-based browser application that connects to OpenAI's Realtime API
- **Dialog System** (`public/dialog.*.json`): JSON files defining conversation scenarios with steps, criteria, and hints

### Dialog Progression

Each dialog scenario consists of structured steps:
- **Speaker**: Who speaks (tutor or learner)
- **Line**: The scripted dialog line
- **Criteria**: Keywords that indicate successful completion
- **Hint**: Fallback guidance if the learner is off-track

The AI tutor evaluates each learner response and decides whether to advance to the next step or provide hints.

## Creating New Scenarios

Add new dialog files in `public/` following this schema:

```json
{
  "schema": "convo-partner.dialog.v1",
  "title": "Your Scenario Title",
  "language": "en",
  "roles": {
    "tutor": "Role Name",
    "learner": "Learner Role"
  },
  "steps": [
    {
      "id": "step_identifier",
      "speaker": "tutor",
      "line": "What the tutor says",
      "criteria": ["keyword1", "keyword2"],
      "hint": "Hint for the learner"
    }
  ]
}
```

Update `client.js` to load your new dialog file in the `fetchDialog()` function.

## Configuration

### Environment Variables

- `OPENAI_API_KEY` (required): Your OpenAI API key
- `REALTIME_MODEL` (optional): Model to use (default: `gpt-4o-realtime-preview-2024-12-17`)
- `REALTIME_VOICE` (optional): Voice preset (default: `verse`)
- `PORT` (optional): Server port (default: `8787`)

### Voice Options

Available voices: `alloy`, `echo`, `shimmer`, `verse`, `nova`, `ash`, `ballad`, `coral`, `sage`

## Troubleshooting

**"Failed to get ephemeral token"**
- Verify your `OPENAI_API_KEY` is correct in `.env`
- Ensure your OpenAI account has access to the Realtime API

**No audio output**
- Check that browser audio is not muted
- Verify the `<audio>` element has autoplay permission

**Connection issues**
- Check browser console for WebRTC errors
- Ensure firewall/network allows WebRTC connections
- Try a different browser

## License

See [LICENSE](LICENSE) file for details.

## Technical Details

This application uses:
- **WebRTC RTCPeerConnection** for real-time audio streaming
- **RTCDataChannel** for bidirectional event messaging with OpenAI
- **OpenAI Realtime API** for conversational AI with low-latency voice interaction
- **Express.js** for the backend server
- **Vanilla JavaScript** for the frontend (no framework dependencies)

The client establishes a direct WebRTC connection to OpenAI's servers after obtaining an ephemeral session token from the backend, ensuring your API key remains secure.
