import type { FoliumAppActions } from '../../mods/runtime/hostActions';

type Transport = Pick<FoliumAppActions, 'toggle'|'seek'|'previous'|'next'|'navigateToPlayer'>;
let active: (()=>Transport) | null = null;
export const mobileActions = () => active?.();
export function bindMobileActions(read:()=>Transport) {
    active=read;
    return ()=>{ if(active===read) active=null; };
}
