const path = require("path");

// Allow requiring Prisma from anywhere (even if process.cwd() isn't `pfe_backend/`).
if (!process.env.DATABASE_URL) {
    // dotenv does not override existing env vars by default.
    require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
}

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient({
    log:
        process.env.NODE_ENV === "development"
            ? ["query", "info", "warn", "error"]
            : ["error"],
});

module.exports = prisma;
