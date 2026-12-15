export interface SmartPositionResult {
  x: number;
  y: number;
  originX: 'left' | 'right';
  originY: 'top' | 'bottom';
  maxHeight: number;
}

/**
 * Calculates dynamic coordinates for WhatsApp Web context menus.
 * Automatically flips upward if space below cursor is insufficient (e.g. < 25vh),
 * flips downward if space above is insufficient, and clamps strictly within viewport bounds.
 */
export function calculateSmartMenuPosition(
  cursorX: number,
  cursorY: number,
  menuWidth: number,
  menuHeight: number,
  padding: number = 10
): SmartPositionResult {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  // Max height allowed within current screen bounds with safe padding
  const maxHeight = Math.max(120, vh - 2 * padding);
  const effectiveHeight = Math.min(menuHeight, maxHeight);
  const effectiveWidth = Math.min(menuWidth, vw - 2 * padding);

  // Available vertical space
  const spaceBelow = Math.max(0, vh - cursorY - padding);
  const spaceAbove = Math.max(0, cursorY - padding);

  let y = cursorY;
  let originY: 'top' | 'bottom' = 'top';

  if (spaceBelow >= effectiveHeight) {
    // 1. Ample room below cursor -> open downwards
    y = cursorY;
    originY = 'top';
  } else if (spaceAbove >= effectiveHeight) {
    // 2. Insufficient room below, but fits above -> flip upwards!
    y = cursorY - effectiveHeight;
    originY = 'bottom';
  } else {
    // 3. Constrained in both directions: place on the side with more space and clamp
    if (spaceAbove > spaceBelow) {
      y = Math.max(padding, cursorY - effectiveHeight);
      originY = 'bottom';
    } else {
      y = Math.min(cursorY, Math.max(padding, vh - effectiveHeight - padding));
      originY = 'top';
    }
  }

  // Clamping vertical bounds
  if (y < padding) {
    y = padding;
  }
  if (y + effectiveHeight > vh - padding) {
    y = Math.max(padding, vh - effectiveHeight - padding);
  }

  // Available horizontal space
  const spaceRight = Math.max(0, vw - cursorX - padding);
  const spaceLeft = Math.max(0, cursorX - padding);

  let x = cursorX;
  let originX: 'left' | 'right' = 'left';

  if (spaceRight >= effectiveWidth) {
    // Fits to the right of cursor
    x = cursorX;
    originX = 'left';
  } else if (spaceLeft >= effectiveWidth) {
    // Flip to the left of cursor
    x = cursorX - effectiveWidth;
    originX = 'right';
  } else {
    // Place where there is more space and clamp
    x = Math.max(padding, Math.min(cursorX, vw - effectiveWidth - padding));
    originX = spaceLeft > spaceRight ? 'right' : 'left';
  }

  // Clamping horizontal bounds
  if (x < padding) {
    x = padding;
  }
  if (x + effectiveWidth > vw - padding) {
    x = Math.max(padding, vw - effectiveWidth - padding);
  }

  return {
    x: Math.round(x),
    y: Math.round(y),
    originX,
    originY,
    maxHeight: Math.round(maxHeight),
  };
}
