type PromptEvent = Event & { prompt: () => Promise<unknown> };
// Attach only when the host opts into installation. No service worker or device data is stored.
export function bindInstall(
    button: HTMLButtonElement,
    instructions: HTMLElement
) {
    const standalone = matchMedia('(display-mode: standalone)');
    let prompt: PromptEvent | undefined;
    const ios =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const installed = () => {
        prompt = undefined;
        button.hidden = true;
        instructions.hidden = true;
    };
    const active = () =>
        standalone.matches ||
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const sync = () => {
        button.hidden = active() || !prompt;
        instructions.hidden = active() || !ios || !!prompt;
    };
    function ready(event: Event) {
        if (
            active() ||
            !('prompt' in event) ||
            typeof event.prompt !== 'function'
        )
            return;
        event.preventDefault();
        prompt = event as PromptEvent;
        sync();
    }
    function request() {
        const event = prompt;
        if (!event) return;
        installed();
        void event.prompt().catch(() => {
            button.dispatchEvent(new Event('installerror', { bubbles: true }));
        });
    }
    sync();
    standalone.addEventListener('change', sync);
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', installed);
    button.addEventListener('click', request);
    return () => {
        standalone.removeEventListener('change', sync);
        window.removeEventListener('beforeinstallprompt', ready);
        window.removeEventListener('appinstalled', installed);
        button.removeEventListener('click', request);
        installed();
    };
}
