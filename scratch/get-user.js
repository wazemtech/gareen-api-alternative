const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();
p.user.findFirst({ select:{ email:true, id:true } }).then(u=>{ 
  console.log("User:", JSON.stringify(u)); 
  return p.$disconnect(); 
});
