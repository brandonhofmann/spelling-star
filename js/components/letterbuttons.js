export function renderLetterButtons(container, { onTap, disabled = new Set(), highlighted = new Set(), subset = null }) {
  const letters = subset
    ? [...subset].sort()
    : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  const html = `
    <div class="letter-grid${subset ? ' letter-grid-small' : ''}">
      ${letters.map(l => {
        const isDisabled = disabled.has(l);
        const isHighlighted = highlighted.has(l);
        return `<button class="letter-btn${isDisabled ? ' letter-btn-disabled' : ''}${isHighlighted ? ' letter-btn-highlighted' : ''}"
          data-letter="${l}" ${isDisabled ? 'disabled' : ''}>${l}</button>`;
      }).join('')}
    </div>
  `;

  container.innerHTML = html;

  container.querySelectorAll('.letter-btn:not(.letter-btn-disabled)').forEach(btn => {
    btn.addEventListener('click', () => onTap(btn.dataset.letter));
  });
}
