import express from "express";
import employeeRoutes from "./routes/employees";
import { authenticateApiKey } from "./middleware/auth";

const app = express();
const PORT = parseInt(process.env.PORT ?? "3000", 10);

app.use(express.json());

// Health check (public)
app.get("/health", (_req, res) => {
  res.json({ status: "ok", version: "1.0.0" });
});

// All API routes require authentication
app.use("/api/v1", authenticateApiKey, employeeRoutes);

app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║   Unified HR API — running on :${PORT}      ║
  ║                                          ║
  ║   GET  /health                           ║
  ║   GET  /api/v1/employees                 ║
  ║   GET  /api/v1/employees/:id             ║
  ║   GET  /api/v1/providers/list            ║
  ║   GET  /api/v1/connections/list          ║
  ║   POST /api/v1/connections/:id/sync      ║
  ╚══════════════════════════════════════════╝
  `);
});

export default app;
