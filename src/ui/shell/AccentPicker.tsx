import { useState } from 'react';
import { ACCENTS, loadAccent, setAccent } from '../accent';
import { useI18n } from '../i18n';

/** The accent colour as a row of round swatches (a radio group). */
export function AccentPicker() {
  const { t } = useI18n();
  const [accent, setState] = useState(loadAccent);
  return (
    <div className="setting">
      <p className="setting-label">{t('drawer.accent')}</p>
      <div className="swatches" role="radiogroup" aria-label={t('drawer.accent')}>
        {ACCENTS.map((a) => (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={a === accent}
            aria-label={t(`accent.${a}`)}
            title={t(`accent.${a}`)}
            className="swatch"
            data-accent={a}
            onClick={() => {
              setState(a);
              setAccent(a);
            }}
          />
        ))}
      </div>
    </div>
  );
}
