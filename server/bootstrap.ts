import "dotenv/config";
import { db, hash, label, email, password, demo } from "./core.ts";
if (demo || (await db.user.count()))
  throw Error("Requires empty staff directory and demo disabled");
const name = label.parse(process.env.OWNER_NAME),
  address = email.parse(process.env.OWNER_EMAIL),
  secret = await hash(password.parse(process.env.OWNER_PASSWORD));
await db.$transaction(async (tx) => {
  await tx.user.create({
    data: { name, email: address, hash: secret, role: "Owner" },
  });
  await tx.store.create({ data: { name: "Store", email: address } });
  await tx.category.create({ data: { name: "General" } });
});
await db.$disconnect();
