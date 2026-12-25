import type { Achievement } from '../../data/achievements';

import './UnlockList.scss';

// Freshly unlocked achievements, shown on both kinds of result card.
export default function UnlockList({ unlocked }: { unlocked: Achievement[] }) {
  if (unlocked.length === 0) return null;

  return (
    <div className="unlocks">
      {unlocked.map(({ id, name, icon: Icon }) => (
        <div className="unlocks__item" key={id}>
          <span className="unlocks__icon">
            <Icon />
          </span>
          <span className="unlocks__text">
            <span className="unlocks__eyebrow">Achievement unlocked</span>
            <span className="unlocks__name">{name}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
