
import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Data file path for persistent storage
const DATA_DIR = path.resolve(__dirname, "..", "data");
const VITALS_FILE = path.join(DATA_DIR, "vitals.json");
const PATIENTS_FILE = path.join(DATA_DIR, "patients.json");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Helper functions for data persistence
function readJsonFile(filePath, defaultValue = {}) {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(data);
    }
  } catch (e) {
    console.error(`Error reading ${filePath}:`, e);
  }
  return defaultValue;
}

function writeJsonFile(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (e) {
    console.error(`Error writing ${filePath}:`, e);
    return false;
  }
}

// Initialize data files if they don't exist
if (!fs.existsSync(VITALS_FILE)) {
  writeJsonFile(VITALS_FILE, {});
}
if (!fs.existsSync(PATIENTS_FILE)) {
  writeJsonFile(PATIENTS_FILE, {});
}

async function startServer() {
  const app = express();
  const server = createServer(app);

  // Parse JSON bodies
  app.use(express.json());

  // ==========================================
  // API Routes for Vital Signs
  // ==========================================

  // GET /api/vitals - Get all vitals for all patients
  app.get("/api/vitals", (req, res) => {
    const vitals = readJsonFile(VITALS_FILE, {});
    res.json(vitals);
  });

  // GET /api/vitals/:patientId - Get vitals for a specific patient
  app.get("/api/vitals/:patientId", (req, res) => {
    const vitals = readJsonFile(VITALS_FILE, {});
    const patientVitals = vitals[req.params.patientId];
    if (patientVitals) {
      res.json(patientVitals);
    } else {
      res.json(null);
    }
  });

  // POST /api/vitals - Save vitals for a patient
  app.post("/api/vitals", (req, res) => {
    const vitals = readJsonFile(VITALS_FILE, {});
    const { patientId, ...vitalData } = req.body;

    if (!patientId) {
      return res.status(400).json({ error: "patientId is required" });
    }

    // Store the vitals with the patientId as key
    // This overwrites previous vitals for this patient (latest wins)
    vitals[patientId] = {
      ...vitalData,
      patientId,
      updatedAt: new Date().toISOString(),
    };

    writeJsonFile(VITALS_FILE, vitals);
    console.log(`Vitals saved for patient ${patientId}`);
    res.json({ success: true, data: vitals[patientId] });
  });

  // PUT /api/vitals/:patientId - Update vitals for a patient
  app.put("/api/vitals/:patientId", (req, res) => {
    const vitals = readJsonFile(VITALS_FILE, {});
    const patientId = req.params.patientId;

    if (!vitals[patientId]) {
      vitals[patientId] = {};
    }

    vitals[patientId] = {
      ...vitals[patientId],
      ...req.body,
      patientId,
      updatedAt: new Date().toISOString(),
    };

    writeJsonFile(VITALS_FILE, vitals);
    console.log(`Vitals updated for patient ${patientId}`);
    res.json({ success: true, data: vitals[patientId] });
  });

  // DELETE /api/vitals/:patientId - Delete vitals for a patient
  app.delete("/api/vitals/:patientId", (req, res) => {
    const vitals = readJsonFile(VITALS_FILE, {});
    if (vitals[req.params.patientId]) {
      delete vitals[req.params.patientId];
      writeJsonFile(VITALS_FILE, vitals);
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Patient vitals not found" });
    }
  });

  // ==========================================
  // API Routes for Patient Data (background, etc.)
  // ==========================================

  // GET /api/patients - Get all patient session data
  app.get("/api/patients", (req, res) => {
    const patients = readJsonFile(PATIENTS_FILE, {});
    res.json(patients);
  });

  // GET /api/patients/:patientId - Get patient session data
  app.get("/api/patients/:patientId", (req, res) => {
    const patients = readJsonFile(PATIENTS_FILE, {});
    const patientData = patients[req.params.patientId];
    if (patientData) {
      res.json(patientData);
    } else {
      res.json(null);
    }
  });

  // POST /api/patients/:patientId - Save patient session data
  app.post("/api/patients/:patientId", (req, res) => {
    const patients = readJsonFile(PATIENTS_FILE, {});
    const patientId = req.params.patientId;

    if (!patients[patientId]) {
      patients[patientId] = {};
    }

    patients[patientId] = {
      ...patients[patientId],
      ...req.body,
      updatedAt: new Date().toISOString(),
    };

    writeJsonFile(PATIENTS_FILE, patients);
    console.log(`Patient data saved for ${patientId}`);
    res.json({ success: true, data: patients[patientId] });
  });

  // ==========================================
  // Serve static files (must be after API routes)
  // ==========================================

  const staticPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(__dirname, "public")
      : path.resolve(__dirname, "..", "dist", "public");

  app.use(express.static(staticPath));

  // Handle client-side routing - serve index.html for all routes
  app.get("*", (_req, res) => {
    res.sendFile(path.join(staticPath, "index.html"));
  });

  const port = process.env.PORT || 3001;

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    console.log(`Vitals data stored at: ${VITALS_FILE}`);
  });
}

startServer().catch(console.error);

