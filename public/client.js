const logEl = document.getElementById("log");
const targetEl = document.getElementById("target");
const startBtn = document.getElementById("start");
const stopBtn = document.getElementById("stop");
const sendBtn = document.getElementById("send");
const textInput = document.getElementById("text");
const audioEl = document.getElementById("remote");

let pc, dc, micStream;
let connected = false;
let currentDialog = null;

function log(...args) {
  const msg = args
    .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
    .join(" ");
  logEl.textContent += `\n${msg}`;
  logEl.scrollTop = logEl.scrollHeight;
}

async function fetchDialog() {
  const res = await fetch("/dialog.hotel-checkin.json");
  return res.json();
}

function buildInstructions(dialog) {
  // モデルへの指示（台本を内包）
  return (
    `You are an English tutor role-playing a hotel front-desk clerk.\n\n` +
    `Follow the dialog JSON strictly unless the learner asks for help or is off-track.\n` +
    `Keep each turn under 6 seconds; speak clearly at A2–B1 level.\n` +
    `After the learner speaks, decide whether to move to the next step based on the 'criteria' for that step.\n` +
    `If the learner is off by a little, give a brief hint (≤ 1 sentence) and try again.\n` +
    `When a step is completed, advance to the next step. When the last step is completed, end politely.\n\n` +
    `DIALOG_JSON = ${JSON.stringify(dialog)}\n` +
    `You must start at step index 0 (tutor speaks first). In your text output, include a compact line like: NEXT:{stepIndex}:{stepId}.`
  );
}

async function start() {
  if (connected) return;
  startBtn.disabled = true;
  log("Starting session...");

  // 1) 台本ロード
  currentDialog = await fetchDialog();
  targetEl.textContent = `${currentDialog.title} — step[0]: ${currentDialog.steps[0].id}`;

  // 2) 短期トークンをサーバから取得
  const tokenRes = await fetch("/session");
  const tokenJson = await tokenRes.json();
  const EPHEMERAL = tokenJson?.client_secret?.value;
  if (!EPHEMERAL) {
    log("Failed to get ephemeral token:", tokenJson);
    startBtn.disabled = false;
    return;
  }

  // 3) RTCPeerConnection 準備
  pc = new RTCPeerConnection();

  // Remote audio
  const remoteStream = new MediaStream();
  audioEl.srcObject = remoteStream;
  pc.ontrack = (e) => {
    remoteStream.addTrack(e.track);
  };

  // DataChannel（イベント送受信用）
  dc = pc.createDataChannel("oai-events");
  dc.onopen = () => {
    connected = true;
    stopBtn.disabled = false;
    sendBtn.disabled = false;
    log("DataChannel open");

    // 5) モデルへセッション更新（台本とロール指示）
    const instructions = buildInstructions(currentDialog);
    dc.send(
      JSON.stringify({
        type: "session.update",
        session: {
          instructions,
          modalities: ["audio", "text"],
          input_audio_format: { type: "wav" },
          output_audio_format: { type: "wav" },
        },
      })
    );

    // 6) 最初の発話を促す（音声＋テキスト）
    dc.send(
      JSON.stringify({
        type: "response.create",
        response: {
          modalities: ["audio", "text"],
          instructions: `Start the scene now. Greet the guest and ask if they have a reservation.`,
        },
      })
    );
  };

  dc.onmessage = (e) => {
    try {
      const msg = JSON.parse(e.data);
      if (msg?.type?.startsWith("response.")) {
        // 返答イベント（要約ログ）
        if (msg.type === "response.output_text.delta") {
          // テキスト断片
          // ここでは省略（必要なら UI にストリーム表示）
        } else if (msg.type === "response.completed") {
          log("response.completed");
        }
      } else if (msg?.type === "input_audio_buffer.speech_started") {
        log("speech_started");
      } else if (msg?.type === "input_audio_buffer.speech_stopped") {
        log("speech_stopped");
      } else if (typeof msg === "object") {
        // 任意のイベントを雑にログ
        log("event:", msg.type || Object.keys(msg));
      } else {
        log("message:", e.data);
      }

      // モデルのテキスト出力に NEXT:{index}:{id} が含まれていれば、UIに反映
      if (typeof msg === "object" && msg?.response?.output_text) {
        const out = msg.response.output_text.join(" ");
        const m = out.match(/NEXT:(\d+):([A-Za-z0-9_-]+)/);
        if (m) {
          const idx = Number(m[1]);
          const id = m[2];
          const step = currentDialog.steps[idx];
          if (step)
            targetEl.textContent = `${currentDialog.title} — step[${idx}]: ${id}`;
        }
      }
    } catch (_) {
      // たまにバイナリやプレーン文字列が届く
      log("raw:", e.data?.toString?.().slice(0, 160));
    }
  };

  // 4) マイクを送信（sendrecv）
  micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  micStream.getTracks().forEach((t) => pc.addTrack(t, micStream));
  pc.addTransceiver("audio", { direction: "sendrecv" });

  // 5) SDP オファーを作って OpenAI に送る
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const baseUrl = `https://api.openai.com/v1/realtime?model=${encodeURIComponent(
    "gpt-4o-realtime-preview-2024-12-17"
  )}`;
  const sdpResponse = await fetch(baseUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${EPHEMERAL}`,
      "Content-Type": "application/sdp",
    },
    body: offer.sdp,
  });
  const answerSDP = await sdpResponse.text();
  await pc.setRemoteDescription({ type: "answer", sdp: answerSDP });

  log("Connected. Speak when ready ✨");
}

async function stop() {
  startBtn.disabled = false;
  stopBtn.disabled = true;
  sendBtn.disabled = true;
  connected = false;
  try {
    dc && dc.close();
  } catch {}
  try {
    pc && pc.close();
  } catch {}
  if (micStream) micStream.getTracks().forEach((t) => t.stop());
  log("Stopped.");
}

function sendText() {
  if (!dc || dc.readyState !== "open") return;
  const text = textInput.value.trim();
  if (!text) return;

  // テキストでユーザー発話を送る → 返答生成を促す
  dc.send(
    JSON.stringify({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text }],
      },
    })
  );
  dc.send(
    JSON.stringify({
      type: "response.create",
      response: { modalities: ["audio", "text"] },
    })
  );

  textInput.value = "";
}

startBtn.addEventListener("click", start);
stopBtn.addEventListener("click", stop);
sendBtn.addEventListener("click", sendText);
textInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendText();
});
