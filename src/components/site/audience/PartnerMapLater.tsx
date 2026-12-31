"use client";

// The districts' map (PartnerMap.tsx), drawn with the page as ever, its code (the outline of every state, and what
// flies the map about) in a file of its own: with the page's, it kept every button on Schools waiting (2026-12-31).
import dynamic from "next/dynamic";

export default dynamic(() => import("./PartnerMap"));
