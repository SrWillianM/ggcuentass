# Panel local de reventa

App web local (sin backend) para registrar productos de reventa y controlar utilidad por semana, mes y anio.

## Como usar

1. Abre `index.html` en tu navegador.
2. Agrega tus productos, incluyendo un link opcional.
3. Registra cada movimiento con precio de compra y precio de venta (pueden variar en cada registro).
4. Revisa:
   - Modulo principal: productos y movimientos
   - Modulo de compras: lista completa de compras/movimientos
   - Modulo de resumenes: resumen rapido y periodos

## Datos locales

- Toda la informacion se guarda en `localStorage` del navegador.
- No depende de internet ni de servicios externos.
- Si limpias datos del navegador, se pierde la informacion guardada.

## Notas

- Moneda configurada en COP (`es-CO`).
- Puedes cambiarla en `app.js`, funcion `formatMoney`.
