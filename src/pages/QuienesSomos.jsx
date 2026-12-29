import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Award, FileText, Compass, Target, Eye,
  ShieldCheck, Shield, BadgeCheck, Handshake,
  Zap, Users, Settings, Star, CheckCircle,
  Briefcase, ArrowRight, Globe
} from 'lucide-react';
import SEOHead from '../components/SEOHead';
import './QuienesSomos.css';

const WHATSAPP_URL = "https://wa.me/56956048293?text=Hola%2C%20quiero%20conocer%20m%C3%A1s%20sobre%20Gu%C3%ADa%20a%20la%20Carta";

/* ========= Intersection Observer Hook ========= */
const useScrollAnimation = () => {
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('ns-visible');
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    const elements = ref.current?.querySelectorAll('.ns-animate');
    elements?.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return ref;
};

/* ========= Datos del equipo ========= */
const teamMembers = [
  {
    name: 'Benjamín Meneses',
    role: 'Fundador & CEO / Director General y Estratégico',
    photo: '/foto-perfil-benjamin.webp',
    description: 'Fundador y líder de Guía a la Carta, responsable de la visión estratégica, desarrollo comercial, expansión and posicionamiento de la empresa, impulsando un modelo turístico escalable, profesional y orientado a experiencias de alto valor.'
  },
  {
    name: 'Gabriel',
    role: 'Co-Fundador / Plataforma y Área Legal',
    photo: '/foto-perfil-gabriel.webp',
    description: 'Encargado de la estructura operativa, tecnológica y legal de Guía a la Carta, asegurando orden interno, escalabilidad y funcionamiento eficiente de los procesos y sistemas de la empresa.'
  },
  {
    name: 'Camilo',
    role: 'Jefe de Operaciones',
    photo: '/foto-perfil-camilo.webp',
    description: 'Responsable de coordinar y supervisar toda la logística de nuestros tours, asegurando que cada experiencia se desarrolle de manera eficiente, segura y con altos estándares de calidad. Gestiona al equipo de guías y supervisión de servicios.'
  }
];

/* ========= Pilares de enfoque ========= */
const enfoqueItems = [
  {
    icon: <Award size={24} />,
    title: 'Profesionalismo',
    desc: 'Perfiles alineados al servicio, con criterio operativo y buena representación frente al pasajero.'
  },
  {
    icon: <Settings size={24} />,
    title: 'Flexibilidad',
    desc: 'Capacidad de adaptación a servicios programados, requerimientos especiales y necesidades de último minuto.'
  },
  {
    icon: <Zap size={24} />,
    title: 'Rapidez',
    desc: 'Respuesta ágil para facilitar continuidad operativa y reducir fricción en la gestión.'
  },
  {
    icon: <Handshake size={24} />,
    title: 'Confianza',
    desc: 'Relaciones serias, claras y sostenibles con empresas, guías y aliados.'
  },
  {
    icon: <Shield size={24} />,
    title: 'Respaldo operativo',
    desc: 'No solo conectamos personas; aportamos coordinación, seguimiento y soporte.'
  }
];

/* ========= Respaldo items ========= */
const respaldoItems = [
  {
    icon: <ShieldCheck size={26} />,
    img: '/sernatur.webp', // Espacio para logo futuro
    title: 'Empresa registrada en SERNATUR',
    desc: 'Cumplimos con los requisitos formales del Servicio Nacional de Turismo para operar en el sector.'
  },
  {
    icon: <Globe size={26} />,
    img: '/Logo_MarcaChile_Caja Roja.webp', // Espacio para logo futuro
    title: 'Vinculación con Marca Chile',
    desc: 'Contamos con vinculación o autorización asociada a Marca Chile, reforzando nuestro compromiso con un turismo de alto estándar.'
  },
  {
    icon: <BadgeCheck size={26} />,
    img: '/sello-verificado.webp?v=5', // Logo de Verificado
    title: 'Red de guías con validación documental',
    desc: 'Cada guía de nuestra red pasa por un proceso de verificación de certificaciones, antecedentes y competencias.'
  },
  {
    icon: <Star size={26} />,
    img: '/logo-guia-circular-v2.webp', // Nuevo Logo Guía a la Carta Circular
    title: 'Compromiso con calidad operativa',
    desc: 'Trabajamos bajo procesos claros de coordinación, seguimiento y mejora continua del servicio.'
  }
];

const QuienesSomos = () => {
  const pageRef = useScrollAnimation();

  return (
    <div className="nosotros-page" ref={pageRef}>
      <SEOHead
        title="Quiénes Somos | Estándares de Validación y Equipo"
        description="Conoce el equipo y la misión de Guía a la Carta: elevar los estándares de seguridad, profesionalismo y continuidad operativa del turismo en Chile."
        canonical="/quienes-somos"
      />

      {/* =========================================== */}
      {/* 1. HERO PRINCIPAL                          */}
      {/* =========================================== */}
      <section className="ns-hero" id="hero-nosotros">
        <div className="ns-hero-bg"></div>
        <div className="container ns-hero-content text-center">
          <span className="ns-hero-label">
            <Compass size={16} /> Sobre Guía a la Carta
          </span>
          <h1>Operamos soluciones turísticas con guías confiables, certificados y alineados a cada servicio.</h1>
          <p className="hero-subtitle">
            En Guía a la Carta conectamos empresas de turismo con guías turísticos certificados,
            entregando una solución operativa profesional, flexible y confiable.
          </p>
          <div className="ns-hero-actions">
            <Link to="/servicios" className="btn btn-secondary">Conocer servicios</Link>
            <Link to="/contacto" className="btn btn-hero">Contacto</Link>
          </div>
          <div className="ns-trust-badges">
            <span className="ns-badge"><ShieldCheck className="ns-badge-icon" size={18} /> Registro SERNATUR</span>
            <span className="ns-badge"><BadgeCheck className="ns-badge-icon" size={18} /> Guías Certificados</span>
            <span className="ns-badge"><Briefcase className="ns-badge-icon" size={18} /> Enfoque Operativo</span>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* =========================================== */}
      {/* 2. QUIÉNES SOMOS                           */}
      {/* =========================================== */}
      <section className="ns-section bg-ns-white" id="quienes-somos">
        <div className="container">
          <div className="ns-quienes-block ns-animate">
            <div className="ns-quienes-visual">
              <img
                src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?q=80&w=800&auto=format&fit=crop"
                alt="Equipo Guía a la Carta trabajando"
                loading="lazy"
              />
            </div>
            <div className="ns-quienes-text">
              <div className="ns-accent-line"></div>
              <h2>Quiénes somos</h2>
              <p>
                Guía a la Carta es una empresa chilena especializada en soluciones operativas para la industria del turismo. 
                Conectamos empresas turísticas con guías certificados y personal capacitado, seleccionando el perfil adecuado 
                según el tipo de servicio, experiencia y público objetivo.
              </p>
              <p>
                Trabajamos para optimizar la operación turística, reduciendo la improvisación y facilitando el acceso a equipos 
                confiables, disponibles y preparados para representar cada marca con profesionalismo, puntualidad y altos estándares de atención.
              </p>
              <p>
                Nuestro enfoque combina coordinación operativa, flexibilidad y una red de profesionales del turismo, 
                permitiendo a agencias, operadores y empresas del rubro fortalecer sus servicios y operar de manera más eficiente y escalable.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* =========================================== */}
      {/* 3. CÓMO NACIMOS                            */}
      {/* =========================================== */}
      <section className="ns-section bg-ns-dark" id="como-nacimos">
        <div className="container">
          <div className="ns-origin-card ns-animate">
            <div className="ns-origin-content">
              <div className="ns-origin-icon-block">
                <FileText size={32} />
              </div>
              <div className="ns-origin-text">
                <h3>Cómo nacimos</h3>
                <p>
                  Guía a la Carta nació desde la experiencia real en la operación turística, identificando una necesidad constante 
                  dentro de la industria: la dificultad de encontrar personal confiable, disponible y preparado para responder 
                  a los estándares que cada servicio requiere.
                </p>
                <p>
                  Con el crecimiento del turismo y la alta demanda operativa, muchas empresas enfrentaban problemas de coordinación, 
                  falta de cobertura y dependencia de contactos informales para cubrir sus servicios. Frente a esa realidad, 
                  decidimos crear una solución más profesional, organizada y eficiente.
                </p>
                <p>
                  Así nació Guía a la Carta: una red colaborativa enfocada en conectar empresas turísticas con guías certificados 
                  y equipos operativos adecuados para cada experiencia, permitiendo operar con mayor seguridad, rapidez y calidad de servicio.
                </p>
                <div className="ns-origin-highlight">
                  <div className="ns-origin-stat">
                    <span className="stat-number">2024</span>
                    <span className="stat-label">Año de fundación</span>
                  </div>
                  <div className="ns-origin-stat">
                    <span className="stat-number">Santiago</span>
                    <span className="stat-label">Base operativa</span>
                  </div>
                  <div className="ns-origin-stat">
                    <span className="stat-number">B2B</span>
                    <span className="stat-label">Enfoque comercial</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* =========================================== */}
      {/* 4. MISIÓN Y VISIÓN                         */}
      {/* =========================================== */}
      <section className="ns-section bg-ns-white" id="mision-vision">
        <div className="container">
          <div className="ns-section-header">
            <span className="ns-section-label"><Target size={14} /> Propósito</span>
            <h2>Lo que nos mueve como empresa</h2>
          </div>
          <div className="ns-mv-grid">
            <div className="ns-mv-card mision ns-animate">
              <div className="ns-mv-icon">
                <Target size={28} />
              </div>
              <h3>Nuestra Misión</h3>
              <p>
                Nuestra misión es profesionalizar y optimizar la operación turística mediante soluciones humanas y operativas confiables, 
                conectando empresas del rubro con guías certificados y equipos preparados para entregar experiencias de alta calidad.
              </p>
              <p>
                Buscamos convertirnos en un aliado estratégico para agencias, operadores y empresas turísticas, facilitando operaciones 
                más eficientes, organizadas y escalables, con foco en la excelencia, la comunicación y la representación profesional de cada marca.
              </p>
            </div>
            <div className="ns-mv-card vision ns-animate ns-animate-delay-2">
              <div className="ns-mv-icon">
                <Eye size={28} />
              </div>
              <h3>Nuestra Visión</h3>
              <p>
                Nuestra visión es posicionarnos como una de las principales redes operativas y de coordinación turística de Latinoamérica, 
                elevando los estándares de servicio dentro de la industria y construyendo un modelo escalable, flexible e internacional.
              </p>
              <p>
                Aspiramos a transformar la manera en que las empresas gestionan sus operaciones turísticas, integrando talento humano, 
                coordinación eficiente y tecnología para crear experiencias más profesionales, sostenibles y memorables.
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* =========================================== */}
      {/* 5. NUESTRO ENFOQUE                         */}
      {/* =========================================== */}
      <section className="ns-section bg-ns-dark" id="nuestro-enfoque">
        <div className="container">
          <div className="ns-section-header">
            <span className="ns-section-label"><Compass size={14} /> Enfoque</span>
            <h2>Pilares de nuestra operación</h2>
            <p>
              Cada pilar define cómo nos relacionamos con las empresas, cómo seleccionamos guías
              y cómo garantizamos que el servicio cumpla con el estándar esperado.
            </p>
          </div>
          <div className="ns-enfoque-grid">
            {enfoqueItems.map((item, idx) => (
              <div
                className={`ns-enfoque-card ns-animate ns-animate-delay-${idx + 1}`}
                key={idx}
              >
                <div className="ns-enfoque-icon">{item.icon}</div>
                <div className="ns-enfoque-content">
                  <h4>{item.title}</h4>
                  <p>{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* =========================================== */}
      {/* 6. NUESTRO EQUIPO                          */}
      {/* =========================================== */}
      <section className="ns-section bg-ns-green-premium" id="nuestro-equipo">
        <div className="container">
          <div className="ns-section-header">
            <span className="ns-section-label"><Users size={14} /> Equipo</span>
            <h2>Las personas detrás de Guía a la Carta</h2>
            <p>
              Un equipo comprometido con profesionalizar la gestión de guías turísticos en Chile,
              desde la coordinación operativa hasta la estructura legal y digital.
            </p>
          </div>
          <div className="ns-team-grid">
            {teamMembers.map((member, idx) => (
              <div
                className={`ns-team-card ns-animate ns-animate-delay-${idx + 1}`}
                key={idx}
              >
                <img
                  src={member.photo}
                  alt={member.name}
                  className="ns-team-photo"
                  loading="lazy"
                />
                <h4>{member.name}</h4>
                <span className="ns-team-role">{member.role}</span>
                <p className="ns-team-desc">{member.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* =========================================== */}
      {/* 7. RESPALDO Y FORMALIDAD                   */}
      {/* =========================================== */}
      <section className="ns-section bg-ns-dark" id="respaldo-formalidad">
        <div className="container">
          <div className="ns-section-header">
            <span className="ns-section-label"><ShieldCheck size={14} /> Respaldo</span>
            <h2>Respaldo y formalidad empresarial</h2>
          </div>
          <div className="ns-respaldo-wrapper">
            <p className="ns-respaldo-intro ns-animate">
              En Guía a la Carta creemos que la confianza también se construye con respaldo formal.
              Por eso trabajamos con enfoque profesional, estructura operativa clara y compromiso con la
              calidad del servicio. Somos una empresa registrada en SERNATUR y contamos con vinculación
              o autorización asociada a Marca Chile, reforzando nuestro compromiso con un turismo más confiable,
              ordenado y alineado con altos estándares.
            </p>
            <div className="ns-respaldo-grid">
              {respaldoItems.map((item, idx) => (
                <div
                  className={`ns-respaldo-card ns-animate ns-animate-delay-${idx + 1}`}
                  key={idx}
                >
                  <div className="ns-respaldo-card-top">
                    <h4>{item.title}</h4>
                    <p>{item.desc}</p>
                  </div>
                  
                  <div className="ns-respaldo-card-img-box">
                    {item.img ? (
                      <img src={item.img} alt={item.title} className="ns-respaldo-custom-img" loading="lazy" />
                    ) : (
                      <div className="ns-respaldo-card-placeholder">
                        {item.icon}
                        <span>Logo {idx + 1}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="footer-accent-bar" />

      {/* =========================================== */}
      {/* 8. CTA FINAL                               */}
      {/* =========================================== */}
      <section className="ns-section bg-ns-medium" id="cta-nosotros">
        <div className="container">
          <div className="ns-cta-final ns-animate">
            <h2>¿Quieres conocer cómo trabajamos?</h2>
            <p>
              Si buscas una solución más confiable para la gestión de guías turísticos,
              estamos listos para ayudarte a operar con mayor orden, rapidez y respaldo.
            </p>
            <div className="ns-cta-actions">
              <Link to="/servicios" className="btn btn-secondary" style={{ padding: '0.8rem 2.2rem', fontSize: '1.05rem' }}>
                Ver servicios <ArrowRight size={18} style={{ marginLeft: '6px' }} />
              </Link>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp"
                style={{ padding: '0.8rem 2.2rem', fontSize: '1.05rem' }}
              >
                Contactar al equipo
              </a>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};

export default QuienesSomos;
