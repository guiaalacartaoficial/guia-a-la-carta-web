import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ErrorBoundary Catch Logged]:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '30px 20px', textAlign: 'center', background: '#f8f7f2', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.08)', margin: '20px auto', maxWidth: '500px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
          <h4 style={{ color: '#0A3B31', marginBottom: '10px', fontSize: '1.25rem', fontWeight: 800 }}>Operación temporalmente no disponible</h4>
          <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '8px 0 18px' }}>
            {this.state.error?.message || 'Ocurrió un error inesperado al cargar la vista.'}
          </p>
          <button 
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            style={{
              padding: '10px 24px',
              backgroundColor: '#0E5B4C',
              color: 'white',
              border: 'none',
              borderRadius: '25px',
              cursor: 'pointer',
              fontWeight: '700',
              fontSize: '0.9rem'
            }}
          >
            Reintentar
          </button>
        </div>
      );
    }

    return this.props.children; 
  }
}

export default ErrorBoundary;
