from __future__ import annotations

import logging
import os
import sqlite3
from pathlib import Path

from dotenv import load_dotenv
from openai import AsyncOpenAI
from telegram import BotCommand, Update
from telegram.constants import ChatAction, ChatType
from telegram.ext import (
    Application,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)


BASE_DIR = Path(__file__).resolve().parent
DATABASE_PATH = BASE_DIR / "chat_history.sqlite3"
MAX_CONTEXT_MESSAGES = 12
TELEGRAM_MESSAGE_LIMIT = 3900
SYSTEM_PROMPT = (
    "Eres un asistente conversacional útil, claro y amable. Responde en español por defecto, "
    "salvo que la persona escriba en otro idioma. Adapta la extensión a la pregunta y no "
    "inventes datos. Si no sabes algo, dilo con honestidad."
)

load_dotenv(BASE_DIR / ".env")
logging.basicConfig(
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
)
logger = logging.getLogger("telegram_chatbot")

TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-6-luna").strip()
ALLOWED_USER_IDS = {
    int(value.strip())
    for value in os.getenv("TELEGRAM_ALLOWED_USER_IDS", "").split(",")
    if value.strip().isdigit()
}

if not TELEGRAM_BOT_TOKEN:
    raise RuntimeError("Falta TELEGRAM_BOT_TOKEN. Configúralo en ml_models/chatbot/.env.")
if not OPENAI_API_KEY:
    raise RuntimeError("Falta OPENAI_API_KEY. Configúrala en ml_models/chatbot/.env.")

openai_client = AsyncOpenAI(api_key=OPENAI_API_KEY, timeout=60.0, max_retries=2)


def initialize_database() -> None:
    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chat_id INTEGER NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        connection.execute(
            "CREATE INDEX IF NOT EXISTS idx_messages_chat_id_id ON messages(chat_id, id)"
        )


def get_history(chat_id: int) -> list[dict[str, str]]:
    with sqlite3.connect(DATABASE_PATH) as connection:
        rows = connection.execute(
            "SELECT role, content FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT ?",
            (chat_id, MAX_CONTEXT_MESSAGES),
        ).fetchall()
    rows.reverse()
    return [{"role": role, "content": content} for role, content in rows]


def save_turn(chat_id: int, user_text: str, assistant_text: str) -> None:
    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.executemany(
            "INSERT INTO messages (chat_id, role, content) VALUES (?, ?, ?)",
            [
                (chat_id, "user", user_text),
                (chat_id, "assistant", assistant_text),
            ],
        )
        connection.execute(
            """
            DELETE FROM messages
            WHERE chat_id = ? AND id NOT IN (
                SELECT id FROM messages WHERE chat_id = ? ORDER BY id DESC LIMIT ?
            )
            """,
            (chat_id, chat_id, MAX_CONTEXT_MESSAGES),
        )


def clear_history(chat_id: int) -> None:
    with sqlite3.connect(DATABASE_PATH) as connection:
        connection.execute("DELETE FROM messages WHERE chat_id = ?", (chat_id,))


def user_is_allowed(update: Update) -> bool:
    user = update.effective_user
    return bool(user) and (not ALLOWED_USER_IDS or user.id in ALLOWED_USER_IDS)


async def require_private_access(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> bool:
    if update.effective_chat and update.effective_chat.type != ChatType.PRIVATE:
        if update.effective_message:
            await update.effective_message.reply_text(
                "Para mantener tu conversación privada, escríbeme directamente por chat privado."
            )
        return False

    if not user_is_allowed(update):
        if update.effective_message:
            await update.effective_message.reply_text(
                "Este bot está configurado como privado y tu cuenta no está autorizada."
            )
        return False
    return True


async def start_command(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    if not await require_private_access(update, context):
        return
    await update.effective_message.reply_text(
        "¡Hola! Soy tu asistente con IA. Puedes escribirme directamente y conservaré "
        "el contexto reciente de nuestra conversación.\n\n"
        "Comandos disponibles:\n"
        "/help — ver cómo usarme\n"
        "/reset — borrar el contexto de esta conversación\n"
        "/id — ver tu identificador de Telegram"
    )


async def help_command(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    if not await require_private_access(update, context):
        return
    await update.effective_message.reply_text(
        "Envíame una pregunta o mensaje para conversar. Mantengo los últimos seis "
        "intercambios para dar continuidad. Usa /reset para empezar de nuevo."
    )


async def reset_command(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    if not await require_private_access(update, context):
        return
    clear_history(update.effective_chat.id)
    await update.effective_message.reply_text("Listo, borré el contexto. Empezamos de cero.")


async def id_command(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    user = update.effective_user
    if not user:
        return
    await update.effective_message.reply_text(
        f"Tu identificador de Telegram es: {user.id}\n"
        "Puedes copiarlo en TELEGRAM_ALLOWED_USER_IDS dentro del archivo .env."
    )


async def send_in_chunks(message, text: str) -> None:
    text = text.strip() or "No pude generar una respuesta esta vez. Inténtalo de nuevo."
    for start in range(0, len(text), TELEGRAM_MESSAGE_LIMIT):
        await message.reply_text(text[start : start + TELEGRAM_MESSAGE_LIMIT])


async def chat_message(
    update: Update, context: ContextTypes.DEFAULT_TYPE
) -> None:
    if not await require_private_access(update, context):
        return

    message = update.effective_message
    user_text = (message.text or "").strip()
    if not user_text:
        return

    await context.bot.send_chat_action(
        chat_id=update.effective_chat.id,
        action=ChatAction.TYPING,
    )

    try:
        history = get_history(update.effective_chat.id)
        response = await openai_client.responses.create(
            model=OPENAI_MODEL,
            instructions=SYSTEM_PROMPT,
            input=[*history, {"role": "user", "content": user_text}],
            max_output_tokens=900,
        )
        answer = response.output_text.strip()
        if not answer:
            raise RuntimeError("OpenAI devolvió una respuesta vacía.")
        save_turn(update.effective_chat.id, user_text, answer)
        await send_in_chunks(message, answer)
    except Exception:
        logger.exception("Falló el procesamiento del mensaje para chat %s", update.effective_chat.id)
        await message.reply_text(
            "No pude responder en este momento. Revisa la conexión y la configuración "
            "de la API, y vuelve a intentarlo."
        )


async def post_init(application: Application) -> None:
    initialize_database()
    await application.bot.set_my_commands(
        [
            BotCommand("start", "Iniciar el chat"),
            BotCommand("help", "Ayuda y comandos"),
            BotCommand("reset", "Borrar contexto"),
            BotCommand("id", "Ver mi identificador de Telegram"),
        ]
    )
    logger.info("Bot iniciado con el modelo %s", OPENAI_MODEL)


async def error_handler(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    logger.error("Error no controlado al procesar una actualización", exc_info=context.error)


def main() -> None:
    application = Application.builder().token(TELEGRAM_BOT_TOKEN).post_init(post_init).build()
    application.add_handler(CommandHandler("start", start_command))
    application.add_handler(CommandHandler("help", help_command))
    application.add_handler(CommandHandler("reset", reset_command))
    application.add_handler(CommandHandler("id", id_command))
    application.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, chat_message))
    application.add_error_handler(error_handler)

    logger.info("Iniciando Telegram long polling")
    application.run_polling(allowed_updates=Update.ALL_TYPES)


if __name__ == "__main__":
    main()
