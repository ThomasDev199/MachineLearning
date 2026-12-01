<div align="center">

# MachineLearning

**Proyectos prácticos de aprendizaje automático con Python**

<a href="https://randomforestweb.streamlit.app/"><img src="https://img.shields.io/badge/Random_Forest-Abrir_app-FF4B4B?logo=streamlit&logoColor=white" alt="Abrir app Random Forest"></a>
<a href="https://machinelearningapp.up.railway.app/"><img src="https://img.shields.io/badge/Estimador_de_vivienda-Abrir_app-0B7C77?logo=railway&logoColor=white" alt="Abrir estimador de vivienda"></a>
<a href="https://machinelearningapp.up.railway.app/docs"><img src="https://img.shields.io/badge/API-FastAPI_docs-009688?logo=fastapi&logoColor=white" alt="Documentación FastAPI"></a>
<a href="https://machine-learning-kykly6ect-thomascanozapata571-5950.vercel.app/"><img src="https://img.shields.io/badge/Computer_Vision-Abrir_app-111111?logo=vercel&logoColor=white" alt="Abrir app Computer Vision"></a>

</div>

Dos demos que muestran flujos distintos de machine learning: clasificación con Random Forest y regresión lineal para estimar precios de vivienda. También incluye un chatbot para Telegram con OpenAI y una aplicación de visión por computador para detectar rostros.

## Navegación

- [Random Forest](#random-forest)
- [Regresión lineal](#regresion-lineal)
- [Chatbot](#chatbot)
- [Computer Vision](#computer-vision)
- [Despliegues](#despliegues)
- [Ejecutar Random Forest localmente](#ejecutar-random-forest-localmente)
- [Estructura del repositorio](#estructura-del-repositorio)

## Random Forest

Clasificador interactivo construido con Streamlit. Permite ingresar variables clínicas y comparar las probabilidades estimadas para cinco clases: infarto, neumonía, gripe, ansiedad y gastroenteritis.

El flujo genera un dataset sintético de 5.000 registros, entrena un `RandomForestClassifier` y guarda el modelo en `models/`. Los scripts resuelven sus rutas desde la ubicación del propio archivo.

**[ Abrir la app Random Forest](https://randomforestweb.streamlit.app/)** · [Ver el código de la app](ml_models/randomforest/3.Predecir_enfermedad.py)

<details>
<summary>Pasos de generación y entrenamiento</summary>

1. `1.Crear_dataset.py` crea `data/dataset_medico_ampliado.csv`.
2. `2.Entrenar_modelo.py` evalúa y guarda `models/modelo_random_forest_ampliado.pkl`.
3. `3.Predecir_enfermedad.py` carga el modelo y presenta el formulario interactivo.

</details>

## Regresión lineal

Estimador de precio de vivienda servido como una sola app: Django presenta el formulario y FastAPI ofrece la predicción. El servicio recibe la superficie en metros cuadrados y devuelve un precio estimado en COP.

**[ Abrir el estimador](https://machinelearningapp.up.railway.app/)** · [Documentación de la API](https://machinelearningapp.up.railway.app/docs) · [Estado de la API](https://machinelearningapp.up.railway.app/health)

## Chatbot

Bot conversacional para Telegram conectado a la API de OpenAI. Conserva el contexto reciente de cada chat en SQLite y ofrece los comandos `/start`, `/help`, `/reset` y `/id`.

Para ejecutarlo localmente, configura `TELEGRAM_BOT_TOKEN` y `OPENAI_API_KEY` en `ml_models/chatbot/.env`. Después instala las dependencias y ejecuta el bot:

```powershell
cd ml_models/chatbot
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

El proceso debe permanecer activo para que el bot responda. La API de OpenAI se factura por separado de ChatGPT. No publiques el archivo `.env` ni sus claves. Consulta [la guía del chatbot](ml_models/chatbot/README.md) para ver la configuración completa.

## Computer Vision

Aplicación React para detectar rostros en imágenes y video en vivo. El backend utiliza FastAPI y OpenCV con un clasificador Haar; la interfaz permite cargar imágenes JPG, PNG o WEBP y usar la cámara del dispositivo.

**[Abrir la app Computer Vision](https://machine-learning-kykly6ect-thomascanozapata571-5950.vercel.app/)** · [Estado del backend](https://machinelearning-9fk5.onrender.com/health) · [Documentación de la API](https://machinelearning-9fk5.onrender.com/docs)

El frontend está desplegado en Vercel y el backend en Render. Para ejecutarlo localmente, inicia el backend desde `ml_models/computer_vision/backend` con `uvicorn main:app --reload --host 0.0.0.0 --port 8000`, y el frontend desde `ml_models/computer_vision` con `npm install` y `npm run dev`. Configura `VITE_API_BASE_URL` en el `.env` del frontend para indicar la URL del backend.

## Despliegues

| Proyecto | Plataforma | Enlace |
|---|---|---|
| Clasificador Random Forest | Streamlit Community Cloud | [randomforestweb.streamlit.app](https://randomforestweb.streamlit.app/) |
| Estimador de vivienda | Railway | [machinelearningapp.up.railway.app](https://machinelearningapp.up.railway.app/) |
| API de predicción | Railway | [FastAPI `/docs`](https://machinelearningapp.up.railway.app/docs) |
| Chatbot de Telegram | Ejecución local | Requiere mantener el proceso activo |
| Computer Vision — frontend | Vercel | [Aplicación](https://machine-learning-kykly6ect-thomascanozapata571-5950.vercel.app/) |
| Computer Vision — backend | Render | [FastAPI `/docs`](https://machinelearning-9fk5.onrender.com/docs) |

## Ejecutar Random Forest localmente

Desde la raíz del repositorio, en PowerShell:

```powershell
cd ml_models/randomforest
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python 1.Crear_dataset.py
python 2.Entrenar_modelo.py
streamlit run 3.Predecir_enfermedad.py
```

La app local estará en [http://localhost:8501](http://localhost:8501). Para detener el servidor, pulsa `Ctrl+C` en la terminal.

<details>
<summary>Dependencias principales</summary>

- Streamlit para la interfaz.
- pandas y NumPy para los datos.
- scikit-learn para entrenar y evaluar el clasificador.
- joblib para guardar y cargar el modelo.
- Plotly para visualizar las probabilidades.

</details>

## Estructura del repositorio

```text
.
├── data_load/                         # Notebooks para cargar datos
├── ml_models/
│   ├── chatbot/                       # Chatbot de Telegram con OpenAI
│   │   ├── main.py
│   │   ├── requirements.txt
│   │   └── README.md
│   ├── computer_vision/               # Aplicación React y detector de rostros
│   │   ├── backend/                   # API FastAPI y OpenCV
│   │   │   ├── main.py
│   │   │   └── requirements.txt
│   │   ├── src/                       # Interfaz React y estilos
│   │   ├── index.html
│   │   ├── package.json
│   │   └── haarcascade_frontalface_default.xml
│   ├── linear_regression/
│   │   ├── backend/                   # API FastAPI y modelo de regresión
│   │   └── frontend/                  # Interfaz Django
│   └── randomforest/
│       ├── data/                      # Dataset generado
│       ├── models/                    # Modelo Random Forest entrenado
│       ├── 1.Crear_dataset.py
│       ├── 2.Entrenar_modelo.py
│       ├── 3.Predecir_enfermedad.py
│       └── requirements.txt
└── README.md
```

> **Nota:** Random Forest usa datos sintéticos para demostrar el flujo técnico. No es una herramienta clínica ni sustituye la evaluación de un profesional de salud.
