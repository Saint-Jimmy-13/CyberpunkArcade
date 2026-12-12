// PROCEDURAL TEXTURES (canvas)
// Creating canvas textures procedurally.
function makeAsphaltTexture() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#343434';
    ctx.fillRect(0, 0, 256, 256);
    // grain
    for (let i = 0; i < 6000; i++) {
        const v = 40 + Math.random() * 40;
        ctx.fillStyle = `rgba(${v},${v},${v},0.4)`;
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    // yellow stripes
    ctx.fillStyle = '#d9c54a';
    for (let y = 0; y < 256; y += 48) ctx.fillRect(124, y, 6, 26);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    tex.anisotropy = 4;
    return tex;
}

function makeSidewalkTexture() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#b6b0a8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#8d877f';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 128; i += 32) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 22);
    return tex;
}

// Procedural NORMAL MAP: gives real relief to the surface under light (bump mapping)
function makeNormalTexture(grain, cell) {
    const N = 128;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            let nx = 0, ny = 0;
            if (grain) {                       // random asphalt micro grain
                nx = (Math.random() - 0.5) * 1.4;
                ny = (Math.random() - 0.5) * 1.4;
            } else {                           // grooves between the sidewalk tiles
                const fx = x % cell, fy = y % cell, edge = 2;
                if (fx < edge) nx = 1; else if (fx > cell - edge) nx = -1;
                if (fy < edge) ny = 1; else if (fy > cell - edge) ny = -1;
                nx += (Math.random() - 0.5) * 0.3; ny += (Math.random() - 0.5) * 0.3;
            }
            const len = Math.hypot(nx, ny, 1);
            const i = (y * N + x) * 4;
            img.data[i]     = ((nx / len) * 0.5 + 0.5) * 255;
            img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
            img.data[i + 2] = (1 / len) * 255;
            img.data[i + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

const KANA = ['ラ', 'メ', 'ン', '寿', '司', '酒', '茶', '湯', '駅', '東', '京', '夜', '光'];
function makeNeonTexture() {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 320;
    const ctx = cv.getContext('2d');
    const hue = Math.floor(Math.random() * 360);
    ctx.fillStyle = `hsl(${hue},80%,12%)`;
    ctx.fillRect(0, 0, 128, 320);
    ctx.strokeStyle = `hsl(${hue},95%,60%)`;
    ctx.lineWidth = 8; ctx.strokeRect(8, 8, 112, 304);
    ctx.font = 'bold 70px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = `hsl(${hue},100%,70%)`;
    ctx.shadowBlur = 22;
    ctx.fillStyle = `hsl(${hue},100%,85%)`;
    for (let i = 0; i < 3; i++) {
        const k = KANA[Math.floor(Math.random() * KANA.length)];
        ctx.fillText(k, 64, 90 + i * 90);
    }
    return new THREE.CanvasTexture(cv);
}

