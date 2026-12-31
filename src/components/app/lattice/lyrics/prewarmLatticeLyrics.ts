let started = false;

export const prewarmLatticeLyrics = () => {
    if (started) return;
    started = true;
    void import('./LatticeLyrics').catch(() => { started = false; });
};
