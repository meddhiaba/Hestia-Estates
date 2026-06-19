import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const REPORT_PATH = path.join(ROOT, "PROJECT_STRUCTURE_AUDIT_REPORT.md");

const REQUIRED_PATHS = [
  "README.md",
  "docker-compose.yml",
  "pfe_backend",
  "pfe_backend/src",
  "pfe_backend/prisma",
  "pfe_backend/ai/ai_intent",
  "pfe_backend/ai/ai_recommender",
  "pfe_frontend",
  "pfe_frontend/app",
  "pfe_frontend/features",
  "pfe_frontend/lib",
];

const findings = [];
const checks = [];

function addCheck(name, status, detail) {
  checks.push({ name, status, detail });
}

function addFinding(severity, title, detail, filePath) {
  findings.push({ severity, title, detail, filePath });
}

async function exists(relativePath) {
  try {
    await fs.access(path.join(ROOT, relativePath));
    return true;
  } catch {
    return false;
  }
}

async function readJson(relativePath) {
  const raw = await fs.readFile(path.join(ROOT, relativePath), "utf8");
  return JSON.parse(raw);
}

async function walk(relativeDir, options = {}) {
  const ignoreDirs = new Set(options.ignoreDirs || []);
  const results = [];

  async function visit(currentRelativeDir) {
    const absoluteDir = path.join(ROOT, currentRelativeDir);
    const entries = await fs.readdir(absoluteDir, { withFileTypes: true });

    for (const entry of entries) {
      const nextRelativePath = path.join(currentRelativeDir, entry.name);
      if (entry.isDirectory()) {
        if (ignoreDirs.has(entry.name)) continue;
        await visit(nextRelativePath);
        continue;
      }
      results.push(nextRelativePath);
    }
  }

  await visit(relativeDir);
  return results;
}

function normalizeRelativePath(filePath) {
  return filePath.replaceAll("\\", "/");
}

function basename(filePath) {
  return path.basename(filePath);
}

function hasUppercase(value) {
  return /[A-Z]/.test(value);
}

function hasWhitespace(value) {
  return /\s/.test(value);
}

async function auditRequiredPaths() {
  const missing = [];

  for (const relativePath of REQUIRED_PATHS) {
    if (!(await exists(relativePath))) {
      missing.push(relativePath);
    }
  }

  if (missing.length === 0) {
    addCheck("Required project paths", "PASS", "All required backend, frontend, Docker, and AI paths are present.");
    return;
  }

  addCheck("Required project paths", "FAIL", `Missing required paths: ${missing.join(", ")}`);
  for (const relativePath of missing) {
    addFinding("HIGH", "Missing required path", "A required project path is missing from the repository structure.", relativePath);
  }
}

async function auditLayerDirectories() {
  const backendExpected = [
    "pfe_backend/src/config",
    "pfe_backend/src/controllers",
    "pfe_backend/src/middlewares",
    "pfe_backend/src/routes",
    "pfe_backend/src/services",
    "pfe_backend/src/utils",
    "pfe_backend/src/validators",
  ];
  const frontendExpected = [
    "pfe_frontend/app",
    "pfe_frontend/components",
    "pfe_frontend/features",
    "pfe_frontend/lib",
    "pfe_frontend/public",
    "pfe_frontend/test",
  ];

  const missing = [];

  for (const relativePath of [...backendExpected, ...frontendExpected]) {
    if (!(await exists(relativePath))) {
      missing.push(relativePath);
    }
  }

  if (missing.length === 0) {
    addCheck("Layered application structure", "PASS", "Backend and frontend layer directories are present and recognizable.");
    return;
  }

  addCheck("Layered application structure", "FAIL", `Missing layer directories: ${missing.join(", ")}`);
  for (const relativePath of missing) {
    addFinding("HIGH", "Missing layer directory", "A standard project layer directory is missing.", relativePath);
  }
}

async function auditBackendNaming() {
  const backendSourceFiles = await walk("pfe_backend/src", {
    ignoreDirs: ["node_modules", "__pycache__"],
  });

  const inconsistentCase = [];
  const typoNames = [];

  for (const relativePath of backendSourceFiles) {
    const normalized = normalizeRelativePath(relativePath);
    const filename = basename(normalized);

    if (
      normalized.startsWith("pfe_backend/src/routes/") ||
      normalized.startsWith("pfe_backend/src/services/") ||
      normalized.startsWith("pfe_backend/src/controllers/")
    ) {
      if (hasUppercase(filename)) {
        inconsistentCase.push(normalized);
      }
      if (filename.includes("integation")) {
        typoNames.push(normalized);
      }
    }
  }

  if (inconsistentCase.length === 0 && typoNames.length === 0) {
    addCheck("Backend naming consistency", "PASS", "Backend controller, route, and service names follow a consistent lowercase naming pattern.");
    return;
  }

  addCheck(
    "Backend naming consistency",
    "WARN",
    `Found ${inconsistentCase.length} casing inconsistency issue(s) and ${typoNames.length} typo-based filename issue(s).`,
  );

  for (const relativePath of inconsistentCase) {
    addFinding(
      "MEDIUM",
      "Backend filename casing inconsistency",
      "This backend source filename uses uppercase characters while neighboring files mostly use lowercase naming.",
      relativePath,
    );
  }

  for (const relativePath of typoNames) {
    addFinding(
      "HIGH",
      "Backend filename typo",
      "This backend source filename appears to contain a typo and should be normalized for maintainability.",
      relativePath,
    );
  }
}

async function auditWorkflowArtifacts() {
  const workflowFiles = await walk("pfe_backend/n8n", {
    ignoreDirs: ["node_modules"],
  });

  const filesWithWhitespace = workflowFiles
    .map(normalizeRelativePath)
    .filter((relativePath) => hasWhitespace(basename(relativePath)));

  if (filesWithWhitespace.length === 0) {
    addCheck("Workflow artifact path hygiene", "PASS", "n8n workflow artifact names do not contain whitespace.");
    return;
  }

  addCheck("Workflow artifact path hygiene", "WARN", `Found ${filesWithWhitespace.length} workflow artifact path(s) with whitespace in the filename.`);
  for (const relativePath of filesWithWhitespace) {
    addFinding(
      "MEDIUM",
      "Whitespace in workflow filename",
      "Whitespace in an n8n workflow filename increases the chance of import/export or shell script mistakes.",
      relativePath,
    );
  }
}

async function auditPackageScriptTargets() {
  const backendPackage = await readJson("pfe_backend/package.json");
  const missingTargets = [];

  for (const [scriptName, command] of Object.entries(backendPackage.scripts || {})) {
    const match = String(command).match(/\bnode\s+([^\s]+\.js)\b/);
    if (!match) continue;

    const candidatePath = normalizeRelativePath(path.join("pfe_backend", match[1]));
    if (!(await exists(candidatePath))) {
      missingTargets.push({ scriptName, candidatePath });
    }
  }

  if (missingTargets.length === 0) {
    addCheck("Package script targets", "PASS", "Node-based package scripts point to files that exist.");
    return;
  }

  addCheck("Package script targets", "FAIL", `Found ${missingTargets.length} package script target(s) pointing to missing files.`);
  for (const item of missingTargets) {
    addFinding(
      "HIGH",
      `Broken package script: ${item.scriptName}`,
      "This package script points to a file that does not exist, so the structure contract is broken.",
      item.candidatePath,
    );
  }
}

async function auditProjectArtifactNaming() {
  const rootEntries = await fs.readdir(ROOT, { withFileTypes: true });
  const presentationNamedFiles = rootEntries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => /(soutenance|jury)/i.test(name));

  if (presentationNamedFiles.length === 0) {
    addCheck("Project artifact naming", "PASS", "No presentation-specific artifact names were found at the project root.");
    return;
  }

  addCheck(
    "Project artifact naming",
    "WARN",
    `Found ${presentationNamedFiles.length} presentation-specific artifact(s) at the project root that may be better grouped or renamed for long-term maintenance.`,
  );

  for (const relativePath of presentationNamedFiles) {
    addFinding(
      "LOW",
      "Presentation-specific root artifact",
      "This file name is presentation-oriented rather than product-oriented. Consider grouping it under docs or scripts if you want a cleaner long-term structure.",
      relativePath,
    );
  }
}

async function writeReport() {
  const passCount = checks.filter((item) => item.status === "PASS").length;
  const warnCount = checks.filter((item) => item.status === "WARN").length;
  const failCount = checks.filter((item) => item.status === "FAIL").length;
  const lines = [
    "# Project Structure Audit Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Summary",
    "",
    `- Passed checks: ${passCount}`,
    `- Warning checks: ${warnCount}`,
    `- Failed checks: ${failCount}`,
    `- Findings: ${findings.length}`,
    "",
    "## Checks",
    "",
    ...checks.map((item) => `- [${item.status}] ${item.name}: ${item.detail}`),
    "",
    "## Findings",
    "",
    ...(findings.length === 0
      ? ["- No structural findings were detected."]
      : findings.map((item) => {
          const location = item.filePath ? ` (${normalizeRelativePath(item.filePath)})` : "";
          return `- [${item.severity}] ${item.title}${location}: ${item.detail}`;
        })),
    "",
  ];

  await fs.writeFile(REPORT_PATH, `${lines.join("\n")}\n`, "utf8");
}

async function main() {
  await auditRequiredPaths();
  await auditLayerDirectories();
  await auditBackendNaming();
  await auditWorkflowArtifacts();
  await auditPackageScriptTargets();
  await auditProjectArtifactNaming();
  await writeReport();

  console.log(JSON.stringify({
    report: path.relative(ROOT, REPORT_PATH),
    checks,
    findings,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
