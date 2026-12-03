(() => {
  "use strict";

  const BUTTON_ID = "chat-direction-toggle";
  const DIRECTION_ATTRIBUTE = "data-chat-direction";
  const EDITOR_ATTRIBUTE = "data-chat-direction-editor";
  const ADD_BUTTON_SELECTOR =
    'button[data-testid="composer-plus-btn"], button[aria-label="Add files and more"]';
  const EDITOR_SELECTOR = [
    '#prompt-textarea[contenteditable="true"]',
    '[data-testid="prompt-textarea"][contenteditable="true"]',
    '[data-composer-markdown][contenteditable="true"]',
    '[data-lexical-editor="true"][contenteditable="true"][role="textbox"]',
    'textarea#prompt-textarea',
    'textarea[name="prompt-textarea"]'
  ].join(", ");
  const COMPOSER_FORM_SELECTOR = 'form[data-chatgpt-composer], form[data-type="unified-composer"]';
  const TEXTBOX_SELECTOR = '[role="textbox"][contenteditable]:not([contenteditable="false"])';
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

  let direction = "ltr";
  let mountScheduled = false;
  let activeEditor;

  function createLine(x1, x2, y) {
    const line = document.createElementNS(SVG_NAMESPACE, "line");
    line.setAttribute("x1", String(x1));
    line.setAttribute("x2", String(x2));
    line.setAttribute("y1", String(y));
    line.setAttribute("y2", String(y));
    return line;
  }

  function createIcon() {
    const svg = document.createElementNS(SVG_NAMESPACE, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("chat-direction-toggle__icon");

    for (const [length, y] of [[16, 5], [11, 9.5], [16, 14], [8, 18.5]]) {
      svg.append(createLine(4, 4 + length, y));
    }

    return svg;
  }

  function updateButton(button) {
    button.dataset.direction = direction;
    button.setAttribute("aria-pressed", String(direction === "rtl"));
    button.setAttribute(
      "aria-label",
      direction === "rtl"
        ? "Text direction: right to left"
        : "Text direction: left to right"
    );
  }

  function setDirection(nextDirection) {
    direction = nextDirection;
    document.documentElement.setAttribute(DIRECTION_ATTRIBUTE, direction);

    const button = document.getElementById(BUTTON_ID);
    if (button) updateButton(button);
  }

  function createButton() {
    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.className = "chat-direction-toggle";
    button.append(createIcon());
    updateButton(button);

    button.addEventListener("click", () => {
      setDirection(direction === "ltr" ? "rtl" : "ltr");
    });

    return button;
  }

  function findVisibleEditor(area, selector) {
    return Array.from(area.querySelectorAll(selector))
      .find((editor) => editor.getClientRects().length);
  }

  function findComposer() {
    for (const addButton of document.querySelectorAll(ADD_BUTTON_SELECTOR)) {
      if (!addButton.getClientRects().length) continue;

      // Find the smallest composer area shared by the attachment button and editor.
      for (let area = addButton.parentElement; area; area = area.parentElement) {
        if (area.matches('main, [role="main"], body')) break;
        const editor = findVisibleEditor(area, EDITOR_SELECTOR) ||
          findVisibleEditor(area, TEXTBOX_SELECTOR);
        if (editor) return { editor, addButton };
      }
    }

    // Some composer variants omit the attachment button.
    for (const editor of document.querySelectorAll(EDITOR_SELECTOR)) {
      if (!editor.getClientRects().length) continue;
      const form = editor.closest(COMPOSER_FORM_SELECTOR) ||
        (editor.id === "prompt-textarea" && editor.closest("form"));
      if (form) return { editor, form };
    }

    for (const form of document.querySelectorAll(COMPOSER_FORM_SELECTOR)) {
      const editor = findVisibleEditor(form, TEXTBOX_SELECTOR);
      if (editor) return { editor, form };
    }
  }

  function mountButton() {
    mountScheduled = false;
    const composer = findComposer();
    const editor = composer?.editor;

    if (activeEditor !== editor) {
      activeEditor?.removeAttribute(EDITOR_ATTRIBUTE);
      editor?.setAttribute(EDITOR_ATTRIBUTE, "");
      activeEditor = editor;
    }

    const existingButton = document.getElementById(BUTTON_ID);
    if (!composer) {
      existingButton?.remove();
      return;
    }

    const { addButton, form } = composer;
    if (addButton) {
      if (!existingButton || addButton.nextElementSibling !== existingButton) {
        addButton.after(existingButton || createButton());
      }
    } else if (existingButton?.parentElement !== form) {
      form.append(existingButton || createButton());
    }
  }

  function scheduleMount() {
    if (mountScheduled) return;
    mountScheduled = true;
    requestAnimationFrame(mountButton);
  }

  setDirection("ltr");
  scheduleMount();

  new MutationObserver(scheduleMount).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["contenteditable", "id", "role", "data-testid", "data-composer-markdown", "data-lexical-editor"]
  });
})();
