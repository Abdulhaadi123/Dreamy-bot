module.exports = {
  apps: [
    {
      name: "dreamybot-staging",
      script: "npx",
      args: "dotenv -e env/.env.staging -- ts-node src/index.ts",
      autorestart: true,
      max_memory_restart: "1G",
      error_file: "./logs/staging-error.log",
      out_file: "./logs/staging-out.log",
    },
    {
      name: "dreamybot-production",
      script: "npx",
      args: "dotenv -e env/.env.production -- ts-node src/index.ts",
      autorestart: true,
      max_memory_restart: "1G",
      error_file: "./logs/production-error.log",
      out_file: "./logs/production-out.log",
    },
  ],
};
