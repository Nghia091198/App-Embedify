const INPUT_CLASS =
  'min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface px-3 py-1 text-sm font-semibold text-on-surface outline-none placeholder:font-normal placeholder:text-on-surface-variant focus:border-primary/40 focus:ring-2 focus:ring-primary/10';

interface BeginTitleEditArgs {
  label: HTMLElement;
  saveButton: HTMLElement | null;
  initial: string;
  placeholder: string;
  inputLabel: string;
  onCommit: (value: string) => void;
}

export function beginPreviewTitleEdit({
  label,
  saveButton,
  initial,
  placeholder,
  inputLabel,
  onCommit,
}: BeginTitleEditArgs): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = INPUT_CLASS;
  input.value = initial;
  input.placeholder = placeholder;
  input.setAttribute('aria-label', inputLabel);
  let finished = false;

  const isChanged = () => input.value.trim() !== initial.trim();
  const syncSaveButton = () => {
    if (saveButton) saveButton.style.display = isChanged() ? '' : 'none';
  };

  const finish = (commit: boolean) => {
    if (finished) return;
    finished = true;
    const value = input.value.trim();
    const changed = isChanged();
    saveButton?.removeEventListener('click', onSaveClick);
    if (saveButton) saveButton.style.display = 'none';
    input.replaceWith(label);
    if (commit && changed) onCommit(value);
  };

  function onSaveClick() {
    finish(true);
  }

  input.addEventListener('input', syncSaveButton);
  input.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener('blur', () => {
    if (!isChanged()) finish(false);
  });
  saveButton?.addEventListener('click', onSaveClick);

  label.replaceWith(input);
  syncSaveButton();
  input.focus();
  input.select();
  return input;
}
