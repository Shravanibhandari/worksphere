// Local demo only: prints a temporary owner token. Run from the api folder.
import "dotenv/config";
import pg from "pg";
import { SignJWT } from "jose";

if (process.env.NODE_ENV === "production") throw new Error("Not for production");

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const find = () => db.query("SELECT user_id, organization_id FROM memberships WHERE role='owner' LIMIT 1");
let row = (await find()).rows[0];
if (!row) {
  const user = await db.query(
    `INSERT INTO users (email,password_hash,full_name) VALUES ('demo-owner@example.com','x','Demo Owner')
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name RETURNING id`);
  const org = await db.query(
    `INSERT INTO organizations (name,slug) VALUES ('Demo','demo-org')
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id`);
  await db.query(
    `INSERT INTO memberships (organization_id,user_id,role) VALUES ($1,$2,'owner')
     ON CONFLICT (organization_id,user_id) DO UPDATE SET role='owner'`,
    [org.rows[0].id, user.rows[0].id]);
  row = (await find()).rows[0];
}
await db.end();

const token = await new SignJWT({ org: row.organization_id, role: "owner" })
  .setProtectedHeader({ alg: "HS256" })
  .setSubject(row.user_id)
  .setExpirationTime("2h")
  .sign(new TextEncoder().encode(process.env.AUTH_SECRET));
console.log(token);
