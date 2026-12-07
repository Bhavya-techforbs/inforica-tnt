const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function generateIcons() {
  const teamsDir = path.join(__dirname, '..', 'public', 'teams');
  if (!fs.existsSync(teamsDir)) {
    fs.mkdirSync(teamsDir, { recursive: true });
  }

  const sourceLogo = path.join(__dirname, '..', 'public', 'tnt logos', 'symbol light theme.png');

  // 1. color.png: 192x192
  await sharp(sourceLogo)
    .resize(192, 192, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toFile(path.join(teamsDir, 'color.png'));

  console.log("Created public/teams/color.png (192x192)");

  // 2. outline.png: 32x32 transparent monochrome / white icon
  await sharp(sourceLogo)
    .resize(32, 32, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .png()
    .toFile(path.join(teamsDir, 'outline.png'));

  console.log("Created public/teams/outline.png (32x32)");
}

generateIcons().catch(console.error);
