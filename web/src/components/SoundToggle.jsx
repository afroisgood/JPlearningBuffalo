import { useSound } from "../lib/sound.js";
import Icon from "./Icon.jsx";

/** One-tap mute button for sound effects. */
export default function SoundToggle({ className = "" }) {
  const [on, toggle] = useSound();
  return (
    <button
      type="button"
      className={`sound-toggle ${on ? "" : "off"} ${className}`}
      onClick={toggle}
      aria-pressed={!on}
      aria-label={on ? "關閉音效" : "開啟音效"}
      title={on ? "關閉音效" : "開啟音效"}
      data-testid="sound-toggle"
    >
      <Icon name={on ? "sound" : "mute"} size={22} />
    </button>
  );
}
