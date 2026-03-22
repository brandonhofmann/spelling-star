const EXPRESSIONS = {
  happy: { eyes: '◕', mouth: '‿', wand: true, sparkle: true },
  excited: { eyes: '★', mouth: 'D', wand: true, sparkle: true },
  sad: { eyes: '◕', mouth: '︵', wand: false, sparkle: false },
  encouraging: { eyes: '◕', mouth: '‿', wand: true, sparkle: false },
};

export function renderMascot(expression = 'happy', size = 120) {
  const expr = EXPRESSIONS[expression] || EXPRESSIONS.happy;
  const sparkles = expr.sparkle ? `
    <div class="mascot-sparkle mascot-sparkle-1">✦</div>
    <div class="mascot-sparkle mascot-sparkle-2">✦</div>
    <div class="mascot-sparkle mascot-sparkle-3">✧</div>
  ` : '';
  const wand = expr.wand ? `<div class="mascot-wand">✨</div>` : '';
  return `
    <div class="mascot" style="--mascot-size: ${size}px;">
      ${sparkles}
      <div class="mascot-body">
        <div class="mascot-face">
          <div class="mascot-eyes">
            <span class="mascot-eye">${expr.eyes}</span>
            <span class="mascot-eye">${expr.eyes}</span>
          </div>
          <div class="mascot-mouth">${expr.mouth === 'D' ? '😄' : expr.mouth}</div>
        </div>
      </div>
      ${wand}
    </div>
  `;
}

export function renderMascotMessage(text) {
  return `<div class="mascot-speech">${text}</div>`;
}
