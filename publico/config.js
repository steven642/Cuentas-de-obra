// Datos de tu proyecto de Firebase. No son secretos: la seguridad la dan las reglas (firestore.rules).
window.CONFIG = {
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    appId: "",
    messagingSenderId: ""
  },
  appCheck: "",        // clave de sitio de reCAPTCHA (la pública); hace falta para leer fotos
  microsoft: false     // true solo si activaste Microsoft en Authentication
};
