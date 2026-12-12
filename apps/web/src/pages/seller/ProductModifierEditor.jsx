import { useId } from 'react';
import { Layers3, Plus, Trash2 } from 'lucide-react';
import { modifierKinds, newModifierChoice, newModifierGroup } from './productModifiers';

const fieldClass = 'mt-1 block w-full min-w-0 rounded-lg border border-ui-outline bg-ui-panel px-3 py-2 text-base text-ui-text aria-invalid:border-ui-error-text';
const secondaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-full bg-ui-inset px-4 py-2 text-sm font-semibold text-ui-text hover:bg-ui-border';
const removeButtonClass = 'inline-flex items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-ui-error-text hover:bg-ui-error-bg';

function ModifierChoice({ choice, choiceIndex, currency, error, onChange, onRemove, onToggleDefault, baseId }) {
    const nameErrorId = `${baseId}-name-error`;
    const priceErrorId = `${baseId}-price-error`;

    return (
        <li className="grid min-w-0 gap-3 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,9rem)_auto] lg:items-start">
            <label className="min-w-0 text-sm font-medium">
                Choice {choiceIndex + 1}
                <input
                    id={`${baseId}-name`}
                    className={fieldClass}
                    value={choice.name}
                    onChange={event => onChange({ name: event.target.value })}
                    aria-invalid={Boolean(error?.name)}
                    aria-describedby={error?.name ? nameErrorId : undefined}
                    placeholder="e.g. Large"
                />
                {error?.name && <span id={nameErrorId} className="mt-1 block text-ui-error-text">{error.name}</span>}
            </label>
            <label className="min-w-0 text-sm font-medium">
                Added price ({currency})
                <input
                    className={fieldClass}
                    inputMode="decimal"
                    value={choice.price_delta}
                    placeholder="0"
                    onChange={event => onChange({ price_delta: event.target.value })}
                    aria-invalid={Boolean(error?.price)}
                    aria-describedby={error?.price ? priceErrorId : undefined}
                />
                {error?.price && <span id={priceErrorId} className="mt-1 block text-ui-error-text">{error.price}</span>}
            </label>
            <div className="flex flex-wrap items-center gap-x-2 lg:mt-5">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                    <input
                        type="checkbox"
                        checked={choice.is_default}
                        onChange={onToggleDefault}
                        className="size-4 shrink-0 accent-ui-primary"
                        aria-label={`Default for choice ${choiceIndex + 1}`}
                    />
                    Default
                </label>
                <button
                    type="button"
                    className={removeButtonClass}
                    onClick={onRemove}
                    aria-label={`Remove choice ${choiceIndex + 1}${choice.name ? `, ${choice.name}` : ''}`}
                >
                    <Trash2 size={16} />
                    <span className="lg:sr-only">Remove</span>
                </button>
            </div>
        </li>
    );
}

function ModifierGroup({ group, index, currency, error, onChange, onRemove }) {
    const groupId = useId();
    const multiple = group.type === 'multiple';
    const focusChoice = choice => requestAnimationFrame(() => document.getElementById(`${groupId}-${choice.id}-name`)?.focus());

    const updateChoice = (choiceIndex, changes) => {
        onChange({ choices: group.choices.map((choice, i) => i === choiceIndex ? { ...choice, ...changes } : choice) });
    };

    const toggleDefault = (choiceIndex, checked) => {
        const choices = group.choices.map((choice, i) => ({
            ...choice,
            is_default: i === choiceIndex ? checked : multiple && choice.is_default,
        }));
        onChange({ choices });
    };

    const changeType = (type) => {
        if (type === 'multiple') {
            onChange({ type });
            return;
        }

        const defaultIndex = group.choices.findIndex(choice => choice.is_default);
        const choices = group.choices.map((choice, i) => ({ ...choice, is_default: i === defaultIndex }));
        onChange({ type, choices });
    };

    const addChoice = () => {
        const choice = newModifierChoice();
        onChange({ choices: [...group.choices, choice] });
        focusChoice(choice);
    };

    const removeChoice = (choiceIndex) => {
        const choices = group.choices.filter((_, i) => i !== choiceIndex);
        onChange({ choices });
        const nextChoice = choices[Math.min(choiceIndex, choices.length - 1)];
        if (nextChoice) focusChoice(nextChoice);
        else requestAnimationFrame(() => document.getElementById(`${groupId}-add-choice`)?.focus());
    };

    return (
        <fieldset className="min-w-0 border-t border-ui-border pt-3 sm:pt-4" aria-describedby={error?.messages.length ? `${groupId}-errors` : undefined}>
            <legend className="sr-only">Group {index + 1}{group.title && `, ${group.title}`}</legend>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <h5 className="text-base font-semibold">{group.title.trim() || `Group ${index + 1}`}</h5>
                <button type="button" className={removeButtonClass} onClick={onRemove} aria-label={`Remove group ${index + 1}${group.title ? `, ${group.title}` : ''}`}>
                    <Trash2 size={16} /> Remove group
                </button>
            </div>
            {Boolean(error?.messages.length) && (
                <ul className="mb-3 list-disc space-y-1 rounded-lg bg-ui-error-bg py-2 pe-3 ps-8 text-sm text-ui-error-text" id={`${groupId}-errors`}>
                    {error.messages.map(message => <li key={message}>{message}</li>)}
                </ul>
            )}
            <div className="grid gap-x-4 gap-y-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
                <label className="min-w-0 text-sm font-medium">
                    Group name
                    <input
                        className={fieldClass}
                        aria-invalid={Boolean(error && !group.title.trim())}
                        value={group.title}
                        onChange={event => onChange({ title: event.target.value })}
                        placeholder="e.g. Choose your size"
                    />
                </label>
                <label className="min-w-0 text-sm font-medium">
                    Group category
                    <select className={fieldClass} value={group.kind} onChange={event => onChange({ kind: event.target.value })}>
                        <option value="">Uncategorized</option>
                        {modifierKinds.map(kind => <option key={kind.value} value={kind.value}>{kind.label}</option>)}
                        {group.kind && !modifierKinds.some(kind => kind.value === group.kind) && (
                            <option value={group.kind}>{group.kind}</option>
                        )}
                    </select>
                </label>
                <label className="min-w-0 text-sm font-medium">
                    Selection
                    <select className={fieldClass} value={group.type} onChange={event => changeType(event.target.value)}>
                        <option value="single">Single choice</option>
                        <option value="multiple">Multiple choices</option>
                    </select>
                </label>
                <label className="min-w-0 text-sm font-medium">
                    Requirement
                    <select className={fieldClass} value={group.required ? 'required' : 'optional'} onChange={event => {
                        const required = event.target.value === 'required';
                        onChange({ required, min_selection: required ? group.min_selection || 1 : '' });
                    }}>
                        <option value="optional">Optional</option>
                        <option value="required">Required</option>
                    </select>
                </label>
                {multiple && (
                    <>
                        <label className="min-w-0 text-sm font-medium">
                            Minimum choices
                            <input
                                className={`${fieldClass} disabled:border-ui-border disabled:bg-ui-inset disabled:text-ui-muted`}
                                inputMode="numeric"
                                value={group.required ? group.min_selection : '0'}
                                disabled={!group.required}
                                placeholder="1"
                                aria-describedby={`${groupId}-min-hint`}
                                onChange={event => onChange({ min_selection: event.target.value })}
                            />
                            <span id={`${groupId}-min-hint`} className="mt-1 block text-ui-muted">
                                {group.required ? 'Defaults to 1 for a required group.' : 'Optional groups allow 0 choices.'}
                            </span>
                        </label>
                        <label className="min-w-0 text-sm font-medium">
                            Maximum choices
                            <input
                                className={fieldClass}
                                inputMode="numeric"
                                value={group.max_selection}
                                onChange={event => onChange({ max_selection: event.target.value })}
                                placeholder="All choices"
                            />
                        </label>
                    </>
                )}
            </div>

            <div className="mt-5 border-t border-ui-border pt-4">
                <h6 className="font-semibold">Choices</h6>
                <p className="mt-1 text-sm text-ui-muted">
                    {multiple ? 'Defaults are preselected when an order starts.' : 'Choose one default to preselect it when an order starts.'}
                </p>
                <ul className="divide-y divide-ui-border">
                    {group.choices.map((choice, choiceIndex) => (
                        <ModifierChoice
                            key={choice.id}
                            baseId={`${groupId}-${choice.id}`}
                            choice={choice}
                            choiceIndex={choiceIndex}
                            currency={currency}
                            error={error?.choices[choiceIndex]}
                            onChange={changes => updateChoice(choiceIndex, changes)}
                            onRemove={() => removeChoice(choiceIndex)}
                            onToggleDefault={event => toggleDefault(choiceIndex, event.target.checked)}
                        />
                    ))}
                </ul>
                <button id={`${groupId}-add-choice`} type="button" className={secondaryButtonClass} onClick={addChoice}>
                    <Plus size={16} /> Add choice
                </button>
            </div>
        </fieldset>
    );
}

export default function ProductModifierEditor({ groups, currency, errors, saveError, onChange, errorRef }) {
    const titleId = useId();
    const addGroup = () => {
        const group = newModifierGroup();
        onChange([...groups, group]);
        requestAnimationFrame(() => {
            document.getElementById(`${titleId}-${group.id}`)?.querySelector('input')?.focus();
        });
    };

    return (
        <section aria-labelledby={titleId} className="my-6 min-w-0 space-y-4 border-t border-ui-border pt-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h4 id={titleId} className="flex items-center gap-2 text-lg font-semibold">
                        <Layers3 size={20} className="shrink-0 text-ui-info-text" /> Product options
                    </h4>
                    <p className="mt-1 max-w-[58ch] text-sm text-ui-muted">Add choices such as sizes, sides, and extras.</p>
                </div>
                <button id={`${titleId}-add-group`} type="button" className={secondaryButtonClass} onClick={addGroup}>
                    <Plus size={16} /> Add group
                </button>
            </div>

            {(errors.length > 0 || saveError) && (
                <p ref={errorRef} role="alert" tabIndex={-1} className="scroll-mt-24 rounded-lg bg-ui-error-bg px-3 py-2 text-sm font-semibold text-ui-error-text">
                    {saveError || 'Check the highlighted product options before saving.'}
                </p>
            )}

            {groups.map((group, index) => (
                <div key={group.id} id={`${titleId}-${group.id}`} className="min-w-0">
                    <ModifierGroup
                        group={group}
                        index={index}
                        currency={currency}
                        error={errors[index]}
                        onChange={changes => onChange(groups.map((item, i) => i === index ? { ...item, ...changes } : item))}
                        onRemove={() => {
                            onChange(groups.filter((_, i) => i !== index));
                            requestAnimationFrame(() => document.getElementById(`${titleId}-add-group`)?.focus());
                        }}
                    />
                </div>
            ))}
        </section>
    );
}
