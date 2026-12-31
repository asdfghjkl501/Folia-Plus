import React, { Suspense, lazy, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { countRender } from '../../dev/renderCount';
import { usePonderStore } from '../../stores/usePonderStore';
import { usePagePonderShortcut } from './hold/usePagePonderShortcut';
import { findPonderTarget } from './ponderRegistry';
import PonderHintCapsule from './PonderHintCapsule';
import PagePonderTouchButton from './PagePonderTouchButton';
import PonderNavigationPage from './PonderNavigationPage';
import type { Theme } from '../../types';

// src/components/ponder/PonderHost.tsx
// 思索导航、触屏入口、页面快捷键和按需加载的教程层。
//
// 教程层单独走 React.lazy，理由和 App.tsx:22 对 AutomixTransitionAnimation 的处理一样：
// animejs 约 38KB gz，只有真的要看教程时才该下载它。

const PonderStage = lazy(() => import('./PonderStage'));

type PonderHostProps = {
    theme?: Theme;
    isDaylight: boolean;
};

const PonderHost: React.FC<PonderHostProps> = ({ theme, isDaylight }) => {
    countRender('PonderHost');
    const { t } = useTranslation();
    const hasSession = usePonderStore(state => state.session !== null);

    // 长按进度往这四个节点上写。节点由胶囊自己交上来（见 PonderHintCapsule）：换胶囊时页面里
    // 会有两个，这里指着的是在场的那一个的，退场的那个卸载时不会把它清掉。
    const wipeRef = useRef<HTMLDivElement | null>(null);
    const labelRef = useRef<HTMLSpanElement | null>(null);
    const holdLabelRef = useRef<HTMLSpanElement | null>(null);
    const cellRef = useRef<HTMLSpanElement | null>(null);

    const { isHolding: isPageHolding, targetId: pageTargetId } = usePagePonderShortcut({ wipeRef, labelRef, holdLabelRef, cellRef });
    const namedTarget = pageTargetId ? findPonderTarget(pageTargetId) : null;

    return (
        <>
            <AnimatePresence>
                {isPageHolding && !hasSession && (
                    <PonderHintCapsule
                        key="page"
                        label={t('ponder.hintCapsulePage')}
                        targetName={namedTarget ? t(namedTarget.titleKey) : undefined}
                        placement="page"
                        theme={theme}
                        isDaylight={isDaylight}
                        wipeRef={wipeRef}
                        labelRef={labelRef}
                        holdLabelRef={holdLabelRef}
                        cellRef={cellRef}
                    />
                )}
            </AnimatePresence>

            <PonderNavigationPage theme={theme} isDaylight={isDaylight} />

            <PagePonderTouchButton theme={theme} isDaylight={isDaylight} />

            {/* 教程层自己带进出场，AnimatePresence 负责在 session 清掉之后留住它把退场播完。 */}
            <AnimatePresence>
                {hasSession && (
                    <Suspense key="ponder-stage" fallback={null}>
                        <PonderStage theme={theme} isDaylight={isDaylight} />
                    </Suspense>
                )}
            </AnimatePresence>
        </>
    );
};

export default PonderHost;
