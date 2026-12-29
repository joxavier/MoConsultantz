"use client";
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { LogoGhost } from './moConstellation';
import { MenuLines, openMenu } from './MoMenu';

// Work With Us: services and plans on one page, branch service areas in the
// home page's ecosystem section.
const WORK_LINKS = [
    { href: '/plans', label: 'Services & plans', note: 'What we do, fixed-scope plans and single sessions' },
    { href: '/book', label: 'Book a free call', note: '30 minutes, virtual, no obligation' },
    { href: '/#about', label: 'The Mo ecosystem', note: 'Our branches, their service areas and apps' },
];
const BRANCH_LINKS = [
    { href: '/consultantz', label: 'MoConsultantz' },
    { href: '/devz', label: 'MoDevz' },
    { href: '/vestmentz/mocoin', label: 'MoVestmentz' },
];

const Header = () => {
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);
    const [isMobile, setIsMobile] = useState(false);
    const [activeDropdown, setActiveDropdown] = useState<string | null>(null);


    const handleDropdownToggle = (dropdownName: string) => {
        setActiveDropdown(activeDropdown === dropdownName ? null : dropdownName);
    };

    const closeDropdown = () => {
        setActiveDropdown(null);
    };

    useEffect(() => {
        const handleScroll = () => {
            const scrollTop = window.scrollY;
            setIsHeaderVisible(scrollTop === 0);
        };
        
        const handleResize = () => {
            setIsMobile(window.innerWidth < 1024);
        };

        const handleClickOutside = (event: MouseEvent) => {
            if (activeDropdown && !(event.target as Element).closest('.dropdown-container')) {
                closeDropdown();
            }
        };

        window.addEventListener('scroll', handleScroll);
        window.addEventListener('resize', handleResize);
        document.addEventListener('click', handleClickOutside);

        handleResize();

        return () => {
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('resize', handleResize);
            document.removeEventListener('click', handleClickOutside);
        };
    }, [activeDropdown]);

    const renderServicesDropdown = () => {
        const isActive = activeDropdown === 'services';

        return (
            <li className="dropdown-container" style={{ marginRight: '30px', position: 'relative' }}>
                <button
                    onClick={() => handleDropdownToggle('services')}
                    style={{
                        background: 'none',
                        color: '#fff',
                        cursor: 'pointer',
                        fontSize: 'inherit',
                        fontFamily: 'inherit',
                        textDecoration: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        border: '1px solid #fff',
                        borderRadius: '999px',
                        padding: '10px 16px'
                    }}
                    aria-expanded={isActive}
                >
                    Work With Us
                    <span style={{ 
                        transform: isActive ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease'
                    }}>
                        ▼
                    </span>
                </button>

                {isActive && (
                    <div style={{
                        position: 'absolute',
                        top: '100%',
                        right: 0,
                        backgroundColor: '#0a0a10',
                        border: '1px solid rgba(255, 255, 255, 0.12)',
                        padding: '24px',
                        borderRadius: '16px',
                        boxShadow: '0 4px 30px rgba(0, 0, 0, 0.4)',
                        zIndex: 1001,
                        marginTop: '15px',
                        width: '440px',
                        maxWidth: '90vw',
                    }}>
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '6px' }}>
                            {WORK_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        onClick={closeDropdown}
                                        style={{ display: 'block', textDecoration: 'none', color: '#fff', padding: '12px 14px', borderRadius: '12px' }}
                                        onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
                                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                                    >
                                        <span style={{ display: 'block', fontWeight: 600, fontSize: '1em' }}>{item.label}</span>
                                        <span style={{ display: 'block', fontSize: '0.8em', opacity: 0.65, marginTop: '2px' }}>{item.note}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '14px', paddingTop: '16px', borderTop: '1px solid rgba(255,255,255,0.15)' }}>
                            {BRANCH_LINKS.map((branch) => (
                                <Link key={branch.href} href={branch.href} onClick={closeDropdown} style={{ textDecoration: 'none', color: '#fff', border: '1px solid rgba(255,255,255,0.35)', borderRadius: '999px', padding: '6px 14px', fontSize: '0.8em' }}>
                                    {branch.label}
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </li>
        );
    };

    return (
        <header style={{
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            color: '#fff',
            padding: '10px',
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            position: 'fixed',
            width: '100%',
            height: '100px',
            maxWidth: '1300px',
            top: isHeaderVisible ? 0 : '-100px',
            transition: 'top 0.3s ease-in-out',
            zIndex: 1000,
            fontFamily: 'Anton, sans-serif',
        }}>
            {/* The Mo logo is the menu (MoMenu.tsx). It stays in the corner when the
                rest of the header scrolls away, except on the home page, where the
                travelling logo takes its place (LogoJourney.tsx). */}
            <style>{`.mo-tile{top:25px;transition:top .3s ease-in-out}.mo-tile[data-away]{top:14px}html[data-mo-journey] .mo-tile[data-away]{top:-75px}`}</style>
            <button
                type="button"
                onClick={openMenu}
                aria-label="Menu"
                aria-haspopup="dialog"
                className="mo-tile"
                data-away={isHeaderVisible ? undefined : ''}
                style={{ position: 'fixed', left: '30px', backgroundColor: '#fff', borderRadius: '32%', padding: '5px', boxShadow: '0 4px 14px rgba(0, 0, 0, 0.2)' }}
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

            {!isMobile && (
                <nav>
                    <ul style={{ listStyleType: 'none', margin: 0, padding: 0, display: 'flex' }}>
                        <li style={{ marginRight: '30px' }}>
                            <a href="https://modevz.ca/#about" style={{ textDecoration: 'none', color: '#fff' }}>About Us.</a>
                        </li>
                        {renderServicesDropdown()}
                    </ul>
                </nav>
            )}
        </header>
    );
};

export default Header;
