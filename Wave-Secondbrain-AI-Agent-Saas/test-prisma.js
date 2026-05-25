const { PrismaClient } = require("./generated/prisma");
const prisma = new PrismaClient();

async function main() {
  try {
    const users = await prisma.user.findMany({ take: 5 });
    console.log("Users in DB:", users.map(u => ({ id: u.id, email: u.email })));
    const subscriptions = await prisma.subscription.findMany({ take: 5 });
    console.log("Subscriptions in DB:", subscriptions);
  } catch (err) {
    console.error("Prisma query failed:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
