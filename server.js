const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = __dirname;
const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
};

const USERS = new Set(["Hans", "Elleze"]);
const MIN_DATE = "2026-01-01";
const MAX_DATE = "2030-12-31";

function otherUser(user) {
  return user === "Hans" ? "Elleze" : "Hans";
}

function cleanGmail(email) {
  const value = String(email || "")
    .trim()
    .toLowerCase();
  return /^[^\s@]+@gmail\.com$/.test(value) ? value : "";
}

function normalizeDb(db) {
  db.events = Array.isArray(db.events) ? db.events : [];
  db.submissions = Array.isArray(db.submissions) ? db.submissions : [];
  db.users = db.users && typeof db.users === "object" ? db.users : {};
  for (const user of USERS) {
    db.users[user] =
      db.users[user] && typeof db.users[user] === "object"
        ? db.users[user]
        : {};
    db.users[user].gmail = cleanGmail(db.users[user].gmail);
  }
  return db;
}

function ensureDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_PATH)) {
    const now = new Date().toISOString();
    const seed = {
      events: [
        {
          id: crypto.randomUUID(),
          date: "2026-05-10",
          title: "Calendar launch",
          time: "18:00",
          type: "date",
          notes: "Plan the first week together.",
          createdBy: "Hans",
          updatedBy: "Hans",
          createdAt: now,
          updatedAt: now,
        },
      ],
      submissions: [],
      users: {
        Hans: { gmail: "" },
        Elleze: { gmail: "" },
      },
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2));
  }
}

function readDb() {
  ensureDatabase();
  return normalizeDb(JSON.parse(fs.readFileSync(DB_PATH, "utf8")));
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body is too large."));
      }
    });
    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function cleanEvent(input) {
  const title = String(input.title || "").trim();
  const date = String(input.date || "").trim();
  const user = String(
    input.user || input.createdBy || input.updatedBy || "",
  ).trim();

  if (
    !title ||
    !date ||
    date < MIN_DATE ||
    date > MAX_DATE ||
    !USERS.has(user)
  ) {
    return null;
  }

  return {
    date,
    title,
    time: String(input.time || "").trim(),
    type: String(input.type || "plan").trim(),
    notes: String(input.notes || "").trim(),
  };
}

function cleanSubmission(input) {
  const user = String(input.user || "").trim();
  const subject = String(input.subject || "").trim();
  const message = String(input.message || "").trim();

  if (!USERS.has(user) || !subject || !message) {
    return null;
  }

  return {
    subject,
    message,
    mood: String(input.mood || "sweet").trim(),
  };
}

async function handleApi(req, res, url) {
  const db = readDb();

  if (url.pathname === "/api/login" && req.method === "POST") {
    const body = await parseBody(req);
    const name = String(body.name || "").trim();
    const gmail = cleanGmail(body.gmail);
    if (!USERS.has(name)) {
      sendJson(res, 401, { error: "Choose Hans or Elleze to enter." });
      return;
    }
    if (!gmail) {
      sendJson(res, 400, {
        error: "Enter a valid Gmail account before logging in.",
      });
      return;
    }
    db.users[name].gmail = gmail;
    writeDb(db);
    sendJson(res, 200, { user: name, gmail });
    return;
  }

  if (url.pathname === "/api/events" && req.method === "GET") {
    sendJson(res, 200, { events: db.events });
    return;
  }

  if (url.pathname === "/api/events" && req.method === "POST") {
    const body = await parseBody(req);
    const event = cleanEvent(body);
    if (!event) {
      sendJson(res, 400, {
        error: "A date, title, and Hans/Elleze login are required.",
      });
      return;
    }

    const now = new Date().toISOString();
    const saved = {
      id: crypto.randomUUID(),
      ...event,
      createdBy: body.user,
      updatedBy: body.user,
      createdAt: now,
      updatedAt: now,
    };
    db.events.push(saved);
    writeDb(db);
    sendJson(res, 201, { event: saved });
    return;
  }

  if (url.pathname.startsWith("/api/events/") && req.method === "PUT") {
    const id = decodeURIComponent(url.pathname.replace("/api/events/", ""));
    const body = await parseBody(req);
    const event = cleanEvent(body);
    const index = db.events.findIndex((item) => item.id === id);
    if (!event || index === -1) {
      sendJson(res, index === -1 ? 404 : 400, {
        error: "Event was not found or is incomplete.",
      });
      return;
    }

    db.events[index] = {
      ...db.events[index],
      ...event,
      updatedBy: body.user,
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    sendJson(res, 200, { event: db.events[index] });
    return;
  }

  if (url.pathname.startsWith("/api/events/") && req.method === "DELETE") {
    const id = decodeURIComponent(url.pathname.replace("/api/events/", ""));
    const before = db.events.length;
    db.events = db.events.filter((item) => item.id !== id);
    if (db.events.length === before) {
      sendJson(res, 404, { error: "Event was not found." });
      return;
    }
    writeDb(db);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (url.pathname === "/api/forms" && req.method === "GET") {
    const user = String(url.searchParams.get("user") || "").trim();
    const submissions = USERS.has(user)
      ? db.submissions.filter((item) => item.recipient === user)
      : db.submissions;
    sendJson(res, 200, { submissions });
    return;
  }

  if (url.pathname === "/api/forms" && req.method === "POST") {
    const body = await parseBody(req);
    const submission = cleanSubmission(body);
    if (!submission) {
      sendJson(res, 400, {
        error: "Subject, message, and Hans/Elleze login are required.",
      });
      return;
    }

    const recipient = otherUser(body.user);
    const saved = {
      id: crypto.randomUUID(),
      ...submission,
      submittedBy: body.user,
      senderEmail: cleanGmail(body.gmail),
      recipient,
      recipientEmail: db.users[recipient].gmail || "",
      submittedAt: new Date().toISOString(),
      status: "unread",
    };
    db.submissions.unshift(saved);
    writeDb(db);
    sendJson(res, 201, { submission: saved });
    return;
  }

  sendJson(res, 404, { error: "API route not found." });
}

function serveStatic(req, res, url) {
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const safePath = path
    .normalize(decodeURIComponent(requestedPath))
    .replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);
  const relativePath = path.relative(PUBLIC_DIR, filePath);
  const pathParts = relativePath.split(path.sep);
  const blockedRootFiles = new Set(["package.json", "server.js"]);

  if (
    relativePath.startsWith("..") ||
    path.isAbsolute(relativePath) ||
    pathParts.some((part) => part.startsWith(".")) ||
    pathParts[0] === "data" ||
    blockedRootFiles.has(pathParts[0])
  ) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      fs.readFile(
        path.join(PUBLIC_DIR, "index.html"),
        (fallbackError, fallback) => {
          if (fallbackError) {
            res.writeHead(404);
            res.end("Not found");
            return;
          }
          res.writeHead(200, { "Content-Type": MIME_TYPES[".html"] });
          res.end(fallback);
        },
      );
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(content);
  });
}

ensureDatabase();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    serveStatic(req, res, url);
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Server error." });
  }
});

server.listen(PORT, () => {
  console.log(`Hans and Elleze calendar running at http://localhost:${PORT}`);
});
