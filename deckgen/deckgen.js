import express from "express";
import bodyParser from "body-parser";
import PptxGenJS from "pptxgenjs";
import PDFDocument from "pdfkit";
import fs from "fs-extra";
import path from "path";
import dotenv from "dotenv";
import cors from "cors";

dotenv.config();
const PORT = process.env.PORT || 4000;
const app = express();
app.use(cors());
app.use(bodyParser.json({ limit: "10mb" }));

const OUT_DIR = path.join(process.cwd(), "output");
fs.ensureDirSync(OUT_DIR);

function addTextSlide(pptx, title, body) {
  const slide = pptx.addSlide();
  slide.addText(title, { x: 0.5, y: 0.3, fontSize: 24, bold: true, color: "364151" });
  if (Array.isArray(body)) {
    slide.addText(body.map(item => `• ${item}`).join("\n\n"), { x: 0.6, y: 1.2, fontSize: 16, lineSpacing: 24, w: "90%" });
  } else {
    slide.addText(String(body || "—"), { x: 0.6, y: 1.2, fontSize: 16, wrap: true, w: "90%" });
  }
}

// NEW: Function to add a chart slide
function addChartSlide(pptx, trendData) {
    if (!trendData || !trendData.labels || !trendData.values || trendData.labels.length === 0) {
        return;
    }
    const slide = pptx.addSlide();
    slide.addText(trendData.title || "Market Trend", { x: 0.5, y: 0.3, fontSize: 24, bold: true, color: "364151" });
    
    const chartData = [{
        name: trendData.label || "Value",
        labels: trendData.labels,
        values: trendData.values
    }];

    slide.addChart(pptx.ChartType.bar, chartData, { x: 1, y: 1.5, w: 8, h: 4, barDir: 'col' });
}


app.post("/generate", async (req, res) => {
  try {
    const payload = req.body || {};
    const formats = payload.formats || ["pptx"];

    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE";
    const title = payload.title || payload.idea || "AI Pitch Deck";
    
    let slide = pptx.addSlide();
    slide.addText(title, { x: 0.5, y: 2.0, fontSize: 44, bold: true, color: "0052CC" });
    if (payload.market) slide.addText("A Pitch Deck", { x: 0.5, y: 3.0, fontSize: 18, color: "666666" });

    addTextSlide(pptx, "Problem", payload.problem);
    addTextSlide(pptx, "Solution", payload.solution);
    addTextSlide(pptx, "Market Opportunity", payload.market);
    addChartSlide(pptx, payload.trend); // Add the chart slide
    addTextSlide(pptx, "Competitors", (payload.competitors || []).map(c => `${c.name} - ${c.summary || c.url || ''}`));
    addTextSlide(pptx, "Unique Selling Proposition (USP)", payload.usp);
    addTextSlide(pptx, "Revenue Model", payload.revenue);
    addTextSlide(pptx, "Traction", payload.traction || []);
    addTextSlide(pptx, "Next Steps", payload.next_steps || []);
    addTextSlide(pptx, "Sources", (payload.sources || []).map(s => s.url || s.title || s));

    const timestamp = Date.now();
    const pptxName = `PitchDeck_${timestamp}.pptx`;
    const pptxPath = path.join(OUT_DIR, pptxName);
    await pptx.writeFile({ fileName: pptxPath });

    const result = { pptx: `/files/${pptxName}` };

    if (formats.includes("pdf")) {
      const pdfName = `PitchDeck_${timestamp}.pdf`;
      const pdfPath = path.join(OUT_DIR, pdfName);
      const doc = new PDFDocument({ autoFirstPage: false, layout: 'landscape' });
      const stream = fs.createWriteStream(pdfPath);
      doc.pipe(stream);

      function addPdfPage(title, body) {
        doc.addPage({ margin: 50 });
        doc.fontSize(20).text(title, { underline: true });
        doc.moveDown();
        if (Array.isArray(body)) {
          doc.fontSize(12);
          body.forEach(item => doc.list([item], { bulletRadius: 2 }));
        } else {
          doc.fontSize(12).text(String(body || "—"), { width: 500 });
        }
      }
      
      doc.addPage().fontSize(32).text(title, { align: 'center' });
      addPdfPage("Problem", payload.problem);
      addPdfPage("Solution", payload.solution);
      addPdfPage("Market", payload.market);
      addPdfPage("Competitors", (payload.competitors || []).map(c => `${c.name} - ${c.summary || c.url || ''}`));
      addPdfPage("USP", payload.usp);
      addPdfPage("Revenue Model", payload.revenue);
      addPdfPage("Traction", payload.traction || []);
      addPdfPage("Next Steps", payload.next_steps || []);
      addPdfPage("Sources", (payload.sources || []).map(s => s.url || s.title || s));

      doc.end();
      await new Promise((resolve) => stream.on("finish", resolve));
      result.pdf = `/files/${pdfName}`;
    }

    app.use("/files", express.static(OUT_DIR));
    res.json({ success: true, ...result });
  } catch (err) {
    console.error("deckgen error:", err);
    res.status(500).json({ success: false, error: err.message || String(err) });
  }
});

app.listen(PORT, () => console.log(`deckgen running at http://localhost:${PORT}`));