// Let the visible queue handle consume style shortcuts before falling back to the player.
export const WALL_STYLE_REQUEST = 'folia:wall-style-request';

export const requestWallStyle = () => typeof window !== 'undefined' &&
    !window.dispatchEvent(new Event(WALL_STYLE_REQUEST, { cancelable: true }));
