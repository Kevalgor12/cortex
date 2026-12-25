import { useState } from 'react';

import EditorialModal from '../EditorialModal/EditorialModal';
import { HelpIcon } from '../icons';
import './RulesButton.scss';

interface RulesButtonProps {
  title: string;
  rules: string[];
}

// "How to play" button that opens the puzzle's rules in a dialog.
export default function RulesButton({ title, rules }: RulesButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="rules-btn"
        onClick={() => setOpen(true)}
        aria-label="How to play"
        title="How to play"
      >
        <HelpIcon />
      </button>

      {open && (
        <EditorialModal
          eyebrow="PUZZLE RULES"
          title={title}
          onClose={() => setOpen(false)}
        >
          <ul className="rules-modal__list">
            {rules.map((rule, idx) => (
              <li key={rule}>
                <span className="rules-modal__num">{idx + 1}</span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </EditorialModal>
      )}
    </>
  );
}
