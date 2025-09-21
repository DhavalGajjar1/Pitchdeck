// FILE: gemini-proxy/server.js

import express from "express";
import multer from "multer";
import { Storage } from "@google-cloud/storage";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();
const PORT = process.env.PORT || 3000;
const GCS_BUCKET = process.env.GCS_BUCKET;
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

const storage = new Storage();
const upload = multer();
const app = express();
app.use(express.json({ limit: "30mb" }));

// FIX: Improved the JSON parsing function to be more robust.
function safeJsonParse(text) {
    const match = text.match(/```json\n([\s\S]*?)\n```/);
    const cleanText = match ? match[1] : text;
    try {
        return JSON.parse(cleanText);
    } catch (e) {
        console.error("Failed to parse JSON:", cleanText);
        return { raw: text, error: "Failed to parse JSON content from API response." };
    }
}

app.post("/research", async (req, res) => {
    try {
        const { idea = "" } = req.body;
        if (!idea) {
            return res.status(400).json({ success: false, error: "Idea is required for research." });
        }
        
        const prompt = `You are a startup research analyst. For the startup idea "${idea}", perform a quick analysis and return a JSON object with the following keys:
- "competitors": An array of 3-5 key competitors, each with "name" and "url".
- "market_news": A brief summary of 2-3 recent news items or trends in this market.
- "investor_types": A list of potential investor profiles (e.g., "SaaS VCs", "EdTech Angels").
Return only the JSON object.`;

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent?key=${GOOGLE_API_KEY}`;
        const body = { contents: [{ parts: [{ text: prompt }] }] };

        const resp = await axios.post(url, body, { headers: { "Content-Type": "application/json" } });
        const respText = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const parsed = safeJsonParse(respText);

        res.json({ success: true, result: parsed });

    } catch (err) {
        console.error("research error:", err?.response?.data || err.message);
        res.status(500).json({ success: false, error: err?.response?.data || err.message });
    }
});


app.post("/processText", async (req, res) => {
  try {
    const { idea = "", snippets = "" } = req.body;
    const prompt = `You are an expert startup analyst. Given the idea and the research snippets, produce a single valid JSON object only (no explanation) with these keys:
"title", "problem", "solution", "market", "trend":{"labels":["Q1","Q2","Q3","Q4"],"values":[100,150,120,200],"title":"Projected User Growth","label":"Users"}, "competitors":[{"name":"","summary":"","url":""}], "usp", "revenue", "traction":[], "next_steps":[], "sources":[{"title":"","url":""}]
Idea: ${idea}
Research snippets: ${snippets}
Fill the JSON with high-quality, concise content based on the idea and research. For the "trend" key, create some realistic sample data. Return only the valid JSON object.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent?key=${GOOGLE_API_KEY}`;
    const body = { contents: [{ parts: [{ text: prompt }] }] };

    const resp = await axios.post(url, body, { headers: { "Content-Type": "application/json" } });
    const respText = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = safeJsonParse(respText);

    return res.json({ success: true, result: parsed });
  } catch (err) {
    console.error("processText error:", err?.response?.data || err.message);
    res.status(500).json({ success: false, error: err?.response?.data || err.message });
  }
});


async function uploadToGCS(buffer, filename, contentType = "audio/wav") {
  if (!GCS_BUCKET) throw new Error("GCS_BUCKET not set in env");
  const file = storage.bucket(GCS_BUCKET).file(filename);
  await file.save(buffer, { contentType });
  return `gs://${GCS_BUCKET}/${filename}`;
}

app.post("/processAudio", upload.single("audio"), async (req, res) => {
  try {
    let buffer;
    let mimeType = "audio/mpeg";
    if (req.file) {
      buffer = req.file.buffer;
      mimeType = req.file.mimetype || mimeType;
    } else {
      const { audioBase64, mimeType: mt } = req.body;
      if (!audioBase64) return res.status(400).json({ error: "No audio provided" });
      buffer = Buffer.from(audioBase64, "base64");
      if (mt) mimeType = mt;
    }

    const tmpName = `audio_${Date.now()}.${mimeType.includes("wav") ? "wav" : "mp3"}`;
    const gcsUri = await uploadToGCS(buffer, tmpName, mimeType);

    const prompt = `Please transcribe the audio file exactly, then produce a single valid JSON object ONLY (no commentary) with these keys:
"title", "problem", "solution", "market", "trend":{"labels":["Q1","Q2","Q3","Q4"],"values":[100,150,120,200],"title":"Projected User Growth","label":"Users"}, "competitors":[{"name":"","summary":"","url":""}], "usp", "revenue", "traction":[], "next_steps":[], "sources":[{"title":"","url":""}]
Transcribe the audio, then perform a quick web search to enrich the content, and use it to fill the fields. Return only valid JSON.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent?key=${GOOGLE_API_KEY}`;
    const body = {
      contents: [{ parts: [{ text: prompt }, { file_data: { mime_type: mimeType, file_uri: gcsUri } }] }],
    };

    const resp = await axios.post(url, body, { headers: { "Content-Type": "application/json" } });
    const respText = resp.data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const parsed = safeJsonParse(respText);

    return res.json({ success: true, result: parsed });
  } catch (err) {
    console.error("processAudio error:", err?.response?.data || err.message);
    res.status(500).json({ success: false, error: err?.response?.data || err.message });
  }
});

app.listen(PORT, () => console.log(`gemini-proxy running at http://localhost:${PORT}`));