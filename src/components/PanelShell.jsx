import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Info, Menu, X } from 'lucide-react';
import './PanelShell.css';

/**
 * Shell unificado SaaS Pro para los 4 paneles de Guía a la Carta:
 * - guide-pro (Guías Profesionales)
 * - student   (Estudiantes / Guías Junior)
 * - b2b       (Empresas / Operadores B2B)
 * - admin     (Administración GAC)
 */
const PanelShell = ({
  theme = 'guide-pro',
  brand = {},
  groups = [],
  activeTab,
  onSelectTab,
  mobileQuickIds = [],
  kpis = [],
  headerTitle,
  headerSubtitle,
  headerActions,
  topBanners,
  sidebarFooter,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const mainRef = useRef(null);

  const scrollToTopClean = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
    if (typeof document !== 'undefined') {
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    scrollToTopClean();
  }, [activeTab]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen]);

  const allItems = useMemo(() => groups.flatMap((g) => g.items || []), [groups]);
  const activeItem = useMemo(
    () => allItems.find((it) => it.id === activeTab) || allItems[0],
    [allItems, activeTab]
  );
  const activeGroup = useMemo(
    () => groups.find((g) => (g.items || []).some((it) => it.id === activeTab)),
    [groups, activeTab]
  );

  const quickItems = (
    mobileQuickIds.length > 0
      ? mobileQuickIds.map((id) => allItems.find((it) => it.id === id)).filter(Boolean)
      : allItems.slice(0, 4)
  ).slice(0, 4);

  const handlePick = (item) => {
    if (item.onClick) {
      item.onClick();
    } else if (onSelectTab) {
      onSelectTab(item.id);
    }
    setMobileOpen(false);
    scrollToTopClean();
  };

  return (
    <div
      className={`ps-shell ps-theme-${theme} ${collapsed ? 'is-collapsed' : ''} ${
        mobileOpen ? 'is-mobile-open' : ''
      }`}
    >
      <div className="ps-drawer-backdrop" onClick={() => setMobileOpen(false)} />

      {/* Sidebar Desktop / Drawer Móvil */}
      <aside className="ps-sidebar" aria-label="Navegación del panel">
        <div className="ps-sidebar-inner">
        <div className="ps-sidebar-brand">
          <div className="ps-brand-main">
            {!brand.hideAvatar && (
              <div className="ps-brand-avatar">
                {brand.avatarUrl ? (
                  <img src={brand.avatarUrl} alt={brand.title || 'Avatar'} />
                ) : (
                  brand.avatar || 'GC'
                )}
              </div>
            )}
            <div className="ps-brand-copy">
              <p className="ps-brand-title" title={brand.title}>
                {brand.title || 'Guía a la Carta'}
              </p>
              {brand.badge && (
                <span className={`ps-brand-role tone-${brand.badgeTone || 'pro'}`}>
                  {brand.badge}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className="ps-collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expandir menú' : 'Colapsar menú'}
            aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>

          <button
            type="button"
            className="ps-mobile-close-btn"
            onClick={() => setMobileOpen(false)}
            title="Cerrar menú"
            aria-label="Cerrar menú del panel"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="ps-sidebar-nav">
          {groups.map((group, gIdx) => (
            <div key={group.title || gIdx} className="ps-nav-group">
              {group.title && <div className="ps-nav-group-label">{group.title}</div>}
              <div className="ps-nav-items">
                {(group.items || []).map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      className={`ps-nav-btn ${isActive ? 'active' : ''}`}
                      onClick={() => handlePick(item)}
                    >
                      <span className="ps-nav-btn-left">
                        {Icon && <Icon size={17} style={{ flexShrink: 0 }} />}
                        <span>{item.shortLabel || item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge !== null && item.badge !== 0 && item.badge !== '' && (
                        <span className={`ps-nav-badge tone-${item.badgeTone || 'default'}`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        </div>

        {sidebarFooter && <div className="ps-sidebar-footer">{sidebarFooter}</div>}
      </aside>

      {/* Área Principal */}
      <div className="ps-main" ref={mainRef}>
        <header className="ps-topbar">
          <div className="ps-topbar-left">
            <button
              type="button"
              className="ps-mobile-menu-trigger"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Abrir menú del panel"
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <div>
              {activeItem && (
                <div className="ps-breadcrumb">
                  <span>{activeGroup?.title || 'Panel'}</span>
                  <span>›</span>
                  <span>{activeItem.shortLabel || activeItem.label}</span>
                </div>
              )}
              {headerTitle && <h1 className="ps-topbar-title">{headerTitle}</h1>}
              {headerSubtitle && <p className="ps-topbar-sub">{headerSubtitle}</p>}
            </div>
          </div>

          {headerActions && <div className="ps-topbar-actions">{headerActions}</div>}
        </header>

        {kpis.length > 0 && (
          <section className="ps-kpi-strip" aria-label="Resumen operativo">
            {kpis.map((kpi, idx) => {
              const Icon = kpi.icon;
              const Tag = kpi.onClick ? 'button' : 'div';
              return (
                <Tag
                  key={kpi.label || idx}
                  type={kpi.onClick ? 'button' : undefined}
                  className={`ps-kpi-card tone-${kpi.tone || 'default'}`}
                  onClick={kpi.onClick}
                >
                  <div>
                    <span className="ps-kpi-label">{kpi.label}</span>
                    <span className="ps-kpi-value">{kpi.value}</span>
                    {kpi.hint && <span className="ps-kpi-hint">{kpi.hint}</span>}
                  </div>
                  {Icon && (
                    <div className="ps-kpi-icon">
                      <Icon size={19} />
                    </div>
                  )}
                </Tag>
              );
            })}
          </section>
        )}

        {topBanners && <div className="ps-banners">{topBanners}</div>}

        {activeItem?.description && (
          <div className="ps-section-guide" role="region" aria-label={`Qué puedes hacer en ${activeItem.label}`}>
            <div className="ps-section-guide-main">
              <div className="ps-section-guide-icon">
                <Info size={16} />
              </div>
              <div>
                <p className="ps-section-guide-title">
                  ¿Qué puedes hacer en {activeItem.shortLabel || activeItem.label}?
                </p>
                <p className="ps-section-guide-desc">{activeItem.description}</p>
              </div>
            </div>
            {Array.isArray(activeItem.capabilities) && activeItem.capabilities.length > 0 && (
              <div className="ps-section-guide-chips">
                {activeItem.capabilities.map((cap) => (
                  <span key={cap} className="ps-section-guide-chip">
                    ✓ {cap}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <main className="ps-content">{children}</main>
      </div>

      {/* Barra Inferior Móvil (4 accesos rápidos + Menú completo) */}
      <nav className="ps-mobile-bottom-bar" aria-label="Acceso rápido móvil">
        {quickItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`ps-mobile-bar-btn ${isActive ? 'active' : ''}`}
              onClick={() => handlePick(item)}
            >
              {Icon && <Icon size={18} />}
              <span>{item.mobileLabel || item.shortLabel || item.label}</span>
              {item.badge !== undefined && item.badge !== null && item.badge !== 0 && item.badge !== '' && (
                <span className="ps-mobile-bar-dot">{item.badge}</span>
              )}
            </button>
          );
        })}
        <button
          type="button"
          className={`ps-mobile-bar-btn ${mobileOpen ? 'active' : ''}`}
          onClick={() => setMobileOpen(true)}
        >
          <Menu size={18} />
          <span>Menú</span>
        </button>
      </nav>
    </div>
  );
};

export default PanelShell;
