(async () => {
  const R = __R__; const v = document.createElement('video'); v.muted = true; v.src = R.url;
  await new Promise(r => v.onloadeddata = r);
  const c = document.createElement('canvas'); c.width = v.videoWidth * R.kareler.length; c.height = v.videoHeight; const x = c.getContext('2d');
  for (let j = 0; j < R.kareler.length; j++) { const k = R.kareler[j]; v.currentTime = k.t; await new Promise(r => v.onseeked = r);
    const ox = j * v.videoWidth; x.drawImage(v, ox, 0);
    for (const p of k.p) { x.strokeStyle = '#ff0'; x.lineWidth = 2; x.strokeRect(ox + p.b[0], p.b[1], p.b[2], p.b[3]);
      x.strokeStyle = '#0ff'; for (const [a, b] of Dusme.ISKELET) { const A = p.n[a], B = p.n[b]; if (A[2] < .3 || B[2] < .3) continue; x.beginPath(); x.moveTo(ox + A[0], A[1]); x.lineTo(ox + B[0], B[1]); x.stroke(); } } }
  return [c.toDataURL('image/jpeg', 0.8)];
})()
