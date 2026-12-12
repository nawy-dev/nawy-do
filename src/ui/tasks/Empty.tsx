import { Illustration, type IllustrationName } from '../illustrations';
import { useT } from '../i18n';
import { Button } from '../primitives';

interface EmptyProps {
  kind: IllustrationName;
  text: string;
  sub?: string;
  /** Where adding makes sense: a button under the words. */
  onAdd?: (() => void) | undefined;
}

/** An empty view: a drawing, the words, and (where adding makes sense) a button to add. */
export function Empty({ kind, text, sub, onAdd }: EmptyProps) {
  const t = useT();
  return (
    <div className={kind === 'done' ? 'empty cleared' : 'empty'}>
      <Illustration name={kind} />
      <p className={sub ? 'empty-title' : undefined}>{text}</p>
      {sub && <p>{sub}</p>}
      {onAdd && (
        <Button variant="primary" onClick={onAdd}>
          {t('empty.add')}
        </Button>
      )}
    </div>
  );
}
