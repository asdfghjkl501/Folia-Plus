// Changes the preview width while retaining the state of the embedded player.
const frameHost = document.querySelector('main');
const deviceButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-device]:is(button)')];
for (const button of deviceButtons) {
    button.addEventListener('click', () => {
        if (frameHost) frameHost.dataset.device = button.dataset.device;
        for (const candidate of deviceButtons) {
            candidate.setAttribute('aria-pressed', String(candidate === button));
        }
    });
}
