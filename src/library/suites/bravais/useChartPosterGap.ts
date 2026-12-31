import { useLayoutEffect, type RefObject } from 'react';

// The panel is a real row in the poster rail. Balance changes in its height
// around its own midpoint, without overriding user scrolling between resizes.
export function useChartPosterGap(rail: RefObject<HTMLDivElement | null>) {
    useLayoutEffect(() => {
        const view = rail.current;
        const panel = view?.querySelector<HTMLElement>('.bravais-seam-track');
        const lead = view?.querySelector<HTMLElement>('.chart-lead');
        if (!view || !panel || !lead) return;

        let lastCentre: number | undefined;
        const balance = () => {
            // The entering bar can initially be shorter than the collapsed strip.
            // Its negative scroll target cannot be applied by the browser.
            const centre = Math.max(0, Math.round(panel.offsetTop + (panel.offsetHeight - view.clientHeight) / 2));
            if (lastCentre === undefined) view.scrollTop = centre;
            else if (centre !== lastCentre) view.scrollTop += centre - lastCentre;
            lastCentre = centre;
        };
        const observer = new ResizeObserver(balance);
        observer.observe(view);
        observer.observe(lead);
        observer.observe(panel);
        balance();
        return () => observer.disconnect();
    }, [rail]);
}
