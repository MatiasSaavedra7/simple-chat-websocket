import express from "express";
import dotenv from "dotenv";
import { createServer } from "http";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { Server } from "socket.io";
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import { availableParallelism } from "os";
import cluster from "cluster";
import { createAdapter, setupPrimary } from "@socket.io/cluster-adapter";

// Cargar variables de entorno desde el archivo .env
dotenv.config();

// Definir el puerto: Intenta usar el del entorno, si no existe o no es valido, usa 3000
const PORT = parseInt(process.env.PORT, 10) || 3000;

// Logica de Clusters para aprovechar multiples nucleos del CPU
if (cluster.isPrimary) {
  const numCPUs = availableParallelism();

  // Crear un worker (proceso hijo) por cada nucleo disponible
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork({
      PORT: PORT
    });
  }

  // Configurar el adaptador en el hilo principal para comunicacion entre workers
  setupPrimary();
} else {
  // --- Codigo que ejecuta cada Worker ---

  // Abrir la conexion a la base de datos SQLite
  const db = await open({
    filename: "chat.db",
    driver: sqlite3.Database,
  });

  // Eliminar tabla existente (util en desarrollo para reiniciar la base de datos)
  await db.exec("DROP TABLE IF EXISTS messages;");
  
  // Crear la tabla messages si no existe
  await db.exec(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT,
      content TEXT,
      client_offset TEXT UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  
  // Inicializar Express y Servidor HTTP
  const app = express();
  const server = createServer(app);
  
  // Configurar Servidor Socket.IO
  const io = new Server(server, {
    // Habilitar recuperacion de estado de conexion (connection state recovery)
    connectionStateRecovery: {},
    // Usar adaptador de cluster para sincronizar eventos entre workers
    adapter: createAdapter()
  });
  
  // Directorio actual
  const __dirname = dirname(fileURLToPath(import.meta.url));
  
  // Middlewares de Express para procesar JSON y datos de formularios
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  
  // Ruta principal: Servir el archivo HTML del cliente
  app.get("/", (req, res) => {
    res.sendFile(join(__dirname, "index.html"));
  });
  
  // Manejo de conexiones de Socket.IO
  io.on("connection", async (socket) => {
    
    // Al conectarse un usuario, emitir el conteo total de clientes
    io.emit("user count", io.engine.clientsCount);

    // Al desconectarse, actualizar el conteo para todos
    socket.on("disconnect", () => {
      io.emit("user count", io.engine.clientsCount);
    });

    // Evento: Mensaje de chat recibido desde un cliente
    socket.on("chat message", async (message, clientOffset, username, callback) => {
      let result;
      let insertedRow;
  
      try {
        // Guardar el mensaje en la base de datos
        // clientOffset asegura que no se inserten duplicados si el cliente reintenta
        result = await db.run(
          "INSERT INTO messages (content, client_offset, username) VALUES (?, ?, ?)",
          message, clientOffset, username
        );
        
        // Obtener el timestamp generado automáticamente por la BD
        insertedRow = await db.get("SELECT created_at FROM messages WHERE id = ?", result.lastID);

      } catch (error) {
        if (error.errno === 19 /* SQLITE_CONSTRAINT */) {
          // El offset ya existe (mensaje duplicado), simplemente notificamos exito
          callback()
        } else {
          // Otro error: no hacemos nada, dejamos que el cliente reintente si es necesario
        }
        return;
      }
  
      // Emitir el mensaje a TODOS los clientes conectados (incluido el emisor)
      io.emit("chat message", message, result.lastID, username, insertedRow ? insertedRow.created_at : new Date().toISOString());
      
      // Confirmar recepcion al cliente que envio el mensaje
      callback();
    });
  
    // Recuperacion de mensajes perdidos tras reconexion
    if (!socket.recovered) {
      // Si la conexion no fue recuperada limpiamente, buscamos mensajes que el cliente se perdio
      try {
        await db.each("SELECT id, content, username, created_at FROM messages WHERE id > ?", [socket.handshake.auth.serverOffset || 0],
          (_err, row) => {
            // Reenviar cada mensaje perdido al cliente reconectado
            socket.emit("chat message", row.content, row.id, row.username, row.created_at);
          }
        )
      } catch (error) {
        // Manejo de errores de base de datos durante la recuperacion
        console.log(error)
      }
    }
  
  });
  
  // Iniciar el servidor escuchando en el puerto definido
  server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });  
}
