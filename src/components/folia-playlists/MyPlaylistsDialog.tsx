import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteFoliaPlaylist } from '../../services/foliaPlaylist/foliaPlaylistService';
import { SheetButton } from '../shared/Sheet';
import ThemedDialog from '../shared/ThemedDialog';

type Props = {
    target: DeleteTarget;
    isDaylight: boolean;
    onClose: () => void;
};

type DeleteTarget = { id: string; name: string };

export default function DeletePlaylistDialog({ target, isDaylight, onClose }: Props) {
    const { t } = useTranslation();
    const [pending, setPending] = useState(false);
    const [failed, setFailed] = useState(false);
    const deleting = useRef(false);
    const label = t('localMusic.deletePlaylist');

    async function confirmDelete() {
        if (deleting.current) return;
        deleting.current = true;
        setPending(true);
        setFailed(false);
        try {
            if (await deleteFoliaPlaylist(target.id)) {
                onClose();
            } else {
                setFailed(true);
            }
        } catch {
            setFailed(true);
        } finally {
            deleting.current = false;
            setPending(false);
        }
    }

    const cancel = () => {
        if (!deleting.current) onClose();
    };
    return (
        <ThemedDialog key="delete" isOpen isDaylight={isDaylight} title={label}
            description={t('localMusic.deletePlaylistMessage')}
            onClose={cancel} closeDisabled={pending}
            footer={(
                <>
                    <SheetButton data-autofocus disabled={pending} onClick={cancel}>{t('status.cancel')}</SheetButton>
                    <SheetButton data-folia-confirm-delete="" style={{ color: isDaylight ? '#c4212b' : '#ff666c' }} disabled={pending} onClick={() => void confirmDelete()}>
                        {pending ? '正在删除…' : t('localMusic.delete')}
                    </SheetButton>
                </>
            )}>
            <p className="break-words font-medium" data-folia-delete-name="">{target.name}</p>
            {failed && <p className="mt-2 text-sm" role="alert">删除歌单失败，请重试。</p>}
        </ThemedDialog>
    );
}
