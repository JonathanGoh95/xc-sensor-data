import { useState } from "react"

const STORAGE_KEY = "theme"

const iconClass = "w-5 h-5 md:w-6 md:h-6"

function SunIcon(){
    return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
    )
}

function MoonIcon(){
    return (
        <svg className={iconClass} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
    )
}

// Switches the "dark" class on <html> (which Tailwind's dark: variant keys off, see App.css)
// and remembers the choice. index.html applies the saved theme, or the system preference when
// nothing is saved, before React loads, so this starts from whatever it set.
export default function ThemeToggle(){
    const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"))

    const toggle = () => {
        const next = !dark
        document.documentElement.classList.toggle("dark", next)
        try {
            localStorage.setItem(STORAGE_KEY, next ? "dark" : "light")
        } catch {
            // Storage blocked (e.g. private mode): the choice just lasts for this visit.
        }
        setDark(next)
    }

    const label = dark ? "Switch to light mode" : "Switch to dark mode"

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={label}
            title={label}
            className="absolute top-3 right-3 md:top-4 md:right-4 z-50 p-2 rounded-full border-2 bg-white/40 hover:bg-white/70 dark:bg-gray-800 dark:hover:bg-gray-700 hover:cursor-pointer"
        >
            {dark ? <SunIcon /> : <MoonIcon />}
        </button>
    )
}
