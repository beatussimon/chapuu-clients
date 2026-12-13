export function categoryScrollState({ clientWidth, scrollWidth, scrollLeft }) {
    // Leave overlap between pages so the two 44px arrows never hide a whole category.
    const step = Math.min(clientWidth * 0.8, Math.max(1, clientWidth - 88));
    return {
        previous: scrollLeft > 2,
        next: scrollWidth - clientWidth - scrollLeft > 2,
        step,
    };
}
