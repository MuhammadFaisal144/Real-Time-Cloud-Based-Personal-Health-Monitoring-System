import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import dotenv from "dotenv";
import { sendWhatsAppAlert } from "./src/server/twilioService";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for Twilio notifications
  app.post("/api/notify", async (req, res) => {
    const { alerts, whatsapp, metrics } = req.body;

    try {
      console.log(`[Server] Notification request for ${whatsapp}`);
      const messageContent = `🚨 HEALTH ALERT 🚨\n\nAbnormal readings detected:\n${alerts.map((a: string) => `- ${a}`).join('\n')}\n\nCurrent Vitals:\nHR: ${metrics.heartRate} BPM\nBP: ${metrics.systolic}/${metrics.diastolic} mmHg\n\nPlease check on the patient immediately.`;

      const result = await sendWhatsAppAlert(whatsapp, messageContent);
      console.log(`[Twilio] Success: ${result.sid}`);

      res.json({ success: true, sid: result.sid });
    } catch (error: any) {
      console.error("[Server] Twilio error:", error.message);
      res.status(500).json({ success: false, error: error.message });
    }
  });

// Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
