export type Motion = 'fade' | 'slide' | 'scale' | 'pulse' | 'spin';
export function reducedMotion() {
    return (
        typeof matchMedia === 'function' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}
export async function waitForExit(element: HTMLElement) {
    if (reducedMotion() || !element.getAnimations) return;
    const animations = element.getAnimations();
    if (!animations.length) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        await Promise.race([
            Promise.allSettled(animations.map(a => a.finished)),
            new Promise(resolve => {
                timer = setTimeout(resolve, 300);
            })
        ]);
    } finally {
        clearTimeout(timer);
    }
}
