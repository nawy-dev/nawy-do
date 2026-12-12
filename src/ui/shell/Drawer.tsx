import { useEffect, useState, type ReactNode } from 'react';
import { cheer, loadCelebrate, setCelebrate } from '../celebrate';
import { useI18n, LANGS, type Lang } from '../i18n';
import {
  ArchiveIcon,
  BellIcon,
  CloseIcon,
  DataIcon,
  IconButton,
  LanguageIcon,
  PlusIcon,
  StatsIcon,
  TrashIcon,
} from '../primitives';
import { AccentPicker } from './AccentPicker';
import { FONT_SIZES, loadFontSize, setFontSize } from '../fontSize';
import { loadTheme, setTheme, THEMES } from '../theme';
import { useBackClose } from '../sheet/useBackClose';
import { useDrawerSwipe } from '../sheet/useDrawerSwipe';
import { useFocusTrap } from '../sheet/useFocusTrap';

/** The sheets the menu opens besides «بياناتي». */
export type MenuSheet = 'stats' | 'archive' | 'trash';

interface Props {
  onClose: () => void;
  onData: () => void;
  /** Opens one of the other sheets behind the menu. */
  onOpen: (sheet: MenuSheet) => void;
  /** How many tasks the archive holds, and how many deleted ones the trash holds. */
  counts: { archive: number; trash: number };
  /** What the browser currently lets the app offer: each is present only while it applies. */
  offers: Offers;
}

export interface Offers {
  /** The browser offers to install the app. */
  onInstall?: (() => void) | undefined;
  /** Due-time alerts can be turned on (permission not yet asked). */
  onAlerts?: (() => void) | undefined;
}

/** One choice out of a few, as a row of buttons (a radio group). */
function Segmented<V extends string>(p: {
  label: string;
  icon?: ReactNode;
  value: V;
  options: { value: V; text: string }[];
  onChange: (value: V) => void;
}) {
  return (
    <div className="setting">
      <p className="setting-label">
        {p.icon}
        {p.label}
      </p>
      <div className="segmented" role="radiogroup" aria-label={p.label}>
        {p.options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === p.value}
            className={o.value === p.value ? 'on' : undefined}
            onClick={() => p.onChange(o.value)}
          >
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

const NAMES: Record<Lang, string> = { ar: 'العربية', en: 'English' };

/** The side menu: settings and data (the lists themselves are the tabs). */
export function Drawer({ onClose, onData, onOpen, counts, offers }: Props) {
  const { t, num, lang, setLang } = useI18n();
  const [theme, setThemeState] = useState(loadTheme);
  const [font, setFontState] = useState(loadFontSize);
  const [celebrating, setCelebrating] = useState(loadCelebrate);
  useBackClose(onClose);
  const trap = useFocusTrap<HTMLDivElement>();
  useDrawerSwipe(trap.ref, onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pick = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <div className="backdrop drawer-backdrop" onClick={onClose}>
      <div
        ref={trap.ref}
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={t('menu.drawer')}
        tabIndex={-1}
        onKeyDown={trap.onKeyDown}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <p className="brand">{t('app.name')}</p>
          <IconButton label={t('common.close')} onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </div>
        <p className="drawer-section">{t('drawer.settings')}</p>
        <Segmented
          label={t('drawer.theme')}
          value={theme}
          options={THEMES.map((v) => ({ value: v, text: t(`theme.${v}`) }))}
          onChange={(v) => {
            setThemeState(v);
            setTheme(v);
          }}
        />
        <AccentPicker />
        <Segmented
          label={t('drawer.font')}
          value={font}
          options={FONT_SIZES.map((v) => ({ value: v, text: t(`font.${v}`) }))}
          onChange={(v) => {
            setFontState(v);
            setFontSize(v);
          }}
        />
        {setLang && (
          <Segmented
            label={t('drawer.language')}
            icon={<LanguageIcon />}
            value={lang}
            options={LANGS.map((l) => ({ value: l, text: NAMES[l] }))}
            onChange={(l) => {
              setLang(l);
              onClose();
            }}
          />
        )}
        <Segmented
          label={t('drawer.celebrate')}
          value={celebrating ? 'on' : 'off'}
          options={[
            { value: 'on', text: t('drawer.on') },
            { value: 'off', text: t('drawer.off') },
          ]}
          onChange={(v) => {
            setCelebrating(v === 'on');
            setCelebrate(v === 'on');
            if (v === 'on') cheer('done'); // lets the person hear what they just turned on
          }}
        />
        <p className="drawer-section">{t('drawer.data')}</p>
        <button type="button" className="drawer-item" onClick={pick(() => onOpen('stats'))}>
          <StatsIcon />
          {t('menu.stats')}
        </button>
        <button type="button" className="drawer-item" onClick={pick(onData)}>
          <DataIcon />
          {t('menu.data')}
        </button>
        <button type="button" className="drawer-item" onClick={pick(() => onOpen('archive'))}>
          <ArchiveIcon />
          {t('menu.archive')}
          {counts.archive > 0 && <span className="drawer-count">{num(counts.archive)}</span>}
        </button>
        <button type="button" className="drawer-item" onClick={pick(() => onOpen('trash'))}>
          <TrashIcon />
          {t('menu.trash')}
          {counts.trash > 0 && <span className="drawer-count">{num(counts.trash)}</span>}
        </button>
        {offers.onAlerts && (
          <button type="button" className="drawer-item" onClick={pick(offers.onAlerts)}>
            <BellIcon />
            {t('menu.alerts')}
          </button>
        )}
        {offers.onInstall && (
          <button type="button" className="drawer-item" onClick={pick(offers.onInstall)}>
            <PlusIcon />
            {t('menu.install')}
          </button>
        )}
        <p className="drawer-foot">{t('drawer.footer')}</p>
      </div>
    </div>
  );
}
