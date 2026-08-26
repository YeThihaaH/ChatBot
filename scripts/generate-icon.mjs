import sharp from "sharp";
import { writeFileSync } from "node:fs";

const svg = `
<svg width="1024" height="1024" viewBox="0 0 1024 1024" xmlns="http://www.w3.org/2000/svg">
  <rect width="1024" height="1024" fill="#0f172a"/>
  <g transform="translate(512,472) scale(1.6)">
    <g transform="translate(-220,-160)">
      <path d="M220 40 L440 140 L220 240 L0 140 Z" fill="#38bdf8"/>
      <path d="M0 140 L220 240 L220 460 L0 360 Z" fill="#0ea5e9"/>
      <path d="M440 140 L220 240 L220 460 L440 360 Z" fill="#0284c7"/>
      <path d="M110 90 L330 190 L280 215 L60 115 Z" fill="#e0f2fe"/>
    </g>
  </g>
</svg>
`;

const png = await sharp(Buffer.from(svg)).resize(1024, 1024).png().toBuffer();
writeFileSync("public/app-icon-1024.png", png);
console.log("wrote public/app-icon-1024.png", png.length, "bytes");
