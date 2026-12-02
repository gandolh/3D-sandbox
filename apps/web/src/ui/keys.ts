export interface KeyRow {
  keys: string;
  does: string;
}

export interface KeyArea {
  id: string;
  title: string;
  rows: readonly KeyRow[];
}

export const KEY_AREAS: readonly KeyArea[] = [
  {
    id: "3d",
    title: "3D view",
    rows: [
      { keys: "W", does: "Move forward" },
      { keys: "S", does: "Move back" },
      { keys: "A", does: "Move left" },
      { keys: "D", does: "Move right" },
      { keys: "Space", does: "Up" },
      { keys: "E", does: "Up" },
      { keys: "Ctrl", does: "Down" },
      { keys: "Q", does: "Down" },
      { keys: "Shift", does: "Faster" },
      { keys: "G", does: "Gravity on or off" },
      { keys: "Ctrl+W", does: "Closes the browser tab" },
      { keys: "Left-drag", does: "Turn the view" },
      { keys: "Right-drag", does: "Pan" },
      { keys: "Wheel", does: "Move along the view" },
      { keys: "Click", does: "Select" },
      { keys: "Drag an arrow", does: "Move the selection" },
      { keys: "One finger", does: "Turn the view" },
      { keys: "Two fingers", does: "Pan and move along" },
      { keys: "Tap", does: "Select" },
    ],
  },
  {
    id: "walk",
    title: "Walk mode",
    rows: [
      { keys: "Space", does: "Jump" },
      { keys: "Ctrl", does: "Crouch" },
      { keys: "Shift", does: "Faster" },
      { keys: "E", does: "No effect" },
      { keys: "Q", does: "No effect" },
      { keys: "G", does: "Back to flying" },
    ],
  },
  {
    id: "plan",
    title: "Plan view",
    rows: [
      { keys: "Wheel", does: "Zoom" },
      { keys: "Space+drag", does: "Pan" },
      { keys: "Middle-drag", does: "Pan" },
      { keys: "Click", does: "Select or place, by tool" },
      { keys: "Drag a wall end", does: "Move the corner" },
      { keys: "Delete", does: "Delete the selection" },
      { keys: "Backspace", does: "Delete the selection" },
      { keys: "Escape", does: "Stop drawing, back to Select" },
      { keys: "Enter", does: "End the wall, or place a typed point" },
      { keys: "Double-click", does: "End the wall" },
      { keys: "Right-click", does: "End the wall" },
      { keys: "Shift", does: "Keep the wall straight" },
      { keys: "0-9 . ,", does: "Type a length" },
      { keys: "Tab", does: "Length or bearing" },
    ],
  },
  {
    id: "tree",
    title: "Scene tree",
    rows: [
      { keys: "Arrow Down", does: "Next item" },
      { keys: "Arrow Up", does: "Previous item" },
      { keys: "Home", does: "First item" },
      { keys: "End", does: "Last item" },
      { keys: "Enter", does: "Select" },
      { keys: "Space", does: "Select" },
    ],
  },
  {
    id: "all",
    title: "Everywhere",
    rows: [
      { keys: "?", does: "Open this manual" },
      { keys: "Ctrl+Z", does: "Undo" },
      { keys: "Ctrl+Shift+Z", does: "Redo" },
      { keys: "Ctrl+Y", does: "Redo" },
      { keys: "Escape", does: "Stop the render, close a dialog" },
    ],
  },
];
