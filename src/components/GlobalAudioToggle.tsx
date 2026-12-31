import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume1, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface GlobalAudioToggleProps {
  muted: boolean;
  onToggleMute: () => void;
}

export function GlobalAudioToggle({ muted, onToggleMute }: GlobalAudioToggleProps) {
  const [open, setOpen] = useState(false);
  const [volume, setVolume] = useState(() => soundEngine.getVolume());
  const panelRef = useRef<HTMLDivElement>(null);

  // Sync volume from engine when mute changes
  useEffect(() => {
    if (!muted) {
      setVolume(soundEngine.getVolume());
    }
  }, [muted]);

  // Close panel on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    // Delay so the opening click doesn't immediately close
    const id = setTimeout(() => document.addEventListener('mousedown', handler), 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener('mousedown', handler);
    };
  }, [open]);

  const handleToggle = useCallback(() => {
    soundEngine.unlock();
    onToggleMute();
  }, [onToggleMute]);

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    setVolume(v);
    soundEngine.setVolume(v);
  }, []);

  const VolumeIcon = muted || volume === 0
    ? VolumeX
    : volume < 0.5
      ? Volume1
      : Volume2;

  return (
    <div
      ref={panelRef}
      className="pointer-events-auto fixed right-3 top-3 z-[100] flex items-center gap-2"
    >
      {open && (
        <div className="flex items-center gap-2 rounded-lg border border-[#d9b45a]/30 bg-[#1a1d24]/95 px-3 py-2 shadow-lg backdrop-blur-sm">
          <VolumeX className="h-3.5 w-3.5 text-[#8a8478]" />
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={volume}
            onChange={handleVolumeChange}
            className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-[#3a3d44] accent-[#d9b45a] [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#d9b45a]"
          />
          <Volume2 className="h-3.5 w-3.5 text-[#d9b45a]" />
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onContextMenu={(e) => {
          e.preventDefault();
          handleToggle();
        }}
        aria-label={muted ? 'Unmute audio' : 'Audio controls'}
        className="hud-btn rounded-lg border border-[#d9b45a]/30 bg-[#1a1d24]/90 p-2 text-[#d9b45a] shadow-lg backdrop-blur-sm hover:bg-white/10 cursor-pointer transition-colors"
        title={muted ? 'Sound off — click to expand controls, right-click to unmute' : 'Sound on — click to adjust volume'}
      >
        <VolumeIcon className="h-5 w-5" />
      </button>
    </div>
  );
}
