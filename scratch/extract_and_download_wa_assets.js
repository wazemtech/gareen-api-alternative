const fs = require('fs');
const path = require('path');

const htmlPath = path.resolve(__dirname, '../WHATSAPP WEB/WEB.WHASTAPP.HTML');
const destDir = path.resolve(__dirname, '../WHATSAPP WEB/downloaded_assets');

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

let html = fs.readFileSync(htmlPath, 'utf8');

// Also unescape slashes
const unescaped = html.replace(/\\\//g, '/');

// Find all URLs from static.whatsapp.net
const urlRegex = /https:\/\/static\.whatsapp\.net\/rsrc\.php\/[a-zA-Z0-9_\-\.\,\/]+/g;
const matches = unescaped.match(urlRegex) || [];
const uniqueUrls = Array.from(new Set(matches));

console.log(`Found ${uniqueUrls.length} total unique URLs from static.whatsapp.net`);

const categories = {
  css: [],
  js: [],
  images: [],
  wasm: [],
  other: []
};

uniqueUrls.forEach(url => {
  const cleanUrl = url.split('?')[0];
  if (cleanUrl.endsWith('.css') || url.includes('.css')) categories.css.push(url);
  else if (cleanUrl.endsWith('.js') || url.includes('.js')) categories.js.push(url);
  else if (cleanUrl.endsWith('.webp') || cleanUrl.endsWith('.png') || cleanUrl.endsWith('.svg') || cleanUrl.endsWith('.jpg') || cleanUrl.endsWith('.ico')) categories.images.push(url);
  else if (cleanUrl.endsWith('.wasm')) categories.wasm.push(url);
  else categories.other.push(url);
});

console.log(`\n--- SUMMARY ---`);
console.log(`CSS files (${categories.css.length}):`);
categories.css.forEach(u => console.log('  ', u));

console.log(`\nWASM files (${categories.wasm.length}):`);
categories.wasm.forEach(u => console.log('  ', u));

console.log(`\nImages/SVGs/WebP files (${categories.images.length}):`);
categories.images.forEach(u => console.log('  ', u));

console.log(`\nJS files (${categories.js.length})`);
console.log(`Other files (${categories.other.length})`);

fs.writeFileSync(path.join(destDir, 'urls_manifest.json'), JSON.stringify({
  total: uniqueUrls.length,
  categories,
  allUrls: uniqueUrls
}, null, 2));
