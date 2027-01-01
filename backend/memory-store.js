"use strict";
const crypto = require("node:crypto");
const { Pool } = require("pg");
let pool;
let schemaReady;
function getPool() {
  if (!process.env.DATABASE_URL) {
    const error = new Error("Persistent memory needs DATABASE_URL.");
    error.code = "MEMORY_DATABASE_NOT_CONFIGURED";
    throw error;
  }
  if (!pool) pool = new Pool({connectionString:process.env.DATABASE_URL,max:5,idleTimeoutMillis:30000,connectionTimeoutMillis:5000});
  if (!schemaReady) schemaReady = pool.query("CREATE TABLE IF NOT EXISTS jarvis_memories (owner_hash CHAR(64) NOT NULL, memory_id VARCHAR(80) NOT NULL, memory_text VARCHAR(300) NOT NULL, created_at BIGINT NOT NULL, PRIMARY KEY(owner_hash,memory_id))").catch(error=>{schemaReady=null;throw error;});
  return pool;
}
function ownerHash(key){return crypto.createHash("sha256").update(key).digest("hex");}
function validateKey(key){return typeof key==="string" && /^[A-Za-z0-9_-]{40,64}$/.test(key);}
async function listMemories(key){const db=getPool();await schemaReady;const r=await db.query("SELECT memory_id AS id,memory_text AS text,created_at AS created FROM jarvis_memories WHERE owner_hash=$1 ORDER BY created_at DESC LIMIT 200",[ownerHash(key)]);return r.rows.map(x=>({id:x.id,text:x.text,created:Number(x.created)}));}
async function saveMemory(key,m){const db=getPool();await schemaReady;await db.query("INSERT INTO jarvis_memories(owner_hash,memory_id,memory_text,created_at) VALUES($1,$2,$3,$4) ON CONFLICT(owner_hash,memory_id) DO UPDATE SET memory_text=EXCLUDED.memory_text,created_at=EXCLUDED.created_at",[ownerHash(key),m.id,m.text,m.created]);}
async function deleteMemory(key,id){const db=getPool();await schemaReady;await db.query("DELETE FROM jarvis_memories WHERE owner_hash=$1 AND memory_id=$2",[ownerHash(key),id]);}
async function deleteAllMemories(key){const db=getPool();await schemaReady;await db.query("DELETE FROM jarvis_memories WHERE owner_hash=$1",[ownerHash(key)]);}
module.exports={validateKey,listMemories,saveMemory,deleteMemory,deleteAllMemories};
