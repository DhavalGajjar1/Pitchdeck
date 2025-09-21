# Pitch Deck Generator (n8n + Gemini + Node.js)

This project is a hackathon-ready starter that accepts voice or text input, uses Google Gemini (via a local proxy) to produce a structured pitch, and generates PPTX and optional PDF slides. The repository contains an n8n workflow, a Gemini proxy service, a deck generator, and a simple web UI.

## ZIP contents (already extracted in this package)
- `n8n-workflow.json` - import into n8n (Workflows → Import)
- `gemini-proxy/` - Node.js proxy that calls Google Generative API (Gemini). Configure GCP credentials and a bucket.
- `deckgen/` - Node.js service that creates PPTX (pptxgenjs) and PDF (pdfkit).
- `webui/` - Minimal browser UI (text + voice recording) to send ideas to the n8n webhook.

## Prerequisites
- Node.js (v18+)
- npm
- n8n (locally or via Docker)
- A Google Cloud project with the Generative AI / Gemini API enabled and a GCS bucket (for audio uploads)
- Service account JSON key (set `GOOGLE_APPLICATION_CREDENTIALS`)
- Set `GOOGLE_API_KEY` (Generative API key / AI Studio key)

## Quick setup (beginner-friendly)

### 1) Configure Google Cloud
1. Create a Google Cloud project.
2. Enable **Generative AI / Gemini** and **Cloud Storage** APIs.
3. Create a GCS bucket (for audio files).
4. Create a Service Account, assign `Storage Object Admin`, download the JSON key.
5. Create an API key for the Generative API (AI Studio) and copy it.

### 2) Configure environment for gemini-proxy
1. Copy `gemini-proxy/.env.example` to `gemini-proxy/.env` and fill values:
   ```text
   GOOGLE_API_KEY=YOUR_GENERATIVE_API_KEY
   GOOGLE_PROJECT_ID=your-gcp-project-id
   GCS_BUCKET=your-gcs-bucket-name
   GOOGLE_APPLICATION_CREDENTIALS=/full/path/to/sa-key.json
   PORT=3000
   ```
2. Ensure `GOOGLE_APPLICATION_CREDENTIALS` path points to the SA key JSON you downloaded.

### 3) Start gemini-proxy
```bash
cd gemini-proxy
npm install
npm start
```
Test text endpoint:
```bash
curl -X POST http://localhost:3000/processText -H "Content-Type: application/json" -d '{"idea":"EV scooter rental in Bangalore"}'
```

### 4) Start deck generator
```bash
cd ../deckgen
npm install
npm start
```
The deck generator exposes `http://localhost:4000/generate` and serves generated files under `/files` (e.g., http://localhost:4000/files/PitchDeck_....pptx).

Test by running:
```bash
curl -X POST http://localhost:4000/generate -H "Content-Type: application/json" -d @sample_input.json
```

### 5) Start n8n
- If you have n8n installed locally: `n8n start`
- Or run via Docker / n8n cloud. Open http://localhost:5678

### 6) Import n8n workflow
- In n8n UI → Workflows → Import from File → choose `n8n-workflow.json` from the project root.
- Activate credentials if needed; the workflow calls the local gemini-proxy (`http://localhost:3000`) and deckgen (`http://localhost:4000`), so no extra credentials inside n8n are required for the demo.

### 7) Run the web UI demo
- Open `webui/index.html` in your browser (double-click file, or serve via a static server).
- Type an idea or click 🎤 to record, choose PPTX/PDF formats, then click Generate.
- The UI sends the idea to n8n webhook which orchestrates Gemini + deckgen. You should get a JSON response containing file links (pptx and optional pdf).

## Troubleshooting tips
- If Gemini calls fail: check `gemini-proxy` logs and ensure `GOOGLE_API_KEY` and `GOOGLE_APPLICATION_CREDENTIALS` are correct.
- If n8n cannot reach local services: ensure n8n runs on same machine and ports 3000 and 4000 are accessible.
- If import of `n8n-workflow.json` fails: recreate nodes manually using the node list in the earlier project plan (Webhook → Code → Switch → HTTP Request ...).

## Notes & improvements
- The proxy uploads audio to GCS and instructs Gemini to transcribe + produce structured JSON. This requires a GCS bucket and SA permissions.
- For offline demos without GCP, you can bypass gemini-proxy by feeding the `deckgen` service a `sample_input.json` manually.
- You can extend deckgen to upload outputs to GCS or Dropbox for easy sharing.

---
Good luck with the hackathon — if you want, I can now run the ZIP creation (write files and create the ZIP) and provide a download link. I already did that in this package; download link is below.
