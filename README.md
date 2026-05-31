# ScrapX - Sports Data Scraper 🚀

Una aplicación moderna y potente para extraer información (equipos y cuotas) de diversas casas de apuestas y sitios de resultados deportivos utilizando Node.js, Puppeteer y una hermosa interfaz en React.

## 🌟 Características
- **Interfaz Web Premium**: Interfaz visual construida con React (Glassmorphism, Dark mode).
- **Multisitio**: Sistema de "Perfiles de Scraping" que permite detectar automáticamente la estructura de diferentes sitios (BetExplorer, Betfair, etc.) con solo pegar la URL.
- **Exportación Fácil**: Descarga de resultados en CSV y JSON con un solo clic.

## ⚙️ Instalación (Cualquier Computadora)

Cualquier persona puede ejecutar este proyecto de forma muy sencilla siguiendo estos pasos. Solo se necesita tener instalado **Node.js**:

1. **Clona el repositorio** y entra a la carpeta:
   ```bash
   git clone https://github.com/TU-USUARIO/ScrapX.git
   cd ScrapX
   ```

2. **Instala las dependencias del Servidor Backend**:
   ```bash
   npm install
   ```

3. **Instala las dependencias de la Interfaz Visual**:
   ```bash
   cd client
   npm install
   ```

## 🚀 Cómo usarlo

Para hacer funcionar la aplicación, necesitas arrancar tanto el servidor como la interfaz gráfica (requiere dos terminales).

**1. Iniciar el Servidor (Backend)**
Abre una terminal en la carpeta principal de `ScrapX` y ejecuta:
```bash
node index.js
```
*(El servidor iniciará en el puerto 3001).*

**2. Iniciar la Interfaz Web (Frontend)**
Abre OTRA terminal, entra a la carpeta `client` y ejecuta:
```bash
npm run dev
```
*(Se abrirá un enlace local `http://localhost:5173` para usar la aplicación).*

---

## 🛠️ ¿Cómo agregar soporte para CUALQUIER otra casa de apuestas?

Si intentas extraer datos de una casa de apuestas nueva que el bot no conoce, te arrojará un mensaje de "No soportado". Para agregar una nueva página web, es **sumamente fácil**, no tienes que reprogramar el bot entero. 

Solo debes agregar un nuevo "Perfil" en la función `getProfileForUrl()` dentro del archivo `index.js`. 

Ejemplo de cómo agregar soporte para un nuevo sitio:

```javascript
    // Nueva Casa de Apuestas
    if (url.includes('nuevacasa.com')) {
        return {
            name: 'Nueva Casa Fútbol',
            mainSelector: 'CLASE CSS DE LA FILA DEL PARTIDO', // Ej: '.row-match'
            extractMethod: 'standard', // 'standard' si los equipos están en HTML separados, 'split' si están juntos en un mismo texto
            teamSelectors: {
                home: 'CLASE CSS DEL EQUIPO LOCAL', // Ej: '.team-a'
                away: 'CLASE CSS DEL EQUIPO VISITANTE' // Ej: '.team-b'
            },
            oddsSelectors: {
                home: 'CLASE CSS CUOTA 1',
                draw: 'CLASE CSS CUOTA X', // Dejar en null si el deporte no tiene empate (ej. tenis)
                away: 'CLASE CSS CUOTA 2'
            }
        };
    }
```

Solo necesitas saber un poco de HTML básico para inspeccionar la página web (Clic derecho -> Inspeccionar Elemento), copiar los selectores de las cuotas y los equipos, ¡y la inteligencia de ScrapX hará el resto!
