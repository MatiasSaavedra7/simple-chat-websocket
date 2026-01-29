# Aplicación de Chat en Tiempo Real

> Una aplicación de chat simple y de alto rendimiento construida con Node.js, Socket.IO y SQLite.

![Node.js](https://img.shields.io/badge/Node.js-v.22-green) ![Socket.IO](https://img.shields.io/badge/Socket.IO-v4-blue) ![License](https://img.shields.io/badge/license-ISC-lightgrey)

Este proyecto demuestra cómo construir una plataforma de mensajería en tiempo real. Utiliza el módulo nativo `cluster` de Node.js para distribuir la carga entre múltiples núcleos de CPU, asegurando alta disponibilidad y rendimiento incluso bajo tráfico intenso.

## Características

- **Mensajería en Tiempo Real**: Envío instantáneo de mensajes con baja latencia usando WebSocket.
- **Arquitectura Escalable**: Implementa el **Cluster Adapter** para paralelizar la aplicación en los núcleos de CPU disponibles (Workers).
- **Persistencia de Datos**: Los mensajes se almacenan en una base de datos **SQLite**.
- **Recuperación de Conexión**: Lógica de reconexión automática que maneja interrupciones temporales de red.
- **Identidad de Usuario**: Apodos personalizados para una experiencia social.
- **Marcas de Tiempo**: Historial de mensajes con hora precisa.
- **Estado en Vivo**: Contador en tiempo real de usuarios conectados.

## Stack Tecnológico

- **Backend**: Node.js, Express
- **Motor de Tiempo Real**: Socket.IO (con `@socket.io/cluster-adapter`)
- **Base de Datos**: SQLite (`sqlite3` y `sqlite`)
- **Frontend**: Vanilla JavaScript, HTML5, CSS3

## Instrucciones

Sigue estos pasos para ejecutar la aplicación localmente:

### Prerrequisitos

- [Node.js](https://nodejs.org/) (v18 o superior recomendado)
- [npm](https://www.npmjs.com/)

### Instalación

1. **Clonar el repositorio**
   ```bash
   git clone https://github.com/tu-usuario/simple-chat-websocket.git
   cd simple-chat-websocket
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Configurar Entorno**
   Crea un archivo `.env` en el directorio raíz (opcional, se proveen valores por defecto):
   ```env
   PORT=3000
   ```

4. **Ejecutar la Aplicación**
   ```bash
   npm run dev
   ```
   
   El servidor iniciará en `http://localhost:3000`.

## Escalabilidad Mejorada

Este proyecto usa el módulo `cluster`.

```javascript
if (cluster.isPrimary) {
  // Crea workers para cada núcleo de CPU
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork({ PORT: PORT });
  }
}
```

Esto asegura que la aplicación pueda manejar más conexiones concurrentes utilizando toda la potencia de la máquina anfitriona.

---
