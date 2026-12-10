export function aiButton(label) {
  return `<button class="secondary" type="button" data-ai>${label}</button><p class="fine-print">Optional on-device AI uses this browser’s language model when available.</p><div class="ai-output" role="status" hidden></div>`;
}

export function bindAi(root, buildInput) {
  const button = root.querySelector('[data-ai]');
  if (!button) return;
  button.onclick = async () => {
    const output = root.querySelector('.ai-output');
    output.hidden = false;
    const model = globalThis.LanguageModel;
    if (!model) {
      output.textContent = 'This browser does not expose a local language model. The evidence and built-in recommendations above are still available.';
      return;
    }
    let session;
    button.disabled = true;
    output.textContent = 'Preparing the browser model…';
    try {
      const availability = await model.availability();
      if (availability === 'unavailable') {
        output.textContent = 'The on-device model is unavailable on this device.';
        return;
      }
      const { instruction, data } = buildInput();
      session = await model.create({
        initialPrompts: [{ role: 'system', content: instruction }],
        monitor(monitor) {
          monitor.addEventListener('downloadprogress', event => {
            output.textContent = `Preparing browser model · ${Math.round(event.loaded * 100)}%`;
          });
        },
      });
      output.textContent = 'Generating a suggestion…';
      output.textContent = await session.prompt(JSON.stringify(data));
    } catch {
      output.textContent = 'The browser could not produce an AI suggestion. Check that its on-device model is enabled, then retry.';
    } finally {
      session?.destroy();
      button.disabled = false;
    }
  };
}
