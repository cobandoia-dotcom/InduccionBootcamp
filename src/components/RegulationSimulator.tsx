import { AlertTriangle, CheckCircle2, Search, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  REGULATION_CASES,
  REGULATION_ITEMS,
  type RegulationCategory,
} from '../data/senaContent';

import type { TraceabilityEventType } from '../types/app';

const CATEGORY_TABS: { id: RegulationCategory; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'derechos', label: 'Derechos' },
  { id: 'deberes', label: 'Deberes' },
  { id: 'prohibiciones', label: 'Prohibiciones' },
  { id: 'faltas', label: 'Faltas' },
  { id: 'etapa_productiva', label: 'Etapa Productiva' },
];

interface RegulationSimulatorProps {
  onTrackActivity?: (
    tipoEvento: TraceabilityEventType,
    detalle: string,
    dedupeKey: string
  ) => void;
}

export function RegulationSimulator({
  onTrackActivity,
}: RegulationSimulatorProps) {
  const [selectedCaseIndex, setSelectedCaseIndex] = useState(0);
  const [selectedOptionByCase, setSelectedOptionByCase] = useState<
    Record<string, string>
  >({});
  const [categoryFilter, setCategoryFilter] =
    useState<RegulationCategory>('todos');
  const [searchTerm, setSearchTerm] = useState('');

  const activeCase = REGULATION_CASES[selectedCaseIndex];
  const chosenOptionId = selectedOptionByCase[activeCase.id];
  const chosenOption = activeCase.options.find((o) => o.id === chosenOptionId);

  const filteredItems = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return REGULATION_ITEMS.filter((item) => {
      const matchesCategory =
        categoryFilter === 'todos' || item.category === categoryFilter;
      const matchesQuery =
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query) ||
        item.practicalExample.toLowerCase().includes(query);
      return matchesCategory && matchesQuery;
    });
  }, [categoryFilter, searchTerm]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-12">
      {/* Header */}
      <div className="border-b border-[#E2E6E3] dark:border-[#24342B] pb-6 transition-colors duration-300">
        <p className="text-xs font-semibold text-[var(--sena-accent-text)] mb-1">
          Módulo 02 · Reglamento del Aprendiz SENA
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111815] dark:text-[#F1F5F2]">
          Simulador de decisiones y ruta del debido proceso
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#4A5550] dark:text-[#A7B5AD] max-w-3xl">
          Analiza situaciones reales de ambiente de formación y etapa productiva para comprender
          cómo se aplican los derechos, deberes, prohibiciones y garantías del debido proceso.
        </p>
      </div>

      {/* Part A: Two-Zone Case Simulator */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
            Simulador de casos prácticos
          </h2>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg">
            {REGULATION_CASES.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCaseIndex(idx)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  idx === selectedCaseIndex
                    ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                    : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                }`}
              >
                Caso {idx + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Zone: Case & Decision Options */}
          <div className="lg:col-span-7 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 flex flex-col justify-between transition-colors duration-300">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A5550] dark:text-[#A7B5AD]">
                <span>{activeCase.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#111815] dark:text-[#F1F5F2]">
                  Clasificación: {activeCase.severity}
                </span>
              </div>

              <h3 className="mt-2 font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
                {activeCase.title}
              </h3>

              <div className="mt-4 p-4 bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] rounded-lg">
                <p className="text-sm text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                  {activeCase.scenario}
                </p>
              </div>

              <p className="mt-5 text-sm font-semibold text-[#111815] dark:text-[#F1F5F2]">
                {activeCase.question}
              </p>

              <div className="mt-3 space-y-2.5">
                {activeCase.options.map((opt) => {
                  const isSelected = chosenOptionId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedOptionByCase((prev) => ({
                          ...prev,
                          [activeCase.id]: opt.id,
                        }));
                        if (onTrackActivity) {
                          onTrackActivity(
                            'caso_reglamento',
                            `Resolvió caso "${activeCase.title}" (${
                              opt.isRecommended ? 'decisión recomendada' : 'requiere refuerzo'
                            }).`,
                            `reglamento-case-${activeCase.id}`
                          );
                        }
                      }}
                      className={`w-full text-left p-4 rounded-lg border text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? opt.isRecommended
                            ? 'bg-[#EEF5EB] dark:bg-[#142D16] border-[#1B6B00] dark:border-[#4ED10A] text-[#111815] dark:text-[#F1F5F2]'
                            : 'bg-[#FEF2F2] dark:bg-[#2F1517] border-[#B91C1C] dark:border-[#F87171] text-[#111815] dark:text-[#F1F5F2]'
                          : 'bg-white dark:bg-[#17231C] border-[#E2E6E3] dark:border-[#24342B] text-[#111815] dark:text-[#F1F5F2] hover:bg-[#F7F8F7] dark:hover:bg-[#1D2C23]'
                      }`}
                    >
                      <span className="font-medium leading-snug block">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Immediate Pedagogical Feedback */}
            {chosenOption ? (
              <div
                className={`mt-5 p-4 rounded-lg border flex items-start gap-3 ${
                  chosenOption.isRecommended
                    ? 'bg-[#EEF5EB] dark:bg-[#142D16] border-[#1B6B00]/40 dark:border-[#4ED10A]/40 text-[#111815] dark:text-[#F1F5F2]'
                    : 'bg-[#FEF2F2] dark:bg-[#2F1517] border-[#B91C1C]/35 dark:border-[#F87171]/40 text-[#111815] dark:text-[#F1F5F2]'
                }`}
              >
                {chosenOption.isRecommended ? (
                  <CheckCircle2 className="w-5 h-5 text-[#1B6B00] dark:text-[#4ED10A] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 text-[#B91C1C] dark:text-[#F87171] shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-xs font-semibold">
                    {chosenOption.isRecommended
                      ? 'Decisión reglamentaria correcta'
                      : 'Atención · Vulnera el criterio del Reglamento'}
                  </p>
                  <p className="mt-1 text-sm text-[#111815] dark:text-[#E5ECE7] leading-relaxed">
                    {chosenOption.feedback}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 p-4 rounded-lg border border-[#E2E6E3] dark:border-[#24342B] bg-[#F7F8F7] dark:bg-[#17231C] flex items-center gap-3 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                <AlertTriangle className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0" />
                <span>
                  Selecciona una de las opciones para validar tu decisión frente al Reglamento del
                  Aprendiz.
                </span>
              </div>
            )}
          </div>

          {/* Right Zone: Due Process Pipeline */}
          <div className="lg:col-span-5 bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-6 flex flex-col justify-between transition-colors duration-300">
            <div>
              <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                {activeCase.articleRef}
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#111815] dark:text-[#F1F5F2]">
                Ruta institucional del debido proceso
              </h3>
              <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
                Ninguna medida sancionatoria es válida sin agotar estas etapas de garantía:
              </p>

              <ol className="mt-5 space-y-3">
                {activeCase.dueProcessSteps.map((step, index) => (
                  <li
                    key={step}
                    className="p-3.5 rounded-lg bg-[#F7F8F7] dark:bg-[#17231C] border border-[#E2E6E3] dark:border-[#24342B] flex items-start gap-3 transition-colors duration-300"
                  >
                    <span className="font-mono text-xs font-semibold text-[var(--sena-accent-text)] mt-0.5 tabular-nums">
                      0{index + 1}
                    </span>
                    <span className="text-sm text-[#111815] dark:text-[#F1F5F2] leading-snug">
                      {step.replace(/^\d+\.\s*/, '')}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-6 pt-5 border-t border-[#E2E6E3] dark:border-[#24342B] flex items-center justify-between">
              <button
                type="button"
                disabled={selectedCaseIndex === 0}
                onClick={() => setSelectedCaseIndex((prev) => Math.max(0, prev - 1))}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#D4DAD6] dark:border-[#2E4237] text-[#111815] dark:text-[#F1F5F2] hover:bg-[#F7F8F7] dark:hover:bg-[#17231C] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Caso anterior
              </button>
              <span className="font-mono text-xs text-[#4A5550] dark:text-[#A7B5AD] tabular-nums">
                {selectedCaseIndex + 1} / {REGULATION_CASES.length}
              </span>
              <button
                type="button"
                disabled={selectedCaseIndex === REGULATION_CASES.length - 1}
                onClick={() =>
                  setSelectedCaseIndex((prev) =>
                    Math.min(REGULATION_CASES.length - 1, prev + 1)
                  )
                }
                className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--sena-primary)] text-[var(--sena-primary-fg)] hover:bg-[var(--sena-primary-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                Siguiente caso
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Part B: Filterable Regulation Reference Guide */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2E6E3] dark:border-[#24342B] pb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[#111815] dark:text-[#F1F5F2]">
              Síntesis operativa del Reglamento del Aprendiz
            </h2>
            <p className="mt-1 text-sm text-[#4A5550] dark:text-[#A7B5AD]">
              Filtra por eje normativo o busca palabras clave como EPP, plagio, Bienestar o contrato.
            </p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#6B7670] dark:text-[#87968E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar norma o ejemplo..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#111A15] border border-[#D4DAD6] dark:border-[#24342B] rounded-lg text-[#111815] dark:text-[#F1F5F2] placeholder:text-[#6B7670] dark:placeholder:text-[#87968E] focus:outline-none focus:border-[var(--sena-primary)]"
            />
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F0F2F0] dark:bg-[#17231C] rounded-lg max-w-full w-fit">
          {CATEGORY_TABS.map((tab) => {
            const active = tab.id === categoryFilter;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#24342B] text-[#111815] dark:text-[#F1F5F2] shadow-xs'
                    : 'text-[#4A5550] dark:text-[#A7B5AD] hover:text-[#111815] dark:hover:text-[#F1F5F2]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {filteredItems.length === 0 ? (
          <div className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-[#111815] dark:text-[#F1F5F2]">
              No se encontraron artículos para "{searchTerm}".
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setCategoryFilter('todos');
              }}
              className="mt-3 px-4 py-2 text-xs font-semibold text-[var(--sena-accent-text)] border border-[var(--sena-primary)] rounded-lg hover:bg-[var(--sena-soft)] cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className="bg-white dark:bg-[#111A15] border border-[#E2E6E3] dark:border-[#24342B] rounded-xl p-5 flex flex-col justify-between transition-colors duration-300"
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--sena-accent-text)]">
                    {item.articleRef}
                  </p>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-[#111815] dark:text-[#F1F5F2]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#4A5550] dark:text-[#A7B5AD] leading-relaxed">
                    {item.summary}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E2E6E3] dark:border-[#24342B]">
                  <p className="text-xs text-[#6B7670] dark:text-[#87968E]">Ejemplo en ambiente:</p>
                  <p className="mt-0.5 text-xs font-medium text-[#111815] dark:text-[#F1F5F2] leading-relaxed">
                    {item.practicalExample}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
