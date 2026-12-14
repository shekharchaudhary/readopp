import { ART_POSTERS, TYPE_POSTERS, POSTER_IDS, type SocialTemplate } from "@/lib/shared/socialTemplates";

const options = [
  { id: undefined, label: "Auto", hint: "Match the design to your source" },
  { id: "instagram-carousel", label: "Instagram", hint: "Square carousel", ratio: "1:1" },
  { id: "tiktok-story", label: "TikTok", hint: "Vertical story", ratio: "9:16" },
] as const;

function FormatMark({ id }: { id?: SocialTemplate }) {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none">
      {id === "instagram-carousel" ? (
        <g stroke="currentColor" strokeWidth="2.3">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
          <circle cx="12" cy="12" r="4.4" />
          <circle cx="17.8" cy="6.5" r="1.3" stroke="none" fill="currentColor" />
        </g>
      ) : id === "tiktok-story" ? (
        <path fill="currentColor" d="M13 2h4a5 5 0 0 0 5 5v4a9 9 0 0 1-5-1.52V16a7 7 0 1 1-7-7h1v4.2A3 3 0 1 0 13 16Z" />
      ) : (
        <path fill="currentColor" d="M10 2c1 7 2 9 9 10-7 1-8 3-9 10-1-7-2-9-9-10 7-1 8-3 9-10Zm9-2 1.2 3.8L24 5l-3.8 1.2L19 10l-1.2-3.8L14 5l3.8-1.2Z" />
      )}
    </svg>
  );
}

export function StoryFormatPicker({ value, disabled, onChange }: {
  value?: SocialTemplate;
  disabled: boolean;
  onChange: (id?: SocialTemplate) => void;
}) {
  const [platform, style] = value?.split("-") ?? [];
  function selectPlatform(id?: SocialTemplate) {
    const next = id?.split("-")[0];
    const paired = POSTER_IDS.find(key => key === next + "-" + style);
    onChange(paired ?? id);
  }
  return (
    <div className="space-y-2">
      <div className="story-format" role="group" aria-label="Story template">
        <span className="text-xs font-medium text-ink-soft">Template</span>
        <div className="story-format-options">
          {options.map(option => (
            <button key={option.label} type="button" title={option.hint} disabled={disabled}
              data-format={option.id} aria-label={option.label} aria-pressed={platform === option.id?.split("-")[0]} onClick={() => selectPlatform(option.id)}>
              <FormatMark id={option.id} />
              {option.label}
              {option.id && <span className="format-ratio">{option.ratio}</span>}
            </button>
          ))}
        </div>
      </div>
      {value && (
        <label className="flex items-center gap-3 text-xs font-medium text-ink-soft">
          Post style
          <select value={value} disabled={disabled} onChange={e => onChange(e.target.value as SocialTemplate)}
            className="min-w-0 flex-1 rounded-lg border border-paper-line bg-surface px-3 py-2 text-sm text-ink">
            {platform === "instagram"
              ? <option value="instagram-carousel">Instagram Carousel</option>
              : <option value="tiktok-story">TikTok Story</option>}
            {[ART_POSTERS, TYPE_POSTERS].map(group => (
              <optgroup key={Object.keys(group)[0]} label={group === ART_POSTERS ? "Artwork" : "Typography"}>
                {Object.entries(group).map(([key, name]) => <option key={key} value={platform + "-" + key}>{name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
