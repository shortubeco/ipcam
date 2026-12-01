// UR Fall videosunun sağ (RGB) yarısını alır, sonuna 8 sn son kareyi ekler. Sonuç: [base64 webm]
(async () => {
  const v = document.createElement('video'); v.muted = true; v.src = '_test/urfd/__AD__.mp4';
  await new Promise(r => v.onloadeddata = r);
  const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d');
  x.drawImage(v, 320, 0, 320, 240, 0, 0, 320, 240);
  const kayit = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 1_000_000 });
  const parcalar = []; kayit.ondataavailable = e => e.data.size && parcalar.push(e.data);
  const bitti = new Promise(r => kayit.onstop = r);
  kayit.start(1000); await v.play();
  let sonu = null;
  await new Promise(r => { const adim = () => {
    x.drawImage(v, 320, 0, 320, 240, 0, 0, 320, 240);
    if (v.ended && sonu === null) sonu = performance.now();
    if (sonu !== null && performance.now() - sonu > 8000) r(); else requestAnimationFrame(adim); }; adim(); });
  kayit.stop(); await bitti;
  const b = new Uint8Array(await new Blob(parcalar, { type: 'video/webm' }).arrayBuffer());
  let ikili = ''; for (let i = 0; i < b.length; i += 0x8000) ikili += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return [btoa(ikili)];
})()
