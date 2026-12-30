import { useState, useEffect } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, ChevronDown, LogIn, User, LogOut } from 'lucide-react';
import { getUnifiedSession, clearUnifiedSession, getDashboardPathForRole } from '../services/authService';
import './Navbar.css';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [sociosOpen, setSociosOpen] = useState(false);
  const [activeSession, setActiveSession] = useState(() => getUnifiedSession());
  const location = useLocation();
  const navigate = useNavigate();

  // Escuchar cambios de sesión en tiempo real
  useEffect(() => {
    const syncSession = () => {
      setActiveSession(getUnifiedSession());
    };
    window.addEventListener('gac-auth-changed', syncSession);
    window.addEventListener('storage', syncSession);
    return () => {
      window.removeEventListener('gac-auth-changed', syncSession);
      window.removeEventListener('storage', syncSession);
    };
  }, [location.pathname]);

  // Detectar scroll para transición transparente → sólido de manera no bloqueante
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 50);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const closeMenu = () => {
    setIsOpen(false);
    setPostOpen(false);
    setSociosOpen(false);
  };

  // Bloquear scroll del body cuando el drawer móvil está abierto y cerrar con Escape
  useEffect(() => {
    document.body.classList.toggle('no-scroll', isOpen);
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeMenu();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  useEffect(() => {
    return () => document.body.classList.remove('no-scroll');
  }, []);

  const handleLogout = async () => {
    await clearUnifiedSession();
    setActiveSession(null);
    closeMenu();
    navigate('/iniciar-sesion');
  };

  // Hide Navbar on Admin pages
  if (location.pathname.startsWith('/admin')) {
    return null;
  }

  // Solo transparente en la Home
  const isHome = location.pathname === '/';

  return (
    <header className={`navbar-header ${scrolled ? 'scrolled' : ''} ${isHome && !scrolled ? 'transparent' : ''}`}>
      <div className="container navbar-container">
        <Link to="/" className="navbar-logo" onClick={closeMenu}>
          <img src="/logo.webp" alt="Guía a la Carta" width="44" height="44" />
          <span>Guía a la Carta</span>
        </Link>

        <button
          className="mobile-toggle"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={isOpen}
        >
          {isOpen ? <X size={28} /> : <Menu size={28} />}
        </button>

        {isOpen && <div className="navbar-backdrop" onClick={closeMenu} aria-hidden="true" />}

        <nav className={`navbar-nav ${isOpen ? 'active' : ''}`}>
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Inicio</NavLink>
          <NavLink to="/servicios" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Servicios</NavLink>
          <NavLink to="/guias" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Nuestros Guías</NavLink>
          <NavLink to="/tienda" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Tienda</NavLink>
          <NavLink to="/relatos" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Relatos</NavLink>
          
          {/* Dropdown Postulaciones / Registro (visible solo para visitantes no autenticados) */}
          {!activeSession && (
            <div className="nav-dropdown">
              <button 
                className="nav-link nav-dropdown-toggle" 
                aria-haspopup="true" 
                aria-expanded={postOpen} 
                onClick={() => { setPostOpen(!postOpen); setSociosOpen(false); }}
              >
                Únete / Registro <ChevronDown size={16} className={`chevron ${postOpen ? 'open' : ''}`} />
              </button>
              <div className={`nav-dropdown-menu ${postOpen ? 'show' : ''}`}>
                <NavLink to="/postular-guia" onClick={closeMenu} className="dropdown-item">Postular como Guía</NavLink>
                <NavLink to="/postular-estudiante" onClick={closeMenu} className="dropdown-item">Postular como Estudiante</NavLink>
                <NavLink to="/registro-empresa" onClick={closeMenu} className="dropdown-item">Registrar Empresa / Agencia</NavLink>
              </div>
            </div>
          )}

          <NavLink to="/manuales" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Manuales</NavLink>
          <NavLink to="/quienes-somos" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Nosotros</NavLink>
          <NavLink to="/reservar" className={({ isActive }) => `nav-link nav-highlight ${isActive ? 'active' : ''}`} onClick={closeMenu}>Reservar Guía</NavLink>
          <NavLink to="/contacto" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>Contacto</NavLink>

          {/* Botón Único de Inicio de Sesión o Menú de Usuario Activo */}
          {activeSession ? (
            <div className="nav-dropdown">
              <button
                className="nav-link nav-cta nav-dropdown-toggle"
                aria-haspopup="true"
                aria-expanded={sociosOpen}
                onClick={() => { setSociosOpen(!sociosOpen); setPostOpen(false); }}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <User size={16} />
                {(() => {
                  const rawName = activeSession.nombre_empresa || activeSession.nombre || 'Mi Cuenta';
                  let displayName = rawName;
                  if (activeSession.role === 'empresa') {
                    // Para empresas, conservar la identidad corporativa ("Andes Expediciones", etc.)
                    const words = rawName.split(' ');
                    if (words.length >= 2 && (words[0] + ' ' + words[1]).length <= 22) {
                      displayName = `${words[0]} ${words[1]}`;
                    } else if (rawName.length > 20) {
                      displayName = `${rawName.substring(0, 18)}…`;
                    } else {
                      displayName = rawName;
                    }
                  } else {
                    // Para personas naturales (guía/estudiante), primer nombre
                    displayName = rawName.split(' ')[0];
                  }

                  return (
                    <span
                      style={{
                        maxWidth: '170px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                      title={rawName}
                    >
                      {displayName}
                    </span>
                  );
                })()}
                <ChevronDown size={15} className={`chevron ${sociosOpen ? 'open' : ''}`} />
              </button>
              <div className={`nav-dropdown-menu ${sociosOpen ? 'show' : ''}`}>
                <NavLink
                  to={
                    activeSession.requiere_cambio_clave
                      ? '/iniciar-sesion'
                      : getDashboardPathForRole(activeSession.role)
                  }
                  onClick={closeMenu}
                  className="dropdown-item"
                >
                  Ir a Mi Panel
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="dropdown-item"
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#dc2626',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontFamily: 'inherit',
                    fontSize: 'inherit'
                  }}
                >
                  <LogOut size={15} /> Cerrar Sesión
                </button>
              </div>
            </div>
          ) : (
            <NavLink
              to="/iniciar-sesion"
              className={({ isActive }) => `nav-link nav-cta ${isActive ? 'active' : ''}`}
              onClick={closeMenu}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <LogIn size={16} />
              <span>Iniciar Sesión</span>
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Navbar;
