/**
 * Removes secrets from test reports before they are published.
 *
 * Why: Playwright names steps after the typed value (e.g. `Fill "<password>"`),
 * and GitHub only masks secrets in LOGS, not inside report files.
 *
 * Usage:
 *   node scripts/redact-secrets.js allure-results          -> replace secrets with ***
 *   node scripts/redact-secrets.js --check allure-report   -> fail (exit 1) if any secret is found
 */
require("dotenv").config({ quiet: true });
const fs = require("fs");
const path = require("path");

const SECRET_ENV_VARS = ["CV_PASSWORD", "CV_USERNAME"];
const JWT_PATTERN = /eyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}/g; // any login token
const BINARY_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webm", ".mp4", ".zip", ".woff", ".woff2", ".ttf", ".ico"]);

const args = process.argv.slice(2);
const checkOnly = args.includes("--check");
const dir = args.find((a) => !a.startsWith("--"));
if (!dir || !fs.existsSync(dir)) {
  if (checkOnly) {
    // Fail closed: a safety check that can't check anything must not pass
    console.error(`Cannot check: "${dir}" does not exist.`);
    process.exit(1);
  }
  console.log(`Nothing to redact: "${dir}" does not exist.`);
  process.exit(0);
}

// Short values would match normal text by accident, so only use real secrets
const secrets = SECRET_ENV_VARS.map((name) => process.env[name]).filter((v) => v && v.length >= 4);
if (secrets.length === 0) {
  console.warn("Warning: no secret values found in the environment; only tokens will be checked.");
}

const walk = (d) =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)],
  );

let changedFiles = 0;
const leakingFiles = [];

for (const file of walk(dir)) {
  if (BINARY_EXTENSIONS.has(path.extname(file).toLowerCase())) continue;
  const original = fs.readFileSync(file, "utf8");
  let text = original;
  for (const secret of secrets) text = text.split(secret).join("***");
  text = text.replace(JWT_PATTERN, "***");

  if (text !== original) {
    if (checkOnly) leakingFiles.push(file);
    else {
      fs.writeFileSync(file, text);
      changedFiles++;
    }
  }
}

if (checkOnly) {
  if (leakingFiles.length > 0) {
    console.error(`Secrets found in ${leakingFiles.length} file(s) — refusing to publish:`);
    leakingFiles.forEach((f) => console.error("  " + f));
    process.exit(1);
  }
  console.log(`OK: no secrets found in ${dir}`);
} else {
  console.log(`Redacted secrets in ${changedFiles} file(s) in ${dir}`);
}
