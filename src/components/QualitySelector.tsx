import { QUALITY_PRESETS, QualityLevel } from '../game/types';

interface QualitySelectorProps {
  currentQuality: QualityLevel;
  onQualityChange: (quality: QualityLevel) => void;
}

export function QualitySelector({ currentQuality, onQualityChange }: QualitySelectorProps) {
  const qualities: QualityLevel[] = ['potato', 'low', 'medium', 'epic'];

  return (
    <div className="flex flex-col gap-2">
      <div className="text-xs font-semibold text-[#d9b45a] uppercase tracking-wider mb-1">
        Graphics Quality
      </div>
      <div className="grid grid-cols-2 gap-2">
        {qualities.map((q) => {
          const preset = QUALITY_PRESETS[q];
          const isSelected = currentQuality === q;
          return (
            <button
              key={q}
              onClick={() => onQualityChange(q)}
              className={`
                relative px-3 py-2 rounded-lg border-2 transition-all duration-200
                ${isSelected
                  ? 'border-[#d9b45a] bg-[#d9b45a]/20 text-[#f4efe3] shadow-lg shadow-[#d9b45a]/20'
                  : 'border-[#3a3d44] bg-[#1a1d24]/60 text-[#8a8478] hover:border-[#d9b45a]/50 hover:bg-[#1a1d24]/80'
                }
                cursor-pointer text-left
              `}
            >
              <div className={`text-sm font-bold ${isSelected ? 'text-[#d9b45a]' : ''}`}>
                {preset.name}
              </div>
              <div className="text-xs opacity-70 mt-0.5">
                {preset.description}
              </div>
              {isSelected && (
                <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#d9b45a]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
