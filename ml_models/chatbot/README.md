# Chatbot de Telegram con OpenAI

El bot funciona desde Telegram en el celular. Usa long polling: mientras el proceso de Python esté activo, puedes hablar con él desde cualquier dispositivo conectado a tu cuenta. Conserva los últimos seis intercambios por chat en SQLite y ofrece `/start`, `/help`, `/reset` y `/id`.

## 1. Crear el bot de Telegram

1. En Telegram, abre el chat verificado **@BotFather**.
2. Envía `/newbot`, elige el nombre y el nombre de usuario que termine en `bot`.
3. Copia el token que BotFather genera. No lo publiques ni lo subas al repositorio.

## 2. Preparar OpenAI y las claves

Necesitas una clave de API de OpenAI con facturación/crédito disponible. La API se factura por separado de ChatGPT. En PowerShell, desde esta carpeta:

```powershell
Copy-Item .env.example .env
notepad .env
```

Pega el token de BotFather en `TELEGRAM_BOT_TOKEN` y tu clave en `OPENAI_API_KEY`. El modelo predeterminado es `gpt-6-luna`; puedes cambiarlo en `.env` por otro modelo habilitado en tu cuenta.

Para que solo tu cuenta pueda usarlo, deja el bot iniciado, envíale `/id`, copia el número y colócalo en `TELEGRAM_ALLOWED_USER_IDS`. Reinicia el proceso. Si ese valor queda vacío, cualquiera que encuentre el bot podrá conversar con él y generar consumo de API.

## 3. Instalar y arrancar

```powershell
cd "C:\Users\Aprendiz\Documents\MachineLearning\ml_models\chatbot"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

Abre el enlace de tu bot en Telegram desde el celular y pulsa **Iniciar** o envía `/start`. Mantén la terminal y el equipo encendidos mientras quieras que responda. Para detenerlo, pulsa `Ctrl+C`.

## Disponibilidad continua

Con el comando anterior, el bot está disponible desde el celular mientras el proceso siga activo en tu computadora. Para que responda cuando la computadora esté apagada, despliega esta carpeta en un servicio de hosting que mantenga procesos Python activos y configura allí las mismas variables de entorno. Ejecuta una sola instancia del bot con long polling.
