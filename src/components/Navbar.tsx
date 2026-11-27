import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SENA_LOGO_DATA_URI } from '../data/senaContent';
import type { AppSection } from '../types/app';

interface NavbarProps {
  activeSection: AppSection;
  isInstructorVerified: boolean;
  activeRoleLabel: string | null;
  onNavigate: (section: AppSection) => void;
}

export function Navbar({
  activeSection,
  isInstructorVerified,
  activeRoleLabel,
  onNavigate,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const navItems: { id: AppSection; label: string }[] = [
    { id: 'inicio', label: 'Inicio' },
    { id: 'acceso', label: 'Acceso' },
    { id: 'identidad', label: 'Identidad SENA' },
    { id: 'reglamento', label: 'Reglamento' },
    { id: 'evaluacion', label: 'Evaluación' },
    ...(isInstructorVerified
      ? [
          { id: 'fichas' as AppSection, label: 'Fichas' },
          { id: 'trazabilidad' as AppSection, label: 'Trazabilidad' },
        ]
      : []),
    { id: 'sala', label: 'Sala en Vivo' },
  ];

  const handleSelect = (section: AppSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#111A15]/95 backdrop-blur-sm border-b border-[#E2E6E3] dark:border-[#24342B] transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => handleSelect('inicio')}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111815] dark:text-[#F1F5F2] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <img
            src={SENA_LOGO_DATA_URI}
            alt="Logo SENA"
            className="w-8 h-8 shrink-0 object-contain"
          />
          <span>Cultura SENA</span>
        </button>

        {/* Zone 2: Clean text navigation links */}
        <nav
          aria-label="Navegación principal"
          className="hidden lg:flex items-center gap-4 xl:gap-5"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelect(item.id)}
                className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors duration-200 cursor-pointer ${
                  isActive
                    ? 'border-[var(--sena-primary)] text-[#111815] dark:text-[#F1F5F2]'
                    : 'border-transparent text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2] hover:border-[#C5CCC7] dark:hover:border-[#394D41]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action + Mobile Drawer Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('acceso')}
            className="hidden sm:inline-flex items-center justify-center min-h-[38px] px-4 py-2 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {activeRoleLabel || 'Ingresar por Rol'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#111815] dark:text-[#F1F5F2] hover:bg-[#F0F2F0] dark:hover:bg-[#1A2820] transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Navegación móvil"
          className="lg:hidden border-t border-[#E2E6E3] dark:border-[#24342B] bg-white dark:bg-[#111A15] px-4 py-3 space-y-1 transition-colors duration-300"
        >
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelect(item.id)}
                className={`w-full min-h-[44px] flex items-center text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--sena-soft)] text-[var(--sena-accent-text)] font-semibold'
                    : 'text-[#4A5550] dark:text-[#A7B5AD] hover:bg-[#F7F8F7] dark:hover:bg-[#17231C] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 mt-2 border-t border-[#E2E6E3] dark:border-[#24342B] sm:hidden">
            <button
              type="button"
              onClick={() => handleSelect('acceso')}
              className="w-full min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 text-xs font-semibold text-[var(--sena-primary-fg)] bg-[var(--sena-primary)] hover:bg-[var(--sena-primary-hover)] rounded-lg transition-colors cursor-pointer"
            >
              {activeRoleLabel || 'Ingresar por Rol'}
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}

