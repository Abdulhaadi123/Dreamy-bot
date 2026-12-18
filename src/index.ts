import express from "express";
import auth from "./routes/auth";
import chat from "./routes/chat";
import profile from "./routes/profile";
import dreamLog from "./routes/dreamLog";
import dashboard from "./routes/dashboard";
import memoryBank from "./routes/memoryBank";
import preOrderUser from "./routes/preOrderUser";
import subscription from "./routes/subscription";
import ipManage from "./routes/ipManage";
import blockedIp from "./routes/blockIPAddress";
import aiConfig from "./routes/aiConfig";
import cors from "cors";
import browserManager from "./lib/browserManager";
import verifyIPAddress from "./middleware/verifyIPAddress";
import { startAIHealthCheckCron } from "./services/aiHealthCheck";

const app = express();

app.set("trust proxy", true);

app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "https://dreamy-bot.netlify.app",
      "https://admin-dreamy-bot.sparkixtech.com",
    ],
  })
);

app.use(express.json({ limit: "10mb" }));

app.use(verifyIPAddress);

app.use("/auth", auth);
app.use("/chat", chat);
app.use("/profile", profile);
app.use("/dream-log", dreamLog);
app.use("/dashboard", dashboard);
app.use("/memory-bank", memoryBank);
app.use("/subscription", subscription);
app.use("/ip-manage", ipManage);
app.use("/preorder-user", preOrderUser);
app.use("/ai-config", aiConfig);
app.use("/blocked-ip", blockedIp);

app.use((req, res, next) => {
  const start = Date.now();

  console.log(`[REQ] ${req.method} ${req.originalUrl}`);

  res.on("finish", () => {
    const ms = Date.now() - start;

    console.log(
      `[RES] ${req.method} ${req.originalUrl} -> ${res.statusCode} ${ms}ms`
    );
  });

  next();
});

app.get("/", (_, res) => {
  res.send("Hello World from TypeScript Node.js server!");
});

if (process.env.ENABLE_AI_HEALTH_CHECK === "true") {
  startAIHealthCheckCron();
}

const PORT = parseInt(process.env.PORT || "8080", 10);
const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

const gracefulShutdown = async (signal: string) => {
  console.log(`\n[Shutdown] Received ${signal}, starting graceful shutdown...`);

  server.close(() => {
    console.log("[Shutdown] HTTP server closed");
  });

  try {
    await browserManager.close();

    console.log("[Shutdown] Browser closed successfully");
  } catch (error) {
    console.error("[Shutdown] Error closing browser:", error);
  }

  process.exit(0);
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
