// jsQR 1.4.0, Apache-2.0, bundled locally for browsers including Safari.
let decoder;
function loadDecoder() {
  decoder ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/jsQR.js';
    script.onload = () => {
      if (typeof window.jsQR === 'function') resolve(window.jsQR);
      else reject(new Error('Không tải được bộ đọc QR. Vui lòng thử lại.'));
    };
    script.onerror = () => reject(new Error('Không tải được bộ đọc QR. Vui lòng thử lại.'));
    document.head.append(script);
  }).catch(error => {
    decoder = undefined;
    throw error;
  });
  return decoder;
}

function frameReader(decode) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {willReadFrequently:true});
  return (source, width, height, maxSize) => {
    const scale = Math.min(1, maxSize / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
      canvas.width = targetWidth;
      canvas.height = targetHeight;
    }
    context.drawImage(source, 0, 0, targetWidth, targetHeight);
    const pixels = context.getImageData(0, 0, targetWidth, targetHeight);
    return decode(pixels.data, targetWidth, targetHeight)?.data;
  };
}

export async function startQrCamera(video, signal, onResult, onError) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera cần HTTPS và trình duyệt có hỗ trợ. Bạn có thể chọn ảnh QR.');
  }
  const decode = await loadDecoder();
  if (signal.aborted) return;
  const stream = await navigator.mediaDevices.getUserMedia({
    video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:720}}, audio:false
  });
  let timer;
  const stop = () => {
    clearTimeout(timer);
    stream.getTracks().forEach(track => track.stop());
    if (video.srcObject === stream) video.srcObject = null;
  };
  if (signal.aborted) return stop();
  signal.addEventListener('abort', stop, {once:true});
  video.srcObject = stream;
  await video.play();
  if (signal.aborted) return;

  const read = frameReader(decode);
  function scan() {
    if (signal.aborted) return;
    try {
      if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
        const result = read(video, video.videoWidth, video.videoHeight, 960);
        if (result) return onResult(result);
      }
      timer = setTimeout(scan, 150);
    } catch {
      onError();
    }
  }
  scan();
}

export async function readQrImage(file) {
  if (file.size > 15 * 1024 * 1024) throw new Error('Chọn ảnh QR có dung lượng tối đa 15 MB.');
  const decode = await loadDecoder();
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error('Không đọc được ảnh này. Hãy thử ảnh JPG hoặc PNG.'); });
    const result = frameReader(decode)(image, image.naturalWidth, image.naturalHeight, 1600);
    if (!result) throw new Error('Không tìm thấy mã QR trong ảnh. Hãy chọn ảnh rõ hơn.');
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}
