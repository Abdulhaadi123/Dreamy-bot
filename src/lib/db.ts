import { PrismaClient } from "../../generated";
import { withAccelerate } from "@prisma/extension-accelerate";

const db = new PrismaClient({
  omit: {
    user: {
      password: true,
    },
  },
}).$extends(withAccelerate());

export default db;
