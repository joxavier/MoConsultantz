"use client";
import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Hamburger from 'hamburger-react';
import Link from 'next/link';
import { LogoGhost } from './moConstellation';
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
    const [isMenuOpen, setMenuOpen] = useState(false);
    const [activeDropdown, setActiveDropdown] = useState<string | null>(null);


    const toggleMenu = () => {
        setMenuOpen(!isMenuOpen);
    };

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

    const renderMobileServices = () => {
        const isActive = activeDropdown === 'services';

        return (
            <div style={{ marginBottom: '20px' }}>
                <button
                    onClick={() => handleDropdownToggle('services')}
                    style={{
                        background: 'none',
                        border: 'none',
                        fontSize: '2.5em',
                        cursor: 'pointer',
                        color: 'black',
                        textAlign: 'center',
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '10px',
                        margin: 0,
                        padding: 0
                    }}
                    aria-expanded={isActive}
                >
                    Work With Us
                    <span style={{ 
                        transform: isActive ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                        fontSize: '0.5em'
                    }}>
                        ▼
                    </span>
                </button>

                {isActive && (
                    <div style={{
                        backgroundColor: '#f5f5f5',
                        padding: '16px',
                        borderRadius: '12px',
                        marginTop: '10px'
                    }}>
                        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '4px' }}>
                            {WORK_LINKS.map((item) => (
                                <li key={item.href}>
                                    <Link href={item.href} onClick={toggleMenu} style={{ display: 'block', textDecoration: 'none', color: '#000', padding: '12px', textAlign: 'center' }}>
                                        <span style={{ display: 'block', fontWeight: 600, fontSize: '1.3em' }}>{item.label}</span>
                                        <span style={{ display: 'block', fontSize: '0.9em', color: '#555', marginTop: '2px' }}>{item.note}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', marginTop: '12px', paddingTop: '14px', borderTop: '1px solid #ddd' }}>
                            {BRANCH_LINKS.map((branch) => (
                                <Link key={branch.href} href={branch.href} onClick={toggleMenu} style={{ textDecoration: 'none', color: '#000', border: '1px solid #000', borderRadius: '999px', padding: '8px 16px' }}>
                                    {branch.label}
                                </Link>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        );
    };

    return (
        <header style={{
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            color: '#fff',
            padding: '10px',
            display: 'flex',
            justifyContent: 'space-between',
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
            <div style={{ display: 'flex', alignItems: 'center', marginLeft: '20px' }}>
                <div style={{ backgroundColor: '#fff', borderRadius: '32%', padding: '5px' }}>
                    <Link href="/" aria-label="MoDevz home" style={{ position: 'relative', display: 'block' }}>
                        <Image
                            src="/mo.svg"
                            alt="MO Logo"
                            data-mo-dock="header"
                            width={40}
                            height={40}
                            style={{ width: '40px', height: '40px' }}
                        />
                        <LogoGhost style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', color: '#8743f7', opacity: 0.45 }} />
                    </Link>
                </div>
            </div>

            {isMobile ? (
                <>
                    <div style={{ marginLeft: 'auto', marginRight: '20px', cursor: 'pointer' }} onClick={toggleMenu}>
                        <Hamburger size={24} color={'white'} toggled={isMenuOpen} toggle={setMenuOpen} />
                    </div>
                    {isMenuOpen && (
                        <div
                            style={{
                                position: 'fixed',
                                bottom: 0,
                                left: 0,
                                width: '100%',
                                height: 'calc(100% - 100px)',
                                backgroundColor: 'white',
                                padding: '20px',
                                boxSizing: 'border-box',
                                zIndex: 999,
                                overflowY: 'auto'
                            }}
                        >
                            <nav>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                    <MenuItem link="https://modevz.ca/#about" text="About Us" onClick={toggleMenu} />
                                    {renderMobileServices()}
                                </div>
                            </nav>
                        </div>
                    )}
                </>
            ) : (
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

interface MenuItemProps {
    link: string;
    text: string;
    onClick: () => void;
}

const MenuItem: React.FC<MenuItemProps> = ({ link, text, onClick }) => (
    <li style={{ marginBottom: '20px', fontSize: '4em', cursor: 'pointer' }} onClick={onClick}>
        <Link href={link}>
            <h1 style={{ textDecoration: 'none', color: 'black', textAlign: 'center' }}>{text}</h1>
        </Link>
    </li>
);

export default Header;
