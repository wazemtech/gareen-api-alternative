const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

async function main() {
  const inst = await p.instance.findFirst({
    where: { id: "YOUR_INSTANCE_ID" },
    select: { id: true, name: true, status: true, phoneNumber: true, qrCode: true }
  });
  console.log("Status:", inst.status);
  console.log("Has QR:", !!inst.qrCode);
  if (inst.qrCode) {
    console.log("QR Length:", inst.qrCode.length);
  }
  await p.$disconnect();
}

main().catch(console.error);
