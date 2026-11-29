import { useEffect, useState } from 'react';
import QR from 'qrcode';

interface QRCodeProps {
  value: string;
  size?: number;
}

export default function QRCode({ value, size = 150 }: QRCodeProps) {
  const [url, setUrl] = useState('');

  useEffect(() => {
    let active = true;
    QR.toDataURL(value, { width: size, margin: 4, errorCorrectionLevel: 'M' }).then(data => { if (active) setUrl(data); });
    return () => { active = false; };
  }, [value, size]);

  return (
    <div className="glass p-3 rounded-2xl inline-block shadow-2xl">
      {url ? (
        <img src={url} alt="QR Code" width={size} height={size} className="rounded-lg" />
      ) : (
        <div style={{ width: size, height: size }} className="bg-white/5 animate-pulse rounded-lg" />
      )}
    </div>
  );
}
