export const modifierKinds = [
    { value: 'variation', label: 'Variation' },
    { value: 'preparation', label: 'Preparation' },
    { value: 'seasoning', label: 'Seasoning' },
    { value: 'side', label: 'Side' },
    { value: 'extra', label: 'Extra' },
];

function newId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function newModifierChoice() {
    return { id: newId(), name: '', price_delta: '', is_default: false };
}

export function newModifierGroup() {
    return {
        id: newId(),
        title: '',
        kind: 'variation',
        type: 'single',
        required: false,
        min_selection: '',
        max_selection: '',
        choices: [newModifierChoice()],
    };
}

export function createModifierDraft(options) {
    if (!Array.isArray(options)) return [];
    return options.map(group => ({
        ...group,
        id: group?.id || newId(),
        title: String(group?.title ?? ''),
        kind: group?.kind ?? '',
        type: group?.type ?? 'single',
        required: Boolean(group?.required || Number(group?.min_selection) > 0),
        min_selection: group?.min_selection ?? '',
        max_selection: group?.max_selection ?? '',
        choices: Array.isArray(group?.choices)
            ? group.choices.map(choice => ({
                ...choice,
                id: choice?.id || newId(),
                name: choice?.name ?? '',
                price_delta: choice?.price_delta ?? '',
                is_default: Boolean(choice?.is_default),
            }))
            : [],
    }));
}

function isWholeNumber(value) {
    return /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value));
}

export function prepareProductModifiers(groups) {
    const errors = [];
    const options = groups.map((group, index) => {
        const messages = [];
        const title = String(group.title).trim();
        if (!title) messages.push('Enter a group name.');
        if (title.length > 140) messages.push('Use up to 140 characters for the group name.');
        if (index >= 20) messages.push('A product can have up to 20 groups.');
        if (group.choices.length > 40) messages.push('A group can have up to 40 choices.');
        if (!group.choices.length) messages.push('Add at least one choice.');

        const { kind, min_selection, max_selection, ...savedGroup } = group;
        const required = Boolean(group.required);
        const multiple = group.type === 'multiple';
        const min = required ? Number(min_selection || 1) : 0;
        const max = max_selection === '' ? group.choices.length : Number(max_selection);

        if (multiple && required && (!isWholeNumber(min_selection || 1) || min < 1)) {
            messages.push('Enter a minimum of at least one choice for a required group.');
        }
        if (multiple && max_selection !== '' && (!isWholeNumber(max_selection) || max < 1 || max > group.choices.length)) {
            messages.push('Set the maximum between one and the number of choices, or leave it blank.');
        }
        if (multiple && min > max) messages.push('The minimum must be less than or equal to the maximum.');

        const defaultCount = group.choices.filter(choice => choice.is_default).length;
        if (defaultCount > (multiple ? max : 1)) messages.push('Remove defaults so they fit within the selection limit.');

        const choiceErrors = [];
        const choices = group.choices.map((choice, choiceIndex) => {
            const name = String(choice.name).trim();
            const amount = String(choice.price_delta).trim();
            const price = Number(amount || '0');
            const nameError = !name ? 'Enter a choice name.' : name.length > 140 ? 'Use up to 140 characters.' : '';
            const priceError = (amount && !/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(amount)) || !Number.isFinite(price) || price > 99999999.99
                ? 'Enter a price from 0 to 99,999,999.99 with up to two decimal places.'
                : '';
            if (nameError || priceError) choiceErrors[choiceIndex] = { name: nameError, price: priceError };
            return { ...choice, name, price_delta: price, is_default: Boolean(choice.is_default) };
        });
        if (messages.length || choiceErrors.length) errors[index] = { messages, choices: choiceErrors };

        return {
            ...savedGroup,
            title,
            required,
            ...(kind ? { kind } : {}),
            ...(multiple ? { min_selection: min } : {}),
            ...(multiple && max_selection !== '' ? { max_selection: max } : {}),
            choices,
        };
    });

    return { options, errors };
}
