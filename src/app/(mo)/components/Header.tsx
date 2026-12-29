"use client";
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { LogoGhost } from './moConstellation';
import { MenuLines, openMenu } from './MoMenu';

// The Mo logo in the top left corner, which is the site's menu (MoMenu.tsx).
// It moves up a little once the page is scrolled. On the home page it scrolls
// away instead, and the travelling logo takes its place (LogoJourney.tsx).
const CSS = `.mo-tile{top:25px;transition:top .3s ease-in-out}.mo-tile[data-away]{top:14px}html[data-mo-journey] .mo-tile[data-away]{top:-75px}`;

const Header = () => {
    const [isAtTop, setIsAtTop] = useState(true);

    useEffect(() => {
        const handleScroll = () => setIsAtTop(window.scrollY === 0);
        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <header>
            <style>{CSS}</style>
            <button
                type="button"
                onClick={openMenu}
                aria-label="Menu"
                aria-haspopup="dialog"
                className="mo-tile"
                data-away={isAtTop ? undefined : ''}
                style={{ position: 'fixed', left: '30px', zIndex: 1000, backgroundColor: '#fff', borderRadius: '32%', padding: '5px', boxShadow: '0 4px 14px rgba(0, 0, 0, 0.2)' }}
            >
                <Image
                    src="/mo.svg"
                    alt=""
                    data-mo-dock="header"
                    width={40}
                    height={40}
                    style={{ width: '40px', height: '40px' }}
                />
                <LogoGhost style={{ position: 'absolute', left: 5, top: 5, width: '40px', height: '40px', color: '#8743f7', opacity: 0.45 }} />
                <MenuLines />
            </button>
        </header>
    );
};

export default Header;
