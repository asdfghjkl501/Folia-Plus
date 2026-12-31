import React from 'react';
import './author.css';

type CreditRect = { x: number; y: number; width: number; height: number };

export function AuthorCredit({ rect }: { rect: CreditRect }) {
    return (
        <aside
            id="fp-author"
            aria-label="项目署名"
            style={{
                transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
                width: rect.width,
                height: rect.height,
            }}
        >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.76-.24.76-.53v-2.06c-3.06.66-3.7-1.3-3.7-1.3-.5-1.28-1.22-1.63-1.22-1.63-1-.69.08-.67.08-.67 1.1.08 1.68 1.13 1.68 1.13.98 1.68 2.57 1.2 3.2.92.1-.7.38-1.2.7-1.47-2.44-.28-5.01-1.23-5.01-5.44 0-1.2.43-2.19 1.13-2.96-.11-.28-.49-1.4.11-2.91 0 0 .93-.3 3.03 1.13a10.52 10.52 0 0 1 5.5 0c2.1-1.43 3.03-1.13 3.03-1.13.6 1.51.22 2.63.1 2.91.71.77 1.14 1.76 1.14 2.96 0 4.22-2.58 5.16-5.03 5.43.4.34.75 1.01.75 2.05v3.04c0 .29.2.64.76.53A11 11 0 0 0 12 1Z"/>
            </svg>
            <dl>
                <dt>创作者</dt>
                <dd>@chthollyphile</dd>
                <dt>二次开发</dt>
                <dd>@horzion</dd>
            </dl>
        </aside>
    );
}
