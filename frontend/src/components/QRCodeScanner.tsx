import React from 'react';
import { QrCode, Wifi, WifiOff, Loader2 } from 'lucide-react';

interface QRCodeScannerProps {
  connection: {
    status: 'DISCONNECTED' | 'INITIALIZING' | 'QR_READY' | 'CONNECTED';
    qr: string;
  };
}

export const QRCodeScanner: React.FC<QRCodeScannerProps> = ({ connection }) => {
  const { status, qr } = connection;

  return (
    <div className="glass-panel rounded-2xl p-8 flex flex-col items-center justify-center text-center relative overflow-hidden h-[380px]">
      {/* Decorative Glow */}
      <div className="absolute -right-20 -top-20 w-48 h-48 bg-accent-blue/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -left-20 -bottom-20 w-48 h-48 bg-accent-purple/10 rounded-full blur-3xl pointer-events-none" />

      {status === 'DISCONNECTED' && (
        <div className="flex flex-col items-center animate-fade-in">
          <div className="p-4 bg-red-500/10 rounded-full text-red-500 mb-4 ring-8 ring-red-500/5">
            <WifiOff size={40} />
          </div>
          <h3 className="text-xl font-bold font-['Outfit'] text-red-400 mb-2">Disconnected</h3>
          <p className="text-gray-400 text-sm max-w-xs">
            The WhatsApp client is currently offline. Hit resume or check backend server logs.
          </p>
        </div>
      )}

      {status === 'INITIALIZING' && (
        <div className="flex flex-col items-center">
          <Loader2 size={40} className="text-accent-blue animate-spin mb-4" />
          <h3 className="text-xl font-bold font-['Outfit'] text-blue-400 mb-2">Booting Headless Browser</h3>
          <p className="text-gray-400 text-sm max-w-xs">
            Puppeteer is starting up. This may take a few seconds...
          </p>
        </div>
      )}

      {status === 'QR_READY' && (
        <div className="flex flex-col items-center animate-fade-in w-full">
          <div className="p-3 bg-accent-purple/10 rounded-full text-accent-purple mb-4">
            <QrCode size={28} />
          </div>
          <h3 className="text-xl font-bold font-['Outfit'] text-purple-300 mb-2">Scan QR Code</h3>
          <p className="text-gray-400 text-xs mb-4 max-w-xs">
            Open WhatsApp on your phone &rarr; Linked Devices &rarr; Link a Device.
          </p>
          
          <div className="bg-white p-3 rounded-xl shadow-lg ring-4 ring-accent-purple/20 animate-pulse-subtle">
            {qr ? (
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&color=050508&data=${encodeURIComponent(qr)}`}
                alt="WhatsApp QR Code"
                className="w-[180px] h-[180px]"
              />
            ) : (
              <div className="w-[180px] h-[180px] flex items-center justify-center text-gray-500 text-sm">
                Generating QR...
              </div>
            )}
          </div>
        </div>
      )}

      {status === 'CONNECTED' && (
        <div className="flex flex-col items-center animate-fade-in">
          <div className="p-4 bg-accent-green/10 rounded-full text-accent-green mb-4 ring-8 ring-accent-green/5 animate-bounce-subtle">
            <Wifi size={40} />
          </div>
          <h3 className="text-xl font-bold font-['Outfit'] text-accent-green mb-2">Connected</h3>
          <p className="text-gray-300 text-sm font-medium">Abhi AI is Active</p>
          <p className="text-gray-500 text-xs mt-1 max-w-xs">
            Scanning messages, analyzing conversations, and running clone actions.
          </p>
        </div>
      )}
    </div>
  );
};
