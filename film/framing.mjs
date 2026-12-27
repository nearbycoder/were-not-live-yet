import sharp from 'sharp'

// Punch in on the river turn and glove. Follow the player's lunge
// down the platform, then pull back to see the entire loss.
function framing(frame) {
  if (frame >= 327 && frame < 407) return [176, 70, 800, 450]
  if (frame >= 407 && frame < 446) return [60, 148, 800, 450]
  if (frame >= 559 && frame < 645) {
    const t = Math.max(0, Math.min(1, (frame - 572) / 60))
    return [24 + 2 * Math.round(220 * (t * t * (3 - 2 * t))), 148, 800, 450]
  }
  if (frame >= 777 && frame < 823) return [768, 432, 512, 288]
  if (frame >= 841 && frame < 891) return [0, 142, 704, 396]
  return null
}
export async function capture(p, frame, proof) {
  const crop = framing(frame)
  if (!crop) return p.screenshot({ type: 'jpeg', quality: 96 })
  const [x, y, width, height] = crop
  const clip = await p.screenshot({ type: 'png', clip: { x, y, width, height } })
  return sharp(clip)
    .resize(proof ? 1280 : 1920, proof ? 720 : 1080, { fit: 'fill' })
    .jpeg({ quality: 96 })
    .toBuffer()
}
