"use strict";
const express=require("express");
const router=express.Router();
const store=require("../memory-store");
function readKey(req,res){const key=req.get("x-jarvis-memory-key")||"";if(!store.validateKey(key)){res.status(401).json({success:false,error:"A valid JARVIS memory key is required."});return null;}return key;}
function dbError(res,error){if(error.code==="MEMORY_DATABASE_NOT_CONFIGURED")return res.status(503).json({success:false,error:"Persistent memory needs DATABASE_URL in Render."});console.error("JARVIS memory storage error:",error.message);return res.status(503).json({success:false,error:"JARVIS memory storage is temporarily unavailable."});}
router.get("/",async(req,res)=>{const key=readKey(req,res);if(!key)return;try{return res.json({success:true,memories:await store.listMemories(key)});}catch(e){return dbError(res,e);}});
router.post("/",async(req,res)=>{const key=readKey(req,res);if(!key)return;const {id,text,created}=req.body||{};if(typeof id!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(id)||typeof text!=="string"||!text.trim()||text.length>300||!Number.isSafeInteger(created)||created<0)return res.status(400).json({success:false,error:"Invalid memory record."});try{await store.saveMemory(key,{id,text:text.trim(),created});return res.status(201).json({success:true});}catch(e){return dbError(res,e);}});
router.delete("/:id",async(req,res)=>{const key=readKey(req,res);if(!key)return;if(!/^[A-Za-z0-9_-]{1,80}$/.test(req.params.id))return res.status(400).json({success:false,error:"Invalid memory id."});try{await store.deleteMemory(key,req.params.id);return res.json({success:true});}catch(e){return dbError(res,e);}});
router.delete("/",async(req,res)=>{const key=readKey(req,res);if(!key)return;try{await store.deleteAllMemories(key);return res.json({success:true});}catch(e){return dbError(res,e);}});
module.exports=router;
