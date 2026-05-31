import puppeteer from 'puppeteer';

/**
 * Extrae datos de eventos deportivos de una URL dada.
 * @param {string} url - La URL a escrapear
 * @returns {Promise<Array>} - Un arreglo de los eventos obtenidos
 */
export async function scrapeSportsEvents(url) {
    // Inicializamos Puppeteer
    const browser = await puppeteer.launch({
        headless: "new", // Ejecutar en background (sin UI)
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const page = await browser.newPage();
    
    // Configurar User-Agent a veces es necesario para evitar bloqueos por bots
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Safari/537.36');

    try {
        console.log(`[scraper] Navegando a la URL: ${url}`);
        // Vamos a la página y esperamos hasta que la red esté inactiva
        await page.goto(url, { waitUntil: 'networkidle2' });

        // Extraemos la información del DOM (Ajusta los selectores según la web objetivo)
        const events = await page.evaluate(() => {
            // Ejemplo de selectores. Reemplaza esto con los reales cuando sepas qué página se va a extraer.
            const eventCards = document.querySelectorAll('.event-card'); 
            
            return Array.from(eventCards).map(card => {
                const team1 = card.querySelector('.team1')?.innerText || 'N/A';
                const team2 = card.querySelector('.team2')?.innerText || 'N/A';
                const date = card.querySelector('.event-date')?.innerText || 'N/A';
                const odds = card.querySelector('.event-odds')?.innerText || 'N/A';

                return { team1, team2, date, odds };
            });
        });

        console.log(`[scraper] Se han extraído ${events.length} eventos exitosamente.`);
        return events;
        
    } catch (error) {
        console.error(`[scraper] Ocurrió un error scrapeando la URL: ${url}`, error);
        throw error;
    } finally {
        // Siempre cerrar el navegador al final
        await browser.close();
    }
}
