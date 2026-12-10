import { useState } from 'react';
import {
  listOf,
  MAX_STEPS,
  quickDueOptions,
  type Repeat,
  type Step,
  type Task,
  type TaskList,
  type TaskPatch,
} from '@/core/model';
import {
  Button,
  Chip,
  CalendarIcon,
  CloseIcon,
  Field,
  IconButton,
  ListIcon,
  Select,
  StarIcon,
  TextArea,
  TextInput,
  TrashIcon,
} from '../primitives';
import { useT } from '../i18n';
import { Sheet } from '../sheet';
import { changedFields, formOf } from './formPatch';
import { ConfirmDelete } from './ConfirmDelete';
import { RemindField } from './RemindField';
import { RepeatFields } from './RepeatFields';
import { StepsField } from './StepsField';

interface Props {
  task: Task;
  lists: TaskList[];
  today: string;
  onSave: (patch: TaskPatch) => void;
  newId: () => string;
  onRemove: () => void;
  onClose: () => void;
}

/**
 * Details of one intention: a bottom sheet on phones, a centred card on wide screens. Saving an
 * empty title keeps the old one; clearing the date or notes removes them.
 */
export function DetailsSheet({ task, lists, today, onSave, newId, onRemove, onClose }: Props) {
  const t = useT();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes ?? '');
  const [due, setDue] = useState(task.due ?? '');
  const [dueTime, setDueTime] = useState(task.dueTime ?? '');
  const [remind, setRemind] = useState(task.remindBefore ?? 0);
  const [repeat, setRepeat] = useState<Repeat | ''>(task.repeat ?? '');
  const [every, setEvery] = useState(task.repeatEvery ?? 1);
  const [end, setEnd] = useState({ until: task.repeatUntil ?? '', times: task.repeatTimes ?? 0 });
  const [starred, setStarred] = useState(task.starred);
  const [steps, setSteps] = useState<Step[]>(task.steps ?? []);
  const [newStep, setNewStep] = useState('');
  const [confirming, setConfirming] = useState(false);
  // A task whose list was deleted shows as belonging to the main list, but keeps its listId
  // until the person picks another list (changedFields leaves it alone).
  const [listId, setListId] = useState(listOf(task, lists) ?? '');
  const [initial] = useState(() => formOf(task, lists));

  const addStep = () => {
    const text = newStep.trim();
    if (text === '' || steps.length >= MAX_STEPS) return;
    setSteps([...steps, { id: newId(), title: text, done: false }]);
    setNewStep('');
  };

  return (
    <Sheet
      label={t('details.title')}
      onClose={onClose}
      dock
      onSubmit={() => {
        // A step typed but not added yet is added on save, so it is never silently lost.
        const pending = newStep.trim();
        const all =
          pending !== '' && steps.length < MAX_STEPS
            ? [...steps, { id: newId(), title: pending, done: false }]
            : steps;
        const patch = changedFields(initial, {
          title,
          notes,
          due,
          dueTime,
          remind,
          repeat,
          every,
          ...end,
          steps: all,
          starred,
          listId,
        });
        if (Object.keys(patch).length > 0) onSave(patch);
        onClose();
      }}
    >
      <div className="sheet-head">
        <IconButton label={t('common.close')} onClick={onClose}>
          <CloseIcon />
        </IconButton>
        <button
          type="button"
          className={starred ? 'star on' : 'star'}
          aria-label={t('details.starred')}
          aria-pressed={starred}
          onClick={() => setStarred(!starred)}
        >
          <StarIcon on={starred} />
        </button>
      </div>

      <input
        className="sheet-title"
        aria-label={t('details.task')}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={1000}
        autoFocus
      />

      <div className="group">
        <Field label={t('details.notes')}>
          <TextArea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={20000}
          />
        </Field>
      </div>

      <div className="group">
        {lists.length > 0 && (
          <div className="group-row">
            <ListIcon />
            <Field label={t('details.list')}>
              <Select
                aria-label={t('details.list')}
                value={listId}
                onChange={(e) => setListId(e.target.value)}
              >
                <option value="">{t('view.main')}</option>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        <div className="group-row">
          <CalendarIcon />
          <Field label={t('details.due')}>
            <TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            <span className="chips" role="group" aria-label={t('details.quickDue')}>
              {quickDueOptions(today).map((o) => (
                <Chip key={o.value} pressed={due === o.value} onClick={() => setDue(o.value)}>
                  {t(`date.${o.key}`)}
                </Chip>
              ))}
              <Chip disabled={due === ''} onClick={() => setDue('')}>
                {t('details.noDate')}
              </Chip>
            </span>
          </Field>
        </div>

        <div className="field-row group-row flat">
          <Field label={t('details.time')}>
            <TextInput
              type="time"
              value={due === '' ? '' : dueTime}
              disabled={due === ''}
              onChange={(e) => setDueTime(e.target.value)}
            />
          </Field>
          {due !== '' && dueTime !== '' && <RemindField value={remind} onChange={setRemind} />}

          <RepeatFields
            disabled={due === ''}
            repeat={repeat}
            every={every}
            due={due}
            end={end}
            onEnd={setEnd}
            onRepeat={setRepeat}
            onEvery={setEvery}
          />
        </div>
      </div>

      <StepsField
        steps={steps}
        onChange={setSteps}
        draft={newStep}
        onDraft={setNewStep}
        onAdd={addStep}
      />

      {confirming ? (
        <div className="sticky-actions">
          <ConfirmDelete onConfirm={onRemove} onCancel={() => setConfirming(false)} />
        </div>
      ) : (
        <div className="actions sticky-actions">
          <IconButton
            label={t('details.delete')}
            className="danger-icon"
            onClick={() => setConfirming(true)}
          >
            <TrashIcon />
          </IconButton>
          <span className="spacer" />
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="primary">
            {t('common.save')}
          </Button>
        </div>
      )}
    </Sheet>
  );
}
