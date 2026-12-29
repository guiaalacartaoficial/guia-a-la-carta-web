# Plan de Integración de Pasarela de Pago: Transbank Webpay Plus REST v1.2

Este documento detalla la arquitectura, configuración y procedimiento de certificación para conectar **Guía a la Carta** con **Webpay Plus de Transbank**, cubriendo tanto pagos anticipados para particulares/empresas no registradas como la liquidación de estados de cuenta semanales para empresas B2B.

---

## 1. Arquitectura Técnica Implementada

El sistema ya cuenta con la infraestructura lista bajo arquitectura serverless segura:

```
[Cliente Web (React)] 
      │ 
      ▼
[API Serverless /api/payments/webpay-create] ──> Valida monto contra backend/DB
      │                                       ──> Llama a Transbank REST v1.2
      ▼
[Transbank Webpay Plus (Portal Seguro)]
      │ (Usuario paga con Débito/Crédito)
      ▼
[API Serverless /api/payments/webpay-return] ──> Confirma transacción (commit)
      │                                       ──> Actualiza estado en base de datos
      ▼
[Página de Retorno /pago/retorno]             ──> Muestra voucher y comprobante formal
```

### Archivos Creados en el Proyecto:
1. `api/payments/_webpay.js`: Módulo de conexión con la API REST v1.2 de Transbank (`/rswebpaytransaction/api/webpay/v1.2/transactions`).
2. `api/payments/webpay-create.js`: Endpoint para iniciar la transacción con token de sesión único.
3. `api/payments/webpay-return.js`: Endpoint de confirmación que recibe el `token_ws` de Transbank vía POST/GET y ejecuta el `commit`.
4. `src/services/paymentService.js`: Capa de abstracción en el frontend que soporta tanto modo **sandbox** (simulador sin costo) como modo **live** (Transbank real).
5. `src/components/WebpayPayButton.jsx`: Botón universal de pago con feedback en tiempo real.
6. `src/pages/PagoRetorno.jsx`: Landing formal con número de orden, código de autorización, tarjeta enmascarada y botón de descarga/volver al portal.

---

## 2. Variables de Entorno (Environment Variables)

Para activar Transbank en producción (por ejemplo en Vercel, Netlify o servidor Node), configura las siguientes variables:

| Variable | Descripción | Valor en Pruebas (Integración) | Valor en Producción |
| :--- | :--- | :--- | :--- |
| `TBK_ENVIRONMENT` | Entorno de Transbank | `TEST` | `PRODUCCION` |
| `TBK_COMMERCE_CODE` | Código de Comercio | `597055555532` (Mall/Plus Test) | Tu código entregado por Transbank |
| `TBK_API_KEY` | Llave secreta de la API | `579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C` | Tu Secret Key de producción |
| `PUBLIC_URL` | URL base pública de la app | `http://localhost:5173` | `https://guiaalacarta.cl` |
| `VITE_PAYMENTS_MODE` | Modo del frontend | `sandbox` | `live` |

> **Nota de Seguridad**: Nunca expongas `TBK_API_KEY` en variables con prefijo `VITE_`, ya que solo deben residir en las funciones serverless del backend (`/api/payments/`).

---

## 3. Modelo de Cobro por Tipo de Usuario

### A. Empresas B2B Registradas (Cobro Semanal Acumulado)
- **Ciclo**: De **Lunes a Domingo**.
- **Cierre y Vencimiento**: Cada **Lunes** al cerrar el ciclo.
- **Período de Gracia**: **3 días de holgura** (vence el jueves a las 23:59 hrs).
- **Regla de Bloqueo**: Si al término del jueves la empresa no ha pagado su estado de cuenta semanal, la cuenta queda automáticamente **bloqueada** para ingresar nuevas solicitudes de servicio hasta regularizar el saldo pendiente vía Webpay o adjuntando transferencia bancaria.
- **Acceso de Administración**: El administrador puede otorgar prórrogas temporales de 7 días o desbloquear manualmente desde el panel `/admin` (pestaña Finanzas).

### B. Particulares y Empresas No Registradas (Cobro Anticipado)
- **Momento del Cobro**: Cuando el guía **acepta la solicitud** (estado `aceptada_esperando_pago`).
- **Plazo de Pago**: 24 horas antes de que la reserva caduque.
- **Medio de Pago**: 100% en línea mediante Webpay Plus (Tarjetas de Crédito, Débito Redcompra y Prepago).

---

## 4. Proceso de Certificación Oficial con Transbank

Para pasar de modo `TEST` a `PRODUCCION` ante Transbank:

1. **Creación de Cuenta en Transbank**:
   - Ingresar a [Transbank Developers](https://www.transbankdevelopers.cl/) y registrar la razón social de Guía a la Carta.
   - Solicitar la contratación de **Webpay Plus REST**.

2. **Ejecución de Casos de Prueba (QA)**:
   Transbank solicitará evidencia de los siguientes flujos utilizando sus tarjetas de prueba oficiales:
   - Transacción Aprobada con Tarjeta de Crédito.
   - Transacción Aprobada con Tarjeta de Débito (Redcompra).
   - Transacción Rechazada por Fondos Insuficientes.
   - Transacción Abortada por el usuario (clic en "Volver al sitio").

3. **Envío de Evidencia a Transbank**:
   - Adjuntar capturas de pantalla de la pantalla de pago y de la página `/pago/retorno` con los datos obligatorios exigidos por Transbank:
     - Nombre del comercio.
     - Monto pagado en pesos chilenos ($ CLP).
     - Orden de compra (`buy_order`).
     - Código de autorización.
     - Fecha y hora.
     - Tipo de pago y número de cuotas (si aplica).
     - Cuatro últimos dígitos de la tarjeta.

4. **Paso a Producción**:
   - Transbank validará el informe en un plazo de 24 a 48 horas hábiles.
   - Entregarán el **Código de Comercio de Producción** y el portal para generar la **API Key definitiva**.
   - Cambiar en el servidor:
     - `TBK_ENVIRONMENT=PRODUCCION`
     - `TBK_COMMERCE_CODE=<nuevo_codigo>`
     - `TBK_API_KEY=<nueva_llave>`
     - `VITE_PAYMENTS_MODE=live`

---

## 5. Simulación y Pruebas Locales Inmediatas

Mientras se tramita el contrato formal con Transbank:
- El sistema cuenta con un **simulador visual integrado en el modal** que permite probar pagos aprobados (VISA terminada en 6623) y pagos rechazados (Mastercard terminada en 0568) **sin costo alguno y sin depender de conexión externa**.
- Al completar un pago simulado, la solicitud o el ciclo semanal pasa inmediatamente a estado `pagado` / `confirmada`, generando el recibo y actualizando las tablas operativas al instante.
