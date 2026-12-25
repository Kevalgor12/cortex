import { useState } from 'react';

import { isMuted, setMuted, sfx } from '../../lib/feedback';

import { SoundOffIcon, SoundOnIcon } from '../icons';
import './SoundToggle.scss';

export default function SoundToggle() {
  const [muted, setLocal] = useState(isMuted);

  const toggle = () => {
    const next = !muted;
    setMuted(next);
    setLocal(next);
    if (!next) sfx.tap();
  };

  return (
    <button
      type="button"
      className={`sound-toggle${muted ? ' is-muted' : ''}`}
      onClick={toggle}
      aria-pressed={!muted}
      aria-label="Sound"
      title={muted ? 'Turn sound on' : 'Turn sound off'}
    >
      {muted ? <SoundOffIcon /> : <SoundOnIcon />}
    </button>
  );
}
